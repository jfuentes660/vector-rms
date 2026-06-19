#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────
# Vector RMS — start.sh
# Author: J. Fuentes  |  v5.1  |  2026-06-19
#
# Production launcher (Linux/Mac). Builds the React frontend
# and starts a single FastAPI process serving both the API
# and the static build on port 8000.
#
# For dev mode with hot reload, run backend and frontend
# dev servers separately — see README.md.
# ─────────────────────────────────────────────────────────

set -euo pipefail

cd "$(dirname "$0")"

echo ""
echo "  ================================================"
echo "   Vector RMS v5.1  —  Production build"
echo "  ================================================"
echo ""

echo "==> Building frontend..."
cd frontend
npm install
npm run build
cd ..

echo "==> Installing backend dependencies..."
cd backend
pip install -r requirements.txt --break-system-packages 2>/dev/null || pip install -r requirements.txt

echo ""
echo "  Starting server on http://0.0.0.0:8000"
echo "  Default login: admin / admin"
echo "  Press Ctrl+C to stop."
echo ""

uvicorn app.main:app --host 0.0.0.0 --port 8000
