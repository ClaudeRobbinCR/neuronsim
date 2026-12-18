@echo off
REM Double-click to rebuild the portable app in dist\app and refresh the Desktop shortcut.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0build.ps1" -Shortcut
pause
