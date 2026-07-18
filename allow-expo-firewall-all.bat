@echo off
net session >nul 2>&1
if %errorlevel% neq 0 (
  echo Requesting Administrator permission to allow MindMate Expo Metro ports...
  powershell -NoProfile -ExecutionPolicy Bypass -Command "Start-Process -FilePath '%~f0' -Verb RunAs"
  exit /b
)

echo Removing old MindMate Expo firewall rules if they exist...
netsh advfirewall firewall delete rule name="MindMate Expo Metro 8082" >nul 2>&1
netsh advfirewall firewall delete rule name="MindMate Expo Metro All" >nul 2>&1

echo Adding Windows Firewall rule for MindMate Expo Metro port 8082 on all profiles...
netsh advfirewall firewall add rule name="MindMate Expo Metro 8082" dir=in action=allow protocol=TCP localport=8082 profile=any

echo Adding Windows Firewall rule for Node.js on all profiles...
netsh advfirewall firewall add rule name="MindMate Expo Node.js" dir=in action=allow program="%ProgramFiles%\nodejs\node.exe" profile=any

echo.
echo Done. Restart Expo, then scan the NEW QR code in Expo Go.
echo If it still times out, open this on your phone browser:
echo http://192.168.1.2:8082
pause
