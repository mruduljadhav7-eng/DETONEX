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
import {
  FilePlus2, FolderOpen, Save, Printer,
  Play, GitCompare, FileDown, FlaskConical,
  Undo2, Redo2, HelpCircle,
} from "lucide-react";
import { useShell } from "./AppShell";
import { cn } from "@/lib/utils";

const isMac = typeof navigator !== "undefined" && /mac/i.test(navigator.platform);
const mod = isMac ? "⌘" : "Ctrl";

// ── Single tool button ────────────────────────────────────────────────────────

interface ToolButtonProps {
  icon: React.ElementType;
  label: string;
  onClick?: () => void;
  disabled?: boolean;
  accent?: boolean;
  /** Tailwind color class applied to the icon only, e.g. "text-emerald-500" */
  iconColor?: string;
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
  accent,
  iconColor,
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
        accent
          ? "text-[hsl(var(--shell-bg))] hover:bg-[hsl(var(--shell-bg))] hover:text-white"
          : "text-[hsl(220_50%_35%)] dark:text-sky-200 hover:bg-[hsl(var(--shell-bg)/0.12)] dark:hover:bg-white/10"
      )}
      style={{
        width: 52,
        height: 48,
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
        style={{ width: 22, height: 22, strokeWidth: 1.6 }}
        className={cn("shrink-0", !accent && iconColor ? iconColor : "")}
      />
      <span style={{ fontSize: 10, fontWeight: 500, lineHeight: 1, letterSpacing: "0.01em" }}>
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
      <ToolButton icon={FilePlus2} label="New" iconColor="text-emerald-500" onClick={() => handleNavGuard(() => navigate("/"))} />
      <ToolButton
        icon={FolderOpen}
        label="Open"
        iconColor="text-blue-500"
        onClick={() => setOpenDialogOpen(true)}
        disabled={!onLoad}
        enabledTooltip={`Open (${mod}+O)`}
        disabledTooltip="Not available on this page"
      />
      <ToolButton
        icon={Save}
        label="Save"
        iconColor="text-violet-500"
        onClick={handleSave}
        disabled={!onSave}
        enabledTooltip={`Save (${mod}+S)`}
        disabledTooltip="Not available on this page"
      />
      <ToolButton
        icon={Printer}
        label="Print"
        iconColor="text-slate-400"
        onClick={onPrint ?? undefined}
        disabled={!onPrint}
        enabledTooltip={`Print (${mod}+P)`}
        disabledTooltip="Not available on this page"
      />

      <Divider />

      {/* ── Analysis group ──────────────────────────────────────────────────── */}
      <ToolButton
        icon={Play}
        label="Run"
        onClick={onRun ?? undefined}
        disabled={!onRun}
        accent
        enabledTooltip="Run (F5)"
        disabledTooltip="Not available on this page"
      />
      <ToolButton
        icon={GitCompare}
        label="Compare"
        iconColor="text-fuchsia-500"
        onClick={soon("Compare")}
      />
      <ToolButton
        icon={FileDown}
        label="Export"
        iconColor="text-orange-500"
        onClick={onExportPdf ?? undefined}
        disabled={!onExportPdf}
        disabledTooltip="Not available on this page"
      />

      <Divider />

      {/* ── Navigate group ──────────────────────────────────────────────────── */}
      <ToolButton icon={FlaskConical} label="Lab" iconColor="text-teal-500" onClick={() => handleNavGuard(() => navigate("/lab"))} />

      {/* ── Centre: open formulation name ─────────────────────────────────── */}
      <div className="flex-1 flex items-center justify-center pointer-events-none select-none">
        {currentFormulationName && (
          <span
            className="flex items-center gap-1 text-xs font-medium"
            style={{ color: "hsl(220 50% 35%)" }}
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
        icon={Undo2}
        label="Undo"
        iconColor="text-amber-500"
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
        icon={Redo2}
        label="Redo"
        iconColor="text-amber-500"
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
        icon={HelpCircle}
        label="Help"
        iconColor="text-sky-500"
        onClick={() => setShortcutsOpen(true)}
        enabledTooltip="Keyboard Shortcuts (F1)"
      />
    </div>
  );
}
