@echo off
setlocal
cd /d "%~dp0"

echo Building MindMate APK locally...
echo.
echo This requires:
echo - Java JDK installed
echo - Android Studio / Android SDK installed
echo - ANDROID_HOME or ANDROID_SDK_ROOT configured
echo.

where java >nul 2>nul
if errorlevel 1 (
  echo Java was not found. Install Android Studio or JDK 17 first.
  pause
  exit /b 1
)

if not exist android\gradlew.bat (
  echo Android native folder not found. Creating it with Expo prebuild...
  call npx expo prebuild --platform android
  if errorlevel 1 (
    echo Expo prebuild failed.
    pause
    exit /b 1
  )
)

call android\gradlew.bat -p android assembleDebug
if errorlevel 1 (
  echo Gradle APK build failed.
  pause
  exit /b 1
)

echo.
echo APK created here:
echo %cd%\android\app\build\outputs\apk\debug\app-debug.apk
pause
