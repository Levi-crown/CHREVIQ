$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
Write-Host "Starting CHREVIQ (Python FastAPI) at http://127.0.0.1:8000 ..." -ForegroundColor Cyan
Set-Location "$Root\backend"
uv run uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
