@echo off
chcp 65001 >nul
title 🎒 校园AI助手 - 学生端启动器
echo ============================================
echo     🎒 校园AI助手 - 学生端
echo ============================================
echo.

set PROJECT_DIR=%~dp0school-student
set BACKEND_DIR=%PROJECT_DIR%\backend
set FRONTEND_DIR=%PROJECT_DIR%\frontend

echo [1/2] 启动学生端后端 (端口 8002)...
start "学生端后端" cmd /c "cd /d %BACKEND_DIR% && python -m uvicorn main:app --host 0.0.0.0 --port 8003 --reload"
timeout /t 3 /nobreak >nul

echo [2/2] 启动前端开发服务器 (端口 5173)...
start "前端" cmd /c "cd /d %FRONTEND_DIR% && npm run dev"
timeout /t 2 /nobreak >nul

echo.
echo ============================================
echo  🎉 服务启动完成!
echo ============================================
echo.
echo  🖥️  前端页面: http://localhost:5173
echo  🐍  后端 API: http://localhost:8002
echo.
echo  📌 请确保校园端 MCP Server 已在 localhost:8001 运行
echo.
echo  按任意键关闭此窗口...
pause >nul
