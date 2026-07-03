@echo off
chcp 65001 >nul
title 🖥️ 学生端前端
cd /d %~dp0school-student\frontend
echo 启动前端开发服务器...
npm run dev
pause
