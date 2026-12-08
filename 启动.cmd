@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo.
echo  ================================
echo   Yunzhen Ledger - local preview
echo  ================================
echo.
if not exist node_modules (
  echo  First run: installing dependencies...
  echo  This may take 2-5 minutes. Please wait.
  echo.
  call npm install --registry=https://registry.npmmirror.com
)
echo.
echo  Starting server... browser will open in about 8 seconds.
echo  If it does not open, visit: http://localhost:3000
echo  Keep this window open while you use the app.
echo  Close this window (or press Ctrl+C) to stop.
echo.
start "" cmd /c "ping -n 9 127.0.0.1 >nul & explorer http://localhost:3000"
call npm run dev
pause
