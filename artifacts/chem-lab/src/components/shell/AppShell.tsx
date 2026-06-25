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
import { toast } from "sonner";
import { MenuBar } from "./MenuBar";
import { IconToolbar } from "./IconToolbar";
import { StatusBar } from "./StatusBar";
import type { FormulationSnapshot } from "@/lib/formulation-storage";
import { LS_LAST_AUTOSAVE_KEY } from "@/lib/formulation-storage";

// ── Route → page name mapping ─────────────────────────────────────────────────

const PAGE_STATUS: Record<string, string> = {
  "/":           "Ballistics Designer",
  "/ballistics": "Ballistics Designer",
  "/lab":        "Detonex",
  "/retro":      "Retrosynthesis & Route Explorer",
  "/database":   "Reactant Database Browser",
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
  /** Human-readable label for the action that would be undone/redone, or null when unavailable. */
  undoLabel: string | null;
  setUndoLabel: (label: string | null) => void;
  redoLabel: string | null;
  setRedoLabel: (label: string | null) => void;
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
  shortcutsOpen: boolean;
  setShortcutsOpen: (v: boolean) => void;
  /**
   * When set, the nav-guard modal is visible. The action is executed if the
   * user confirms "Leave". Set by IconToolbar / MenuBar when isDirty is true.
   */
  pendingNavAction: (() => void) | null;
  setPendingNavAction: (fn: (() => void) | null) => void;
  /** Timestamp of the last successful auto-save this session, or null if none yet. */
  lastAutoSavedAt: Date | null;
  setLastAutoSavedAt: (d: Date | null) => void;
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
  undoLabel: null,
  setUndoLabel: () => {},
  redoLabel: null,
  setRedoLabel: () => {},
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
  shortcutsOpen: false,
  setShortcutsOpen: () => {},
  pendingNavAction: null,
  setPendingNavAction: () => {},
  lastAutoSavedAt: null,
  setLastAutoSavedAt: () => {},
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
  const [undoLabel, setUndoLabel] = useState<string | null>(null);
  const [redoLabel, setRedoLabel] = useState<string | null>(null);
  const [currentFormulationName, setCurrentFormulationName] = useState<string | null>(null);
  const [isDirty, setIsDirty] = useState(false);
  const [showToolbar, setShowToolbar] = useState(true);
  const [showStatusBar, setShowStatusBar] = useState(true);
  const [saveAsOpen, setSaveAsOpen] = useState(false);
  const [openDialogOpen, setOpenDialogOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [pendingNavAction, _setPendingNavAction] = useState<(() => void) | null>(null);
  const setPendingNavAction = useCallback((fn: (() => void) | null) => {
    _setPendingNavAction(fn ? () => fn : null);
  }, []);
  const [lastAutoSavedAt, setLastAutoSavedAt] = useState<Date | null>(() => {
    try {
      const raw = localStorage.getItem(LS_LAST_AUTOSAVE_KEY);
      return raw ? new Date(raw) : null;
    } catch {
      return null;
    }
  });

  // Persist lastAutoSavedAt to localStorage so any page can pick it up after a reload
  useEffect(() => {
    try {
      if (lastAutoSavedAt) {
        localStorage.setItem(LS_LAST_AUTOSAVE_KEY, lastAutoSavedAt.toISOString());
      } else {
        localStorage.removeItem(LS_LAST_AUTOSAVE_KEY);
      }
    } catch {
      // ignore storage errors
    }
  }, [lastAutoSavedAt]);

  // Auto-set status message from route (pages may override with more specific text)
  useEffect(() => {
    setStatusMessage(PAGE_STATUS[location] ?? location);
  }, [location]);

  // Sync document.title with the open formulation name + dirty flag
  useEffect(() => {
    if (currentFormulationName) {
      document.title = `${isDirty ? "* " : ""}${currentFormulationName} — Detonex`;
    } else {
      document.title = "Detonex";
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
  // Ctrl+P → trigger Print (when a page registers a print handler)
  // Ctrl+Z → Undo, Ctrl+Y / Ctrl+Shift+Z → Redo (Windows/Linux)
  // Cmd+Z → Undo, Cmd+Shift+Z → Redo (macOS)
  // F1 / ? → open keyboard shortcuts dialog
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      const key = e.key.toLowerCase();
      const mod = e.ctrlKey || e.metaKey;
      if (e.key === "F5") {
        e.preventDefault();
        onRun?.();
      } else if (e.key === "F1") {
        e.preventDefault();
        setShortcutsOpen(true);
      } else if (e.key === "?" && !mod && !e.altKey && !(e.target instanceof HTMLInputElement) && !(e.target instanceof HTMLTextAreaElement)) {
        e.preventDefault();
        setShortcutsOpen(true);
      } else if (mod && key === "p") {
        e.preventDefault();
        if (onPrint) {
          onPrint();
        } else {
          toast.info("Nothing to print — open a document first");
        }
      } else if (mod && key === "z" && !e.shiftKey) {
        if (onUndo) {
          e.preventDefault();
          onUndo();
        }
      } else if ((e.ctrlKey && (key === "y" || (key === "z" && e.shiftKey))) || (e.metaKey && key === "z" && e.shiftKey)) {
        if (onRedo) {
          e.preventDefault();
          onRedo();
        }
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onRun, onPrint, onUndo, onRedo, setShortcutsOpen]);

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
        undoLabel,
        setUndoLabel,
        redoLabel,
        setRedoLabel,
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
        shortcutsOpen,
        setShortcutsOpen,
        pendingNavAction,
        setPendingNavAction,
        lastAutoSavedAt,
        setLastAutoSavedAt,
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

      {/* ── Nav-guard modal ──────────────────────────────────────────────────── */}
      {pendingNavAction && (
        <div
          className="fixed inset-0 z-[200] flex items-center justify-center bg-black/50 backdrop-blur-[2px]"
          onClick={() => _setPendingNavAction(null)}
        >
          <div
            className="relative bg-popover text-popover-foreground rounded-lg shadow-2xl border border-border/60 p-6 w-[340px] max-w-[92vw]"
            onClick={e => e.stopPropagation()}
          >
            {/* Icon */}
            <div className="flex items-center gap-3 mb-4">
              <div className="flex-shrink-0 w-9 h-9 rounded-full bg-amber-100 dark:bg-amber-900/40 flex items-center justify-center">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="hsl(38 92% 50%)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/>
                  <line x1="12" y1="9" x2="12" y2="13"/>
                  <line x1="12" y1="17" x2="12.01" y2="17"/>
                </svg>
              </div>
              <div>
                <p className="font-semibold text-sm text-foreground">Unsaved changes</p>
                <p className="text-xs text-muted-foreground mt-0.5">Your formulation has unsaved changes.</p>
              </div>
            </div>
            <p className="text-sm text-muted-foreground mb-5">
              If you leave now, any changes made since your last save will be lost.
            </p>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => _setPendingNavAction(null)}
                className="px-4 py-1.5 rounded-md text-sm font-medium border border-border bg-background hover:bg-muted transition-colors"
                autoFocus
              >
                Stay
              </button>
              <button
                onClick={() => {
                  const action = pendingNavAction;
                  _setPendingNavAction(null);
                  setIsDirty(false);
                  action();
                }}
                className="px-4 py-1.5 rounded-md text-sm font-medium bg-destructive text-destructive-foreground hover:bg-destructive/90 transition-colors"
              >
                Leave anyway
              </button>
            </div>
          </div>
        </div>
      )}
    </ShellContext.Provider>
  );
}
