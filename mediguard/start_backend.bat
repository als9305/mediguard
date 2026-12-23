@echo off
echo ========================================================
echo   Starting MediGuard AI Backend (FastAPI + SQLite)
echo ========================================================
cd /d "%~dp0"
if exist "%~dp0backend\venv\Scripts\python.exe" (
    "%~dp0backend\venv\Scripts\python.exe" -m uvicorn backend.main:app --host 0.0.0.0 --port 8000 --reload
) else (
    python -m uvicorn backend.main:app --host 0.0.0.0 --port 8000 --reload
)
pause
