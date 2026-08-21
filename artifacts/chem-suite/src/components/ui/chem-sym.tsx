/**
 * chem-sym.tsx — reusable scientific symbol components.
 *
 * Each symbol has a semantic color tied to its physical meaning,
 * mirroring the color-coding convention of professional FTIR software.
 * Dark-mode variants use the -400 counterpart for legibility.
 * The `className` prop overrides the default color at any call site.
 *
 * Usage:
 *   <ISp />          →  Isp  (cobalt blue  — core performance)
 *   <CStar />        →  c*   (teal         — combustion efficiency)
 *   <Eps />          →  ε    (emerald      — geometry/expansion)
 *   <Pc />           →  Pc   (violet       — chamber pressure)
 *   <Tf />           →  Tf   (amber        — flame temperature)
 *   <BurnRate />     →  ṙ    (rose         — burn rate / energy release)
 *   <Density />      →  ρ    (slate        — physical property)
 *   <Eta />          →  η    (sky          — efficiency fraction)
 *   <Gamma />        →  γ    (indigo       — thermodynamic ratio)
 *   <Delta />        →  Δ    (orange       — difference / change)
 *   <SymLabel>       →  styled wrapper for metric-card label lines
 */

import React from "react";
import { cn } from "@/lib/utils";

interface SymProps {
  className?: string;
}

/** Specific impulse: I<sub>sp</sub> — cobalt blue */
export function ISp({ className }: SymProps) {
  return (
    <span className={cn("font-semibold text-blue-600 dark:text-blue-400", className)}>
      I<sub className="text-[0.72em] font-medium">sp</sub>
    </span>
  );
}

/** Characteristic velocity: c* — teal */
export function CStar({ className }: SymProps) {
  return (
    <span className={cn("font-semibold text-teal-600 dark:text-teal-400", className)}>
      c*
    </span>
  );
}

/** Nozzle expansion ratio: ε — emerald */
export function Eps({ className }: SymProps) {
  return (
    <span className={cn("font-semibold text-emerald-600 dark:text-emerald-400", className)}>
      ε
    </span>
  );
}

/** Chamber pressure: P<sub>c</sub> — violet */
export function Pc({ className }: SymProps) {
  return (
    <span className={cn("font-semibold text-violet-600 dark:text-violet-400", className)}>
      P<sub className="text-[0.72em] font-medium">c</sub>
    </span>
  );
}

/** Flame temperature: T<sub>f</sub> — amber */
export function Tf({ className }: SymProps) {
  return (
    <span className={cn("font-semibold text-amber-600 dark:text-amber-400", className)}>
      T<sub className="text-[0.72em] font-medium">f</sub>
    </span>
  );
}

/** Burn rate: ṙ (r with combining dot above, U+1E59) — rose */
export function BurnRate({ className }: SymProps) {
  return (
    <span className={cn("font-semibold text-rose-600 dark:text-rose-400", className)}>
      ṙ
    </span>
  );
}

/** Density: ρ — slate */
export function Density({ className }: SymProps) {
  return (
    <span className={cn("font-semibold text-slate-500 dark:text-slate-400", className)}>
      ρ
    </span>
  );
}

/** Combustion efficiency: η — sky */
export function Eta({ className }: SymProps) {
  return (
    <span className={cn("font-semibold text-sky-600 dark:text-sky-400", className)}>
      η
    </span>
  );
}

/** Specific heat ratio: γ — indigo */
export function Gamma({ className }: SymProps) {
  return (
    <span className={cn("font-semibold text-indigo-500 dark:text-indigo-400", className)}>
      γ
    </span>
  );
}

/** Delta / difference: Δ — orange */
export function Delta({ className }: SymProps) {
  return (
    <span className={cn("font-semibold text-orange-500 dark:text-orange-400", className)}>
      Δ
    </span>
  );
}

/**
 * SymLabel — styled wrapper for the label row of a metric card.
 * Renders children (usually a Sym component) at 18 px bold,
 * with an optional `unit` string at 11 px muted beside it.
 */
export function SymLabel({
  children,
  unit,
  className,
}: {
  children: React.ReactNode;
  unit?: string;
  className?: string;
}) {
  return (
    <span className={cn("inline-flex items-baseline gap-1", className)}>
      <span className="text-[20px] font-bold leading-none">{children}</span>
      {unit && (
        <span className="text-[13px] text-muted-foreground font-normal leading-none">
          {unit}
        </span>
      )}
    </span>
  );
}
