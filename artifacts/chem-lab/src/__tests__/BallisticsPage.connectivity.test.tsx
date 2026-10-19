import { vi, describe, it, expect, beforeEach, afterEach } from "vitest";
import React from "react";
import { render, screen, act, cleanup, waitFor, fireEvent, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { normaliseEvaluateResponse } from "../../../api-server/src/lib/normalise";



vi.mock("jszip", () => ({ default: class JSZip {} }));
const pdf = vi.hoisted(() => ({ capture: vi.fn(), save: vi.fn(), direct: vi.fn() }));
vi.mock("html2canvas", () => ({ default: vi.fn(async (el: HTMLElement) => {
  pdf.capture(el.textContent);
  return { width: 1, height: 1, toDataURL: () => "" };
}) }));
vi.mock("jspdf", () => ({ default: class {
  internal = { pageSize: { getWidth: () => 1, getHeight: () => 1 } };
  addPage() {} addImage() {} save = pdf.save;
} }));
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
  downloadFormulationPDF: pdf.direct,
  downloadTestMatrixPDF: vi.fn(),
  buildFormulationReportFilename: vi.fn().mockReturnValue("report.pdf"),
}));
const shell = vi.hoisted(() => ({
  topOffset: 0, bottomOffset: 0, isDirty: false,
  setTitle: vi.fn(), registerRun: vi.fn(), registerExportPdf: vi.fn(), registerSave: vi.fn(),
  registerLoad: vi.fn(), registerPrint: vi.fn(), registerUndo: vi.fn(), registerRedo: vi.fn(),
  setCanUndo: vi.fn(), setCanRedo: vi.fn(), setUndoLabel: vi.fn(), setRedoLabel: vi.fn(),
  setCurrentFormulationName: vi.fn(), setStatusMessage: vi.fn(), setIsDirty: vi.fn(),
  setLastAutoSavedAt: vi.fn(), addToRecent: vi.fn(),
}));
vi.mock("@/components/shell/AppShell", () => ({ useShell: () => shell }));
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

import BallisticsPage, { RunStatus, SolverProvenanceBanner, FormulationReportPreviewModal } from "../pages/BallisticsPage";

const event = (value: unknown) => `data: ${JSON.stringify(value)}\n\n`;
const fixtureComposition = [{ component: "Synthetic component", role: "fixture", mass_fraction: 1 }];
const resultEvent = (name: string) => ({ type: "result", result: { platform: "fixture", objective: name, design_summary: name, formulations: [{ label: `Candidate ${name}`, composition: fixtureComposition }] }, physics: null, physics_per_formulation: [null] });
const success = (name: string) => new Response(event(resultEvent(name)) + "data: [DONE]\n\n");
const originalScrollTo = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "scrollTo");
const originalScrollIntoView = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "scrollIntoView");
let transport: ReturnType<typeof vi.fn>;
beforeEach(() => {
  localStorage.clear(); vi.clearAllMocks();
  Object.defineProperty(HTMLElement.prototype, "scrollTo", { configurable: true, value: vi.fn() });
  Object.defineProperty(HTMLElement.prototype, "scrollIntoView", { configurable: true, value: vi.fn() });
  vi.stubGlobal("scrollTo", vi.fn());
  transport = vi.fn();
  vi.stubGlobal("fetch", vi.fn((url: string, init?: RequestInit) => {
    if (url === "/api/reactions/ballistics/design") return transport(url, init);
    return Promise.resolve(new Response(JSON.stringify({ items: [], components: [], reactants: [], laws: [], total: 0 })));
  }));
});
afterEach(() => {
  cleanup(); vi.unstubAllGlobals();
  if (originalScrollTo) Object.defineProperty(HTMLElement.prototype, "scrollTo", originalScrollTo);
  else delete (HTMLElement.prototype as any).scrollTo;
  if (originalScrollIntoView) Object.defineProperty(HTMLElement.prototype, "scrollIntoView", originalScrollIntoView);
  else delete (HTMLElement.prototype as any).scrollIntoView;
});
async function mountPage(overrides: Record<string, unknown> = {}) {
  render(<BallisticsPage />);
  await act(async () => {
    const load = shell.registerLoad.mock.calls.at(-1)![0];
    load({ version: 1, id: "fixture", name: "fixture", savedAt: "fixture", platform: "fixture", objective: "fixture", compositionRows: [], ...overrides });
  });
}
function run() { shell.registerRun.mock.calls.at(-1)![0](); }

describe("main Run connectivity with synthetic responses", () => {
  it("shows pending then completed without introducing output values", async () => {
    let finish!: (r: Response) => void;
    transport.mockImplementation(() => new Promise<Response>(resolve => { finish = resolve; }));
    await mountPage();
    act(run);
    expect(screen.getByText("Request pending")).toBeVisible();
    await act(async () => { finish(success("synthetic")); });
    expect(screen.getAllByText(/Request completed;/).length).toBeGreaterThan(0);
    expect(transport).toHaveBeenCalledOnce();
    expect(JSON.parse(transport.mock.calls[0][1].body)).toEqual({ platform: "fixture", objective: "fixture", chamber_pressure_mpa: 7, nozzle_expansion_ratio: 10, altitude_km: 0, storage_temp_c: 25, initial_temp_c: 25 });
    expect(transport.mock.calls[0][1].signal).toBeInstanceOf(AbortSignal);
    expect(screen.queryByText(/240 s|1650 m\/s|2800 K/)).toBeNull();
  });
  it.each([
    [401, /Session expired/], [403, /Access denied/], [422, /HTTP 422/], [500, /HTTP 500/], [502, /HTTP 502/],
  ])("surfaces HTTP %s without creating results", async (status, message) => {
    transport.mockResolvedValue(new Response(JSON.stringify({ message: "synthetic error" }), { status }));
    await mountPage(); act(run);
    expect(await screen.findByRole("alert")).toHaveTextContent(message);
    expect(screen.getByText("Request failed; no new results")).toBeVisible();
    expect(screen.queryByText("Ballistics Design Results")).toBeNull();
  });
  it.each([
    ["data: invalid\n\n", /Malformed SSE/],
    [event(resultEvent("truncated")), /completion marker missing/],
    ["data: [DONE]\n\n", /No result/],
    [event({ type: "error", message: "synthetic SSE error" }), /synthetic SSE error/],
  ])("fails safely for unsuccessful streams", async (body, message) => {
    transport.mockResolvedValue(new Response(body));
    await mountPage(); act(run);
    expect(await screen.findByRole("alert")).toHaveTextContent(message);
    expect(screen.queryByText("Ballistics Design Results")).toBeNull();
  });
  it("surfaces network rejection", async () => {
    transport.mockRejectedValue(new TypeError("synthetic disconnect"));
    await mountPage(); act(run);
    expect(await screen.findByRole("alert")).toHaveTextContent(/Network request failed.*synthetic disconnect/);
  });
  it("ignores an old HTTP failure after the newer request completes", async () => {
    let finishOld!: (r: Response) => void;
    transport.mockImplementationOnce(() => new Promise<Response>(resolve => { finishOld = resolve; })).mockResolvedValueOnce(success("newer"));
    await mountPage(); act(run);
    await act(async () => { run(); });
    await act(async () => { finishOld(new Response("old failure", { status: 500 })); });
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getAllByText(/Request completed;/).length).toBeGreaterThan(0);
    expect(transport).toHaveBeenCalledTimes(2);
  });
  it("cancels a superseded SSE reader and keeps only the newer final result", async () => {
    const cancel = vi.fn();
    transport.mockResolvedValueOnce(new Response(new ReadableStream({
      start(controller) { controller.enqueue(new TextEncoder().encode(event(resultEvent("old synthetic summary")))); }, cancel,
    }))).mockResolvedValueOnce(success("new synthetic summary"));
    await mountPage(); await act(async () => { run(); });
    expect(screen.getByText("Request pending")).toBeVisible();
    await act(async () => { run(); });
    expect(screen.getByText("new synthetic summary")).toBeVisible();
    expect(screen.queryByText("old synthetic summary")).toBeNull();
    expect(cancel).toHaveBeenCalledOnce();
    expect(screen.queryByRole("alert")).toBeNull();
  });
  it("discards a response received after unmount", async () => {
    let finish!: (r: Response) => void;
    transport.mockImplementation(() => new Promise<Response>(resolve => { finish = resolve; }));
    await mountPage(); act(run); cleanup();
    const cancel = vi.fn();
    await act(async () => { finish(new Response(new ReadableStream({ cancel }))); });
    expect(cancel).toHaveBeenCalledOnce();
    expect(screen.queryByText("Ballistics Design Results")).toBeNull();
  });
  it("marks retained results previous for an input other than composition or temperature", async () => {
    transport.mockResolvedValue(success("fixture"));
    await mountPage(); await act(async () => { run(); });
    // The modal can stay open while the underlying editable request state changes.
    const notes = screen.getByLabelText("Additional Notes");
    expect(notes).not.toBeNull();
    const { fireEvent } = await import("@testing-library/react");
    fireEvent.change(notes!, { target: { value: "edited synthetic note" } });
    await waitFor(() => expect(screen.getAllByText(/Previous result:/).length).toBeGreaterThan(0));
    expect(transport).toHaveBeenCalledOnce();
  });
});

describe("truthful section labels", () => {
  it.each(["idle", "pending", "completed", "no_results", "failed", "previous_result"] as const)("renders %s explicitly", phase => {
    render(<RunStatus phase={phase} />);
    expect(screen.getByRole("status")).toHaveAttribute("data-run-state", phase);
  });
  it.each([undefined, "heuristic", "unsupported", "unavailable", "not_run"])("preserves provenance %s without a CEA fallback", provenance => {
    render(<SolverProvenanceBanner block={provenance ? { provenance } : undefined} />);
    expect(screen.queryByText(/CEA-based|validated|Physics/)).toBeNull();
    expect(screen.getByText(provenance ? `Reported provenance: ${provenance}` : "Source not established")).toBeVisible();
  });
});

// All numbers below are synthetic UI sentinels; no ingredients or scientific requests.
function populated() {
  const value = { type: "result", result: { platform: "fixture", objective: "response echo", design_summary: "Populated fixture",
    formulations: [{ label: "Synthetic candidate", composition: fixtureComposition, predicted_performance: {
      specific_impulse_s: 0, c_star_m_s: 0, flame_temperature_k: 0, density_g_cm3: 0, confidence: "physics_computed",
    }, literature_basis: { key_references: [{ citation: "Fixture citation", relevance: "Display only" }] } }],
  }, physics: { top_metrics: { isp_delivered_s: 0 }, details: {}, provenance_tags: [],
    solverBlocks: { rocketPerformance: { available: true, provenance: "physics", metrics: {} } },
  }, physics_per_formulation: [] as any[] };
  value.physics_per_formulation = [value.physics];
  return value;
}
const populatedResponse = (v: unknown = populated()) => new Response(event(v) + "data: [DONE]\n\n");
// Complete normalized response with backend-shaped nullable coverage metadata.
// All numbers are synthetic UI sentinels; no scientific computation is invoked.
function coverageResponse(user_jwl: unknown, db_jwl: unknown) {
  const physics = normaliseEvaluateResponse({
    name: "Synthetic coverage", platform: "fixture", objective: "fixture", propellant_class: "fixture",
    physics_confidence: 0, top_metrics: {}, sensitivity: {}, provenance_tags: [], details: {}, solver_blocks: null,
    detonation: {
      D_m_per_s: 0, P_GPa: 0, rho_charge_g_cm3: 0, tnt_equiv_pct: 0, explosive_mass_frac: 0,
      phi: null, N_blend: null, M_blend: null, Q_blend_cal_g: null, n_det_components: 0,
      notes: "Synthetic display only", provenance: "fixture", references: [],
      bkw_d_correction: null, bkw_p_correction: null, gurney_velocity_km_s: null,
      gurney_velocity_formula_km_s: null, gurney_energy_kJ_g: null, u_p_m_per_s: null, c_J_m_per_s: null,
      rho_products_g_cm3: null, V_products_cm3_g: null, gamma_CJ: null, gas_volume_STP_dm3_kg: null,
      oxygen_balance_pct: null, compression_energy_kJ_kg: null, heat_of_detonation_kJ_kg: null,
      q_det_calorimetric_kJ_kg: null, internal_energy_kJ_kg: null, moles_gas_mol_mol_em: null,
      moles_condensed_mol_mol_em: null, mean_mw_gas_g_mol: null, mean_mw_condensed_g_mol: null,
      mean_mw_all_g_mol: null, entropy_kJ_kg_K: null, brutto_formula: null, molar_mass_g_mol: null,
      ef_kJ_kg: null, hf_kJ_kg: null, detonation_products: null, excluded_products: null, t_cj_k: null,
      hugoniot_table: null, isentrope_table: null, detonation_warnings: null, detonation_notes: null,
      gibbs_solver_converged: null, eos_notes: null, initial_temp_c: null,
      jwl: { A: 0, B: 0, R1: 0, R2: 0, omega: 0, E0: 0, rho0: 0, jwl_coverage_frac: 0, source: "database",
        ingredient_coverage: [{ name: "Synthetic component", mass_fraction: 1, has_jwl: true, source: "database", user_jwl, db_jwl }] },
    },
  });
  return { type: "result", result: { platform: "fixture", objective: "fixture", design_summary: "Synthetic coverage",
    formulations: populated().result.formulations, next_steps: [], safety_warnings: [], recommended_characterisation: [] },
    physics, physics_per_formulation: [physics] };
}

describe("backend JWL coverage page regressions", () => {
  const numericRecord = { A: 0, B: 0, R1: 0, R2: 0, omega: 0, E0: 0, rho0: 0 };
  it.each([
    ["both null", null, null], ["user only", numericRecord, null],
    ["database only", null, numericRecord], ["both populated", numericRecord, numericRecord],
  ])("retains results with %s coverage records", async (_name, user, database) => {
    transport.mockResolvedValue(populatedResponse(coverageResponse(user, database)));
    await mountPage(); await act(async () => { run(); });
    expect(screen.getByText("Synthetic candidate")).toBeVisible();
    expect(screen.getByText("Synthetic coverage")).toBeVisible();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getAllByText(/Request completed;/).length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole("button", { name: "Preview report" }));
    expect(document.getElementById("vcl-formulation-preview")).toHaveTextContent("Synthetic candidate");
  });
  it.each(["user_jwl", "db_jwl"] as const)("rejects malformed %s without displaying results", async field => {
    for (const invalid of [[], "bad", 1, true, { A: "bad" }, { A: null }, { A: {} }, { A: [] }]) {
      transport.mockResolvedValue(populatedResponse(coverageResponse(field === "user_jwl" ? invalid : null, field === "db_jwl" ? invalid : null)));
      await mountPage(); await act(async () => { run(); });
      expect(screen.getByRole("alert")).toHaveTextContent("Malformed design response: invalid display data");
      expect(screen.getByText("Request failed; no new results")).toBeVisible();
      expect(screen.queryByText("Synthetic candidate")).toBeNull();
      expect(screen.queryByText(/Request completed;/)).toBeNull();
      cleanup();
    }
  });
});

function objectiveEdit() {
  const select = screen.getByText("Custom objective (describe below)").closest("select")!;
  fireEvent.change(select, { target: { value: "custom" } });
  fireEvent.change(screen.getByPlaceholderText(/Describe your custom objective/), { target: { value: "Edited fixture objective" } });
}
function platformEdit() { fireEvent.click(screen.getByRole("button", { name: /Gas Generator Airbags/ })); }
function exportReport() { shell.registerExportPdf.mock.calls.at(-1)![0](); }

describe("populated result provenance and defensive rendering", () => {
  it.each(["unknown", "section physics", "conflicting tag"])("keeps %s metric labels neutral in cards, tabs and preview", async mode => {
    const value: any = populated();
    if (mode === "unknown") delete value.physics.solverBlocks;
    if (mode === "conflicting tag") {
      value.physics.physics_confidence = 0;
      value.physics.provenance_tags = [{ metric: "Isp", label: "Heuristic estimate", source: "heuristic", color: "amber" }];
    }
    transport.mockResolvedValue(populatedResponse(value));
    await mountPage(); await act(async () => { run(); });
    expect(screen.getByText("Synthetic candidate")).toBeVisible();
    expect(screen.queryByText("physics computed")).toBeNull();
    const density = screen.getByText("0.000 g/cm\u00b3").parentElement!.parentElement!;
    expect(density).toHaveTextContent("Source not established");
    expect(density).not.toHaveTextContent("Heuristic estimate");
    if (mode === "conflicting tag") expect(screen.getByText("Reported Isp: Heuristic estimate")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Rocket Performance" }));
    expect(screen.getByText("0.000 g/cm\u00b3").parentElement!.parentElement).toHaveTextContent("Source not established");
    expect(screen.queryByText(/corrections applied|after non-equilibrium corrections|after applying non-equilibrium/)).toBeNull();
    act(exportReport);
    const preview = document.getElementById("vcl-formulation-preview")!;
    expect(preview).toHaveTextContent("Source not established");
    expect(preview).not.toHaveTextContent(/Sutton corrections applied|Physics \(upstream provenance\)|physics computed|Simulation Report/);
    const row = within(preview).getByText("Density").closest("tr")!;
    expect(row).toHaveTextContent("Source not established");
    await waitFor(() => expect(pdf.capture).toHaveBeenCalledOnce());
  });
  it.each(["references", "warnings"])("rejects malformed %s as failed, clearing previous output", async field => {
    const invalid: any = populated();
    if (field === "references") invalid.result.formulations[0].literature_basis.key_references = "malformed";
    else invalid.physics.details.thermochem_validation_warnings = "malformed";
    transport.mockResolvedValueOnce(populatedResponse()).mockResolvedValueOnce(populatedResponse(invalid));
    await mountPage(); await act(async () => { run(); });
    expect(screen.getByText("Synthetic candidate")).toBeVisible();
    await act(async () => { run(); });
    expect(screen.getByRole("alert")).toHaveTextContent("Malformed design response: invalid display data");
    expect(screen.getByText("Request failed; no new results")).toBeVisible();
    expect(screen.queryByText("Synthetic candidate")).toBeNull();
    expect(screen.queryByText(/Request completed;/)).toBeNull();
  });
  it("accepts absent optional nested fields and renders a populated preview", () => {
    render(<FormulationReportPreviewModal formulation={{ label: "Minimal fixture", predicted_performance: { density_g_cm3: 0 } }} idx={0} onClose={() => {}} />);
    expect(screen.getByText("Minimal fixture")).toBeVisible();
    expect(screen.getByText(/Original submission metadata unavailable/)).toBeVisible();
  });
});

describe("accepted submission identity in preview and export", () => {
  it.each(["platform", "objective"])("preserves original identity and previous-result warning after %s edit and modal close", async edit => {
    transport.mockImplementation(() => Promise.resolve(populatedResponse()));
    await mountPage(); await act(async () => { run(); });
    if (edit === "platform") platformEdit(); else objectiveEdit();
    fireEvent.click(screen.getByRole("button", { name: "Close results" }));
    act(exportReport);
    const preview = document.getElementById("vcl-formulation-preview")!;
    expect(preview).toHaveTextContent("Previous result:");
    expect(preview).toHaveTextContent("Platform: fixture");
    expect(preview).toHaveTextContent("Objective: fixture");
    expect(preview).not.toHaveTextContent(/Platform: gas_generator|Objective: Edited fixture objective|Objective: response echo/);
    await waitFor(() => expect(pdf.capture).toHaveBeenCalledOnce());
    expect(pdf.capture.mock.calls[0][0]).toContain("Previous result:");
    expect(pdf.capture.mock.calls[0][0]).toContain("Platform: fixture");
    expect(pdf.capture.mock.calls[0][0]).toContain("Objective: fixture");
    expect(transport).toHaveBeenCalledOnce();
  });
  it("replaces the submission snapshot only when the new run succeeds", async () => {
    transport.mockImplementation(() => Promise.resolve(populatedResponse()));
    await mountPage(); await act(async () => { run(); });
    platformEdit(); objectiveEdit();
    await act(async () => { run(); });
    act(exportReport);
    const preview = document.getElementById("vcl-formulation-preview")!;
    expect(preview).toHaveTextContent("Platform: gas_generator");
    expect(preview).toHaveTextContent("Objective: Edited fixture objective");
    expect(preview).not.toHaveTextContent("Previous result:");
    expect(transport).toHaveBeenCalledTimes(2);
    await waitFor(() => expect(pdf.capture).toHaveBeenCalledOnce());
  });
});


describe("candidate report and shared identity", () => {
  it("keeps the candidate preview warning and metadata when the form changes underneath it", async () => {
    transport.mockImplementation(() => Promise.resolve(populatedResponse()));
    await mountPage(); await act(async () => { run(); });
    fireEvent.click(screen.getByRole("button", { name: "Preview report" }));
    objectiveEdit();
    const preview = document.getElementById("vcl-formulation-preview")!;
    expect(preview).toHaveTextContent("Previous result:");
    expect(preview).toHaveTextContent("Platform: fixture");
    expect(preview).toHaveTextContent("Objective: fixture");
    expect(preview).not.toHaveTextContent("Edited fixture objective");
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
    fireEvent.click(within(preview).getByRole("button", { name: "Copy link" }));
    const encoded = new URL(writeText.mock.calls[0][0]).searchParams.get("report")!;
    const shared = JSON.parse(decodeURIComponent(escape(atob(encoded))));
    expect(shared.resultsStale).toBe(true);
    expect(shared.submission.platform).toBe("fixture");
    expect(shared.submission.objective).toBe("fixture");
    expect(transport).toHaveBeenCalledOnce();
  });
  it("retains the baseline direct candidate download and report arguments", async () => {
    transport.mockImplementation(() => Promise.resolve(populatedResponse()));
    await mountPage(); await act(async () => { run(); });
    objectiveEdit();
    fireEvent.click(screen.getByRole("button", { name: "Download report" }));
    expect(pdf.direct).toHaveBeenCalledOnce();
    expect(pdf.direct.mock.calls[0][0]).toEqual({
      formulation: populated().result.formulations[0], idx: 0, platform: "fixture",
      physics: populated().physics, docReference: undefined, gurneyGeometryResult: null,
    });
    expect(pdf.capture).not.toHaveBeenCalled();
  });
  it("does not accept a populated result after snapshot invalidation", async () => {
    let finish!: (response: Response) => void;
    transport.mockImplementationOnce(() => new Promise<Response>(resolve => { finish = resolve; }));
    await mountPage(); act(run);
    act(() => shell.registerLoad.mock.calls.at(-1)![0]({ platform: "fixture", objective: "loaded fixture", compositionRows: [] }));
    await act(async () => { finish(populatedResponse()); });
    expect(screen.queryByText("Synthetic candidate")).toBeNull();
    expect(document.querySelector('[data-run-state="idle"]')).not.toBeNull();
  });
});


describe("R1A response and lifecycle regressions", () => {
  it("accepts backend nullable regression metadata through the production page", async () => {
    const value: any = populated();
    value.physics.details.regression_coefficients = { a: 0.01, n: 0.2, r2: null, law_form: "Synthetic law", reference: null, provenance: "regression_fit", adjustment_notes: [] };
    transport.mockResolvedValue(populatedResponse(value));
    await mountPage(); await act(async () => { run(); });
    expect(screen.getByText("Synthetic candidate")).toBeVisible();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getAllByText(/Request completed;/).length).toBeGreaterThan(0);
  });
  it.each(["Ab_initial_cm2", "Ab_final_cm2", "web_thickness_mm"])("rejects missing and null grain summary %s before rendering", async key => {
    for (const nullValue of [false, true]) {
      const value: any = populated();
      value.physics.grain_profile = { points: [{ web_fraction: 0, Ab_cm2: 17, Kn: null }], burn_classification: "neutral", geometry_type: "bates", web_thickness_mm: 1, Ab_initial_cm2: 17, Ab_final_cm2: 19 };
      if (nullValue) value.physics.grain_profile[key] = null; else delete value.physics.grain_profile[key];
      transport.mockResolvedValue(populatedResponse(value));
      await mountPage(); await act(async () => { run(); });
      expect(screen.getByRole("alert")).toHaveTextContent("Malformed design response: invalid display data");
      expect(screen.queryByText("Synthetic candidate")).toBeNull();
      cleanup();
    }
  });
  it("renders a valid grain profile through the retained chart component", async () => {
    const value: any = populated();
    value.physics.solverBlocks.interiorBallistics = { available: true, provenance: "heuristic" };
    value.physics.grain_profile = { points: [{ web_fraction: 0, Ab_cm2: 17, Kn: null }, { web_fraction: 1, Ab_cm2: 19, Kn: null }], burn_classification: "neutral", geometry_type: "bates", web_thickness_mm: 1, Ab_initial_cm2: 17, Ab_final_cm2: 19 };
    transport.mockResolvedValue(populatedResponse(value));
    await mountPage(); await act(async () => { run(); });
    fireEvent.click(screen.getByRole("button", { name: "Interior Ballistics" }));
    expect(screen.getByText(/Ab\u2080 = 17.0/)).toBeVisible();
    expect(screen.getByText(/Ab_f = 19.0/)).toBeVisible();
  });
  it("shows an explicit no-results state without opening a usable-results modal", async () => {
    transport.mockResolvedValue(populatedResponse({ type: "result", result: { formulations: [] }, physics: null, physics_per_formulation: [] }));
    await mountPage(); await act(async () => { run(); });
    expect(screen.getByText("No results: the server returned no candidates")).toBeVisible();
    expect(screen.queryByText("Ballistics Design Results")).toBeNull();
    expect(screen.queryByText(/Request completed;/)).toBeNull();
  });
  it.each([
    { type: "result", result: { formulations: [{}] } },
    { ...resultEvent("bad alignment"), physics_per_formulation: [] },
    { type: "error", error: "CustomJwlValidationError", detail: [null] },
  ])("rejects unusable response data with explicit errors", async value => {
    transport.mockResolvedValue(populatedResponse(value));
    await mountPage(); await act(async () => { run(); });
    expect(screen.getByRole("alert")).toHaveTextContent(/Malformed/);
    expect(screen.getByText("Request failed; no new results")).toBeVisible();
  });
  it.each(["supersede", "reset", "unmount"])("aborts initial fetch awaiting headers on %s", async action => {
    const aborted = vi.fn();
    let signal!: AbortSignal;
    transport.mockImplementationOnce((_url: string, init: RequestInit) => new Promise<Response>((_resolve, reject) => {
      signal = init.signal!;
      signal.addEventListener("abort", () => { aborted(); reject(new DOMException("Cancelled", "AbortError")); }, { once: true });
    })).mockResolvedValueOnce(success("newest"));
    await mountPage(); act(run);
    expect(signal.aborted).toBe(false);
    await act(async () => {
      if (action === "supersede") run();
      else if (action === "reset") shell.registerLoad.mock.calls.at(-1)![0]({ platform: "fixture", objective: "reset", compositionRows: [] });
      else cleanup();
    });
    expect(signal.aborted).toBe(true); expect(aborted).toHaveBeenCalledOnce();
    expect(screen.queryByRole("alert")).toBeNull();
    if (action === "supersede") expect(screen.getByText("Candidate newest")).toBeVisible();
    if (action === "reset") expect(document.querySelector('[data-run-state="idle"]')).not.toBeNull();
  });
  it("does not let an old SSE error replace newer output", async () => {
    let finish!: (r: Response) => void;
    transport.mockImplementationOnce(() => new Promise<Response>(resolve => { finish = resolve; })).mockResolvedValueOnce(success("newest"));
    await mountPage(); act(run); await act(async () => { run(); });
    await act(async () => { finish(new Response(event({ type: "error", message: "obsolete failure" }))); });
    expect(screen.getByText("Candidate newest")).toBeVisible();
    expect(screen.queryByRole("alert")).toBeNull();
  });
  it("uses an explicit metadata allowlist in decoded report links", async () => {
    const sentinels = ["synthetic-private-note", "synthetic-disabled-row", "synthetic-unused-custom"];
    transport.mockResolvedValue(populatedResponse());
    await mountPage({ notes: sentinels[0], useExistingComp: false,
      compositionRows: [{ component: sentinels[1], role: "fixture", mass_fraction: "100" }],
      customJwlEntries: [{ compound: "", A: sentinels[2], B: "", R1: "", R2: "", omega: "", E0: "", rho0: "" }] });
    await act(async () => { run(); });
    fireEvent.click(screen.getByRole("button", { name: "Preview report" }));
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
    fireEvent.click(within(document.getElementById("vcl-formulation-preview")!).getByRole("button", { name: "Copy link" }));
    const raw = decodeURIComponent(escape(atob(new URL(writeText.mock.calls[0][0]).searchParams.get("report")!)));
    expect(sentinels.some(sentinel => raw.includes(sentinel))).toBe(false);
    const shared = JSON.parse(raw);
    expect(shared.submission).toEqual({ platform: "fixture", objective: "fixture", reportedPlatform: "fixture", reportedObjective: "response echo" });
    expect(Object.hasOwn(shared.submission, "inputs")).toBe(false);
    expect(screen.getAllByText(/Reported metadata differs from submission/).length).toBeGreaterThan(0);
  });
  it.each(["pending", "completed"])("tracks labelled control edits and exact reversion during %s", async stage => {
    let finish!: (r: Response) => void;
    transport.mockImplementationOnce(() => new Promise<Response>(resolve => { finish = resolve; }));
    await mountPage({ showAdvanced: true, showOperatingTemp: true, ofMin: "1", ofMax: "5", useExistingComp: true,
      compositionRows: [{ component: "Synthetic component", role: "fuel", mass_fraction: "100" }] });
    act(run);
    if (stage === "completed") await act(async () => { finish(populatedResponse()); });
    const edits = [["Constraints", "constraint"], ["Additional Notes", "note"], ["Chamber pressure", "8"], ["Nozzle expansion ratio", "11"], ["Altitude", "1"], ["Initial temperature", "26"], ["Minimum O/F", "2"], ["Maximum O/F", "6"], ["JWL coverage threshold", "80"], ["Mass percentage 1", "99"], ["Composition role 1", "binder"]];
    for (const [label, value] of edits) {
      const control = screen.getByLabelText(label) as HTMLInputElement;
      const original = control.value;
      fireEvent.change(control, { target: { value } });
      if (stage === "completed") expect(document.querySelector('[data-run-state="previous_result"]')).not.toBeNull();
      else expect(screen.getByText("Request pending")).toBeVisible();
      fireEvent.change(control, { target: { value: original } });
      if (stage === "completed") expect(document.querySelector('[data-run-state="previous_result"]')).toBeNull();
    }
    // Keep one pending edit across completion, then return to the submitted state.
    if (stage === "pending") {
      fireEvent.change(screen.getByLabelText("Additional Notes"), { target: { value: "changed while pending" } });
      await act(async () => { finish(populatedResponse()); });
      expect(document.querySelector('[data-run-state="previous_result"]')).not.toBeNull();
      fireEvent.change(screen.getByLabelText("Additional Notes"), { target: { value: "" } });
      expect(document.querySelector('[data-run-state="previous_result"]')).toBeNull();
    }
    expect(transport).toHaveBeenCalledOnce();
    expect(JSON.parse(transport.mock.calls[0][1].body)).toEqual({ platform: "fixture", objective: "fixture", chamber_pressure_mpa: 7, nozzle_expansion_ratio: 10, altitude_km: 0, storage_temp_c: 25, initial_temp_c: 25, of_min: 1, of_max: 5, existingComposition: [{ component: "Synthetic component", role: "fuel", mass_fraction: 1 }] });
  });
});


describe("candidate selection and remaining request identity", () => {
  it("keeps distinct candidate evaluations and explicit null consistent across tabs and previews", async () => {
    const value: any = populated();
    value.result.formulations = ["Unavailable candidate", "Second candidate", "Third candidate"].map((label, i) => ({ label, composition: fixtureComposition, predicted_performance: { density_g_cm3: i + 1 } }));
    const evaluated = (sentinel: number) => ({ top_metrics: { isp_delivered_s: sentinel }, details: {}, solverBlocks: { rocketPerformance: { available: true, provenance: "heuristic" } } });
    value.physics = evaluated(999);
    value.physics_per_formulation = [null, evaluated(111), evaluated(222)];
    transport.mockResolvedValue(populatedResponse(value));
    await mountPage(); await act(async () => { run(); });
    expect(screen.getByText("Unavailable candidate")).toBeVisible();
    expect(screen.queryByText(/999 s/)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Detonation" }));
    fireEvent.click(screen.getByRole("button", { name: "B" }));
    fireEvent.click(screen.getByRole("button", { name: "Rocket Performance" }));
    expect(screen.getByText("111 s")).toBeVisible();
    expect(screen.getByText("2.000 g/cm\u00b3")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "C" }));
    expect(screen.getByText("222 s")).toBeVisible();
    expect(screen.queryByText("111 s")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "A" }));
    expect(screen.getByText(/Evaluation data unavailable.*No source-computed/)).toBeVisible();
    expect(screen.queryByText(/999 s|111 s|222 s/)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Overview" }));
    const secondCard = document.getElementById("formulation-card-1")!;
    fireEvent.click(within(secondCard).getByRole("button", { name: /Second candidate/ }));
    fireEvent.click(within(secondCard).getByRole("button", { name: "Preview report" }));
    const preview = document.getElementById("vcl-formulation-preview")!;
    expect(preview).toHaveTextContent("Second candidate");
    expect(preview).toHaveTextContent("111 s");
    expect(preview).not.toHaveTextContent(/999 s|222 s/);
    cleanup();
    transport.mockResolvedValue(populatedResponse(value));
    await mountPage(); await act(async () => { run(); });
    act(exportReport);
    const toolbarPreview = document.getElementById("vcl-formulation-preview")!;
    expect(toolbarPreview).toHaveTextContent("Unavailable candidate");
    expect(toolbarPreview).toHaveTextContent("Evaluation data unavailable for this candidate");
    expect(toolbarPreview).not.toHaveTextContent(/999 s|111 s|222 s/);
    await waitFor(() => expect(pdf.capture).toHaveBeenCalledOnce());
  });
  it("retains documented candidate-zero fallback only when the array is absent", async () => {
    const value: any = populated(); delete value.physics_per_formulation;
    value.physics.top_metrics.isp_delivered_s = 321;
    transport.mockResolvedValue(populatedResponse(value));
    await mountPage(); await act(async () => { run(); });
    fireEvent.click(screen.getByRole("button", { name: "Rocket Performance" }));
    expect(screen.getByText(/^321 s/)).toBeVisible();
  });
  it("tracks the composition switch and omitted propellant class without changing serialization", async () => {
    transport.mockImplementation(() => Promise.resolve(populatedResponse()));
    await mountPage({ showAdvanced: true, compositionRows: [{ component: "Synthetic component", role: "fuel", mass_fraction: "100" }] });
    await act(async () => { run(); });
    fireEvent.click(screen.getByRole("checkbox", { name: "Include entered composition in request" }));
    expect(document.querySelector('[data-run-state="previous_result"]')).not.toBeNull();
    fireEvent.click(screen.getByRole("checkbox", { name: "Include entered composition in request" }));
    expect(document.querySelector('[data-run-state="previous_result"]')).toBeNull();
    const control = screen.getByLabelText("Propellant class") as HTMLSelectElement;
    const original = control.value;
    const alternative = Array.from(control.options).find(o => o.value !== original)!.value;
    fireEvent.change(control, { target: { value: alternative } });
    expect(document.querySelector('[data-run-state="previous_result"]')).not.toBeNull();
    await act(async () => { run(); });
    expect(transport.mock.calls[1][1].body).toBe(transport.mock.calls[0][1].body);
    expect(JSON.parse(transport.mock.calls[1][1].body)).not.toHaveProperty("propellant_class");
  });
  it.each(["rocket", "small_arms"])("tracks platform-specific controls for %s without extra design requests", async platform => {
    transport.mockResolvedValue(populatedResponse());
    await mountPage({ platform, motorPropMassKg: "1" });
    await act(async () => { run(); });
    const labels = platform === "rocket" ? ["Motor propellant mass", "Outer Diameter", "Port Diameter", "Segment Length", "Segments"] : ["Bore Diameter", "Barrel Length", "Projectile Mass"];
    for (const label of labels) {
      const control = screen.getByLabelText(label) as HTMLInputElement;
      const original = control.value;
      fireEvent.change(control, { target: { value: String(Number(original) + 1) } });
      expect(document.querySelector('[data-run-state="previous_result"]')).not.toBeNull();
      fireEvent.change(control, { target: { value: original } });
      expect(document.querySelector('[data-run-state="previous_result"]')).toBeNull();
    }
    expect(transport).toHaveBeenCalledOnce();
    const body = JSON.parse(transport.mock.calls[0][1].body);
    expect(body.platform).toBe(platform);
    expect(body).toHaveProperty(platform === "rocket" ? "motor_params" : "gun_params");
  });
  it("tracks unused custom input internally without adding it to the design body", async () => {
    transport.mockResolvedValue(populatedResponse());
    await mountPage({ customJwlEntries: [{ compound: "", A: "", B: "", R1: "", R2: "", omega: "", E0: "", rho0: "" }] });
    await act(async () => { run(); });
    fireEvent.click(screen.getByRole("button", { name: /Custom JWL Parameters/ }));
    fireEvent.change(screen.getByLabelText("Custom compound 1"), { target: { value: "Unused synthetic name" } });
    expect(document.querySelector('[data-run-state="previous_result"]')).not.toBeNull();
    fireEvent.change(screen.getByLabelText("Custom compound 1"), { target: { value: "" } });
    expect(document.querySelector('[data-run-state="previous_result"]')).toBeNull();
    expect(JSON.parse(transport.mock.calls[0][1].body)).not.toHaveProperty("custom_jwl");
  });
});


it("keeps HTTP status when the error body is JSON null", async () => {
  transport.mockResolvedValue(new Response("null", { status: 502 }));
  await mountPage(); await act(async () => { run(); });
  expect(screen.getByRole("alert")).toHaveTextContent("HTTP 502");
  expect(screen.getByRole("alert")).not.toHaveTextContent("Application error");
});


it.each([false, true])("opens submission-bearing reports and strips legacy raw metadata: legacy=%s", async legacy => {
  const value = populated();
  const submission = legacy ? { platform: "fixture", objective: "fixture", inputs: "synthetic-legacy-private" } : { platform: "fixture", objective: "fixture" };
  const payload = { formulation: value.result.formulations[0], idx: 1, platform: "fixture", submission, resultsStale: true, physics: value.physics };
  const originalUrl = window.location.href;
  window.history.replaceState(null, "", `?report=${encodeURIComponent(btoa(unescape(encodeURIComponent(JSON.stringify(payload)))))}`);
  try {
    await act(async () => { render(<BallisticsPage />); });
    const preview = document.getElementById("vcl-formulation-preview")!;
    expect(preview).toHaveTextContent("Synthetic candidate");
    expect(preview).toHaveTextContent("Previous result:");
    expect(preview).toHaveTextContent("Submitted Platform: fixture");
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
    fireEvent.click(within(preview).getByRole("button", { name: "Copy link" }));
    const raw = decodeURIComponent(escape(atob(new URL(writeText.mock.calls[0][0]).searchParams.get("report")!)));
    expect(raw.includes("synthetic-legacy-private")).toBe(false);
    expect(JSON.parse(raw).submission).toEqual({ platform: "fixture", objective: "fixture" });
    expect(transport).not.toHaveBeenCalled();
  } finally { window.history.replaceState(null, "", originalUrl); }
});

it("retains reported platform when a baseline-format report is copied and reopened", async () => {
  const value = populated();
  const payload = { formulation: value.result.formulations[0], idx: 1, platform: "legacy-reported-platform", physics: value.physics, docReference: "Synthetic reference" };
  const originalUrl = window.location.href;
  window.history.replaceState(null, "", `?report=${encodeURIComponent(btoa(unescape(encodeURIComponent(JSON.stringify(payload)))))}`);
  try {
    await act(async () => { render(<BallisticsPage />); });
    const preview = document.getElementById("vcl-formulation-preview")!;
    expect(preview).toHaveTextContent("Reported platform: legacy-reported-platform");
    expect(preview).toHaveTextContent("Original submission metadata unavailable");
    expect(preview).not.toHaveTextContent("Submitted Platform:");
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
    fireEvent.click(within(preview).getByRole("button", { name: "Copy link" }));
    expect(writeText).toHaveBeenCalledOnce();
    const copiedUrl = writeText.mock.calls[0][0];
    const shared = JSON.parse(decodeURIComponent(escape(atob(new URL(copiedUrl).searchParams.get("report")!))));
    expect(shared.platform).toBe(payload.platform);
    expect(shared.idx).toBe(payload.idx);
    expect(shared.docReference).toBe(payload.docReference);
    expect(shared).not.toHaveProperty("submission");
    expect(shared).not.toHaveProperty("inputs");
    cleanup();
    window.history.replaceState(null, "", copiedUrl);
    await act(async () => { render(<BallisticsPage />); });
    const reopened = document.getElementById("vcl-formulation-preview")!;
    expect(reopened).toHaveTextContent("Synthetic candidate");
    expect(reopened).toHaveTextContent("Reported platform: legacy-reported-platform");
    expect(reopened).toHaveTextContent("Original submission metadata unavailable");
    expect(reopened).not.toHaveTextContent("Submitted Platform:");
    expect(transport).not.toHaveBeenCalled();
  } finally { window.history.replaceState(null, "", originalUrl); }
});

it("keeps submitted and contradictory reported platforms distinct in reshared newer links", async () => {
  const value = populated();
  const submission = { platform: "submitted-platform", objective: "fixture", reportedPlatform: "different-reported-platform", reportedObjective: "fixture" };
  const payload = { formulation: value.result.formulations[0], idx: 0, platform: submission.platform, submission, physics: value.physics };
  const originalUrl = window.location.href;
  window.history.replaceState(null, "", `?report=${encodeURIComponent(btoa(unescape(encodeURIComponent(JSON.stringify(payload)))))}`);
  try {
    await act(async () => { render(<BallisticsPage />); });
    const preview = document.getElementById("vcl-formulation-preview")!;
    expect(preview).toHaveTextContent("Submitted Platform: submitted-platform");
    expect(preview).toHaveTextContent("Reported metadata differs from submission: platform different-reported-platform");
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
    fireEvent.click(within(preview).getByRole("button", { name: "Copy link" }));
    const shared = JSON.parse(decodeURIComponent(escape(atob(new URL(writeText.mock.calls[0][0]).searchParams.get("report")!))));
    expect(shared.platform).toBe(submission.platform);
    expect(shared.submission).toEqual(submission);
    expect(shared.submission).not.toHaveProperty("inputs");
    expect(transport).not.toHaveBeenCalled();
  } finally { window.history.replaceState(null, "", originalUrl); }
});

it("submits edited controls with the existing normalization and omission rules", async () => {
  transport.mockResolvedValue(populatedResponse());
  await mountPage({ showAdvanced: true, showOperatingTemp: true, useExistingComp: true,
    compositionRows: [{ component: " Synthetic component ", role: "fuel", mass_fraction: "60" }, { component: "", role: "binder", mass_fraction: "40" }] });
  for (const [label, value] of [["Constraints", "  Synthetic constraint  "], ["Additional Notes", "  Synthetic note  "], ["Chamber pressure", "9"], ["Nozzle expansion ratio", "12"], ["Altitude", "200"], ["Initial temperature", "110"], ["Minimum O/F", "2"], ["Maximum O/F", "6"]]) {
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
  }
  objectiveEdit();
  await act(async () => { run(); });
  expect(JSON.parse(transport.mock.calls[0][1].body)).toEqual({ platform: "fixture", objective: "Edited fixture objective", constraints: "Synthetic constraint", notes: "Synthetic note", chamber_pressure_mpa: 9, nozzle_expansion_ratio: 12, altitude_km: 80, storage_temp_c: 25, initial_temp_c: 100, of_min: 2, of_max: 6, existingComposition: [{ component: "Synthetic component", role: "fuel", mass_fraction: 0.6 }] });
});

describe("R1B composition visibility and inclusion", () => {
  const rows = [
    { component: "Synthetic first", role: "oxidiser", mass_fraction: "60" },
    { component: "Synthetic second", role: "fuel", mass_fraction: "40" },
  ];
  const serializedRows = [
    { component: "Synthetic first", role: "oxidiser", mass_fraction: 0.6 },
    { component: "Synthetic second", role: "fuel", mass_fraction: 0.4 },
  ];
  const baseBody = { platform: "fixture", objective: "fixture", chamber_pressure_mpa: 7, nozzle_expansion_ratio: 10, altitude_km: 0, storage_temp_c: 25, initial_temp_c: 25 };
  const expansion = () => screen.getByRole("button", { name: "Existing Composition" });
  const inclusion = () => screen.getByRole("checkbox", { name: "Include entered composition in request" });
  const editor = () => document.getElementById(expansion().getAttribute("aria-controls")!)!;
  const body = (index: number) => JSON.parse(transport.mock.calls[index][1].body);
  const expectRows = () => {
    expect(within(editor()).getByDisplayValue("Synthetic first")).toBeVisible();
    expect(within(editor()).getByDisplayValue("Synthetic second")).toBeVisible();
    expect(screen.getByLabelText("Mass percentage 1")).toHaveValue(60);
    expect(screen.getByLabelText("Mass percentage 2")).toHaveValue(40);
  };

  it("keeps included rows, exact request bodies and current results through collapse and reopen", async () => {
    transport.mockImplementation(() => Promise.resolve(populatedResponse()));
    await mountPage({ useExistingComp: true, compositionRows: rows });
    expect(expansion()).toHaveAttribute("aria-expanded", "true");
    expect(inclusion()).toBeChecked();
    expect(expansion()).not.toContainElement(inclusion());
    expect(screen.getByText("Optional input; evaluation availability is shown in results.")).toBeVisible();
    expectRows();
    await act(async () => { run(); });
    fireEvent.click(screen.getByRole("button", { name: "Close results" }));
    const fetchCount = vi.mocked(fetch).mock.calls.length;
    fireEvent.click(expansion());
    expect(expansion()).toHaveAttribute("aria-expanded", "false");
    expect(editor()).not.toBeVisible();
    expect(inclusion()).toBeVisible();
    expect(inclusion()).toBeChecked();
    expect(screen.getByText("Entered composition will be included.")).toBeVisible();
    expect(document.querySelector('[data-run-state="previous_result"]')).toBeNull();
    expect(vi.mocked(fetch).mock.calls).toHaveLength(fetchCount);
    await act(async () => { run(); });
    fireEvent.click(screen.getByRole("button", { name: "Close results" }));
    const nextFetchCount = vi.mocked(fetch).mock.calls.length;
    fireEvent.click(expansion());
    expect(expansion()).toHaveAttribute("aria-expanded", "true");
    expectRows();
    expect(document.querySelector('[data-run-state="previous_result"]')).toBeNull();
    expect(vi.mocked(fetch).mock.calls).toHaveLength(nextFetchCount);
    await act(async () => { run(); });
    expect(body(0)).toEqual({ ...baseBody, existingComposition: serializedRows });
    expect(transport.mock.calls[1][1].body).toBe(transport.mock.calls[0][1].body);
    expect(transport.mock.calls[2][1].body).toBe(transport.mock.calls[0][1].body);
    expect(transport).toHaveBeenCalledTimes(3);
  });

  it("expands excluded retained rows without enabling inclusion or issuing requests", async () => {
    transport.mockResolvedValue(populatedResponse());
    await mountPage({ useExistingComp: false, compositionRows: rows });
    expect(expansion()).toHaveAttribute("aria-expanded", "false");
    const fetchCount = vi.mocked(fetch).mock.calls.length;
    fireEvent.click(expansion());
    expect(expansion()).toHaveAttribute("aria-expanded", "true");
    expectRows();
    expect(inclusion()).not.toBeChecked();
    expect(screen.getByText("Entered composition will not be included.")).toBeVisible();
    expect(vi.mocked(fetch).mock.calls).toHaveLength(fetchCount);
    await act(async () => { run(); });
    expect(body(0)).toEqual(baseBody);
  });

  it("removes the ingredient portal on keyboard collapse while preserving submission and freshness", async () => {
    const user = userEvent.setup();
    transport.mockImplementation(() => Promise.resolve(populatedResponse()));
    await mountPage({ useExistingComp: true, compositionRows: rows });
    await act(async () => { run(); });
    await user.click(screen.getByRole("button", { name: "Close results" }));
    await user.click(expansion());
    await user.keyboard("{Enter}");
    expect(expansion()).toHaveAttribute("aria-expanded", "true");
    expectRows();

    await user.click(within(editor()).getByDisplayValue("Synthetic first"));
    const popup = screen.getByText("No matches").parentElement!;
    expect(popup.parentElement).toBe(document.body);
    expect(popup).toBeVisible();
    const fetchCount = vi.mocked(fetch).mock.calls.length;
    await user.tab({ shift: true });
    expect(inclusion()).toHaveFocus();
    await user.tab({ shift: true });
    expect(expansion()).toHaveFocus();
    expect(popup).toBeInTheDocument();
    await user.keyboard("{Enter}");

    expect(expansion()).toHaveAttribute("aria-expanded", "false");
    expect(editor()).toBeInTheDocument();
    expect(editor()).not.toBeVisible();
    expect(popup).not.toBeInTheDocument();
    expect(screen.queryByText("No matches")).toBeNull();
    expect(screen.queryByRole("button", { name: /OB%.*density/ })).toBeNull();
    expect(inclusion()).toBeVisible();
    expect(inclusion()).toBeChecked();
    expect(document.querySelector('[data-run-state="completed"]')).not.toBeNull();
    expect(document.querySelector('[data-run-state="previous_result"]')).toBeNull();
    expect(vi.mocked(fetch).mock.calls).toHaveLength(fetchCount);

    await user.keyboard("{Enter}");
    expect(expansion()).toHaveAttribute("aria-expanded", "true");
    expectRows();
    expect(inclusion()).toBeChecked();
    expect(screen.queryByText("No matches")).toBeNull();
    expect(document.querySelector('[data-run-state="completed"]')).not.toBeNull();
    expect(vi.mocked(fetch).mock.calls).toHaveLength(fetchCount);
    await act(async () => { run(); });
    expect(body(0)).toEqual({ ...baseBody, existingComposition: serializedRows });
    expect(transport.mock.calls[1][1].body).toBe(transport.mock.calls[0][1].body);
    expect(transport).toHaveBeenCalledTimes(2);
  });

  it("disables and re-enables submission without losing rows, with exact freshness reversion", async () => {
    transport.mockImplementation(() => Promise.resolve(populatedResponse()));
    await mountPage({ useExistingComp: true, compositionRows: rows });
    await act(async () => { run(); });
    fireEvent.click(screen.getByRole("button", { name: "Close results" }));
    fireEvent.click(inclusion());
    expect(inclusion()).not.toBeChecked();
    expectRows();
    expect(document.querySelector('[data-run-state="previous_result"]')).not.toBeNull();
    fireEvent.click(inclusion());
    expect(document.querySelector('[data-run-state="previous_result"]')).toBeNull();
    expect(transport).toHaveBeenCalledOnce();
    fireEvent.click(inclusion());
    await act(async () => { run(); });
    expect(body(1)).toEqual(baseBody);
    fireEvent.click(screen.getByRole("button", { name: "Close results" }));
    fireEvent.click(expansion());
    expect(editor()).not.toBeVisible();
    fireEvent.click(inclusion());
    expect(expansion()).toHaveAttribute("aria-expanded", "true");
    expectRows();
    expect(document.querySelector('[data-run-state="previous_result"]')).not.toBeNull();
    fireEvent.click(inclusion());
    expect(document.querySelector('[data-run-state="previous_result"]')).toBeNull();
    fireEvent.click(inclusion());
    await act(async () => { run(); });
    expect(body(2)).toEqual({ ...baseBody, existingComposition: serializedRows });
    expect(transport.mock.calls[2][1].body).toBe(transport.mock.calls[0][1].body);
  });

  it.each([false, true])("preserves pending request identity while toggling visibility: inclusion=%s", async included => {
    let finish!: (response: Response) => void;
    transport.mockImplementation(() => new Promise<Response>(resolve => { finish = resolve; }));
    await mountPage({ useExistingComp: included, compositionRows: rows });
    act(run);
    const signal = transport.mock.calls[0][1].signal as AbortSignal;
    const fetchCount = vi.mocked(fetch).mock.calls.length;
    for (let i = 0; i < 3; i++) fireEvent.click(expansion());
    expect(inclusion()).toHaveProperty("checked", included);
    expect(screen.getByText("Request pending")).toBeVisible();
    expect(signal.aborted).toBe(false);
    expect(vi.mocked(fetch).mock.calls).toHaveLength(fetchCount);
    await act(async () => { finish(populatedResponse()); });
    expect(screen.getByText("Synthetic candidate")).toBeVisible();
    expect(screen.getAllByText(/Request completed;/).length).toBeGreaterThan(0);
    expect(document.querySelector('[data-run-state="previous_result"]')).toBeNull();
    expect(body(0)).toEqual(included ? { ...baseBody, existingComposition: serializedRows } : baseBody);
    expect(transport).toHaveBeenCalledOnce();
  });

  it.each([true, false, undefined])("loads snapshot inclusion faithfully with retained rows: %s", async included => {
    transport.mockImplementation(() => Promise.resolve(populatedResponse()));
    await mountPage({ useExistingComp: included !== true, compositionRows: rows });
    await act(async () => {
      shell.registerLoad.mock.calls.at(-1)![0]({ version: 1, id: "fixture", name: "fixture", savedAt: "fixture", platform: "fixture", objective: "fixture", compositionRows: rows,
        ...(included === undefined ? {} : { useExistingComp: included }) });
    });
    expect(inclusion()).toHaveProperty("checked", included === true);
    expect(expansion()).toHaveAttribute("aria-expanded", String(included === true));
    expect(transport).not.toHaveBeenCalled();
    if (included !== true) fireEvent.click(expansion());
    expectRows();
    await act(async () => { run(); });
    expect(body(0)).toEqual(included === true ? { ...baseBody, existingComposition: serializedRows } : baseBody);
  });

  it.each([false, true])("reveals and includes composition adopted from the real optimiser UI: pro=%s", async pro => {
    // Only the transport is mocked: no optimizer or scientific service runs.
    const defaultFetch = vi.mocked(fetch).getMockImplementation()!;
    const adoptRows = [{ component: "Synthetic adopted", role: "fuel", mass_fraction: 1 }];
    const optimizerTransport = vi.fn(async () => new Response(event({ type: "result", candidates: [{ rank: 1, score: 0, composition: adoptRows, feasible: true }], n_evaluated: 1, n_feasible: 1, objective: "fixture", provenance: "fixture", feasible: true })));
    vi.mocked(fetch).mockImplementation((url, init) => String(url) === "/api/ballistics/optimize/stream" ? optimizerTransport() : defaultFetch(url, init));
    transport.mockResolvedValue(populatedResponse());
    await mountPage({ designerMode: "expert", useExistingComp: false, compositionRows: rows });
    fireEvent.click(screen.getByRole("button", { name: pro ? /^Composition Optimiser Pro/ : /^Composition Optimiser Bayesian/ }));
    if (pro) fireEvent.change(screen.getByPlaceholderText("Target value"), { target: { value: "1" } });
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: pro ? "Run Composition Optimiser Pro" : "Run Composition Optimiser" })); });
    expect(optimizerTransport).toHaveBeenCalledOnce();
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: /^Use \u2197$/ })); });
    expect(expansion()).toHaveAttribute("aria-expanded", "true");
    expect(inclusion()).toBeChecked();
    expect(within(editor()).getByDisplayValue("Synthetic adopted")).toBeVisible();
    expect(screen.getByLabelText("Mass percentage 1")).toHaveValue(100);
    expect(transport).not.toHaveBeenCalled();
    await act(async () => { run(); });
    expect(body(0)).toEqual({ ...baseBody, existingComposition: adoptRows });
  });

  it("reveals and includes retained rows when applying a returned O/F suggestion", async () => {
    const value: any = populated();
    value.physics.isp_of_curve = { curve: [], current_of: 1, optimal_of: 2, optimal_isp_s: 0 };
    transport.mockImplementation(() => Promise.resolve(populatedResponse(value)));
    await mountPage({ useExistingComp: false, compositionRows: rows });
    await act(async () => { run(); });
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Apply" })); });
    expect(expansion()).toHaveAttribute("aria-expanded", "true");
    expect(inclusion()).toBeChecked();
    expect(within(editor()).getByDisplayValue("Synthetic first")).toBeVisible();
    expect(within(editor()).getByDisplayValue("Synthetic second")).toBeVisible();
    expect(transport).toHaveBeenCalledOnce();
    // Exercise serialization of adopted rows, without validating scientific values.
    await act(async () => { run(); });
    expect(body(1).existingComposition.map((row: any) => row.component)).toEqual(rows.map(row => row.component));
  });
});
