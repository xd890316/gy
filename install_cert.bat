@echo off
chcp 65001 >nul
title 一键安装安全证书 - 维修管理系统

echo ╔══════════════════════════════════════╗
echo ║   一键安装 HTTPS 安全证书           ║
echo ║   维修管理系统                      ║
echo ╚══════════════════════════════════════╝
echo.

:: 检查是否以管理员身份运行
net session >nul 2>&1
if %errorlevel% neq 0 (
    echo [错误] 请以管理员身份运行此脚本！
    echo.
    echo 操作步骤：右键点击 install_cert.bat → 以管理员身份运行
    echo.
    pause
    exit /b 1
)

:: 获取服务器 IP
set SERVER_IP=
set /p SERVER_IP=请输入服务器 IP 地址（例如 192.168.10.120）:
if "%SERVER_IP%"=="" (
    echo [错误] IP 地址不能为空
    pause
    exit /b 1
)

echo.
echo [下载] 正在从 http://%SERVER_IP% 下载证书（端口80）...
echo.

:: 下载证书文件（使用 PowerShell 替代 certutil 下载，兼容性更好）
powershell -Command "try { $wc = New-Object System.Net.WebClient; $wc.DownloadFile('http://%SERVER_IP%/server.cert', '%~dp0server.cert'); Write-Host '[完成] 证书下载成功' -ForegroundColor Green } catch { Write-Host '[错误] 无法连接到服务器: ' + $_.Exception.Message -ForegroundColor Red; exit 1 }" 2>nul

if not exist "%~dp0server.cert" (
    echo [错误] 证书下载失败，请检查：
    echo   1. IP 地址是否正确
    echo   2. 服务器是否已启动
    echo   3. 本机和服务器是否在同一网络
    pause
    exit /b 1
)

:: 安装证书
echo.
echo [安装] 正在安装证书到受信任根证书颁发机构...
certutil -addstore -f Root "%~dp0server.cert" >nul 2>&1

if %errorlevel% equ 0 (
    echo [完成] 证书安装成功！
    echo.
    echo 现在可以安全访问:
    echo   https://%SERVER_IP%:3443
    echo.
    echo 浏览器打开后，直接使用即可，不再提示安全警告。
) else (
    echo [错误] 证书安装失败，错误码: %errorlevel%
    echo.
    echo 请手动安装：
    echo   1. 打开浏览器访问 http://%SERVER_IP%:3000/server.cert
    echo   2. 下载后双击 server.cert
    echo   3. 选择 "安装证书" → "本地计算机"
    echo   4. 选择 "受信任的根证书颁发机构"
    echo   5. 完成
)

:: 清理临时文件
del "%~dp0server.cert" >nul 2>&1

echo.
echo 按任意键退出...
pause >nul
