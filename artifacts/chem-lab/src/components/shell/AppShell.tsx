/**
 * AppShell — FTIR-style application chrome.
 *
 * Renders a fixed cobalt-blue menu bar, a sky-blue icon toolbar, and a fixed
 * cobalt status bar. Provides ShellContext so child pages can push status
 * messages and react to shell-level actions (run, export, navigate).
 *
 * Shell heights:
 *   MenuBar    — 28 px  (h-7)
 *   IconToolbar — 56 px  (h-14)
 *   Total top  — 84 px  → pages must add pt-[84px]
 *   StatusBar  — 22 px  → pages must add pb-[22px]
 */

import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import { MenuBar } from "./MenuBar";
import { IconToolbar } from "./IconToolbar";
import { StatusBar } from "./StatusBar";

// ── Shell Context ─────────────────────────────────────────────────────────────

interface ShellContextValue {
  /** Short status string shown in the left segment of the status bar. */
  statusMessage: string;
  setStatusMessage: (msg: string) => void;
  /** Whether the ballistics engine health-check returned OK. */
  engineOnline: boolean;
  /** Registered "Run" action — pages can override this. */
  onRun: (() => void) | null;
  registerRun: (fn: (() => void) | null) => void;
  /** Registered "Export PDF" action — pages can override this. */
  onExportPdf: (() => void) | null;
  registerExportPdf: (fn: (() => void) | null) => void;
}

const ShellContext = createContext<ShellContextValue>({
  statusMessage: "",
  setStatusMessage: () => {},
  engineOnline: false,
  onRun: null,
  registerRun: () => {},
  onExportPdf: null,
  registerExportPdf: () => {},
});

export function useShell() {
  return useContext(ShellContext);
}

// ── AppShell ──────────────────────────────────────────────────────────────────

export function AppShell({ children }: { children: React.ReactNode }) {
  const [statusMessage, setStatusMessage] = useState("");
  const [engineOnline, setEngineOnline] = useState(false);
  const [onRun, setOnRun] = useState<(() => void) | null>(null);
  const [onExportPdf, setOnExportPdf] = useState<(() => void) | null>(null);

  const registerRun = useCallback((fn: (() => void) | null) => {
    setOnRun(() => fn);
  }, []);

  const registerExportPdf = useCallback((fn: (() => void) | null) => {
    setOnExportPdf(() => fn);
  }, []);

  // Engine health ping every 30 s
  useEffect(() => {
    async function ping() {
      try {
        const res = await fetch("/api/ballistics/health", { signal: AbortSignal.timeout(5000) });
        setEngineOnline(res.ok);
      } catch {
        setEngineOnline(false);
      }
    }
    ping();
    const id = setInterval(ping, 30_000);
    return () => clearInterval(id);
  }, []);

  return (
    <ShellContext.Provider
      value={{
        statusMessage,
        setStatusMessage,
        engineOnline,
        onRun,
        registerRun,
        onExportPdf,
        registerExportPdf,
      }}
    >
      {/* ── Menu bar (fixed top, z-60) ──────────────────────────────────────── */}
      <MenuBar />

      {/* ── Icon toolbar (fixed top below menu bar, z-59) ──────────────────── */}
      <IconToolbar />

      {/* ── Page content (padded to clear fixed shell bars) ─────────────────── */}
      {children}

      {/* ── Status bar (fixed bottom, z-60) ────────────────────────────────── */}
      <StatusBar />
    </ShellContext.Provider>
  );
}
