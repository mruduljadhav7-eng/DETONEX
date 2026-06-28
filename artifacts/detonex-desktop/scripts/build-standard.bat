@echo off
setlocal enabledelayedexpansion

echo ==========================================================
echo  Detonex Standard Edition — Build Script
echo  Model: mistral:7b-instruct-q4_K_M
echo  Target: Windows x64, 16 GB RAM laptops
echo ==========================================================
echo.

set EDITION=standard
set DETONEX_MODEL=mistral:7b-instruct-q4_K_M
set DETONEX_EDITION=standard

:: ── 1. Check prerequisites ────────────────────────────────────────────────────
where node >nul 2>&1 || (echo [ERROR] Node.js not found. Install from https://nodejs.org & exit /b 1)
where python >nul 2>&1 || (echo [ERROR] Python 3.10+ not found & exit /b 1)
where pnpm >nul 2>&1 || (echo [ERROR] pnpm not found. Install: npm i -g pnpm & exit /b 1)

:: ── 2. Install workspace dependencies ────────────────────────────────────────
echo [1/6] Installing workspace dependencies...
call pnpm install --frozen-lockfile
if errorlevel 1 ( echo [ERROR] pnpm install failed & exit /b 1 )

:: ── 3. Build React frontend ───────────────────────────────────────────────────
echo [2/6] Building Detonex frontend (ballistics-only, desktop mode)...
set VITE_DESKTOP_MODE=true
set VITE_API_URL=
cd artifacts\chem-lab
call pnpm build
if errorlevel 1 ( echo [ERROR] Frontend build failed & exit /b 1 )
cd ..\..

:: Copy renderer output into desktop resources
mkdir artifacts\detonex-desktop\resources\renderer 2>nul
xcopy /E /Y /Q artifacts\chem-lab\dist\public\* artifacts\detonex-desktop\resources\renderer\

:: ── 4. Build API server ───────────────────────────────────────────────────────
echo [3/6] Building API server...
cd artifacts\api-server
call pnpm build
if errorlevel 1 ( echo [ERROR] API server build failed & exit /b 1 )
cd ..\..

mkdir artifacts\detonex-desktop\resources\api-server 2>nul
xcopy /E /Y /Q artifacts\api-server\dist\* artifacts\detonex-desktop\resources\api-server\

:: ── 5. Build Python ballistics engine with PyInstaller ────────────────────────
echo [4/6] Building Python ballistics engine...
cd services\ballistics-engine
pip install pyinstaller --quiet
pip install aiosqlite --quiet
pyinstaller ..\..\artifacts\detonex-desktop\pyinstaller\detonex_engine.spec --clean --noconfirm
if errorlevel 1 ( echo [ERROR] PyInstaller build failed & exit /b 1 )
cd ..\..

mkdir artifacts\detonex-desktop\resources\engine 2>nul
xcopy /E /Y /Q services\ballistics-engine\dist\detonex-engine\* artifacts\detonex-desktop\resources\engine\

:: ── 6. Build Electron app ─────────────────────────────────────────────────────
echo [5/6] Compiling Electron main process...
cd artifacts\detonex-desktop
call pnpm install --frozen-lockfile
call pnpm build:ts
if errorlevel 1 ( echo [ERROR] TypeScript compilation failed & exit /b 1 )

echo [6/6] Packaging NSIS installer...
set DETONEX_MODEL=%DETONEX_MODEL%
set DETONEX_EDITION=%EDITION%
call pnpm exec electron-builder --config editions/standard.yml
if errorlevel 1 ( echo [ERROR] electron-builder failed & exit /b 1 )
cd ..\..

echo.
echo ==========================================================
echo  BUILD COMPLETE
echo  Installer: artifacts\detonex-desktop\dist\Detonex-Standard-*-Setup.exe
echo ==========================================================
