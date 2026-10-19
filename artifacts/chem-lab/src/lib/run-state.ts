import { useCallback, useEffect, useRef, useState } from "react";
import type { NormalisedDesignResponse, NormalisedPhysicsResult } from "@workspace/shared-types";

export type RunPhase = "idle" | "pending" | "completed" | "no_results" | "failed" | "previous_result";
export type OutputState = "physics" | "heuristic" | "not_run" | "unsupported" | "unavailable" | "unknown";
export const SOURCE_UNKNOWN = "Source not established";
export const outputLabels: Record<OutputState, string> = {
  physics: "Physics (upstream provenance)", heuristic: "Heuristic estimate",
  not_run: "Not run", unsupported: "Unsupported", unavailable: "Not available", unknown: SOURCE_UNKNOWN,
};

export function outputState(block?: { provenance?: unknown; available?: boolean } | null): OutputState {
  const p = block?.provenance;
  if (p === "unsupported" || p === "unavailable" || p === "not_run") return p;
  if (block?.available === false) return "unavailable";
  return p === "physics" || p === "heuristic" ? p : "unknown";
}

export interface RunTicket { id: number; inputs: string; controller: AbortController }

/** Identity is application state only; no inputs or scientific outputs are transformed. */
export function useRunState(inputs: string) {
  const active = useRef<RunTicket | null>(null);
  const sequence = useRef(0);
  const mounted = useRef(true);
  const [settled, setSettled] = useState<{ phase: RunPhase; inputs?: string }>({ phase: "idle" });
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; active.current?.controller.abort(); active.current = null; };
  }, []);
  const isCurrent = useCallback((ticket: RunTicket) => mounted.current && active.current === ticket && !ticket.controller.signal.aborted, []);
  const begin = useCallback(() => {
    active.current?.controller.abort();
    const ticket = { id: ++sequence.current, inputs, controller: new AbortController() };
    active.current = ticket;
    setSettled({ phase: "pending" });
    return ticket;
  }, [inputs]);
  const complete = useCallback((ticket: RunTicket, hasResults = true) => {
    if (!isCurrent(ticket)) return false;
    setSettled({ phase: hasResults ? "completed" : "no_results", inputs: ticket.inputs });
    return true;
  }, [isCurrent]);
  const fail = useCallback((ticket: RunTicket) => {
    if (!isCurrent(ticket)) return false;
    setSettled({ phase: "failed" });
    return true;
  }, [isCurrent]);
  const reset = useCallback(() => {
    active.current?.controller.abort(); active.current = null;
    setSettled({ phase: "idle" });
  }, []);
  const phase: RunPhase = settled.phase === "completed" && settled.inputs !== inputs ? "previous_result" : settled.phase;
  return { phase, begin, complete, fail, reset, isCurrent };
}

export function httpFailure(status: number, message?: string): string {
  const detail = message ? `: ${message}` : "";
  if (status === 401) return `Session expired or not authenticated. Sign in before retrying (HTTP 401)${detail}`;
  if (status === 403) return `Access denied. Your session does not have permission (HTTP 403)${detail}`;
  return `HTTP ${status}${detail}`;
}

/** Construct only at a transport boundary, never around parsing or rendering. */
export class TransportFailure extends Error {
  constructor(error: unknown) {
    super(`Network request failed: ${error instanceof Error ? error.message : "transport unavailable"}`);
  }
}

export function requestFailure(error: unknown): string {
  if (error instanceof TypeError) return `Application error: ${error.message}`;
  return error instanceof Error ? error.message : "Request failed";
}

/** Legacy responses without the array may use global physics for candidate 0 only.
 * Array alignment is structural; it does not prove composition/evaluation identity.
 */
export function candidatePhysics(
  perCandidate: (NormalisedPhysicsResult | null)[] | undefined,
  index: number,
  legacy: NormalisedPhysicsResult | null | undefined,
): NormalisedPhysicsResult | undefined {
  return perCandidate !== undefined ? perCandidate[index] ?? undefined : index === 0 ? legacy ?? undefined : undefined;
}

type DesignResponse = Omit<NormalisedDesignResponse, "physics_per_formulation"> & {
  physics_per_formulation?: (NormalisedPhysicsResult | null)[];
};

const object = (value: unknown): value is Record<string, any> => value !== null && typeof value === "object" && !Array.isArray(value);
const strings = (value: unknown) => Array.isArray(value) && value.every(v => typeof v === "string");
const numberOrNull = (value: unknown) => value === null || (typeof value === "number" && Number.isFinite(value));

// Display-shape checks only: no range checks, inference, coercion or output repair.
type Check = (value: any) => boolean;
const textValue: Check = value => typeof value === "string";
const nonemptyText: Check = value => textValue(value) && value.trim().length > 0;
const numeric: Check = value => typeof value === "number" && Number.isFinite(value);
const booleanValue: Check = value => typeof value === "boolean";
const nullable = (check: Check): Check => value => value === null || check(value);
const array = (check: Check): Check => value => Array.isArray(value) && value.every(check);
const record = (check: Check): Check => value => object(value) && Object.values(value).every(check);
const shape = (fields: Record<string, Check>, required: string[] = []): Check => value =>
  object(value) && required.every(key => Object.hasOwn(value, key)) &&
  Object.entries(fields).every(([key, check]) => !Object.hasOwn(value, key) || check(value[key]));
const fields = (names: string, check: Check): Record<string, Check> =>
  Object.fromEntries(names.split(" ").map(key => [key, check]));
const textOrNull = nullable(textValue);
const numbers = array(numeric);
const pair: Check = value => numbers(value) && value.length === 2;
const numericFields = (names: string) => fields(names, numberOrNull);
const numericRow = (names: string): Check => shape(fields(names, numeric), names.split(" "));
const product = shape({ ...fields("species phase", textValue), ...fields("mol_per_mol mol_per_kg mol_pct mass_pct", numeric) },
  "species phase mol_per_mol mol_per_kg mol_pct mass_pct".split(" "));
const sensitivity = shape({ ...numericFields("impact_j friction_n esd_mj dsc_onset_c shelf_life_years"), ...fields("notes note provenance", textOrNull) });
const composition = shape({ component: nonemptyText, role: textValue, mass_fraction: numeric, cas: textOrNull, notes: textOrNull }, ["component", "role", "mass_fraction"]);
const formulation = shape({
  label: nonemptyText, composition: value => array(composition)(value) && value.length > 0,
  ...fields("grain_geometry manufacturing_considerations regulatory_notes", textOrNull),
  predicted_performance: value => object(value) && Object.entries(value).every(([key, v]) => key === "confidence" ? textValue(v) : numberOrNull(v)),
  sensitivity,
  stability: shape({ ...numericFields("thermal_onset_c shelf_life_years"), ...fields("storage_conditions degradation_notes", textOrNull) }),
  literature_basis: shape({ confidence: textValue, key_references: array(shape({ citation: textValue, doi: textOrNull, relevance: textValue }, ["citation", "relevance"])) }),
}, ["label", "composition"]);
const regression = shape({ ...numericFields("a n r2"), ...fields("law_form provenance", textValue), reference: textOrNull, adjustment_notes: strings });
const details = shape({
  regression_coefficients: regression,
  ...fields("ib_assumptions citations", strings),
  thermochem_validation_warnings: nullable(strings),
  ...fields("thermochem_provenance thermochem_note detected_propellant_class", textOrNull),
  ...numericFields("charge_mass_g chamber_pressure_mpa"),
  correction_breakdown: nullable(record(numberOrNull)),
  ib_time_series: shape(fields("time_s pressure_mpa velocity_m_s position_m", numbers)),
  rocket_time_series: shape({ ...fields("t_ms pc_mpa thrust_n", numbers), ...numericFields("peak_thrust_n total_impulse_ns burn_time_s") }),
});
const grain = shape({
  points: array(shape({ web_fraction: numeric, Ab_cm2: numeric, Kn: numberOrNull }, ["web_fraction", "Ab_cm2", "Kn"])),
  ...fields("burn_classification geometry_type provenance", textValue),
  ...numericFields("web_thickness_mm Ab_initial_cm2 Ab_final_cm2 Kn_initial Kn_final throat_area_cm2 outer_diameter_mm port_diameter_mm segment_length_mm n_segments n_fins n_star_points"), auto_sized: booleanValue,
  // Required by the backend GrainProfile and the retained summary formatters.
  ...fields("web_thickness_mm Ab_initial_cm2 Ab_final_cm2", numeric),
}, ["points", "burn_classification", "geometry_type", "web_thickness_mm", "Ab_initial_cm2", "Ab_final_cm2"]);
const onset = shape({ temp_c: numeric, duration_s: numeric, duration_human: textValue }, ["temp_c", "duration_s", "duration_human"]);
const kinetics = shape({
  ...numericFields("ea_kj_mol ln_a_s dH_decomp_J_g dsc_onset_c dsc_onset_weighted_c critical_storage_temp_c n_components_matched n_components_total"),
  ...fields("controlling_component provenance note", textOrNull), references: strings, time_to_onset: array(onset),
});
const ageing = shape({
  ...fields("stabiliser_detected is_composite", booleanValue),
  ...fields("stabiliser_name provenance note mode debonding_risk composite_note", textOrNull),
  ...numericFields("stabiliser_mass_fraction service_life_years service_life_years_50c service_life_years_40c mission_profile_service_life_years mission_profile_effective_temp_c tg_initial_c max_service_temp_c max_storage_rh_pct"),
  ...fields("references composite_references", strings),
  curves: array(shape({ temp_c: numeric, service_life_years: numeric, curve: array(numericRow("year stabiliser_pct")) }, ["temp_c", "service_life_years", "curve"])),
  mission_profile_monthly_temps: nullable(numbers), composite_shelf_life_range_years: nullable(pair),
  temp_vs_life_curve: nullable(array(numericRow("temp_c service_life_years"))),
  tg_shift_curve: nullable(array(numericRow("year tg_c"))), modulus_degradation_curve: nullable(array(numericRow("year modulus_pct"))),
  stabiliser_components: nullable(array(shape({ name: textValue, mass_fraction: numeric }, ["name", "mass_fraction"]))),
});
const jwl = shape({
  ...fields("A B R1 R2 omega E0 rho0 jwl_coverage_frac", numeric), source: textValue,
  ingredient_coverage: array(shape({ name: textValue, mass_fraction: numeric, has_jwl: booleanValue, is_detonating: booleanValue,
    ...fields("source role", textValue), user_jwl: nullable(record(numeric)), db_jwl: nullable(record(numeric)) }, ["name", "mass_fraction", "has_jwl"])),
}, "A B R1 R2 omega E0 rho0 jwl_coverage_frac".split(" "));
const detonation = shape({
  ...numericFields("initial_temp_c D_m_per_s P_GPa rho_charge_g_cm3 tnt_equiv_pct explosive_mass_frac phi N_blend M_blend Q_blend_cal_g n_det_components t_cj_k gurney_velocity_km_s gurney_energy_kJ_g u_p_m_per_s c_J_m_per_s rho_products_g_cm3 V_products_cm3_g gamma_CJ gas_volume_STP_dm3_kg oxygen_balance_pct compression_energy_kJ_kg heat_of_detonation_kJ_kg internal_energy_kJ_kg moles_gas_mol_mol_em moles_condensed_mol_mol_em mean_mw_gas_g_mol mean_mw_condensed_g_mol mean_mw_all_g_mol entropy_kJ_kg_K molar_mass_g_mol ef_kJ_kg hf_kJ_kg"),
  ...fields("notes provenance brutto_formula", textOrNull), references: strings,
  ...fields("excluded_products detonation_notes detonation_warnings", nullable(strings)),
  jwl: nullable(jwl), detonation_products: nullable(array(product)),
  ...fields("D_m_per_s P_GPa rho_charge_g_cm3 tnt_equiv_pct explosive_mass_frac", numeric),
  eos_notes: nullable(shape({
    ...fields("equation_of_state constant_set covolume_set activity_model activity_model_desc", textValue),
    ...fields("alpha beta kappa theta conc_threshold negligible_sum condensed_correction conv_tolerance", numeric), temperature_corrections: strings,
  }, "equation_of_state constant_set covolume_set activity_model activity_model_desc alpha beta kappa theta conc_threshold negligible_sum condensed_correction conv_tolerance temperature_corrections".split(" "))),
  hugoniot_table: nullable(array(shape({ ...fields("v_rel V_cm3_g P_GPa U_s_m_s U_p_m_s E_kJ_kg T_K", numeric), is_cj: booleanValue }, "v_rel V_cm3_g P_GPa U_s_m_s U_p_m_s E_kJ_kg T_K is_cj".split(" ")))),
  isentrope_table: nullable(array(shape({ ...fields("v_rel V_cm3_g P_GPa T_K", numeric), is_cj: booleanValue }, "v_rel V_cm3_g P_GPa T_K is_cj".split(" ")))),
}, "D_m_per_s P_GPa rho_charge_g_cm3 tnt_equiv_pct explosive_mass_frac".split(" "));
const physicsObject = shape({
  ...fields("name platform objective propellant_class", textValue), physics_confidence: numeric,
  top_metrics: record(numberOrNull), sensitivity,
  provenance_tags: array(shape(fields("metric source label color", textValue), ["metric", "source", "label", "color"])),
  solverBlocks: nullable(record(shape({ available: booleanValue, provenance: textValue, validInRange: booleanValue,
    notRunReason: textValue, validityNotes: strings, metrics: record(value => value === null || ["string", "number", "boolean"].includes(typeof value)), curves: object }))),
  details, grain_profile: nullable(grain),
  reference_law: nullable(shape({ a: numeric, n: numeric, label: textValue, ...numericFields("pressure_min_mpa pressure_max_mpa"), citation: textOrNull }, ["a", "n", "label"])),
  isp_of_curve: nullable(shape({ curve: array(numericRow("of_ratio isp_s")), ...numericFields("current_of optimal_of optimal_isp_s"),
    ...fields("provenance note propellant_class", textOrNull), of_range: nullable(pair) }, ["curve"])),
  isp_eps_sweep: nullable(shape({ curve: array(numericRow("eps isp_delivered_s")), ...numericFields("current_eps current_isp_s"), provenance: textValue }, ["curve"])),
  detonation: nullable(detonation), ageing: nullable(ageing), kinetics: nullable(kinetics),
  nozzle_stations: nullable(shape({
    ...fields("chamber throat exit performance", record(numberOrNull)),
    ...fields("mole_fractions mole_fractions_chamber mole_fractions_throat mole_fractions_exit", record(numeric)),
    ...fields("provenance note report_text", textOrNull),
  }, ["chamber", "throat", "exit", "performance"])),
  products_mole_fractions: nullable(record(numeric)), combustion_products: nullable(array(product)), combustion_excluded_products: nullable(strings),
});
const physicsShape: Check = value => value == null || physicsObject(value);

export function validateDesignResponse(event: Record<string, any>): DesignResponse {
  if (!shape({ formulations: array(formulation), ...fields("platform objective design_summary", textValue),
      ...fields("next_steps safety_warnings recommended_characterisation", strings) }, ["formulations"])(event.result) ||
      !physicsShape(event.physics)) {
    throw new Error("Malformed design response: invalid display data");
  }
  if (Object.hasOwn(event, "physics_per_formulation") &&
      (!array(nullable(physicsObject))(event.physics_per_formulation) ||
       event.physics_per_formulation.length !== event.result.formulations.length)) {
    throw new Error("Malformed design response: invalid candidate evaluation correspondence");
  }
  return event as unknown as DesignResponse;
}

/** Parse framed SSE, requiring both a valid result and the server's completion marker. */
export async function readDesignStream(
  response: Response,
  signal: AbortSignal,
  onEvent: (event: Record<string, any>) => void,
): Promise<DesignResponse> {
  if (!response.body) throw new Error("Missing response stream");
  const reader = response.body.getReader();
  const cancel = () => { void reader.cancel().catch(() => {}); };
  signal.addEventListener("abort", cancel, { once: true });
  const decoder = new TextDecoder();
  let buffer = "", dataLines: string[] = [];
  let result: DesignResponse | null = null;
  try {
    while (true) {
      if (signal.aborted) throw new Error("Request superseded or cancelled");
      const { done, value } = await reader.read().catch(error => { throw new TransportFailure(error); });
      if (signal.aborted) throw new Error("Request superseded or cancelled");
      buffer += done ? decoder.decode() : decoder.decode(value, { stream: true });
      let end: number;
      while ((end = buffer.indexOf("\n")) !== -1) {
        const line = buffer.slice(0, end).replace(/\r$/, "");
        buffer = buffer.slice(end + 1);
        if (line.startsWith("data:")) dataLines.push(line.slice(5).replace(/^ /, ""));
        else if (line === "" && dataLines.length) {
          const raw = dataLines.join("\n"); dataLines = [];
          if (raw === "[DONE]") {
            if (!result) throw new Error("No result received from server");
            return result;
          }
          let event: unknown;
          try { event = JSON.parse(raw); } catch { throw new Error("Malformed SSE response"); }
          if (!object(event) || !["progress", "error", "result"].includes(event.type)) throw new Error("Malformed SSE event");
          if (event.type === "progress" && !shape({ ...fields("stage message", textValue), ...fields("evaluated total", numeric) })(event)) {
            throw new Error("Malformed SSE event: invalid progress data");
          }
          if (event.type === "error" && (!shape({ message: textValue, error: textValue,
              detail: array(shape(fields("compound field message", textValue), ["compound", "field", "message"])) })(event) ||
              (event.error === "CustomJwlValidationError" && !Array.isArray(event.detail)))) {
            throw new Error("Malformed SSE event: invalid error details");
          }
          onEvent(event);
          if (event.type === "error") throw new Error(typeof event.message === "string" ? event.message : "Design request failed");
          if (event.type === "result") {
            if (result) throw new Error("Duplicate final result received");
            result = validateDesignResponse(event);
          }
        } else if (line && !line.startsWith(":") && !/^(event|id|retry):/.test(line)) {
          throw new Error("Malformed SSE framing");
        }
      }
      if (done) throw new Error(result ? "Truncated response stream: completion marker missing" : "Truncated response stream: no final result");
    }
  } finally {
    signal.removeEventListener("abort", cancel);
    cancel();
    reader.releaseLock();
  }
}
