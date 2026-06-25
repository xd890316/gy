@echo off
cd /d "%~dp0"
echo ================================
echo   Repair System V2.0.125
echo ================================
echo.

:: Use managed Node.js v22 (兼容 better-sqlite3)
set NODE=node
where node >nul 2>nul
if errorlevel 1 (
    echo [!] Node.js not found in PATH
    echo     Trying managed runtime...
    if exist "C:\Users\Administrator\.workbuddy\binaries\node\versions\22.22.2\node.exe" (
        set "NODE=C:\Users\Administrator\.workbuddy\binaries\node\versions\22.22.2\node.exe"
        echo     Found managed Node.js
    ) else (
        echo [!] Cannot find Node.js! Please install Node.js first.
        pause
        exit /b 1
    )
)

echo Using: %NODE%
echo.

:: Step 1
echo [1/3] Checking database...
if not exist "data\system.db" (
    echo   - Creating database...
    "%NODE%" scripts\init_db.js
    if errorlevel 1 (
        echo   !! Database init failed
        pause
        exit /b 1
    )
    echo   OK Database ready
) else (
    echo   OK Database exists
)

:: Step 2
echo [2/3] Checking data migration...
if not exist "data\.MIGRATED" (
    if exist "data.shard.orders.json" (
        echo   - Migrating JSON data to SQLite...
        "%NODE%" scripts\migrate_to_sqlite.js
        if errorlevel 1 (
            echo   !! Migration error
        ) else (
            echo   OK Migration done
        )
    ) else (
        echo   -- No JSON data to migrate
    )
) else (
    echo   OK Already migrated
)

:: Step 3
echo [3/3] Starting server...
echo.
echo   Service: http://localhost:80
echo   Press Ctrl+C to stop
echo.

"%NODE%" app.js

if errorlevel 1 (
    echo !! Server exited with error code: %errorlevel%
    pause
)
