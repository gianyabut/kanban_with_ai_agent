@echo off
cd /d "%~dp0\.."
docker compose up --build -d
if errorlevel 1 exit /b 1
echo App running at http://localhost:8000
echo Health check: http://localhost:8000/api/health
