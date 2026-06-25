/**
 * IconToolbar — FTIR-style large-icon toolbar.
 *
 * Sky-blue background strip, 56 px tall. Three groups of icon+label buttons
 * separated by vertical dividers. File-group uses filled PNG images; all
 * other icons are filled-colour inline SVGs to match the same visual style.
 */

import React from "react";
import { useLocation } from "wouter";
import { toast } from "sonner";
import { useShell } from "./AppShell";
import { cn } from "@/lib/utils";

import newIcon   from "@assets/11471643_1781169199572.png";
import openIcon  from "@assets/12075435_1781169231896.png";
import saveIcon  from "@assets/17971580_1781169365694.png";
import printIcon from "@assets/1041985_1781169140891.png";

const isMac = typeof navigator !== "undefined" && /mac/i.test(navigator.platform);
const mod = isMac ? "⌘" : "Ctrl";

// ── Shared props ──────────────────────────────────────────────────────────────
interface IconProps {
  style?: React.CSSProperties;
  className?: string;
}

// ── PNG-based icons ───────────────────────────────────────────────────────────

function IcoNew({ style, className }: IconProps) {
  const sz = (style?.width as number) ?? 28;
  return <img src={newIcon} width={sz} height={sz} alt="" className={className} style={{ objectFit: "contain", display: "block" }} />;
}

function IcoOpen({ style, className }: IconProps) {
  const sz = (style?.width as number) ?? 28;
  return <img src={openIcon} width={sz} height={sz} alt="" className={className} style={{ objectFit: "contain", display: "block" }} />;
}

function IcoSave({ style, className }: IconProps) {
  const sz = (style?.width as number) ?? 28;
  return <img src={saveIcon} width={sz} height={sz} alt="" className={className} style={{ objectFit: "contain", display: "block" }} />;
}

function IcoPrint({ style, className }: IconProps) {
  const sz = (style?.width as number) ?? 28;
  return <img src={printIcon} width={sz} height={sz} alt="" className={className} style={{ objectFit: "contain", display: "block" }} />;
}

// ── Filled SVG icons ──────────────────────────────────────────────────────────

function IcoRun({ style, className }: IconProps) {
  const sz = (style?.width as number) ?? 28;
  return (
    <svg viewBox="0 0 24 24" width={sz} height={sz} className={className} style={style}>
      <circle cx="12" cy="12" r="11" fill="#22c55e" />
      <circle cx="12" cy="12" r="11" fill="url(#runGrad)" />
      <polygon points="9.5,7.5 18,12 9.5,16.5" fill="white" />
      <defs>
        <radialGradient id="runGrad" cx="35%" cy="35%" r="65%">
          <stop offset="0%" stopColor="#4ade80" />
          <stop offset="100%" stopColor="#16a34a" />
        </radialGradient>
      </defs>
    </svg>
  );
}

function IcoCompare({ style, className }: IconProps) {
  const sz = (style?.width as number) ?? 28;
  return (
    <svg viewBox="0 0 24 24" width={sz} height={sz} className={className} style={style}>
      <rect x="1.5" y="4" width="9.5" height="13" rx="1.5" fill="#60a5fa" />
      <rect x="13" y="7" width="9.5" height="13" rx="1.5" fill="#f97316" />
      <rect x="1.5" y="4" width="9.5" height="13" rx="1.5" fill="url(#cmpL)" />
      <rect x="13" y="7" width="9.5" height="13" rx="1.5" fill="url(#cmpR)" />
      <line x1="3.5" y1="8" x2="9" y2="8" stroke="white" strokeWidth="1.3" strokeLinecap="round" strokeOpacity="0.7" />
      <line x1="3.5" y1="11" x2="9" y2="11" stroke="white" strokeWidth="1.3" strokeLinecap="round" strokeOpacity="0.7" />
      <line x1="3.5" y1="14" x2="9" y2="14" stroke="white" strokeWidth="1.3" strokeLinecap="round" strokeOpacity="0.5" />
      <line x1="15" y1="11" x2="20.5" y2="11" stroke="white" strokeWidth="1.3" strokeLinecap="round" strokeOpacity="0.7" />
      <line x1="15" y1="14" x2="20.5" y2="14" stroke="white" strokeWidth="1.3" strokeLinecap="round" strokeOpacity="0.7" />
      <line x1="15" y1="17" x2="20.5" y2="17" stroke="white" strokeWidth="1.3" strokeLinecap="round" strokeOpacity="0.5" />
      <defs>
        <linearGradient id="cmpL" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#93c5fd" />
          <stop offset="100%" stopColor="#3b82f6" />
        </linearGradient>
        <linearGradient id="cmpR" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fdba74" />
          <stop offset="100%" stopColor="#ea580c" />
        </linearGradient>
      </defs>
    </svg>
  );
}

function IcoExport({ style, className }: IconProps) {
  const sz = (style?.width as number) ?? 28;
  return (
    <svg viewBox="0 0 24 24" width={sz} height={sz} className={className} style={style}>
      <rect x="2" y="15" width="20" height="7" rx="2" fill="url(#expBase)" />
      <rect x="4" y="17.5" width="6" height="2" rx="1" fill="white" fillOpacity="0.6" />
      <circle cx="18" cy="18.5" r="1.3" fill="white" fillOpacity="0.8" />
      <rect x="10.2" y="2" width="3.6" height="11" rx="1.8" fill="url(#expArrowShaft)" />
      <polygon points="12,1 7,7 17,7" fill="url(#expArrowHead)" />
      <defs>
        <linearGradient id="expBase" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#38bdf8" />
          <stop offset="100%" stopColor="#0369a1" />
        </linearGradient>
        <linearGradient id="expArrowShaft" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fbbf24" />
          <stop offset="100%" stopColor="#d97706" />
        </linearGradient>
        <linearGradient id="expArrowHead" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fcd34d" />
          <stop offset="100%" stopColor="#f59e0b" />
        </linearGradient>
      </defs>
    </svg>
  );
}

function IcoLab({ style, className }: IconProps) {
  const sz = (style?.width as number) ?? 28;
  return (
    <svg viewBox="0 0 24 24" width={sz} height={sz} className={className} style={style}>
      <path d="M9 3h6v8l4 6.5A2 2 0 0 1 17.3 20H6.7A2 2 0 0 1 5 17.5L9 11V3z" fill="url(#labGlass)" />
      <path d="M5.4 16h13.2" stroke="#93c5fd" strokeWidth="0.8" strokeOpacity="0.5" />
      <path d="M6.5 17.5 C8 15.5 11 15 13 17 C15 19 17.5 18.5 18.5 17" fill="url(#labLiquid)" />
      <circle cx="8.5" cy="14.5" r="0.9" fill="white" fillOpacity="0.6" />
      <circle cx="14" cy="16" r="0.6" fill="white" fillOpacity="0.5" />
      <rect x="9" y="3" width="6" height="1" rx="0.5" fill="#1e3a8a" fillOpacity="0.3" />
      <rect x="8.5" y="2.5" width="7" height="1.5" rx="0.75" fill="url(#labRim)" />
      <defs>
        <linearGradient id="labGlass" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#bfdbfe" />
          <stop offset="60%" stopColor="#93c5fd" />
          <stop offset="100%" stopColor="#3b82f6" />
        </linearGradient>
        <linearGradient id="labLiquid" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#34d399" />
          <stop offset="100%" stopColor="#059669" />
        </linearGradient>
        <linearGradient id="labRim" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#94a3b8" />
          <stop offset="100%" stopColor="#64748b" />
        </linearGradient>
      </defs>
    </svg>
  );
}

function IcoDatabase({ style, className }: IconProps) {
  const sz = (style?.width as number) ?? 28;
  return (
    <svg viewBox="0 0 24 24" width={sz} height={sz} className={className} style={style}>
      <ellipse cx="12" cy="6" rx="8" ry="3" fill="url(#dbTop)" />
      <path d="M4 6v5c0 1.657 3.582 3 8 3s8-1.343 8-3V6" fill="url(#dbMid)" fillOpacity="0.85" />
      <path d="M4 11v5c0 1.657 3.582 3 8 3s8-1.343 8-3v-5" fill="url(#dbBot)" fillOpacity="0.7" />
      <ellipse cx="12" cy="11" rx="8" ry="3" fill="url(#dbTop)" fillOpacity="0.6" />
      <ellipse cx="12" cy="16" rx="8" ry="3" fill="url(#dbTop)" fillOpacity="0.45" />
      <defs>
        <linearGradient id="dbTop" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#93c5fd" />
          <stop offset="100%" stopColor="#2563eb" />
        </linearGradient>
        <linearGradient id="dbMid" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#3b82f6" />
          <stop offset="100%" stopColor="#1d4ed8" />
        </linearGradient>
        <linearGradient id="dbBot" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#2563eb" />
          <stop offset="100%" stopColor="#1e3a8a" />
        </linearGradient>
      </defs>
    </svg>
  );
}

function IcoUndo({ style, className }: IconProps) {
  const sz = (style?.width as number) ?? 28;
  return (
    <svg viewBox="0 0 24 24" width={sz} height={sz} className={className} style={style}>
      <path d="M4 7h10a5 5 0 0 1 0 10H7" fill="none" stroke="url(#undoGrad)" strokeWidth="3" strokeLinecap="round" />
      <polygon points="4,3 0,7 4,11 8,7" fill="url(#undoArrow)" />
      <defs>
        <linearGradient id="undoGrad" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#f59e0b" />
          <stop offset="100%" stopColor="#d97706" />
        </linearGradient>
        <linearGradient id="undoArrow" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#fcd34d" />
          <stop offset="100%" stopColor="#f59e0b" />
        </linearGradient>
      </defs>
    </svg>
  );
}

function IcoRedo({ style, className }: IconProps) {
  const sz = (style?.width as number) ?? 28;
  return (
    <svg viewBox="0 0 24 24" width={sz} height={sz} className={className} style={style}>
      <path d="M20 7H10a5 5 0 0 0 0 10h7" fill="none" stroke="url(#redoGrad)" strokeWidth="3" strokeLinecap="round" />
      <polygon points="20,3 24,7 20,11 16,7" fill="url(#redoArrow)" />
      <defs>
        <linearGradient id="redoGrad" x1="1" y1="0" x2="0" y2="0">
          <stop offset="0%" stopColor="#f59e0b" />
          <stop offset="100%" stopColor="#d97706" />
        </linearGradient>
        <linearGradient id="redoArrow" x1="1" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fcd34d" />
          <stop offset="100%" stopColor="#f59e0b" />
        </linearGradient>
      </defs>
    </svg>
  );
}

function IcoHelp({ style, className }: IconProps) {
  const sz = (style?.width as number) ?? 28;
  return (
    <svg viewBox="0 0 24 24" width={sz} height={sz} className={className} style={style}>
      <circle cx="12" cy="12" r="11" fill="url(#helpGrad)" />
      <circle cx="9" cy="8" r="4" fill="none" stroke="white" strokeWidth="2.2" />
      <circle cx="12" cy="12" r="11" fill="url(#helpGrad)" />
      <text x="12" y="16.5" textAnchor="middle" fontSize="14" fontWeight="bold" fontFamily="Georgia,serif" fill="white">?</text>
      <circle cx="12" cy="19.5" r="1.2" fill="white" />
      <defs>
        <radialGradient id="helpGrad" cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#3b82f6" />
          <stop offset="100%" stopColor="#1e3a8a" />
        </radialGradient>
      </defs>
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
        "hover:bg-[hsl(var(--shell-bg)/0.12)]"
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
          fontSize: 13,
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
      <ToolButton icon={IcoDatabase} label="Database" onClick={() => handleNavGuard(() => navigate("/database"))} enabledTooltip="Reactant Database Browser" />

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
                style={{ color: "hsl(38 92% 50%)", fontWeight: 700, fontSize: 16, lineHeight: 1 }}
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
