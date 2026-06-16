@echo off
chcp 65001 >nul
title 维修管理系统

cd /d "%~dp0"

:: ========== 1. 自动检测/下载 Node.js ==========
:NODE_CHECK
where node >nul 2>&1
if %errorlevel% equ 0 (
    set NODE_BIN=node
    echo [检查] Node.js 已就绪
    goto :DEPS_CHECK
)

:: 检查便携版是否已下载
if exist "node\node.exe" (
    set "PATH=%~dp0node;%PATH%"
    set NODE_BIN=node
    echo [检查] 使用本地便携版 Node.js
    goto :DEPS_CHECK
)

:: 自动下载便携版 Node.js
echo.
echo ============================================
echo    正在自动下载 Node.js（约30MB）
echo    请耐心等待，完成后自动安装依赖...
echo ============================================
echo.

set NODE_URL=https://nodejs.org/dist/v20.11.1/node-v20.11.1-win-x64.zip
set NODE_ZIP=%~dp0node_temp.zip
set NODE_DIR=%~dp0node

:: 用 PowerShell 下载
powershell -Command "
try {
    Write-Host '[下载] 正在下载 Node.js...' -ForegroundColor Cyan;
    [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12;
    $wc = New-Object System.Net.WebClient;
    $wc.DownloadFile('%NODE_URL%', '%NODE_ZIP%');
    Write-Host '[下载] 下载完成，正在解压...' -ForegroundColor Cyan;
    Expand-Archive -Path '%NODE_ZIP%' -DestinationPath '%NODE_DIR%_tmp' -Force;
    Move-Item -Path '%NODE_DIR%_tmp\node-v20.11.1-win-x64\*' -Destination '%NODE_DIR%\' -Force;
    Remove-Item -Path '%NODE_DIR%_tmp' -Recurse -Force -ErrorAction SilentlyContinue;
    Remove-Item -Path '%NODE_ZIP%' -Force -ErrorAction SilentlyContinue;
    Write-Host '[完成] Node.js 下载解压成功！' -ForegroundColor Green;
} catch {
    Write-Host '[错误] 下载失败: ' + $_.Exception.Message -ForegroundColor Red;
    exit 1;
}
" >nul 2>&1

if %errorlevel% neq 0 (
    echo.
    echo [错误] 自动下载 Node.js 失败！
    echo 请手动下载后解压到 node 目录：
    echo %NODE_URL%
    pause
    exit /b 1
)

if not exist "node\node.exe" (
    echo [错误] Node.js 解压后未找到 node.exe
    pause
    exit /b 1
)

set "PATH=%~dp0node;%PATH%"
set NODE_BIN=node
echo [完成] Node.js 已就绪
echo.

:: ========== 2. 检查/安装依赖 ==========
:DEPS_CHECK
set NEED_INSTALL=0
if not exist "node_modules" (
    set NEED_INSTALL=1
) else if not exist "node_modules\express" (
    set NEED_INSTALL=1
) else if not exist "node_modules\multer" (
    set NEED_INSTALL=1
) else if not exist "node_modules\helmet" (
    set NEED_INSTALL=1
)

if %NEED_INSTALL% equ 1 (
    echo ============================================
    echo    正在安装依赖包
    echo    首次安装需要 1-3 分钟，请耐心等待...
    echo ============================================
    echo.
    if exist "modules.zip" (
        echo [安装] 发现本地依赖包，正在解压...
        powershell -Command "
        try {
            Expand-Archive -Path '%~dp0modules.zip' -DestinationPath '%~dp0' -Force;
        } catch {
            exit 1
        }
        " >nul 2>&1
        if %errorlevel% equ 0 (
            if exist "node_modules\express" (
                echo [完成] 依赖包解压成功
                goto :DEPS_VERIFY
            )
        )
        echo [提示] 解压不完整，将通过 npm 安装...
    )

    echo [安装] 正在执行 npm install（联网下载依赖包）...
    echo.
    call npm install --no-optional --loglevel=error
    if %errorlevel% neq 0 (
        echo.
        echo [错误] npm install 失败！
        echo 请手动执行: npm install
        pause
        exit /b 1
    )

    :DEPS_VERIFY
    if not exist "node_modules\express" (
        echo [错误] 核心依赖安装失败，请手动执行: npm install
        pause
        exit /b 1
    )
    echo [完成] 依赖安装成功！
    echo.
) else (
    echo [检查] 依赖已就绪
)

:: ========== 3. 检查端口 80 ==========
echo [检查] 检测端口 80 状态...
set PID=
for /f "tokens=5" %%a in ('netstat -ano ^| findstr ":80 " ^| findstr "LISTENING"') do set PID=%%a
if defined PID (
    echo [提示] 端口 80 已被进程 PID:%PID% 占用，正在停止...
    taskkill /F /PID %PID% >nul 2>&1
    ping 127.0.0.1 -n 2 >nul
)

:: ========== 4. 启动服务器 ==========
echo.
echo ============================================
echo   高邮金希悦电脑店售后维修管理系统
echo ============================================
echo.
echo 本地访问: http://localhost
echo 局域网访问: http://本机IP
echo 默认账号: admin / admin123
echo.
echo 按 Ctrl+C 可停止服务
echo ============================================
echo.

%NODE_BIN% app.js

echo.
echo 服务已停止
pause