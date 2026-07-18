@echo off
cd /d "%~dp0"
echo Starting MindMate Student Expo on offline port 8082...
echo Keep this window open while using Expo Go.
echo.
npx expo start --offline --clear --port 8082
pause
