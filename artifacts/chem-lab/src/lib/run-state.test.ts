import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { candidatePhysics, TransportFailure, validateDesignResponse, httpFailure, outputLabels, outputState, readDesignStream, requestFailure, useRunState } from "./run-state";
import { normaliseEvaluateResponse } from "../../../api-server/src/lib/normalise";

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
const candidate = { label: "Synthetic record", composition: [{ component: "Fixture component", role: "fixture", mass_fraction: 1 }] };
const final = { type: "result", result: { formulations: [candidate], design_summary: "Synthetic \u03b1 \ud83d\ude80" }, physics: null, physics_per_formulation: [null] };
const frame = (value: unknown) => `data: ${JSON.stringify(value)}\n\n`;
function response(text: string) {
  return new Response(new ReadableStream({ start(c) { c.enqueue(new TextEncoder().encode(text)); c.close(); } }));
}
const read = (text: string) => readDesignStream(response(text), new AbortController().signal, () => {});

// Backend DetonationResult/JWLIngredientCoverage shape, through the real pure
// normalizer. Zeroes are UI sentinels, not calculated or reference coefficients.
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
        ingredient_coverage: [{ name: "Fixture component", mass_fraction: 1, has_jwl: true, source: "database", user_jwl, db_jwl }] },
    },
  });
  return { type: "result", result: { platform: "fixture", objective: "fixture", design_summary: "Synthetic coverage",
    formulations: [candidate], next_steps: [], safety_warnings: [], recommended_characterisation: [] },
    physics, physics_per_formulation: [physics] };
}

describe("backend JWL coverage records", () => {
  const numericRecord = { A: 0, B: 0, R1: 0, R2: 0, omega: 0, E0: 0, rho0: 0 };
  it.each([
    ["both null", null, null], ["user only", numericRecord, null],
    ["database only", null, numericRecord], ["both populated", numericRecord, numericRecord],
  ])("preserves %s through normalization and the production stream parser", async (_name, user, database) => {
    const value = coverageResponse(user, database);
    const parsed = await read(frame(value) + "data: [DONE]\n\n");
    expect(parsed).toEqual(value);
    expect((parsed.physics?.detonation as any).jwl.ingredient_coverage[0]).toMatchObject({ user_jwl: user, db_jwl: database });
  });
  const malformed = [[], "bad", 1, true, { A: "bad" }, { A: null }, { A: {} }, { A: [] }];
  it.each(["user_jwl", "db_jwl"] as const)("rejects malformed %s in global and per-candidate evaluations", async field => {
    for (const invalid of malformed) {
      for (const perCandidate of [false, true]) {
        const value = coverageResponse(field === "user_jwl" ? invalid : null, field === "db_jwl" ? invalid : null);
        if (perCandidate) value.physics = normaliseEvaluateResponse({ name: "Fixture", platform: "fixture", objective: "fixture", propellant_class: "fixture" });
        await expect(read(frame(value) + "data: [DONE]\n\n")).rejects.toThrow(
          perCandidate ? "Malformed design response: invalid candidate evaluation correspondence" : "Malformed design response: invalid display data",
        );
      }
    }
  });
});

describe("application request lifecycle", () => {
  it("distinguishes idle, pending, completed and previous results without requests", () => {
    const network = vi.fn(); vi.stubGlobal("fetch", network);
    const { result, rerender } = renderHook(({ input }) => useRunState(input), { initialProps: { input: "first" } });
    expect(result.current.phase).toBe("idle");
    let ticket!: ReturnType<typeof result.current.begin>;
    act(() => { ticket = result.current.begin(); });
    expect(result.current.phase).toBe("pending");
    act(() => { result.current.complete(ticket); });
    expect(result.current.phase).toBe("completed");
    rerender({ input: "edited field" });
    expect(result.current.phase).toBe("previous_result");
    expect(network).not.toHaveBeenCalled();
  });
  it("marks a result previous if inputs changed while its request was pending", () => {
    const { result, rerender } = renderHook(({ input }) => useRunState(input), { initialProps: { input: "a" } });
    let ticket!: ReturnType<typeof result.current.begin>;
    act(() => { ticket = result.current.begin(); });
    rerender({ input: "b" });
    act(() => { result.current.complete(ticket); });
    expect(result.current.phase).toBe("previous_result");
  });
  it("isolates superseded successes and failures, including repeated identical requests", () => {
    const { result } = renderHook(() => useRunState("same"));
    let older!: ReturnType<typeof result.current.begin>, newer!: typeof older;
    act(() => { older = result.current.begin(); newer = result.current.begin(); });
    expect(older.controller.signal.aborted).toBe(true);
    act(() => { expect(result.current.complete(older)).toBe(false); expect(result.current.fail(older)).toBe(false); });
    expect(result.current.phase).toBe("pending");
    act(() => { result.current.complete(newer); });
    expect(result.current.phase).toBe("completed");
    act(() => { result.current.fail(older); });
    expect(result.current.phase).toBe("completed");
  });
  it("resets and unmounts without accepting late updates", () => {
    const { result, unmount } = renderHook(() => useRunState("input"));
    let ticket!: ReturnType<typeof result.current.begin>;
    act(() => { ticket = result.current.begin(); result.current.reset(); });
    expect(result.current.phase).toBe("idle");
    expect(result.current.complete(ticket)).toBe(false);
    act(() => { ticket = result.current.begin(); });
    unmount();
    expect(result.current.fail(ticket)).toBe(false);
    expect(ticket.controller.signal.aborted).toBe(true);
  });
  it("records failure without fabricating a result", () => {
    const { result } = renderHook(() => useRunState("input"));
    act(() => { const ticket = result.current.begin(); result.current.fail(ticket); });
    expect(result.current.phase).toBe("failed");
    expect(result.current).not.toHaveProperty("result");
  });
});

describe("provenance is metadata, not a numerical inference", () => {
  it.each([undefined, {}, { provenance: "" }, { provenance: "unrecognized" }])("keeps missing/unknown provenance neutral: %j", block => {
    expect(outputState(block)).toBe("unknown");
    expect(outputLabels[outputState(block)]).toBe("Source not established");
  });
  it.each(["physics", "heuristic", "not_run", "unsupported", "unavailable"] as const)("preserves %s", provenance => {
    expect(outputState({ provenance })).toBe(provenance);
  });
  it("does not override explicit lack of availability with physics", () => {
    expect(outputState({ provenance: "physics", available: false })).toBe("unavailable");
  });
});

describe("SSE transport integrity (synthetic fixtures only)", () => {
  it("returns the unmodified result only after DONE, across arbitrary chunk boundaries", async () => {
    const text = `: heartbeat\r\n\r\n${frame({ type: "progress", stage: "ai" })}${frame(final)}data: [DONE]\n\n`;
    const stream = new ReadableStream({ start(c) {
      // Split encoded bytes, including inside multi-byte Unicode sequences.
      for (const byte of new TextEncoder().encode(text)) c.enqueue(Uint8Array.of(byte));
      c.close();
    } });
    const progress = vi.fn();
    expect(await readDesignStream(new Response(stream), new AbortController().signal, progress)).toEqual(final);
    expect(progress).toHaveBeenCalledWith({ type: "progress", stage: "ai" });
  });
  it.each([
    ["data: {invalid}\n\n", "Malformed SSE"],
    ["data: null\n\n", "Malformed SSE"],
    [frame({ type: "progress", stage: "ai", message: {} }), "Malformed SSE"],
    [frame({ type: "result", result: null }), "Malformed design"],
    [frame({ type: "result", result: { formulations: [null] } }), "Malformed design"],
    [frame({ type: "result", result: { formulations: [{ predicted_performance: { arbitrary: "bad" } }] } }), "Malformed design"],
    [frame(final), "completion marker missing"],
    ["data: {", "no final result"],
    ["data: [DONE]\n\n", "No result"],
    [frame({ type: "error", message: "Upstream unavailable" }), "Upstream unavailable"],
    [frame(final) + frame(final), "Duplicate final"],
  ])("rejects incomplete or malformed input: %s", async (text, message) => {
    await expect(read(text)).rejects.toThrow(message);
  });
  it("cancels an older active stream when a new request supersedes it", async () => {
    const { result } = renderHook(() => useRunState("input"));
    let older!: ReturnType<typeof result.current.begin>;
    act(() => { older = result.current.begin(); });
    const cancel = vi.fn();
    const pending = readDesignStream(new Response(new ReadableStream({ cancel })), older.controller.signal, () => {});
    const rejected = expect(pending).rejects.toThrow("superseded");
    act(() => { result.current.begin(); });
    await rejected;
    expect(cancel).toHaveBeenCalledOnce();
    expect(result.current.isCurrent(older)).toBe(false);
  });
  it.each([401, 403, 422, 500, 502])("keeps HTTP %s visible", status => {
    expect(httpFailure(status, "server detail")).toContain(`HTTP ${status}`);
    expect(httpFailure(status, "server detail")).toContain("server detail");
  });
  it("explains authorization and network failures", () => {
    expect(httpFailure(401)).toMatch(/Session expired.*Sign in/);
    expect(httpFailure(403)).toMatch(/Access denied.*permission/);
    expect(requestFailure(new TransportFailure(new TypeError("Failed to fetch")))).toMatch(/Network request failed.*Failed to fetch/);
    expect(requestFailure(new TypeError("Local defect"))).toBe("Application error: Local defect");
  });
});

// Synthetic display records: no scientific datasets, solver calls or comparisons.
describe("nested display boundary", () => {
  const populated = () => ({ type: "result", result: { formulations: [{ ...candidate,
    predicted_performance: { density_g_cm3: 0, specific_impulse_s: 0 },
    literature_basis: { key_references: [{ citation: "Synthetic citation", relevance: "UI fixture" }] },
  }] }, physics: { details: { thermochem_validation_warnings: [] } }, physics_per_formulation: [null] });
  it("accepts populated and absent optional nested data without modifying it", async () => {
    for (const value of [populated(), { ...final, result: { formulations: [candidate] }, physics: { details: {}, nozzle_stations: { chamber: {}, throat: {}, exit: {}, performance: {} } } }]) {
      expect(await read(frame(value) + "data: [DONE]\n\n")).toEqual(value);
    }
  });
  it.each([
    ["references container", (v: any) => { v.result.formulations[0].literature_basis.key_references = "malformed"; }],
    ["reference entry", (v: any) => { v.result.formulations[0].literature_basis.key_references = [null]; }],
    ["warning container", (v: any) => { v.physics.details.thermochem_validation_warnings = "malformed"; }],
    ["warning entry", (v: any) => { v.physics.details.thermochem_validation_warnings = [{}]; }],
    ["per-candidate warnings", (v: any) => { v.physics_per_formulation = [{ details: { thermochem_validation_warnings: 0 } }]; }],
    ["composition text", (v: any) => { v.result.formulations[0].composition = [{ component: {}, role: "fixture", mass_fraction: 0 }]; }],
    ["sensitivity object", (v: any) => { v.result.formulations[0].sensitivity = []; }],
    ["stability scalar", (v: any) => { v.result.formulations[0].stability = { storage_conditions: {} }; }],
    ["notes", (v: any) => { v.result.formulations[0].manufacturing_considerations = {}; }],
    ["nullable optional object", (v: any) => { v.result.formulations[0].literature_basis = null; }],
    ["tag", (v: any) => { v.physics.provenance_tags = [{ metric: 0 }]; }],
    ["solver notes", (v: any) => { v.physics.solverBlocks = { rocketPerformance: { validityNotes: "bad" } }; }],
    ["time series", (v: any) => { v.physics.details.rocket_time_series = { t_ms: "bad" }; }],
    ["regression notes", (v: any) => { v.physics.details.regression_coefficients = { adjustment_notes: [null] }; }],
    ["curve", (v: any) => { v.physics.isp_of_curve = { curve: [{}] }; }],
    ["missing curve", (v: any) => { v.physics.isp_eps_sweep = {}; }],
    ["grain points", (v: any) => { v.physics.grain_profile = { points: "bad" }; }],
    ["kinetics rows", (v: any) => { v.physics.kinetics = { time_to_onset: [null] }; }],
    ["ageing rows", (v: any) => { v.physics.ageing = { curves: [{ curve: "bad" }] }; }],
    ["stations", (v: any) => { v.physics.nozzle_stations = { chamber: [], throat: {}, exit: {}, performance: {} }; }],
    ["mole fractions", (v: any) => { v.physics.products_mole_fractions = { fixture: "bad" }; }],
    ["products", (v: any) => { v.physics.combustion_products = "bad"; }],
    ["missing EOS display fields", (v: any) => { v.physics.detonation = { D_m_per_s: 0, P_GPa: 0, rho_charge_g_cm3: 0, tnt_equiv_pct: 0, explosive_mass_frac: 0, eos_notes: {} }; }],
    ["detonation shape", (v: any) => { v.physics.detonation = {}; }],
  ])("rejects malformed %s before completion", async (_name, mutate) => {
    const value = populated(); mutate(value);
    await expect(read(frame(value) + "data: [DONE]\n\n")).rejects.toThrow("Malformed design response:");
  });
});


describe("candidate response contract", () => {
  it("accepts empty candidates for the explicit no-results outcome", async () => {
    const empty = { ...final, result: { formulations: [] }, physics_per_formulation: [] };
    expect(await read(frame(empty) + "data: [DONE]\n\n")).toEqual(empty);
    const { result } = renderHook(() => useRunState("input"));
    act(() => { const ticket = result.current.begin(); result.current.complete(ticket, false); });
    expect(result.current.phase).toBe("no_results");
  });
  it.each([{}, { label: "" }, { label: "Fixture", composition: [] }])("rejects unusable candidates", value => {
    expect(() => validateDesignResponse({ ...final, result: { formulations: [value] } })).toThrow("invalid display data");
  });
  it.each([null, [], [null, null], [42], [undefined]])("rejects invalid array correspondence", value => {
    expect(() => validateDesignResponse({ ...final, physics_per_formulation: value })).toThrow("correspondence");
  });
  it("preserves explicit unavailable slots and confines legacy fallback to index zero", () => {
    const physics = { top_metrics: { isp_delivered_s: 17 } } as any;
    expect(candidatePhysics([null, physics], 0, physics)).toBeUndefined();
    expect(candidatePhysics([null, physics], 1, undefined)).toBe(physics);
    expect(candidatePhysics(undefined, 0, physics)).toBe(physics);
    expect(candidatePhysics(undefined, 1, physics)).toBeUndefined();
  });
  it("restores current status when edits are reverted", () => {
    const { result, rerender } = renderHook(({ input }) => useRunState(input), { initialProps: { input: "a" } });
    act(() => { result.current.complete(result.current.begin()); });
    rerender({ input: "b" }); expect(result.current.phase).toBe("previous_result");
    rerender({ input: "a" }); expect(result.current.phase).toBe("completed");
  });
  it.each([null, {}, [null], [{ compound: {}, field: "a", message: "bad" }]])("rejects malformed error details before callback", async detail => {
    const onEvent = vi.fn();
    await expect(readDesignStream(response(frame({ type: "error", error: "CustomJwlValidationError", detail })), new AbortController().signal, onEvent)).rejects.toThrow("invalid error details");
    expect(onEvent).not.toHaveBeenCalled();
  });
  it("classifies stream transport errors separately from parser errors", async () => {
    const broken = new ReadableStream({ start(c) { c.error(new TypeError("connection lost")); } });
    await expect(readDesignStream(new Response(broken), new AbortController().signal, () => {})).rejects.toThrow("Network request failed: connection lost");
  });
});
