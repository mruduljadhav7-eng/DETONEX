/**
 * IconToolbar — FTIR-style large-icon toolbar.
 *
 * Sky-blue background strip, 56 px tall. Three groups of icon+label buttons
 * separated by vertical dividers. Matches the PerkinElmer Spectrum IR look.
 *
 * Run and Export buttons are visually disabled (greyed, no pointer, tooltip)
 * when no handler is registered for the current page.
 */

import React from "react";
import { useLocation } from "wouter";
import { toast } from "sonner";
import { useShell } from "./AppShell";
import { cn } from "@/lib/utils";

const isMac = typeof navigator !== "undefined" && /mac/i.test(navigator.platform);
const mod = isMac ? "⌘" : "Ctrl";

// ── PNG icon factory ──────────────────────────────────────────────────────────

function makeToolbarIcon(src: string, alt: string) {
  return function ToolbarPng({
    className,
    style,
  }: {
    className?: string;
    style?: React.CSSProperties;
  }) {
    return (
      <img
        src={src}
        alt={alt}
        className={cn("shrink-0 object-contain", className)}
        style={{ filter: "brightness(0)", ...style }}
        draggable={false}
      />
    );
  };
}

const IcoNew     = makeToolbarIcon("/tb-new.png",     "New");
const IcoOpen    = makeToolbarIcon("/tb-open.png",    "Open");
const IcoSave    = makeToolbarIcon("/tb-save.png",    "Save");
const IcoPrint   = makeToolbarIcon("/tb-print.png",   "Print");
const IcoRun     = makeToolbarIcon("/tb-run.png",     "Run");
const IcoCompare = makeToolbarIcon("/tb-compare.png", "Compare");
const IcoExport  = makeToolbarIcon("/tb-export.png",  "Export");
const IcoLab     = makeToolbarIcon("/tb-lab.png",     "Lab");
const IcoHelp    = makeToolbarIcon("/tb-help.png",    "Help");

// ── SVG Undo / Redo arrows (replaces broken tb-undo.png / tb-redo.png) ────────

function IcoUndo({ style, className }: { style?: React.CSSProperties; className?: string }) {
  const sz = (style?.width as number) ?? 28;
  return (
    <svg
      viewBox="0 0 24 24"
      width={sz}
      height={sz}
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      style={style}
    >
      <path d="M3 7h10a5 5 0 0 1 0 10H7" />
      <polyline points="7 3 3 7 7 11" />
    </svg>
  );
}

function IcoRedo({ style, className }: { style?: React.CSSProperties; className?: string }) {
  const sz = (style?.width as number) ?? 28;
  return (
    <svg
      viewBox="0 0 24 24"
      width={sz}
      height={sz}
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      style={style}
    >
      <path d="M21 7H11a5 5 0 0 0 0 10h6" />
      <polyline points="17 3 21 7 17 11" />
    </svg>
  );
}

// ── Single tool button ────────────────────────────────────────────────────────

const ICON_SIZE = 30;

interface ToolButtonProps {
  icon: React.ElementType;
  label: string;
  onClick?: () => void;
  disabled?: boolean;
  /** Tooltip text shown when the button is disabled. Falls back to `label`. */
  disabledTooltip?: string;
  /** Tooltip text shown when the button is enabled. Falls back to `label`. */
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
        "text-black dark:text-white hover:bg-[hsl(var(--shell-bg)/0.12)] dark:hover:bg-white/10"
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
          color: "#111111",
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
    currentFormulationName,
    isDirty,
    setSaveAsOpen, setOpenDialogOpen,
    setShortcutsOpen,
    setPendingNavAction,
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
      <ToolButton icon={IcoNew} label="New" onClick={() => handleNavGuard(() => navigate("/"))} />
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
      <ToolButton icon={IcoLab} label="Lab" onClick={() => handleNavGuard(() => navigate("/lab"))} />

      {/* ── Centre: open formulation name ─────────────────────────────────── */}
      <div className="flex-1 flex items-center justify-center pointer-events-none select-none">
        {currentFormulationName && (
          <span
            className="flex items-center gap-1 text-xs font-medium"
            style={{ color: "#111111" }}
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
        enabledTooltip="Keyboard Shortcuts (F1)"
      />
    </div>
  );
}
