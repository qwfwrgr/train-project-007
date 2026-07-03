@echo off
chcp 65001 >nul
echo 正在停止所有服务...
taskkill /f /im "uvicorn" >nul 2>&1
taskkill /f /im "node.exe" >nul 2>&1
echo ✅ 已停止所有服务
pause
