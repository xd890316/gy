@echo off
chcp 65001 >nul
title 维修管理系统 V2.0.125 (SQLite)
cd /d "%~dp0"

echo ================================
echo   维修管理系统 V2.0.125
echo   SQLite 版
echo ================================
echo.

:: Step 1: 检测数据库
echo [1/3] 检测数据库...
if not exist "data\system.db" (
    echo   → 首次启动，正在创建数据库...
    node scripts\init_db.js
    if errorlevel 1 (
        echo   ❌ 数据库初始化失败！
        pause
        exit /b 1
    )
    echo   ✅ 数据库创建成功
) else (
    echo   ✅ 数据库已存在
)

:: Step 2: 检测数据迁移
echo [2/3] 检查数据迁移状态...
if not exist "data\.MIGRATED" (
    if exist "data.shard.orders.json" (
        echo   → 检测到 JSON 数据，开始迁移到 SQLite...
        node scripts\migrate_to_sqlite.js
        if errorlevel 1 (
            echo   ⚠️ 迁移异常，但将继续启动
        ) else (
            echo   ✅ 迁移完成
        )
    ) else (
        echo   ⏭ 无可迁移的 JSON 数据
    )
) else (
    echo   ✅ 数据已迁移
)

:: Step 3: 启动服务
echo [3/3] 启动服务...
echo.
echo   服务地址: http://localhost:80
echo   局域网访问: http://%COMPUTERNAME%:80
echo   按 Ctrl+C 停止服务
echo.

node app.js

if errorlevel 1 (
    echo ❌ 服务异常退出，错误码: %errorlevel%
    pause
)
