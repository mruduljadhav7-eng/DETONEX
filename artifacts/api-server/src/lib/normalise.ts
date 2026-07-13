import type { NormalisedPhysicsResult } from "@workspace/shared-types";

/**
 * Pure normalisation utilities — no server-side imports so this module can
 * be imported safely in unit tests without pulling in Express/Drizzle etc.
 *
 * The Python ballistics engine returns snake_case keys.  The frontend and the
 * design / reactions route handlers all expect camelCase.  This module is the
 * single source of truth for that conversion.
 */

function camelCaseSolverBlock(b: any) {
  if (!b)
    return {
      available: false,
      provenance: "not_run",
      validInRange: true,
      validityNotes: [],
      metrics: {},
      curves: {},
    };
  return {
    available: b.available ?? false,
    provenance: b.provenance ?? "not_run",
    validInRange: b.valid_in_range ?? true,
    validityNotes: b.validity_notes ?? [],
    notRunReason: b.not_run_reason ?? undefined,
    metrics: b.metrics ?? {},
    curves: b.curves ?? {},
  };
}

export function camelCaseSolverBlocks(raw: any) {
  if (!raw) return null;
  return {
    rocketPerformance: camelCaseSolverBlock(raw.rocket_performance),
    interiorBallistics: camelCaseSolverBlock(raw.interior_ballistics),
    detonation: camelCaseSolverBlock(raw.detonation),
    stability: camelCaseSolverBlock(raw.stability),
    sensitivity: camelCaseSolverBlock(raw.sensitivity),
  };
}

/**
 * Convert a raw Python EvaluateResponse (snake_case) into the camelCase shape
 * the frontend and route handlers consume.
 *
 * Pass-through fields that the frontend reads directly from `tabPhysics`
 * (detonation CJ data, ageing Arrhenius, nozzle stations, isp_of_curve, …)
 * are preserved verbatim so tab content continues to render.
 *
 * The function is intentionally idempotent with respect to `solverBlocks`:
 * if the input already has a camelCase `solverBlocks` key (i.e. it has been
 * normalised before), that value is kept as-is so double-normalisation in the
 * precomputed-first code path cannot strip data.
 */
export function normaliseEvaluateResponse(raw: any): NormalisedPhysicsResult {
  if (!raw || typeof raw !== "object") return raw as unknown as NormalisedPhysicsResult;

  const tm = raw.top_metrics ?? {};
  const sens = raw.sensitivity ?? {};
  const ib = raw.interior_ballistics ?? {};
  const tc = raw.thermochem ?? {};

  return {
    name: raw.name,
    platform: raw.platform,
    objective: raw.objective,
    propellant_class: raw.propellant_class,
    physics_confidence: raw.physics_confidence ?? 0,

    top_metrics: {
      specific_impulse_s: tm.specific_impulse_s ?? null,
      isp_delivered_s: tm.isp_delivered_s ?? null,
      isp_sl_s: tm.isp_sl_s ?? null,
      isp_sl_altitude_km: tm.isp_sl_altitude_km ?? null,
      isp_sl_ambient_pa: tm.isp_sl_ambient_pa ?? null,
      c_star_m_s: tm.c_star_m_s ?? null,
      flame_temperature_k: tm.flame_temperature_k ?? null,
      density_g_cm3: tm.density_g_cm3 ?? null,
      burning_rate_mm_s: tm.burning_rate_mm_s ?? null,
      reference_pressure_mpa: tm.reference_pressure_mpa ?? null,
      pressure_exponent_n: tm.pressure_exponent_n ?? null,
      peak_chamber_pressure_mpa: tm.peak_chamber_pressure_mpa ?? null,
      muzzle_velocity_m_s: tm.muzzle_velocity_m_s ?? null,
      burn_time_s: tm.burn_time_s ?? null,
    },

    sensitivity: {
      impact_j: sens.impact_j ?? null,
      friction_n: sens.friction_n ?? null,
      esd_mj: sens.esd_mj ?? null,
      dsc_onset_c: sens.dsc_onset_c ?? null,
      shelf_life_years: sens.shelf_life_years ?? null,
      provenance: sens.provenance ?? "open_literature_heuristic",
      note: sens.note ?? null,
    },

    provenance_tags: raw.provenance_tags ?? [],

    details: {
      regression_coefficients: raw.details?.regression_coefficients ?? {},
      ib_assumptions: raw.details?.ib_assumptions ?? [],
      thermochem_provenance:
        tc.provenance ?? raw.details?.thermochem_provenance ?? null,
      thermochem_note: tc.note ?? raw.details?.thermochem_note ?? null,
      citations: raw.details?.citations ?? [],
      charge_mass_g: raw.details?.charge_mass_g ?? null,
      chamber_pressure_mpa: raw.details?.chamber_pressure_mpa ?? null,
      correction_breakdown:
        tc.correction_breakdown ?? raw.details?.correction_breakdown ?? null,
      ib_time_series: raw.details?.ib_time_series ?? {
        time_s: ib.time_s ?? [],
        pressure_mpa: ib.pressure_mpa ?? [],
        velocity_m_s: ib.velocity_m_s ?? [],
        position_m: ib.position_m ?? [],
      },
    },
    grain_profile: raw.grain_profile ?? null,
    reference_law: raw.reference_law ?? null,

    isp_of_curve: raw.isp_of_curve ?? null,
    isp_eps_sweep: raw.isp_eps_sweep ?? null,

    detonation: raw.detonation ?? null,
    ageing: raw.ageing ?? null,
    kinetics: raw.kinetics ?? null,
    nozzle_stations: raw.nozzle_stations ?? null,

    products_mole_fractions:
      raw.products_mole_fractions ??
      raw.thermochem?.products_mole_fractions ??
      raw.nozzle_stations?.mole_fractions ??
      null,

    combustion_products:
      raw.combustion_products ??
      raw.thermochem?.combustion_products ??
      null,

    combustion_excluded_products:
      raw.combustion_excluded_products ??
      raw.thermochem?.combustion_excluded_products ??
      null,

    solverBlocks:
      raw.solverBlocks ??
      (raw.solver_blocks ? camelCaseSolverBlocks(raw.solver_blocks) : null),
  };
}
