/*
 * Vector RMS — api.js
 * Author: J. Fuentes
 * Created: 2026-06-14  |  Last updated: 2026-06-19  |  v5.1
 *
 * Axios instance with JWT interceptor. Every request gets the token
 * from localStorage automatically — no need to pass it manually.
 * 401 responses clear the token and kick the user back to /login.
 */

import axios from 'axios'

const api = axios.create({ baseURL: '/api' })

// attach JWT to every outgoing request
api.interceptors.request.use(config => {
  const token = localStorage.getItem('vector_token')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

// 401 = token expired or invalid — clean up and go to login
api.interceptors.response.use(
  r => r,
  err => {
    if (err.response?.status === 401) {
      localStorage.removeItem('vector_token')
      localStorage.removeItem('vector_user')
      window.location.href = '/login'
    }
    return Promise.reject(err)
  }
)

export default api
