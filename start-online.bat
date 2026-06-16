@echo off
chcp 65001 >nul
title 维修管理系统（带外网映射）

echo ╔══════════════════════════════════════════╗
echo ║   金希悦电脑店 · 售后维修管理系统        ║
echo ║         （带自动外网映射）               ║
echo ╚══════════════════════════════════════════╝
echo.

cd /d "%~dp0"

:: 检查 node
where node >nul 2>&1
if %errorlevel% neq 0 (
    echo [错误] 未检测到 Node.js，请先安装 Node.js
    pause
    exit /b 1
)

:: 检查依赖
set NEED_INSTALL=0
if not exist "node_modules" (
    set NEED_INSTALL=1
) else if not exist "node_modules\express" (
    set NEED_INSTALL=1
) else if not exist "node_modules\multer" (
    set NEED_INSTALL=1
)

if %NEED_INSTALL% equ 1 (
    echo [安装] 检测到依赖未安装或不全，正在自动安装...
    if exist "modules.zip" (
        echo [安装] 发现本地依赖包 modules.zip，尝试解压...
        powershell -Command "try { Expand-Archive -Path '%~dp0modules.zip' -DestinationPath '%~dp0' -Force; Write-Host '[完成] 依赖包解压成功' -ForegroundColor Green } catch { Write-Host '[提示] 解压失败，尝试联网安装...' -ForegroundColor Yellow; exit 1 }" 2>nul
        if %errorlevel% neq 0 goto :INSTALL_NPM_ONLINE
    ) else (
        echo [安装] 未找到本地依赖包，尝试联网安装...
        :INSTALL_NPM_ONLINE
        echo [安装] 正在执行 npm install...
        call npm install --no-optional --loglevel=error
        if %errorlevel% neq 0 (
            echo [错误] npm install 失败
            pause
            exit /b 1
        )
    )
    if not exist "node_modules\express" (
        echo [错误] 核心依赖安装失败，请手动执行: npm install
        pause
        exit /b 1
    )
    echo [完成] 依赖安装成功！
    echo.
)

:: 检查端口 80
echo [检查] 检测端口 80 状态...
set PID=
for /f "tokens=5" %%a in ('netstat -ano ^| findstr ":80 " ^| findstr "LISTENING"') do set PID=%%a
if defined PID (
    echo [提示] 端口 80 已被进程 PID:%PID% 占用，正在停止...
    taskkill /F /PID %PID% >nul 2>&1
    ping 127.0.0.1 -n 2 >nul
)

:: 清除旧隧道进程
taskkill /F /FI "WINDOWTITLE eq 维修管理系统-隧道" >nul 2>&1

:: 启动外网映射（后台新窗口）
echo [启动] 正在建立外网映射...
start "维修管理系统-隧道" /min cmd /c "title 维修管理系统-隧道 && node tunnel.js && pause"

:: 启动服务器
echo.
echo [启动] 正在启动维修管理系统...
echo.
echo ╔══════════════════════════════════════════╗
echo ║                                          ║
echo ║  本地访问:  http://localhost              ║
echo ║  局域网:    http://本机IP                 ║
echo ║                                          ║
echo ║  外网映射启动中...                        ║
echo ║  请查看"外网映射"窗口获取公网地址          ║
echo ║                                          ║
echo ║  默认账号: admin / admin123               ║
echo ║  按 Ctrl+C 停止服务                      ║
echo ╚══════════════════════════════════════════╝
echo.

node app.js

echo.
echo 服务已停止
taskkill /F /FI "WINDOWTITLE eq 维修管理系统-隧道" >nul 2>&1
echo.
echo 按任意键退出...
pause >nul
