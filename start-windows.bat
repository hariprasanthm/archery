@echo off
title ArcheryVerse
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo Node.js is not installed. Install the LTS version from https://nodejs.org and run this file again.
  echo.
  pause
  exit /b 1
)
if not exist "node_modules" goto setup
if not exist "client\dist\index.html" goto setup
if not exist "server\.env" goto setup
goto start
:setup
call node scripts\setup.mjs
if errorlevel 1 (
  pause
  exit /b 1
)
:start
echo.
echo Starting ArcheryVerse... the first start downloads a database engine (about 600 MB, once).
echo Open http://localhost:4000 in your browser. Keep this window open; close it to stop the app.
echo.
start "" /b cmd /c "timeout /t 12 >nul && start http://localhost:4000"
call npm start
pause
