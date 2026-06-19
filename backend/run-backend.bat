@echo off
:: ---------------------------------------------------------
:: Vector RMS -- run-backend.bat
:: Author: J. Fuentes  |  v5.1  |  2026-06-19
::
:: Creates/activates .venv, installs deps, starts FastAPI.
:: Run from the backend\ folder or via start-vector.bat.
:: ---------------------------------------------------------

cd /d "%~dp0"

if not exist .venv (
    echo Creating Python virtual environment...
    python -m venv .venv
    if errorlevel 1 (
        echo.
        echo  Failed to create .venv -- is Python 3.12+ installed and on PATH?
        pause
        exit /b 1
    )
)

call .venv\Scripts\activate.bat

echo Installing backend dependencies...
python -m pip install --upgrade pip --quiet
pip install -r requirements.txt
if errorlevel 1 (
    echo.
    echo  Dependency install failed. If you see a WinError or .deleteme error,
    echo  try deleting backend\.venv and running again with Windows Defender
    echo  real-time protection temporarily disabled.
    pause
    exit /b 1
)

echo.
echo  ================================================
echo   Vector RMS -- Backend (FastAPI)
echo   http://localhost:8000
echo   API docs: http://localhost:8000/docs
echo  ================================================
echo.
uvicorn app.main:app --reload
pause
