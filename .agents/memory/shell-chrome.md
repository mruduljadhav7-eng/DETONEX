---
name: Shell chrome layout
description: How the FTIR-style AppShell integrates with pages — heights, z-indices, page padding rules.
---

## Shell heights
- MenuBar: 28px (h-7), z-[60], background hsl(--shell-bg)
- IconToolbar: 56px (h-14), z-[59], top:28, background hsl(--toolbar-bg)
- StatusBar: 22px, z-[60], fixed bottom-0, background hsl(--shell-bg)
- **Total top offset pages must clear: 84px** → `style={{ paddingTop: 84 }}`
- **Total bottom offset: 22px** → `style={{ paddingBottom: 22 }}`

## CSS tokens added
- `--shell-bg` / `--shell-fg` in both dark and light themes
- `--toolbar-bg` in both themes
- Light: --shell-bg: 220 72% 32% (cobalt), --primary: 200 85% 45% (sky blue)
- Dark: --shell-bg: 220 55% 22%, --primary: 210 80% 60%

## Page layout rules
- BallisticsPage: `h-screen overflow-y-auto` + paddingTop:84, paddingBottom:22 on outer div
- LabPage: `flex flex-col h-screen overflow-hidden` + paddingTop:84, paddingBottom:22; banners are flex-shrink-0 items (NOT absolute), main layout is flex-1 min-h-0
- RetroPage: `h-screen flex flex-col` + paddingTop:84, paddingBottom:22; inner flex-1 overflow-hidden fills remaining height

## Why
Per-page headers were removed so the single AppShell chrome is the single source of truth for navigation, theme toggle, engine health, and branding. Absolute-positioned banners in LabPage caused z-index conflicts with fixed shell bars — converting them to flex items resolved this cleanly.

## AppShell context (useShell)
- `statusMessage` / `setStatusMessage` — pages can push transient status text
- `engineOnline` — set by 30s health-check ping to /api/ballistics/health
- `onRun` / `registerRun` — pages register a run handler; MenuBar Analysis>Run and toolbar Run button both call it
- `onExportPdf` / `registerExportPdf` — same pattern for PDF export
