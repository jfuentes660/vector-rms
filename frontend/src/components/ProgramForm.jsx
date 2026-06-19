/*
 * Vector RMS — ProgramForm.jsx
 * Author: J. Fuentes
 * Created: 2026-06-14  |  Last updated: 2026-06-19  |  v5.1
 *
 * Program create/edit form fields. Used in Programs list + ProgramDetail header.
 */

import { Field, inputClass } from './ui.jsx'

export const STATUS_OPTIONS = ['Planning', 'Active', 'Closeout']
export const HEALTH_OPTIONS = [
  { value: 'green', label: 'On Track' },
  { value: 'yellow', label: 'Watch' },
  { value: 'red', label: 'At Risk' },
]

export const EMPTY_PROGRAM = {
  code: '',
  keycode: '',
  name: '',
  description: '',
  status: 'Planning',
  health: 'green',
  start_date: '2026-01-01',
  end_date: '2026-12-31',
  budget: 0,
  pm_name: '',
  pe_name: '',
  capital: '',
  milestone_margin_days: 10,
}

// Editable program fields, shared by the "New Program" modal (Programs.jsx)
// and the inline edit panel (ProgramDetail.jsx).
export function ProgramFormFields({ value, onChange }) {
  const set = (field) => (e) => onChange({ ...value, [field]: e.target.value })

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
      <Field label="Code">
        <input value={value.code} onChange={set('code')} className={`${inputClass} font-mono`} placeholder="e.g. NOV-PM" />
      </Field>
      <Field label="Keycode (internal/ERP code)">
        <input value={value.keycode || ''} onChange={set('keycode')} className={`${inputClass} font-mono`} placeholder="e.g. PRJ-2026-0001" />
      </Field>
      <Field label="Name" className="md:col-span-2">
        <input value={value.name} onChange={set('name')} className={inputClass} placeholder="Program name" />
      </Field>
      <Field label="Description" className="md:col-span-4">
        <textarea
          value={value.description}
          onChange={set('description')}
          className={`${inputClass} resize-none`}
          rows={2}
          placeholder="Short description of the program's scope"
        />
      </Field>
      <Field label="Status">
        <select value={value.status} onChange={set('status')} className={inputClass}>
          {STATUS_OPTIONS.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
      </Field>
      <Field label="Health">
        <select value={value.health} onChange={set('health')} className={inputClass}>
          {HEALTH_OPTIONS.map((h) => (
            <option key={h.value} value={h.value}>{h.label}</option>
          ))}
        </select>
      </Field>
      <Field label="Start Date">
        <input type="date" value={value.start_date} onChange={set('start_date')} className={`${inputClass} font-mono`} />
      </Field>
      <Field label="End Date">
        <input type="date" value={value.end_date} onChange={set('end_date')} className={`${inputClass} font-mono`} />
      </Field>
      <Field label="Budget (USD)">
        <input type="number" min="0" step="10000" value={value.budget} onChange={set('budget')} className={`${inputClass} font-mono`} />
      </Field>
      <Field label="Program Manager" className="md:col-span-2">
        <input value={value.pm_name} onChange={set('pm_name')} className={inputClass} placeholder="Name" />
      </Field>
      <Field label="Project Engineer" className="md:col-span-1">
        <input value={value.pe_name || ''} onChange={set('pe_name')} className={inputClass} placeholder="Lead technical engineer" />
      </Field>
      <Field label="Capital ($)" className="md:col-span-1">
        <input type="number" min="0" step="10000" value={value.capital || ''} onChange={set('capital')} className={`${inputClass} font-mono`} placeholder="Dedicated capital" />
      </Field>
      <Field label="Milestone Margin (working days)" className="md:col-span-2">
        <input type="number" min="0" step="1" value={value.milestone_margin_days ?? 10} onChange={set('milestone_margin_days')} className={`${inputClass} font-mono`} placeholder="10" />
      </Field>
    </div>
  )
}
