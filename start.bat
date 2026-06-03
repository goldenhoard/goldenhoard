@echo off
chcp 65001 >nul
echo ================================
echo   AI 模拟面试
echo ================================
echo.

cd /d "%~dp0"

:: Check if API key is set
findstr /C:"sk-your-api-key-here" .env >nul 2>&1
if %errorlevel% equ 0 (
    echo ⚠️  请在 .env 文件中设置你的 DEEPSEEK_API_KEY
    echo    获取地址：https://platform.deepseek.com/api_keys
    echo.
    start "" "https://platform.deepseek.com/api_keys"
    pause
    exit /b 1
)

:: Check if node_modules exists
if not exist node_modules\ (
    echo 📦 正在安装依赖，请稍候...
    call npm install
    echo.
)

echo 🚀 启动服务中...
echo 📱 浏览器打开 http://localhost:3000
echo ❌ 按 Ctrl+C 停止服务
echo.

start "" "http://localhost:3000"
npm start
pause
