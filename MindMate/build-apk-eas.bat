@echo off
setlocal
cd /d "%~dp0"

echo Building MindMate APK with Expo EAS...
echo.
echo This requires:
echo - Internet connection
echo - Expo account login
echo - eas-cli installed globally or available in PATH
echo.

where eas >nul 2>nul
if errorlevel 1 (
  echo eas-cli was not found.
  echo Install it with: npm install -g eas-cli
  echo Then run this file again.
  pause
  exit /b 1
)

eas build -p android --profile preview
pause
