/**
 * Unit tests for normaliseEvaluateResponse and camelCaseSolverBlocks.
 *
 * These are regression tests for the bug where solver pills showed "–" (not_run)
 * and the Detonation tab was permanently locked. The root cause was that the
 * Node.js normalisation layer was not converting the Python engine's snake_case
 * response keys to the camelCase keys the frontend expects.
 *
 * Run with:
 *   pnpm --filter @workspace/api-server exec tsx tests/normalise-evaluate.test.ts
 */

import assert from "node:assert/strict";
import { normaliseEvaluateResponse } from "../src/lib/normalise.js";

let passed = 0;
let failed = 0;

function test(name: string, fn: () => void) {
  try {
    fn();
    console.log(`  ✓ ${name}`);
    passed++;
  } catch (err: any) {
    console.error(`  ✗ ${name}`);
    console.error(`    ${err.message}`);
    failed++;
  }
}

console.log("\nnormaliseEvaluateResponse — unit tests\n");

const MOCK_SOLVER_BLOCKS = {
  rocket_performance: {
    available: true,
    provenance: "physics",
    valid_in_range: true,
    validity_notes: [],
    metrics: { specific_impulse_s: 280 },
    curves: {},
  },
  interior_ballistics: {
    available: false,
    provenance: "not_run",
    valid_in_range: true,
    validity_notes: [],
    metrics: {},
    curves: {},
  },
  detonation: {
    available: true,
    provenance: "physics",
    valid_in_range: true,
    validity_notes: [],
    metrics: { D_m_per_s: 7900, P_GPa: 28.5 },
    curves: {},
  },
  stability: {
    available: false,
    provenance: "not_run",
    valid_in_range: true,
    validity_notes: [],
    metrics: {},
    curves: {},
  },
  sensitivity: {
    available: false,
    provenance: "not_run",
    valid_in_range: true,
    validity_notes: [],
    metrics: {},
    curves: {},
  },
};

const MOCK_RAW_RESPONSE = {
  name: "test-formulation",
  platform: "rocket",
  objective: "max_isp",
  propellant_class: "ap_htpb_composite",
  physics_confidence: 0.85,
  top_metrics: {
    specific_impulse_s: 280,
    c_star_m_s: 1580,
    flame_temperature_k: 3400,
  },
  sensitivity: {
    impact_j: 4,
    friction_n: 120,
    esd_mj: 0.2,
    provenance: "open_literature_heuristic",
  },
  provenance_tags: ["cea_thermo", "isp_physics"],
  details: {
    regression_coefficients: {},
    ib_assumptions: [],
    citations: [],
  },
  interior_ballistics: {
    time_s: [0, 0.1, 0.2],
    pressure_mpa: [10, 15, 12],
    velocity_m_s: [0, 500, 900],
    position_m: [0, 0.3, 0.7],
  },
  isp_of_curve: [{ eps: 1.5, isp_s: 278 }, { eps: 2.0, isp_s: 282 }],
  isp_eps_sweep: null,
  detonation: {
    D_m_per_s: 7900,
    P_GPa: 28.5,
    tnt_equiv_pct: 135,
    rho_charge_g_cm3: 1.82,
    jwl: { A: 5.24e11, B: 7.68e9, R1: 4.2, R2: 1.1, omega: 0.34, ingredient_coverage: [] },
  },
  ageing: {
    activation_energy_kj_mol: 115,
    stabiliser: "DPA",
    predicted_shelf_life_years: 15,
  },
  kinetics: null,
  nozzle_stations: [{ station: "throat", mach: 1.0, pressure_mpa: 4.0 }],
  solver_blocks: MOCK_SOLVER_BLOCKS,
};

test("returns null for null input", () => {
  assert.equal(normaliseEvaluateResponse(null), null);
});

test("returns non-object input unchanged", () => {
  assert.equal(normaliseEvaluateResponse("string"), "string");
  assert.equal(normaliseEvaluateResponse(42), 42);
});

test("solverBlocks is camelCase (not solver_blocks)", () => {
  const result = normaliseEvaluateResponse(MOCK_RAW_RESPONSE);
  assert.ok(result.solverBlocks !== undefined, "solverBlocks must be present");
  assert.equal(
    (result as any).solver_blocks,
    undefined,
    "solver_blocks (snake_case) must NOT appear in output",
  );
});

test("solverBlocks.rocketPerformance is camelCase", () => {
  const result = normaliseEvaluateResponse(MOCK_RAW_RESPONSE);
  const rp = result.solverBlocks?.rocketPerformance;
  assert.ok(rp, "rocketPerformance must be present");
  assert.equal(rp.available, true);
  assert.equal(rp.provenance, "physics");
});

test("solverBlocks.detonation.available is a boolean", () => {
  const result = normaliseEvaluateResponse(MOCK_RAW_RESPONSE);
  const det = result.solverBlocks?.detonation;
  assert.ok(det, "solverBlocks.detonation must be present");
  assert.equal(typeof det.available, "boolean");
  assert.equal(det.available, true);
  assert.equal(det.provenance, "physics");
});

test("detonation CJ data is preserved at top level", () => {
  const result = normaliseEvaluateResponse(MOCK_RAW_RESPONSE);
  assert.ok(result.detonation, "detonation must be present at top level");
  assert.equal(result.detonation.D_m_per_s, 7900);
  assert.equal(result.detonation.P_GPa, 28.5);
  assert.equal(result.detonation.tnt_equiv_pct, 135);
});

test("ageing data is preserved at top level", () => {
  const result = normaliseEvaluateResponse(MOCK_RAW_RESPONSE);
  assert.ok(result.ageing, "ageing must be present at top level");
  assert.equal(result.ageing.stabiliser, "DPA");
});

test("isp_of_curve is preserved at top level", () => {
  const result = normaliseEvaluateResponse(MOCK_RAW_RESPONSE);
  assert.ok(Array.isArray(result.isp_of_curve), "isp_of_curve must be an array");
  assert.equal(result.isp_of_curve.length, 2);
});

test("nozzle_stations is preserved at top level", () => {
  const result = normaliseEvaluateResponse(MOCK_RAW_RESPONSE);
  assert.ok(Array.isArray(result.nozzle_stations), "nozzle_stations must be an array");
  assert.equal(result.nozzle_stations[0].station, "throat");
});

test("top_metrics maps correctly", () => {
  const result = normaliseEvaluateResponse(MOCK_RAW_RESPONSE);
  assert.equal(result.top_metrics.specific_impulse_s, 280);
  assert.equal(result.top_metrics.c_star_m_s, 1580);
  assert.equal(result.top_metrics.flame_temperature_k, 3400);
});

test("details.ib_time_series uses interior_ballistics when details is absent", () => {
  const rawWithoutDetails = { ...MOCK_RAW_RESPONSE, details: undefined };
  const result = normaliseEvaluateResponse(rawWithoutDetails);
  assert.deepEqual(result.details.ib_time_series.time_s, [0, 0.1, 0.2]);
  assert.deepEqual(result.details.ib_time_series.pressure_mpa, [10, 15, 12]);
});

test("idempotent: double-normalisation preserves solverBlocks (precomputed-first path)", () => {
  const once = normaliseEvaluateResponse(MOCK_RAW_RESPONSE);
  const twice = normaliseEvaluateResponse(once);
  assert.deepEqual(twice.solverBlocks, once.solverBlocks);
  assert.equal(twice.solverBlocks?.detonation?.available, true);
  assert.equal(twice.solverBlocks?.rocketPerformance?.provenance, "physics");
});

test("missing solver_blocks produces null solverBlocks", () => {
  const raw = { ...MOCK_RAW_RESPONSE, solver_blocks: undefined };
  const result = normaliseEvaluateResponse(raw);
  assert.equal(result.solverBlocks, null);
});

test("absent optional fields default gracefully", () => {
  const minimal: any = {
    name: "minimal",
    platform: "rocket",
    objective: "max_isp",
    propellant_class: "ap_htpb_composite",
  };
  const result = normaliseEvaluateResponse(minimal);
  assert.equal(result.physics_confidence, 0);
  assert.equal(result.detonation, null);
  assert.equal(result.ageing, null);
  assert.equal(result.isp_of_curve, null);
  assert.equal(result.nozzle_stations, null);
  assert.equal(result.solverBlocks, null);
  assert.deepEqual(result.provenance_tags, []);
});

console.log(`\n${passed} passed, ${failed} failed\n`);
if (failed > 0) process.exit(1);
