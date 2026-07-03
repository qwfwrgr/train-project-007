@echo off
chcp 65001 >nul
title 🐍 学生端后端
cd /d %~dp0school-student\backend
echo 启动学生端后端...
python -m uvicorn main:app --host 0.0.0.0 --port 8003 --reload
pause
