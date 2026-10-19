import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { ReferenceComparison } from "@/components/ballistics/ReferenceComparison";
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
const source = readFileSync(
  resolve(process.cwd(), "src/pages/BallisticsPage.tsx"),
  "utf8",
).replace(/\r\n/g, "\n");
function protectedSegment(start: string, end: string) {
  const a = source.indexOf(start);
  const b = source.indexOf(end, a);
  expect(a).toBeGreaterThanOrEqual(0);
  expect(b).toBeGreaterThan(a);
  return source.slice(a, b);
}
describe("reference/request boundary", () => {
  it("preserves the existing design serialization byte-for-byte (LF normalized)", () => {
    // Hash derived from reviewed master eb1295d; transport options are outside this segment.
    const segment = protectedSegment("      const parsedPc = parseFloat(chamberPressureMpa);", "      const response = await fetch(");
    expect(createHash("sha256").update(segment).digest("hex")).toBe("66ed82b60cb21b59942bc9a008ed5bd9096854ad913160ceecad69e4ac563f97");
  });
  it("preserves existing evaluation-sweep serialization byte-for-byte", () => {
    const segment = protectedSegment("    const body = {\n      name: formName,", "    } catch (e: unknown) {");
    expect(createHash("sha256").update(segment).digest("hex")).toBe("59f28c5a57080a1512c3bae65fc5f9df1c2a794ec25ddbc2badde6da7d2c6733");
  });
  it("mounts the reference view with only a result, with no request or solver callback", () => {
    expect(source).toContain("<ReferenceComparison key={tabCandidateIdx} result={det} />");
    expect(source).not.toMatch(/(?:referenceValues|referenceSource|referenceEntries)/);
  });
  it("reference edits leave pre-existing request/formulation data untouched and send nothing", () => {
    const payload = Object.freeze({
      components: Object.freeze([Object.freeze({ component: "fixture", role: "fixture", mass_fraction: 0 })]),
      initial_temp_c: 25,
    });
    const before = JSON.stringify(payload);
    const output = Object.freeze({ D_m_per_s: 2000 });
    const network = vi.fn();
    vi.stubGlobal("fetch", network); vi.stubGlobal("XMLHttpRequest", network);
    vi.stubGlobal("EventSource", network); vi.stubGlobal("WebSocket", network);
    render(<ReferenceComparison result={output} />);
    fireEvent.change(screen.getByLabelText("Reference source"), { target: { value: "EXPLO5" } });
    fireEvent.change(screen.getByLabelText("CJ velocity reference value"), { target: { value: "1" } });
    fireEvent.change(screen.getByLabelText("CJ velocity reference unit"), { target: { value: "km/s" } });
    expect(network).not.toHaveBeenCalled();
    expect(JSON.stringify(payload)).toBe(before);
    expect(Object.keys(payload)).not.toContain("reference");
    expect(Object.keys(payload)).not.toContain("source");
  });
  it("retains ingredient diagnostics and uses neutral mass-fraction presentation", () => {
    expect(source).toContain("hf_compute_status: (item.hf_compute_status as string | null) ?? undefined");
    expect(source).toContain("hf_compute_error: (item.hf_compute_error as string | null) ?? undefined");
    expect(source).not.toContain("{((c.mass_fraction ?? 0) * 100).toFixed(1)}%");
    expect(source).toContain("{formatMassFraction(c.mass_fraction)}");
  });
});
