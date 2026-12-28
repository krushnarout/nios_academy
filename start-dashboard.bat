@echo off
title NIOS Dashboard
rem Starts the dashboard and opens it in the browser.
rem Keep this window open (you can minimise it): closing it stops the dashboard.
cd /d "%~dp0"
if not exist ".next\BUILD_ID" (
  echo The dashboard isn't installed yet. Double-click install-windows.bat first.
  pause
  exit /b 1
)
rem The auto-start shortcut passes /background, so the browser doesn't pop up every time the laptop starts
if /i not "%~1"=="/background" start "" /b node scripts\open-when-ready.mjs
call npm start
echo.
echo The dashboard stopped. Read the message above, then press any key to close this window.
pause >nul
