import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import { DetonationResultFields } from "./DetonationResultFields";
afterEach(cleanup);
const row = (name: string) => screen.getByRole("rowheader", { name }).closest("tr")!;

describe("DetonationResultFields", () => {
  it("always shows both formation rows for null values", () => {
    render(<DetonationResultFields result={{ hf_kJ_kg: null, ef_kJ_kg: null }} />);
    for (const name of ["Enthalpy / heat of formation Hf", "Energy of formation Ef"]) {
      expect(within(row(name)).getAllByText("Not resolved").length).toBeGreaterThan(0);
      expect(within(row(name)).getByText("kJ/kg")).toBeVisible();
    }
    expect(screen.queryByText(/source data missing/i)).not.toBeInTheDocument();
  });
  it("renders the section when only energy is populated", () => {
    render(<DetonationResultFields result={{ ef_kJ_kg: 123.45 }} />);
    expect(within(row("Energy of formation Ef")).getByText("123.5")).toBeVisible();
    expect(within(row("Enthalpy / heat of formation Hf")).getAllByText("Not resolved").length).toBeGreaterThan(0);
  });
  it("puts sentinel values into the correct rows without property conversion", () => {
    render(<DetonationResultFields result={{ hf_kJ_kg: -11.1, ef_kJ_kg: 22.2, molar_mass_g_mol: 33.33, brutto_formula: "TEST", Q_blend_cal_g: 44 }} />);
    expect(within(row("Enthalpy / heat of formation Hf")).getByText("-11.1")).toBeVisible();
    expect(within(row("Energy of formation Ef")).getByText("22.2")).toBeVisible();
    expect(within(row("HE-fraction molar mass")).getByText("33.33")).toBeVisible();
    expect(within(row("HE-fraction formula")).getByText("TEST")).toBeVisible();
    expect(within(row("Heat of explosion Q")).getByText("cal/g")).toBeVisible();
  });
  it("shows a missing fraction as unresolved, not zero", () => {
    render(<DetonationResultFields result={{}} />);
    expect(within(row("HE mass fraction")).queryByText("0.0")).not.toBeInTheDocument();
  });
  it("preserves a real zero fraction and formation value", () => {
    render(<DetonationResultFields result={{ explosive_mass_frac: 0, hf_kJ_kg: 0 }} />);
    expect(within(row("HE mass fraction")).getByText("0.0")).toBeVisible();
    expect(within(row("Enthalpy / heat of formation Hf")).getByText("0.0")).toBeVisible();
  });
  it("does not label returned density as an input or TMD", () => {
    render(<DetonationResultFields result={{ rho_charge_g_cm3: 1.234, initial_temp_c: 25.4 }} />);
    expect(screen.getAllByText("Not provided in this request", { exact: true })).toHaveLength(2);
    expect(screen.getByText("25.4 °C")).toBeVisible();
    expect(screen.queryByText(/harmonic|TMD|exact user/i)).not.toBeInTheDocument();
  });
  it.each([null, undefined, NaN, Infinity, -Infinity])("omits units from unavailable condition values: %s", value => {
    render(<DetonationResultFields result={{ initial_temp_c: value, rho_charge_g_cm3: value ?? undefined }} />);
    const conditions = within(screen.getByRole("heading", { name: "Submitted conditions and returned conditions" }).parentElement!);
    for (const label of ["Submitted initial temperature", "Submitted charge density"]) {
      const conditionRow = conditions.getByRole("rowheader", { name: label }).closest("tr")!;
      expect(within(conditionRow).getByRole("cell").textContent).toBe("Not provided in this request");
    }
    for (const label of ["Returned initial temperature", "Returned charge density"]) {
      const conditionRow = conditions.getByRole("rowheader", { name: label }).closest("tr")!;
      expect(within(conditionRow).getByRole("cell").textContent).toBe("Not resolved");
    }
  });
  it("keeps submitted and returned temperatures separate", () => {
    render(<DetonationResultFields result={{ initial_temp_c: 25.4 }} submittedConditions={{ initial_temp_c: 0 }} />);
    expect(within(row("Submitted initial temperature")).getByText("0.0 °C")).toBeVisible();
    expect(within(row("Returned initial temperature")).getByText("25.4 °C")).toBeVisible();
  });
});
