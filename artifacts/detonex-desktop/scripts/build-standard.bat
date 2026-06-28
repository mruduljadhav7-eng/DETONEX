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
set OLLAMA_URL_BASE=https://ollama.com/download
set OLLAMA_SETUP_URL=https://github.com/ollama/ollama/releases/latest/download/OllamaSetup.exe
:: Mistral 7B Q4_K_M — Hugging Face direct download (replace with your mirror)
set MODEL_URL=https://huggingface.co/TheBloke/Mistral-7B-Instruct-v0.2-GGUF/resolve/main/mistral-7b-instruct-v0.2.Q4_K_M.gguf

:: ── 1. Check prerequisites ────────────────────────────────────────────────────
where node >nul 2>&1 || (echo [ERROR] Node.js not found. Install from https://nodejs.org & exit /b 1)
where python >nul 2>&1 || (echo [ERROR] Python 3.10+ not found & exit /b 1)
where pnpm >nul 2>&1 || (echo [ERROR] pnpm not found. Install: npm i -g pnpm & exit /b 1)
where curl >nul 2>&1 || (echo [ERROR] curl not found. Requires Windows 10 1803+ & exit /b 1)

:: ── 2. Download Ollama + model (build-time, not install-time) ─────────────────
echo [1/7] Downloading Ollama runtime installer...
mkdir artifacts\detonex-desktop\build\bundle\models 2>nul
if not exist artifacts\detonex-desktop\build\bundle\OllamaSetup.exe (
  curl -L -# -o artifacts\detonex-desktop\build\bundle\OllamaSetup.exe %OLLAMA_SETUP_URL%
  if errorlevel 1 ( echo [ERROR] Failed to download Ollama & exit /b 1 )
) else (
  echo   [CACHED] OllamaSetup.exe already present
)

echo [1/7] Downloading Mistral 7B Q4_K_M model (~4.1 GB)...
if not exist artifacts\detonex-desktop\build\bundle\models\model.gguf (
  curl -L -# -o artifacts\detonex-desktop\build\bundle\models\model.gguf %MODEL_URL%
  if errorlevel 1 ( echo [ERROR] Failed to download model & exit /b 1 )
) else (
  echo   [CACHED] model.gguf already present
)

:: ── 3. Install workspace dependencies ────────────────────────────────────────
echo [2/7] Installing workspace dependencies...
call pnpm install --frozen-lockfile
if errorlevel 1 ( echo [ERROR] pnpm install failed & exit /b 1 )

:: ── 3b. Refresh offline reactant bundle ──────────────────────────────────────
echo [3b/7] Refreshing offline reactant bundle from components_data.py...
python scripts\build-reactants-json.py
if errorlevel 1 ( echo [ERROR] Reactant bundle build failed & exit /b 1 )

:: ── 4. Build React frontend ───────────────────────────────────────────────────
echo [3/7] Building Detonex frontend (ballistics-only, desktop mode)...
set VITE_DESKTOP_MODE=true
set VITE_API_URL=http://localhost:13000
cd artifacts\chem-lab
call pnpm build
if errorlevel 1 ( echo [ERROR] Frontend build failed & exit /b 1 )
cd ..\..

:: ── 4b. Verify no external CDN references in built output ────────────────────
echo [4b/7] Checking built output for external CDN references...
node scripts\check-offline-compliance.mjs artifacts\chem-lab\dist\public
if errorlevel 1 ( echo [ERROR] External CDN reference found in build output & exit /b 1 )

mkdir artifacts\detonex-desktop\resources\renderer 2>nul
xcopy /E /Y /Q artifacts\chem-lab\dist\public\* artifacts\detonex-desktop\resources\renderer\

:: ── 5. Build API server ───────────────────────────────────────────────────────
echo [4/7] Building API server...
cd artifacts\api-server
call pnpm build
if errorlevel 1 ( echo [ERROR] API server build failed & exit /b 1 )
cd ..\..

mkdir artifacts\detonex-desktop\resources\api-server 2>nul
xcopy /E /Y /Q artifacts\api-server\dist\* artifacts\detonex-desktop\resources\api-server\

:: ── 6. Build Python ballistics engine with PyInstaller ────────────────────────
echo [5/7] Building Python ballistics engine...
cd services\ballistics-engine
pip install pyinstaller --quiet
pip install aiosqlite --quiet
pyinstaller ..\..\artifacts\detonex-desktop\pyinstaller\detonex_engine.spec --clean --noconfirm
if errorlevel 1 ( echo [ERROR] PyInstaller build failed & exit /b 1 )
cd ..\..

mkdir artifacts\detonex-desktop\resources\engine 2>nul
xcopy /E /Y /Q services\ballistics-engine\dist\detonex-engine\* artifacts\detonex-desktop\resources\engine\

:: ── 7. Build Electron app ─────────────────────────────────────────────────────
echo [6/7] Compiling Electron main process...
cd artifacts\detonex-desktop
call pnpm install --frozen-lockfile
call pnpm build:ts
if errorlevel 1 ( echo [ERROR] TypeScript compilation failed & exit /b 1 )

echo [7/7] Packaging NSIS installer (fully offline bundle)...
set DETONEX_MODEL=%DETONEX_MODEL%
set DETONEX_EDITION=%EDITION%
call pnpm exec electron-builder --config editions/standard.yml
if errorlevel 1 ( echo [ERROR] electron-builder failed & exit /b 1 )
cd ..\..

echo.
echo ==========================================================
echo  BUILD COMPLETE — FULLY OFFLINE INSTALLER
echo  Installer: artifacts\detonex-desktop\dist\Detonex-Standard-*-Setup.exe
echo  Bundled:   Ollama runtime + Mistral 7B Q4_K_M (~4.1 GB total)
echo ==========================================================
