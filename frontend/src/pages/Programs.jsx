/*
 * Vector RMS — Programs.jsx
 * Author: J. Fuentes
 * Created: 2026-06-14  |  Last updated: 2026-06-19  |  v5.1
 *
 * Programs list — filterable cards with health, budget, schedule, team size.
 */

import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Plus, ChevronRight } from 'lucide-react'
import api from '../api.js'
import { LoadGauge, LoadingState, Modal, StatusPill } from '../components/ui.jsx'
import { EMPTY_PROGRAM, ProgramFormFields } from '../components/ProgramForm.jsx'
import { formatCurrency, HEALTH_LABEL } from '../format.js'

export default function Programs() {
  const navigate = useNavigate()
  const [programs, setPrograms] = useState(null)
  const [showCreate, setShowCreate] = useState(false)
  const [form, setForm] = useState(EMPTY_PROGRAM)
  const [error, setError] = useState(null)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    api.get('/programs').then((res) => setPrograms(res.data))
  }, [])

  async function handleCreate() {
    setSubmitting(true)
    setError(null)
    try {
      const res = await api.post('/programs', { ...form, budget: Number(form.budget) || 0 })
      navigate(`/programs/${res.data.id}`)
    } catch (err) {
      setError(err.response?.data?.detail || 'Could not create program.')
    } finally {
      setSubmitting(false)
    }
  }

  if (!programs) return <LoadingState message="Loading programs\u2026" />

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-ink">Programs</h1>
          <p className="text-sm text-muted mt-1">{programs.length} programs</p>
        </div>
        <button
          onClick={() => { setForm(EMPTY_PROGRAM); setError(null); setShowCreate(true) }}
          className="flex items-center gap-1.5 text-xs font-medium px-3 py-2 rounded-md bg-accent text-white hover:bg-accent/90 transition-colors shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          New Program
        </button>
      </div>

      {showCreate && (
        <Modal
          title="New Program"
          onClose={() => setShowCreate(false)}
          footer={
            <>
              <button onClick={() => setShowCreate(false)} className="text-xs text-muted px-3 py-1.5 rounded-md hover:bg-white/5">Cancel</button>
              <button
                disabled={submitting || !form.code || !form.name}
                onClick={handleCreate}
                className="text-xs font-medium px-3 py-1.5 rounded-md bg-accent text-white hover:bg-accent/90 disabled:opacity-50"
              >
                {submitting ? 'Creating\u2026' : 'Create Program'}
              </button>
            </>
          }
        >
          {error && <p className="text-xs text-status-red mb-3">{error}</p>}
          <ProgramFormFields value={form} onChange={setForm} />
        </Modal>
      )}

      {/* List header */}
      <div className="flex items-center gap-4 px-4 py-2 text-xs uppercase tracking-wide text-muted border-b border-line">
        <span className="w-24 shrink-0">Code</span>
        <span className="flex-1">Program</span>
        <span className="w-28 shrink-0 hidden md:block text-right">Budget</span>
        <span className="w-24 shrink-0 hidden lg:block text-center">Health</span>
        <span className="w-24 shrink-0 hidden lg:block text-center">Status</span>
        <span className="w-32 shrink-0 hidden xl:block">Dates</span>
        <span className="w-36 shrink-0 hidden md:block">Progress</span>
        <span className="w-6 shrink-0" />
      </div>

      <div className="flex flex-col divide-y divide-line">
        {programs.map((p) => (
          <Link
            key={p.id}
            to={`/programs/${p.id}`}
            className="flex items-center gap-4 px-4 py-3 hover:bg-surface transition-colors group"
          >
            <span className="w-24 shrink-0 font-mono text-xs text-muted truncate">{p.code}</span>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-ink truncate">{p.name}</p>
              <p className="text-xs text-muted truncate mt-0.5">{p.description}</p>
            </div>
            <span className="w-28 shrink-0 hidden md:block text-right font-mono text-xs text-muted">
              {formatCurrency(p.budget)}
            </span>
            <span className="w-24 shrink-0 hidden lg:flex justify-center">
              <StatusPill status={p.health}>{HEALTH_LABEL[p.health] || p.health}</StatusPill>
            </span>
            <span className="w-24 shrink-0 hidden lg:flex justify-center">
              <StatusPill status="blue">{p.status}</StatusPill>
            </span>
            <span className="w-32 shrink-0 hidden xl:block font-mono text-[11px] text-muted">
              {p.start_date}<br />{p.end_date}
            </span>
            <div className="w-36 shrink-0 hidden md:flex items-center gap-2">
              <LoadGauge value={p.pct_complete} mode="progress" size="sm" showValue={false} />
              <span className="font-mono text-xs text-muted w-8 text-right">{p.pct_complete}%</span>
            </div>
            <ChevronRight className="w-4 h-4 text-faint group-hover:text-muted shrink-0 transition-colors" />
          </Link>
        ))}
        {programs.length === 0 && (
          <p className="text-sm text-muted py-10 text-center">No programs yet. Create one above.</p>
        )}
      </div>
    </div>
  )
}
