import { vi, describe, it, expect, beforeEach } from "vitest";
import React from "react";
import { render, screen } from "@testing-library/react";
import type { AgeingResult } from "@workspace/shared-types";

vi.mock("jszip", () => ({ default: class JSZip {} }));
vi.mock("html2canvas", () => ({ default: vi.fn().mockResolvedValue({ toDataURL: () => "" }) }));
vi.mock("smiles-drawer", () => ({ default: { apply: vi.fn() } }));
vi.mock("recharts", () => {
  const Passthrough = ({ children }: { children?: React.ReactNode }) => React.createElement("div", null, children);
  return {
    ComposedChart: Passthrough,
    Scatter: () => null,
    Line: () => null,
    XAxis: () => null,
    YAxis: () => null,
    CartesianGrid: () => null,
    Tooltip: () => null,
    ResponsiveContainer: ({ children }: { children?: React.ReactNode }) => React.createElement("div", null, children),
    Legend: () => null,
    ReferenceDot: () => null,
    ReferenceLine: () => null,
    ReferenceArea: () => null,
  };
});
vi.mock("wouter", () => ({ useLocation: () => ["/", vi.fn()] }));
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn(), warning: vi.fn() } }));
vi.mock("@tanstack/react-query", () => ({
  useQuery: vi.fn().mockReturnValue({ data: undefined, isLoading: false, error: null }),
  useQueryClient: vi.fn().mockReturnValue({ invalidateQueries: vi.fn() }),
}));
vi.mock("@workspace/api-client-react", () => ({}));
vi.mock("@workspace/chart-tokens", () => ({
  CHART_COLORS: ["#000"],
  CHART_ANNOTATION_COLORS: { green: "#0f0", amber: "#fa0", red: "#f00" },
  CHART_REF_CURVE_COLORS: ["#999"],
}));
vi.mock("@/lib/formulation-storage", () => ({
  saveFormulation: vi.fn(),
  saveRecoveryDraft: vi.fn(),
  getRecoveryDraft: vi.fn().mockReturnValue(null),
  clearRecoveryDraft: vi.fn(),
  getSaved: vi.fn().mockReturnValue([]),
}));
vi.mock("@/lib/reportExport", () => ({
  downloadFormulationPDF: vi.fn(),
  downloadTestMatrixPDF: vi.fn(),
  buildFormulationReportFilename: vi.fn().mockReturnValue("report.pdf"),
}));
vi.mock("@/components/shell/AppShell", () => ({
  useShell: () => ({
    topOffset: 0,
    bottomOffset: 0,
    setTitle: vi.fn(),
    registerRun: vi.fn(),
    registerExportPdf: vi.fn(),
    registerSave: vi.fn(),
    registerLoad: vi.fn(),
    registerPrint: vi.fn(),
    registerUndo: vi.fn(),
    registerRedo: vi.fn(),
    setCanUndo: vi.fn(),
    setCanRedo: vi.fn(),
    setUndoLabel: vi.fn(),
    setRedoLabel: vi.fn(),
    setCurrentFormulationName: vi.fn(),
    setStatusMessage: vi.fn(),
    isDirty: false,
    setIsDirty: vi.fn(),
    setLastAutoSavedAt: vi.fn(),
  }),
  AppShell: ({ children }: { children: React.ReactNode }) => React.createElement("div", null, children),
}));
vi.mock("@/components/ballistics/AiAnalysisPanel", () => ({
  AiAnalysisPanel: () => null,
}));
vi.mock("@/components/ballistics/ProductTable", () => ({
  ProductTable: () => null,
}));
vi.mock("@/components/ui/theme-toggle", () => ({
  ThemeToggle: () => null,
}));
vi.mock("@/components/ui/chem-sym", () => ({
  ISp: () => React.createElement("span", null, "Isp"),
  CStar: () => React.createElement("span", null, "C*"),
  BurnRate: () => React.createElement("span", null, "r"),
  Tf: () => React.createElement("span", null, "Tf"),
  Density: () => React.createElement("span", null, "ρ"),
  Pc: () => React.createElement("span", null, "Pc"),
  Eps: () => React.createElement("span", null, "ε"),
}));
vi.mock("@/components/ui/tooltip", () => ({
  Tooltip: ({ children }: { children: React.ReactNode }) => React.createElement("div", null, children),
  TooltipTrigger: ({ children }: { children: React.ReactNode }) => React.createElement("div", null, children),
  TooltipContent: ({ children }: { children: React.ReactNode }) => React.createElement("div", null, children),
  TooltipProvider: ({ children }: { children: React.ReactNode }) => React.createElement("div", null, children),
}));

import { ShelfLifePanel } from "../pages/BallisticsPage";

function makeBlendAgeing(overrides?: Partial<AgeingResult>): AgeingResult {
  return {
    stabiliser_detected: true,
    stabiliser_name: "Blend: DPA + NDPA",
    mode: "stabiliser_arrhenius_blend",
    service_life_years: 15.2,
    curves: [],
    stabiliser_components: [
      { name: "DPA", mass_fraction: 0.6 },
      { name: "NDPA", mass_fraction: 0.4 },
    ],
    ...overrides,
  };
}

function makeSingleSpeciesAgeing(stabName: string): AgeingResult {
  return {
    stabiliser_detected: true,
    stabiliser_name: stabName,
    mode: "stabiliser_arrhenius",
    service_life_years: 12,
    curves: [],
  };
}

beforeEach(() => {
  Object.defineProperty(window, "localStorage", {
    value: (() => {
      const store: Record<string, string> = {};
      return {
        getItem: (k: string) => store[k] ?? null,
        setItem: (k: string, v: string) => { store[k] = v; },
        removeItem: (k: string) => { delete store[k]; },
        clear: () => Object.keys(store).forEach(k => delete store[k]),
      };
    })(),
    writable: true,
  });
});

describe("ShelfLifePanel — blend mode", () => {
  it("shows 'Blend — Arrhenius lit.' badge when mode is stabiliser_arrhenius_blend", () => {
    render(React.createElement(ShelfLifePanel, { ageing: makeBlendAgeing() }));
    expect(screen.getByText(/Blend — Arrhenius lit\./i)).toBeInTheDocument();
  });

  it("does NOT show a confidence badge (High/Medium/Low) when mode is blend", () => {
    render(React.createElement(ShelfLifePanel, { ageing: makeBlendAgeing() }));
    expect(screen.queryByText(/High confidence|Medium confidence|Low confidence/i)).not.toBeInTheDocument();
  });

  it("renders each component name and wt% for stabiliser_components", () => {
    render(React.createElement(ShelfLifePanel, { ageing: makeBlendAgeing() }));
    // Each component's wt% is rendered in its own <span class="font-mono">.
    // Check the parent span's full text to confirm the name+wt% are co-located.
    const dpaWt = screen.getByText("60.0 wt%");
    expect(dpaWt).toBeInTheDocument();
    expect(dpaWt.parentElement?.textContent).toContain("DPA");

    const ndpaWt = screen.getByText("40.0 wt%");
    expect(ndpaWt).toBeInTheDocument();
    expect(ndpaWt.parentElement?.textContent).toContain("NDPA");
  });

  it("does not render the component list when stabiliser_components is empty", () => {
    render(React.createElement(ShelfLifePanel, { ageing: makeBlendAgeing({ stabiliser_components: [] }) }));
    expect(screen.queryByText(/60\.0 wt%/i)).not.toBeInTheDocument();
  });
});

describe("ShelfLifePanel — single-species mode", () => {
  it("shows High confidence badge for a high-confidence stabiliser (DPA)", () => {
    // "dpa" maps to confidence "high" in CLIENT_STAB_KINETICS
    render(React.createElement(ShelfLifePanel, { ageing: makeSingleSpeciesAgeing("DPA") }));
    expect(screen.getByText(/High confidence/i)).toBeInTheDocument();
  });

  it("shows Medium confidence badge for a medium-confidence stabiliser (resorcinol)", () => {
    // "resorcinol" maps unambiguously to confidence "medium" — it does not contain
    // any higher-priority key as a substring (unlike "ndpa" which contains "dpa").
    render(React.createElement(ShelfLifePanel, { ageing: makeSingleSpeciesAgeing("resorcinol") }));
    expect(screen.getByText(/Medium confidence/i)).toBeInTheDocument();
  });

  it("does NOT show 'Blend — Arrhenius lit.' badge for single-species", () => {
    render(React.createElement(ShelfLifePanel, { ageing: makeSingleSpeciesAgeing("DPA") }));
    expect(screen.queryByText(/Blend — Arrhenius lit\./i)).not.toBeInTheDocument();
  });
});
