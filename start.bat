@echo off
chcp 65001 >nul
cd /d "%~dp0"

if not exist "node_modules" (
  echo Installing dependencies...
  call npm install
  if errorlevel 1 (
    echo Failed to install dependencies.
    pause
    exit /b 1
  )
)

echo Starting LIVE MARKET...
call npm run app
if errorlevel 1 (
  echo.
  echo App exited with an error.
  pause
)
