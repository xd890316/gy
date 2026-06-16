@echo off
chcp 65001 >nul
title 维修管理系统
echo ========================================
echo   维修管理系统 - 启动器
echo   自动重启模式：按 Ctrl+C 两次退出
echo ========================================
echo.

:loop
echo [%date% %time%] 正在启动服务器...
node app.js
echo [%date% %time%] 服务器已停止，2秒后自动重启...
echo ----------------------------------------
timeout /t 2 /nobreak >nul
goto loop
