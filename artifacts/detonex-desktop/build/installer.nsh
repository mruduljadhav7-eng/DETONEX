; Detonex NSIS installer customisations
; Runs as part of electron-builder NSIS pipeline.

!macro customInstall
  ; Ensure Ollama is installed — download if missing
  DetailPrint "Checking for Ollama runtime..."
  IfFileExists "$PROGRAMFILES64\Ollama\ollama.exe" ollama_found
    DetailPrint "Ollama not found — launching Ollama installer..."
    SetOutPath "$PLUGINSDIR"
    NSISdl::download "https://ollama.com/download/OllamaSetup.exe" "$PLUGINSDIR\OllamaSetup.exe"
    ExecWait '"$PLUGINSDIR\OllamaSetup.exe" /S'
  ollama_found:

  ; Pull the required model (runs in background — user notified via status bar)
  DetailPrint "Pulling AI model (this may take several minutes)..."
  Exec '"$PROGRAMFILES64\Ollama\ollama.exe" pull ${DETONEX_MODEL}'

  ; Add Detonex to Windows Firewall exclusions (localhost only — no inbound rules needed)
  ExecWait 'netsh advfirewall firewall add rule name="Detonex Engine" dir=out action=allow program="$INSTDIR\resources\engine\detonex-engine.exe" enable=yes'

  ; Write registry keys for edition identification
  WriteRegStr HKCU "Software\ValyrisSystems\Detonex" "Edition" "${DETONEX_EDITION}"
  WriteRegStr HKCU "Software\ValyrisSystems\Detonex" "Model"   "${DETONEX_MODEL}"
  WriteRegStr HKCU "Software\ValyrisSystems\Detonex" "Version" "${VERSION}"
!macroend

!macro customUnInstall
  DetailPrint "Cleaning up Detonex data..."
  ; Remove registry keys
  DeleteRegKey HKCU "Software\ValyrisSystems\Detonex"
  ; Remove firewall rule
  ExecWait 'netsh advfirewall firewall delete rule name="Detonex Engine"'
!macroend
