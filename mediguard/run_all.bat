@echo off
echo ========================================================
echo   Launching MediGuard AI Full Stack Application
echo ========================================================

start "MediGuard AI Backend (Port 8000)" cmd /k "%~dp0start_backend.bat"
ping -n 4 127.0.0.1 >nul
start "MediGuard AI Frontend (Port 5173)" cmd /k "%~dp0start_frontend.bat"

echo.
echo Application started!
echo Frontend: http://localhost:5173
echo Backend:  http://localhost:8000
echo.
