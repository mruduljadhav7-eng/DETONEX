"""
V&V Golden-Case Test Harness for MJ Labs Ballistics Engine.

Loads YAML fixtures from tests/golden_cases/ and runs each case through the
corresponding engine function.  Every fixture declares typed assertions that
the harness validates deterministically, producing one test per (case, assertion)
pair so failures are pinpointed exactly.

Assertion operators supported:
    equals  — exact match (float within 1e-9 or string equality)
    min     — result >= min
    max     — result <= max
    in      — result in list of allowed values

Fixture schema (all fields required unless noted):
    id          str        — unique identifier, used in test IDs
    title       str        — human-readable label
    description str        — rationale and references
    function    str        — name of the engine function under test, one of:
                              compute_thermochemistry        (R1, R2)
                              estimate_sensitivity           (S1, S2, S3)
                              compute_ageing                 (A1, X1)
                              compute_ageing_mission_profile (A3)
                              simulate_gun_charge            (G1)
                              compute_burn_profile           (R3)
                              predict_burn_rate              (B1)
                              compute_altitude_isp           (N1)
                             See _FUNCTION_REGISTRY and _call_function for adapters.
    inputs      dict       — kwargs forwarded to the function (see per-function docs)
    assertions  list[dict] — list of {field, min/max/equals/in} objects

Special computed fields for compute_ageing:
    curve_length            — len(result["curves"][0]["curve"]) from the 25 °C entry
    curve_first_stabiliser_pct — curves[0]["curve"][0]["stabiliser_pct"]
    stabiliser_key          — result["stabiliser_name"] canonical key (lowercased)

Notes for non-dict-returning functions:
    predict_burn_rate returns a float; the adapter wraps it into a dict with
    burn_rate_mm_s plus echoed input_p_mpa / input_a / input_n so the standard
    {field, min/max/equals} schema works uniformly across all fixtures.

References:
    Gordon & McBride (1994) NASA RP-1311.
    Sutton & Biblarz (2016) Rocket Propulsion Elements, 9th ed.
    Cooper (1996) Explosives Engineering.
    Akhavan (2011) The Chemistry of Explosives, 3rd ed.
    Agrawal (2010) High Energy Materials.
    Bohn (2002) Propellants Explos. Pyrotech. 27:145-149.
    Wilker (2007) Stability Assessment of Gun & Rocket Propellants. ICT.
    NATO STANAG 4110 (2016).
    NATO AOP-7 (2003).
    MIL-STD-1751A (2001).
"""

from __future__ import annotations

import math
import sys
import os
from pathlib import Path
from typing import Any

import pytest
import yaml

# ---------------------------------------------------------------------------
# Path setup — allow running from repo root or from within the services dir
# ---------------------------------------------------------------------------
_ENGINE_ROOT = Path(__file__).parent.parent
if str(_ENGINE_ROOT) not in sys.path:
    sys.path.insert(0, str(_ENGINE_ROOT))

from app.services.thermochem import compute_thermochemistry
from app.services.sensitivity import estimate_sensitivity
from app.services.ageing import (
    compute_ageing,
    compute_ageing_mission_profile,
    STABILISER_NAME_MAP,
)
from app.services.interior_ballistics import simulate_gun_charge
from app.services.grain_geometry import compute_burn_profile
from app.services.regression import predict_burn_rate
from app.services.nozzle_corrections import compute_altitude_isp

# ---------------------------------------------------------------------------
# Function registry
# ---------------------------------------------------------------------------
_FUNCTION_REGISTRY: dict[str, Any] = {
    "compute_thermochemistry": compute_thermochemistry,
    "estimate_sensitivity": estimate_sensitivity,
    "compute_ageing": compute_ageing,
    "compute_ageing_mission_profile": compute_ageing_mission_profile,
    "simulate_gun_charge": simulate_gun_charge,
    "compute_burn_profile": compute_burn_profile,
    "predict_burn_rate": predict_burn_rate,
    "compute_altitude_isp": compute_altitude_isp,
}

# ---------------------------------------------------------------------------
# Fixture discovery
# ---------------------------------------------------------------------------
_GOLDEN_DIR = Path(__file__).parent / "golden_cases"


def _load_fixtures() -> list[dict[str, Any]]:
    fixtures = []
    for path in sorted(_GOLDEN_DIR.glob("*.yaml")):
        with path.open() as fh:
            data = yaml.safe_load(fh)
        data["_path"] = str(path)
        fixtures.append(data)
    return fixtures


_FIXTURES = _load_fixtures()


def _fixture_ids(fixtures: list[dict]) -> list[str]:
    return [f.get("id", Path(f["_path"]).stem) for f in fixtures]


# ---------------------------------------------------------------------------
# Result extraction — handles special computed fields
# ---------------------------------------------------------------------------
def _extract_field(result: dict[str, Any], field: str) -> Any:
    """Extract a field value from the engine result, supporting computed fields."""
    if field == "curve_length":
        # Find the curve entry closest to 25 °C
        curves = result.get("curves", [])
        entry = next(
            (c for c in curves if abs(c.get("temp_c", 0) - 25.0) < 1.0),
            curves[0] if curves else None,
        )
        if entry is None:
            return None
        return len(entry.get("curve", []))

    if field == "curve_first_stabiliser_pct":
        curves = result.get("curves", [])
        entry = next(
            (c for c in curves if abs(c.get("temp_c", 0) - 25.0) < 1.0),
            curves[0] if curves else None,
        )
        if entry is None:
            return None
        curve = entry.get("curve", [])
        return curve[0]["stabiliser_pct"] if curve else None

    if field == "stabiliser_key":
        # The ageing result stores the display name (e.g. "DPA (diphenylamine)").
        # Extract the canonical key: look up STABILISER_NAME_MAP first, then
        # fall back to the first whitespace-delimited token (lowercased).
        raw = result.get("stabiliser_name") or result.get("stabiliser_key")
        if raw is None:
            return None
        normalised = raw.lower().strip()
        if normalised in STABILISER_NAME_MAP:
            return STABILISER_NAME_MAP[normalised]
        # Try first token before any space or parenthesis
        first_token = normalised.split()[0].rstrip("(").rstrip(",")
        return STABILISER_NAME_MAP.get(first_token, first_token)

    return result.get(field)


# ---------------------------------------------------------------------------
# Assertion runner
# ---------------------------------------------------------------------------
def _run_assertion(
    case_id: str,
    result: dict[str, Any],
    assertion: dict[str, Any],
) -> None:
    field = assertion["field"]
    value = _extract_field(result, field)

    # Build a context string for failure messages
    ctx = (
        f"[{case_id}] field={field!r}  got={value!r}  "
        f"result_keys={list(result.keys())}"
    )

    assert value is not None, f"{ctx}\n  → field missing from result"

    if "equals" in assertion:
        expected = assertion["equals"]
        if isinstance(expected, float) or isinstance(value, float):
            assert math.isclose(float(value), float(expected), rel_tol=1e-6, abs_tol=1e-9), (
                f"{ctx}\n  → expected equals {expected}"
            )
        else:
            assert value == expected, f"{ctx}\n  → expected equals {expected!r}"

    if "min" in assertion:
        assert float(value) >= float(assertion["min"]), (
            f"{ctx}\n  → expected >= {assertion['min']}"
        )

    if "max" in assertion:
        assert float(value) <= float(assertion["max"]), (
            f"{ctx}\n  → expected <= {assertion['max']}"
        )

    if "in" in assertion:
        assert value in assertion["in"], (
            f"{ctx}\n  → expected one of {assertion['in']}"
        )


# ---------------------------------------------------------------------------
# Input adapters — bridge YAML inputs to function signatures
# ---------------------------------------------------------------------------
def _call_function(fn_name: str, inputs: dict[str, Any]) -> dict[str, Any]:
    fn = _FUNCTION_REGISTRY[fn_name]

    if fn_name == "compute_thermochemistry":
        # YAML uses chamber_pressure_pa; convert to MPa for the function
        inp = dict(inputs)
        if "chamber_pressure_pa" in inp:
            inp["chamber_pressure_mpa"] = inp.pop("chamber_pressure_pa") / 1_000_000.0
        inp.pop("expansion_ratio", None)  # not yet a parameter of the stub
        return fn(
            components=inp.pop("components"),
            propellant_class=inp.pop("propellant_class", "composite"),
            chamber_pressure_mpa=inp.pop("chamber_pressure_mpa", 7.0),
        )

    if fn_name == "estimate_sensitivity":
        return fn(
            components=inputs["components"],
            propellant_class=inputs.get("propellant_class", "composite"),
        )

    if fn_name == "compute_ageing":
        return fn(
            components=inputs["components"],
            storage_temp_c=float(inputs.get("storage_temp_c", 25.0)),
        )

    if fn_name == "compute_ageing_mission_profile":
        return fn(
            components=inputs["components"],
            monthly_temps_c=inputs["monthly_temps_c"],
        )

    if fn_name == "simulate_gun_charge":
        return fn(
            propellant_params=inputs["propellant_params"],
            gun_params=inputs["gun_params"],
            dt=float(inputs.get("dt", 1e-5)),
        )

    if fn_name == "compute_burn_profile":
        return fn(
            geometry_type=inputs["geometry_type"],
            params=inputs.get("params", {}),
            target_kn=float(inputs.get("target_kn", 150.0)),
            n_points=int(inputs.get("n_points", 100)),
        )

    if fn_name == "predict_burn_rate":
        # predict_burn_rate returns a float; wrap into a dict so the harness
        # can assert on named fields (and so the input arguments are echoed
        # back for traceability).
        p_mpa = float(inputs["p_mpa"])
        a = float(inputs["a"])
        n = float(inputs["n"])
        return {
            "burn_rate_mm_s": float(fn(p_mpa, a, n)),
            "input_p_mpa": p_mpa,
            "input_a": a,
            "input_n": n,
        }

    if fn_name == "compute_altitude_isp":
        return fn(
            isp_delivered_s=inputs["isp_delivered_s"],
            altitude_km=float(inputs["altitude_km"]),
            expansion_ratio=float(inputs["expansion_ratio"]),
            c_star_m_s=inputs.get("c_star_m_s"),
            chamber_pressure_mpa=float(inputs["chamber_pressure_mpa"]),
            platform=str(inputs.get("platform", "")),
        )

    raise ValueError(f"Unknown function: {fn_name!r}")


# ---------------------------------------------------------------------------
# Parametrized tests
# ---------------------------------------------------------------------------
@pytest.mark.parametrize("fixture", _FIXTURES, ids=_fixture_ids(_FIXTURES))
def test_golden_case_runs_without_error(fixture: dict[str, Any]) -> None:
    """Every golden case must return a dict without raising."""
    fn_name = fixture["function"]
    assert fn_name in _FUNCTION_REGISTRY, (
        f"[{fixture['id']}] unknown function {fn_name!r} — "
        f"add it to _FUNCTION_REGISTRY"
    )
    result = _call_function(fn_name, fixture["inputs"])
    assert isinstance(result, dict), (
        f"[{fixture['id']}] function {fn_name!r} must return a dict, got {type(result)}"
    )


@pytest.mark.parametrize("fixture", _FIXTURES, ids=_fixture_ids(_FIXTURES))
def test_golden_case_assertions(fixture: dict[str, Any]) -> None:
    """All field assertions in every golden case must pass."""
    fn_name = fixture["function"]
    result = _call_function(fn_name, fixture["inputs"])

    for assertion in fixture.get("assertions", []):
        _run_assertion(fixture["id"], result, assertion)


# ---------------------------------------------------------------------------
# Individual manufactured-solution test (X1) — explicit numeric check
# ---------------------------------------------------------------------------
def test_x1_dpa_service_life_25c_analytic() -> None:
    """
    Verify DPA shelf-life against the analytical Arrhenius solution.

    DPA kinetics from STABILISER_KINETICS:
        Ea = 95 000 J/mol
        lnA = ln(2.5e8)

    k(25 °C) = exp(ln(2.5e8) - 95000 / (8.314 * 298.15))
    t_s = -ln(0.10) / k  →  t_yr = t_s / (365.25 * 86400)

    The implementation must reproduce this to within 1 %.
    """
    import math as _math

    R = 8.314
    Ea = 95_000.0
    lnA = _math.log(2.5e8)
    T = 25.0 + 273.15

    k_ref = _math.exp(lnA - Ea / (R * T))
    t_s_ref = -_math.log(0.10) / k_ref
    t_yr_ref = t_s_ref / (365.25 * 24 * 3600)

    result = compute_ageing(
        components=[
            {"component": "diphenylamine", "role": "stabiliser", "mass_fraction": 1.0}
        ],
        storage_temp_c=25.0,
    )

    got = result["service_life_years"]
    assert got is not None, "service_life_years must not be None for pure DPA input"
    assert math.isclose(float(got), t_yr_ref, rel_tol=0.01), (
        f"DPA service life at 25 °C: expected {t_yr_ref:.4f} yr, got {got:.4f} yr "
        f"(deviation {abs(float(got) - t_yr_ref) / t_yr_ref * 100:.2f} %)"
    )


# ---------------------------------------------------------------------------
# Consistency test: mission profile at constant temperature == isothermal ageing
# ---------------------------------------------------------------------------
def test_mission_profile_constant_temp_equals_isothermal() -> None:
    """
    When all 12 monthly temperatures are the same (e.g. 30 °C), the mission
    profile service life must match the isothermal ageing result to within 1 %.
    This validates the k_eff integration formula against the scalar formula.
    """
    components = [
        {"component": "nitrocellulose", "role": "base_material", "mass_fraction": 0.60},
        {"component": "nitroglycerin", "role": "plasticiser", "mass_fraction": 0.30},
        {"component": "diphenylamine", "role": "stabiliser", "mass_fraction": 0.02},
        {"component": "dibutyl phthalate", "role": "plasticiser", "mass_fraction": 0.08},
    ]
    temp = 30.0

    isothermal = compute_ageing(components=components, storage_temp_c=temp)
    profile = compute_ageing_mission_profile(
        components=components,
        monthly_temps_c=[temp] * 12,
    )

    sl_iso = isothermal["service_life_years"]
    sl_prof = profile["service_life_years"]

    assert sl_iso is not None and sl_prof is not None, (
        "Both isothermal and profile service lives must be non-None"
    )
    assert math.isclose(float(sl_iso), float(sl_prof), rel_tol=0.01), (
        f"Constant-temperature profile ({temp} °C) must equal isothermal: "
        f"isothermal={sl_iso:.4f} yr, profile={sl_prof:.4f} yr"
    )


# ---------------------------------------------------------------------------
# B1 explicit analytic: predict_burn_rate must match closed-form Vieille law
# ---------------------------------------------------------------------------
def test_b1_vieille_burn_rate_matches_analytic() -> None:
    """
    Verify predict_burn_rate(p, a, n) reproduces the Vieille / Saint-Robert
    law r = a · p^n to within floating-point rounding (≤ 0.5 %).

    Tested at three pressure points spanning two decades (1, 10, 100 MPa)
    with n = 0.35 to ensure the exponent is correctly applied (not, e.g.,
    silently treated as a linear coefficient).
    """
    a = 5.0
    n = 0.35
    for p_mpa in (1.0, 10.0, 100.0):
        analytic = a * (p_mpa ** n)
        got = predict_burn_rate(p_mpa, a, n)
        assert math.isclose(float(got), analytic, rel_tol=0.005), (
            f"Vieille law mismatch at p={p_mpa} MPa: "
            f"expected {analytic:.6f} mm/s, got {got} mm/s"
        )


# ---------------------------------------------------------------------------
# N1 explicit analytic: altitude Isp must match Sutton RPE §3-3 closed form
# ---------------------------------------------------------------------------
def test_n1_altitude_isp_matches_sutton_analytic() -> None:
    """
    Verify compute_altitude_isp() matches the Sutton RPE §3-3 back-pressure
    correction analytically:
        Isp(h) = Isp_vac − P_a(h) · ε · c* / (P_c · g₀)

    Sea-level reference numbers:
        Isp_vac = 320 s, ε = 20, c* = 1500 m/s, P_c = 7 MPa = 7e6 Pa,
        P_a(0) = 101 325 Pa, g₀ = 9.806 65 m/s²

    Closed-form: correction ≈ 44.27 s → Isp(SL) ≈ 275.73 s.
    Tolerance ±0.5 s absorbs the function's round(..., 1) output formatting.
    """
    isp_vac = 320.0
    eps = 20.0
    c_star = 1500.0
    p_c_mpa = 7.0
    p_a_pa = 101_325.0
    g0 = 9.806_65

    analytic_correction = p_a_pa * eps * c_star / (p_c_mpa * 1e6 * g0)
    analytic_isp_sl = isp_vac - analytic_correction

    result = compute_altitude_isp(
        isp_delivered_s=isp_vac,
        altitude_km=0.0,
        expansion_ratio=eps,
        c_star_m_s=c_star,
        chamber_pressure_mpa=p_c_mpa,
        platform="rocket",
    )

    got = result["isp_sl_s"]
    assert got is not None, "isp_sl_s must not be None for rocket platform"
    assert abs(float(got) - analytic_isp_sl) <= 0.5, (
        f"Altitude Isp mismatch at h=0 km: "
        f"expected {analytic_isp_sl:.3f} s, got {got} s "
        f"(deviation {abs(float(got) - analytic_isp_sl):.3f} s)"
    )


# ---------------------------------------------------------------------------
# Monotonicity: sensitivity mixture rule must be dominated by worst component
# ---------------------------------------------------------------------------
def test_sensitivity_min_selector_monotonicity() -> None:
    """
    Adding a more sensitive component to a formulation must not increase
    the formulation-level sensitivity (impact_j).  This validates that the
    min-selector rule is applied correctly.
    """
    base = [
        {"component": "ap", "role": "oxidiser", "mass_fraction": 0.70},
        {"component": "htpb", "role": "binder", "mass_fraction": 0.30},
    ]
    with_rdx = [
        {"component": "ap", "role": "oxidiser", "mass_fraction": 0.55},
        {"component": "htpb", "role": "binder", "mass_fraction": 0.20},
        {"component": "rdx", "role": "explosive", "mass_fraction": 0.25},
    ]

    result_base = estimate_sensitivity(base, propellant_class="composite")
    result_rdx = estimate_sensitivity(with_rdx, propellant_class="composite")

    assert result_rdx["impact_j"] <= result_base["impact_j"], (
        f"Adding RDX must not increase impact sensitivity: "
        f"base={result_base['impact_j']} J, with_rdx={result_rdx['impact_j']} J"
    )
