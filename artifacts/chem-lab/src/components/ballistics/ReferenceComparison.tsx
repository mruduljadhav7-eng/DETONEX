import { useState } from "react";
import type { DetonationResult } from "@workspace/shared-types";
import { DISPLAY, formatWithUnit, isFiniteValue, velocityForDisplay } from "@/lib/result-display";

export interface ReferenceComparisonProps {
  readonly result: Readonly<Partial<DetonationResult>>;
}
type ReferenceEntry = { value: string; unit: string };
const UNITS = ["km/s", "m/s", "GPa", "MPa", "K", "°C", "g/cm³", "kg/m³", "cal/g", "kJ/kg"] as const;

// The component receives only existing outputs. No callbacks, formulation,
// request object, storage, or network dependency cross this boundary.
export function ReferenceComparison({ result }: ReferenceComparisonProps) {
  const [source, setSource] = useState("");
  const [otherSource, setOtherSource] = useState("");
  const [entries, setEntries] = useState<Record<string, ReferenceEntry>>({});
  const sourceLabel = source === "Other" ? otherSource.trim() : source;
  const rows = [
    { key: "velocity", label: "CJ velocity", value: velocityForDisplay(result.D_m_per_s), ...DISPLAY.velocity },
    { key: "pressure", label: "CJ pressure", value: result.P_GPa, ...DISPLAY.pressure },
    { key: "temperature", label: "CJ temperature", value: result.t_cj_k, ...DISPLAY.temperature },
    { key: "density", label: "Product / CJ density", value: result.rho_products_g_cm3, ...DISPLAY.density },
    ...(isFiniteValue(result.Q_blend_cal_g) ? [{ key: "explosion", label: "Heat of explosion", value: result.Q_blend_cal_g, ...DISPLAY.heatOfExplosion }] : []),
    ...(isFiniteValue(result.heat_of_detonation_kJ_kg) ? [{ key: "detonation", label: "Heat of detonation", value: result.heat_of_detonation_kJ_kg, unit: "kJ/kg", digits: 1 }] : []),
  ];
  function edit(key: string, update: Partial<ReferenceEntry>) {
    setEntries(previous => {
      const current = previous[key] ?? { value: "", unit: "" };
      return {
        ...previous,
        [key]: { ...current, ...update },
      };
    });
  }
  return (
    <section aria-label="Reference comparison" className="space-y-3 border border-border/30 rounded-xl p-3">
      <h3 className="text-sm font-semibold">Reference comparison</h3>
      <p className="text-xs">Comparison status: Reference comparison only</p>
      <p className="text-xs">Solver output modified by reference: No</p>
      <label className="flex flex-wrap items-center gap-2 text-sm">
        Reference source
        <select aria-label="Reference source" value={source} onChange={e => setSource(e.target.value)} className="border rounded bg-background p-1">
          <option value="">Select source</option><option value="EXPLO5">EXPLO5</option><option value="Other">Other</option>
        </select>
      </label>
      {source === "Other" && <label className="flex flex-wrap gap-2 text-sm">
        Source label
        <input aria-label="Source label" value={otherSource} onChange={e => setOtherSource(e.target.value)} className="border rounded bg-background p-1" />
      </label>}
      <p className="text-xs">Reference source: {sourceLabel || "Not provided"}</p>
      <p className="text-xs text-muted-foreground">Manual reference values stay in this view only. Use the displayed unit explicitly; incompatible units are not converted. Differences use supplied values before display rounding.</p>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead><tr>{["Property", "DETONEX", "Reference", "Difference %"].map(h => <th key={h} className="p-2 text-left">{h}</th>)}</tr></thead>
          <tbody>{rows.map(row => {
            const entry = entries[row.key] ?? { value: "", unit: "" };
            const reference = entry.value.trim() ? Number(entry.value) : undefined;
            let difference = "Unavailable";
            if (sourceLabel && entry.unit && isFiniteValue(row.value) && isFiniteValue(reference)) {
              if (entry.unit !== row.unit) difference = "Incompatible units";
              else if (reference === 0) difference = "Not defined for zero reference";
              else {
                const percent = (row.value - reference) / Math.abs(reference) * 100;
                difference = isFiniteValue(percent) ? `${percent.toFixed(2)}%` : "Unavailable";
              }
            }
            return <tr key={row.key} className="border-t border-border/20">
              <th scope="row" className="p-2 text-left font-normal">{row.label}</th>
              <td className="p-2 font-mono">{formatWithUnit(row.value, row.unit, row.digits, "Unavailable")}</td>
              <td className="p-2">
                <div className="flex flex-wrap gap-1">
                  <input type="text" inputMode="decimal" aria-label={`${row.label} reference value`} value={entry.value} onChange={e => edit(row.key, { value: e.target.value })} className="w-28 border rounded bg-background p-1" />
                  <select aria-label={`${row.label} reference unit`} value={entry.unit} onChange={e => edit(row.key, { unit: e.target.value })} className="border rounded bg-background p-1">
                    <option value="">Select unit</option>{UNITS.map(unit => <option key={unit} value={unit}>{unit}</option>)}
                  </select>
                </div>
                {!isFiniteValue(reference) && <span className="text-xs text-muted-foreground">Unavailable</span>}
              </td>
              <td className="p-2 font-mono">{difference}</td>
            </tr>;
          })}</tbody>
        </table>
      </div>
    </section>
  );
}
