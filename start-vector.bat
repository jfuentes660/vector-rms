@echo off
setlocal

:: ---------------------------------------------------------
:: Vector RMS -- start-vector.bat
:: Author: J. Fuentes  |  v5.1  |  2026-06-19
::
:: Dev launcher -- opens backend and frontend in separate windows.
:: For production (single port), use build\local-exe\start-prod.bat
:: ---------------------------------------------------------

set "ROOT=%~dp0"

if exist "%ROOT%backend\run-backend.bat" goto :found
if exist "%ROOT%rms\backend\run-backend.bat" (
    set "ROOT=%ROOT%rms\"
    goto :found
)

echo.
echo  Could not find project folders.
echo  Make sure start-vector.bat is in the same folder as backend\ and frontend\.
echo.
pause
exit /b 1

:found
echo.
echo  ================================================
echo   Vector RMS v5.1  --  Starting dev servers
echo  ================================================
echo.
echo  Backend   -^>  http://localhost:8000
echo  Frontend  -^>  http://localhost:5173
echo.
echo  Heads up: Ollama should be running for AI summaries.
echo  If it's not, the app still works -- scoring runs without it.
echo  Start Ollama: ollama serve  (in a separate terminal)
echo.

start "Vector -- Backend (FastAPI :8000)"  /D "%ROOT%backend"  cmd /k run-backend.bat
start "Vector -- Frontend (Vite :5173)"    /D "%ROOT%frontend" cmd /k run-frontend.bat

echo  Two windows opened. Wait for both to finish starting up,
echo  then open http://localhost:5173 in your browser.
echo.
echo  Default login: admin / admin
echo.
pause
