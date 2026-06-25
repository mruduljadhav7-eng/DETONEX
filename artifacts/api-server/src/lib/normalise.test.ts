/**
 * Field-drift guard for normaliseEvaluateResponse.
 *
 * WHY THIS EXISTS
 * ───────────────
 * Task #459: all solver pills showed "–" and the Detonation tab was locked
 * because the Python engine renamed no fields — but normaliseEvaluateResponse
 * was not being called in reactions.ts. That regression is caught by the HTTP
 * integration tests in tests/ballistics-endpoint.test.ts.
 *
 * This test guards the inverse drift: if the Python engine renames a field
 * (e.g. `top_metrics` → `metrics`, or `solver_blocks` → `solver_data`) the
 * normalisation function silently returns null for those fields.
 * normalise.ts would still compile and the HTTP test would still pass (because
 * the mock payload would also be renamed), but this test will fail because it
 * provides the CURRENT Python-shaped keys and asserts every output field is
 * populated with the provided value.
 *
 * HOW IT WORKS
 * ────────────
 * 1. RAW_PYTHON_PAYLOAD mirrors the actual EvaluateResponse schema from the
 *    Python engine (snake_case, as received before normalisation).
 * 2. We call normaliseEvaluateResponse and check every field we care about.
 * 3. If the Python engine renames a key and normalise.ts is updated to match,
 *    this payload must be updated too — that update is the intentional friction
 *    that makes drift visible.
 *
 * MAINTENANCE
 * ───────────
 * When the Python engine adds or renames a response field:
 *   1. Update _NORMALISE_CONTRACT in test_evaluate_response_schema.py (Python)
 *   2. Update normalise.ts to read the new key
 *   3. Update RAW_PYTHON_PAYLOAD here to use the new key + add an assertion
 */

import { describe, it, expect } from "vitest";
import { normaliseEvaluateResponse } from "./normalise.js";

const RAW_PYTHON_PAYLOAD = {
  name: "drift-guard-ap-htpb",
  platform: "rocket",
  objective: "max_isp",
  propellant_class: "ap_htpb_composite",
  physics_confidence: 0.85,

  top_metrics: {
    specific_impulse_s: 280.5,
    isp_delivered_s: 265.3,
    isp_sl_s: 248.7,
    isp_sl_altitude_km: 0.0,
    isp_sl_ambient_pa: 101325,
    c_star_m_s: 1585.0,
    flame_temperature_k: 3420.0,
    density_g_cm3: 1.76,
    burning_rate_mm_s: 8.5,
    reference_pressure_mpa: 7.0,
    pressure_exponent_n: 0.35,
    peak_chamber_pressure_mpa: 9.2,
    muzzle_velocity_m_s: null,
    burn_time_s: 2.4,
  },

  sensitivity: {
    impact_j: 4.0,
    friction_n: 120.0,
    esd_mj: 0.2,
    dsc_onset_c: 180.0,
    shelf_life_years: 15.0,
    provenance: "open_literature_heuristic",
    note: "AP-based; handle per STANAG 4170",
  },

  provenance_tags: [
    { metric: "isp", source: "cea_thermo", label: "CEA", color: "blue" },
  ],

  thermochem: {
    provenance: "cea_thermo",
    note: "7.0 MPa chamber",
    correction_breakdown: {
      combustion_efficiency_loss_pct: 2.5,
      two_phase_drag_loss_pct: 1.8,
      total_loss_pct: 4.3,
    },
    products_mole_fractions: { CO2: 0.1521, H2O: 0.3042, N2: 0.3201, CO: 0.0812, H2: 0.0424 },
  },

  interior_ballistics: {
    time_s: [0, 0.1, 0.2, 0.3],
    pressure_mpa: [8.0, 9.2, 8.8, 7.0],
    velocity_m_s: [0, 200, 400, 600],
    position_m: [0, 0.1, 0.3, 0.7],
  },

  details: {
    regression_coefficients: { a: 0.0042, n: 0.35, r2: 0.994 },
    ib_assumptions: ["ideal gas", "no two-phase drag"],
    citations: ["AIAA 2020-1234"],
    charge_mass_g: 450.0,
    chamber_pressure_mpa: 7.0,
  },

  grain_profile: {
    points: [{ web_fraction: 0, Ab_cm2: 150.0, Kn: 180 }],
    burn_classification: "neutral",
    web_thickness_mm: 12.5,
    Ab_initial_cm2: 150.0,
    Ab_final_cm2: 148.0,
    Kn_initial: 180,
    Kn_final: 175,
    throat_area_cm2: 0.83,
    geometry_type: "BATES",
    provenance: "geometric",
  },

  reference_law: {
    a: 0.0042,
    n: 0.35,
    label: "AP/HTPB composite (7 MPa ref)",
    pressure_min_mpa: 4.0,
    pressure_max_mpa: 12.0,
    citation: "AIAA 2020-1234",
  },

  isp_of_curve: {
    curve: [
      { of_ratio: 2.0, isp_s: 278 },
      { of_ratio: 2.5, isp_s: 282 },
    ],
    current_of: 2.3,
    optimal_of: 2.5,
    optimal_isp_s: 282,
    provenance: "cea_thermo",
  },

  isp_eps_sweep: {
    curve: [
      { eps: 5, isp_delivered_s: 265 },
      { eps: 10, isp_delivered_s: 278 },
    ],
    current_eps: 7,
    current_isp_s: 271,
    provenance: "cea_thermo",
  },

  detonation: {
    D_m_per_s: 7900.0,
    P_GPa: 28.5,
    rho_charge_g_cm3: 1.82,
    tnt_equiv_pct: 134.0,
    explosive_mass_frac: 0.68,
    notes: "AP detonation threshold not reached under normal conditions",
    provenance: "physics",
    jwl: {
      A: 5.24e11,
      B: 7.68e9,
      R1: 4.2,
      R2: 1.1,
      omega: 0.34,
      E0: 3.68e9,
      rho0: 1820.0,
      jwl_coverage_frac: 0.68,
    },
  },

  ageing: {
    stabiliser_detected: true,
    stabiliser_name: "DPA",
    stabiliser_mass_fraction: 0.01,
    service_life_years: 15.0,
    provenance: "arrhenius_kinetics",
  },

  kinetics: {
    ea_kj_mol: 115.0,
    ln_a_s: 28.4,
    provenance: "literature",
    n_components_matched: 1,
    n_components_total: 4,
  },

  nozzle_stations: {
    chamber: { P_MPa: 7.0, T_K: 3420, gamma: 1.2 },
    throat: { P_MPa: 4.0, T_K: 3100, mach: 1.0 },
    exit: { P_MPa: 0.04, T_K: 1800, mach: 3.6 },
    performance: { Isp_vac_s: 282, c_star_m_s: 1585 },
    mole_fractions: { CO2: 0.1521, H2O: 0.3042, N2: 0.3201, CO: 0.0812, H2: 0.0424 },
    provenance: "rocketcea",
  },

  solver_blocks: {
    rocket_performance: {
      available: true,
      provenance: "physics",
      valid_in_range: true,
      validity_notes: [],
      metrics: { specific_impulse_s: 280.5 },
      curves: {},
    },
    interior_ballistics: {
      available: true,
      provenance: "physics",
      valid_in_range: true,
      validity_notes: [],
      metrics: { peak_chamber_pressure_mpa: 9.2 },
      curves: {},
    },
    detonation: {
      available: true,
      provenance: "physics",
      valid_in_range: true,
      validity_notes: [],
      metrics: { D_m_per_s: 7900 },
      curves: {},
    },
    stability: {
      available: true,
      provenance: "heuristic",
      valid_in_range: true,
      validity_notes: [],
      metrics: { shelf_life_years: 15 },
      curves: {},
    },
    sensitivity: {
      available: true,
      provenance: "heuristic",
      valid_in_range: true,
      validity_notes: [],
      metrics: { impact_j: 4 },
      curves: {},
    },
  },
};

describe("normaliseEvaluateResponse — field-drift guard", () => {
  const result = normaliseEvaluateResponse(RAW_PYTHON_PAYLOAD);

  describe("identity fields", () => {
    it("preserves name", () => expect(result.name).toBe("drift-guard-ap-htpb"));
    it("preserves platform", () => expect(result.platform).toBe("rocket"));
    it("preserves objective", () => expect(result.objective).toBe("max_isp"));
    it("preserves propellant_class", () => expect(result.propellant_class).toBe("ap_htpb_composite"));
    it("preserves physics_confidence", () => expect(result.physics_confidence).toBe(0.85));
  });

  describe("top_metrics (reads raw.top_metrics.*)", () => {
    it("specific_impulse_s", () => expect(result.top_metrics?.specific_impulse_s).toBe(280.5));
    it("isp_delivered_s", () => expect(result.top_metrics?.isp_delivered_s).toBe(265.3));
    it("isp_sl_s", () => expect(result.top_metrics?.isp_sl_s).toBe(248.7));
    it("c_star_m_s", () => expect(result.top_metrics?.c_star_m_s).toBe(1585.0));
    it("flame_temperature_k", () => expect(result.top_metrics?.flame_temperature_k).toBe(3420.0));
    it("density_g_cm3", () => expect(result.top_metrics?.density_g_cm3).toBe(1.76));
    it("burning_rate_mm_s", () => expect(result.top_metrics?.burning_rate_mm_s).toBe(8.5));
    it("pressure_exponent_n", () => expect(result.top_metrics?.pressure_exponent_n).toBe(0.35));
    it("peak_chamber_pressure_mpa", () => expect(result.top_metrics?.peak_chamber_pressure_mpa).toBe(9.2));
    it("burn_time_s", () => expect(result.top_metrics?.burn_time_s).toBe(2.4));
    it("muzzle_velocity_m_s (null pass-through)", () => expect(result.top_metrics?.muzzle_velocity_m_s).toBeNull());
  });

  describe("sensitivity (reads raw.sensitivity.*)", () => {
    it("impact_j", () => expect(result.sensitivity?.impact_j).toBe(4.0));
    it("friction_n", () => expect(result.sensitivity?.friction_n).toBe(120.0));
    it("esd_mj", () => expect(result.sensitivity?.esd_mj).toBe(0.2));
    it("dsc_onset_c", () => expect(result.sensitivity?.dsc_onset_c).toBe(180.0));
    it("shelf_life_years", () => expect(result.sensitivity?.shelf_life_years).toBe(15.0));
    it("provenance", () => expect(result.sensitivity?.provenance).toBe("open_literature_heuristic"));
    it("note", () => expect(result.sensitivity?.note).toBe("AP-based; handle per STANAG 4170"));
  });

  describe("provenance_tags (reads raw.provenance_tags)", () => {
    it("is an array with one entry", () => {
      expect(result.provenance_tags).toHaveLength(1);
      expect(result.provenance_tags?.[0].metric).toBe("isp");
    });
  });

  describe("details (reads raw.thermochem, raw.interior_ballistics, raw.details)", () => {
    it("thermochem_provenance comes from raw.thermochem.provenance", () =>
      expect(result.details?.thermochem_provenance).toBe("cea_thermo"));
    it("thermochem_note comes from raw.thermochem.note", () =>
      expect(result.details?.thermochem_note).toBe("7.0 MPa chamber"));
    it("correction_breakdown comes from raw.thermochem.correction_breakdown", () => {
      const cb = result.details?.correction_breakdown;
      expect(cb).not.toBeNull();
      expect((cb as any)?.total_loss_pct).toBe(4.3);
    });
    it("regression_coefficients", () =>
      expect((result.details?.regression_coefficients as any)?.a).toBe(0.0042));
    it("ib_assumptions", () =>
      expect(result.details?.ib_assumptions).toContain("ideal gas"));
    it("citations", () => expect(result.details?.citations).toContain("AIAA 2020-1234"));
    it("charge_mass_g", () => expect(result.details?.charge_mass_g).toBe(450.0));
    it("chamber_pressure_mpa", () => expect(result.details?.chamber_pressure_mpa).toBe(7.0));
    it("ib_time_series.time_s comes from raw.interior_ballistics.time_s", () =>
      expect(result.details?.ib_time_series?.time_s).toEqual([0, 0.1, 0.2, 0.3]));
    it("ib_time_series.pressure_mpa", () =>
      expect(result.details?.ib_time_series?.pressure_mpa).toEqual([8.0, 9.2, 8.8, 7.0]));
  });

  describe("grain_profile (reads raw.grain_profile)", () => {
    it("is present and non-null", () => expect(result.grain_profile).not.toBeNull());
    it("geometry_type", () => expect(result.grain_profile?.geometry_type).toBe("BATES"));
    it("web_thickness_mm", () => expect(result.grain_profile?.web_thickness_mm).toBe(12.5));
    it("burn_classification", () => expect(result.grain_profile?.burn_classification).toBe("neutral"));
  });

  describe("reference_law (reads raw.reference_law)", () => {
    it("is present and non-null", () => expect(result.reference_law).not.toBeNull());
    it("a coefficient", () => expect(result.reference_law?.a).toBe(0.0042));
    it("label", () => expect(result.reference_law?.label).toMatch(/AP\/HTPB/));
  });

  describe("isp_of_curve (reads raw.isp_of_curve)", () => {
    it("is present and non-null", () => expect(result.isp_of_curve).not.toBeNull());
    it("optimal_isp_s", () => expect((result.isp_of_curve as any)?.optimal_isp_s).toBe(282));
    it("curve has two points", () => expect((result.isp_of_curve as any)?.curve).toHaveLength(2));
  });

  describe("isp_eps_sweep (reads raw.isp_eps_sweep)", () => {
    it("is present and non-null", () => expect(result.isp_eps_sweep).not.toBeNull());
    it("current_isp_s", () => expect((result.isp_eps_sweep as any)?.current_isp_s).toBe(271));
  });

  describe("detonation (reads raw.detonation)", () => {
    it("is present and non-null", () => expect(result.detonation).not.toBeNull());
    it("D_m_per_s", () => expect(result.detonation?.D_m_per_s).toBe(7900.0));
    it("P_GPa", () => expect(result.detonation?.P_GPa).toBe(28.5));
    it("tnt_equiv_pct", () => expect(result.detonation?.tnt_equiv_pct).toBe(134.0));
    it("jwl.R1", () => expect(result.detonation?.jwl?.R1).toBe(4.2));
  });

  describe("ageing (reads raw.ageing)", () => {
    it("is present and non-null", () => expect(result.ageing).not.toBeNull());
    it("stabiliser_name", () => expect(result.ageing?.stabiliser_name).toBe("DPA"));
    it("service_life_years", () => expect(result.ageing?.service_life_years).toBe(15.0));
  });

  describe("kinetics (reads raw.kinetics)", () => {
    it("is present and non-null", () => expect(result.kinetics).not.toBeNull());
    it("ea_kj_mol", () => expect(result.kinetics?.ea_kj_mol).toBe(115.0));
  });

  describe("nozzle_stations (reads raw.nozzle_stations)", () => {
    it("is present and non-null", () => expect(result.nozzle_stations).not.toBeNull());
    it("throat.mach", () => expect(result.nozzle_stations?.throat?.mach).toBe(1.0));
    it("performance.Isp_vac_s", () => expect(result.nozzle_stations?.performance?.Isp_vac_s).toBe(282));
  });

  describe("products_mole_fractions (reads raw.thermochem.products_mole_fractions)", () => {
    it("is present and non-null", () => expect(result.products_mole_fractions).not.toBeNull());
    it("CO2 fraction", () => expect(result.products_mole_fractions?.CO2).toBeCloseTo(0.1521));
    it("H2O fraction", () => expect(result.products_mole_fractions?.H2O).toBeCloseTo(0.3042));
    it("N2 fraction", () => expect(result.products_mole_fractions?.N2).toBeCloseTo(0.3201));
  });

  describe("solverBlocks (reads raw.solver_blocks.* with camelCase conversion)", () => {
    it("is present and non-null", () => expect(result.solverBlocks).not.toBeNull());

    it("rocketPerformance (from rocket_performance)", () => {
      const rp = result.solverBlocks?.rocketPerformance;
      expect(rp?.available).toBe(true);
      expect(rp?.provenance).toBe("physics");
      expect((rp?.metrics as any)?.specific_impulse_s).toBe(280.5);
    });

    it("interiorBallistics (from interior_ballistics)", () => {
      const ib = result.solverBlocks?.interiorBallistics;
      expect(ib?.available).toBe(true);
      expect(ib?.provenance).toBe("physics");
    });

    it("detonation block (from solver_blocks.detonation)", () => {
      const det = result.solverBlocks?.detonation;
      expect(det?.available).toBe(true);
      expect(det?.provenance).toBe("physics");
      expect((det?.metrics as any)?.D_m_per_s).toBe(7900);
    });

    it("stability (from solver_blocks.stability)", () => {
      const stab = result.solverBlocks?.stability;
      expect(stab?.available).toBe(true);
      expect(stab?.provenance).toBe("heuristic");
    });

    it("sensitivity block (from solver_blocks.sensitivity)", () => {
      const sens = result.solverBlocks?.sensitivity;
      expect(sens?.available).toBe(true);
    });

    it("snake_case raw.solver_blocks does NOT appear in output", () =>
      expect((result as any).solver_blocks).toBeUndefined());
  });

  describe("idempotency — double-normalisation is safe (precomputed-first path)", () => {
    const twice = normaliseEvaluateResponse(result as any);

    it("solverBlocks survives second pass", () =>
      expect(twice.solverBlocks?.rocketPerformance.available).toBe(true));

    it("detonation survives second pass", () =>
      expect(twice.detonation?.D_m_per_s).toBe(7900.0));

    it("top_metrics.specific_impulse_s survives second pass", () =>
      expect(twice.top_metrics?.specific_impulse_s).toBe(280.5));
  });

  describe("graceful defaults when optional raw sections are absent", () => {
    const sparse = normaliseEvaluateResponse({
      name: "sparse",
      platform: "gun",
      physics_confidence: 0.3,
    });

    it("physics_confidence defaults to 0 when missing", () => {
      const empty = normaliseEvaluateResponse({});
      expect(empty.physics_confidence).toBe(0);
    });

    it("provenance_tags defaults to []", () => expect(sparse.provenance_tags).toEqual([]));
    it("detonation defaults to null", () => expect(sparse.detonation).toBeNull());
    it("ageing defaults to null", () => expect(sparse.ageing).toBeNull());
    it("kinetics defaults to null", () => expect(sparse.kinetics).toBeNull());
    it("isp_of_curve defaults to null", () => expect(sparse.isp_of_curve).toBeNull());
    it("nozzle_stations defaults to null", () => expect(sparse.nozzle_stations).toBeNull());
    it("products_mole_fractions defaults to null", () => expect(sparse.products_mole_fractions).toBeNull());
    it("solverBlocks defaults to null", () => expect(sparse.solverBlocks).toBeNull());
    it("top_metrics numeric fields default to null", () =>
      expect(sparse.top_metrics?.specific_impulse_s).toBeNull());
  });
});
