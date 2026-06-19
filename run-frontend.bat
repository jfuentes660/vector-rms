@echo off
:: ---------------------------------------------------------
:: Vector RMS -- run-frontend.bat
:: Author: J. Fuentes  |  v5.1  |  2026-06-19
::
:: Installs npm deps (first run only), starts Vite dev server.
:: Proxies /api/* to http://localhost:8000 -- backend must be running.
:: ---------------------------------------------------------

cd /d "%~dp0"

if not exist node_modules (
    echo Installing frontend dependencies (first run -- a few minutes)...
    npm install
    if errorlevel 1 (
        echo.
        echo  npm install failed. Is Node 18+ installed?
        pause
        exit /b 1
    )
)

echo.
echo  ================================================
echo   Vector RMS -- Frontend (Vite)
echo   http://localhost:5173
echo  ================================================
echo.
npm run dev
pause
