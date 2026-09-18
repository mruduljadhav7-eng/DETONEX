import { afterEach, describe, expect, expectTypeOf, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { ReferenceComparison, type ReferenceComparisonProps } from "./ReferenceComparison";
afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });
const difference = (name: string) => within(screen.getByRole("rowheader", { name }).closest("tr")!).getAllByRole("cell").at(-1)!;
function enter(name: string, value: string, unit = "km/s") {
  fireEvent.change(screen.getByLabelText(`${name} reference value`), { target: { value } });
  fireEvent.change(screen.getByLabelText(`${name} reference unit`), { target: { value: unit } });
}

describe("ReferenceComparison", () => {
  it("requires explicit source, value and unit, and always shows disclaimers", () => {
    render(<ReferenceComparison result={{ D_m_per_s: 2000 }} />);
    expect(screen.getByText("Comparison status: Reference comparison only")).toBeVisible();
    expect(screen.getByText("Solver output modified by reference: No")).toBeVisible();
    expect(difference("CJ velocity")).toHaveTextContent("Unavailable");
    enter("CJ velocity", "1");
    expect(difference("CJ velocity")).toHaveTextContent("Unavailable");
    fireEvent.change(screen.getByLabelText("Reference source"), { target: { value: "EXPLO5" } });
    expect(screen.getByText("Reference source: EXPLO5")).toBeVisible();
    expect(difference("CJ velocity")).toHaveTextContent("100.00%");
  });
  it("keeps edits local, cannot mutate frozen results, and makes no network calls", () => {
    const network = vi.fn(() => { throw new Error("Unexpected network call"); });
    vi.stubGlobal("fetch", network); vi.stubGlobal("XMLHttpRequest", network);
    vi.stubGlobal("WebSocket", network); vi.stubGlobal("EventSource", network);
    const input = Object.freeze({ D_m_per_s: 2000, P_GPa: 4, rho_products_g_cm3: 1.2 });
    const before = JSON.stringify(input);
    render(<ReferenceComparison result={input} />);
    fireEvent.change(screen.getByLabelText("Reference source"), { target: { value: "EXPLO5" } });
    enter("CJ velocity", "1"); enter("CJ pressure", "2", "GPa");
    expect(network).not.toHaveBeenCalled();
    expect(JSON.stringify(input)).toBe(before);
    expectTypeOf<keyof ReferenceComparisonProps>().toEqualTypeOf<"result">();
  });
  it("does not define a difference for a zero reference", () => {
    render(<ReferenceComparison result={{ D_m_per_s: 0 }} />);
    fireEvent.change(screen.getByLabelText("Reference source"), { target: { value: "EXPLO5" } });
    enter("CJ velocity", "0");
    expect(difference("CJ velocity")).toHaveTextContent("Not defined for zero reference");
  });
  it("rejects incompatible units without converting the reference", () => {
    render(<ReferenceComparison result={{ D_m_per_s: 2000 }} />);
    fireEvent.change(screen.getByLabelText("Reference source"), { target: { value: "EXPLO5" } });
    enter("CJ velocity", "2000", "m/s");
    expect(difference("CJ velocity")).toHaveTextContent("Incompatible units");
  });
  it.each(["", "NaN", "Infinity", "-Infinity", "invalid"])("rejects missing/nonfinite reference %s", value => {
    render(<ReferenceComparison result={{ D_m_per_s: 2000 }} />);
    fireEvent.change(screen.getByLabelText("Reference source"), { target: { value: "EXPLO5" } });
    enter("CJ velocity", value);
    expect(difference("CJ velocity")).toHaveTextContent("Unavailable");
  });
  it("rejects missing/nonfinite result values", () => {
    render(<ReferenceComparison result={{ D_m_per_s: NaN, P_GPa: Infinity }} />);
    fireEvent.change(screen.getByLabelText("Reference source"), { target: { value: "EXPLO5" } });
    enter("CJ velocity", "1"); enter("CJ pressure", "1", "GPa");
    expect(difference("CJ velocity")).toHaveTextContent("Unavailable");
    expect(difference("CJ pressure")).toHaveTextContent("Unavailable");
  });
  it("uses absolute reference as the denominator", () => {
    render(<ReferenceComparison result={{ P_GPa: -2 }} />);
    fireEvent.change(screen.getByLabelText("Reference source"), { target: { value: "EXPLO5" } });
    enter("CJ pressure", "-1", "GPa");
    expect(difference("CJ pressure")).toHaveTextContent("-100.00%");
  });
  it("only includes heat properties supplied as finite result values", () => {
    const { rerender } = render(<ReferenceComparison result={{}} />);
    expect(screen.queryByRole("rowheader", { name: "Heat of explosion" })).toBeNull();
    expect(screen.queryByRole("rowheader", { name: "Heat of detonation" })).toBeNull();
    rerender(<ReferenceComparison result={{ Q_blend_cal_g: 0, heat_of_detonation_kJ_kg: -1 }} />);
    expect(screen.getByRole("rowheader", { name: "Heat of explosion" })).toBeVisible();
    expect(screen.getByRole("rowheader", { name: "Heat of detonation" })).toBeVisible();
  });
});
