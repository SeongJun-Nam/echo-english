@echo off
setlocal
cd /d "%~dp0"

set "PYTHON=C:\Users\Desktop\.cache\codex-runtimes\codex-primary-runtime\dependencies\python\python.exe"
if not exist "%PYTHON%" set "PYTHON=python"

set "PORT=8766"
set "RUN_ID=%RANDOM%%RANDOM%"

start "ListenAndSay local server" cmd /k ""%PYTHON%" server.py --port %PORT%"
timeout /t 2 /nobreak >nul
start "" "http://127.0.0.1:%PORT%/?v=%RUN_ID%"

echo ListenAndSay is running at http://127.0.0.1:%PORT%/
echo If an old 127.0.0.1:8765 tab is open, close it and use this new tab.
echo If the server window says the address is already in use, close the old local server window and run start-app.cmd again.
echo Keep the ListenAndSay local server window open while using the app.
timeout /t 4 /nobreak >nul
