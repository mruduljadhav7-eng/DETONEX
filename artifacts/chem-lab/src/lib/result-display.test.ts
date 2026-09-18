import { describe, expect, it } from "vitest";
import { conditionDisplayRows, detonationDisplayRows, DISPLAY, formatMassFraction, formatValue, formatWithUnit, isFiniteValue, numericField, velocityForDisplay } from "./result-display";

describe("result display (no scientific derivation)", () => {
  it.each([null, undefined, NaN, Infinity, -Infinity])("rejects unavailable/nonfinite %s", value => {
    expect(isFiniteValue(value)).toBe(false);
    expect(formatValue(value)).toBe("Not resolved");
    expect(formatValue(value, 1, "Unavailable")).toBe("Unavailable");
    expect(formatWithUnit(value, "g/cm³", 3)).toBe("Not resolved");
    expect(formatWithUnit(value, "°C", 1, "Not provided in this request")).toBe("Not provided in this request");
    expect(formatMassFraction(value)).toBe("Unavailable");
    expect(numericField("Hf", value, "kJ/kg").state).toBe("Not resolved");
  });
  it.each([0, -12.25, 12.25])("preserves finite %s", value => {
    expect(numericField("Hf", value, "kJ/kg")).toMatchObject({ value: value.toFixed(1), state: "Available", unit: "kJ/kg" });
    expect(formatWithUnit(value, "°C", 1)).toBe(`${value.toFixed(1)} °C`);
  });
  it("keeps ingredient and result units distinct without converting formation values", () => {
    expect(numericField("ingredient", 123.4, DISPLAY.ingredientFormation.unit).value).toBe("123.4");
    expect(numericField("result", 123.4, DISPLAY.formation.unit).value).toBe("123.4");
    expect(DISPLAY.ingredientFormation.unit).toBe("kJ/mol");
    expect(DISPLAY.formation.unit).toBe("kJ/kg");
    expect(DISPLAY.heatOfExplosion.unit).toBe("cal/g");
    expect(DISPLAY.pressure.unit).toBe("GPa");
    expect(DISPLAY.temperature.unit).toBe("K");
    expect(DISPLAY.density.unit).toBe("g/cm³");
  });
  it("only uses explicit more-specific availability evidence", () => {
    expect(numericField("x", null, "kJ/kg").state).toBe("Not resolved");
    expect(numericField("x", null, "kJ/kg", 1, "Not applicable").state).toBe("Not applicable");
    expect(numericField("x", 0, null)).toMatchObject({ value: "0.0", state: "Unit unavailable" });
  });
  it("uses only the existing velocity display mapping", () => {
    expect(velocityForDisplay(1234)).toBe(1.234);
    expect(velocityForDisplay(null)).toBeUndefined();
  });
  it("distinguishes missing mass fraction from zero", () => {
    expect(formatMassFraction(undefined)).toBe("Unavailable");
    expect(formatMassFraction(null)).toBe("Unavailable");
    expect(formatMassFraction(0)).toBe("0.0%");
    expect(formatMassFraction(0.123)).toBe("12.3%");
  });
  it("retains formation rows for empty and energy-only outputs", () => {
    for (const result of [{}, { ef_kJ_kg: 123.45 }]) {
      expect(detonationDisplayRows(result).filter(r => /formation/.test(r.label))).toHaveLength(2);
    }
  });
  it("never infers submitted conditions from returned results", () => {
    const rows = conditionDisplayRows({ initial_temp_c: 25.4, rho_charge_g_cm3: 1.234 });
    expect(rows[0][1]).toBe("Not provided in this request");
    expect(rows[1][1]).toBe("Not provided in this request");
    expect(rows[2][1]).toBe("25.4 °C");
  });
  it("keeps submitted zero and returned missing conditions distinct", () => {
    const rows = conditionDisplayRows({}, { initial_temp_c: 0, charge_density_g_cm3: 0 });
    expect(rows.map(r => r[1])).toEqual(["0.0 °C", "0.000 g/cm³", "Not resolved", "Not resolved"]);
  });
});
