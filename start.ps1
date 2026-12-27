# Start both Django backend and React frontend in separate terminal windows
$root = Split-Path -Parent $MyInvocation.MyCommand.Path

Write-Host "Starting Tea Shop Daily Management System..." -ForegroundColor Yellow

Start-Process powershell -ArgumentList @(
    "-NoExit",
    "-Command",
    "Set-Location '$root\backend'; .\.venv\Scripts\python.exe manage.py migrate; .\.venv\Scripts\python.exe manage.py runserver 127.0.0.1:8000"
)

Start-Process powershell -ArgumentList @(
    "-NoExit",
    "-Command",
    "Set-Location '$root\frontend'; npm run dev"
)

Write-Host ""
Write-Host "Backend API:  http://127.0.0.1:8000/api/" -ForegroundColor Green
Write-Host "Frontend App: http://localhost:5173/" -ForegroundColor Green
