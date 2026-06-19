/*
 * Vector RMS — ImportExport.jsx
 * Author: J. Fuentes
 * Created: 2026-06-17  |  Last updated: 2026-06-19  |  v5.1
 *
 * Import/Export page — CSV export for assignments, demand profile, programs.
 */

import { useState } from 'react'
import { Download, Upload, FileText, AlertTriangle, CheckCircle2 } from 'lucide-react'
import api from '../api.js'
import { Card } from '../components/ui.jsx'

function ExportCard({ title, description, filename, endpoint }) {
  const [loading, setLoading] = useState(false)

  async function handleDownload() {
    setLoading(true)
    try {
      // use relative URL so this works on any host — not just localhost
      const token = localStorage.getItem('vector_token')
      const headers = token ? { Authorization: `Bearer ${token}` } : {}
      const resp = await fetch(`/api${endpoint}`, { headers })
      const blob = await resp.blob()
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url; a.download = filename; a.click()
      URL.revokeObjectURL(url)
    } finally { setLoading(false) }
  }

  return (
    <div className="flex items-start justify-between gap-4 py-4 border-b border-line last:border-0">
      <div className="flex items-start gap-3">
        <FileText className="w-5 h-5 text-accent mt-0.5 shrink-0" />
        <div>
          <p className="text-sm font-medium text-ink">{title}</p>
          <p className="text-xs text-muted mt-0.5">{description}</p>
          <p className="text-[11px] font-mono text-faint mt-1">{filename}</p>
        </div>
      </div>
      <button
        onClick={handleDownload}
        disabled={loading}
        className="flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-md border border-accent text-accent hover:bg-accent hover:text-white disabled:opacity-50 transition-colors shrink-0"
      >
        <Download className="w-3.5 h-3.5" />
        {loading ? 'Exporting\u2026' : 'Export CSV'}
      </button>
    </div>
  )
}

const CSV_TEMPLATES = {
  assignments: `assignment_id,resource_name,program_code,role,allocation_pct,start_date,end_date
,Ava Martinez,FAL-X,Systems Engineer,50,2025-01-01,2026-12-31`,
  demand_profile: `program_code,skill_name,month_key,fte,rate_name,rate_usd_per_hr
FAL-X,Systems Engineering,2026-01,1.5,Senior Engineer,150`,
}

function ImportCard({ title, description, templateKey, endpoint, onSuccess }) {
  const [file, setFile] = useState(null)
  const [preview, setPreview] = useState(null)
  const [importing, setImporting] = useState(false)
  const [result, setResult] = useState(null)
  const [error, setError] = useState(null)

  function handleFile(e) {
    const f = e.target.files[0]
    if (!f) return
    setFile(f); setResult(null); setError(null)
    const reader = new FileReader()
    reader.onload = (ev) => {
      const text = ev.target.result
      const lines = text.split('\n').filter(Boolean)
      setPreview({ header: lines[0], rows: lines.slice(1, 6), total: lines.length - 1 })
    }
    reader.readAsText(f)
  }

  async function handleImport() {
    if (!file) return
    setImporting(true); setError(null); setResult(null)
    try {
      const formData = new FormData()
      formData.append('file', file)
      const token = localStorage.getItem('vector_token')
      const headers = token ? { Authorization: `Bearer ${token}` } : {}
      const resp = await fetch(`/api${endpoint}`, { method: 'POST', body: formData, headers })
      const json = await resp.json()
      if (!resp.ok) throw new Error(json.detail || 'Import failed')
      setResult(json); setFile(null); setPreview(null)
      if (onSuccess) onSuccess()
    } catch (err) {
      setError(err.message)
    } finally { setImporting(false) }
  }

  function downloadTemplate() {
    const blob = new Blob([CSV_TEMPLATES[templateKey]], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url; a.download = `${templateKey}_template.csv`; a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="flex flex-col gap-3 py-4 border-b border-line last:border-0">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <Upload className="w-5 h-5 text-accent mt-0.5 shrink-0" />
          <div>
            <p className="text-sm font-medium text-ink">{title}</p>
            <p className="text-xs text-muted mt-0.5">{description}</p>
          </div>
        </div>
        <button onClick={downloadTemplate} className="text-xs text-muted hover:text-accent underline underline-offset-2 shrink-0">
          Download template
        </button>
      </div>

      <div className="flex items-center gap-3">
        <label className="flex-1">
          <input type="file" accept=".csv" onChange={handleFile} className="sr-only" />
          <div className={`flex items-center gap-2 border border-dashed rounded-md px-3 py-2 cursor-pointer text-xs transition-colors ${file ? 'border-accent text-ink' : 'border-line text-muted hover:border-accent/40'}`}>
            <Upload className="w-3.5 h-3.5 shrink-0" />
            {file ? file.name : 'Choose CSV file\u2026'}
          </div>
        </label>
        <button
          onClick={handleImport}
          disabled={!file || importing}
          className="flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-md bg-accent text-white hover:bg-accent/90 disabled:opacity-50 transition-colors shrink-0"
        >
          {importing ? 'Importing\u2026' : 'Import'}
        </button>
      </div>

      {/* Preview */}
      {preview && (
        <div className="bg-canvas border border-line rounded-md p-3 overflow-x-auto">
          <p className="text-xs text-muted mb-2">{preview.total} row{preview.total !== 1 ? 's' : ''} detected. Preview (first 5):</p>
          <table className="text-[11px] font-mono w-full">
            <thead>
              <tr>{preview.header.split(',').map((h, i) => <th key={i} className="text-left pr-4 pb-1 text-muted font-medium">{h.trim()}</th>)}</tr>
            </thead>
            <tbody>
              {preview.rows.map((row, ri) => (
                <tr key={ri}>{row.split(',').map((cell, ci) => <td key={ci} className="pr-4 py-0.5 text-ink">{cell.trim()}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Result */}
      {result && (
        <div className="flex items-center gap-2 text-xs text-status-green bg-status-green/10 border border-status-green/20 rounded-md px-3 py-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          {result.message || `Imported ${result.imported ?? '?'} rows successfully.`}
        </div>
      )}
      {error && (
        <div className="flex items-center gap-2 text-xs text-status-red bg-status-red/10 border border-status-red/20 rounded-md px-3 py-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          {error}
        </div>
      )}
    </div>
  )
}

export default function ImportExport() {
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-xl font-semibold text-ink">Import / Export</h1>
        <p className="text-sm text-muted mt-1">Download data as CSV or upload bulk data from spreadsheets.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card title="Export Data">
          <p className="text-xs text-muted -mt-1 mb-2">Download current data as CSV files for use in Excel or other tools.</p>
          <ExportCard
            title="Assignments"
            description="All resource assignments across every program."
            filename="assignments.csv"
            endpoint="/export/assignments"
          />
          <ExportCard
            title="Demand Profile"
            description="Monthly FTE demand entries including skill, rate, and program."
            filename="demand_profile.csv"
            endpoint="/export/demand-profile"
          />
          <ExportCard
            title="Programs"
            description="Program list with status, health, dates, and budget."
            filename="programs.csv"
            endpoint="/export/programs"
          />
        </Card>

        <Card title="Import Data">
          <p className="text-xs text-muted -mt-1 mb-2">
            Upload CSV files to bulk-load data. Download the template first to see the expected column layout.
            Import is additive &mdash; existing rows are not deleted.
          </p>
          <div className="flex items-start gap-2 bg-status-amber/10 border border-status-amber/20 rounded-md px-3 py-2 mb-2 text-xs text-status-amber">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>Import endpoints are coming in the next build. Download the template to prepare your data now &mdash; the format matches the export exactly so you can round-trip edits from Excel.</span>
          </div>
          <ImportCard
            title="Demand Profile"
            description="Upload monthly FTE demand per skill per program. New rows are added; existing month+skill entries are replaced."
            templateKey="demand_profile"
            endpoint="/import/demand-profile"
          />
          <ImportCard
            title="Assignments"
            description="Upload assignments by resource name and program code. Duplicate resource+program combinations are skipped."
            templateKey="assignments"
            endpoint="/import/assignments"
          />
        </Card>
      </div>
    </div>
  )
}
