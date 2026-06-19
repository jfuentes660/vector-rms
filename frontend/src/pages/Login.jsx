/*
 * Vector RMS — Login.jsx
 * Author: J. Fuentes
 * Created: 2026-06-18  |  Last updated: 2026-06-19  |  v5.1
 *
 * Login page — centered card layout, branding left, sign-in form right.
 */

import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../AuthContext.jsx'

function GaugeIcon({ size = 28, color = '#3B82F6' }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24"
      fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m12 14 4-4"/><path d="M3.34 19a10 10 0 1 1 17.32 0"/>
    </svg>
  )
}

export default function Login() {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPw, setShowPw]     = useState(false)
  const [showHint, setShowHint] = useState(false)
  const [loading, setLoading]   = useState(false)
  const [error, setError]       = useState(null)
  const { login } = useAuth()
  const navigate  = useNavigate()

  async function handleSubmit(e) {
    e.preventDefault()
    if (!username.trim() || !password) return
    setLoading(true); setError(null)
    try {
      await login(username.trim(), password)
      navigate('/', { replace: true })
    } catch (err) {
      setError(err.response?.data?.detail || 'Invalid username or password')
    } finally { setLoading(false) }
  }

  function fillHint(u, p) { setUsername(u); setPassword(p); setShowHint(false) }

  return (
    <div style={{
      minHeight: '100vh', width: '100vw', background: '#0D1117',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      fontFamily: 'var(--font-sans, system-ui)', padding: '24px 16px', boxSizing: 'border-box',
    }}>
      {/* System online indicator */}
      <div style={{ position: 'fixed', top: 16, right: 24, display: 'flex', alignItems: 'center', gap: 6 }}>
        <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#22C55E', display: 'inline-block' }} />
        <span style={{ fontSize: 11, color: 'rgba(255,255,255,0.25)' }}>System online</span>
      </div>

      {/* Single centered card — left branding / right form */}
      <div style={{
        width: '100%', maxWidth: 880,
        background: 'rgba(255,255,255,0.03)',
        border: '0.5px solid rgba(255,255,255,0.1)',
        borderRadius: 16, overflow: 'hidden',
        display: 'flex', minHeight: 520,
      }}>

        {/* ── Left: branding ── */}
        <div style={{
          flex: 1, padding: '48px 40px',
          borderRight: '0.5px solid rgba(255,255,255,0.07)',
          display: 'flex', flexDirection: 'column', justifyContent: 'center',
          background: 'rgba(255,255,255,0.01)',
        }}>
          {/* Logo */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 24 }}>
            <GaugeIcon size={32} />
            <span style={{ fontFamily: 'monospace', fontSize: 20, fontWeight: 700, color: '#fff', letterSpacing: '0.22em' }}>VECTOR</span>
          </div>

          {/* Eyebrow */}
          <div style={{
            display: 'inline-flex', alignItems: 'center', gap: 6,
            background: 'rgba(59,130,246,0.12)', border: '0.5px solid rgba(59,130,246,0.3)',
            borderRadius: 20, padding: '4px 12px', marginBottom: 20, width: 'fit-content',
          }}>
            <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#60A5FA" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/><path d="M19 3v4"/><path d="M21 5h-4"/>
            </svg>
            <span style={{ fontSize: 12, color: '#60A5FA', letterSpacing: '0.04em', fontWeight: 500 }}>AI-powered engineering management</span>
          </div>

          {/* Title */}
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: 6, marginBottom: 4 }}>
            <span style={{ fontSize: 44, fontWeight: 500, color: '#fff', lineHeight: 1, letterSpacing: '-0.03em' }}>Vector</span>
            <span style={{ fontSize: 15, fontWeight: 500, color: '#3B82F6', marginBottom: 7, letterSpacing: '0.06em', textTransform: 'uppercase' }}>RMS</span>
          </div>
          <p style={{ fontFamily: 'monospace', fontSize: 10, color: 'rgba(255,255,255,0.25)', letterSpacing: '0.14em', textTransform: 'uppercase', margin: '0 0 16px' }}>
            Resource Management System
          </p>
          <p style={{ fontSize: 14, color: 'rgba(255,255,255,0.4)', margin: '0 0 32px', lineHeight: 1.6, maxWidth: 300 }}>
            Next-generation resource management for engineering programs — from milestone to delivery.
          </p>

          {/* Feature list */}
          {[
            { color: '#60A5FA', bg: 'rgba(59,130,246,0.15)', label: 'Vector Intelligence', sub: 'AI program health analysis' },
            { color: '#4ADE80', bg: 'rgba(34,197,94,0.12)',  label: 'Program Planner',     sub: 'Milestone + task Gantt with EV' },
            { color: '#C084FC', bg: 'rgba(168,85,247,0.12)', label: 'Resource Intelligence', sub: 'Staffing, skill gaps, team health' },
          ].map(({ color, bg, label, sub }) => (
            <div key={label} style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
              <div style={{ width: 30, height: 30, borderRadius: 8, background: bg, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <span style={{ width: 8, height: 8, borderRadius: '50%', background: color, display: 'block' }} />
              </div>
              <div>
                <p style={{ fontSize: 13, fontWeight: 500, color: 'rgba(255,255,255,0.85)', margin: 0 }}>{label}</p>
                <p style={{ fontSize: 11, color: 'rgba(255,255,255,0.3)', margin: 0 }}>{sub}</p>
              </div>
            </div>
          ))}

          <p style={{ fontSize: 11, color: 'rgba(255,255,255,0.15)', marginTop: 'auto', paddingTop: 32 }}>v5.0 · J. Fuentes</p>
        </div>

        {/* ── Right: sign in form ── */}
        <div style={{ width: 360, padding: '48px 36px', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
          <h2 style={{ fontSize: 20, fontWeight: 500, color: 'rgba(255,255,255,0.9)', margin: '0 0 6px' }}>Sign in</h2>
          <p style={{ fontSize: 13, color: 'rgba(255,255,255,0.35)', margin: '0 0 28px' }}>Access your program workspace</p>

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {/* Username */}
            <div>
              <label style={{ fontSize: 11, color: 'rgba(255,255,255,0.4)', display: 'block', marginBottom: 6, letterSpacing: '0.06em', textTransform: 'uppercase' }}>Username</label>
              <div style={{ display: 'flex', alignItems: 'center', background: 'rgba(255,255,255,0.05)', border: `0.5px solid ${error ? 'rgba(239,68,68,0.5)' : 'rgba(255,255,255,0.12)'}`, borderRadius: 8, padding: '10px 12px', gap: 8 }}>
                <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.3)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="5"/><path d="M20 21a8 8 0 1 0-16 0"/></svg>
                <input type="text" value={username} onChange={e => setUsername(e.target.value)}
                  placeholder="username" autoComplete="username" autoFocus
                  style={{ flex: 1, background: 'transparent', border: 'none', outline: 'none', fontSize: 14, color: 'rgba(255,255,255,0.85)', fontFamily: 'inherit' }} />
              </div>
            </div>

            {/* Password */}
            <div>
              <label style={{ fontSize: 11, color: 'rgba(255,255,255,0.4)', display: 'block', marginBottom: 6, letterSpacing: '0.06em', textTransform: 'uppercase' }}>Password</label>
              <div style={{ display: 'flex', alignItems: 'center', background: 'rgba(255,255,255,0.05)', border: `0.5px solid ${error ? 'rgba(239,68,68,0.5)' : 'rgba(255,255,255,0.12)'}`, borderRadius: 8, padding: '10px 12px', gap: 8 }}>
                <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.3)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
                <input type={showPw ? 'text' : 'password'} value={password} onChange={e => setPassword(e.target.value)}
                  placeholder="password" autoComplete="current-password"
                  style={{ flex: 1, background: 'transparent', border: 'none', outline: 'none', fontSize: 14, color: 'rgba(255,255,255,0.85)', fontFamily: 'inherit' }} />
                <button type="button" onClick={() => setShowPw(v => !v)}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, display: 'flex', color: 'rgba(255,255,255,0.3)' }}>
                  {showPw
                    ? <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/><line x1="1" x2="23" y1="1" y2="23"/></svg>
                    : <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
                  }
                </button>
              </div>
            </div>

            {/* Error */}
            {error && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, background: 'rgba(239,68,68,0.08)', border: '0.5px solid rgba(239,68,68,0.3)', borderRadius: 8, padding: '8px 12px' }}>
                <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#F87171" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" x2="12" y1="8" y2="12"/><line x1="12" x2="12.01" y1="16" y2="16"/></svg>
                <span style={{ fontSize: 12, color: '#F87171' }}>{error}</span>
              </div>
            )}

            {/* Role pills */}
            <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
              {[
                { label: 'Admin',           color: '#60A5FA', bg: 'rgba(59,130,246,0.15)' },
                { label: 'Manager',         color: '#C084FC', bg: 'rgba(168,85,247,0.12)' },
                { label: 'Prog. Manager',   color: '#4ADE80', bg: 'rgba(34,197,94,0.10)' },
                { label: 'Engineer',        color: '#F97316', bg: 'rgba(249,115,22,0.12)' },
              ].map(({ label, color, bg }) => (
                <span key={label} style={{ fontSize: 11, padding: '3px 9px', borderRadius: 20, background: bg, color, border: '0.5px solid rgba(255,255,255,0.08)' }}>{label}</span>
              ))}
            </div>

            {/* Submit */}
            <button type="submit" disabled={loading || !username || !password}
              style={{
                background: loading || !username || !password ? 'rgba(59,130,246,0.5)' : '#3B82F6',
                border: 'none', borderRadius: 8, padding: '11px 16px', marginTop: 2,
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
                cursor: loading || !username || !password ? 'not-allowed' : 'pointer',
              }}>
              {loading && <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ animation: 'spin 1s linear infinite' }}><path d="M21 12a9 9 0 1 1-6.219-8.56"/></svg>}
              <span style={{ fontSize: 14, fontWeight: 500, color: '#fff' }}>{loading ? 'Signing in…' : 'Sign in to Vector'}</span>
              {!loading && <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.7)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>}
            </button>
          </form>

          {/* Hint */}
          <div style={{ marginTop: 16, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
            <button onClick={() => setShowHint(v => !v)}
              style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '4px 12px', borderRadius: 20, border: '0.5px solid rgba(255,255,255,0.1)', background: 'rgba(255,255,255,0.03)', cursor: 'pointer', color: 'rgba(255,255,255,0.3)', fontSize: 12 }}>
              <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/></svg>
              hint
            </button>
            {showHint && (
              <div style={{ width: '100%', background: 'rgba(255,255,255,0.03)', border: '0.5px solid rgba(255,255,255,0.08)', borderRadius: 10, padding: 14 }}>
                <p style={{ fontSize: 10, color: 'rgba(255,255,255,0.25)', margin: '0 0 10px', textTransform: 'uppercase', letterSpacing: '0.08em' }}>Demo credentials</p>
                {[
                  { u: 'admin', p: 'admin', color: '#60A5FA', bg: 'rgba(59,130,246,0.15)', role: 'superuser' },
                  { u: 'jake.hoffman', p: 'vector123', color: '#4ADE80', bg: 'rgba(34,197,94,0.12)', role: 'engineer' },
                ].map(({ u, p, color, bg, role }) => (
                  <button key={u} onClick={() => fillHint(u, p)}
                    style={{ display: 'flex', alignItems: 'center', gap: 8, width: '100%', background: 'rgba(255,255,255,0.03)', border: '0.5px solid rgba(255,255,255,0.06)', borderRadius: 8, padding: '8px 10px', cursor: 'pointer', marginBottom: 6, textAlign: 'left' }}>
                    <span style={{ fontSize: 12, fontWeight: 500, color }}>{u}</span>
                    <span style={{ fontSize: 12, color: 'rgba(255,255,255,0.25)' }}>/ {p}</span>
                    <span style={{ marginLeft: 'auto', fontSize: 11, padding: '2px 7px', borderRadius: 10, background: bg, color }}>{role}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <style>{`
        @keyframes spin { from{transform:rotate(0deg)} to{transform:rotate(360deg)} }
        input::placeholder { color: rgba(255,255,255,0.2); }
        input:focus { outline: none; }
        * { box-sizing: border-box; }
      `}</style>
    </div>
  )
}
