# 🎒 学生端 - 一键启动 (PowerShell)
$ErrorActionPreference = "SilentlyContinue"
Write-Host "🎒 学生端 - 一键启动" -ForegroundColor Cyan
Write-Host "=============================================" -ForegroundColor Cyan
Write-Host ""

Write-Host "[1/2] 启动学生端后端 (端口 8002)..." -NoNewline
$backend = Start-Process -WindowStyle Hidden -FilePath "python" -ArgumentList "-m uvicorn main:app --host 0.0.0.0 --port 8002 --reload" -PassThru
Start-Sleep -Seconds 3
Write-Host " [OK]" -ForegroundColor Green

Write-Host "[2/2] 启动前端开发服务器 (端口 5173)..." -NoNewline
Set-Location frontend
$frontend = Start-Process -WindowStyle Hidden -FilePath "npm.cmd" -ArgumentList "run dev" -PassThru
Set-Location ..
Start-Sleep -Seconds 3
Write-Host " [OK]" -ForegroundColor Green

Write-Host ""
Write-Host "=============================================" -ForegroundColor Cyan
Write-Host "🎒 学生端: http://localhost:5173" -ForegroundColor Yellow
Write-Host "📡 后端API: http://localhost:8002/docs" -ForegroundColor Yellow
Write-Host ""
Write-Host "📌 请确保校园端 MCP Server 已在 localhost:8001 运行" -ForegroundColor Magenta
Write-Host ""
Write-Host "按 Ctrl+C 停止所有服务"
pause
