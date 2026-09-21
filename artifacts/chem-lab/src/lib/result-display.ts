/** Presentation only: no property derivation or solver inputs. */
export interface DetonationDisplayInput {
  initial_temp_c?: number | null;
  rho_charge_g_cm3?: number | null;
  brutto_formula?: string | null;
  molar_mass_g_mol?: number | null;
  hf_kJ_kg?: number | null;
  ef_kJ_kg?: number | null;
  oxygen_balance_pct?: number | null;
  explosive_mass_frac?: number | null;
  Q_blend_cal_g?: number | null;
  phi?: number | null;
}
export type Availability = "Available" | "Not resolved" | "Not applicable" | "Unit unavailable";
export interface DisplayField {
  label: string;
  value: string;
  unit: string;
  state: Availability;
}
export interface SubmittedConditions {
  readonly initial_temp_c?: number | null;
  readonly charge_density_g_cm3?: number | null;
}
export const DISPLAY = {
  formation: { unit: "kJ/kg", digits: 1 },
  ingredientFormation: { unit: "kJ/mol", digits: 1 },
  velocity: { unit: "km/s", digits: 3 },
  pressure: { unit: "GPa", digits: 2 },
  temperature: { unit: "K", digits: 0 },
  initialTemperature: { unit: "°C", digits: 1 },
  density: { unit: "g/cm³", digits: 3 },
  heatOfExplosion: { unit: "cal/g", digits: 0 },
} as const;

export function isFiniteValue(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}
export function formatValue(value: unknown, digits = 1, missing = "Not resolved"): string {
  return isFiniteValue(value) ? value.toFixed(digits) : missing;
}
export function numericField(
  label: string, value: unknown, unit: string | null, digits = 1,
  unavailable: "Not resolved" | "Not applicable" = "Not resolved",
): DisplayField {
  // An explicit not-applicable state must come from the caller's evidence.
  if (!isFiniteValue(value)) return { label, value: unavailable, unit: unit ?? "Unit unavailable", state: unavailable };
  if (!unit) return { label, value: formatValue(value, digits), unit: "Unit unavailable", state: "Unit unavailable" };
  return { label, value: formatValue(value, digits), unit, state: "Available" };
}
export function formatWithUnit(value: unknown, unit: string, digits = 1, missing = "Not resolved"): string {
  return isFiniteValue(value) ? `${formatValue(value, digits)} ${unit}` : missing;
}
/** Existing UI display mapping only: API m/s -> displayed km/s. */
export function velocityForDisplay(value: unknown): number | undefined {
  return isFiniteValue(value) ? value / 1000 : undefined;
}
/** Existing fraction -> percent display mapping; missing is never zero. */
export function formatMassFraction(value: unknown): string {
  return isFiniteValue(value) ? `${(value * 100).toFixed(1)}%` : "Unavailable";
}
export function detonationDisplayRows(det: Readonly<DetonationDisplayInput>): DisplayField[] {
  return [
    { label: "HE-fraction formula", value: det.brutto_formula || "Not resolved", unit: "—", state: det.brutto_formula ? "Available" : "Not resolved" },
    numericField("HE-fraction molar mass", det.molar_mass_g_mol, "g/mol", 2),
    numericField("Enthalpy / heat of formation Hf", det.hf_kJ_kg, DISPLAY.formation.unit, DISPLAY.formation.digits),
    numericField("Energy of formation Ef", det.ef_kJ_kg, DISPLAY.formation.unit, DISPLAY.formation.digits),
    numericField("Oxygen balance (OB%)", det.oxygen_balance_pct, "%", 2),
    numericField("Returned charge density", det.rho_charge_g_cm3, DISPLAY.density.unit, DISPLAY.density.digits),
    { label: "HE mass fraction", value: isFiniteValue(det.explosive_mass_frac) ? (det.explosive_mass_frac * 100).toFixed(1) : "Not resolved", unit: "wt%", state: isFiniteValue(det.explosive_mass_frac) ? "Available" : "Not resolved" },
    numericField("Heat of explosion Q", det.Q_blend_cal_g, DISPLAY.heatOfExplosion.unit, DISPLAY.heatOfExplosion.digits),
    numericField("K-J φ parameter", det.phi, "—", 4),
  ];
}
export function conditionDisplayRows(
  det: Readonly<DetonationDisplayInput>, submitted?: Readonly<SubmittedConditions>,
): Array<[string, string]> {
  return [
    ["Submitted initial temperature", formatWithUnit(submitted?.initial_temp_c, "°C", 1, "Not provided in this request")],
    ["Submitted charge density", formatWithUnit(submitted?.charge_density_g_cm3, "g/cm³", 3, "Not provided in this request")],
    ["Returned initial temperature", formatWithUnit(det.initial_temp_c, "°C", 1)],
    ["Returned charge density", formatWithUnit(det.rho_charge_g_cm3, "g/cm³", 3)],
  ];
}
