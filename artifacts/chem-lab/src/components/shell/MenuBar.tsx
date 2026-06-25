/**
 * MenuBar — FTIR-style application menu bar.
 *
 * Cobalt-blue background, white text, 7 top-level menus with Radix dropdowns.
 * Height: 28 px (h-7).
 */

import React, { useState, useCallback, useEffect, useRef } from "react";
import { useLocation } from "wouter";
import { toast } from "sonner";
import {
  FilePlus2, FolderOpen, Save, Upload, FileDown, Printer,
  Clock, LogOut, Undo2, Redo2, Copy, ClipboardList,
  Settings, ZoomIn, ZoomOut, Sun, Moon,
  PanelTop, PanelBottom, SidebarOpen, Maximize2, ArrowUpDown,
  Play, TrendingUp, GitCompare, FlaskConical, Database,
  Library, Sliders, Activity, Settings2,
  BookOpen, Keyboard, GraduationCap, RefreshCw, LifeBuoy,
  Trash2, FileText,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuSubContent,
} from "@/components/ui/dropdown-menu";
import { useTheme } from "@/hooks/use-theme";
import { useShell } from "./AppShell";
import { cn } from "@/lib/utils";
import {
  getSaved, deleteFormulation, getRecent,
  type FormulationSnapshot,
} from "@/lib/formulation-storage";

const SHELL_BG = "hsl(var(--shell-bg))";
const SHELL_FG = "hsl(var(--shell-fg))";

// ── Keyboard shortcuts dialog ─────────────────────────────────────────────────

const isMac = typeof navigator !== "undefined" && /mac/i.test(navigator.platform);
const mod = isMac ? "⌘" : "Ctrl";
const shift = isMac ? "⇧" : "Shift";

interface ShortcutEntry {
  label: string;
  keys: string[];
}

interface ShortcutGroup {
  category: string;
  entries: ShortcutEntry[];
}

const SHORTCUT_GROUPS: ShortcutGroup[] = [
  {
    category: "File",
    entries: [
      { label: "Open formulation",     keys: [mod, "O"] },
      { label: "Save",                  keys: [mod, "S"] },
      { label: "Save As…",              keys: [mod, shift, "S"] },
      { label: "Print",                 keys: [mod, "P"] },
    ],
  },
  {
    category: "Edit",
    entries: [
      { label: "Undo",          keys: [mod, "Z"] },
      { label: "Redo",          keys: isMac ? [mod, shift, "Z"] : [mod, "Y"] },
      ...(isMac ? [] : [{ label: "Redo (alternate)", keys: [mod, shift, "Z"] }]),
    ],
  },
  {
    category: "Simulation",
    entries: [
      { label: "Run evaluation", keys: ["F5"] },
    ],
  },
  {
    category: "Help",
    entries: [
      { label: "Keyboard shortcuts", keys: ["F1"] },
      { label: "Keyboard shortcuts", keys: ["?"] },
    ],
  },
];

function KbdKey({ children }: { children: React.ReactNode }) {
  return (
    <kbd
      className="inline-flex items-center justify-center rounded px-1.5 py-0.5 font-mono text-[12px] font-semibold leading-none"
      style={{
        background: "hsl(var(--muted))",
        border: "1px solid hsl(var(--border))",
        boxShadow: "0 1px 0 hsl(var(--border))",
        minWidth: "1.6em",
        color: "hsl(var(--foreground))",
      }}
    >
      {children}
    </kbd>
  );
}

function KeyboardShortcutsDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) { setQuery(""); return; }
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", handleKey);
    // Auto-focus the search input on open
    const t = setTimeout(() => inputRef.current?.focus(), 30);
    return () => { window.removeEventListener("keydown", handleKey); clearTimeout(t); };
  }, [open, onClose]);

  if (!open) return null;

  const needle = query.trim().toLowerCase();
  const filtered = SHORTCUT_GROUPS
    .map(group => ({
      ...group,
      entries: needle
        ? group.entries.filter(e => e.label.toLowerCase().includes(needle))
        : group.entries,
    }))
    .filter(group => group.entries.length > 0);

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-black/50 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="relative bg-popover text-popover-foreground rounded-lg shadow-2xl border border-border/60 w-[420px] max-w-[94vw] max-h-[80vh] flex flex-col"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-border/50 shrink-0">
          <div className="flex items-center gap-2">
            <Keyboard className="w-4 h-4 text-muted-foreground/70" />
            <div className="flex flex-col">
              <span className="font-semibold text-sm">Keyboard Shortcuts</span>
              <span className="text-[12px] text-muted-foreground/50 leading-tight">
                {`${mod}  ·  ${shift}`}
              </span>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-muted-foreground hover:text-foreground transition-colors"
            aria-label="Close"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <path d="M18 6L6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Search */}
        <div className="px-5 pt-3 pb-2 shrink-0">
          <div className="relative">
            <svg
              className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground/40 pointer-events-none"
              width="13" height="13" viewBox="0 0 24 24" fill="none"
              stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"
            >
              <circle cx="11" cy="11" r="8" /><path d="m21 21-4.35-4.35" />
            </svg>
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder="Search shortcuts…"
              className="w-full rounded-md border border-border/60 bg-muted/40 pl-8 pr-3 py-1.5 text-xs placeholder:text-muted-foreground/40 focus:outline-none focus:ring-1 focus:ring-ring/50"
            />
            {query && (
              <button
                onClick={() => { setQuery(""); inputRef.current?.focus(); }}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground/40 hover:text-muted-foreground transition-colors"
                aria-label="Clear search"
              >
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <path d="M18 6L6 18M6 6l12 12" />
                </svg>
              </button>
            )}
          </div>
        </div>

        {/* Body */}
        <div className="overflow-y-auto flex-1 px-5 pb-4 space-y-5">
          {filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 gap-2 text-center">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"
                strokeLinecap="round" strokeLinejoin="round" className="text-muted-foreground/30">
                <circle cx="11" cy="11" r="8" /><path d="m21 21-4.35-4.35" />
              </svg>
              <p className="text-xs text-muted-foreground/50">
                No shortcuts match <span className="font-medium text-muted-foreground/70">"{query}"</span>
              </p>
            </div>
          ) : (
            filtered.map(group => (
              <div key={group.category}>
                <p className="text-[12px] font-semibold uppercase tracking-widest text-muted-foreground/50 mb-2">
                  {group.category}
                </p>
                <table className="w-full text-sm border-collapse">
                  <tbody>
                    {group.entries.map((entry, i) => (
                      <tr key={i} className="border-b border-border/30 last:border-0">
                        <td className="py-1.5 pr-4 text-xs text-foreground/80">{entry.label}</td>
                        <td className="py-1.5 text-right">
                          <span className="inline-flex items-center gap-1 justify-end">
                            {entry.keys.map((k, ki) => (
                              <React.Fragment key={ki}>
                                {ki > 0 && <span className="text-[12px] text-muted-foreground/40">+</span>}
                                <KbdKey>{k}</KbdKey>
                              </React.Fragment>
                            ))}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-2.5 border-t border-border/40 shrink-0">
          <p className="text-[12px] text-muted-foreground/40 text-center">Press <KbdKey>Esc</KbdKey> to close</p>
        </div>
      </div>
    </div>
  );
}

// ── About modal ───────────────────────────────────────────────────────────────

function AboutModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-black/50 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="relative bg-popover text-popover-foreground rounded-lg shadow-2xl border border-border/60 p-6 w-80 max-w-[92vw]"
        onClick={e => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          className="absolute top-3 right-3 text-muted-foreground hover:text-foreground transition-colors"
          aria-label="Close"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <path d="M18 6L6 18M6 6l12 12" />
          </svg>
        </button>
        <div className="flex items-center gap-2 mb-3">
          <svg width="22" height="22" viewBox="0 0 40 40" fill="none">
            <polygon points="20,2 36,11 36,29 20,38 4,29 4,11" fill="hsl(var(--primary) / 0.15)" stroke="hsl(var(--primary) / 0.7)" strokeWidth="1.5" />
            <path d="M15 10 L15 20 L10 30 L30 30 L25 20 L25 10 Z" fill="none" stroke="hsl(var(--primary) / 0.9)" strokeWidth="1.2" strokeLinejoin="round" />
            <path d="M12 26 L28 26 L25 30 L15 30 Z" fill="hsl(var(--primary) / 0.5)" />
          </svg>
          <span className="font-semibold text-sm">Detonex</span>
        </div>
        <p className="text-sm text-muted-foreground mb-3">
          A high-fidelity propellant formulation and ballistics simulation platform.
          Designed for defence-adjacent research and development.
        </p>
        <dl className="text-xs space-y-1 font-mono text-muted-foreground/80 mb-3">
          <div className="flex gap-3"><dt className="w-24 shrink-0 text-muted-foreground/50">Version</dt><dd>1.0.0</dd></div>
          <div className="flex gap-3"><dt className="w-24 shrink-0 text-muted-foreground/50">Engine</dt><dd>RocketCEA + FastAPI</dd></div>
          <div className="flex gap-3"><dt className="w-24 shrink-0 text-muted-foreground/50">Frontend</dt><dd>React 18 + Vite</dd></div>
          <div className="flex gap-3"><dt className="w-24 shrink-0 text-muted-foreground/50">Build</dt><dd>{new Date().toLocaleDateString("en-GB")}</dd></div>
        </dl>
        <p className="text-[13px] text-muted-foreground/50 pt-2 border-t border-border/40">
          For authorised research use only. All sessions may be audit-logged.
        </p>
      </div>
    </div>
  );
}

// ── Save As dialog ────────────────────────────────────────────────────────────

function SaveAsDialog({
  open,
  initialName,
  onConfirm,
  onClose,
}: {
  open: boolean;
  initialName: string;
  onConfirm: (name: string) => void;
  onClose: () => void;
}) {
  const [value, setValue] = useState(initialName);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setValue(initialName);
      setTimeout(() => inputRef.current?.select(), 30);
    }
  }, [open, initialName]);

  const handleSubmit = useCallback(() => {
    const trimmed = value.trim();
    if (!trimmed) return;
    onConfirm(trimmed);
    onClose();
  }, [value, onConfirm, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-black/50 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="relative bg-popover text-popover-foreground rounded-lg shadow-2xl border border-border/60 p-5 w-80 max-w-[92vw]"
        onClick={e => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          className="absolute top-3 right-3 text-muted-foreground hover:text-foreground transition-colors"
          aria-label="Close"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <path d="M18 6L6 18M6 6l12 12" />
          </svg>
        </button>
        <p className="font-semibold text-sm mb-3">Save Formulation As…</p>
        <input
          ref={inputRef}
          type="text"
          value={value}
          onChange={e => setValue(e.target.value)}
          onKeyDown={e => {
            if (e.key === "Enter") handleSubmit();
            if (e.key === "Escape") onClose();
          }}
          placeholder="Formulation name"
          className="w-full rounded-md border border-input bg-background text-sm px-3 py-1.5 focus:outline-none focus:ring-1 focus:ring-ring mb-3"
        />
        <div className="flex justify-end gap-2">
          <button
            onClick={onClose}
            className="text-xs px-3 py-1.5 rounded-md border border-border hover:bg-muted transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            disabled={!value.trim()}
            className="text-xs px-3 py-1.5 rounded-md bg-primary text-primary-foreground hover:bg-primary/90 transition-colors disabled:opacity-40"
          >
            Save
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Open formulation dialog ───────────────────────────────────────────────────

function OpenFormulationDialog({
  open,
  onLoad,
  onClose,
}: {
  open: boolean;
  onLoad: (snapshot: FormulationSnapshot) => void;
  onClose: () => void;
}) {
  const [saved, setSaved] = useState<FormulationSnapshot[]>([]);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  useEffect(() => {
    if (open) setSaved(getSaved().slice().reverse());
  }, [open]);

  const handleDelete = useCallback((name: string) => {
    deleteFormulation(name);
    setSaved(prev => prev.filter(s => s.name !== name));
    setConfirmDelete(null);
  }, []);

  const handleLoad = useCallback((snapshot: FormulationSnapshot) => {
    onLoad(snapshot);
    onClose();
  }, [onLoad, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-black/50 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="relative bg-popover text-popover-foreground rounded-lg shadow-2xl border border-border/60 flex flex-col w-[480px] max-w-[94vw] max-h-[70vh]"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-border/50 shrink-0">
          <span className="font-semibold text-sm">Open Formulation</span>
          <button
            onClick={onClose}
            className="text-muted-foreground hover:text-foreground transition-colors"
            aria-label="Close"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <path d="M18 6L6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* List */}
        <div className="flex-1 overflow-y-auto">
          {saved.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 py-12 text-muted-foreground/50">
              <FileText className="w-8 h-8" />
              <span className="text-sm">No saved formulations</span>
              <span className="text-xs">Use File → Save to save the current design</span>
            </div>
          ) : (
            <ul className="py-1">
              {saved.map(snap => (
                <li
                  key={snap.id}
                  className="flex items-center gap-2 px-4 py-2.5 hover:bg-muted/50 group transition-colors"
                >
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{snap.name}</p>
                    <p className="text-[13px] text-muted-foreground/60 font-mono">
                      {new Date(snap.savedAt).toLocaleString("en-GB", {
                        day: "2-digit", month: "short", year: "numeric",
                        hour: "2-digit", minute: "2-digit",
                      })}
                      {snap.platform ? ` · ${snap.platform}` : ""}
                    </p>
                  </div>

                  {/* Delete with inline confirm */}
                  {confirmDelete === snap.name ? (
                    <div className="flex items-center gap-1 shrink-0">
                      <span className="text-[13px] text-destructive">Delete?</span>
                      <button
                        className="text-[13px] px-1.5 py-0.5 rounded bg-destructive text-destructive-foreground hover:bg-destructive/80"
                        onClick={() => handleDelete(snap.name)}
                      >Yes</button>
                      <button
                        className="text-[13px] px-1.5 py-0.5 rounded border border-border hover:bg-muted"
                        onClick={() => setConfirmDelete(null)}
                      >No</button>
                    </div>
                  ) : (
                    <button
                      className="opacity-0 group-hover:opacity-60 hover:!opacity-100 transition-opacity text-muted-foreground shrink-0"
                      title="Delete"
                      onClick={e => { e.stopPropagation(); setConfirmDelete(snap.name); }}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}

                  <button
                    onClick={() => handleLoad(snap)}
                    className="shrink-0 text-xs px-2.5 py-1 rounded-md bg-primary text-primary-foreground hover:bg-primary/90 transition-colors"
                  >
                    Open
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Menu item helper ──────────────────────────────────────────────────────────

function MenuItemRow({
  icon: Icon,
  label,
  shortcut,
  onClick,
  checked,
}: {
  icon?: React.ElementType;
  label: string;
  shortcut?: string;
  onClick?: () => void;
  checked?: boolean;
}) {
  return (
    <DropdownMenuItem
      className="flex items-center gap-2 text-xs cursor-pointer py-1.5 pr-2"
      onClick={onClick}
    >
      {checked !== undefined ? (
        <span className="w-3.5 h-3.5 shrink-0 flex items-center justify-center">
          {checked ? (
            <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
              <polyline points="1.5,6 4.5,9 10.5,3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          ) : null}
        </span>
      ) : Icon ? (
        <Icon className="w-3.5 h-3.5 shrink-0 opacity-70" />
      ) : (
        <span className="w-3.5 h-3.5 shrink-0" />
      )}
      <span className="flex-1">{label}</span>
      {shortcut && <span className="ml-4 text-[12px] text-muted-foreground/50 font-mono shrink-0">{shortcut}</span>}
    </DropdownMenuItem>
  );
}

function soon(label: string) {
  return () => toast.info(`${label} — coming soon`);
}

// ── Discriminated union for menus ─────────────────────────────────────────────

type MenuSpec =
  | { label: string; isAbout: true }
  | { label: string; isAbout?: false; content: React.ReactNode };

// ── MenuBar ────────────────────────────────────────────────────────────────────

export function MenuBar() {
  const [, navigate] = useLocation();
  const { toggleTheme, theme } = useTheme();
  const {
    onRun, onExportPdf, onPrint,
    onSave, onLoad,
    currentFormulationName, setCurrentFormulationName,
    isDirty,
    showToolbar, setShowToolbar, showStatusBar, setShowStatusBar,
    saveAsOpen, setSaveAsOpen,
    openDialogOpen, setOpenDialogOpen,
    shortcutsOpen, setShortcutsOpen,
    setPendingNavAction,
    setLastAutoSavedAt,
  } = useShell();

  function handleNavGuard(action: () => void) {
    if (isDirty) { setPendingNavAction(action); return; }
    action();
  }

  const [aboutOpen, setAboutOpen] = useState(false);

  // Read fresh on each render so newly-saved items show up when the
  // user reopens the File menu (Radix re-renders the trigger on open).
  const recent = getRecent();

  // ── Ctrl+S → save / save-as  |  Ctrl+O → open dialog  |  Ctrl+P → print ─
  const onSaveRef = useRef(onSave);
  const onLoadRef = useRef(onLoad);
  const onPrintRef = useRef(onPrint);
  const currentNameRef = useRef(currentFormulationName);
  useEffect(() => { onSaveRef.current = onSave; }, [onSave]);
  useEffect(() => { onLoadRef.current = onLoad; }, [onLoad]);
  useEffect(() => { onPrintRef.current = onPrint; }, [onPrint]);
  useEffect(() => { currentNameRef.current = currentFormulationName; }, [currentFormulationName]);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.ctrlKey || e.metaKey) {
        if (e.key === "s" && e.shiftKey) {
          e.preventDefault();
          if (onSaveRef.current) {
            setSaveAsOpen(true);
          } else {
            toast.info("Nothing to save — open the Ballistics Designer first");
          }
        } else if (e.key === "s" && !e.shiftKey) {
          e.preventDefault();
          const name = currentNameRef.current;
          if (name !== null && onSaveRef.current) {
            onSaveRef.current(name);
          } else if (onSaveRef.current) {
            setSaveAsOpen(true);
          }
        } else if (e.key === "o") {
          e.preventDefault();
          if (onLoadRef.current) {
            setOpenDialogOpen(true);
          }
        } else if (e.key === "p") {
          e.preventDefault();
          if (onPrintRef.current) {
            onPrintRef.current();
          } else {
            toast.info("Nothing to print — open a document first");
          }
        }
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  // ── Save helpers ──────────────────────────────────────────────────────────
  const handleSave = useCallback(() => {
    if (!onSave) { toast.info("Nothing to save — open the Ballistics Designer first"); return; }
    if (currentFormulationName !== null) {
      onSave(currentFormulationName);
    } else {
      setSaveAsOpen(true);
    }
  }, [onSave, currentFormulationName]);

  const handleSaveAsConfirm = useCallback((name: string) => {
    if (onSave) {
      onSave(name);
      setCurrentFormulationName(name);
    }
  }, [onSave, setCurrentFormulationName]);

  // ── Load helper (from Recent submenu) ────────────────────────────────────
  const handleLoadByName = useCallback((name: string) => {
    if (!onLoad) { toast.info("Open the Ballistics Designer to restore a formulation"); return; }
    const all = getSaved();
    const snap = all.find(s => s.name === name);
    if (!snap) { toast.error(`Formulation "${name}" not found`); return; }
    onLoad(snap);
    setCurrentFormulationName(snap.name);
  }, [onLoad, setCurrentFormulationName]);

  const menus: MenuSpec[] = [
    {
      label: "File",
      content: (
        <>
          <MenuItemRow
            icon={FilePlus2}
            label="New Formulation"
            shortcut={`${mod}+N`}
            onClick={() => handleNavGuard(() => { setCurrentFormulationName(null); setLastAutoSavedAt(null); navigate("/"); })}
          />
          <MenuItemRow
            icon={FolderOpen}
            label="Open…"
            shortcut={`${mod}+O`}
            onClick={() => setOpenDialogOpen(true)}
          />
          <MenuItemRow
            icon={Save}
            label={currentFormulationName ? `Save "${currentFormulationName}"` : "Save"}
            shortcut={`${mod}+S`}
            onClick={handleSave}
          />
          <MenuItemRow
            icon={Save}
            label="Save As…"
            shortcut={isMac ? `${mod}+⇧+S` : `${mod}+Shift+S`}
            onClick={() => {
              if (!onSave) { toast.info("Nothing to save — open the Ballistics Designer first"); return; }
              setSaveAsOpen(true);
            }}
          />
          <DropdownMenuSeparator />
          <MenuItemRow icon={Upload} label="Import CSV / JSON…" onClick={soon("Import")} />
          <MenuItemRow icon={FileDown} label="Export Report PDF…" onClick={onExportPdf ?? soon("Export PDF")} />
          <MenuItemRow icon={Printer} label="Print…" shortcut={`${mod}+P`} onClick={onPrint ?? soon("Print")} />
          <DropdownMenuSeparator />
          {recent.length > 0 ? (
            <DropdownMenuSub>
              <DropdownMenuSubTrigger className="text-xs py-1.5">
                <Clock className="w-3.5 h-3.5 mr-2 opacity-70" />
                Recent Formulations
              </DropdownMenuSubTrigger>
              <DropdownMenuSubContent>
                {recent.map((r, i) => (
                  <DropdownMenuItem
                    key={i}
                    className="text-xs py-1.5 cursor-pointer"
                    onClick={() => handleLoadByName(r)}
                  >
                    {r}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuSubContent>
            </DropdownMenuSub>
          ) : (
            <DropdownMenuItem disabled className="text-xs py-1.5 opacity-40">
              <Clock className="w-3.5 h-3.5 mr-2" />
              No recent formulations
            </DropdownMenuItem>
          )}
          <DropdownMenuSeparator />
          <MenuItemRow icon={LogOut} label="Exit" onClick={soon("Exit")} />
        </>
      ),
    },
    {
      label: "Edit",
      content: (
        <>
          <MenuItemRow icon={Undo2} label="Undo" shortcut={`${mod}+Z`} onClick={soon("Undo")} />
          <MenuItemRow icon={Redo2} label="Redo" shortcut={isMac ? `${mod}+⇧+Z` : `${mod}+Y`} onClick={soon("Redo")} />
          <DropdownMenuSeparator />
          <MenuItemRow icon={Copy} label="Copy Results" onClick={soon("Copy Results")} />
          <MenuItemRow icon={ClipboardList} label="Copy Formulation" onClick={soon("Copy Formulation")} />
          <DropdownMenuSeparator />
          <MenuItemRow icon={Settings} label="Preferences…" onClick={soon("Preferences")} />
        </>
      ),
    },
    {
      label: "View",
      content: (
        <>
          <MenuItemRow icon={ZoomIn} label="Zoom In" shortcut={`${mod}++`} onClick={soon("Zoom In")} />
          <MenuItemRow icon={ZoomOut} label="Zoom Out" shortcut={`${mod}+-`} onClick={soon("Zoom Out")} />
          <DropdownMenuSeparator />
          <MenuItemRow
            icon={theme === "dark" ? Sun : Moon}
            label={theme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode"}
            onClick={toggleTheme}
          />
          <DropdownMenuSeparator />
          <MenuItemRow
            icon={PanelTop}
            label="Show Toolbar"
            checked={showToolbar}
            onClick={() => setShowToolbar(!showToolbar)}
          />
          <MenuItemRow
            icon={PanelBottom}
            label="Show Status Bar"
            checked={showStatusBar}
            onClick={() => setShowStatusBar(!showStatusBar)}
          />
          <DropdownMenuSeparator />
          <MenuItemRow icon={SidebarOpen}  label="Data Explorer Panel" onClick={soon("Data Explorer Panel")} />
          <MenuItemRow icon={Maximize2}    label="Full Range"          onClick={soon("Full Range")} />
          <MenuItemRow icon={ArrowUpDown}  label="Autoscale Y"         onClick={soon("Autoscale Y")} />
        </>
      ),
    },
    {
      label: "Analysis",
      content: (
        <>
          <MenuItemRow icon={Play} label="Run Evaluation" shortcut="F5" onClick={onRun ?? soon("Run Evaluation")} />
          <MenuItemRow icon={TrendingUp} label="Parametric Sweep" onClick={soon("Parametric Sweep")} />
          <DropdownMenuSeparator />
          <MenuItemRow icon={GitCompare} label="Compare Formulations" onClick={soon("Compare Formulations")} />
          <MenuItemRow icon={FlaskConical} label="Retrosynthesis" onClick={() => handleNavGuard(() => navigate("/retro"))} />
          <DropdownMenuSeparator />
          <MenuItemRow icon={FlaskConical} label="Chemistry Lab" shortcut={`${mod}+L`} onClick={() => handleNavGuard(() => navigate("/lab"))} />
          <DropdownMenuSeparator />
          <MenuItemRow icon={TrendingUp} label="Regression Fit" onClick={soon("Regression Fit")} />
          <MenuItemRow icon={Database} label="Reactant Database" onClick={() => handleNavGuard(() => navigate("/database"))} />
        </>
      ),
    },
    {
      label: "Tools",
      content: (
        <>
          <MenuItemRow icon={Library} label="Ingredient Library" onClick={soon("Ingredient Library")} />
          <MenuItemRow icon={Sliders} label="Custom JWL Parameters" onClick={soon("Custom JWL Parameters")} />
          <DropdownMenuSeparator />
          <MenuItemRow icon={Activity} label="Engine Diagnostics" onClick={soon("Engine Diagnostics")} />
          <MenuItemRow icon={Settings2} label="Settings…" onClick={soon("Settings")} />
        </>
      ),
    },
    {
      label: "Help",
      content: (
        <>
          <MenuItemRow icon={BookOpen} label="Documentation" onClick={soon("Documentation")} />
          <MenuItemRow icon={Keyboard} label="Keyboard Shortcuts" shortcut="F1  ?" onClick={() => setShortcutsOpen(true)} />
          <MenuItemRow icon={GraduationCap} label="Tutorials" onClick={soon("Tutorials")} />
          <DropdownMenuSeparator />
          <MenuItemRow icon={RefreshCw} label="Check for Updates" onClick={soon("Check for Updates")} />
          <MenuItemRow icon={LifeBuoy} label="Support" onClick={soon("Support")} />
        </>
      ),
    },
    {
      label: "About",
      isAbout: true,
    },
  ];

  return (
    <>
      <div
        className="fixed top-0 left-0 right-0 z-[60] flex items-stretch select-none print:hidden"
        style={{
          height: 28,
          background: SHELL_BG,
          color: SHELL_FG,
          borderBottom: "1px solid hsl(var(--shell-bg) / 0.5)",
        }}
      >
        {/* App logo / name */}
        <div
          className="flex items-center gap-2 px-3 border-r shrink-0"
          style={{ borderColor: "hsl(var(--shell-fg) / 0.15)", fontSize: 14, fontWeight: 700, letterSpacing: "0.04em" }}
        >
          <svg width="14" height="14" viewBox="0 0 40 40" fill="none">
            <polygon points="20,2 36,11 36,29 20,38 4,29 4,11" fill="none" stroke="hsl(var(--shell-fg) / 0.7)" strokeWidth="2" />
            <path d="M15 10 L15 20 L10 30 L30 30 L25 20 L25 10 Z" fill="none" stroke="hsl(var(--shell-fg) / 0.9)" strokeWidth="1.5" strokeLinejoin="round" />
            <path d="M12 26 L28 26 L25 30 L15 30 Z" fill="hsl(var(--shell-fg) / 0.5)" />
          </svg>
          <span style={{ color: SHELL_FG }}>Valyris Systems</span>
        </div>

        {/* Menu items */}
        <div className="flex items-stretch">
          {menus.map(menu => {
            if (menu.isAbout) {
              return (
                <button
                  key="About"
                  onClick={() => setAboutOpen(true)}
                  className="flex items-center px-3 h-full transition-colors"
                  style={{ fontSize: 14, color: SHELL_FG, background: "transparent" }}
                  onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = "hsl(var(--shell-fg) / 0.15)"; }}
                  onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = "transparent"; }}
                >
                  About
                </button>
              );
            }
            return (
              <DropdownMenu key={menu.label}>
                <DropdownMenuTrigger asChild>
                  <button
                    className="flex items-center px-3 h-full transition-colors focus:outline-none data-[state=open]:bg-white/15"
                    style={{ fontSize: 14, color: SHELL_FG, background: "transparent" }}
                    onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = "hsl(var(--shell-fg) / 0.15)"; }}
                    onMouseLeave={e => {
                      const el = e.currentTarget as HTMLElement;
                      if (el.getAttribute("data-state") !== "open") el.style.background = "transparent";
                    }}
                  >
                    {menu.label}
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  align="start"
                  sideOffset={0}
                  className="min-w-[200px] z-[70]"
                  style={{ marginTop: 0 }}
                >
                  {menu.content}
                </DropdownMenuContent>
              </DropdownMenu>
            );
          })}
        </div>
      </div>

      <AboutModal open={aboutOpen} onClose={() => setAboutOpen(false)} />

      <KeyboardShortcutsDialog open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />

      <SaveAsDialog
        open={saveAsOpen}
        initialName={currentFormulationName ?? ""}
        onConfirm={handleSaveAsConfirm}
        onClose={() => setSaveAsOpen(false)}
      />

      <OpenFormulationDialog
        open={openDialogOpen}
        onLoad={snap => {
          if (onLoad) {
            onLoad(snap);
            setCurrentFormulationName(snap.name);
          } else {
            toast.info("Open the Ballistics Designer to restore a formulation");
          }
        }}
        onClose={() => setOpenDialogOpen(false)}
      />
    </>
  );
}
