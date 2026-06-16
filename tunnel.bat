@echo off
chcp 65001 >nul
title 维修管理系统-外网映射

cd /d "%~dp0"

:: 检查 ssh
where ssh >nul 2>&1
if %errorlevel% neq 0 (
    echo [错误] 未检测到 SSH，外网映射不可用
    echo 本地服务不受影响
    pause
    exit /b 1
)

:: 连接到 serveo.net 隧道服务
:: 将本地 80 端口映射到公网
echo.
echo ╔══════════════════════════════════════╗
echo ║   正在建立外网映射...                ║
echo ║   首次连接可能需要 5-10 秒            ║
echo ╚══════════════════════════════════════╝
echo.

ssh -o StrictHostKeyChecking=no -o ServerAliveInterval=30 -R 80:localhost:80 serveo.net 2>&1

echo.
echo 外网映射已断开
pause
