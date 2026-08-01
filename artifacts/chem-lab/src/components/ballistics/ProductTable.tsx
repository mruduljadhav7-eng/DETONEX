import { useState, useCallback } from "react";
import type { ReactNode } from "react";
import { ChevronDown, ChevronRight, Copy, Check } from "lucide-react";
import { cn } from "../../lib/utils";
import type { ProductEntry } from "@workspace/shared-types";

/**
 * Render a chemical formula string with proper HTML subscripts.
 * Digits that appear as part of the chemical formula (not in a parenthetical
 * phase tag like "(l)", "(d)", "(Liq.1)") are wrapped in <sub> elements.
 *
 * Examples:
 *   "NH3"       → NH<sub>3</sub>
 *   "N2O"       → N<sub>2</sub>O
 *   "C2H4"      → C<sub>2</sub>H<sub>4</sub>
 *   "H2O(l)"    → H<sub>2</sub>O(l)
 *   "C(d)"      → C(d)
 *   "C(Liq.1)"  → C(Liq.1)
 *   "HCNO"      → HCNO
 */
function formatSpecies(name: string): ReactNode {
  // Split off any parenthetical phase suffix like (d), (l), (s), (Liq.1), (Liq.2)
  const parenIdx = name.indexOf("(");
  const formula = parenIdx >= 0 ? name.slice(0, parenIdx) : name;
  const suffix  = parenIdx >= 0 ? name.slice(parenIdx) : "";

  // Tokenise formula into runs of non-digits and runs of digits
  const tokens = formula.split(/(\d+)/);

  return (
    <>
      {tokens.map((tok, idx) =>
        /^\d+$/.test(tok)
          ? <sub key={idx}>{tok}</sub>
          : tok
      )}
      {suffix}
    </>
  );
}

interface ProductTableProps {
  entries: ProductEntry[];
  excludedSpecies?: string[];
  title?: string;
  showMolPerMol?: boolean;
  className?: string;
  method?: "gibbs" | "sr";
}

export function ProductTable({
  entries,
  excludedSpecies = [],
  title = "Product Distribution",
  showMolPerMol = true,
  className,
  method,
}: ProductTableProps) {
  const [open, setOpen] = useState(true);
  const [copied, setCopied] = useState(false);

  const gasEntries = entries.filter(e => e.phase === "gas");
  const condEntries = entries.filter(e => e.phase === "condensed");

  const buildCsv = useCallback(() => {
    const header = showMolPerMol
      ? "Species,Phase,mol/mol,mol/kg,Mol%,Mass%"
      : "Species,Phase,mol/kg,Mol%,Mass%";
    const rows = entries.map(e =>
      showMolPerMol
        ? `${e.species},${e.phase},${e.mol_per_mol.toFixed(4)},${e.mol_per_kg.toFixed(4)},${e.mol_pct.toFixed(4)},${e.mass_pct.toFixed(4)}`
        : `${e.species},${e.phase},${e.mol_per_kg.toFixed(4)},${e.mol_pct.toFixed(4)},${e.mass_pct.toFixed(4)}`
    );
    return [header, ...rows].join("\n");
  }, [entries, showMolPerMol]);

  const handleCopy = useCallback(() => {
    navigator.clipboard.writeText(buildCsv()).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }, [buildCsv]);

  if (!entries.length) return null;

  return (
    <div className={cn("border border-border/30 rounded-xl overflow-hidden", className)}>
      {/* Header bar */}
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center justify-between px-3 py-2 bg-muted/10 hover:bg-muted/20 transition-colors"
      >
        <div className="flex items-center gap-2">
          {open ? (
            <ChevronDown className="w-3.5 h-3.5 text-muted-foreground/50" />
          ) : (
            <ChevronRight className="w-3.5 h-3.5 text-muted-foreground/50" />
          )}
          <span className="text-xs font-semibold uppercase tracking-wider text-foreground">
            {title}
          </span>
          <span className="text-[11px] text-muted-foreground/40 font-mono">
            ({gasEntries.length} gas{condEntries.length > 0 ? `, ${condEntries.length} condensed` : ""})
          </span>
          {method === "gibbs" && (
            <span
              className="px-1.5 py-0.5 rounded text-[10px] font-semibold tracking-wide bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20"
              title="Products computed by Gibbs free-energy minimisation (BKW EOS, 33-species CHNO pool). More accurate than empirical Springall-Roberts priority rules."
            >
              BKW Gibbs
            </span>
          )}
          {method === "sr" && (
            <span
              className="px-1.5 py-0.5 rounded text-[10px] font-semibold tracking-wide bg-muted/20 text-muted-foreground/50 border border-border/30"
              title="Products estimated by Springall-Roberts empirical priority rules. Upgrade to Gibbs equilibrium requires Q and ρ data for all HE components."
            >
              Springall-Roberts
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={e => { e.stopPropagation(); handleCopy(); }}
          className="flex items-center gap-1 px-2 py-0.5 rounded text-[11px] text-muted-foreground/50 hover:text-foreground hover:bg-muted/20 transition-colors"
          title="Copy as CSV"
        >
          {copied ? (
            <Check className="w-3 h-3 text-emerald-500" />
          ) : (
            <Copy className="w-3 h-3" />
          )}
          <span className="hidden sm:inline">{copied ? "Copied" : "CSV"}</span>
        </button>
      </button>

      {open && (
        <div className="overflow-x-auto">
          <table className="w-full text-[12px] font-mono border-collapse">
            <thead>
              <tr className="border-b border-border/25 bg-muted/5">
                <th className="text-left px-3 py-1.5 font-semibold text-foreground/70 uppercase tracking-wide text-[11px] min-w-[90px]">
                  Species
                </th>
                {showMolPerMol && (
                  <th className="text-right px-2 py-1.5 font-semibold text-foreground/70 uppercase tracking-wide text-[11px]" title="Moles of product per mole of explosive">
                    mol/mol
                  </th>
                )}
                <th className="text-right px-2 py-1.5 font-semibold text-foreground/70 uppercase tracking-wide text-[11px]" title="Moles of product per kilogram of explosive">
                  mol/kg
                </th>
                <th className="text-right px-2 py-1.5 font-semibold text-foreground/70 uppercase tracking-wide text-[11px]" title="Mole percentage (gas-phase basis; 0 for condensed)">
                  Mol%
                </th>
                <th className="text-right px-3 py-1.5 font-semibold text-foreground/70 uppercase tracking-wide text-[11px]" title="Mass percentage of total products">
                  Mass%
                </th>
              </tr>
            </thead>
            <tbody>
              {entries.map((entry, i) => {
                const isCond = entry.phase === "condensed";
                return (
                  <tr
                    key={`${entry.species}-${i}`}
                    className={cn(
                      "border-b border-border/10 hover:bg-muted/8 transition-colors",
                      isCond && "bg-muted/5"
                    )}
                  >
                    <td className={cn("px-3 py-1.5 text-foreground/85", isCond && "italic text-muted-foreground/70")}>
                      {formatSpecies(entry.species)}
                      {isCond && (
                        <span className="ml-1 text-[10px] text-muted-foreground/40 not-italic">(s)</span>
                      )}
                    </td>
                    {showMolPerMol && (
                      <td className="px-2 py-1.5 text-right tabular-nums">
                        {/* Show "0.0000" for zero/trace rows (EXPLO5 convention);
                            mute them visually so non-zero values stay prominent. */}
                        {entry.mol_per_mol.toFixed(4) === "0.0000" ? (
                          <span className="text-muted-foreground/25">0.0000</span>
                        ) : (
                          <span className="text-sky-700 dark:text-sky-400">
                            {entry.mol_per_mol.toFixed(4)}
                          </span>
                        )}
                      </td>
                    )}
                    <td className="px-2 py-1.5 text-right tabular-nums text-sky-700 dark:text-sky-400">
                      {entry.mol_per_kg.toFixed(2)}
                    </td>
                    <td className="px-2 py-1.5 text-right tabular-nums text-foreground/75">
                      {isCond ? (
                        <span className="text-muted-foreground/30">—</span>
                      ) : (
                        entry.mol_pct.toFixed(2)
                      )}
                    </td>
                    <td className="px-3 py-1.5 text-right tabular-nums text-foreground/75">
                      {entry.mass_pct.toFixed(2)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            {/* Totals footer row */}
            <tfoot>
              <tr className="border-t border-border/30 bg-muted/8 font-semibold">
                <td className="px-3 py-1 text-[11px] text-muted-foreground/50 uppercase">Total</td>
                {showMolPerMol && <td />}
                <td className="px-2 py-1 text-right tabular-nums text-[11px] text-muted-foreground/50">
                  {entries.reduce((s, e) => s + e.mol_per_kg, 0).toFixed(2)}
                </td>
                <td className="px-2 py-1 text-right tabular-nums text-[11px] text-muted-foreground/50">
                  {gasEntries.reduce((s, e) => s + e.mol_pct, 0).toFixed(2)}
                </td>
                <td className="px-3 py-1 text-right tabular-nums text-[11px] text-muted-foreground/50">
                  {entries.reduce((s, e) => s + e.mass_pct, 0).toFixed(2)}
                </td>
              </tr>
            </tfoot>
          </table>

          {/* Excluded products footnote */}
          {excludedSpecies.length > 0 && (
            <div className="px-3 py-2 border-t border-border/15 bg-muted/5">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/40 mb-1">
                Excluded products
              </p>
              <p className="text-[11px] font-mono text-muted-foreground/35 leading-relaxed break-words">
                {excludedSpecies.join("; ")}
              </p>
              <p className="text-[10px] text-muted-foreground/25 mt-0.5 leading-snug">
                Species considered by the solver but absent from this formulation's product distribution (mol/g &lt; 10⁻⁹).
              </p>
            </div>
          )}

          {/* Method note */}
          <div className="px-3 py-1.5 border-t border-border/10">
            <p className="text-[10px] text-muted-foreground/30 leading-snug">
              {method === "gibbs"
                ? "BKW Gibbs equilibrium (33-species CHNO pool, BKW EOS). "
                : method === "sr"
                ? "Springall-Roberts empirical priority rules. "
                : ""}
              Mol% on gas-phase basis; condensed phases (italic) contribute to Mass% only.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
