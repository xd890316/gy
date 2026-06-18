@echo off
chcp 65001 >nul
cd /d "%~dp0"

echo ================================
echo   维修管理系统 V2.0.125
echo   SQLite 版
echo ================================
echo.

echo [1/3] 初始化数据库...
if not exist "data\system.db" (
    echo   -> 正在创建数据库...
    node scripts\init_db.js
    if errorlevel 1 (
        echo   !! 数据库初始化失败！
        pause
        exit /b 1
    )
    echo   OK 数据库创建成功
) else (
    echo   OK 数据库已存在
)

echo [2/3] 检查数据迁移...
if not exist "data\.MIGRATED" (
    if exist "data.shard.orders.json" (
        echo   -> 检测到JSON数据，开始迁移...
        node scripts\migrate_to_sqlite.js
        if errorlevel 1 (
            echo   !! 迁移异常
        ) else (
            echo   OK 迁移完成
        )
    ) else (
        echo   -- 无JSON数据需迁移
    )
) else (
    echo   OK 数据已迁移
)

echo [3/3] 启动服务...
echo.
echo   服务地址: http://localhost:80
echo   按 Ctrl+C 停止
echo.

node app.js

if errorlevel 1 (
    echo !! 服务异常退出，错误码: %errorlevel%
    pause
)
