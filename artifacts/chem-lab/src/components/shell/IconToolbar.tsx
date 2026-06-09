/**
 * IconToolbar — FTIR-style large-icon toolbar.
 *
 * Sky-blue background strip, 56 px tall. Three groups of icon+label buttons
 * separated by vertical dividers. All icons are inline SVG outlines.
 */

import React from "react";
import { useLocation } from "wouter";
import { toast } from "sonner";
import { useShell } from "./AppShell";
import { cn } from "@/lib/utils";

const isMac = typeof navigator !== "undefined" && /mac/i.test(navigator.platform);
const mod = isMac ? "⌘" : "Ctrl";

// ── Inline SVG outline icons ───────────────────────────────────────────────────

const STROKE = "currentColor";
const SW = "1.6";

function IcoNew({ style, className }: { style?: React.CSSProperties; className?: string }) {
  const sz = (style?.width as number) ?? 28;
  return (
    <svg viewBox="0 0 24 24" width={sz} height={sz} fill="none" stroke={STROKE} strokeWidth={SW} strokeLinecap="round" strokeLinejoin="round" className={className} style={style}>
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <polyline points="14 2 14 8 20 8" />
      <line x1="12" y1="11" x2="12" y2="17" />
      <line x1="9" y1="14" x2="15" y2="14" />
    </svg>
  );
}

function IcoOpen({ style, className }: { style?: React.CSSProperties; className?: string }) {
  const sz = (style?.width as number) ?? 28;
  return (
    <svg viewBox="0 0 24 24" width={sz} height={sz} fill="none" stroke={STROKE} strokeWidth={SW} strokeLinecap="round" strokeLinejoin="round" className={className} style={style}>
      <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
    </svg>
  );
}

function IcoSave({ style, className }: { style?: React.CSSProperties; className?: string }) {
  const sz = (style?.width as number) ?? 28;
  return (
    <svg viewBox="0 0 24 24" width={sz} height={sz} fill="none" stroke={STROKE} strokeWidth={SW} strokeLinecap="round" strokeLinejoin="round" className={className} style={style}>
      <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" />
      <polyline points="17 21 17 13 7 13 7 21" />
      <polyline points="7 3 7 8 15 8" />
    </svg>
  );
}

function IcoPrint({ style, className }: { style?: React.CSSProperties; className?: string }) {
  const sz = (style?.width as number) ?? 28;
  return (
    <svg viewBox="0 0 24 24" width={sz} height={sz} fill="none" stroke={STROKE} strokeWidth={SW} strokeLinecap="round" strokeLinejoin="round" className={className} style={style}>
      <polyline points="6 9 6 2 18 2 18 9" />
      <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
      <rect x="6" y="14" width="12" height="8" />
    </svg>
  );
}

function IcoRun({ style, className }: { style?: React.CSSProperties; className?: string }) {
  const sz = (style?.width as number) ?? 28;
  return (
    <svg viewBox="0 0 24 24" width={sz} height={sz} fill="none" stroke={STROKE} strokeWidth={SW} strokeLinecap="round" strokeLinejoin="round" className={className} style={style}>
      <circle cx="12" cy="12" r="10" />
      <polygon points="10 8 16 12 10 16 10 8" />
    </svg>
  );
}

function IcoCompare({ style, className }: { style?: React.CSSProperties; className?: string }) {
  const sz = (style?.width as number) ?? 28;
  return (
    <svg viewBox="0 0 24 24" width={sz} height={sz} fill="none" stroke={STROKE} strokeWidth={SW} strokeLinecap="round" strokeLinejoin="round" className={className} style={style}>
      <rect x="2" y="4" width="9" height="14" rx="1" />
      <rect x="13" y="6" width="9" height="14" rx="1" />
    </svg>
  );
}

function IcoExport({ style, className }: { style?: React.CSSProperties; className?: string }) {
  const sz = (style?.width as number) ?? 28;
  return (
    <svg viewBox="0 0 24 24" width={sz} height={sz} fill="none" stroke={STROKE} strokeWidth={SW} strokeLinecap="round" strokeLinejoin="round" className={className} style={style}>
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <polyline points="17 8 12 3 7 8" />
      <line x1="12" y1="3" x2="12" y2="15" />
    </svg>
  );
}

function IcoLab({ style, className }: { style?: React.CSSProperties; className?: string }) {
  const sz = (style?.width as number) ?? 28;
  return (
    <svg viewBox="0 0 24 24" width={sz} height={sz} fill="none" stroke={STROKE} strokeWidth={SW} strokeLinecap="round" strokeLinejoin="round" className={className} style={style}>
      <path d="M9 3h6v8l3.5 6.5A2 2 0 0 1 16.8 20H7.2a2 2 0 0 1-1.7-2.5L9 11V3z" />
      <line x1="9" y1="3" x2="15" y2="3" />
      <path d="M6.5 16h11" />
    </svg>
  );
}

function IcoHelp({ style, className }: { style?: React.CSSProperties; className?: string }) {
  const sz = (style?.width as number) ?? 28;
  return (
    <svg viewBox="0 0 24 24" width={sz} height={sz} fill="none" stroke={STROKE} strokeWidth={SW} strokeLinecap="round" strokeLinejoin="round" className={className} style={style}>
      <circle cx="12" cy="12" r="10" />
      <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
      <line x1="12" y1="17" x2="12.01" y2="17" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

function IcoUndo({ style, className }: { style?: React.CSSProperties; className?: string }) {
  const sz = (style?.width as number) ?? 28;
  return (
    <svg viewBox="0 0 24 24" width={sz} height={sz} fill="none" stroke={STROKE} strokeWidth={SW} strokeLinecap="round" strokeLinejoin="round" className={className} style={style}>
      <path d="M3 7h10a5 5 0 0 1 0 10H7" />
      <polyline points="7 3 3 7 7 11" />
    </svg>
  );
}

function IcoRedo({ style, className }: { style?: React.CSSProperties; className?: string }) {
  const sz = (style?.width as number) ?? 28;
  return (
    <svg viewBox="0 0 24 24" width={sz} height={sz} fill="none" stroke={STROKE} strokeWidth={SW} strokeLinecap="round" strokeLinejoin="round" className={className} style={style}>
      <path d="M21 7H11a5 5 0 0 0 0 10h6" />
      <polyline points="17 3 21 7 17 11" />
    </svg>
  );
}

// ── Single tool button ────────────────────────────────────────────────────────

const ICON_SIZE = 28;

interface ToolButtonProps {
  icon: React.ElementType;
  label: string;
  onClick?: () => void;
  disabled?: boolean;
  disabledTooltip?: string;
  enabledTooltip?: string;
}

function ToolButton({
  icon: Icon,
  label,
  onClick,
  disabled,
  disabledTooltip,
  enabledTooltip,
}: ToolButtonProps) {
  const tooltip = disabled && disabledTooltip
    ? disabledTooltip
    : (!disabled && enabledTooltip ? enabledTooltip : label);

  return (
    <button
      onClick={disabled ? undefined : onClick}
      disabled={disabled}
      title={tooltip}
      aria-label={tooltip}
      className={cn(
        "flex flex-col items-center justify-center gap-[3px] rounded",
        "transition-all select-none",
        "disabled:opacity-40 disabled:cursor-not-allowed",
        "text-[hsl(213_57%_68%)] hover:text-[#1e293b] hover:bg-[hsl(var(--shell-bg)/0.12)]"
      )}
      style={{
        width: 56,
        height: 50,
        border: "1px solid transparent",
      }}
      onMouseEnter={e => {
        if (!disabled) {
          (e.currentTarget as HTMLElement).style.borderColor = "hsl(var(--shell-bg) / 0.4)";
        }
      }}
      onMouseLeave={e => {
        (e.currentTarget as HTMLElement).style.borderColor = "transparent";
      }}
    >
      <Icon
        style={{ width: ICON_SIZE, height: ICON_SIZE }}
        className="shrink-0"
      />
      <span
        style={{
          fontSize: 11,
          fontWeight: 700,
          lineHeight: 1,
          letterSpacing: "0.01em",
          color: "#1e293b",
        }}
      >
        {label}
      </span>
    </button>
  );
}

function Divider() {
  return (
    <div
      className="self-center mx-1 shrink-0"
      style={{
        width: 1,
        height: 32,
        background: "hsl(var(--shell-bg) / 0.25)",
      }}
    />
  );
}

// ── IconToolbar ────────────────────────────────────────────────────────────────

export function IconToolbar() {
  const [, navigate] = useLocation();
  const {
    onRun, onExportPdf,
    onSave, onLoad, onPrint,
    onUndo, onRedo, canUndo, canRedo, undoLabel, redoLabel,
    currentFormulationName, setCurrentFormulationName,
    isDirty,
    setSaveAsOpen, setOpenDialogOpen,
    setShortcutsOpen,
    setPendingNavAction,
    setLastAutoSavedAt,
  } = useShell();

  function soon(label: string) {
    return () => toast.info(`${label} — coming soon`);
  }

  function handleSave() {
    if (!onSave) return;
    if (currentFormulationName !== null) {
      onSave(currentFormulationName);
    } else {
      setSaveAsOpen(true);
    }
  }

  function handleNavGuard(action: () => void) {
    if (isDirty) { setPendingNavAction(action); return; }
    action();
  }

  return (
    <div
      className="fixed left-0 right-0 z-[59] flex items-center px-2 gap-0.5 print:hidden"
      style={{
        top: 28,
        height: 56,
        background: "hsl(var(--toolbar-bg, 200 60% 95%))",
        borderBottom: "1px solid hsl(var(--shell-bg) / 0.25)",
      }}
    >
      {/* ── File group ──────────────────────────────────────────────────────── */}
      <ToolButton icon={IcoNew} label="New" onClick={() => handleNavGuard(() => { setCurrentFormulationName(null); setLastAutoSavedAt(null); navigate("/"); })} enabledTooltip={`New (${mod}+N)`} />
      <ToolButton
        icon={IcoOpen}
        label="Open"
        onClick={() => setOpenDialogOpen(true)}
        disabled={!onLoad}
        enabledTooltip={`Open (${mod}+O)`}
        disabledTooltip="Not available on this page"
      />
      <ToolButton
        icon={IcoSave}
        label="Save"
        onClick={handleSave}
        disabled={!onSave}
        enabledTooltip={`Save (${mod}+S)`}
        disabledTooltip="Not available on this page"
      />
      <ToolButton
        icon={IcoPrint}
        label="Print"
        onClick={onPrint ?? undefined}
        disabled={!onPrint}
        enabledTooltip={`Print (${mod}+P)`}
        disabledTooltip="Not available on this page"
      />

      <Divider />

      {/* ── Analysis group ──────────────────────────────────────────────────── */}
      <ToolButton
        icon={IcoRun}
        label="Run"
        onClick={onRun ?? undefined}
        disabled={!onRun}
        enabledTooltip="Run (F5)"
        disabledTooltip="Not available on this page"
      />
      <ToolButton
        icon={IcoCompare}
        label="Compare"
        onClick={soon("Compare")}
      />
      <ToolButton
        icon={IcoExport}
        label="Export"
        onClick={onExportPdf ?? undefined}
        disabled={!onExportPdf}
        disabledTooltip="Not available on this page"
      />

      <Divider />

      {/* ── Navigate group ──────────────────────────────────────────────────── */}
      <ToolButton icon={IcoLab} label="Lab" onClick={() => handleNavGuard(() => navigate("/lab"))} enabledTooltip={`Virtual Lab (${mod}+L)`} />

      {/* ── Centre: open formulation name ─────────────────────────────────── */}
      <div className="flex-1 flex items-center justify-center pointer-events-none select-none">
        {currentFormulationName && (
          <span
            className="flex items-center gap-1 text-xs font-medium"
            style={{ color: "#1e293b" }}
          >
            {isDirty && (
              <span
                title="Unsaved changes"
                style={{ color: "hsl(38 92% 50%)", fontWeight: 700, fontSize: 14, lineHeight: 1 }}
              >
                ●
              </span>
            )}
            {currentFormulationName}
          </span>
        )}
      </div>

      <Divider />

      {/* ── Edit group ──────────────────────────────────────────────────────── */}
      <ToolButton
        icon={IcoUndo}
        label="Undo"
        onClick={onUndo ?? undefined}
        disabled={!onUndo || !canUndo}
        enabledTooltip={undoLabel ? `Undo: Change ${undoLabel} (${mod}+Z)` : `Undo (${mod}+Z)`}
        disabledTooltip={
          !onUndo
            ? "Not available on this page"
            : !isDirty
              ? "At saved state — nothing to undo"
              : "Nothing to undo yet"
        }
      />
      <ToolButton
        icon={IcoRedo}
        label="Redo"
        onClick={onRedo ?? undefined}
        disabled={!onRedo || !canRedo}
        enabledTooltip={redoLabel ? `Redo: Change ${redoLabel} (${isMac ? `${mod}+⇧+Z` : `${mod}+Y`})` : (isMac ? `Redo (${mod}+⇧+Z)` : `Redo (${mod}+Y)`)}
        disabledTooltip={
          !onRedo
            ? "Not available on this page"
            : canUndo
              ? "Nothing to redo — at latest state"
              : "Nothing to redo yet"
        }
      />

      <Divider />

      {/* ── Help group ──────────────────────────────────────────────────────── */}
      <ToolButton
        icon={IcoHelp}
        label="Help"
        onClick={() => setShortcutsOpen(true)}
        enabledTooltip="Keyboard Shortcuts (F1  ?)"
      />
    </div>
  );
}
