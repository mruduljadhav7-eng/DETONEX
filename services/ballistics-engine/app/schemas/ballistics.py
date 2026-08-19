"""
Pydantic request/response schemas for the Ballistics Engine API.
"""

from __future__ import annotations

import datetime
from typing import Any, Literal, Optional

from pydantic import BaseModel, Field, field_validator


class ComponentInput(BaseModel):
    component: str = Field(..., description="Component name (IUPAC or trade name)")
    role: str = Field(..., description="Functional role in the formulation")
    mass_fraction: float = Field(..., ge=0.0, le=1.0, description="Mass fraction 0-1")
    cas: str | None = None
    notes: str | None = None


class DataPoint(BaseModel):
    pressure_mpa: float = Field(..., gt=0, description="Chamber pressure (MPa)")
    burn_rate_mm_s: float = Field(..., gt=0, description="Burn rate (mm/s)")


class GunParams(BaseModel):
    bore_diameter_mm: float = Field(9.0, gt=0, description="Bore diameter (mm)")
    barrel_length_mm: float = Field(450.0, gt=0, description="Barrel length (mm)")
    projectile_mass_g: float = Field(8.0, gt=0, description="Projectile mass (g)")
    initial_volume_cm3: float = Field(5.0, gt=0, description="Initial chamber volume (cm³)")
    friction_coeff: float = Field(0.02, ge=0.0, le=0.20, description="Gas friction factor")


class FitRegressionRequest(BaseModel):
    name: str = Field(..., description="Propellant name")
    propellant_class: str = Field("composite", description="ap_htpb_composite | nc_ng_double_base | ...")
    platform: str = Field("small_arms", description="Platform type")
    reference: str | None = Field(None, description="Literature reference for the data")
    data_points: list[DataPoint] = Field(..., min_length=2, description="P/r data pairs")
    dry_run: bool = Field(False, description="If true, compute the fit but do not persist to the database")


class GrainGeometryInput(BaseModel):
    geometry_type: Literal["bates", "cylindrical_core", "finocyl", "star", "end_burning"] = Field(
        "bates",
        description=(
            "Grain geometry: "
            "bates (multi-segment, bore+end burning, neutral), "
            "cylindrical_core (tube, bore only, inhibited ends, progressive), "
            "finocyl (fins+cylinder, progressive-neutral), "
            "star (wagon-wheel port, quasi-neutral), "
            "end_burning (cigarette, constant thrust)"
        ),
    )
    outer_diameter_mm: float = Field(50.0, gt=0, description="Grain outer diameter (mm)")
    port_diameter_mm: float = Field(25.0, gt=0, description="Core / port diameter (mm)")
    segment_length_mm: float = Field(200.0, gt=0, description="Segment length (mm)")
    n_segments: int = Field(4, ge=1, le=20, description="Number of grain segments")
    n_fins: int = Field(6, ge=3, le=12, description="Number of fins (finocyl only)")
    n_star_points: int = Field(5, ge=3, le=12, description="Number of star points (star only)")
    star_half_angle_deg: float = Field(
        30.0, ge=5.0, le=75.0,
        description="Half-angle α of each star fin tip in degrees (star only, default 30°)",
    )


class MotorParams(BaseModel):
    """
    Motor-level parameters for the solid rocket motor simulation.

    Groups the grain geometry selection with the propellant mass so that the
    Interior Ballistics solver always receives a consistent set of inputs.
    When forwarded from the frontend, `grain_geometry` carries the user's
    dimension choices and `propellant_mass_kg` replaces the hardcoded 1 kg default.
    """
    propellant_mass_kg: float = Field(
        1.0, gt=0, description="Total propellant grain mass (kg)"
    )
    grain_geometry: GrainGeometryInput | None = Field(
        None,
        description="Grain geometry and dimensions; None → default BATES auto-sizing",
    )


class GrainProfilePoint(BaseModel):
    web_fraction: float
    Ab_cm2: float
    Kn: float | None = None


class GrainProfile(BaseModel):
    points: list[GrainProfilePoint]
    burn_classification: str
    web_thickness_mm: float
    Ab_initial_cm2: float
    Ab_final_cm2: float
    Kn_initial: float | None = None
    Kn_final: float | None = None
    throat_area_cm2: float | None = None
    geometry_type: str
    provenance: str = "analytical_burnback"
    outer_diameter_mm: float | None = None
    port_diameter_mm: float | None = None
    segment_length_mm: float | None = None
    n_segments: int | None = None
    auto_sized: bool = False


class EvaluateRequest(BaseModel):
    name: str = Field(..., description="Propellant name / label")
    platform: str = Field(..., description="small_arms | artillery | rocket | missile | mortar | ...")
    objective: str = Field(..., description="Design objective")
    propellant_class: str = Field("composite", description="ap_htpb_composite | nc_ng_double_base")
    components: list[ComponentInput] = Field(..., min_length=1, description="Formulation components")
    chamber_pressure_mpa: float = Field(7.0, gt=0, description="Chamber pressure (MPa)")
    gun_params: GunParams | None = Field(None, description="Gun geometry (for ballistic platforms)")
    charge_mass_g: float | None = Field(None, gt=0, description="Propellant charge mass (g)")
    include_time_series: bool = Field(False, description="Include full time-series arrays in response")
    storage_temp_c: float = Field(25.0, description="Nominal storage temperature for shelf-life summary (°C)")
    grain_geometry: GrainGeometryInput | None = Field(
        None,
        description="Grain geometry for burn-back model (rocket / missile platforms only). "
        "Prefer motor_params.grain_geometry when sending motor_params.",
    )
    motor_params: MotorParams | None = Field(
        None,
        description=(
            "Motor parameters (grain geometry + propellant mass) for rocket / missile platforms. "
            "When provided, takes precedence over the top-level grain_geometry and charge_mass_g fields."
        ),
    )
    nozzle_expansion_ratio: float | None = Field(
        10.0,
        gt=0,
        description="Nozzle area expansion ratio Ae/At (default 10). Used to compute"
        " divergence loss in the non-equilibrium Isp correction model.",
    )
    altitude_km: float = Field(
        0.0,
        ge=0.0,
        le=80.0,
        description=(
            "Altitude above mean sea level (km) at which to compute ambient Isp. "
            "0 = sea level (ISA P = 101.325 kPa). Only meaningful for rocket / missile platforms."
        ),
    )
    of_min: float | None = Field(
        None,
        gt=0,
        description="Minimum O/F ratio for the Isp sweep. None → auto-selected from propellant class.",
    )
    of_max: float | None = Field(
        None,
        gt=0,
        description="Maximum O/F ratio for the Isp sweep. None → auto-selected from propellant class.",
    )
    custom_jwl: dict[str, dict[str, float]] | None = Field(
        None,
        description=(
            "Per-compound JWL parameter overrides for compounds not in the built-in database. "
            "Keys are compound names (case-insensitive); values must contain A, B, R1, R2, omega, E0, rho0. "
            "Overrides take priority over the built-in _JWL_PARAMS database and are flagged "
            "source='user' in the JWLResult response. Use for proprietary or developmental "
            "explosives where Hugoniot-derived fits are available but unpublished."
        ),
    )
    initial_temp_c: float = Field(
        25.0,
        ge=-80.0,
        le=100.0,
        description=(
            "Initial (storage/deployment) temperature of the formulation (°C). "
            "Default 25 °C (standard laboratory reference). Valid range: −80 to +100 °C. "
            "Affects CJ detonation velocity and pressure via two corrections: "
            "(1) density ρ(T) = ρ_TMD × (1 − 2×10⁻⁴ × ΔT) and "
            "(2) heat of detonation Q(T) = Q₀ + 1.05×ΔT kJ/kg."
        ),
    )

    @field_validator("custom_jwl")
    @classmethod
    def validate_custom_jwl_ranges(
        cls, v: dict[str, dict[str, float]] | None
    ) -> dict[str, dict[str, float]] | None:
        if v is None:
            return v

        _REQUIRED: frozenset[str] = frozenset({"A", "B", "R1", "R2", "omega", "E0", "rho0"})
        _RANGES: dict[str, tuple[float, float]] = {
            "A":     (100.0,  3000.0),
            "B":     (0.5,    200.0),
            "R1":    (2.0,    8.0),
            "R2":    (0.5,    4.0),
            "omega": (0.1,    1.0),
            "E0":    (1.0,    50.0),
            "rho0":  (0.5,    4.0),
        }
        _UNITS: dict[str, str] = {
            "A": "GPa", "B": "GPa", "R1": "—", "R2": "—",
            "omega": "—", "E0": "GJ/m³", "rho0": "g/cm³",
        }

        errors: list[str] = []
        for compound, params in v.items():
            missing = _REQUIRED - set(params.keys())
            if missing:
                errors.append(
                    f"'{compound}': missing required JWL key(s): {', '.join(sorted(missing))}"
                )
            for key, (lo, hi) in _RANGES.items():
                val = params.get(key)
                if val is None:
                    continue
                if not (lo <= val <= hi):
                    unit = _UNITS.get(key, "")
                    errors.append(
                        f"'{compound}': {key}={val} {unit} is outside the physically "
                        f"plausible range [{lo}\u2013{hi} {unit}]".strip()
                    )

            r1 = params.get("R1")
            r2 = params.get("R2")
            if r1 is not None and r2 is not None and r2 >= r1:
                errors.append(
                    f"'{compound}': R2={r2} must be strictly less than R1={r1} "
                    f"(JWL EOS requires R\u2082 < R\u2081)"
                )

        if errors:
            raise ValueError(
                "Custom JWL validation failed — " + "; ".join(errors)
            )
        return v


class EvaluateSweepRequest(BaseModel):
    """Request body for the /evaluate/sweep streaming endpoint."""

    name: str = Field(..., description="Propellant name / label")
    platform: str = Field(..., description="Platform type (rocket, missile, …)")
    objective: str = Field("performance", description="Design objective")
    propellant_class: str = Field("composite", description="Propellant class")
    components: list[ComponentInput] = Field(..., min_length=1)
    chamber_pressure_mpa: float = Field(7.0, gt=0, description="Fixed chamber pressure (MPa) — swept when sweep_axis='pc'")
    nozzle_expansion_ratio: float = Field(10.0, gt=0, description="Fixed nozzle expansion ratio — swept when sweep_axis='eps'")
    sweep_axis: Literal["pc", "eps"] = Field("eps", description="Parameter to sweep: 'pc' (0.5–20 MPa) or 'eps' (2–200)")
    n_points: int = Field(15, ge=3, le=30, description="Number of sweep points on a logarithmic scale")


class RegressionResult(BaseModel):
    a: float
    n: float
    r2: float | None = None
    law_form: str
    reference: str | None = None
    provenance: str = "regression_fit"
    adjustment_notes: list[str] = Field(default_factory=list)


class IspCorrectionBreakdown(BaseModel):
    """Per-mechanism Isp loss breakdown from non-equilibrium nozzle corrections."""
    combustion_efficiency_loss_pct: float | None = None
    two_phase_drag_loss_pct: float | None = None
    divergence_loss_pct: float | None = None
    heat_loss_pct: float | None = None
    combustion_efficiency: float | None = None
    nozzle_expansion_ratio: float | None = None
    total_loss_pct: float | None = None
    delta_isp_s: float | None = None


class ProductEntry(BaseModel):
    """One row in an EXPLO5-style product distribution table."""
    species: str = Field(..., description="Product species name")
    phase: str = Field("gas", description="'gas' or 'condensed'")
    mol_per_mol: float = Field(0.0, description="mol of product per mol of explosive")
    mol_per_kg: float = Field(0.0, description="mol of product per kg of explosive")
    mol_pct: float = Field(0.0, description="Mole % (gas-phase basis; 0 for condensed)")
    mass_pct: float = Field(0.0, description="Mass % of product in total products")


class ThermochemResult(BaseModel):
    Isp_s: float | None = None
    c_star_m_s: float | None = None
    T_flame_K: float | None = None
    density_g_cm3: float | None = None
    provenance: str
    note: str | None = None
    isp_delivered_s: float | None = None
    correction_breakdown: IspCorrectionBreakdown | None = None
    validation_warnings: list[str] = []
    products_mole_fractions: dict[str, float] = {}
    combustion_products: list[ProductEntry] = []
    combustion_excluded_products: list[str] = []


class IBResult(BaseModel):
    peak_pressure_mpa: float | None = None
    muzzle_velocity_m_s: float | None = None
    burn_time_s: float | None = None
    time_s: list[float] = []
    pressure_mpa: list[float] = []
    velocity_m_s: list[float] = []
    position_m: list[float] = []
    # Rocket motor time-series fields
    t_ms: list[float] = []
    thrust_n: list[float] = []
    total_impulse_ns: float | None = None
    peak_thrust_n: float | None = None
    provenance: str
    assumptions: list[str] = []
    error: str | None = None


class SensitivityResult(BaseModel):
    impact_j: float | None = None
    friction_n: float | None = None
    esd_mj: float | None = None
    dsc_onset_c: float | None = None
    shelf_life_years: float | None = None
    provenance: str = "open_literature_heuristic"
    note: str | None = None


class TimeToOnsetPoint(BaseModel):
    temp_c: float
    duration_s: float
    duration_human: str


class KineticsResult(BaseModel):
    ea_kj_mol: float | None = None
    ln_a_s: float | None = None
    dH_decomp_J_g: float | None = None
    dsc_onset_c: float | None = None
    dsc_onset_weighted_c: float | None = None
    time_to_onset: list[TimeToOnsetPoint] = []
    critical_storage_temp_c: float | None = Field(
        None,
        description=(
            "Temperature (°C) at which the isothermal time constant τ drops below "
            "30 days (2 592 000 s). Blends stored above this temperature are "
            "considered at elevated risk of premature decomposition onset. "
            "Screening guide only — mandatory DSC testing required."
        ),
    )
    controlling_component: str | None = None
    provenance: str = "arrhenius_open_literature"
    note: str | None = None
    references: list[str] = []
    n_components_matched: int = 0
    n_components_total: int = 0


class AgeingCurvePoint(BaseModel):
    year: float
    stabiliser_pct: float


class AgeingCurveAtTemp(BaseModel):
    temp_c: float
    service_life_years: float
    curve: list[AgeingCurvePoint] = []


class CompositeTgPoint(BaseModel):
    year: int
    tg_c: float


class CompositeModulusPoint(BaseModel):
    year: int
    modulus_pct: float


class TempVsLifePoint(BaseModel):
    temp_c: float
    service_life_years: float


class StabiliserComponent(BaseModel):
    name: str
    mass_fraction: float


class AgeingResult(BaseModel):
    stabiliser_detected: bool
    stabiliser_name: str | None = None
    stabiliser_mass_fraction: float = 0.0
    stabiliser_components: list[StabiliserComponent] = []
    storage_temp_c: float = 25.0
    service_life_years: float | None = None
    service_life_years_50c: float | None = None
    service_life_years_40c: float | None = None
    curves: list[AgeingCurveAtTemp] = []
    provenance: str = "arrhenius_open_literature"
    references: list[str] = []
    note: str | None = None
    mission_profile_monthly_temps: list[float] | None = None
    mission_profile_service_life_years: float | None = None
    mission_profile_effective_temp_c: float | None = None
    # Ageing model path identifier
    mode: str = Field(
        "none",
        description=(
            "Ageing model path: "
            "stabiliser_depletion | composite_binder | fallback_kinetics | none"
        ),
    )
    # Temperature vs service-life curve (stabiliser depletion path)
    temp_vs_life_curve: list[TempVsLifePoint] | None = None
    # Composite propellant binder ageing fields
    is_composite: bool = False
    composite_shelf_life_range_years: list[float] | None = None
    tg_initial_c: float | None = None
    tg_shift_curve: list[CompositeTgPoint] | None = None
    modulus_degradation_curve: list[CompositeModulusPoint] | None = None
    debonding_risk: str | None = None
    max_service_temp_c: float | None = None
    max_storage_rh_pct: float | None = None
    composite_note: str | None = None
    composite_references: list[str] = []


class ProvenanceTag(BaseModel):
    metric: str
    source: str
    label: str
    color: str


class IspOfPoint(BaseModel):
    of_ratio: float
    isp_s: float


class IspOfCurve(BaseModel):
    curve: list[IspOfPoint] = []
    current_of: float | None = None
    optimal_of: float | None = None
    optimal_isp_s: float | None = None
    provenance: str = "unavailable"
    note: str | None = None
    of_range: list[float] | None = None
    propellant_class: str | None = None


class IspEpsPoint(BaseModel):
    eps: float
    isp_delivered_s: float


class IspEpsCurve(BaseModel):
    curve: list[IspEpsPoint] = []
    current_eps: float = 10.0
    current_isp_s: float | None = None
    provenance: str = "correction_factors_literature"


class ReferenceLaw(BaseModel):
    a: float
    n: float
    label: str
    pressure_min_mpa: float | None = None
    pressure_max_mpa: float | None = None
    citation: str | None = None


class SolverBlock(BaseModel):
    available: bool
    provenance: str
    valid_in_range: bool = True
    validity_notes: list[str] = []
    not_run_reason: str | None = None
    metrics: dict[str, Any] = {}
    curves: dict[str, Any] = {}


class SolverBlocks(BaseModel):
    rocket_performance: SolverBlock
    interior_ballistics: SolverBlock
    detonation: SolverBlock
    stability: SolverBlock
    sensitivity: SolverBlock


class JWLIngredientCoverage(BaseModel):
    """Per-ingredient JWL database coverage entry."""
    name: str = Field(..., description="Ingredient name as resolved by the engine")
    mass_fraction: float = Field(..., description="Blend-normalised mass fraction (0–1)")
    has_jwl: bool = Field(..., description="True if JWL parameters were found for this ingredient")
    source: str = Field(
        "database",
        description=(
            "Parameter provenance for this ingredient: 'user' if a caller-supplied override "
            "was used, 'database' if the built-in JWL database was used, "
            "'no_data' if no JWL parameters were available for this ingredient."
        ),
    )
    user_jwl: Optional[dict[str, float]] = Field(
        None,
        description=(
            "Resolved user-supplied JWL parameters (A, B, R1, R2, omega, E0, rho0). "
            "Only present when source='user'."
        ),
    )
    db_jwl: Optional[dict[str, float]] = Field(
        None,
        description=(
            "Built-in database JWL reference values for the same compound. "
            "Only present when source='user' AND a database entry exists, "
            "enabling the frontend to show a deviation warning."
        ),
    )


class JWLResult(BaseModel):
    """
    Jones-Wilkins-Lee (JWL) equation-of-state parameters for detonation products.

    EOS form: P(V) = A(1 - ω/(R1·V))·exp(-R1·V) + B(1 - ω/(R2·V))·exp(-R2·V) + ω·E₀/V
    where V = v/v₀ = ρ₀/ρ (relative specific volume).

    Parameters are mass-fraction-weighted blends over all components that have
    literature JWL data. See jwl_coverage_frac to assess how much of the HE
    mass was covered by the database.

    Input format for AUTODYN / LS-DYNA: A and B in GPa, E0 in GJ/m³ (= kJ/cm³),
    rho0 in g/cm³; R1, R2, omega are dimensionless.
    """
    A: float = Field(..., description="JWL A coefficient (GPa)")
    B: float = Field(..., description="JWL B coefficient (GPa)")
    R1: float = Field(..., description="JWL R1 exponent parameter (dimensionless)")
    R2: float = Field(..., description="JWL R2 exponent parameter (dimensionless)")
    omega: float = Field(..., description="JWL ω Grüneisen parameter (dimensionless)")
    E0: float = Field(..., description="Initial specific internal energy E₀ (GJ/m³)")
    rho0: float = Field(..., description="Reference density ρ₀ (g/cm³)")
    jwl_coverage_frac: float = Field(
        ...,
        description=(
            "Fraction of total HE mass fraction covered by the JWL database (0-1). "
            "Values < 1 indicate that some components were blended using only "
            "Kamlet-Jacobs data and their JWL contribution is excluded."
        ),
    )
    source: str = Field(
        "database",
        description=(
            "Parameter provenance: 'user' if any blend component used a user-supplied override, "
            "'database' if all parameters are from the built-in database."
        ),
    )
    ingredient_coverage: list[JWLIngredientCoverage] = Field(
        default_factory=list,
        description=(
            "Per-ingredient JWL database availability for each detonating component. "
            "has_jwl=True means parameters were found (database or user-supplied); "
            "has_jwl=False means this ingredient was excluded from the blend EOS."
        ),
    )


class HugoniotRow(BaseModel):
    """One state along the Rayleigh line from the initial state (V₀, P=0) to the CJ point."""
    v_rel: float = Field(..., description="Relative specific volume η = V/V₀")
    V_cm3_g: float = Field(..., description="Specific volume (cm³/g)")
    P_GPa: float = Field(..., description="Pressure on the Hugoniot/Rayleigh line (GPa)")
    U_s_m_s: float = Field(..., description="Shock velocity U_s (m/s), constant along the Rayleigh line")
    U_p_m_s: float = Field(..., description="Particle velocity U_p (m/s)")
    E_kJ_kg: float = Field(..., description="Compression energy at this state (kJ/kg)")
    T_K: float = Field(..., description="Temperature at this state (K)")
    is_cj: bool = Field(False, description="True for the Chapman-Jouguet state (last row)")


class IsentropeRow(BaseModel):
    """One state along the isentropic expansion from the CJ point outward."""
    v_rel: float = Field(..., description="Relative specific volume η = V/V₀")
    V_cm3_g: float = Field(..., description="Specific volume (cm³/g)")
    P_GPa: float = Field(..., description="Pressure on the expansion isentrope (GPa)")
    T_K: float = Field(..., description="Temperature at this state (K)")
    is_cj: bool = Field(False, description="True for the Chapman-Jouguet state (first row)")


class EosNotes(BaseModel):
    """Echoed BKW equation-of-state solver constants, for the calculation-notes panel."""
    equation_of_state: str
    constant_set: str
    alpha: float
    beta: float
    kappa: float
    theta: float
    covolume_set: str
    temperature_corrections: list[str] = []
    activity_model: str
    activity_model_desc: str
    conc_threshold: float
    negligible_sum: float
    condensed_correction: float
    conv_tolerance: float


class DetonationResult(BaseModel):
    D_m_per_s: float = Field(..., description="CJ detonation velocity (m/s)")
    P_GPa: float = Field(..., description="CJ detonation pressure (GPa)")
    rho_charge_g_cm3: float = Field(..., description="Blend charge density used (g/cm³)")
    tnt_equiv_pct: float = Field(..., description="TNT equivalence on pressure basis (%)")
    explosive_mass_frac: float = Field(..., description="Fraction of blend that is high-energy filler")
    phi: float | None = Field(None, description="Kamlet-Jacobs φ parameter = N·M^0.5·Q^0.5")
    N_blend: float | None = None
    M_blend: float | None = None
    Q_blend_cal_g: float | None = None
    n_det_components: int = 0
    notes: str | None = None
    provenance: str = "kamlet_jacobs_empirical"
    bkw_d_correction: float | None = None
    bkw_p_correction: float | None = None
    references: list[str] = []
    jwl: JWLResult | None = Field(
        None,
        description=(
            "Jones-Wilkins-Lee EOS parameters for hydrocode input (AUTODYN, LS-DYNA). "
            "Mass-fraction-weighted blend over components with literature JWL data."
        ),
    )
    # ── Gurney metal-driving energy ─────────────────────────────────────────
    gurney_velocity_km_s: float | None = Field(None, description="Cylinder-test-corrected Gurney velocity √(2E_G) (km/s)")
    gurney_velocity_formula_km_s: float | None = Field(None, description="Uncorrected Gurney velocity from D/√(2(γ_CJ+1)) (km/s)")
    gurney_energy_kJ_g: float | None = Field(None, description="Gurney energy per unit mass E_G = v²/2 (kJ/g)")
    # ── Secondary CJ state (Rankine-Hugoniot, no γ=3 assumption) ───────────
    u_p_m_per_s: float | None = Field(None, description="CJ particle velocity Up = P_CJ/(ρ₀·D)  (m/s)")
    c_J_m_per_s: float | None = Field(None, description="CJ sound velocity C_J = D − Up  (m/s)")
    rho_products_g_cm3: float | None = Field(None, description="Density of detonation products ρ_CJ = ρ₀/η  (g/cm³)")
    V_products_cm3_g: float | None = Field(None, description="Specific volume of products V_CJ = η/ρ₀  (cm³/g)")
    gamma_CJ: float | None = Field(None, description="Adiabatic exponent γ = C_J²·ρ_CJ / P_CJ")
    gas_volume_STP_dm3_kg: float | None = Field(None, description="Volume of gaseous products at STP (dm³/kg)")
    oxygen_balance_pct: float | None = Field(None, description="Oxygen balance (%) = (O−2C−H/2)×1600/MW")
    compression_energy_kJ_kg: float | None = Field(None, description="Compression energy Ec = ½·P·(V₀−V_CJ) (kJ/kg)")
    heat_of_detonation_kJ_kg: float | None = Field(None, description="Heat of detonation Q_det (kJ/kg), KJ estimate")
    q_det_calorimetric_kJ_kg: float | None = Field(None, description="Calorimetric heat of detonation Q_det (kJ/kg), BKW product-based estimate")
    internal_energy_kJ_kg: float | None = Field(None, description="Internal energy of detonation E_int = Q_det + Ec (kJ/kg)")
    # ── Product distribution ────────────────────────────────────────────────
    moles_gas_mol_mol_em: float | None = Field(None, description="Moles of gaseous products per mol of EM")
    moles_condensed_mol_mol_em: float | None = Field(None, description="Moles of condensed products per mol of EM")
    mean_mw_gas_g_mol: float | None = Field(None, description="Mean molecular weight of gas products (g/mol)")
    mean_mw_condensed_g_mol: float | None = Field(None, description="Mean molecular weight of condensed products (g/mol)")
    mean_mw_all_g_mol: float | None = Field(None, description="Mean molecular weight of all products (g/mol)")
    entropy_kJ_kg_K: float | None = Field(None, description="Entropy of products at CJ (kJ/(kg·K)), absolute ideal-gas estimate")
    # ── Reactant input echo ─────────────────────────────────────────────────
    brutto_formula: str | None = Field(None, description="Elemental brutto formula of the HE fraction e.g. C(7.000)H(5.000)N(3.000)O(6.000)")
    molar_mass_g_mol: float | None = Field(None, description="Effective molar mass of the HE fraction (g/mol)")
    ef_kJ_kg: float | None = Field(None, description="Energy of formation Ef at 298 K (kJ/kg)")
    hf_kJ_kg: float | None = Field(None, description="Heat of formation Hf at 298 K (kJ/kg)")
    # ── Products table ──────────────────────────────────────────────────────
    detonation_products: list[ProductEntry] | None = Field(None, description="EXPLO5-style product distribution table (BKW/SR rules)")
    excluded_products: list[str] | None = Field(None, description="Species considered but not produced by SR rules")
    t_cj_k: float | None = Field(None, description="Chapman-Jouguet temperature (K) from Gibbs equilibrium energy balance")
    # ── P–V diagram tables (Shock Adiabat & Expansion Isentrope) ────────────
    hugoniot_table: list[HugoniotRow] | None = Field(
        None,
        description="Rayleigh-line states from the initial state to the CJ point, for the P–V (Shock Adiabat) diagram.",
    )
    isentrope_table: list[IsentropeRow] | None = Field(
        None,
        description="Isentropic expansion states from the CJ point outward, for the P–V (Expansion Isentrope) diagram.",
    )
    detonation_warnings: list[str] | None = Field(
        None,
        description=(
            "Non-fatal computation warnings from secondary BKW/Hugoniot blocks. "
            "Presence indicates a partial result — primary CJ fields (D, P) are valid "
            "but some secondary outputs (products, tables) may be None."
        ),
    )
    detonation_notes: list[str] | None = Field(
        None,
        description=(
            "Non-alarming informational notes about assumptions made in a "
            "FULLY converged, complete result (e.g. a documented default "
            "nitration grade assumed for a bare/ungraded component name). "
            "Unlike detonation_warnings, presence here does NOT indicate a "
            "partial result — callers should render these as neutral info, "
            "not as a degraded-result alert."
        ),
    )
    gibbs_solver_converged: bool | None = Field(None, description="True if the BKW Gibbs-equilibrium product solver converged")
    eos_notes: EosNotes | None = Field(None, description="Echoed BKW equation-of-state solver constants, for the calculation-notes panel")
    initial_temp_c: float | None = Field(
        None,
        description="Initial temperature of the formulation used in this calculation (°C). "
                    "Echoed from the request; default 25 °C.",
    )


class NozzleStation(BaseModel):
    P_MPa: float | None = None
    T_K: float | None = None
    rho_kg_m3: float | None = None
    h_kJ_kg: float | None = None
    u_kJ_kg: float | None = None
    g_kJ_kg: float | None = None
    s_kJ_kgK: float | None = None
    MW: float | None = None
    Cp_kJ_kgK: float | None = None
    gamma: float | None = None
    sonic_vel_m_s: float | None = None
    mach: float | None = None
    mu_Pa_s: float | None = None
    k_W_mK: float | None = None
    Pr: float | None = None
    dlnV_dlnP: float | None = None
    dlnV_dlnT: float | None = None


class NozzlePerformance(BaseModel):
    c_star_m_s: float | None = None
    CF_vac: float | None = None
    CF_sl: float | None = None
    Isp_vac_s: float | None = None
    Isp_sl_s: float | None = None
    ve_vac_m_s: float | None = None
    Pc_over_Pe: float | None = None
    expansion_ratio: float | None = None


class NozzleStations(BaseModel):
    chamber: NozzleStation
    throat: NozzleStation
    exit: NozzleStation
    performance: NozzlePerformance
    mole_fractions: dict[str, float] = {}           # exit-plane (backward compat)
    mole_fractions_chamber: dict[str, float] = {}
    mole_fractions_throat: dict[str, float] = {}
    mole_fractions_exit: dict[str, float] = {}
    provenance: str = "rocketcea"
    note: str | None = None
    report_text: str | None = None


class EvaluateResponse(BaseModel):
    name: str
    platform: str
    objective: str
    propellant_class: str
    thermochem: ThermochemResult
    regression: RegressionResult
    interior_ballistics: IBResult | None = None
    sensitivity: SensitivityResult
    kinetics: KineticsResult | None = Field(
        None,
        description="Arrhenius kinetics & thermal decomposition estimates",
    )
    ageing: AgeingResult | None = Field(
        None,
        description="Shelf life & stabiliser depletion ODE model",
    )
    detonation: DetonationResult | None = Field(
        None,
        description="CJ detonation model results (high-energy formulations only; Kamlet-Jacobs)",
    )
    top_metrics: dict[str, Any]
    provenance_tags: list[ProvenanceTag]
    details: dict[str, Any]
    physics_confidence: float = Field(
        ...,
        description="Fraction of metrics from physics layer (0-1)",
    )
    isp_of_curve: IspOfCurve | None = Field(
        None,
        description="Isp vs O/F ratio sweep computed via CEA",
    )
    isp_eps_sweep: IspEpsCurve | None = Field(
        None,
        description="Delivered Isp vs nozzle expansion ratio ε sweep (rocket/missile only)",
    )
    grain_profile: GrainProfile | None = Field(
        None,
        description="Burn surface area vs web fraction from analytical burn-back model",
    )
    reference_law: ReferenceLaw | None = Field(
        None,
        description="Reference burn-rate law (a, n, label) for the propellant class",
    )
    solver_blocks: SolverBlocks | None = Field(
        None,
        description="Structured 5-mode solver blocks: rocketPerformance, interiorBallistics, detonation, stability, sensitivity",
    )
    nozzle_stations: NozzleStations | None = Field(
        None,
        description="Full CEA-equivalent station properties at chamber, throat, and exit (P, T, ρ, h, u, g, s, MW, Cp, γ, sonic vel, Mach, transport, mole fractions)",
    )


class FitRegressionResponse(BaseModel):
    propellant_id: int | None = None
    name: str
    regression: RegressionResult
    message: str


class RegressionLawEntry(BaseModel):
    id: int
    propellant_id: int
    name: str
    propellant_class: str
    law_form: str
    a: float
    n: float
    r2: float | None = None
    reference: str | None = None
    created_at: datetime.datetime


class RegressionLawListResponse(BaseModel):
    items: list[RegressionLawEntry]
    total: int


class DeleteRegressionLawResponse(BaseModel):
    deleted_id: int
    message: str


class CalibrationDataPointOut(BaseModel):
    pressure_mpa: float
    burn_rate_mm_s: float


class CalibrationDataPointsResponse(BaseModel):
    law_id: int
    data_points: list[CalibrationDataPointOut]
    total: int


class PatchRegressionLawRequest(BaseModel):
    name: str | None = Field(None, description="New propellant name (non-empty after strip)")
    reference: str | None = Field(None, description="New reference/citation")

    @field_validator("name", mode="before")
    @classmethod
    def _strip_name(cls, v: object) -> object:
        if isinstance(v, str):
            v = v.strip()
            if not v:
                raise ValueError("name must not be blank")
        return v


class PatchRegressionLawResponse(BaseModel):
    id: int
    name: str
    reference: str | None = None
    message: str


# ── Optimizer schemas ─────────────────────────────────────────────────────────

class OptimizerPoolItem(BaseModel):
    component: str = Field(..., description="Component name")
    role: str = Field(..., description="Functional role")
    mass_fraction: float | None = Field(None, ge=0.0, le=1.0, description="Pinned mass fraction — holds this component fixed and excludes it from optimisation. Leave None to let the optimiser decide.")
    min_fraction: float = Field(0.0, ge=0.0, le=1.0, description="Minimum mass fraction (ignored when mass_fraction is set)")
    max_fraction: float = Field(1.0, ge=0.0, le=1.0, description="Maximum mass fraction (ignored when mass_fraction is set)")


class OptimizerConstraint(BaseModel):
    type: str = Field(..., description="max_fraction | min_fraction | min_isp | min_impact_j | min_burn_rate | max_burn_rate")
    component: str | None = Field(None, description="Component name (for fraction constraints)")
    value: float = Field(..., description="Constraint bound value")
    pressure_mpa: float | None = Field(None, description="Reference pressure for burn-rate constraints (MPa)")


class OptimizerWeights(BaseModel):
    isp: float = Field(0.5, ge=0.0, le=1.0)
    sensitivity: float = Field(0.25, ge=0.0, le=1.0)
    density: float = Field(0.15, ge=0.0, le=1.0)
    burn_rate: float = Field(0.10, ge=0.0, le=1.0)


# Target-parameter ids accepted by Composition Optimiser Pro's match_targets
# objective — must stay in sync with TARGET_PARAMS in app/services/optimizer.py.
OPTIMIZER_TARGET_PARAMETERS = (
    "cj_velocity", "cj_pressure", "cj_temperature", "particle_velocity",
    "cj_sound_velocity", "charge_density", "heat_of_detonation",
    "c_star", "isp", "flame_temperature",
)


class OptimizerTarget(BaseModel):
    parameter: str = Field(..., description=f"One of: {', '.join(OPTIMIZER_TARGET_PARAMETERS)}")
    target_value: float = Field(..., description="Desired value, in the parameter's canonical unit")
    tolerance_pct: float | None = Field(None, gt=0, le=100, description="Acceptable deviation (%). Defaults to a per-parameter value when omitted.")
    priority: Literal["primary", "secondary", "tertiary"] = Field("primary", description="Relative weight when multiple targets trade off against each other")

    @field_validator("parameter")
    @classmethod
    def _validate_parameter(cls, v: str) -> str:
        if v not in OPTIMIZER_TARGET_PARAMETERS:
            raise ValueError(f"parameter must be one of: {', '.join(OPTIMIZER_TARGET_PARAMETERS)}")
        return v


class OptimizeRequest(BaseModel):
    pool: list[OptimizerPoolItem] = Field(..., min_length=2, description="Component pool (2–12 items)")
    objective: str = Field("maximize_isp", description="maximize_isp | minimize_sensitivity | maximize_burn_rate | maximize_burn_time | maximize_density | maximize_c_star | weighted_multi | match_targets")
    weights: OptimizerWeights | None = Field(None, description="Weights for weighted_multi objective")
    constraints: list[OptimizerConstraint] = Field(default_factory=list, description="Up to 3 constraints")
    targets: list[OptimizerTarget] = Field(default_factory=list, description="Up to 3 targets for the match_targets objective (Composition Optimiser Pro)")
    propellant_class: str = Field("composite", description="Propellant class")
    chamber_pressure_mpa: float = Field(7.0, gt=0, description="Reference chamber pressure (MPa)")
    top_n: int = Field(10, ge=1, le=20, description="Number of top candidates to return")
    method: Literal["grid_slsqp", "bayesian", "genetic"] = Field("grid_slsqp", description="grid_slsqp | bayesian | genetic")
    n_initial_points: int = Field(50, ge=10, le=500, description="Initial random samples for Bayesian method")
    population_size: int = Field(60, ge=10, le=300, description="Population size for genetic method")
    n_generations: int = Field(40, ge=5, le=200, description="Number of generations for genetic method")


class OptimizationCandidateComposition(BaseModel):
    component: str
    role: str
    mass_fraction: float


class OptimizerTargetResult(BaseModel):
    parameter: str
    label: str
    unit: str
    target_value: float
    achieved_value: float | None = None
    tolerance_pct: float
    within_tolerance: bool
    available: bool


class OptimizationCandidate(BaseModel):
    rank: int
    score: float
    composition: list[OptimizationCandidateComposition]
    isp_s: float | None = None
    c_star_m_s: float | None = None
    t_flame_k: float | None = None
    density_g_cm3: float | None = None
    impact_j: float | None = None
    friction_n: float | None = None
    burn_rate_mm_s: float | None = None
    burn_time_proxy: float | None = None
    provenance_tc: str = "stub_heuristic"
    # Composition Optimiser Pro (match_targets objective) fields — only present
    # when a detonation-domain target was requested / when objective == match_targets.
    cj_velocity_m_s: float | None = None
    cj_pressure_gpa: float | None = None
    cj_temperature_k: float | None = None
    particle_velocity_m_s: float | None = None
    cj_sound_velocity_m_s: float | None = None
    charge_density_g_cm3: float | None = None
    heat_of_detonation_kj_kg: float | None = None
    detonation_warnings: list[str] | None = None
    detonation_notes: list[str] | None = None
    target_results: list[OptimizerTargetResult] | None = None
    feasible: bool | None = None


class BeforeAfterRow(BaseModel):
    component: str
    role: str
    before_fraction: float
    after_fraction: float


class OptimizeResponse(BaseModel):
    candidates: list[OptimizationCandidate]
    n_evaluated: int
    n_feasible: int
    objective: str
    provenance: str = "optimizer_grid_slsqp"
    note: str | None = None
    before_after: list[BeforeAfterRow] | None = None
    # Composition Optimiser Pro (match_targets objective) only:
    feasible: bool | None = None
    bottleneck_targets: list[str] | None = None


# ── Geometry Compare ───────────────────────────────────────────────────────────

class GeometryCompareRequest(BaseModel):
    components: list[ComponentInput]
    propellant_class: str = "composite"
    chamber_pressure_mpa: float = Field(7.0, gt=0, description="Chamber pressure (MPa)")
    propellant_mass_kg: float = Field(1.0, gt=0, description="Total propellant mass (kg)")
    outer_diameter_mm: float = Field(50.0, gt=0, description="Grain outer diameter (mm)")
    port_diameter_mm: float = Field(25.0, gt=0, description="Core / port diameter (mm)")
    segment_length_mm: float = Field(200.0, gt=0, description="Segment length (mm)")
    n_segments: int = Field(4, ge=1, le=20, description="Number of grain segments")
    n_fins: int = Field(6, ge=3, le=12, description="Number of fins (finocyl only)")
    n_star_points: int = Field(5, ge=3, le=12, description="Number of star points (star only)")
    star_half_angle_deg: float = Field(30.0, ge=5.0, le=75.0, description="Star fin half-angle (°)")


class GeometryCompareCurve(BaseModel):
    geometry_type: str
    label: str
    burn_classification: str
    t_ms: list[float]
    thrust_n: list[float]
    peak_thrust_n: float | None = None
    total_impulse_ns: float | None = None
    burn_time_s: float | None = None


class GeometryCompareResponse(BaseModel):
    curves: list[GeometryCompareCurve]
