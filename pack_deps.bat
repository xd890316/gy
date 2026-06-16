@echo off
chcp 65001 >nul
title 打包依赖 - 维修管理系统

echo ╔══════════════════════════════════════╗
echo ║     打包依赖包到 modules.zip        ║
echo ╚══════════════════════════════════════╝
echo.

cd /d "%~dp0"

:: 检查 node_modules 是否存在
if not exist "node_modules" (
    echo [错误] node_modules 不存在，请先运行 npm install
    pause
    exit /b 1
)

:: 删除旧的 zip
if exist "modules.zip" (
    del "modules.zip"
)

echo [打包] 正在压缩 node_modules 到 modules.zip...
echo [打包] 请耐心等待...

powershell -Command "Compress-Archive -Path '%~dp0node_modules\*' -DestinationPath '%~dp0modules.zip' -CompressionLevel Optimal" >nul

if %errorlevel% equ 0 (
    for %%A in ("modules.zip") do set size=%%~zA
    set /a mb=%size% / 1048576
    echo [完成] 打包成功！文件大小: %mb% MB
    echo.
    echo 现在可以把整个项目文件夹复制到其他电脑了。
    echo 其他电脑运行 start.bat 时会自动从 modules.zip 解压。
) else (
    echo [错误] 打包失败
)

echo.
pause
