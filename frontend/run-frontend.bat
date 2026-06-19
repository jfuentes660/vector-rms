@echo off
cd /d "%~dp0"

:: Vector RMS -- run-frontend.bat
:: Author: J. Fuentes | v5.1 | 2026-06-19
:: Checks Node version, pins Vite to a compatible version, installs deps, starts Vite.

:: Check Node is installed at all
where node >nul 2>&1
if errorlevel 1 (
    echo.
    echo  ERROR: Node.js not found on PATH.
    echo  Download Node 22 LTS from https://nodejs.org and reinstall.
    echo.
    pause
    exit /b 1
)

:: Get Node major version
for /f "tokens=1 delims=." %%v in ('node -e "process.stdout.write(process.versions.node)"') do set NODE_MAJOR=%%v

:: Vite 8 needs Node 20.19+ or 22+. Node 21 is not supported.
:: Pin to Vite 5 for Node 18-21, allow latest for Node 22+.
if %NODE_MAJOR% LSS 18 (
    echo.
    echo  ERROR: Node.js %NODE_MAJOR% is too old. Minimum required is Node 18.
    echo  Download Node 22 LTS from https://nodejs.org
    echo.
    pause
    exit /b 1
)

if %NODE_MAJOR% LSS 22 (
    echo  Node %NODE_MAJOR% detected -- pinning Vite to v5 for compatibility.
    :: Force Vite 5 in package.json devDependencies before install
    node -e "const fs=require('fs');const p=JSON.parse(fs.readFileSync('package.json'));p.devDependencies.vite='^5.4.21';p.devDependencies['@vitejs/plugin-react']='^4.3.1';fs.writeFileSync('package.json',JSON.stringify(p,null,2));"
) else (
    echo  Node %NODE_MAJOR% detected -- using latest Vite.
)

echo.
echo  Installing/updating frontend dependencies...
call npm install
if errorlevel 1 (
    echo.
    echo  npm install failed. Check the output above for details.
    pause
    exit /b 1
)

echo.
echo  ================================================
echo   Vector RMS -- Frontend (Vite)
echo   http://localhost:5173
echo  ================================================
echo.
call npm run dev
pause
