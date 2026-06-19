/* Vector RMS — tailwind.config.js  |  Author: J. Fuentes  |  v5.1  |  2026-06-19 */
/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        canvas: '#1A1A1E',
        surface: '#232328',
        ink: '#F2F2F4',
        structural: '#0D0D10',
        accent: '#3FA0D6',
        'accent-gold': '#E0A23E',
        'status-green': '#27C28A',
        'status-amber': '#E0A23E',
        'status-red': '#E2584A',
        line: 'rgba(255, 255, 255, 0.07)',
        muted: '#9A9AA2',
        faint: '#6B6B74',
      },
      fontFamily: {
        sans: ['"IBM Plex Sans"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        mono: ['"IBM Plex Mono"', 'ui-monospace', 'monospace'],
      },
    },
  },
  plugins: [],
}
