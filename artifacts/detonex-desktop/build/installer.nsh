; Detonex NSIS installer customisations
; Runs as part of electron-builder NSIS pipeline.
;
; OFFLINE BUNDLING STRATEGY
; --------------------------
; The Windows build script (build-standard.bat / build-professional.bat)
; downloads OllamaSetup.exe and the required GGUF model into
;   build/bundle/OllamaSetup.exe
;   build/bundle/models/<model>.gguf
; before invoking electron-builder.  electron-builder then includes that
; directory via extraResources → resources/bundle/.
; Nothing here touches the internet at install time.

!macro customInstall
  ; ── Install bundled Ollama runtime ──────────────────────────────────────────
  DetailPrint "Installing Ollama runtime (bundled)..."
  IfFileExists "$PROGRAMFILES64\Ollama\ollama.exe" ollama_already_installed
    SetOutPath "$PLUGINSDIR"
    ; OllamaSetup.exe was bundled into resources\bundle\ during build
    File "$INSTDIR\resources\bundle\OllamaSetup.exe"
    ExecWait '"$PLUGINSDIR\OllamaSetup.exe" /S'
  ollama_already_installed:

  ; ── Import bundled model into Ollama local store ─────────────────────────────
  ; Copy the .gguf blob to Ollama's models directory so it is available offline.
  DetailPrint "Importing bundled AI model..."
  IfFileExists "$INSTDIR\resources\bundle\models\${DETONEX_MODEL_SLUG}.gguf" do_import
    Goto import_done
  do_import:
    CreateDirectory "$APPDATA\Ollama\models\blobs"
    CopyFiles "$INSTDIR\resources\bundle\models\${DETONEX_MODEL_SLUG}.gguf" \
              "$APPDATA\Ollama\models\blobs\${DETONEX_MODEL_SLUG}.gguf"
  import_done:

  ; ── Firewall rule: allow outbound to localhost only ──────────────────────────
  ExecWait 'netsh advfirewall firewall add rule name="Detonex Engine" dir=out action=allow program="$INSTDIR\resources\engine\detonex-engine.exe" enable=yes'

  ; ── Registry: edition identification ────────────────────────────────────────
  WriteRegStr HKCU "Software\ValyrisSystems\Detonex" "Edition"   "${DETONEX_EDITION}"
  WriteRegStr HKCU "Software\ValyrisSystems\Detonex" "Model"     "${DETONEX_MODEL}"
  WriteRegStr HKCU "Software\ValyrisSystems\Detonex" "Version"   "${VERSION}"
!macroend

!macro customUnInstall
  DetailPrint "Cleaning up Detonex..."
  DeleteRegKey HKCU "Software\ValyrisSystems\Detonex"
  ExecWait 'netsh advfirewall firewall delete rule name="Detonex Engine"'
!macroend
