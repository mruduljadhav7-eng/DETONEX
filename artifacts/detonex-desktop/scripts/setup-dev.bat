@echo off
echo ══════════════════════════════════════════════════════
echo  Detonex Dev Environment Setup (Windows)
echo ══════════════════════════════════════════════════════

:: Install Ollama
echo [1] Installing Ollama...
where ollama >nul 2>&1
if errorlevel 1 (
  powershell -Command "Invoke-WebRequest -Uri https://ollama.com/download/OllamaSetup.exe -OutFile $env:TEMP\OllamaSetup.exe; Start-Process $env:TEMP\OllamaSetup.exe -Wait"
)

:: Pull Standard model (change to qwen2.5:14b for Professional)
echo [2] Pulling Mistral 7B Q4 model (Standard edition)...
ollama pull mistral:7b-instruct-q4_K_M

:: Install Python deps with SQLite support
echo [3] Installing Python dependencies...
cd services\ballistics-engine
pip install -r requirements.txt
pip install aiosqlite

:: Run API server in dev mode
echo [4] Setup complete. Run the following in separate terminals:
echo    Terminal 1: cd services\ballistics-engine ^& python -m uvicorn app.main:app --port 8001
echo    Terminal 2: pnpm --filter @workspace/api-server dev
echo    Terminal 3: pnpm --filter @workspace/chem-lab dev
echo    Optional:   ollama serve
echo.
echo  Or to run Electron in dev:
echo    cd artifacts\detonex-desktop ^& pnpm dev
