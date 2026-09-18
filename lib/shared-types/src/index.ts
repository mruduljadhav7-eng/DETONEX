export interface ProvenanceTag {
  metric: string;
  source: string;
  label: string;
  color: string;
}

export interface IspOfPoint {
  of_ratio: number;
  isp_s: number;
}

export interface IspOfCurve {
  curve: IspOfPoint[];
  current_of: number | null;
  optimal_of: number | null;
  optimal_isp_s: number | null;
  provenance: string;
  note?: string | null;
  of_range?: [number, number] | null;
  propellant_class?: string | null;
}

export interface IspEpsPoint {
  eps: number;
  isp_delivered_s: number;
}

export interface IspEpsCurve {
  curve: IspEpsPoint[];
  current_eps: number;
  current_isp_s: number | null;
  provenance: string;
}

export interface TimeToOnsetPoint {
  temp_c: number;
  duration_s: number;
  duration_human: string;
}

export interface KineticsResult {
  ea_kj_mol?: number | null;
  ln_a_s?: number | null;
  dH_decomp_J_g?: number | null;
  dsc_onset_c?: number | null;
  dsc_onset_weighted_c?: number | null;
  time_to_onset?: TimeToOnsetPoint[];
  critical_storage_temp_c?: number | null;
  controlling_component?: string | null;
  provenance?: string;
  note?: string | null;
  references?: string[];
  n_components_matched?: number;
  n_components_total?: number;
}

export interface AgeingCurvePoint {
  year: number;
  stabiliser_pct: number;
}

export interface AgeingCurveAtTemp {
  temp_c: number;
  service_life_years: number;
  curve: AgeingCurvePoint[];
}

export interface CompositeTgPoint {
  year: number;
  tg_c: number;
}

export interface CompositeModulusPoint {
  year: number;
  modulus_pct: number;
}

export interface TempVsLifePoint {
  temp_c: number;
  service_life_years: number;
}

export interface AgeingResult {
  stabiliser_detected: boolean;
  stabiliser_name?: string | null;
  stabiliser_mass_fraction?: number;
  service_life_years?: number | null;
  service_life_years_50c?: number | null;
  service_life_years_40c?: number | null;
  curves?: AgeingCurveAtTemp[];
  provenance?: string;
  references?: string[];
  note?: string | null;
  mission_profile_monthly_temps?: number[] | null;
  mission_profile_service_life_years?: number | null;
  mission_profile_effective_temp_c?: number | null;
  mode?: string | null;
  temp_vs_life_curve?: TempVsLifePoint[] | null;
  is_composite?: boolean;
  composite_shelf_life_range_years?: [number, number] | null;
  tg_initial_c?: number | null;
  tg_shift_curve?: CompositeTgPoint[] | null;
  modulus_degradation_curve?: CompositeModulusPoint[] | null;
  debonding_risk?: "low" | "moderate" | "high" | null;
  max_service_temp_c?: number | null;
  max_storage_rh_pct?: number | null;
  composite_note?: string | null;
  composite_references?: string[];
  stabiliser_components?: Array<{ name: string; mass_fraction: number }> | null;
}

export interface JWLIngredientCoverage {
  name: string;
  mass_fraction: number;
  has_jwl: boolean;
  source?: "user" | "database" | "no_data" | "not_applicable";
  is_detonating?: boolean;
  role?: string;
  user_jwl?: Record<string, number>;
  db_jwl?: Record<string, number>;
}

export interface JWLResult {
  A: number;
  B: number;
  R1: number;
  R2: number;
  omega: number;
  E0: number;
  rho0: number;
  jwl_coverage_frac: number;
  source?: string;
  ingredient_coverage?: JWLIngredientCoverage[];
}

export interface ProductEntry {
  species: string;
  phase: "gas" | "condensed";
  mol_per_mol: number;
  mol_per_kg: number;
  mol_pct: number;
  mass_pct: number;
}

export interface EosNotes {
  equation_of_state: string;
  constant_set: string;
  alpha: number;
  beta: number;
  kappa: number;
  theta: number;
  covolume_set: string;
  temperature_corrections: string[];
  activity_model: string;
  activity_model_desc: string;
  conc_threshold: number;
  negligible_sum: number;
  condensed_correction: number;
  conv_tolerance: number;
}

export interface HugoniotRow {
  v_rel: number;
  V_cm3_g: number;
  P_GPa: number;
  U_s_m_s: number;
  U_p_m_s: number;
  E_kJ_kg: number;
  T_K: number;
  is_cj: boolean;
}

export interface IsentropeRow {
  v_rel: number;
  V_cm3_g: number;
  P_GPa: number;
  T_K: number;
  is_cj: boolean;
}

export interface DetonationResult {
  /** Returned initial charge temperature; does not establish submitted-input provenance. */
  initial_temp_c?: number | null;
  D_m_per_s: number;
  P_GPa: number;
  rho_charge_g_cm3: number;
  tnt_equiv_pct: number;
  explosive_mass_frac: number;
  phi?: number | null;
  N_blend?: number | null;
  M_blend?: number | null;
  Q_blend_cal_g?: number | null;
  n_det_components?: number;
  notes?: string | null;
  provenance?: string;
  references?: string[];
  jwl?: JWLResult | null;
  detonation_products?: ProductEntry[] | null;
  excluded_products?: string[] | null;
  t_cj_k?: number | null;
  // Non-alarming informational notes (e.g. a documented default nitration
  // grade assumed for a bare/ungraded component name). Distinct from
  // detonation_warnings: presence here does NOT indicate a partial result.
  detonation_notes?: string[] | null;
  // ── Gurney metal-driving energy ──────────────────────────────────────────
  gurney_velocity_km_s?: number | null;
  gurney_energy_kJ_g?: number | null;
  // ── Secondary CJ parameters (Rankine-Hugoniot) ──────────────────────────
  u_p_m_per_s?: number | null;
  c_J_m_per_s?: number | null;
  rho_products_g_cm3?: number | null;
  V_products_cm3_g?: number | null;
  gamma_CJ?: number | null;
  gas_volume_STP_dm3_kg?: number | null;
  oxygen_balance_pct?: number | null;
  compression_energy_kJ_kg?: number | null;
  heat_of_detonation_kJ_kg?: number | null;
  internal_energy_kJ_kg?: number | null;
  // ── Product distribution ────────────────────────────────────────────────
  moles_gas_mol_mol_em?: number | null;
  moles_condensed_mol_mol_em?: number | null;
  mean_mw_gas_g_mol?: number | null;
  mean_mw_condensed_g_mol?: number | null;
  mean_mw_all_g_mol?: number | null;
  entropy_kJ_kg_K?: number | null;
  // ── Reactant input echo ─────────────────────────────────────────────────
  brutto_formula?: string | null;
  molar_mass_g_mol?: number | null;
  ef_kJ_kg?: number | null;
  hf_kJ_kg?: number | null;
  // ── EOS calculation notes ────────────────────────────────────────────────
  eos_notes?: EosNotes | null;
  // ── Hugoniot and isentrope tables ────────────────────────────────────────
  hugoniot_table?: HugoniotRow[] | null;
  isentrope_table?: IsentropeRow[] | null;
  // ── Non-fatal computation warnings ──────────────────────────────────────
  detonation_warnings?: string[] | null;
}

export interface GrainProfilePoint {
  web_fraction: number;
  Ab_cm2: number;
  Kn: number | null;
}

export interface GrainProfile {
  points: GrainProfilePoint[];
  burn_classification: string;
  web_thickness_mm: number;
  Ab_initial_cm2: number;
  Ab_final_cm2: number;
  Kn_initial: number | null;
  Kn_final: number | null;
  throat_area_cm2: number | null;
  geometry_type: string;
  provenance: string;
  outer_diameter_mm?: number | null;
  port_diameter_mm?: number | null;
  segment_length_mm?: number | null;
  n_segments?: number | null;
  n_fins?: number | null;
  n_star_points?: number | null;
  auto_sized?: boolean;
}

export interface NozzleStation {
  P_MPa?: number | null;
  T_K?: number | null;
  rho_kg_m3?: number | null;
  h_kJ_kg?: number | null;
  u_kJ_kg?: number | null;
  g_kJ_kg?: number | null;
  s_kJ_kgK?: number | null;
  MW?: number | null;
  Cp_kJ_kgK?: number | null;
  gamma?: number | null;
  sonic_vel_m_s?: number | null;
  mach?: number | null;
  mu_Pa_s?: number | null;
  k_W_mK?: number | null;
  Pr?: number | null;
  dlnV_dlnP?: number | null;
  dlnV_dlnT?: number | null;
}

export interface NozzlePerformance {
  c_star_m_s?: number | null;
  CF_vac?: number | null;
  CF_sl?: number | null;
  Isp_vac_s?: number | null;
  Isp_sl_s?: number | null;
  ve_vac_m_s?: number | null;
  Pc_over_Pe?: number | null;
  expansion_ratio?: number | null;
}

export interface NozzleStations {
  chamber: NozzleStation;
  throat: NozzleStation;
  exit: NozzleStation;
  performance: NozzlePerformance;
  mole_fractions?: Record<string, number>;          // exit-plane (backward compat)
  mole_fractions_chamber?: Record<string, number>;
  mole_fractions_throat?: Record<string, number>;
  mole_fractions_exit?: Record<string, number>;
  provenance?: string;
  note?: string | null;
  report_text?: string | null;
}

export interface FormulationCompositionEntry {
  component: string;
  cas?: string | null;
  role: string;
  mass_fraction: number;
  notes?: string | null;
}

export interface FormulationPredictedPerformance {
  specific_impulse_s?: number | null;
  c_star_m_s?: number | null;
  burning_rate_mm_s?: number | null;
  reference_pressure_mpa?: number | null;
  pressure_exponent_n?: number | null;
  flame_temperature_k?: number | null;
  density_g_cm3?: number | null;
  peak_chamber_pressure_mpa?: number | null;
  muzzle_velocity_m_s?: number | null;
  burn_time_s?: number | null;
  peak_thrust_n?: number | null;
  total_impulse_ns?: number | null;
  confidence?: string;
}

export interface FormulationSensitivity {
  impact_j?: number | null;
  friction_n?: number | null;
  esd_mj?: number | null;
  notes?: string | null;
}

export interface FormulationStability {
  thermal_onset_c?: number | null;
  shelf_life_years?: number | null;
  storage_conditions?: string | null;
  degradation_notes?: string | null;
}

export interface FormulationLiteratureBasis {
  confidence?: string;
  key_references?: Array<{ citation: string; doi?: string | null; relevance: string }>;
}

export interface DesignFormulation {
  label?: string;
  composition?: FormulationCompositionEntry[];
  grain_geometry?: string | null;
  predicted_performance?: FormulationPredictedPerformance;
  sensitivity?: FormulationSensitivity;
  stability?: FormulationStability;
  manufacturing_considerations?: string | null;
  regulatory_notes?: string | null;
  literature_basis?: FormulationLiteratureBasis;
}

export interface DesignRunResult {
  formulations?: DesignFormulation[];
  [key: string]: unknown;
}

export interface DesignUsageStats {
  prompt_tokens?: number | null;
  completion_tokens?: number | null;
  total_tokens?: number | null;
}

export interface NormalisedDesignResponse {
  result: DesignRunResult;
  usage?: DesignUsageStats | null;
  physics: NormalisedPhysicsResult | null;
  physics_per_formulation: (NormalisedPhysicsResult | null)[];
}

export type SolverProvenance = "physics" | "heuristic" | "not_run";

export interface SolverBlock {
  available: boolean;
  provenance: SolverProvenance;
  validInRange?: boolean;
  validityNotes?: string[];
  notRunReason?: string;
  metrics: Record<string, number | string | boolean | null>;
  curves?: Record<string, unknown>;
}

export interface SolverBlocks {
  rocketPerformance: SolverBlock;
  interiorBallistics: SolverBlock;
  detonation: SolverBlock;
  stability: SolverBlock;
  sensitivity: SolverBlock;
}

export interface NormalisedPhysicsResult {
  name?: string;
  platform?: string;
  objective?: string;
  propellant_class?: string;
  physics_confidence?: number;

  top_metrics?: Record<string, number | null> & {
    specific_impulse_s?: number | null;
    isp_delivered_s?: number | null;
    isp_sl_s?: number | null;
    isp_sl_altitude_km?: number | null;
    isp_sl_ambient_pa?: number | null;
    c_star_m_s?: number | null;
    flame_temperature_k?: number | null;
    density_g_cm3?: number | null;
    burning_rate_mm_s?: number | null;
    reference_pressure_mpa?: number | null;
    pressure_exponent_n?: number | null;
    peak_chamber_pressure_mpa?: number | null;
    muzzle_velocity_m_s?: number | null;
    burn_time_s?: number | null;
  };

  sensitivity?: {
    impact_j?: number | null;
    friction_n?: number | null;
    esd_mj?: number | null;
    dsc_onset_c?: number | null;
    shelf_life_years?: number | null;
    provenance?: string;
    note?: string | null;
  };

  provenance_tags?: ProvenanceTag[];

  details?: {
    regression_coefficients?: {
      a?: number;
      n?: number;
      r2?: number | null;
      law_form?: string;
      reference?: string;
      provenance?: string;
      adjustment_notes?: string[];
    };
    ib_assumptions?: string[];
    thermochem_provenance?: string | null;
    thermochem_note?: string | null;
    thermochem_validation_warnings?: string[] | null;
    detected_propellant_class?: string | null;
    citations?: string[];
    charge_mass_g?: number | null;
    chamber_pressure_mpa?: number | null;
    correction_breakdown?: {
      combustion_efficiency_loss_pct?: number;
      two_phase_drag_loss_pct?: number;
      divergence_loss_pct?: number;
      heat_loss_pct?: number;
      combustion_efficiency?: number;
      nozzle_expansion_ratio?: number;
      total_loss_pct?: number;
      delta_isp_s?: number;
    } | null;
    ib_time_series?: {
      time_s?: number[];
      pressure_mpa?: number[];
      velocity_m_s?: number[];
      position_m?: number[];
    };
    rocket_time_series?: {
      t_ms?: number[];
      pc_mpa?: number[];
      thrust_n?: number[];
      peak_thrust_n?: number | null;
      total_impulse_ns?: number | null;
      burn_time_s?: number | null;
    };
  };

  grain_profile?: GrainProfile | null;
  reference_law?: {
    a: number;
    n: number;
    label: string;
    pressure_min_mpa?: number | null;
    pressure_max_mpa?: number | null;
    citation?: string | null;
  } | null;
  isp_of_curve?: IspOfCurve | null;
  isp_eps_sweep?: IspEpsCurve | null;
  detonation?: DetonationResult | null;
  ageing?: AgeingResult | null;
  kinetics?: KineticsResult | null;
  nozzle_stations?: NozzleStations | null;
  solverBlocks?: SolverBlocks | null;
  products_mole_fractions?: Record<string, number> | null;
  combustion_products?: ProductEntry[] | null;
  combustion_excluded_products?: string[] | null;
}
