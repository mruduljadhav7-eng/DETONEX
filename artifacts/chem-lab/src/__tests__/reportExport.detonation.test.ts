/**
 * Tests for downloadDetonationSectionPDF — specifically the partial-JWL path
 * where one or more of the six required EOS parameters (A, B, R1, R2, ω, E0)
 * are absent from the engine response.
 *
 * Goals:
 *  1. No "undefined" string ever appears in PDF text output.
 *  2. LS-DYNA card is suppressed when any of the six params is null/undefined.
 *  3. LS-DYNA card IS rendered when all six params are present.
 *  4. A human-readable "Missing: …" notice is added instead of the card for
 *     partial JWL sets so engineers know the card was intentionally withheld.
 */

import { vi, describe, it, expect, beforeEach } from "vitest";

// ── jsPDF mock ────────────────────────────────────────────────────────────────
// We capture every text() call so we can assert on rendered content.
const textCalls: string[][] = [];
let saveCalledWith = "";

const mockDoc = {
  internal: { pageSize: { getWidth: () => 210, getHeight: () => 297 } },
  getNumberOfPages: () => 1,
  setPage: vi.fn(),
  setFillColor: vi.fn(),
  setDrawColor: vi.fn(),
  setLineWidth: vi.fn(),
  setFont: vi.fn(),
  setFontSize: vi.fn(),
  setTextColor: vi.fn(),
  rect: vi.fn(),
  roundedRect: vi.fn(),
  line: vi.fn(),
  text: vi.fn((...args: unknown[]) => {
    // first arg is string or string[]; flatten and record
    const first = args[0];
    const strings: string[] = Array.isArray(first) ? first : [String(first)];
    textCalls.push(strings);
  }),
  splitTextToSize: vi.fn((str: string) => [str]),
  addPage: vi.fn(),
  save: vi.fn((filename: string) => { saveCalledWith = filename; }),
  getTextWidth: vi.fn(() => 20),
};

vi.mock("jspdf", () => ({
  default: vi.fn(() => mockDoc),
}));

vi.mock("jspdf-autotable", () => ({
  default: vi.fn((doc: typeof mockDoc, opts: { body?: string[][] }) => {
    // Record all cell content so we can scan for "undefined"
    (opts.body ?? []).forEach(row =>
      row.forEach(cell => textCalls.push([String(cell)])),
    );
    (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable = { finalY: 80 };
  }),
}));

// ── Import under test (after mocks) ──────────────────────────────────────────
import { downloadDetonationSectionPDF, type DetonationSectionPDFOpts } from "@/lib/reportExport";

// ── Helpers ───────────────────────────────────────────────────────────────────

/** Minimal valid detonation payload — no JWL by default. */
function makeOpts(jwl?: DetonationSectionPDFOpts["detonation"]["jwl"]): DetonationSectionPDFOpts {
  return {
    label: "Test Blend",
    platform: "rocket_motor",
    detonation: {
      D_m_per_s: 8000,
      P_GPa: 28.5,
      rho_charge_g_cm3: 1.78,
      tnt_equiv_pct: 142,
      explosive_mass_frac: 0.86,
      ...(jwl !== undefined ? { jwl } : {}),
    },
  };
}

/** Collect all text strings written to the mock doc. */
function allText(): string {
  return textCalls.flat().join(" ");
}

/** Full, valid JWL set. */
const FULL_JWL = {
  A: 524.2,
  B: 7.678,
  R1: 4.2,
  R2: 1.1,
  omega: 0.34,
  E0: 8.5,
  rho0: 1.767,
  jwl_coverage_frac: 0.95,
};

beforeEach(() => {
  textCalls.length = 0;
  saveCalledWith = "";
  vi.clearAllMocks();
  // Re-attach lastAutoTable so each test starts clean
  (mockDoc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable = { finalY: 80 };
});

// ─────────────────────────────────────────────────────────────────────────────

describe("downloadDetonationSectionPDF — partial JWL guard", () => {

  it("does not write 'undefined' when JWL object is entirely absent", () => {
    downloadDetonationSectionPDF(makeOpts(null));
    expect(allText()).not.toContain("undefined");
    expect(saveCalledWith).toMatch(/detonex-detonation-/);
  });

  it("does not write 'undefined' when only A is present (B/R1/R2/omega/E0 missing)", () => {
    downloadDetonationSectionPDF(makeOpts({ A: 524.2 }));
    expect(allText()).not.toContain("undefined");
  });

  it("suppresses the LS-DYNA card when B is missing", () => {
    const { B: _B, ...partial } = FULL_JWL;
    downloadDetonationSectionPDF(makeOpts(partial));
    expect(allText()).not.toContain("*EOS_JWL");
    expect(allText()).not.toContain("undefined");
  });

  it("suppresses the LS-DYNA card when R2 is missing", () => {
    const { R2: _R2, ...partial } = FULL_JWL;
    downloadDetonationSectionPDF(makeOpts(partial));
    expect(allText()).not.toContain("*EOS_JWL");
    expect(allText()).not.toContain("undefined");
  });

  it("suppresses the LS-DYNA card when omega is missing", () => {
    const { omega: _o, ...partial } = FULL_JWL;
    downloadDetonationSectionPDF(makeOpts(partial));
    expect(allText()).not.toContain("*EOS_JWL");
    expect(allText()).not.toContain("undefined");
  });

  it("suppresses the LS-DYNA card when E0 is missing", () => {
    const { E0: _e0, ...partial } = FULL_JWL;
    downloadDetonationSectionPDF(makeOpts(partial));
    expect(allText()).not.toContain("*EOS_JWL");
    expect(allText()).not.toContain("undefined");
  });

  it("shows a 'Missing:' notice for a partial JWL set that has some params", () => {
    // Only A and R1 — four params absent
    downloadDetonationSectionPDF(makeOpts({ A: 524.2, R1: 4.2 }));
    expect(allText()).not.toContain("*EOS_JWL");
    expect(allText()).toContain("Missing:");
    expect(allText()).not.toContain("undefined");
  });

  it("names all missing params in the 'Missing:' notice", () => {
    // Provide only A — B, R1, R2, omega, E0 absent
    downloadDetonationSectionPDF(makeOpts({ A: 524.2 }));
    const out = allText();
    expect(out).toContain("B");
    expect(out).toContain("R1");
    expect(out).toContain("R2");
    // omega is displayed as ω, E0 as E₀
    expect(out).toMatch(/ω|omega/);
    expect(out).toMatch(/E₀|E0/);
  });

  it("does NOT show a 'Missing:' notice when JWL is null (no JWL data at all)", () => {
    // When jwl is null the whole JWL section is skipped — no "Missing" notice needed
    downloadDetonationSectionPDF(makeOpts(null));
    expect(allText()).not.toContain("Missing:");
  });

  it("renders the LS-DYNA card when all six parameters are present", () => {
    downloadDetonationSectionPDF(makeOpts(FULL_JWL));
    expect(allText()).toContain("*EOS_JWL");
    expect(allText()).not.toContain("undefined");
    expect(allText()).not.toContain("Missing:");
  });

  it("LS-DYNA card values are all finite numbers (no NaN or 0-padding artefacts from ?? 0)", () => {
    downloadDetonationSectionPDF(makeOpts(FULL_JWL));
    // The data line is the third element in the three-string array passed to doc.text()
    const cardTextCall = textCalls.find(t => t[0] === "*EOS_JWL");
    expect(cardTextCall).toBeDefined();
    // The values line should contain numbers that match the fixture
    const dataLine = textCalls.find(t => t.some(s => s.includes(FULL_JWL.A.toExponential(4))));
    expect(dataLine).toBeDefined();
    // Ensure none of the numeric strings are "NaN" or just "0.0000" where non-zero expected
    const allNums = (dataLine ?? []).join(" ");
    expect(allNums).not.toContain("NaN");
  });

  it("still renders available parameter rows even when card is suppressed", () => {
    // A and R1 are present — their rows should appear in the autoTable body
    downloadDetonationSectionPDF(makeOpts({ A: 524.2, R1: 4.2, jwl_coverage_frac: 0.7 }));
    const out = allText();
    // A = 524.2 formatted as toExponential(4) → "5.2420e+2"
    expect(out).toContain("5.2420e+2");
    // R1 row: toFixed(4) → "4.2000"
    expect(out).toContain("4.2000");
    // JWL coverage row
    expect(out).toContain("70 %");
  });

  it("saves a file with the correct section slug in the filename", () => {
    downloadDetonationSectionPDF(makeOpts(null));
    expect(saveCalledWith).toMatch(/^detonex-detonation-test-blend-\d{4}-\d{2}-\d{2}\.pdf$/);
  });
});
