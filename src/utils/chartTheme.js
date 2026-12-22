import { numericFields, getFieldValue } from '../definitions'

export const DEFINITION_COLORS = ['#f59e0b', '#38bdf8', '#a78bfa', '#2dd4bf', '#4ade80', '#facc15']
// Follows the definition's own colour when a type has more than one number.
const EXTRA_SERIES_COLORS = ['#d97706', '#0d9f8a']

export function fieldColor(definition, index) {
  if (index === 0) return definition.chartColor || definition.color || 'var(--ink)'
  return EXTRA_SERIES_COLORS[(index - 1) % EXTRA_SERIES_COLORS.length]
}

// Monday of the week a timestamp falls in.
export function weekStart(ts) {
  const d = new Date(ts)
  d.setHours(0, 0, 0, 0)
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7))
  return d
}

// Charting more than this many days switches from daily to weekly points.
export const WEEKLY_AFTER_DAYS = 45

export function collectDailyValues(byDay, definition, readings, prefix) {
  readings.forEach(r => {
    const day = new Date(r.timestamp).toDateString()
    if (!byDay[day]) byDay[day] = { timestamp: r.timestamp, values: {} }
    numericFields(definition).forEach(f => {
      const v = getFieldValue(r, definition, f)
      if (typeof v === 'number' && Number.isFinite(v)) {
        (byDay[day].values[prefix + f.key] ||= []).push(v)
      }
    })
  })
}
