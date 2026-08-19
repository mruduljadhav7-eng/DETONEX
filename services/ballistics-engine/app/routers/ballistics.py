"""
FastAPI router for Ballistics Engine endpoints.

Endpoints:
  POST /api/ballistics/fit-regression  — fit Vieille a/n, persist to DB
  POST /api/ballistics/evaluate        — full physics pipeline evaluation
"""

from __future__ import annotations

import asyncio
import json
import logging
import math
import os
from typing import Any, AsyncGenerator

from fastapi import APIRouter, HTTPException
from fastapi.responses import StreamingResponse
from sqlalchemy import create_engine, text
from sqlalchemy.orm import Session

from app.schemas.ballistics import (
    AgeingCurveAtTemp,
    AgeingCurvePoint,
    AgeingResult,
    CalibrationDataPointOut,
    CalibrationDataPointsResponse,
    DeleteRegressionLawResponse,
    DetonationResult,
    EvaluateRequest,
    EvaluateResponse,
    EvaluateSweepRequest,
    FitRegressionRequest,
    FitRegressionResponse,
    GeometryCompareCurve,
    GeometryCompareRequest,
    GeometryCompareResponse,
    GrainGeometryInput,
    GrainProfile,
    GrainProfilePoint,
    IBResult,
    IspEpsCurve,
    IspEpsPoint,
    IspOfCurve,
    IspOfPoint,
    KineticsResult,
    MotorParams,
    OptimizationCandidate,
    OptimizationCandidateComposition,
    OptimizeRequest,
    OptimizeResponse,
    PatchRegressionLawRequest,
    PatchRegressionLawResponse,
    ProvenanceTag,
    RegressionLawEntry,
    RegressionLawListResponse,
    ReferenceLaw,
    RegressionResult,
    SensitivityResult,
    NozzleStations,
    SolverBlock,
    SolverBlocks,
    ThermochemResult,
    TimeToOnsetPoint,
)
from app.services.ageing import compute_ageing, compute_ageing_mission_profile, REGION_PRESETS
from app.services.bkw_calibration_data import EXPLO5_REFERENCE, validate_result as _bkw_validate_result
from app.services.detonation import (
    compute_cj,
    detonation_gate_diagnostics,
    has_detonating_components,
)
from app.services.grain_geometry import compute_burn_profile
from app.services.interior_ballistics import rocket_motor_metrics, simulate_gun_charge
from app.services.kinetics import estimate_blend_kinetics
from app.services.optimizer import run_optimizer
from app.services.regression import (
    fit_regression,
    get_composition_adjusted_law,
    get_reference_law,
    predict_burn_rate,
)
from app.services.sensitivity import estimate_sensitivity
from app.services.thermochem import compute_thermochemistry, compute_isp_of_sweep, compute_nozzle_stations, generate_cea_report
from app.services.custom_ingredients import get_custom_cea_aliases as _svc_get_custom_cea_aliases
from app.services.nozzle_corrections import apply_nozzle_corrections, compute_altitude_isp, isp_eps_sweep

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/ballistics", tags=["ballistics"])

_ROCKET_PLATFORMS = {"rocket", "missile", "gas_generator"}


def _get_engine():
    db_url = os.environ.get("DATABASE_URL", "")
    if not db_url:
        return None
    return create_engine(db_url)


def _fetch_custom_aliases() -> dict[str, str]:
    """Return custom CEA alias map from DB, empty dict on any error."""
    try:
        from sqlalchemy.orm import sessionmaker
        engine = _get_engine()
        if engine is None:
            return {}
        db_session = sessionmaker(bind=engine, autocommit=False, autoflush=False)()
        try:
            return _svc_get_custom_cea_aliases(db_session)
        finally:
            db_session.close()
    except Exception:
        return {}


def _normalize_component_name(name: str) -> str:
    return name.lower().strip().replace("-", " ").replace("_", " ")


def _norm_key(name: str) -> str:
    """Mirror detonation.py::_norm() so lookup keys match exactly."""
    return name.strip().lower().replace(" ", "").replace("-", "").replace("(", "").replace(")", "")


def _fetch_custom_hf_data(comps: list[dict]) -> tuple[dict[str, dict[str, float]], dict[str, float]]:
    """For any component name that matches a custom ingredient with a
    computed/literature ΔHf° on file (task #885), build the
    (custom_chno, custom_hf_kj_g) lookups compute_cj() consults for the
    binder/filler diluent path. Returns empty dicts on any error (non-fatal
    — the detonation model still falls back to its existing behaviour for
    unresolvable compounds).
    """
    custom_chno: dict[str, dict[str, float]] = {}
    custom_hf_kj_g: dict[str, float] = {}
    names = {(c.get("component") or "").strip() for c in comps}
    names.discard("")
    if not names:
        return custom_chno, custom_hf_kj_g
    try:
        from sqlalchemy.orm import sessionmaker
        from app.services.custom_ingredients import list_custom_ingredients
        engine = _get_engine()
        if engine is None:
            return custom_chno, custom_hf_kj_g
        db_session = sessionmaker(bind=engine, autocommit=False, autoflush=False)()
        try:
            rows = list_custom_ingredients(db_session)
        finally:
            db_session.close()
        target_keys = {_norm_key(n) for n in names}
        for row in rows:
            row_name = row.get("name_common") or ""
            if _norm_key(row_name) not in target_keys:
                continue
            hf_kj_mol = row.get("hf_kj_mol")
            mw = row.get("molecular_weight")
            if hf_kj_mol is None or not mw or mw <= 0:
                continue
            key = _norm_key(row_name)
            custom_hf_kj_g[key] = float(hf_kj_mol) / float(mw)
            formula = row.get("formula")
            if formula:
                from app.services.detonation import _parse_formula_chno
                chno = _parse_formula_chno(formula)
                if chno is not None:
                    custom_chno[key] = chno
    except Exception as exc:
        logger.warning("_fetch_custom_hf_data failed (non-fatal): %s", exc)
        return {}, {}
    return custom_chno, custom_hf_kj_g


def _fallback_reference_law_result(
    propellant_class: str,
    comps: list[dict],
) -> RegressionResult:
    """
    Build the RegressionResult used when no DB calibration is available,
    applying composition-sensitive adjustment (oxidizer loading, burn-rate
    catalysts) to the literature default so that two formulations in the
    same broad class don't always get identical burn-rate coefficients.

    `r2` is left as None here (rather than a fabricated 1.0) because this
    is a literature/class default, not a fitted regression.
    """
    ref_law = get_composition_adjusted_law(propellant_class, comps)
    if ref_law:
        provenance = "reference_default_adjusted" if ref_law.get("adjusted") else "reference_default"
        return RegressionResult(
            a=ref_law["a"], n=ref_law["n"], r2=None,
            law_form=ref_law["law_form"], reference=ref_law.get("reference"),
            provenance=provenance,
            adjustment_notes=ref_law.get("adjustment_notes") or [],
        )
    return RegressionResult(
        a=5.0, n=0.35, r2=None, law_form="r=a*p^n",
        reference=None, provenance="reference_default",
    )


def _lookup_regression_knn(
    engine,
    components: list[dict],
    propellant_class: str,
) -> RegressionResult | None:
    """
    Look up closest matching regression law in DB using composition-vector distance.

    Computes an L1 distance between the query composition vector (component_name → mass_fraction)
    and each stored propellant's composition vector.  The propellant with the smallest total
    L1 distance is selected; a distance-scaled confidence score is included for transparency.

    Falls back to propellant_class LIKE matching when no composition vectors are stored.
    Returns None if DB unavailable, no candidate is close enough to trust, or no
    matching row found.

    Candidates in the same normalized propellant_class as the query are preferred
    and held to a looser distance threshold; a cross-class candidate is only used
    if it clears a much stricter threshold, since an unconditional "nearest of
    whatever exists" match previously let e.g. a double-base propellant get
    silently matched against a stored composite reference row.
    """
    if engine is None:
        return None

    query_vec: dict[str, float] = {
        _normalize_component_name(c["component"]): float(c.get("mass_fraction") or 0.0)
        for c in components
        if c.get("component")
    }
    query_cls = (propellant_class or "").strip().lower().replace("-", "_").replace(" ", "_")

    _SAME_CLASS_MAX_L1 = 0.9
    _CROSS_CLASS_MAX_L1 = 0.35

    try:
        with engine.connect() as conn:
            props_rows = conn.execute(
                text(
                    """
                    SELECT p.id, p.propellant_class
                    FROM propellants p
                    JOIN regression_laws rl ON rl.propellant_id = p.id
                    """
                )
            ).fetchall()

            if not props_rows:
                return None

            best_row_id: int | None = None
            best_distance: float = float("inf")
            best_same_class: bool = False

            for prop_id, prop_cls in props_rows:
                comp_rows = conn.execute(
                    text(
                        "SELECT component_name, mass_fraction "
                        "FROM propellant_components WHERE propellant_id = :pid"
                    ),
                    {"pid": prop_id},
                ).fetchall()

                if not comp_rows:
                    all_names = set(query_vec.keys())
                    db_vec: dict[str, float] = {}
                else:
                    db_vec = {
                        _normalize_component_name(row[0]): float(row[1])
                        for row in comp_rows
                    }
                    all_names = set(query_vec.keys()) | set(db_vec.keys())

                l1 = sum(
                    abs(query_vec.get(n, 0.0) - db_vec.get(n, 0.0))
                    for n in all_names
                )
                row_cls = (prop_cls or "").strip().lower().replace("-", "_").replace(" ", "_")
                same_class = bool(query_cls) and row_cls == query_cls

                # Prefer any same-class candidate over cross-class ones, regardless
                # of raw distance; among candidates of equal class-preference,
                # prefer the smaller distance.
                better = (
                    best_row_id is None
                    or (same_class and not best_same_class)
                    or (same_class == best_same_class and l1 < best_distance)
                )
                if better:
                    best_distance = l1
                    best_row_id = prop_id
                    best_same_class = same_class

            if best_row_id is None:
                return None

            threshold = _SAME_CLASS_MAX_L1 if best_same_class else _CROSS_CLASS_MAX_L1
            if best_distance > threshold:
                logger.debug(
                    "KNN calibration match rejected: distance %.3f exceeds %s-class threshold %.3f",
                    best_distance, "same" if best_same_class else "cross", threshold,
                )
                return None

            law_row = conn.execute(
                text(
                    "SELECT rl.a, rl.n, rl.law_form, rl.reference "
                    "FROM regression_laws rl WHERE rl.propellant_id = :pid"
                ),
                {"pid": best_row_id},
            ).fetchone()

        if law_row is None:
            return None

        db_confidence = round(1.0 / (1.0 + best_distance), 3)
        return RegressionResult(
            a=float(law_row[0]),
            n=float(law_row[1]),
            law_form=law_row[2] or "r=a*p^n",
            r2=db_confidence,
            reference=law_row[3],
            provenance="db_calibration",
        )
    except Exception as exc:
        logger.debug("DB composition-vector kNN lookup failed: %s", exc)
    return None


def _geo_mass_kg(grain_geom: "GrainGeometryInput", density_g_cm3: float) -> float:
    """
    Compute propellant grain mass from cylinder geometry.

    Formula (BATES / cylindrical core / finocyl / star grains):
        mass = density × π/4 × (OD² − port_d²) × L_seg × N_seg

    For end_burning grains the port area is zero (solid cylinder).
    All linear dimensions are taken from grain_geom in mm, converted to cm
    internally, so the result is in kg.

    This value is used when the caller supplies grain_geometry but omits
    charge_mass_g, ensuring the IB integrator's mass budget is consistent
    with the geometric web-consumption model.

    Args:
        grain_geom:     GrainGeometryInput with outer_diameter_mm, port_diameter_mm,
                        segment_length_mm, n_segments, geometry_type.
        density_g_cm3:  Propellant bulk density in g/cm³ (from thermochem).

    Returns:
        Propellant mass in kg (floored at 1 μkg to avoid divide-by-zero).
    """
    od_cm  = grain_geom.outer_diameter_mm / 10.0
    l_cm   = grain_geom.segment_length_mm / 10.0
    n_seg  = grain_geom.n_segments

    if grain_geom.geometry_type == "end_burning":
        annulus_cm2 = math.pi / 4.0 * od_cm ** 2
    else:
        port_cm     = grain_geom.port_diameter_mm / 10.0
        annulus_cm2 = math.pi / 4.0 * (od_cm ** 2 - port_cm ** 2)

    vol_cm3 = annulus_cm2 * l_cm * n_seg
    mass_g  = density_g_cm3 * vol_cm3
    return max(mass_g / 1000.0, 1e-9)


def _build_provenance_tags(
    thermochem_prov: str,
    regression_prov: str,
    ib_prov: str | None,
    sensitivity_prov: str,
) -> list[ProvenanceTag]:
    CEA_COLORS = {
        "rocketcea": ("CEA-based", "green"),
        "stub_heuristic": ("Heuristic stub", "gray"),
    }
    REG_COLORS = {
        "regression_fit": ("Vieille fit", "blue"),
        "db_calibration": ("DB calibration", "blue"),
        "reference_default_adjusted": ("Adjusted default", "amber"),
        "reference_default": ("Ref. default", "amber"),
    }
    IB_COLORS = {
        "0d_ib_noble_abel": ("0-D IB / Noble-Abel", "amber"),
        "0d_ib_noble_abel_error": ("IB error (stub)", "gray"),
    }

    tc_label, tc_color = CEA_COLORS.get(thermochem_prov, (thermochem_prov, "gray"))
    reg_label, reg_color = REG_COLORS.get(regression_prov, (regression_prov, "blue"))

    tags = [
        ProvenanceTag(metric="Isp / c* / T_flame", source=thermochem_prov, label=tc_label, color=tc_color),
        ProvenanceTag(metric="Density", source=thermochem_prov, label=tc_label, color=tc_color),
        ProvenanceTag(metric="Burn rate / pressure exponent", source=regression_prov, label=reg_label, color=reg_color),
    ]

    if ib_prov and ib_prov.startswith("0d_ib"):
        ib_label, ib_color = IB_COLORS.get(ib_prov, (ib_prov, "amber"))
        tags.append(ProvenanceTag(metric="Peak pressure / muzzle velocity / burn time", source=ib_prov, label=ib_label, color=ib_color))

    tags.append(
        ProvenanceTag(
            metric="Impact / friction / ESD / DSC / shelf life",
            source=sensitivity_prov,
            label="Open literature",
            color="gray",
        )
    )
    return tags


def _build_solver_blocks(
    tc: dict[str, Any],
    ib_result: "IBResult | None",
    sens: "SensitivityResult | None",
    ageing: "AgeingResult | None",
    is_rocket: bool,
    top_metrics: dict[str, Any],
    isp_of_curve: "IspOfCurve | None",
    isp_eps_curve: "IspEpsCurve | None",
    detonation: "DetonationResult | None" = None,
    platform: str = "",
) -> SolverBlocks:
    tc_prov = tc.get("provenance", "stub_heuristic")
    rocket_prov = "physics" if tc_prov == "rocketcea" else "heuristic"
    validity_notes = tc.get("validation_warnings", [])
    rocket_valid = len(validity_notes) == 0

    rocket_metrics: dict[str, Any] = {
        "isp_vac_s": tc.get("Isp_s"),
        "isp_delivered_s": tc.get("isp_delivered_s"),
        "isp_sl_s": top_metrics.get("isp_sl_s"),
        "c_star_m_s": tc.get("c_star_m_s"),
        "flame_temperature_k": tc.get("T_flame_K"),
        "density_g_cm3": tc.get("density_g_cm3"),
    }
    rocket_curves: dict[str, Any] = {}
    if isp_of_curve:
        rocket_curves["isp_vs_of"] = [{"of_ratio": p.of_ratio, "isp_s": p.isp_s} for p in isp_of_curve.curve]
        rocket_curves["current_of"] = isp_of_curve.current_of
        rocket_curves["optimal_of"] = isp_of_curve.optimal_of
        rocket_curves["optimal_isp_s"] = isp_of_curve.optimal_isp_s
    if isp_eps_curve:
        rocket_curves["isp_vs_eps"] = [{"eps": p.eps, "isp_delivered_s": p.isp_delivered_s} for p in isp_eps_curve.curve]
        rocket_curves["current_eps"] = isp_eps_curve.current_eps

    ib_has_timeseries = ib_result is not None and (
        (is_rocket and bool(ib_result.t_ms)) or (not is_rocket and bool(ib_result.time_s))
    )
    ib_prov_str = "physics" if ib_has_timeseries else ("heuristic" if ib_result else "not_run")

    _plat = platform.lower()
    _GUN_PLATFORMS = {"small_arms", "artillery", "mortar"}
    _ROCKET_LIKE = {"rocket", "missile", "gas_generator"}
    if ib_prov_str == "not_run":
        if _plat in _ROCKET_LIKE:
            _ib_not_run_reason = (
                "Interior ballistics is not computed for this platform. "
                "Provide grain geometry and propellant charge mass on the IB inputs panel to enable the Noble-Abel integrator."
            )
        elif _plat in _GUN_PLATFORMS:
            _ib_not_run_reason = (
                "Provide grain geometry and propellant charge mass to run the interior ballistics integrator."
            )
        else:
            _ib_not_run_reason = (
                "Interior ballistics was not run for the current scenario."
            )
    else:
        _ib_not_run_reason = None
    ib_available = ib_result is not None
    ib_metrics: dict[str, Any] = {}
    ib_curves: dict[str, Any] = {}
    if ib_result:
        ib_metrics = {
            "burn_time_s": ib_result.burn_time_s,
            "peak_chamber_pressure_mpa": ib_result.peak_pressure_mpa,
            "peak_thrust_n": ib_result.peak_thrust_n,
            "total_impulse_ns": ib_result.total_impulse_ns,
            "muzzle_velocity_m_s": ib_result.muzzle_velocity_m_s,
        }
        if is_rocket and ib_result.t_ms:
            ib_curves["thrust_vs_time"] = [
                {"t_ms": t, "thrust_n": f} for t, f in zip(ib_result.t_ms, ib_result.thrust_n)
            ]
            ib_curves["pressure_vs_time"] = [
                {"t_ms": t, "pc_mpa": p} for t, p in zip(ib_result.t_ms, ib_result.pressure_mpa)
            ]
        elif not is_rocket and ib_result.time_s:
            ib_curves["pressure_vs_time"] = [
                {"time_s": t, "pressure_mpa": p} for t, p in zip(ib_result.time_s, ib_result.pressure_mpa)
            ]
            ib_curves["velocity_vs_time"] = [
                {"time_s": t, "velocity_m_s": v} for t, v in zip(ib_result.time_s, ib_result.velocity_m_s)
            ]

    # Stability tab is available whenever the ageing model ran successfully.
    # This covers all three paths: stabiliser Arrhenius, composite binder,
    # and fallback kinetics (which may or may not produce a service_life_years
    # value, but always produces meaningful ageing data to display).
    ageing_available = ageing is not None
    ageing_prov = "not_run"
    if ageing_available:
        if ageing and ageing.is_composite:
            ageing_prov = "heuristic"
        else:
            ageing_prov = "heuristic"
    ageing_metrics: dict[str, Any] = {}
    if ageing:
        ageing_metrics = {
            "stabiliser_detected": ageing.stabiliser_detected,
            "stabiliser_name": ageing.stabiliser_name,
            "shelf_life_years": ageing.service_life_years,
            "shelf_life_years_50c": ageing.service_life_years_50c,
            "mission_profile_service_life_years": ageing.mission_profile_service_life_years,
            "mission_profile_effective_temp_c": ageing.mission_profile_effective_temp_c,
            "storage_temp_c": ageing.storage_temp_c,
            "is_composite": ageing.is_composite,
            "composite_shelf_life_range_years": ageing.composite_shelf_life_range_years,
            "debonding_risk": ageing.debonding_risk,
        }

    sens_available = sens is not None and any(
        v is not None for v in [getattr(sens, "impact_j", None), getattr(sens, "friction_n", None), getattr(sens, "esd_mj", None)]
    )
    sens_metrics: dict[str, Any] = {}
    if sens:
        sens_metrics = {
            "impact_j": sens.impact_j,
            "friction_n": sens.friction_n,
            "esd_mj": sens.esd_mj,
            "dsc_onset_c": sens.dsc_onset_c,
            "shelf_life_years": sens.shelf_life_years,
        }

    return SolverBlocks(
        rocket_performance=SolverBlock(
            available=True,
            provenance=rocket_prov,
            valid_in_range=rocket_valid,
            validity_notes=validity_notes,
            metrics=rocket_metrics,
            curves=rocket_curves,
        ),
        interior_ballistics=SolverBlock(
            available=ib_available,
            provenance=ib_prov_str,
            not_run_reason=_ib_not_run_reason,
            metrics=ib_metrics,
            curves=ib_curves,
        ),
        detonation=SolverBlock(
            available=detonation is not None,
            provenance="physics" if detonation is not None else "not_run",
            not_run_reason=(
                None if detonation is not None else
                "No high-explosive filler (RDX, HMX, TNT, PETN, etc.) detected in the composition. "
                "Add an HE component to run the detonation solver."
            ),
            metrics={
                "D_m_per_s": detonation.D_m_per_s,
                "P_GPa": detonation.P_GPa,
                "tnt_equiv_pct": detonation.tnt_equiv_pct,
                "rho_charge_g_cm3": detonation.rho_charge_g_cm3,
                "explosive_mass_frac": detonation.explosive_mass_frac,
                "u_p_m_per_s": detonation.u_p_m_per_s,
                "c_J_m_per_s": detonation.c_J_m_per_s,
                "rho_products_g_cm3": detonation.rho_products_g_cm3,
                "V_products_cm3_g": detonation.V_products_cm3_g,
                "gamma_CJ": detonation.gamma_CJ,
                "gas_volume_STP_dm3_kg": detonation.gas_volume_STP_dm3_kg,
                "oxygen_balance_pct": detonation.oxygen_balance_pct,
                "compression_energy_kJ_kg": detonation.compression_energy_kJ_kg,
            } if detonation else {},
        ),
        stability=SolverBlock(
            available=ageing_available,
            provenance=ageing_prov,
            not_run_reason=(
                None if ageing_available else
                "No recognised stabiliser (DPA, EC, Akardite II, \u2026) or AP/HTPB binder pair found. "
                "Add a stabiliser component to enable shelf-life modelling."
            ),
            metrics=ageing_metrics,
        ),
        sensitivity=SolverBlock(
            available=sens_available,
            provenance="heuristic" if sens_available else "not_run",
            not_run_reason=(
                None if sens_available else
                "No sensitivity screening data available for this propellant class in the open-literature database."
            ),
            metrics=sens_metrics,
        ),
    )


def _physics_confidence(
    thermochem_prov: str,
    regression_prov: str,
    ib_prov: str | None,
) -> float:
    score = 0
    total = 3

    if thermochem_prov == "rocketcea":
        score += 1
    elif thermochem_prov == "stub_heuristic":
        score += 0.3

    if regression_prov in ("regression_fit", "db_calibration"):
        score += 1
    elif regression_prov == "reference_default":
        score += 0.5

    if ib_prov == "0d_ib_noble_abel":
        score += 1
        total += 1
    elif ib_prov is not None:
        total += 1

    return round(score / total, 2)


@router.post("/fit-regression", response_model=FitRegressionResponse)
async def fit_regression_endpoint(req: FitRegressionRequest) -> FitRegressionResponse:
    """
    Fit Vieille burn-rate law r = a*P^n to supplied pressure/burn-rate data.
    Persists results to DB if available and dry_run is False.
    """
    try:
        points = [{"pressure_mpa": dp.pressure_mpa, "burn_rate_mm_s": dp.burn_rate_mm_s} for dp in req.data_points]
        fit = fit_regression(points)
    except Exception as exc:
        raise HTTPException(status_code=422, detail=str(exc))

    propellant_id: int | None = None
    engine = _get_engine()
    if engine and not req.dry_run:
        try:
            with engine.begin() as conn:
                res = conn.execute(
                    text(
                        """
                        INSERT INTO propellants (name, propellant_class, platform, source_note)
                        VALUES (:name, :cls, :platform, :note)
                        ON CONFLICT (name) DO UPDATE SET propellant_class=EXCLUDED.propellant_class
                        RETURNING id
                        """
                    ),
                    {
                        "name": req.name,
                        "cls": req.propellant_class,
                        "platform": req.platform,
                        "note": req.reference,
                    },
                )
                row = res.fetchone()
                propellant_id = int(row[0]) if row else None

                if propellant_id:
                    law_res = conn.execute(
                        text(
                            """
                            INSERT INTO regression_laws
                                (propellant_id, law_form, a, n, r2, reference)
                            VALUES (:pid, :form, :a, :n, :r2, :ref)
                            ON CONFLICT (propellant_id) DO UPDATE
                                SET a=EXCLUDED.a, n=EXCLUDED.n, r2=EXCLUDED.r2,
                                    reference=EXCLUDED.reference,
                                    created_at=NOW()
                            RETURNING id
                            """
                        ),
                        {
                            "pid": propellant_id,
                            "form": fit["law_form"],
                            "a": fit["a"],
                            "n": fit["n"],
                            "r2": fit.get("r2"),
                            "ref": req.reference,
                        },
                    )
                    law_row = law_res.fetchone()
                    law_id: int | None = int(law_row[0]) if law_row else None

                    if law_id:
                        conn.execute(
                            text(
                                "DELETE FROM calibration_data_points WHERE regression_law_id = :lid"
                            ),
                            {"lid": law_id},
                        )
                        for dp in req.data_points:
                            conn.execute(
                                text(
                                    """
                                    INSERT INTO calibration_data_points
                                        (regression_law_id, pressure_mpa, burn_rate_mm_s)
                                    VALUES (:lid, :p, :r)
                                    """
                                ),
                                {
                                    "lid": law_id,
                                    "p": dp.pressure_mpa,
                                    "r": dp.burn_rate_mm_s,
                                },
                            )
        except Exception as exc:
            logger.warning("DB persist failed: %s", exc)

    return FitRegressionResponse(
        propellant_id=propellant_id,
        name=req.name,
        regression=RegressionResult(
            a=fit["a"],
            n=fit["n"],
            r2=fit["r2"],
            law_form=fit["law_form"],
            reference=req.reference,
            provenance="regression_fit",
        ),
        message=(
            "Regression fit computed (dry run — not persisted to DB)."
            if req.dry_run
            else "Regression fit complete" + (" and persisted to DB." if propellant_id else " (DB not available).")
        ),
    )


@router.get("/regression-laws", response_model=RegressionLawListResponse)
async def list_regression_laws() -> RegressionLawListResponse:
    """
    Return all persisted regression laws joined with their propellant metadata.
    """
    engine = _get_engine()
    if not engine:
        return RegressionLawListResponse(items=[], total=0)

    try:
        with engine.connect() as conn:
            rows = conn.execute(
                text(
                    """
                    SELECT
                        rl.id,
                        rl.propellant_id,
                        p.name,
                        p.propellant_class,
                        rl.law_form,
                        rl.a,
                        rl.n,
                        rl.r2,
                        rl.reference,
                        rl.created_at
                    FROM regression_laws rl
                    JOIN propellants p ON p.id = rl.propellant_id
                    ORDER BY rl.created_at DESC
                    """
                )
            ).fetchall()
    except Exception as exc:
        logger.warning("DB query failed in list_regression_laws: %s", exc)
        raise HTTPException(status_code=500, detail="Database query failed")

    items = [
        RegressionLawEntry(
            id=row[0],
            propellant_id=row[1],
            name=row[2],
            propellant_class=row[3],
            law_form=row[4],
            a=row[5],
            n=row[6],
            r2=row[7],
            reference=row[8],
            created_at=row[9],
        )
        for row in rows
    ]
    return RegressionLawListResponse(items=items, total=len(items))


@router.patch("/regression-laws/{law_id}", response_model=PatchRegressionLawResponse)
async def patch_regression_law(law_id: int, req: PatchRegressionLawRequest) -> PatchRegressionLawResponse:
    """
    Update the name and/or reference of a saved regression law entry.
    Updates both the regression_laws.reference and the parent propellants.name.
    """
    engine = _get_engine()
    if not engine:
        raise HTTPException(status_code=503, detail="Database not available")

    if req.name is None and req.reference is None:
        raise HTTPException(status_code=422, detail="At least one of 'name' or 'reference' must be provided")

    try:
        with engine.begin() as conn:
            row = conn.execute(
                text(
                    "SELECT rl.id, rl.propellant_id, p.name, rl.reference "
                    "FROM regression_laws rl "
                    "JOIN propellants p ON p.id = rl.propellant_id "
                    "WHERE rl.id = :id"
                ),
                {"id": law_id},
            ).fetchone()

            if row is None:
                raise HTTPException(status_code=404, detail=f"Regression law {law_id} not found")

            current_propellant_id = row[1]
            new_name = req.name if req.name is not None else row[2]
            new_reference = req.reference if req.reference is not None else row[3]

            if req.name is not None:
                conn.execute(
                    text("UPDATE propellants SET name = :name WHERE id = :pid"),
                    {"name": new_name, "pid": current_propellant_id},
                )

            if req.reference is not None:
                conn.execute(
                    text("UPDATE regression_laws SET reference = :ref WHERE id = :id"),
                    {"ref": new_reference, "id": law_id},
                )

    except HTTPException:
        raise
    except Exception as exc:
        logger.warning("DB update failed in patch_regression_law: %s", exc)
        exc_str = str(exc).lower()
        if "unique" in exc_str or "duplicate" in exc_str:
            raise HTTPException(
                status_code=409,
                detail=f"A propellant named '{req.name}' already exists. Choose a different name.",
            )
        raise HTTPException(status_code=500, detail="Database update failed")

    return PatchRegressionLawResponse(
        id=law_id,
        name=new_name,
        reference=new_reference,
        message=f"Regression law {law_id} updated.",
    )


@router.delete("/regression-laws/{law_id}", response_model=DeleteRegressionLawResponse)
async def delete_regression_law(law_id: int) -> DeleteRegressionLawResponse:
    """
    Delete a single regression law record by its id.
    The parent propellant row is retained; only the regression_laws row is removed.
    """
    engine = _get_engine()
    if not engine:
        raise HTTPException(status_code=503, detail="Database not available")

    try:
        with engine.begin() as conn:
            result = conn.execute(
                text("DELETE FROM regression_laws WHERE id = :id RETURNING id"),
                {"id": law_id},
            )
            row = result.fetchone()
            if row is None:
                raise HTTPException(status_code=404, detail=f"Regression law {law_id} not found")
    except HTTPException:
        raise
    except Exception as exc:
        logger.warning("DB delete failed in delete_regression_law: %s", exc)
        raise HTTPException(status_code=500, detail="Database delete failed")

    return DeleteRegressionLawResponse(
        deleted_id=law_id,
        message=f"Regression law {law_id} has been deleted.",
    )


@router.get("/regression-laws/{law_id}/data-points", response_model=CalibrationDataPointsResponse)
async def get_regression_law_data_points(law_id: int) -> CalibrationDataPointsResponse:
    """
    Return the original pressure/burn-rate data points stored for a saved regression law.
    Returns an empty list when no data points have been stored (e.g. legacy entries).
    """
    engine = _get_engine()
    if not engine:
        raise HTTPException(status_code=503, detail="Database not available")

    try:
        with engine.connect() as conn:
            law_row = conn.execute(
                text("SELECT id FROM regression_laws WHERE id = :id"),
                {"id": law_id},
            ).fetchone()
            if law_row is None:
                raise HTTPException(status_code=404, detail=f"Regression law {law_id} not found")

            rows = conn.execute(
                text(
                    "SELECT pressure_mpa, burn_rate_mm_s "
                    "FROM calibration_data_points "
                    "WHERE regression_law_id = :lid "
                    "ORDER BY pressure_mpa ASC"
                ),
                {"lid": law_id},
            ).fetchall()
    except HTTPException:
        raise
    except Exception as exc:
        logger.warning("DB query failed in get_regression_law_data_points: %s", exc)
        raise HTTPException(status_code=500, detail="Database query failed")

    points = [
        CalibrationDataPointOut(pressure_mpa=row[0], burn_rate_mm_s=row[1])
        for row in rows
    ]
    return CalibrationDataPointsResponse(law_id=law_id, data_points=points, total=len(points))


@router.post("/grain-profile", response_model=GrainProfile)
async def grain_profile_endpoint(req: GrainGeometryInput) -> GrainProfile:
    """
    Lightweight grain burn-back preview — no thermochemistry or IB solver required.
    Computes Ab vs web fraction and burn classification directly from geometry parameters.
    """
    gparams = req.model_dump()
    try:
        graw = compute_burn_profile(req.geometry_type, gparams)
    except Exception as exc:
        raise HTTPException(status_code=422, detail=f"Grain geometry computation failed: {exc}")

    wf_list = graw.get("web_fraction", [])
    Ab_list = graw.get("Ab_cm2", [])
    Kn_list = graw.get("Kn") or []

    if not Ab_list:
        raise HTTPException(status_code=422, detail="Grain geometry produced no burn profile points")

    points = [
        GrainProfilePoint(
            web_fraction=wf_list[i],
            Ab_cm2=Ab_list[i],
            Kn=Kn_list[i] if i < len(Kn_list) else None,
        )
        for i in range(len(wf_list))
    ]

    return GrainProfile(
        points=points,
        burn_classification=graw.get("burn_classification", "neutral"),
        web_thickness_mm=graw.get("web_thickness_mm", 0.0),
        Ab_initial_cm2=graw.get("Ab_initial_cm2", 0.0),
        Ab_final_cm2=graw.get("Ab_final_cm2", 0.0),
        Kn_initial=graw.get("Kn_initial"),
        Kn_final=graw.get("Kn_final"),
        throat_area_cm2=graw.get("throat_area_cm2"),
        geometry_type=graw.get("geometry_type", req.geometry_type),
        provenance=graw.get("provenance", "analytical_burnback"),
    )


@router.post("/geometry-compare", response_model=GeometryCompareResponse)
async def geometry_compare_endpoint(req: GeometryCompareRequest) -> GeometryCompareResponse:
    """
    Run the quasi-steady IB solver for all five grain geometry types using the same
    propellant formulation and shared grain dimensions.  Returns a thrust-time curve
    per geometry so the frontend can overlay them for a side-by-side comparison.
    """
    from app.services.interior_ballistics import rocket_motor_time_series

    comps = [c.model_dump() for c in req.components]

    tc = compute_thermochemistry(comps, req.propellant_class, req.chamber_pressure_mpa)
    engine = _get_engine()
    reg_result = _lookup_regression_knn(engine, comps, req.propellant_class)
    if reg_result is None:
        reg_result = _fallback_reference_law_result(req.propellant_class, comps)

    prop_params: dict[str, Any] = {
        "burn_rate_a":    reg_result.a,
        "burn_rate_n":    reg_result.n,
        "Isp_s":          tc.get("Isp_s"),
        "c_star_m_s":     tc.get("c_star_m_s"),
        "density_g_cm3":  tc.get("density_g_cm3", 1.70),
    }

    _GEOM_LABELS: dict[str, str] = {
        "bates":            "BATES",
        "cylindrical_core": "Cyl. Core",
        "finocyl":          "Finocyl",
        "star":             "Star",
        "end_burning":      "End-Burning",
    }

    curves: list[GeometryCompareCurve] = []
    for geom_type in ["bates", "cylindrical_core", "finocyl", "star", "end_burning"]:
        gparams: dict[str, Any] = {
            "geometry_type":     geom_type,
            "outer_diameter_mm": req.outer_diameter_mm,
            "port_diameter_mm":  req.port_diameter_mm,
            "segment_length_mm": req.segment_length_mm,
            "n_segments":        req.n_segments,
            "n_fins":            req.n_fins,
            "n_star_points":     req.n_star_points,
            "star_half_angle_deg": req.star_half_angle_deg,
        }
        try:
            graw = compute_burn_profile(geom_type, gparams)
        except Exception as exc:
            logger.warning("geometry-compare: burn profile failed for %s: %s", geom_type, exc)
            continue

        if not graw.get("Ab_cm2"):
            continue

        wf_list: list[float] = graw["web_fraction"]
        Ab_list: list[float] = graw["Ab_cm2"]
        ab_profile = [(wf_list[i], Ab_list[i] * 1e-4) for i in range(len(wf_list))]

        motor_params_d: dict[str, Any] = {
            "propellant_mass_kg":    req.propellant_mass_kg,
            "chamber_pressure_mpa":  req.chamber_pressure_mpa,
            "n_segments":            req.n_segments,
            "web_thickness_m":       max(float(graw.get("web_thickness_mm", 50.0)) * 1e-3, 1e-4),
            "geometry_type":         geom_type,
            "outer_diameter_mm":     req.outer_diameter_mm,
            "port_diameter_mm":      req.port_diameter_mm,
            "segment_length_mm":     req.segment_length_mm,
        }
        try:
            raw = rocket_motor_time_series(prop_params, motor_params_d, ab_profile=ab_profile)
        except Exception as exc:
            logger.warning("geometry-compare: IB solver failed for %s: %s", geom_type, exc)
            continue

        t_ms: list[float]    = raw.get("t_ms", [])
        thrust_n: list[float] = raw.get("thrust_n", [])
        if not t_ms or not thrust_n:
            continue

        curves.append(GeometryCompareCurve(
            geometry_type=geom_type,
            label=_GEOM_LABELS.get(geom_type, geom_type),
            burn_classification=graw.get("burn_classification", "neutral"),
            t_ms=t_ms,
            thrust_n=thrust_n,
            peak_thrust_n=raw.get("peak_thrust_n"),
            total_impulse_ns=raw.get("total_impulse_ns"),
            burn_time_s=raw.get("burn_time_s"),
        ))

    return GeometryCompareResponse(curves=curves)


@router.post("/evaluate/sweep")
async def evaluate_sweep_stream(req: EvaluateSweepRequest) -> StreamingResponse:
    """
    Streaming parametric sweep of the thermochemistry + nozzle-correction
    pipeline.  Sweeps chamber_pressure_mpa (sweep_axis='pc', 0.5–20 MPa) or
    nozzle_expansion_ratio (sweep_axis='eps', 2–200) over a logarithmic grid
    and emits one SSE event per point plus a terminal 'done' event.

    Event format:
        data: {"type": "point", "index": i, "total": n, "x": value,
               "isp_delivered_s": …, "c_star_m_s": …, "flame_temperature_k": …}\n\n
        data: {"type": "error", "message": "…"}\n\n   (on failure)
        data: {"type": "done"}\n\n
    """
    if req.sweep_axis == "pc":
        lo, hi = 0.5, 20.0
    else:
        lo, hi = 2.0, 200.0

    n = req.n_points
    x_values = [lo * (hi / lo) ** (i / (n - 1)) for i in range(n)]
    comps = [c.model_dump() for c in req.components]
    custom_aliases = _fetch_custom_aliases()

    async def _gen() -> AsyncGenerator[str, None]:
        for i, x in enumerate(x_values):
            pc  = x if req.sweep_axis == "pc" else req.chamber_pressure_mpa
            eps = x if req.sweep_axis == "eps" else req.nozzle_expansion_ratio
            try:
                tc = compute_thermochemistry(
                    comps, req.propellant_class, pc,
                    extra_aliases=custom_aliases or None,
                )
                nc = apply_nozzle_corrections(
                    isp_theoretical_s=tc.get("Isp_s"),
                    components=comps,
                    propellant_class=req.propellant_class,
                    expansion_ratio=float(eps),
                    platform=req.platform,
                )
                event: dict[str, object] = {
                    "type": "point",
                    "index": i,
                    "total": n,
                    "x": round(x, 6),
                    "isp_delivered_s":    nc.get("isp_delivered_s"),
                    "c_star_m_s":         tc.get("c_star_m_s"),
                    "flame_temperature_k": tc.get("T_flame_K"),
                }
            except Exception as exc:
                logger.warning("Sweep point %d failed: %s", i, exc)
                event = {
                    "type": "point",
                    "index": i,
                    "total": n,
                    "x": round(x, 6),
                    "isp_delivered_s":    None,
                    "c_star_m_s":         None,
                    "flame_temperature_k": None,
                }
            yield f"data: {json.dumps(event)}\n\n"

        yield f"data: {json.dumps({'type': 'done'})}\n\n"

    return StreamingResponse(
        _gen(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )


@router.post("/evaluate", response_model=EvaluateResponse)
async def evaluate_endpoint(req: EvaluateRequest) -> EvaluateResponse:
    """
    Full physics pipeline: thermochem → regression kNN → IB solver (if applicable) → sensitivity.
    Returns structured result with per-metric provenance tags.
    """
    comps = [c.model_dump() for c in req.components]
    is_rocket = req.platform.lower() in _ROCKET_PLATFORMS

    custom_aliases = _fetch_custom_aliases()
    tc = compute_thermochemistry(comps, req.propellant_class, req.chamber_pressure_mpa, extra_aliases=custom_aliases or None)

    # ── Detonation registration gate (task #888) ──────────────────────────
    # When EVERY detonating-role component lacks KJ registration compute_cj
    # returns None and the response would silently have no detonation
    # section. Surface a named warning through the thermochem
    # validation-warnings channel (rendered by validity notes / details).
    # Must run BEFORE the details dict is built so the warning is included.
    _det_gate_warnings = detonation_gate_diagnostics(comps)
    if _det_gate_warnings:
        tc["validation_warnings"] = list(tc.get("validation_warnings") or []) + _det_gate_warnings

    # ── Non-equilibrium nozzle corrections (Task #42) ─────────────────────────
    nozzle_eps = float(req.nozzle_expansion_ratio or 10.0)
    nc = apply_nozzle_corrections(
        isp_theoretical_s=tc.get("Isp_s"),
        components=comps,
        propellant_class=req.propellant_class,
        expansion_ratio=nozzle_eps,
        platform=req.platform,
    )
    tc["isp_delivered_s"]      = nc.get("isp_delivered_s")
    tc["correction_breakdown"] = nc.get("correction_breakdown")

    # ── Sea-level / altitude Isp correction (Task #73) ───────────────────────
    altitude_km = float(req.altitude_km) if req.altitude_km is not None else 0.0
    alt_isp = compute_altitude_isp(
        isp_delivered_s=nc.get("isp_delivered_s"),
        altitude_km=altitude_km,
        expansion_ratio=nozzle_eps,
        c_star_m_s=tc.get("c_star_m_s"),
        chamber_pressure_mpa=req.chamber_pressure_mpa,
        platform=req.platform,
    )
    tc["isp_sl_s"]             = alt_isp.get("isp_sl_s")
    tc["isp_sl_altitude_km"]   = alt_isp.get("altitude_km")
    tc["isp_sl_ambient_pa"]    = alt_isp.get("ambient_pressure_pa")

    # ── CEA station properties (rocket/missile only) ──────────────────────────
    nozzle_stations_raw: dict[str, Any] = {}
    if is_rocket:
        try:
            nozzle_stations_raw = compute_nozzle_stations(
                comps,
                req.propellant_class,
                req.chamber_pressure_mpa,
                expansion_ratio=nozzle_eps,
                case_name=req.name or "MJ-Engine",
            )
        except Exception as _ns_exc:
            logger.warning("compute_nozzle_stations failed (non-fatal): %s", _ns_exc)

    # Promote equilibrium mole fractions into the thermochem block so they are
    # always accessible at a stable top-level location, regardless of whether
    # the full nozzle-station calculation succeeded.
    _mf = nozzle_stations_raw.get("mole_fractions") or {}
    if _mf:
        tc["products_mole_fractions"] = _mf

    # Build combustion product distribution table from full chamber mole fractions
    if is_rocket and nozzle_stations_raw:
        _mf_chamber_full = (
            nozzle_stations_raw.get("mole_fractions_chamber_full")
            or nozzle_stations_raw.get("mole_fractions_chamber")
            or {}
        )
        _chamber_mw = float(
            (nozzle_stations_raw.get("chamber") or {}).get("MW") or 25.0
        )
        _cea_excl_sp = nozzle_stations_raw.get("cea_excluded_species") or []
        if _mf_chamber_full and _chamber_mw > 0:
            try:
                from app.services.bkw_eos import format_product_table_from_mole_fractions
                _comb_entries, _comb_excl = format_product_table_from_mole_fractions(
                    _mf_chamber_full, _chamber_mw, cea_excluded_species=_cea_excl_sp
                )
                tc["combustion_products"] = [
                    e if isinstance(e, dict) else e.model_dump()
                    for e in _comb_entries
                ]
                tc["combustion_excluded_products"] = _comb_excl
            except Exception as _cpe:
                logger.warning("Combustion product table failed (non-fatal): %s", _cpe)

    engine = _get_engine()
    reg_result = _lookup_regression_knn(engine, comps, req.propellant_class)
    if reg_result is None:
        reg_result = _fallback_reference_law_result(req.propellant_class, comps)

    ib_result: IBResult | None = None
    prop_params: dict[str, Any] = {
        "burn_rate_a": reg_result.a,
        "burn_rate_n": reg_result.n,
        "T_flame_K": tc.get("T_flame_K", 3000.0),
        "density_g_cm3": tc.get("density_g_cm3", 1.70),
        "Isp_s": tc.get("Isp_s"),
        "c_star_m_s": tc.get("c_star_m_s"),
    }

    # ── Resolve motor parameters (motor_params preferred; grain_geometry legacy) ─
    # motor_params is the canonical way to send grain geometry + propellant mass.
    # The legacy top-level grain_geometry field is still accepted for backward compat.
    _resolved_mp: MotorParams | None = req.motor_params
    if _resolved_mp is None and (req.grain_geometry is not None or req.charge_mass_g is not None):
        if req.charge_mass_g is None and req.grain_geometry is not None:
            # No explicit mass supplied — derive it from the grain geometry so the
            # IB integrator's mass budget is always consistent with geometric
            # web consumption.  Uses the thermochem density just computed.
            _auto_mass_kg = _geo_mass_kg(req.grain_geometry, tc.get("density_g_cm3", 1.70))
            logger.debug(
                "Auto-computed propellant mass %.3f kg from grain geometry "
                "(OD=%.1f mm, port=%.1f mm, L=%.1f mm × %d) at density %.3f g/cm³",
                _auto_mass_kg,
                req.grain_geometry.outer_diameter_mm,
                req.grain_geometry.port_diameter_mm,
                req.grain_geometry.segment_length_mm,
                req.grain_geometry.n_segments,
                tc.get("density_g_cm3", 1.70),
            )
        else:
            _auto_mass_kg = (req.charge_mass_g or 1000.0) / 1e3
        _resolved_mp = MotorParams(
            propellant_mass_kg=_auto_mass_kg,
            grain_geometry=req.grain_geometry,
        )

    # ── Grain geometry burn-back profile ─────────────────────────────────────
    grain_profile: GrainProfile | None = None
    ab_profile_for_ib: list[tuple[float, float]] | None = None

    _active_grain_geom = (_resolved_mp.grain_geometry if _resolved_mp else None)
    if is_rocket and _active_grain_geom is not None:
        gparams = _active_grain_geom.model_dump()
        graw = compute_burn_profile(_active_grain_geom.geometry_type, gparams)
        if graw.get("Ab_cm2"):
            wf_list = graw["web_fraction"]
            Ab_list = graw["Ab_cm2"]
            Kn_list = graw.get("Kn") or []
            points = [
                GrainProfilePoint(
                    web_fraction=wf_list[i],
                    Ab_cm2=Ab_list[i],
                    Kn=Kn_list[i] if i < len(Kn_list) else None,
                )
                for i in range(len(wf_list))
            ]
            grain_profile = GrainProfile(
                points=points,
                burn_classification=graw.get("burn_classification", "neutral"),
                web_thickness_mm=graw.get("web_thickness_mm", 0.0),
                Ab_initial_cm2=graw.get("Ab_initial_cm2", 0.0),
                Ab_final_cm2=graw.get("Ab_final_cm2", 0.0),
                Kn_initial=graw.get("Kn_initial"),
                Kn_final=graw.get("Kn_final"),
                throat_area_cm2=graw.get("throat_area_cm2"),
                geometry_type=graw.get("geometry_type", _active_grain_geom.geometry_type),
                provenance=graw.get("provenance", "analytical_burnback"),
                outer_diameter_mm=_active_grain_geom.outer_diameter_mm,
                port_diameter_mm=_active_grain_geom.port_diameter_mm,
                segment_length_mm=_active_grain_geom.segment_length_mm,
                n_segments=_active_grain_geom.n_segments,
                auto_sized=False,
            )
            # Convert Ab from cm² → m² for IB integrator
            ab_profile_for_ib = [
                (wf_list[i], Ab_list[i] * 1e-4)   # cm² → m²
                for i in range(len(wf_list))
            ]

    if is_rocket and req.include_time_series:
        from app.services.interior_ballistics import rocket_motor_time_series
        web_thickness_m = (
            (grain_profile.web_thickness_mm * 1e-3)
            if grain_profile and grain_profile.web_thickness_mm > 0
            else 0.05
        )
        motor_params: dict[str, Any] = {
            "propellant_mass_kg": (
                _resolved_mp.propellant_mass_kg
                if _resolved_mp is not None
                else (req.charge_mass_g or 1000.0) / 1e3
            ),
            "chamber_pressure_mpa": req.chamber_pressure_mpa,
            "n_segments": _active_grain_geom.n_segments if _active_grain_geom else 4,
            "web_thickness_m": web_thickness_m,
            **(
                {
                    "geometry_type": _active_grain_geom.geometry_type,
                    "outer_diameter_mm": _active_grain_geom.outer_diameter_mm,
                    "port_diameter_mm": _active_grain_geom.port_diameter_mm,
                    "segment_length_mm": _active_grain_geom.segment_length_mm,
                }
                if _active_grain_geom is not None
                else {}
            ),
        }
        raw_ib = rocket_motor_time_series(
            prop_params, motor_params, ab_profile=ab_profile_for_ib
        )
        ib_result = IBResult(**raw_ib)
    elif not is_rocket:
        gp = req.gun_params
        if gp is None:
            from app.schemas.ballistics import GunParams
            gp = GunParams()
        gun_prop_params = {
            **prop_params,
            "charge_mass_g": req.charge_mass_g or 5.0,
            "covolume_m3_kg": 0.001,
            "molar_mass_g_mol": 25.0,
        }
        gun_params_dict: dict[str, Any] = {
            "bore_diameter_mm": gp.bore_diameter_mm,
            "barrel_length_mm": gp.barrel_length_mm,
            "projectile_mass_g": gp.projectile_mass_g,
            "initial_volume_cm3": gp.initial_volume_cm3,
            "friction_coeff": gp.friction_coeff,
        }
        raw_ib = simulate_gun_charge(gun_prop_params, gun_params_dict)
        ib_result = IBResult(**raw_ib)

    sens_raw = estimate_sensitivity(comps, req.propellant_class)
    sens = SensitivityResult(**sens_raw)

    kin_raw = estimate_blend_kinetics(comps)
    kin_tto = [
        TimeToOnsetPoint(**pt) for pt in kin_raw.pop("time_to_onset", [])
    ]
    kinetics = KineticsResult(**kin_raw, time_to_onset=kin_tto)

    age_raw = compute_ageing(comps, req.storage_temp_c)
    age_curves = [
        AgeingCurveAtTemp(
            temp_c=c["temp_c"],
            service_life_years=c["service_life_years"],
            curve=[AgeingCurvePoint(**pt) for pt in c["curve"]],
        )
        for c in age_raw.pop("curves", [])
    ]
    # Pre-compute mission profile with default Temperate preset
    _temperate = REGION_PRESETS["Temperate"]
    _mp = compute_ageing_mission_profile(comps, _temperate)
    ageing = AgeingResult(
        **age_raw,
        curves=age_curves,
        mission_profile_monthly_temps=_temperate,
        mission_profile_service_life_years=_mp.get("service_life_years"),
        mission_profile_effective_temp_c=_mp.get("effective_temp_c"),
    )

    burn_rate_at_ref = predict_burn_rate(req.chamber_pressure_mpa, reg_result.a, reg_result.n)

    top_metrics: dict[str, Any] = {
        "specific_impulse_s": tc.get("Isp_s"),
        "mission_profile_service_life_years": ageing.mission_profile_service_life_years,
        "isp_delivered_s": tc.get("isp_delivered_s"),
        "isp_sl_s": tc.get("isp_sl_s"),
        "isp_sl_altitude_km": tc.get("isp_sl_altitude_km"),
        "isp_sl_ambient_pa": tc.get("isp_sl_ambient_pa"),
        "c_star_m_s": tc.get("c_star_m_s"),
        "flame_temperature_k": tc.get("T_flame_K"),
        "density_g_cm3": tc.get("density_g_cm3"),
        "burning_rate_mm_s": burn_rate_at_ref,
        "reference_pressure_mpa": req.chamber_pressure_mpa,
        "pressure_exponent_n": reg_result.n,
    }

    if ib_result:
        top_metrics["peak_chamber_pressure_mpa"] = ib_result.peak_pressure_mpa
        top_metrics["muzzle_velocity_m_s"] = ib_result.muzzle_velocity_m_s
        top_metrics["burn_time_s"] = ib_result.burn_time_s
        if ib_result.peak_thrust_n is not None:
            top_metrics["peak_thrust_n"] = ib_result.peak_thrust_n
        if ib_result.total_impulse_ns is not None:
            top_metrics["total_impulse_ns"] = ib_result.total_impulse_ns

    ib_prov = ib_result.provenance if ib_result else None

    provenance_tags = _build_provenance_tags(
        tc.get("provenance", "stub_heuristic"),
        reg_result.provenance,
        ib_prov,
        sens.provenance,
    )

    details: dict[str, Any] = {
        "regression_coefficients": {
            "a": reg_result.a,
            "n": reg_result.n,
            "r2": reg_result.r2,
            "law_form": reg_result.law_form,
            "reference": reg_result.reference,
            "provenance": reg_result.provenance,
            "adjustment_notes": reg_result.adjustment_notes,
        },
        "ib_assumptions": ib_result.assumptions if ib_result else [],
        "thermochem_provenance": tc.get("provenance"),
        "thermochem_note": tc.get("note"),
        "thermochem_validation_warnings": tc.get("validation_warnings", []),
        "detected_propellant_class": tc.get("detected_propellant_class"),
        "correction_breakdown": tc.get("correction_breakdown"),
        "citations": [
            "Sutton, G.P. & Biblarz, O. (2016). Rocket Propulsion Elements (9th ed.). Wiley.",
            "Carlucci, D.E. & Jacobson, S.S. (2018). Ballistics: Theory and Design of Guns and Ammunition (3rd ed.). CRC Press.",
            "Corner, J. (1950). Theory of the Interior Ballistics of Guns. Wiley.",
            "Kubota, N. (2015). Propellants and Explosives (3rd ed.). Wiley-VCH.",
            "Gordon & McBride (1994). NASA RP-1311. Computer Program for Complex Chemical Equilibrium Compositions (CEA).",
        ],
        "charge_mass_g": req.charge_mass_g,
        "chamber_pressure_mpa": req.chamber_pressure_mpa,
        "geo_mass_kg": (
            round(_geo_mass_kg(_active_grain_geom, tc.get("density_g_cm3", 1.70)), 4)
            if _active_grain_geom is not None
            else None
        ),
    }

    # Attach time-series to details so frontend can render charts
    if ib_result:
        if is_rocket and ib_result.t_ms:
            details["rocket_time_series"] = {
                "t_ms": ib_result.t_ms,
                "pc_mpa": ib_result.pressure_mpa,  # pressure_mpa holds Pc for rockets
                "thrust_n": ib_result.thrust_n,
                "peak_thrust_n": ib_result.peak_thrust_n,
                "total_impulse_ns": ib_result.total_impulse_ns,
                "burn_time_s": ib_result.burn_time_s,
            }
        elif not is_rocket and ib_result.time_s:
            details["ib_time_series"] = {
                "time_s": ib_result.time_s,
                "pressure_mpa": ib_result.pressure_mpa,
                "velocity_m_s": ib_result.velocity_m_s,
                "position_m": ib_result.position_m,
            }

    physics_conf = _physics_confidence(
        tc.get("provenance", "stub_heuristic"),
        reg_result.provenance,
        ib_prov,
    )

    sweep_raw = compute_isp_of_sweep(
        comps,
        req.propellant_class,
        req.chamber_pressure_mpa,
        of_min=req.of_min,
        of_max=req.of_max,
    )
    isp_of_curve = IspOfCurve(
        curve=[IspOfPoint(**p) for p in sweep_raw.get("curve", [])],
        current_of=sweep_raw.get("current_of"),
        optimal_of=sweep_raw.get("optimal_of"),
        optimal_isp_s=sweep_raw.get("optimal_isp_s"),
        provenance=sweep_raw.get("provenance", "unavailable"),
        note=sweep_raw.get("note"),
        of_range=sweep_raw.get("of_range"),
        propellant_class=sweep_raw.get("propellant_class"),
    )

    # ── ε sweep: delivered Isp vs nozzle expansion ratio (rocket/missile only) ─
    isp_eps_curve: IspEpsCurve | None = None
    if is_rocket:
        eps_raw = isp_eps_sweep(
            isp_theoretical_s=tc.get("Isp_s"),
            components=comps,
            propellant_class=req.propellant_class,
            eps_current=nozzle_eps,
            platform=req.platform,
        )
        isp_eps_curve = IspEpsCurve(
            curve=[IspEpsPoint(**p) for p in eps_raw.get("curve", [])],
            current_eps=eps_raw.get("current_eps", nozzle_eps),
            current_isp_s=eps_raw.get("current_isp_s"),
            provenance=eps_raw.get("provenance", "correction_factors_literature"),
        )

    ref_law_data = get_reference_law(req.propellant_class)
    reference_law = (
        ReferenceLaw(
            a=ref_law_data["a"],
            n=ref_law_data["n"],
            label=ref_law_data.get("label", req.propellant_class),
            pressure_min_mpa=ref_law_data.get("pressure_min_mpa"),
            pressure_max_mpa=ref_law_data.get("pressure_max_mpa"),
            citation=ref_law_data.get("reference"),
        )
        if ref_law_data
        else None
    )

    # ── CJ detonation model (Kamlet-Jacobs, high-energy formulations only) ─
    detonation: DetonationResult | None = None
    try:
        _custom_chno, _custom_hf_kj_g = _fetch_custom_hf_data(comps)
        det_raw = compute_cj(
            comps,
            custom_jwl=dict(req.custom_jwl) if req.custom_jwl else None,
            initial_temp_c=req.initial_temp_c,
            custom_chno=_custom_chno or None,
            custom_hf_kj_g=_custom_hf_kj_g or None,
        )
        if det_raw is not None:
            detonation = DetonationResult(**det_raw)
    except Exception as _det_exc:
        logger.warning("Detonation CJ model failed (non-fatal): %s", _det_exc)

    solver_blocks = _build_solver_blocks(
        tc=tc,
        ib_result=ib_result,
        sens=sens,
        ageing=ageing,
        is_rocket=is_rocket,
        top_metrics=top_metrics,
        isp_of_curve=isp_of_curve,
        isp_eps_curve=isp_eps_curve,
        detonation=detonation,
        platform=req.platform,
    )

    nozzle_stations: NozzleStations | None = None
    if nozzle_stations_raw:
        try:
            nozzle_stations = NozzleStations.model_validate(nozzle_stations_raw)
        except Exception as _nse:
            logger.warning("NozzleStations validation failed (non-fatal): %s", _nse)

    return EvaluateResponse(
        name=req.name,
        platform=req.platform,
        objective=req.objective,
        propellant_class=req.propellant_class,
        thermochem=ThermochemResult.model_validate(
            {k: v for k, v in {k: tc.get(k) for k in ThermochemResult.model_fields}.items() if v is not None}
        ),
        regression=reg_result,
        interior_ballistics=ib_result,
        sensitivity=sens,
        kinetics=kinetics,
        ageing=ageing,
        detonation=detonation,
        top_metrics=top_metrics,
        provenance_tags=provenance_tags,
        details=details,
        physics_confidence=physics_conf,
        isp_of_curve=isp_of_curve,
        isp_eps_sweep=isp_eps_curve,
        grain_profile=grain_profile,
        reference_law=reference_law,
        solver_blocks=solver_blocks,
        nozzle_stations=nozzle_stations,
    )


@router.post("/cea-report")
async def cea_report_endpoint(req: EvaluateRequest) -> StreamingResponse:
    """
    Generate and return a NASA CEA-equivalent formatted text report for the given
    propellant formulation.  The response is a plain-text file attachment.
    """
    comps     = [c.model_dump() for c in req.components]
    nozzle_eps = float(req.nozzle_expansion_ratio or 10.0)
    try:
        raw = compute_nozzle_stations(
            comps,
            req.propellant_class,
            req.chamber_pressure_mpa,
            expansion_ratio=nozzle_eps,
            case_name=req.name or "MJ-Engine",
        )
        report = raw.get("report_text") or generate_cea_report(
            raw, comps, req.name or "MJ-Engine", req.chamber_pressure_mpa
        )
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"CEA report generation failed: {exc}")

    safe_name = (req.name or "cea_report").replace(" ", "_").replace("/", "-")[:60]
    return StreamingResponse(
        iter([report]),
        media_type="text/plain; charset=utf-8",
        headers={
            "Content-Disposition": f'attachment; filename="{safe_name}_cea_report.txt"',
        },
    )


@router.post("/optimize", response_model=OptimizeResponse)
async def optimize_endpoint(req: OptimizeRequest) -> OptimizeResponse:
    """
    Composition optimizer: coarse simplex-grid sweep + SLSQP local refinement.

    Returns top-N ranked compositions for the requested objective and constraints.
    Each candidate includes composition fractions and key physics metrics.
    """
    max_pool = 8 if req.method == "grid_slsqp" else 12
    if len(req.pool) < 2 or len(req.pool) > max_pool:
        raise HTTPException(
            status_code=422,
            detail=f"pool must contain 2–{max_pool} components for method '{req.method}'",
        )
    if len(req.constraints) > 3:
        raise HTTPException(
            status_code=422,
            detail="At most 3 constraints are supported",
        )
    if req.objective == "match_targets":
        if not req.targets:
            raise HTTPException(
                status_code=422,
                detail="At least one target is required for the match_targets objective",
            )
        if len(req.targets) > 3:
            raise HTTPException(status_code=422, detail="At most 3 targets are supported")

    pool_dicts = [item.model_dump() for item in req.pool]
    constraints_dicts = [c.model_dump() for c in req.constraints]
    targets_dicts = [t.model_dump() for t in req.targets]
    weights_dict = req.weights.model_dump() if req.weights else None

    try:
        result = run_optimizer(
            pool=pool_dicts,
            objective=req.objective,
            weights=weights_dict,
            constraints=constraints_dicts,
            propellant_class=req.propellant_class,
            chamber_pressure_mpa=req.chamber_pressure_mpa,
            top_n=req.top_n,
            method=req.method,
            n_initial_points=req.n_initial_points,
            population_size=req.population_size,
            n_generations=req.n_generations,
            targets=targets_dicts,
        )
    except Exception as exc:
        logger.exception("Optimizer failed: %s", exc)
        raise HTTPException(status_code=500, detail=f"Optimizer error: {exc}")

    candidates = [
        OptimizationCandidate(
            rank=c["rank"],
            score=c["score"],
            composition=[
                OptimizationCandidateComposition(**comp)
                for comp in c["composition"]
            ],
            isp_s=c.get("isp_s"),
            c_star_m_s=c.get("c_star_m_s"),
            t_flame_k=c.get("t_flame_k"),
            density_g_cm3=c.get("density_g_cm3"),
            impact_j=c.get("impact_j"),
            friction_n=c.get("friction_n"),
            burn_rate_mm_s=c.get("burn_rate_mm_s"),
            burn_time_proxy=c.get("burn_time_proxy"),
            provenance_tc=c.get("provenance_tc", "stub_heuristic"),
            cj_velocity_m_s=c.get("cj_velocity_m_s"),
            cj_pressure_gpa=c.get("cj_pressure_gpa"),
            cj_temperature_k=c.get("cj_temperature_k"),
            particle_velocity_m_s=c.get("particle_velocity_m_s"),
            cj_sound_velocity_m_s=c.get("cj_sound_velocity_m_s"),
            charge_density_g_cm3=c.get("charge_density_g_cm3"),
            heat_of_detonation_kj_kg=c.get("heat_of_detonation_kj_kg"),
            detonation_warnings=c.get("detonation_warnings"),
            detonation_notes=c.get("detonation_notes"),
            target_results=c.get("target_results"),
            feasible=c.get("feasible"),
        )
        for c in result["candidates"]
    ]

    from app.schemas.ballistics import BeforeAfterRow as _BAR
    ba_raw = result.get("before_after")
    before_after_out = (
        [_BAR(**row) for row in ba_raw]
        if ba_raw else None
    )

    return OptimizeResponse(
        candidates=candidates,
        n_evaluated=result["n_evaluated"],
        n_feasible=result["n_feasible"],
        objective=result["objective"],
        provenance=result["provenance"],
        note=result.get("note"),
        before_after=before_after_out,
        feasible=result.get("feasible"),
        bottleneck_targets=result.get("bottleneck_targets"),
    )


@router.post("/optimize/stream")
async def optimize_stream_endpoint(req: OptimizeRequest) -> StreamingResponse:
    """
    Streaming SSE variant of the composition optimiser.

    Emits progress events while the grid search runs, then a final 'result'
    event containing the full OptimizeResponse payload.  No second request
    is needed — the last SSE message carries the complete candidate list.

    Event format:
        data: {"type": "progress", "evaluated": N, "feasible": M, "top_score": X}\n\n
        data: {"type": "result", ...OptimizeResponse fields...}\n\n
    """
    max_pool_stream = 8 if req.method == "grid_slsqp" else 12
    if len(req.pool) < 2 or len(req.pool) > max_pool_stream:
        raise HTTPException(status_code=422, detail=f"pool must contain 2–{max_pool_stream} components for method '{req.method}'")
    if len(req.constraints) > 3:
        raise HTTPException(status_code=422, detail="At most 3 constraints are supported")
    if req.objective == "match_targets":
        if not req.targets:
            raise HTTPException(
                status_code=422,
                detail="At least one target is required for the match_targets objective",
            )
        if len(req.targets) > 3:
            raise HTTPException(status_code=422, detail="At most 3 targets are supported")

    pool_dicts = [item.model_dump() for item in req.pool]
    constraints_dicts = [c.model_dump() for c in req.constraints]
    targets_dicts = [t.model_dump() for t in req.targets]
    weights_dict = req.weights.model_dump() if req.weights else None

    loop = asyncio.get_event_loop()
    queue: asyncio.Queue[dict[str, Any] | None] = asyncio.Queue()

    def _progress_cb(evaluated: int, feasible: int, top_score: float | None) -> None:
        event = {"type": "progress", "evaluated": evaluated, "feasible": feasible}
        if top_score is not None:
            event["top_score"] = round(float(top_score), 4)
        loop.call_soon_threadsafe(queue.put_nowait, event)

    def _run_sync() -> dict[str, Any]:
        return run_optimizer(
            pool=pool_dicts,
            objective=req.objective,
            weights=weights_dict,
            constraints=constraints_dicts,
            propellant_class=req.propellant_class,
            chamber_pressure_mpa=req.chamber_pressure_mpa,
            top_n=req.top_n,
            method=req.method,
            n_initial_points=req.n_initial_points,
            population_size=req.population_size,
            n_generations=req.n_generations,
            progress_callback=_progress_cb,
            targets=targets_dicts,
        )

    async def _event_generator() -> AsyncGenerator[str, None]:
        future = loop.run_in_executor(None, _run_sync)

        while not future.done():
            try:
                event = await asyncio.wait_for(queue.get(), timeout=0.2)
                yield f"data: {json.dumps(event)}\n\n"
            except asyncio.TimeoutError:
                yield ": keepalive\n\n"

        # Drain any remaining progress events that arrived before future completed
        while not queue.empty():
            event = queue.get_nowait()
            yield f"data: {json.dumps(event)}\n\n"

        try:
            result = await future
        except Exception as exc:
            logger.exception("Optimizer stream failed: %s", exc)
            yield f"data: {json.dumps({'type': 'error', 'message': str(exc)})}\n\n"
            return

        candidates_out = []
        for c in result["candidates"]:
            candidates_out.append({
                "rank":            c["rank"],
                "score":           c["score"],
                "composition":     c["composition"],
                "isp_s":           c.get("isp_s"),
                "c_star_m_s":      c.get("c_star_m_s"),
                "t_flame_k":       c.get("t_flame_k"),
                "density_g_cm3":   c.get("density_g_cm3"),
                "impact_j":        c.get("impact_j"),
                "friction_n":      c.get("friction_n"),
                "burn_rate_mm_s":  c.get("burn_rate_mm_s"),
                "burn_time_proxy": c.get("burn_time_proxy"),
                "provenance_tc":   c.get("provenance_tc", "stub_heuristic"),
                # Composition Optimiser Pro (match_targets) fields — present
                # only when the request selected up to 3 target parameters.
                "cj_velocity_m_s":       c.get("cj_velocity_m_s"),
                "cj_pressure_gpa":       c.get("cj_pressure_gpa"),
                "cj_temperature_k":      c.get("cj_temperature_k"),
                "particle_velocity_m_s": c.get("particle_velocity_m_s"),
                "cj_sound_velocity_m_s": c.get("cj_sound_velocity_m_s"),
                "charge_density_g_cm3":  c.get("charge_density_g_cm3"),
                "heat_of_detonation_kj_kg": c.get("heat_of_detonation_kj_kg"),
                "detonation_warnings":   c.get("detonation_warnings"),
                "detonation_notes":      c.get("detonation_notes"),
                "target_results":        c.get("target_results"),
                "feasible":              c.get("feasible"),
            })

        final_event = {
            "type":         "result",
            "candidates":   candidates_out,
            "n_evaluated":  result["n_evaluated"],
            "n_feasible":   result["n_feasible"],
            "objective":    result["objective"],
            "provenance":   result["provenance"],
            "note":         result.get("note"),
            "before_after": result.get("before_after"),
            "feasible":             result.get("feasible"),
            "bottleneck_targets":   result.get("bottleneck_targets"),
        }
        yield f"data: {json.dumps(final_event)}\n\n"

    return StreamingResponse(
        _event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",
        },
    )


@router.get("/bkw-validate")
async def bkw_validate():
    """
    Run BKWN EOS calibration validation against EXPLO5 v6.05 reference data.

    Returns a per-compound table of VoD and P_CJ errors for the seven
    calibration compounds (RDX, HMX, PETN, TNT, TATB, NTO, Composition B).
    Each compound is evaluated at its TMD reference density using the
    Kamlet-Jacobs engine with BKWN P_CJ correction factors.

    Source: Sućeska (1999, 2012) EXPLO5 v6.05; Dobratz & Crawford (1985).
    """
    rows: list[dict] = []
    all_pass = True

    for compound, ref in EXPLO5_REFERENCE.items():
        result = compute_cj([
            {"component": compound, "role": "high_explosive", "mass_fraction": 1.0}
        ])
        if result is None:
            rows.append({"compound": compound, "error": "not found in engine"})
            all_pass = False
            continue

        validation = _bkw_validate_result(compound, result["D_m_per_s"], result["P_GPa"])
        validation["rho_engine_g_cm3"] = round(result["rho_charge_g_cm3"], 3)
        validation["rho_explo5_g_cm3"] = ref["rho0_g_cm3"]
        validation["bkw_p_correction"] = result.get("bkw_p_correction", 1.0)
        # Append EXPLO5-equivalent derived CJ parameters (KJ γ=3)
        for _key in (
            "u_p_m_per_s", "c_J_m_per_s", "rho_products_g_cm3",
            "V_products_cm3_g", "gamma_CJ", "gas_volume_STP_dm3_kg",
            "oxygen_balance_pct", "compression_energy_kJ_kg",
        ):
            validation[_key] = result.get(_key)
        rows.append(validation)

        if not validation.get("overall_pass", True):
            all_pass = False

    n_pass = sum(1 for r in rows if r.get("overall_pass"))

    return {
        "validation": "BKWN calibration vs EXPLO5 v6.05",
        "bkwn_constants": {
            "alpha": 0.50,
            "beta":  0.38,
            "kappa": 9.41,
            "theta": 4250.0,
        },
        "overall_pass": all_pass,
        "n_compounds": len(EXPLO5_REFERENCE),
        "n_pass": n_pass,
        "compounds": rows,
        "provenance": "kamlet_jacobs_bkwn_calibrated",
        "references": [
            "Sućeska M. (1999). Calculation of Detonation Parameters by EXPLO5. "
            "Mater. Sci. Forum 327-328, 549-554.",
            "Sućeska M. (2012). EXPLO5 – Computer Program for Detonation Parameters "
            "Calculation. 34th Int. Annual Conf. ICT, Karlsruhe.",
            "Dobratz B.M. & Crawford P.C. (1985). LLNL Explosives Handbook. UCRL-52997.",
        ],
    }
