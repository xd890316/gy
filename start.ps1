# 维修管理系统 - 一键启动脚本 (PowerShell)
$ErrorActionPreference = "Stop"
$scriptPath = Split-Path -Parent $MyInvocation.MyCommand.Definition
Set-Location $scriptPath

Write-Host "╔══════════════════════════════════════╗" -ForegroundColor Cyan
Write-Host "║     电脑店售后维修管理系统          ║" -ForegroundColor Cyan
Write-Host "╚══════════════════════════════════════╝" -ForegroundColor Cyan
Write-Host ""

# 检查 Node.js
$nodeVer = node --version 2>$null
if (-not $nodeVer) {
    Write-Host "[错误] 未检测到 Node.js，请先安装 Node.js" -ForegroundColor Red
    Write-Host "下载地址: https://nodejs.org/" -ForegroundColor Yellow
    Read-Host "按回车键退出"
    exit 1
}
Write-Host "[检查] Node.js $nodeVer"

# 检查依赖
if (-not (Test-Path "node_modules")) {
    if (Test-Path "modules.zip") {
        Write-Host "[安装] 检测到本地依赖包，正在解压..." -ForegroundColor Yellow
        Write-Host "[安装] 正在解压 modules.zip..." -ForegroundColor Yellow
        try {
            Expand-Archive -Path "modules.zip" -DestinationPath "node_modules" -Force
            Write-Host "[完成] 依赖包解压成功！" -ForegroundColor Green
        } catch {
            Write-Host "[错误] 解压失败: $_" -ForegroundColor Red
            exit 1
        }
        if (-not (Test-Path "node_modules\express")) {
            Write-Host "[安装] 解压后依赖不完整，尝试联网安装..." -ForegroundColor Yellow
            npm install --silent
            if ($LASTEXITCODE -ne 0) { Read-Host "按回车键退出"; exit 1 }
        }
        Write-Host "[完成] 依赖就绪！" -ForegroundColor Green
        Write-Host ""
    } else {
        Write-Host "[安装] 检测到依赖未安装，正在自动安装..." -ForegroundColor Yellow
        Write-Host "[安装] 首次安装可能需要 1-3 分钟，请耐心等待..." -ForegroundColor Yellow
        Write-Host ""
        npm install --silent
        if ($LASTEXITCODE -ne 0) {
            Write-Host "[错误] 依赖安装失败" -ForegroundColor Red
            Read-Host "按回车键退出"
            exit 1
        }
        Write-Host "[完成] 依赖安装成功！" -ForegroundColor Green
        Write-Host ""
    }
} elseif (-not (Test-Path "node_modules\express")) {
    Write-Host "[修复] 检测到依赖不完整，重新安装..." -ForegroundColor Yellow
    npm install --silent
} else {
    Write-Host "[检查] 依赖已就绪" -ForegroundColor Green
}

# 检查端口 80，占用则自动杀掉
Write-Host "[检查] 检测端口 80 状态..." -ForegroundColor Gray
$existing = netstat -ano | Select-String ":80 " | Select-String "LISTENING"
if ($existing) {
    $pid = ($existing -split '\s+')[-1]
    Write-Host "[提示] 端口 80 已被进程 PID:$pid 占用，正在停止..." -ForegroundColor Yellow
    Stop-Process -Id $pid -Force -ErrorAction SilentlyContinue
    Write-Host "[完成] 已停止旧进程" -ForegroundColor Green
    Start-Sleep -Seconds 1
}

# 启动服务器
Write-Host ""
Write-Host "[启动] 正在启动维修管理系统..." -ForegroundColor Green
Write-Host ""
Write-Host "本地访问: http://localhost" -ForegroundColor White
Write-Host "局域网访问: http://本机IP（直接输地址，不用输端口）" -ForegroundColor Cyan
Write-Host "默认账号: admin / admin123" -ForegroundColor White
Write-Host ""
Write-Host "按 Ctrl+C 可停止服务" -ForegroundColor Gray
Write-Host "========================================" -ForegroundColor Gray
Write-Host ""

node app.js

Write-Host "`n服务已停止" -ForegroundColor Yellow
Read-Host "按回车键退出"
