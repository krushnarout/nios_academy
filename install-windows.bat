@echo off
title NIOS Dashboard - Install
cd /d "%~dp0"
rem Double-click to install, or to install an update. Does everything: settings, download, build, shortcuts.
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is not installed yet.
  echo.
  echo 1. The Node.js website opens now. Download the LTS version and install it ^(click Next through everything^).
  echo 2. Then double-click install-windows.bat again.
  start "" https://nodejs.org
  echo.
  pause
  exit /b 1
)
node scripts\install.mjs
echo.
pause
