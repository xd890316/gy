@echo off
chcp 65001 >nul
title 维修管理系统 - 生产模式
echo ========================================
echo   维修管理系统 - 生产模式启动
echo ========================================
echo.

:: 设置环境变量
set NODE_ENV=production
set PORT=80
set HTTPS_PORT=3443
set SESSION_SECRET=%RANDOM%%RANDOM%%RANDOM%%RANDOM%
set NODE_PATH=node_modules

:: 检查 node
where node >nul 2>&1
if %errorlevel% neq 0 (
    echo [错误] 未找到 Node.js，请先安装 Node.js
    pause
    exit /b 1
)

echo [信息] Node.js 版本:
node -v
echo.

echo [启动] 正在启动服务...
echo [信息] HTTP 端口: 80
echo [信息] HTTPS 端口: 3443
echo [信息] 会话密钥: 已自动生成
echo [信息] 环境模式: production
echo.
echo [提示] 首次启动后请立即修改默认密码 admin/admin123
echo [提示] 如需自定义端口，请编辑本文件修改 PORT 值
echo.

:: 启动
node app.js

pause
