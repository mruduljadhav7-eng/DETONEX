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

import React, {
  createContext, useContext, useState, useEffect, useCallback,
} from "react";
import { useLocation } from "wouter";
import { MenuBar } from "./MenuBar";
import { IconToolbar } from "./IconToolbar";
import { StatusBar } from "./StatusBar";
import type { FormulationSnapshot } from "@/lib/formulation-storage";

// ── Route → page name mapping ─────────────────────────────────────────────────

const PAGE_STATUS: Record<string, string> = {
  "/":           "Ballistics Designer",
  "/ballistics": "Ballistics Designer",
  "/lab":        "Virtual Chemistry Lab",
  "/retro":      "Retrosynthesis & Route Explorer",
};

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
  /** Registered "Save" action — called with the confirmed name to save under. */
  onSave: ((name: string) => void) | null;
  registerSave: (fn: ((name: string) => void) | null) => void;
  /** Registered "Print" action — pages that support printing register this. */
  onPrint: (() => void) | null;
  registerPrint: (fn: (() => void) | null) => void;
  /** Registered "Load" action — called with the snapshot the user chose. */
  onLoad: ((snapshot: FormulationSnapshot) => void) | null;
  registerLoad: (fn: ((snapshot: FormulationSnapshot) => void) | null) => void;
  /** Registered "Undo" action — pages that support history register this. */
  onUndo: (() => void) | null;
  registerUndo: (fn: (() => void) | null) => void;
  /** Registered "Redo" action — pages that support history register this. */
  onRedo: (() => void) | null;
  registerRedo: (fn: (() => void) | null) => void;
  /** Whether there is history to undo/redo — used to enable toolbar buttons. */
  canUndo: boolean;
  setCanUndo: (v: boolean) => void;
  canRedo: boolean;
  setCanRedo: (v: boolean) => void;
  /** Name of the currently active saved formulation, or null if unsaved. */
  currentFormulationName: string | null;
  setCurrentFormulationName: (name: string | null) => void;
  /**
   * True when the formulation has been modified since the last save/load.
   * Pages call setIsDirty(true) on any change; it resets automatically when
   * currentFormulationName changes (save / load / new).
   */
  isDirty: boolean;
  setIsDirty: (dirty: boolean) => void;
  /** Toolbar and status bar visibility (toggled via View menu). */
  showToolbar: boolean;
  setShowToolbar: (v: boolean) => void;
  showStatusBar: boolean;
  setShowStatusBar: (v: boolean) => void;
  /** Computed content-area offsets — react to show/hide state */
  topOffset: number;
  bottomOffset: number;
  /** Dialog open-state shared between MenuBar (renderer) and IconToolbar (trigger). */
  saveAsOpen: boolean;
  setSaveAsOpen: (v: boolean) => void;
  openDialogOpen: boolean;
  setOpenDialogOpen: (v: boolean) => void;
}

const ShellContext = createContext<ShellContextValue>({
  statusMessage: "",
  setStatusMessage: () => {},
  engineOnline: false,
  onRun: null,
  registerRun: () => {},
  onExportPdf: null,
  registerExportPdf: () => {},
  onSave: null,
  registerSave: () => {},
  onPrint: null,
  registerPrint: () => {},
  onLoad: null,
  registerLoad: () => {},
  onUndo: null,
  registerUndo: () => {},
  onRedo: null,
  registerRedo: () => {},
  canUndo: false,
  setCanUndo: () => {},
  canRedo: false,
  setCanRedo: () => {},
  currentFormulationName: null,
  setCurrentFormulationName: () => {},
  isDirty: false,
  setIsDirty: () => {},
  showToolbar: true,
  setShowToolbar: () => {},
  showStatusBar: true,
  setShowStatusBar: () => {},
  topOffset: 84,
  bottomOffset: 22,
  saveAsOpen: false,
  setSaveAsOpen: () => {},
  openDialogOpen: false,
  setOpenDialogOpen: () => {},
});

export function useShell() {
  return useContext(ShellContext);
}

// ── AppShell ──────────────────────────────────────────────────────────────────

export function AppShell({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const [statusMessage, setStatusMessage] = useState("");
  const [engineOnline, setEngineOnline] = useState(false);
  const [onRun, setOnRun] = useState<(() => void) | null>(null);
  const [onExportPdf, setOnExportPdf] = useState<(() => void) | null>(null);
  const [onSave, setOnSave] = useState<((name: string) => void) | null>(null);
  const [onPrint, setOnPrint] = useState<(() => void) | null>(null);
  const [onLoad, setOnLoad] = useState<((snapshot: FormulationSnapshot) => void) | null>(null);
  const [onUndo, setOnUndo] = useState<(() => void) | null>(null);
  const [onRedo, setOnRedo] = useState<(() => void) | null>(null);
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);
  const [currentFormulationName, setCurrentFormulationName] = useState<string | null>(null);
  const [isDirty, setIsDirty] = useState(false);
  const [showToolbar, setShowToolbar] = useState(true);
  const [showStatusBar, setShowStatusBar] = useState(true);
  const [saveAsOpen, setSaveAsOpen] = useState(false);
  const [openDialogOpen, setOpenDialogOpen] = useState(false);

  // Auto-set status message from route (pages may override with more specific text)
  useEffect(() => {
    setStatusMessage(PAGE_STATUS[location] ?? location);
  }, [location]);

  // Sync document.title with the open formulation name + dirty flag
  useEffect(() => {
    if (currentFormulationName) {
      document.title = `${isDirty ? "* " : ""}${currentFormulationName} — MJ Labs`;
    } else {
      document.title = "MJ Labs Virtual Chemistry Lab";
    }
  }, [currentFormulationName, isDirty]);

  // Clear dirty flag whenever a new formulation is saved, loaded, or reset
  useEffect(() => {
    setIsDirty(false);
  }, [currentFormulationName]);

  const registerRun = useCallback((fn: (() => void) | null) => {
    setOnRun(() => fn);
  }, []);

  const registerExportPdf = useCallback((fn: (() => void) | null) => {
    setOnExportPdf(() => fn);
  }, []);

  const registerSave = useCallback((fn: ((name: string) => void) | null) => {
    setOnSave(() => fn);
  }, []);

  const registerPrint = useCallback((fn: (() => void) | null) => {
    setOnPrint(() => fn);
  }, []);

  const registerLoad = useCallback((fn: ((snapshot: FormulationSnapshot) => void) | null) => {
    setOnLoad(() => fn);
  }, []);

  const registerUndo = useCallback((fn: (() => void) | null) => {
    setOnUndo(() => fn);
  }, []);

  const registerRedo = useCallback((fn: (() => void) | null) => {
    setOnRedo(() => fn);
  }, []);

  // F5 → trigger registered Run action (prevent browser refresh)
  // Ctrl+S → trigger Save (handled in MenuBar which owns the name-prompt dialog)
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "F5") {
        e.preventDefault();
        onRun?.();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onRun]);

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
        onSave,
        registerSave,
        onPrint,
        registerPrint,
        onLoad,
        registerLoad,
        onUndo,
        registerUndo,
        onRedo,
        registerRedo,
        canUndo,
        setCanUndo,
        canRedo,
        setCanRedo,
        currentFormulationName,
        setCurrentFormulationName,
        isDirty,
        setIsDirty,
        showToolbar,
        setShowToolbar,
        showStatusBar,
        setShowStatusBar,
        topOffset: showToolbar ? 84 : 28,
        bottomOffset: showStatusBar ? 22 : 0,
        saveAsOpen,
        setSaveAsOpen,
        openDialogOpen,
        setOpenDialogOpen,
      }}
    >
      {/* ── Menu bar (fixed top, z-60) ──────────────────────────────────────── */}
      <MenuBar />

      {/* ── Icon toolbar (fixed top below menu bar, z-59) ──────────────────── */}
      {showToolbar && <IconToolbar />}

      {/* ── Page content — bars are fixed overlays; pages manage their own padding ── */}
      {children}

      {/* ── Status bar (fixed bottom, z-60) ────────────────────────────────── */}
      {showStatusBar && <StatusBar />}
    </ShellContext.Provider>
  );
}
