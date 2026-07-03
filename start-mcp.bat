@echo off
chcp 65001 >nul
title 🏫 校园端 MCP Server
echo ============================================
echo   🏫 校园端 MCP Server (端口 8001)
echo ============================================
echo.
cd /d "%~dp0"
python campus_mcp_server.py
pause
