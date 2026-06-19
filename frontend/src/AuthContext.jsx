/*
 * Vector RMS — AuthContext.jsx
 * Author: J. Fuentes
 * Created: 2026-06-18  |  Last updated: 2026-06-19  |  v5.1
 *
 * Global auth state — JWT in localStorage, /me call on mount to
 * validate the token and hydrate user info. login/logout exposed
 * via context so any component can use them without prop drilling.
 */

import { createContext, useContext, useState, useEffect, useCallback } from 'react'
import axios from 'axios'

const AuthContext = createContext(null)

const TOKEN_KEY = 'vector_token'
const USER_KEY  = 'vector_user'

// Bare axios for auth calls (no interceptors yet)
const authApi = axios.create({ baseURL: '/api' })

export function AuthProvider({ children }) {
  const [user, setUser]       = useState(() => {
    try { return JSON.parse(localStorage.getItem(USER_KEY)) } catch { return null }
  })
  const [token, setToken]     = useState(() => localStorage.getItem(TOKEN_KEY))
  const [loading, setLoading] = useState(true)
  const [error, setError]     = useState(null)

  // Verify token still valid on mount
  useEffect(() => {
    if (!token) { setLoading(false); return }
    authApi.get('/auth/me', { headers: { Authorization: `Bearer ${token}` } })
      .then(r => { setUser(r.data); setLoading(false) })
      .catch(() => { logout(); setLoading(false) })
  }, [])

  const login = useCallback(async (username, password) => {
    setError(null)
    const form = new URLSearchParams()
    form.append('username', username)
    form.append('password', password)
    const res = await authApi.post('/auth/login', form, {
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    })
    const { access_token, user: userData } = res.data
    localStorage.setItem(TOKEN_KEY, access_token)
    localStorage.setItem(USER_KEY, JSON.stringify(userData))
    setToken(access_token)
    setUser(userData)
    return userData
  }, [])

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY)
    localStorage.removeItem(USER_KEY)
    setToken(null)
    setUser(null)
  }, [])

  return (
    <AuthContext.Provider value={{ user, token, loading, error, setError, login, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}

export function useRequireAuth() {
  return useContext(AuthContext)
}
