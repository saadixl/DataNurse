import { useMemo } from 'react'
import { targetFor, meetsTarget, numericFields, getFieldValue } from '../definitions'
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, ReferenceLine } from 'recharts'
import { fieldColor, weekStart, WEEKLY_AFTER_DAYS, collectDailyValues } from '../utils/chartTheme'
import { formatShortDate } from '../utils/format'

const TICK = { fill: 'var(--chart-text)', fontSize: 11 }
const axisNumber = (v) => (Math.abs(v) >= 10000 ? `${+(v / 1000).toFixed(1)}K` : v.toLocaleString('en-US'))

// A 'nice' axis: whole steps of 1, 2 or 5 around the values.
function niceAxis(values) {
  const min = Math.min(...values)
  const max = Math.max(...values)
  const raw = Math.max(max - min, Math.abs(max) * 0.05, 0.5) / 3
  const power = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 5, 10].map(n => n * power).find(n => n >= raw)
  const from = min >= 0 ? Math.max(0, Math.floor((min - step * 0.25) / step) * step) : Math.floor(min / step) * step
  const to = Math.ceil((max + step * 0.25) / step) * step
  const ticks = []
  for (let i = 0; from + i * step <= to + step / 1000; i++) ticks.push(+(from + i * step).toFixed(6))
  return ticks
}

function ChartTooltip({ active, payload, label, fields }) {
  if (!active || !payload?.length) return null
  return (
    <div className="chart-tooltip">
      <div className="chart-tooltip-date">{label}</div>
      {payload.filter(p => p.value !== null && p.value !== undefined).map(p => {
        const field = fields[p.dataKey]
        const target = targetFor(field)
        return (
          <div className="chart-tooltip-row" key={p.dataKey}>
            <span className="series-key" style={{ background: p.stroke }} />
            {p.name}
            <b>{p.value.toLocaleString('en-US')}{field.unit ? ` ${field.unit}` : ''}</b>
            {target && <span className="chart-tooltip-target">{meetsTarget(p.value, target) ? 'in target' : `target ${target.symbol} ${target.value}`}</span>}
          </div>
        )
      })}
    </div>
  )
}

// Names each line and its target. The targets are spelled out here rather than
// on the plot, where they would sit on top of the readings.
function ChartLegend({ series, name }) {
  return (
    <div className="chart-legend">
      {series.map(({ key, field, color }) => {
        const target = targetFor(field)
        const label = series.length > 1 ? field.label : name
        return (
          <span key={key}>
            {label && <><span className="series-key" style={{ background: color }} />{label}</>}
            {target && (
              <span className="legend-target">
                {!label && <span className="target-key" />}
                {label ? 'target' : 'Target'} {target.symbol} {target.value.toLocaleString('en-US')}
              </span>
            )}
          </span>
        )
      })}
    </div>
  )
}

// One set of lines on one axis, with each field's target as a dashed rule.
// `series` is [{ key, field, color }].
function LinePanel({ data, series, height, syncId, hideDates }) {
  const targets = series.map(s => ({ ...s, target: targetFor(s.field) })).filter(s => s.target)
  const values = data.flatMap(d => series.map(s => d[s.key])).filter(v => typeof v === 'number')
  const ticks = niceAxis([...values, ...targets.map(t => t.target.value)])
  const fields = Object.fromEntries(series.map(s => [s.key, s.field]))
  const dot = data.length <= 16 ? { r: 4, stroke: 'var(--chart-surface)', strokeWidth: 2 } : false

  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} syncId={syncId} margin={{ top: 14, right: 10, bottom: 0, left: 0 }}>
        <CartesianGrid stroke="var(--chart-grid)" vertical={false} />
        <XAxis dataKey="date" tick={hideDates ? false : TICK} height={hideDates ? 6 : 26} axisLine={{ stroke: 'var(--chart-grid)' }} tickLine={false} minTickGap={28} tickMargin={8} />
        <YAxis domain={[ticks[0], ticks[ticks.length - 1]]} ticks={ticks} tick={TICK} tickFormatter={axisNumber} axisLine={false} tickLine={false} width={42} />
        <Tooltip content={<ChartTooltip fields={fields} />} cursor={{ stroke: 'var(--chart-text)', strokeWidth: 1 }} />
        {targets.map(({ key, target }) => (
          <ReferenceLine
            key={`t-${key}`}
            y={target.value}
            stroke="var(--chart-text)"
            strokeDasharray="6 4"
            strokeWidth={1.5}
          />
        ))}
        {series.map(s => (
          <Line
            key={s.key}
            type="linear"
            dataKey={s.key}
            name={s.field.label}
            stroke={s.color}
            strokeWidth={2}
            strokeLinejoin="round"
            strokeLinecap="round"
            dot={dot && { ...dot, fill: s.color }}
            activeDot={{ r: 5, fill: s.color, stroke: 'var(--chart-surface)', strokeWidth: 2 }}
            connectNulls
            isAnimationActive={false}
          />
        ))}
      </LineChart>
    </ResponsiveContainer>
  )
}

export function ReadingChart({ readings, definition, rangeDays }) {
  const numeric = useMemo(() => numericFields(definition), [definition])

  const inRange = useMemo(() => {
    if (!rangeDays || rangeDays === Infinity) return readings
    const cutoff = Date.now() - rangeDays * 86400000
    return readings.filter(r => new Date(r.timestamp).getTime() >= cutoff)
  }, [readings, rangeDays])

  // Weekly points once the readings span more than WEEKLY_AFTER_DAYS.
  const weekly = useMemo(() => {
    if (!rangeDays || inRange.length < 2) return false
    const times = inRange.map(r => new Date(r.timestamp).getTime())
    return (Math.max(...times) - Math.min(...times)) / 86400000 > WEEKLY_AFTER_DAYS
  }, [inRange, rangeDays])

  const data = useMemo(() => {
    if (numeric.length === 0) return []
    const byDay = {}
    inRange.forEach(r => {
      const day = weekly ? weekStart(r.timestamp).toDateString() : new Date(r.timestamp).toDateString()
      if (!byDay[day]) byDay[day] = { timestamp: weekly ? weekStart(r.timestamp).toISOString() : r.timestamp, values: {} }
      numeric.forEach(f => {
        const v = getFieldValue(r, definition, f)
        if (typeof v === 'number' && Number.isFinite(v)) {
          (byDay[day].values[f.key] ||= []).push(v)
        }
      })
    })
    return Object.values(byDay)
      .map(day => {
        const point = { date: `${weekly ? 'Wk of ' : ''}${formatShortDate(day.timestamp)}`, sortKey: new Date(day.timestamp).getTime() }
        numeric.forEach(f => {
          const vals = day.values[f.key]
          point[f.key] = vals?.length ? +(vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(1) : null
        })
        return point
      })
      .sort((a, b) => a.sortKey - b.sortKey)
      .slice(rangeDays ? 0 : -14)
  }, [inRange, definition, numeric, weekly, rangeDays])

  const title = !rangeDays
    ? 'Last 14 days'
    : rangeDays === Infinity ? 'All time' : `Last ${rangeDays} days`

  if (numeric.length === 0) {
    return <div className="chart-empty">Add a number field to {definition.name} to see a chart.</div>
  }
  if (data.length === 0) {
    return (
      <div className="chart-empty">
        {rangeDays ? `No ${definition.name.toLowerCase()} readings in this range` : `No ${definition.name.toLowerCase()} data to chart`}
      </div>
    )
  }

  const series = numeric.map((field, i) => ({ key: field.key, field, color: fieldColor(definition, i) }))

  return (
    <div className="chart-card">
      <div className="chart-head">
        <h3 className="chart-title">{definition.name}</h3>
        <span className="chart-note">{title}{weekly && ', weekly averages'}</span>
      </div>
      <ChartLegend series={series} />
      <LinePanel data={data} series={series} height={244} />
    </div>
  )
}

// Daily averages for one definition's numeric fields, keyed with a prefix so
// two definitions can share a chart without their field keys colliding.
export function CorrelationChart({ base, other, readingsByDefinition }) {
  const baseFields = useMemo(() => numericFields(base), [base])
  const otherFields = useMemo(() => numericFields(other), [other])

  const data = useMemo(() => {
    const byDay = {}
    collectDailyValues(byDay, base, readingsByDefinition[base.id] || [], 'a_')
    collectDailyValues(byDay, other, readingsByDefinition[other.id] || [], 'b_')
    return Object.values(byDay)
      .map(day => {
        const point = { date: formatShortDate(day.timestamp), sortKey: new Date(day.timestamp).getTime() }
        const avg = (key) => {
          const vals = day.values[key]
          return vals?.length ? +(vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(1) : null
        }
        baseFields.forEach(f => { point['a_' + f.key] = avg('a_' + f.key) })
        otherFields.forEach(f => { point['b_' + f.key] = avg('b_' + f.key) })
        return point
      })
      .sort((a, b) => a.sortKey - b.sortKey)
      .slice(-14)
  }, [base, other, readingsByDefinition, baseFields, otherFields])

  if (baseFields.length === 0 || otherFields.length === 0) {
    return (
      <div className="chart-empty">
        {base.name} and {other.name} both need a number field to be compared.
      </div>
    )
  }
  if (data.length === 0) {
    return <div className="chart-empty">No data to compare {base.name} with {other.name}</div>
  }

  const panels = [
    { definition: base, series: baseFields.map((field, i) => ({ key: `a_${field.key}`, field, color: fieldColor(base, i) })) },
    { definition: other, series: otherFields.map((field, i) => ({ key: `b_${field.key}`, field, color: fieldColor(other, i) })) },
  ]

  // Two panels sharing dates rather than one chart with two scales, where any
  // apparent crossing would only be a product of how the axes were lined up.
  return (
    <div className="chart-card">
      <div className="chart-head">
        <h3 className="chart-title">{base.name} and {other.name}</h3>
        <span className="chart-note">Last {data.length} days</span>
      </div>
      {panels.map(({ definition, series }, i) => (
        <div key={definition.id}>
          <ChartLegend series={series} name={definition.name} />
          <LinePanel data={data} series={series} height={i === 0 ? 112 : 132} hideDates={i === 0} syncId={`${base.id}-${other.id}`} />
        </div>
      ))}
    </div>
  )
}
