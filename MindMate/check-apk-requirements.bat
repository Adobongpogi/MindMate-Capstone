@echo off
setlocal

echo MindMate APK requirements check
echo ===============================
echo.

echo Checking EAS CLI...
where eas >nul 2>nul
if errorlevel 1 (
  echo [MISSING] eas-cli
  echo           Install with: npm install -g eas-cli
) else (
  echo [OK] eas-cli found
  eas --version
)

echo.
echo Checking Java...
where java >nul 2>nul
if errorlevel 1 (
  echo [MISSING] Java / JDK
  echo           Install Android Studio or JDK 17.
) else (
  echo [OK] Java found
  java -version
)

echo.
echo Checking Android SDK...
if "%ANDROID_HOME%"=="" (
  if "%ANDROID_SDK_ROOT%"=="" (
    echo [MISSING] ANDROID_HOME / ANDROID_SDK_ROOT
    echo           Install Android Studio and open SDK Manager once.
  ) else (
    echo [OK] ANDROID_SDK_ROOT=%ANDROID_SDK_ROOT%
  )
) else (
  echo [OK] ANDROID_HOME=%ANDROID_HOME%
)

echo.
echo Checking ADB...
where adb >nul 2>nul
if errorlevel 1 (
  echo [MISSING] adb
) else (
  echo [OK] adb found
)

echo.
echo If EAS CLI is OK, run:
echo   npm run build:apk
echo.
echo If Java and Android SDK are OK, run:
echo   npm run prebuild:android
echo   npm run build:apk:local
echo.
pause
