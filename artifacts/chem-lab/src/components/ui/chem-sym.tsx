/**
 * chem-sym.tsx — reusable scientific symbol components.
 *
 * Usage:
 *   <ISp />          →  Isp  (with HTML subscript)
 *   <CStar />        →  c*
 *   <Eps />          →  ε
 *   <Pc />           →  Pc   (with HTML subscript)
 *   <Tf />           →  Tf   (with HTML subscript)
 *   <BurnRate />     →  ṙ    (Unicode dot-r)
 *   <Density />      →  ρ
 *   <Eta />          →  η
 *   <Gamma />        →  γ
 *   <Delta />        →  Δ
 *   <SymLabel>       →  styled wrapper for metric-card label lines
 */

import React from "react";
import { cn } from "@/lib/utils";

interface SymProps {
  className?: string;
}

/** Specific impulse: I<sub>sp</sub> */
export function ISp({ className }: SymProps) {
  return (
    <span className={cn("font-semibold", className)}>
      I<sub className="text-[0.72em] font-medium">sp</sub>
    </span>
  );
}

/** Characteristic velocity: c* */
export function CStar({ className }: SymProps) {
  return <span className={cn("font-semibold", className)}>c*</span>;
}

/** Nozzle expansion ratio: ε */
export function Eps({ className }: SymProps) {
  return <span className={cn("font-semibold", className)}>ε</span>;
}

/** Chamber pressure: P<sub>c</sub> */
export function Pc({ className }: SymProps) {
  return (
    <span className={cn("font-semibold", className)}>
      P<sub className="text-[0.72em] font-medium">c</sub>
    </span>
  );
}

/** Flame temperature: T<sub>f</sub> */
export function Tf({ className }: SymProps) {
  return (
    <span className={cn("font-semibold", className)}>
      T<sub className="text-[0.72em] font-medium">f</sub>
    </span>
  );
}

/** Burn rate: ṙ (r with combining dot above, U+1E59) */
export function BurnRate({ className }: SymProps) {
  return <span className={cn("font-semibold", className)}>ṙ</span>;
}

/** Density: ρ */
export function Density({ className }: SymProps) {
  return <span className={cn("font-semibold", className)}>ρ</span>;
}

/** Combustion efficiency: η */
export function Eta({ className }: SymProps) {
  return <span className={cn("font-semibold", className)}>η</span>;
}

/** Specific heat ratio: γ */
export function Gamma({ className }: SymProps) {
  return <span className={cn("font-semibold", className)}>γ</span>;
}

/** Delta / difference: Δ */
export function Delta({ className }: SymProps) {
  return <span className={cn("font-semibold", className)}>Δ</span>;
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
      <span className="text-[18px] font-bold leading-none">{children}</span>
      {unit && (
        <span className="text-[11px] text-muted-foreground font-normal leading-none">
          {unit}
        </span>
      )}
    </span>
  );
}
