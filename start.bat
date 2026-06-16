@echo off
chcp 65001 >nul
title 维修管理系统
if exist config.bat call config.bat
if "%GH_TOKEN%"=="" (
  echo [信息] 未设置 GH_TOKEN 环境变量，GitHub API 限额较低(60次/小时)
) else (
  echo [信息] GitHub Token 已配置 (5000次/小时)
)
echo ========================================
echo   维修管理系统 - 启动器（自动重启）
echo   按 Ctrl+C 两次退出
echo ========================================
echo.

:loop
echo [%date% %time%] 正在启动服务器...
node app.js
echo [%date% %time%] 服务器已停止，2秒后自动重启...
echo ----------------------------------------
timeout /t 2 /nobreak >nul
goto loop
