import { useState, useEffect } from 'react'
import { buildReading, getFieldValue, isDefinitionComplete } from '../definitions'
import { Modal } from './Modal'
import { toLocalDatetime, nowLocal } from '../utils/format'

function fieldLabel(field) {
  const hints = []
  if (field.unit) hints.push(field.unit)
  if (!field.required) hints.push('optional')
  return hints.length ? `${field.label} (${hints.join(', ')})` : field.label
}

function FieldInput({ field, value, onChange }) {
  if (field.type === 'select') {
    return (
      <select value={value ?? ''} onChange={e => onChange(e.target.value)}>
        {(field.options || []).map(o => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
    )
  }
  if (field.type === 'number') {
    return (
      <input
        type="number"
        inputMode="decimal"
        value={value ?? ''}
        onChange={e => onChange(e.target.value)}
        min={field.min}
        max={field.max}
        step={field.step || 'any'}
        required={field.required}
      />
    )
  }
  return <input type="text" value={value ?? ''} onChange={e => onChange(e.target.value)} maxLength={100} required={field.required} />
}

// Lays fields out two per row.
function fieldRows(fields) {
  const rows = []
  for (let i = 0; i < fields.length; i += 2) rows.push(fields.slice(i, i + 2))
  return rows
}

function emptyValues(definition) {
  return Object.fromEntries((definition.fields || []).map(f => [
    f.key,
    f.type === 'select' ? (f.options?.[0]?.value ?? '') : '',
  ]))
}

function DefinitionFields({ definition, values, onChange }) {
  return fieldRows(definition.fields || []).map((row, i) => (
    <div className="form-row" key={i}>
      {row.map(f => (
        <label className="form-group" key={f.key}>
          <span className="field-label">{fieldLabel(f)}</span>
          <FieldInput field={f} value={values[f.key]} onChange={v => onChange(f.key, v)} />
        </label>
      ))}
    </div>
  ))
}

/* ---------- Recording a reading ---------- */

export function ReadingForm({ definition, onAdd }) {
  const [values, setValues] = useState(() => emptyValues(definition))
  const [datetime, setDatetime] = useState(nowLocal)
  const [notes, setNotes] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    setValues(emptyValues(definition))
    setDatetime(nowLocal())
    setNotes('')
  }, [definition])

  const canSubmit = isDefinitionComplete(definition, values) && !saving

  async function handleSubmit(e) {
    e.preventDefault()
    if (!canSubmit) return
    setSaving(true)
    await onAdd(buildReading(definition, values, notes.trim(), new Date(datetime).toISOString()))
    setValues(emptyValues(definition))
    setDatetime(nowLocal())
    setNotes('')
    setSaving(false)
  }

  return (
    <form className="card" onSubmit={handleSubmit}>
      <div className="card-title">
        Add {definition.name.toLowerCase()}
      </div>
      <DefinitionFields
        definition={definition}
        values={values}
        onChange={(key, v) => setValues(prev => ({ ...prev, [key]: v }))}
      />
      <div className="form-row">
        <label className="form-group">
          <span className="field-label">Date &amp; Time</span>
          <input type="datetime-local" value={datetime} onChange={e => setDatetime(e.target.value)} />
        </label>
        <label className="form-group">
          <span className="field-label">Notes (optional)</span>
          <input type="text" placeholder="e.g. after a walk" value={notes} onChange={e => setNotes(e.target.value)} maxLength={100} />
        </label>
      </div>
      <button type="submit" className="btn btn-primary" disabled={!canSubmit}>
        {saving ? 'Saving…' : 'Save reading'}
      </button>
    </form>
  )
}

// Add a reading of any type without opening its page first.
export function QuickAddModal({ definitions, initialId, onAdd, onClose }) {
  const [typeId, setTypeId] = useState(initialId || definitions[0]?.id)
  const definition = definitions.find(d => d.id === typeId) || definitions[0]

  return (
    <Modal title="Add a reading" onClose={onClose}>
        <div className="quick-add-types" role="radiogroup" aria-label="Reading type">
          {definitions.map(d => (
            <button
              key={d.id}
              type="button"
              role="radio"
              aria-checked={d.id === definition?.id}
              className={`type-chip${d.id === definition?.id ? ' active' : ''}`}
              style={{ '--chip-color': d.color || 'var(--accent)' }}
              onClick={() => setTypeId(d.id)}
            >
              <span className="dot" style={{ background: d.color || 'var(--accent)' }} />
              {d.name}
            </button>
          ))}
        </div>
        {definition && (
          <ReadingForm
            key={definition.id}
            definition={definition}
            onAdd={async (reading) => {
              await onAdd(reading)
              onClose()
            }}
          />
        )}
    </Modal>
  )
}

export function EditReadingModal({ reading, definition, onSave, onClose }) {
  const [values, setValues] = useState(() => Object.fromEntries(
    (definition?.fields || []).map(f => [f.key, getFieldValue(reading, definition, f) ?? ''])
  ))
  const [datetime, setDatetime] = useState(toLocalDatetime(reading.timestamp))
  const [notes, setNotes] = useState(reading.notes || '')
  const [saving, setSaving] = useState(false)

  if (!definition) return null

  async function handleSubmit(e) {
    e.preventDefault()
    setSaving(true)
    await onSave(reading.id, buildReading(definition, values, notes.trim(), new Date(datetime).toISOString()))
    setSaving(false)
  }

  return (
    <Modal title={`Edit ${definition.name}`} onClose={onClose}>
        <form onSubmit={handleSubmit}>
          <DefinitionFields
            definition={definition}
            values={values}
            onChange={(key, v) => setValues(prev => ({ ...prev, [key]: v }))}
          />
          <div className="form-row">
            <label className="form-group">
              <span className="field-label">Date &amp; Time</span>
              <input type="datetime-local" value={datetime} onChange={e => setDatetime(e.target.value)} />
            </label>
            <label className="form-group">
              <span className="field-label">Notes (optional)</span>
              <input type="text" value={notes} onChange={e => setNotes(e.target.value)} maxLength={100} />
            </label>
          </div>
          <div className="modal-actions">
            <button type="button" className="btn-cancel" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={saving || !isDefinitionComplete(definition, values)}>
              {saving ? 'Saving…' : 'Save changes'}
            </button>
          </div>
        </form>
    </Modal>
  )
}

/* ---------- Readings list ---------- */

// `joinWithNext` lets a definition keep a compact pairing such as "124 / 81".
