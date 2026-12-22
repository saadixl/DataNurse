import { useState, useMemo } from 'react'
import { readingScoreClass, readingDefinitionId, getFieldValue, formatFieldValue } from '../definitions'
import { EditIcon, TrashIcon } from './icons'
import { formatTime, formatShortDate } from '../utils/format'

function ReadingValue({ reading, definition }) {
  const fields = definition.fields || []
  const parts = fields
    .map(field => ({ field, text: formatFieldValue(field, getFieldValue(reading, definition, field)) }))
    .filter(p => p.text !== null)

  if (parts.length === 0) return <>—</>

  return (
    <>
      {parts.map((p, i) => {
        const prev = parts[i - 1]
        const separator = i === 0 ? '' : prev.field.joinWithNext ? ` ${prev.field.joinWithNext} ` : ' · '
        const sameUnitAsNext = p.field.joinWithNext && parts[i + 1]?.field.unit === p.field.unit
        return (
          <span key={p.field.key}>
            {separator}
            {p.field.type === 'select'
              ? <span className="reading-choice">{p.text}</span>
              : <>{p.text}{p.field.unit && !sameUnitAsNext ? <> <span className="reading-unit">{p.field.unit}</span></> : null}</>}
          </span>
        )
      })}
    </>
  )
}

const READINGS_PAGE = 25

// Text a reading can be found by: its type, every field value and its notes.
function readingSearchText(reading, definition) {
  const values = (definition?.fields || []).map(f => formatFieldValue(f, getFieldValue(reading, definition, f)) ?? '')
  return [definition?.name, ...values, reading.notes].filter(Boolean).join(' ').toLowerCase()
}

export function ReadingsCard({ readings, definitionById, onDelete, onEdit, emptyMessage, table }) {
  const [query, setQuery] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [typeId, setTypeId] = useState('')

  // Reading types present, for the type filter on the all-readings table.
  const types = useMemo(() => {
    const ids = new Set(readings.map(readingDefinitionId))
    return [...ids].map(id => definitionById[id]).filter(Boolean)
  }, [readings, definitionById])

  const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean)
  const fromTime = from ? new Date(`${from}T00:00`).getTime() : -Infinity
  const toTime = to ? new Date(`${to}T23:59:59.999`).getTime() : Infinity
  const filtering = terms.length > 0 || from || to || typeId
  const matching = filtering
    ? readings.filter(r => {
      const t = new Date(r.timestamp).getTime()
      if (t < fromTime || t > toTime) return false
      const id = readingDefinitionId(r)
      if (typeId && id !== typeId) return false
      if (terms.length === 0) return true
      const text = readingSearchText(r, definitionById[id])
      return terms.every(term => text.includes(term))
    })
    : readings

  // Show a page at a time; the count resets when the filters change.
  const filterKey = `${query}|${from}|${to}|${typeId}`
  const [page, setPage] = useState({ key: filterKey, limit: READINGS_PAGE })
  const limit = page.key === filterKey ? page.limit : READINGS_PAGE
  const shown = matching.slice(0, limit)

  const clear = () => { setQuery(''); setFrom(''); setTo(''); setTypeId('') }

  return (
    <div className="readings-card">
      <div className="readings-header">
        <h2>{table ? 'All readings' : 'History'}</h2>
        <span className="readings-count">
          {filtering ? `${matching.length} of ${readings.length}` : readings.length} {readings.length === 1 ? 'entry' : 'entries'}
        </span>
      </div>
      {readings.length > 0 && (
        <div className="readings-filters">
          <input
            type="search"
            className="readings-search"
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Search values and notes"
            aria-label="Search readings"
          />
          {table && types.length > 1 && (
            <select value={typeId} onChange={e => setTypeId(e.target.value)} aria-label="Reading type">
              <option value="">All types</option>
              {types.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          )}
          <label className="date-filter">
            <span>From</span>
            <input type="date" value={from} max={to || undefined} onChange={e => setFrom(e.target.value)} />
          </label>
          <label className="date-filter">
            <span>To</span>
            <input type="date" value={to} min={from || undefined} onChange={e => setTo(e.target.value)} />
          </label>
          {filtering && <button type="button" className="btn-chip" onClick={clear}>Clear</button>}
        </div>
      )}
      <div className="readings-list">
        {readings.length === 0 ? (
          <div className="empty-state"><p>{emptyMessage}</p></div>
        ) : matching.length === 0 ? (
          <div className="empty-state"><p>No readings match these filters.</p></div>
        ) : (
          <>
            {table && <ReadingsTableHead />}
            {shown.map(r => (
              <ReadingItem
                key={r.id}
                reading={r}
                definition={definitionById[readingDefinitionId(r)]}
                onDelete={onDelete}
                onEdit={onEdit}
                table={table}
              />
            ))}
            {matching.length > limit && (
              <div className="readings-more">
                <button type="button" className="btn-chip" onClick={() => setPage({ key: filterKey, limit: limit + READINGS_PAGE })}>
                  Show more · {matching.length - limit} left
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}

function ReadingsTableHead() {
  return (
    <div className="reading-row reading-row-table reading-head" aria-hidden="true">
      <span>Type</span>
      <span>Reading</span>
      <span>Notes</span>
      <span>When</span>
      <span />
    </div>
  )
}

function ReadingItem({ reading, definition, onDelete, onEdit, table }) {
  const offTarget = readingScoreClass(reading, definition) === 'score-bad'
  return (
    <div className={`reading-row ${table ? 'reading-row-table' : ''}`}>
      {table && (
        <span className="reading-type">
          <span className="dot" style={{ background: definition?.color || 'var(--ink)' }} />
          {definition?.name}
        </span>
      )}
      <span className="reading-value">
        <span className="reading-figure">{definition ? <ReadingValue reading={reading} definition={definition} /> : '—'}</span>
        {offTarget && <span className="off-target">Off target</span>}
      </span>
      <span className="reading-notes" title={reading.notes || undefined}>{reading.notes}</span>
      <span className="reading-date">{formatShortDate(reading.timestamp)}, {formatTime(reading.timestamp)}</span>
      <span className="reading-actions">
        <button type="button" className="icon-btn" onClick={() => onEdit(reading)} aria-label="Edit reading"><EditIcon /></button>
        <button type="button" className="icon-btn icon-danger" onClick={() => onDelete(reading.id)} aria-label="Delete reading"><TrashIcon /></button>
      </span>
    </div>
  )
}
