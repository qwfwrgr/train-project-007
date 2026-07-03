@echo off
chcp 65001 >nul
title 🎒 学生端 - 启动中
echo.
echo 🎒 学生端 - 一键启动
echo =============================================
echo.

echo [1/1] 启动学生端后端 (端口 8002)...
start "Student Backend" /B python -m uvicorn main:app --host 0.0.0.0 --port 8003 --reload
timeout /t 3 /nobreak >nul
echo [OK] 学生端后端已启动
echo.
echo =============================================
echo 学生端后端: http://localhost:8002
echo 前端页面:   http://localhost:5173
echo.
echo 📌 请确保校园端 MCP Server 已在 localhost:8001 运行
echo =============================================
timeout /t 10 >nul
