@echo off
rem Double-click to play. Options are passed on, e.g.  Play.bat --editor
title Physical Ball Race
cd /d "%~dp0"

set "PY="
set "CHECK=import sys; sys.exit(sys.version_info < (3, 8))"
python -c "%CHECK%" >nul 2>&1 && set "PY=python"
if not defined PY py -3 -c "%CHECK%" >nul 2>&1 && set "PY=py -3"

if not defined PY (
    echo Physical Ball Race needs Python 3.8 or newer.
    echo Get it from https://www.python.org/downloads/ and tick "Add python.exe to PATH".
    echo.
    pause
    exit /b 1
)

echo Close this window to stop the game.
echo.
%PY% main.py %*
if errorlevel 1 pause
