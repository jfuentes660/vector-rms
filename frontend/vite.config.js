/* Vector RMS — vite.config.js  |  Author: J. Fuentes  |  v5.1  |  2026-06-19 */
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// During local prototyping the React dev server (port 5173) proxies
// /api calls to the FastAPI dev server (port 8000). In server mode the
// app is built with `npm run build` and served directly by FastAPI, so
// this proxy is not used.
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': {
        target: 'http://localhost:8000',
        changeOrigin: true,
      },
    },
  },
})
