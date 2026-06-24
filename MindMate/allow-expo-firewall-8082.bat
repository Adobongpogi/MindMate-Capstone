@echo off
net session >nul 2>&1
if %errorlevel% neq 0 (
  echo Requesting Administrator permission to allow Expo Metro port 8082...
  powershell -NoProfile -ExecutionPolicy Bypass -Command "Start-Process -FilePath '%~f0' -Verb RunAs"
  exit /b
)

echo Adding Windows Firewall rule for MindMate Expo Metro port 8082...
netsh advfirewall firewall add rule name="MindMate Expo Metro 8082" dir=in action=allow protocol=TCP localport=8082
echo.
echo Done. You can close this window.
pause
