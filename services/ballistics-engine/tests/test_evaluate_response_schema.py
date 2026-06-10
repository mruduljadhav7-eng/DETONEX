"""
Schema contract test: Python EvaluateResponse vs NormalisedPhysicsResult.

Two complementary checks guard against silent field drift between the Python
ballistics engine and the TypeScript NormalisedPhysicsResult interface:

  1. Static Pydantic contract  — compares EvaluateResponse.model_fields against
     the explicit field contract below.  No DB or HTTP required; runs in < 1 s.
     Catches a new field added to EvaluateResponse that normalise.ts has not
     been updated to handle.

  2. Live endpoint shape test  — posts a representative small-arms payload to
     the real FastAPI router (TestClient, lifespan bypassed, service stubs)
     and asserts every key that normaliseEvaluateResponse reads is present in
     the actual response JSON.  Catches a field being renamed or removed in
     the Python serialiser.

Relevant sources
----------------
  TypeScript interface : lib/shared-types/src/index.ts   (NormalisedPhysicsResult)
  Normalise function   : artifacts/api-server/src/lib/normalise.ts
  Python schema        : services/ballistics-engine/app/schemas/ballistics.py (EvaluateResponse)
"""

from __future__ import annotations

import os
import sys
import unittest
from typing import Any

_SERVICE_ROOT = os.path.normpath(os.path.join(os.path.dirname(__file__), ".."))
if _SERVICE_ROOT not in sys.path:
    sys.path.insert(0, _SERVICE_ROOT)

from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402
from app.routers import ballistics as ballistics_router  # noqa: E402
from app.schemas.ballistics import EvaluateResponse  # noqa: E402


# ---------------------------------------------------------------------------
# The normalise contract
# ---------------------------------------------------------------------------
# Every entry here mirrors exactly what normaliseEvaluateResponse reads from
# the raw Python response (artifacts/api-server/src/lib/normalise.ts).
#
# Structure:
#   field_name -> {
#       "required":   bool   — True if normalise reads it unconditionally
#       "sub_fields": set    — nested keys that normalise also accesses
#   }
#
# Keep this in sync with normalise.ts.  The static test below will fail
# loudly whenever EvaluateResponse gains a field that is not listed here,
# prompting the developer to update both normalise.ts and this contract.
# ---------------------------------------------------------------------------
_NORMALISE_CONTRACT: dict[str, dict] = {
    "name":               {"required": True,  "sub_fields": set()},
    "platform":           {"required": True,  "sub_fields": set()},
    "objective":          {"required": True,  "sub_fields": set()},
    "propellant_class":   {"required": True,  "sub_fields": set()},
    "physics_confidence": {"required": True,  "sub_fields": set()},
    "top_metrics":        {
        "required": True,
        "sub_fields": {
            "specific_impulse_s",
            "isp_delivered_s",
            "isp_sl_s",
            "isp_sl_altitude_km",
            "isp_sl_ambient_pa",
            "c_star_m_s",
            "flame_temperature_k",
            "density_g_cm3",
            "burning_rate_mm_s",
            "reference_pressure_mpa",
            "pressure_exponent_n",
            "peak_chamber_pressure_mpa",
            "muzzle_velocity_m_s",
            "burn_time_s",
        },
    },
    "sensitivity": {
        "required": True,
        "sub_fields": {"impact_j", "friction_n", "esd_mj", "dsc_onset_c",
                       "shelf_life_years", "provenance", "note"},
    },
    "interior_ballistics": {
        "required": False,
        "sub_fields": {"time_s", "pressure_mpa", "velocity_m_s", "position_m"},
    },
    "thermochem": {
        "required": True,
        "sub_fields": {"provenance", "note", "correction_breakdown",
                       "isp_delivered_s", "Isp_s"},
    },
    "provenance_tags":  {"required": True,  "sub_fields": set()},
    "details":          {"required": True,  "sub_fields": set()},
    "grain_profile":    {"required": False, "sub_fields": set()},
    "reference_law":    {"required": False, "sub_fields": set()},
    "isp_of_curve":     {"required": False, "sub_fields": set()},
    "isp_eps_sweep":    {"required": False, "sub_fields": set()},
    "detonation":       {"required": False, "sub_fields": set()},
    "ageing":           {"required": False, "sub_fields": set()},
    "kinetics":         {"required": False, "sub_fields": set()},
    "nozzle_stations":  {"required": False, "sub_fields": set()},
    "solver_blocks": {
        "required": False,
        "sub_fields": {
            "rocket_performance",
            "interior_ballistics",
            "detonation",
            "stability",
            "sensitivity",
        },
    },
}

# Fields returned by EvaluateResponse that normaliseEvaluateResponse does NOT
# read because they live outside the NormalisedPhysicsResult interface.
# Update this set if the Python engine adds a new field that is intentionally
# excluded from the TypeScript interface — the test will remind you to make a
# conscious decision.
_INTENTIONALLY_UNMAPPED: frozenset[str] = frozenset({
    "regression",   # consumed by the details tab; not a top-level normalised field
})

# Hard limit on how many fields may bypass the TypeScript contract check.
# If you need to raise this, first ask: should this field belong in
# NormalisedPhysicsResult instead?  If the answer is genuinely "no", bump
# _INTENTIONALLY_UNMAPPED_MAX_SIZE AND leave a comment next to the new entry
# explaining why it is excluded.
_INTENTIONALLY_UNMAPPED_MAX_SIZE: int = 1


# ---------------------------------------------------------------------------
# Minimal service stubs — let the router run without a real DB or RocketCEA
# ---------------------------------------------------------------------------

def _stub_compute_thermochemistry(components, propellant_class, chamber_pressure_mpa, **kwargs):
    return {
        "Isp_s": 220.0,
        "c_star_m_s": 1450.0,
        "T_flame_K": 2800.0,
        "density_g_cm3": 1.62,
        "provenance": "stub_heuristic",
        "note": "Schema-contract test stub",
        "isp_delivered_s": 210.0,
        "correction_breakdown": None,
        "validation_warnings": [],
    }


def _stub_estimate_sensitivity(components, propellant_class, **kwargs):
    return {
        "impact_j": 4.0,
        "friction_n": 80.0,
        "esd_mj": 0.45,
        "dsc_onset_c": 195.0,
        "shelf_life_years": 15.0,
        "provenance": "open_literature_heuristic",
        "note": None,
    }


def _stub_compute_ageing(components, storage_temp_c=25.0, **kwargs):
    # NOTE: mission_profile_* fields are intentionally omitted here; the router
    # constructs AgeingResult with those fields as explicit keyword arguments
    # (overriding anything the service might return), so including them would
    # cause a "multiple values for keyword argument" TypeError.
    return {
        "stabiliser_detected": False,
        "stabiliser_name": None,
        "stabiliser_mass_fraction": 0.0,
        "storage_temp_c": storage_temp_c,
        "service_life_years": None,
        "service_life_years_50c": None,
        "service_life_years_40c": None,
        "curves": [],
        "provenance": "arrhenius_open_literature",
        "references": [],
        "note": None,
        "mode": "none",
        "temp_vs_life_curve": None,
        "is_composite": False,
        "composite_shelf_life_range_years": None,
        "tg_initial_c": None,
        "tg_shift_curve": None,
        "modulus_degradation_curve": None,
        "debonding_risk": None,
        "max_service_temp_c": None,
        "max_storage_rh_pct": None,
        "composite_note": None,
        "composite_references": [],
    }


def _stub_compute_ageing_mission_profile(components, monthly_temps_c, **kwargs):
    return {"service_life_years": None, "effective_temp_c": None}


def _stub_estimate_blend_kinetics(components, **kwargs):
    return {
        "ea_kj_mol": None,
        "ln_a_s": None,
        "dH_decomp_J_g": None,
        "dsc_onset_c": None,
        "dsc_onset_weighted_c": None,
        "time_to_onset": [],
        "critical_storage_temp_c": None,
        "controlling_component": None,
        "provenance": "arrhenius_open_literature",
        "note": None,
        "references": [],
        "n_components_matched": 0,
        "n_components_total": 0,
    }


def _stub_has_detonating_components(components):
    return False


def _stub_compute_isp_of_sweep(*args, **kwargs):
    return {
        "curve": [],
        "current_of": None,
        "optimal_of": None,
        "optimal_isp_s": None,
        "provenance": "unavailable",
        "note": "test stub",
        "of_range": None,
        "propellant_class": None,
    }


def _stub_isp_eps_sweep(*args, **kwargs):
    return None


def _stub_isp_eps_sweep_rocket(*args, **kwargs):
    """
    Rocket-platform isp_eps_sweep stub.

    The small-arms stub above returns None, which is fine when isp_eps_sweep is
    never called (non-rocket path).  For rockets the router calls isp_eps_sweep
    and immediately does ``eps_raw.get("curve", [])``, so the stub must return a
    proper mapping.  An empty curve list is sufficient for schema-contract testing.
    """
    return {
        "curve": [],
        "current_eps": 10.0,
        "current_isp_s": 210.0,
        "provenance": "stub_correction_factors",
    }


def _stub_get_reference_law(*args, **kwargs):
    return None


def _stub_no_db_engine(*args, **kwargs):
    return None


def _stub_simulate_gun_charge(propellant_params, gun_params, dt=1e-5):
    return {
        "peak_pressure_mpa": 350.0,
        "muzzle_velocity_m_s": 910.0,
        "burn_time_s": 0.0008,
        "time_s": [],
        "pressure_mpa": [],
        "velocity_m_s": [],
        "position_m": [],
        "provenance": "0d_ib_noble_abel",
        "assumptions": ["Noble-Abel EOS"],
    }


def _stub_fit_regression(components, propellant_class, chamber_pressure_mpa, **kwargs):
    return {"a": 3.8, "n": 0.32, "r2": 0.95, "law_form": "r=a*p^n",
            "provenance": "reference_default", "reference": None}


def _stub_rocket_motor_time_series(prop_params, motor_params, ab_profile=None, **kwargs):
    """
    Minimal stub for the rocket quasi-steady IB integrator.

    rocket_motor_time_series is imported *inside* the evaluate handler with
    ``from app.services.interior_ballistics import rocket_motor_time_series``,
    so it must be patched on the ``app.services.interior_ballistics`` module
    rather than on the router module.  The setUp of the rocket test class
    handles this.

    Returns the minimal fields required by IBResult:
      peak_pressure_mpa, burn_time_s, total_impulse_ns, peak_thrust_n,
      t_ms, thrust_n, pressure_mpa, provenance, assumptions.
    Empty time-series lists avoid any downstream time-series formatting code.
    """
    return {
        "peak_pressure_mpa": 7.0,
        "muzzle_velocity_m_s": None,
        "burn_time_s": 2.5,
        "time_s": [],
        "pressure_mpa": [],
        "velocity_m_s": [],
        "position_m": [],
        "t_ms": [],
        "thrust_n": [],
        "total_impulse_ns": 50_000.0,
        "peak_thrust_n": 12_000.0,
        "provenance": "0d_ib_quasi_steady",
        "assumptions": ["quasi-steady IB stub"],
    }


# Representative small-arms payload — minimal but exercises all major branches.
_SMALL_ARMS_PAYLOAD: dict[str, Any] = {
    "name": "Schema-contract test propellant",
    "platform": "small_arms",
    "objective": "muzzle_velocity",
    "propellant_class": "nc_ng_double_base",
    "components": [
        {"component": "nitrocellulose",    "role": "base_material", "mass_fraction": 0.60},
        {"component": "nitroglycerin",     "role": "plasticiser",   "mass_fraction": 0.30},
        {"component": "diphenylamine",     "role": "stabiliser",    "mass_fraction": 0.02},
        {"component": "dibutyl phthalate", "role": "plasticiser",   "mass_fraction": 0.08},
    ],
    "chamber_pressure_mpa": 350.0,
    "gun_params": {
        "bore_diameter_mm": 7.62,
        "barrel_length_mm": 508.0,
        "projectile_mass_g": 9.5,
        "initial_volume_cm3": 4.0,
        "friction_coeff": 0.02,
    },
    "include_time_series": False,
    "storage_temp_c": 25.0,
}

# Minimal rocket payload — exercises the rocket code path so that optional
# parent fields which are null for the small-arms payload (e.g. solver_blocks
# built via the rocket branch, interior_ballistics IB result, isp_eps_curve)
# become non-null and their sub-fields are validated by
# test_contract_sub_fields_present_in_live_response.
#
# include_time_series=True triggers the rocket IB path so that top_metrics
# is populated with peak_chamber_pressure_mpa / burn_time_s from the IB stub
# (rocket_motor_time_series is patched by the test class setUp).
# motor_params supplies the propellant mass the IB integrator requires.
_ROCKET_PAYLOAD: dict[str, Any] = {
    "name": "Schema-contract rocket propellant",
    "platform": "rocket",
    "objective": "specific_impulse",
    "propellant_class": "htpb_ap_composite",
    "components": [
        {"component": "HTPB",              "role": "base_material", "mass_fraction": 0.14},
        {"component": "ammonium perchlorate", "role": "oxidiser",   "mass_fraction": 0.70},
        {"component": "aluminium",         "role": "fuel",          "mass_fraction": 0.16},
    ],
    "chamber_pressure_mpa": 7.0,
    "nozzle_expansion_ratio": 10.0,
    "include_time_series": True,
    "motor_params": {"propellant_mass_kg": 5.0},
    "storage_temp_c": 25.0,
}


# ---------------------------------------------------------------------------
# Static contract tests — Pydantic model introspection, no HTTP
# ---------------------------------------------------------------------------

class TestStaticPydanticContract(unittest.TestCase):
    """
    Compares EvaluateResponse.model_fields (what the Python engine actually
    serialises) against _NORMALISE_CONTRACT + _INTENTIONALLY_UNMAPPED.

    No HTTP, DB, or RocketCEA needed.  Runs in < 100 ms.
    """

    def test_all_normalise_contract_fields_exist_in_pydantic_model(self):
        """
        Every field that normaliseEvaluateResponse reads must exist in
        EvaluateResponse so the response can actually carry it.
        """
        pydantic_fields = set(EvaluateResponse.model_fields.keys())
        contract_fields = set(_NORMALISE_CONTRACT.keys())

        missing_from_pydantic = contract_fields - pydantic_fields
        self.assertFalse(
            missing_from_pydantic,
            msg=(
                "The following fields are listed in _NORMALISE_CONTRACT "
                "(i.e. normalise.ts reads them from the Python response) but are "
                f"absent from EvaluateResponse: {missing_from_pydantic}\n"
                "The Python engine will never emit them — update EvaluateResponse "
                "in app/schemas/ballistics.py."
            ),
        )

    def test_no_unaccounted_pydantic_field_added_without_updating_normalise(self):
        """
        Every field in EvaluateResponse must either be in _NORMALISE_CONTRACT
        (mapped to NormalisedPhysicsResult) or in _INTENTIONALLY_UNMAPPED.
        Fails when a developer adds a field to EvaluateResponse without
        deciding whether it should appear in the TypeScript interface.
        """
        pydantic_fields = set(EvaluateResponse.model_fields.keys())
        accounted_for = set(_NORMALISE_CONTRACT.keys()) | _INTENTIONALLY_UNMAPPED

        unaccounted = pydantic_fields - accounted_for
        self.assertFalse(
            unaccounted,
            msg=(
                "EvaluateResponse has field(s) not yet accounted for in the "
                f"normalise contract or _INTENTIONALLY_UNMAPPED: {unaccounted}\n"
                "For each new field, either:\n"
                "  • Add it to lib/shared-types/src/index.ts (NormalisedPhysicsResult),\n"
                "    update normalise.ts, and add it to _NORMALISE_CONTRACT here; or\n"
                "  • Add it to _INTENTIONALLY_UNMAPPED if it is deliberately excluded "
                "from the TypeScript interface."
            ),
        )

    def test_intentionally_unmapped_has_not_grown_unexpectedly(self):
        """
        Guard against silent accumulation in _INTENTIONALLY_UNMAPPED.

        Every field listed there bypasses the TypeScript contract check, so
        the set must stay at or below _INTENTIONALLY_UNMAPPED_MAX_SIZE.

        If this test fails it means a new EvaluateResponse field was added to
        _INTENTIONALLY_UNMAPPED without bumping the limit intentionally.
        Before raising _INTENTIONALLY_UNMAPPED_MAX_SIZE ask:
          - Should this field be part of NormalisedPhysicsResult instead?
          - If genuinely excluded, add a comment next to the entry explaining why.
        """
        actual = len(_INTENTIONALLY_UNMAPPED)
        self.assertLessEqual(
            actual,
            _INTENTIONALLY_UNMAPPED_MAX_SIZE,
            msg=(
                f"_INTENTIONALLY_UNMAPPED has grown to {actual} field(s) "
                f"(limit is {_INTENTIONALLY_UNMAPPED_MAX_SIZE}): "
                f"{sorted(_INTENTIONALLY_UNMAPPED)}\n"
                "Each field here silently bypasses the TypeScript contract check.\n"
                "For each new entry, decide:\n"
                "  • Should it be added to NormalisedPhysicsResult in\n"
                "    lib/shared-types/src/index.ts, reflected in normalise.ts,\n"
                "    and recorded in _NORMALISE_CONTRACT?  (Preferred.)\n"
                "  • Or is it genuinely UI-only / non-normalised?  If so, add a\n"
                "    comment next to the entry explaining why, then raise\n"
                "    _INTENTIONALLY_UNMAPPED_MAX_SIZE by exactly 1."
            ),
        )

    def test_solver_blocks_sub_fields_in_pydantic_schema(self):
        """
        The five solver-block keys that camelCaseSolverBlocks reads must appear
        in the SolverBlocks Pydantic schema.
        """
        from app.schemas.ballistics import SolverBlocks
        solver_pydantic = set(SolverBlocks.model_fields.keys())
        required_snake = _NORMALISE_CONTRACT["solver_blocks"]["sub_fields"]
        missing = required_snake - solver_pydantic
        self.assertFalse(
            missing,
            msg=(
                f"SolverBlocks Pydantic model is missing field(s) that "
                f"camelCaseSolverBlocks in normalise.ts reads: {missing}"
            ),
        )

    def test_sensitivity_sub_fields_in_pydantic_schema(self):
        """
        The sub-fields that normalise.ts reads from sensitivity must all exist
        in the SensitivityResult Pydantic schema.
        """
        from app.schemas.ballistics import SensitivityResult
        sens_pydantic = set(SensitivityResult.model_fields.keys())
        required = _NORMALISE_CONTRACT["sensitivity"]["sub_fields"]
        missing = required - sens_pydantic
        self.assertFalse(
            missing,
            msg=(
                f"SensitivityResult is missing field(s) that normalise.ts reads: {missing}"
            ),
        )

    def test_thermochem_sub_fields_in_pydantic_schema(self):
        """
        The sub-fields that normalise.ts reads from thermochem must all exist
        in the ThermochemResult Pydantic schema.
        """
        from app.schemas.ballistics import ThermochemResult
        tc_pydantic = set(ThermochemResult.model_fields.keys())
        required = _NORMALISE_CONTRACT["thermochem"]["sub_fields"]
        missing = required - tc_pydantic
        self.assertFalse(
            missing,
            msg=(
                f"ThermochemResult is missing field(s) that normalise.ts reads: {missing}"
            ),
        )

    def test_normalise_ts_sub_fields_covered_by_contract(self):
        """
        Guard against the contract becoming a *subset* of normalise.ts.

        Parses artifacts/api-server/src/lib/normalise.ts with a regex and
        collects every property access on each local alias:
          tm   → top_metrics
          sens → sensitivity
          tc   → thermochem
          ib   → interior_ballistics

        Then asserts that every accessed sub-field key is listed in the
        corresponding _NORMALISE_CONTRACT[field]["sub_fields"] set.

        Without this check, a developer can add ``tm.new_field`` to normalise.ts
        and forget to add ``"new_field"`` to the contract.  The reverse-direction
        live test (test_contract_sub_fields_present_in_live_response) only
        verifies fields *already in* the contract — so an uncovered key would
        silently bypass all validation and go undetected if the Python serialiser
        ever dropped it.

        Alias → contract field mapping
        --------------------------------
        normaliseEvaluateResponse declares its local aliases at the top of the
        function body; this mapping must be kept in step with those declarations.
        """
        import re

        _MONOREPO_ROOT = os.path.normpath(os.path.join(_SERVICE_ROOT, "..", ".."))
        normalise_ts_path = os.path.join(
            _MONOREPO_ROOT, "artifacts", "api-server", "src", "lib", "normalise.ts"
        )

        self.assertTrue(
            os.path.isfile(normalise_ts_path),
            msg=(
                f"normalise.ts not found at expected path: {normalise_ts_path}\n"
                "Update _MONOREPO_ROOT resolution in this test if the file has moved."
            ),
        )

        with open(normalise_ts_path, "r", encoding="utf-8") as fh:
            source = fh.read()

        # Map of alias name used inside normaliseEvaluateResponse → contract key.
        # Update this dict whenever the local variable names in normalise.ts change.
        alias_to_contract_field: dict[str, str] = {
            "tm":   "top_metrics",
            "sens": "sensitivity",
            "tc":   "thermochem",
            "ib":   "interior_ballistics",
        }

        failures: list[str] = []

        for alias, contract_field in alias_to_contract_field.items():
            # Match `alias.identifier` only when `alias` is not preceded by
            # another word character (avoids false matches like `atm.x`).
            pattern = rf"(?<!\w){re.escape(alias)}\.(\w+)"
            accessed: set[str] = set(re.findall(pattern, source))

            contract_sub_fields: set = (
                _NORMALISE_CONTRACT.get(contract_field, {}).get("sub_fields", set())
            )

            for key in sorted(accessed - contract_sub_fields):
                failures.append(
                    f"  • {alias}.{key}  "
                    f"(contract field: '{contract_field}') — "
                    f"normalise.ts reads this sub-field but it is absent from "
                    f"_NORMALISE_CONTRACT['{contract_field}']['sub_fields']"
                )

        self.assertFalse(
            failures,
            msg=(
                "normalise.ts accesses sub-field(s) that are NOT listed in "
                "_NORMALISE_CONTRACT.\n"
                "The reverse-direction live test only validates keys that are in the "
                "contract, so these uncovered sub-fields will silently escape "
                "detection if the Python serialiser ever drops them.\n\n"
                "Sub-fields accessed in normalise.ts but missing from contract:\n"
                + "\n".join(failures)
                + "\n\nFor each entry above, add the key to the matching "
                "_NORMALISE_CONTRACT[field]['sub_fields'] set in this file."
            ),
        )


# ---------------------------------------------------------------------------
# Live endpoint tests — TestClient without lifespan (no DB migrations)
# ---------------------------------------------------------------------------

class TestLiveEvaluateResponseShape(unittest.TestCase):
    """
    Posts a real request to /api/ballistics/evaluate with all external
    services stubbed out, then validates the JSON response shape against
    the normalise contract.

    Uses TestClient WITHOUT a `with` block to bypass the FastAPI lifespan
    (Alembic migrations), exactly as test_thermochem_e2e.py does.
    """

    # ── slot references for teardown ────────────────────────────────────────
    _saved: dict[str, Any]

    def setUp(self) -> None:
        self._saved = {
            "compute_thermochemistry":        ballistics_router.compute_thermochemistry,
            "estimate_sensitivity":           ballistics_router.estimate_sensitivity,
            "compute_ageing":                 ballistics_router.compute_ageing,
            "compute_ageing_mission_profile": ballistics_router.compute_ageing_mission_profile,
            "estimate_blend_kinetics":        ballistics_router.estimate_blend_kinetics,
            "has_detonating_components":      ballistics_router.has_detonating_components,
            "compute_isp_of_sweep":           ballistics_router.compute_isp_of_sweep,
            "isp_eps_sweep":                  ballistics_router.isp_eps_sweep,
            "get_reference_law":              ballistics_router.get_reference_law,
            "_get_engine":                    ballistics_router._get_engine,
            "simulate_gun_charge":            ballistics_router.simulate_gun_charge,
            "fit_regression":                 ballistics_router.fit_regression,
        }
        ballistics_router.compute_thermochemistry        = _stub_compute_thermochemistry
        ballistics_router.estimate_sensitivity           = _stub_estimate_sensitivity
        ballistics_router.compute_ageing                 = _stub_compute_ageing
        ballistics_router.compute_ageing_mission_profile = _stub_compute_ageing_mission_profile
        ballistics_router.estimate_blend_kinetics        = _stub_estimate_blend_kinetics
        ballistics_router.has_detonating_components      = _stub_has_detonating_components
        ballistics_router.compute_isp_of_sweep           = _stub_compute_isp_of_sweep
        ballistics_router.isp_eps_sweep                  = _stub_isp_eps_sweep
        ballistics_router.get_reference_law              = _stub_get_reference_law
        ballistics_router._get_engine                    = _stub_no_db_engine
        ballistics_router.simulate_gun_charge            = _stub_simulate_gun_charge
        ballistics_router.fit_regression                 = _stub_fit_regression

        # Do NOT use `with` — that triggers lifespan (DB migrations).
        self.client = TestClient(app)

    def tearDown(self) -> None:
        for attr, original in self._saved.items():
            setattr(ballistics_router, attr, original)

    def _evaluate(self) -> dict[str, Any]:
        resp = self.client.post(
            "/api/ballistics/evaluate", json=_SMALL_ARMS_PAYLOAD
        )
        self.assertEqual(
            resp.status_code, 200,
            msg=f"Evaluate endpoint returned {resp.status_code}: {resp.text[:800]}",
        )
        return resp.json()

    # ── shape assertions ────────────────────────────────────────────────────

    def test_all_required_top_level_fields_present(self):
        """
        All fields that normaliseEvaluateResponse reads unconditionally must
        exist in the actual response JSON.
        """
        body = self._evaluate()
        missing = [
            field
            for field, spec in _NORMALISE_CONTRACT.items()
            if spec["required"] and field not in body
        ]
        self.assertFalse(
            missing,
            msg=(
                "Python EvaluateResponse is missing field(s) that "
                f"normaliseEvaluateResponse reads unconditionally: {missing}\n"
                "Update the Python schema (app/schemas/ballistics.py) or "
                "the normalise function (artifacts/api-server/src/lib/normalise.ts)."
            ),
        )

    def test_no_unexpected_top_level_fields(self):
        """
        Every top-level key in the response must be accounted for in
        _NORMALISE_CONTRACT or _INTENTIONALLY_UNMAPPED.  A new Python field
        that hasn't been reflected in NormalisedPhysicsResult is caught here.
        """
        body = self._evaluate()
        accounted_for = set(_NORMALISE_CONTRACT.keys()) | _INTENTIONALLY_UNMAPPED
        unexpected = set(body.keys()) - accounted_for
        self.assertFalse(
            unexpected,
            msg=(
                "Python EvaluateResponse contains top-level field(s) not yet "
                f"reflected in NormalisedPhysicsResult: {unexpected}\n"
                "For each new field, either:\n"
                "  • Add it to lib/shared-types/src/index.ts (NormalisedPhysicsResult),\n"
                "    update artifacts/api-server/src/lib/normalise.ts, and add it to\n"
                "    _NORMALISE_CONTRACT in this test; or\n"
                "  • Add it to _INTENTIONALLY_UNMAPPED if it is deliberately excluded."
            ),
        )

    def test_top_metrics_sub_fields_present(self):
        """
        Core top_metrics keys that normalise.ts passes through must be present.
        """
        body = self._evaluate()
        tm = body.get("top_metrics") or {}
        # These three are the minimum subset normalise.ts always reads:
        required = {"specific_impulse_s", "isp_delivered_s", "burning_rate_mm_s"}
        missing = required - set(tm.keys())
        self.assertFalse(
            missing,
            msg=(
                f"top_metrics is missing sub-field(s) that normalise.ts reads: {missing}"
            ),
        )

    def test_sensitivity_sub_fields_present(self):
        """
        All six sensitivity sub-fields that normalise.ts reads must be present.
        """
        body = self._evaluate()
        sens = body.get("sensitivity") or {}
        required = {"impact_j", "friction_n", "esd_mj", "dsc_onset_c",
                    "shelf_life_years", "provenance"}
        missing = required - set(sens.keys())
        self.assertFalse(
            missing,
            msg=(
                f"sensitivity is missing sub-field(s) that normalise.ts reads: {missing}"
            ),
        )

    def test_thermochem_provenance_present(self):
        """
        thermochem.provenance must be present — it maps to
        details.thermochem_provenance in the normalised result.
        """
        body = self._evaluate()
        tc = body.get("thermochem") or {}
        self.assertIn(
            "provenance", tc,
            msg=(
                "thermochem.provenance is absent from the Python response. "
                "normaliseEvaluateResponse reads it to populate "
                "details.thermochem_provenance."
            ),
        )

    def test_solver_blocks_shape_when_present(self):
        """
        When solver_blocks is in the response, all five snake_case keys that
        camelCaseSolverBlocks (normalise.ts) reads must be present.
        """
        body = self._evaluate()
        sb = body.get("solver_blocks")
        if sb is None:
            self.skipTest("solver_blocks not present for small_arms platform")
        expected = {"rocket_performance", "interior_ballistics",
                    "detonation", "stability", "sensitivity"}
        missing = expected - set(sb.keys())
        self.assertFalse(
            missing,
            msg=(
                f"solver_blocks is missing key(s) that camelCaseSolverBlocks "
                f"in normalise.ts reads: {missing}"
            ),
        )

    def test_contract_sub_fields_present_in_live_response(self):
        """
        Reverse-direction guard for sub-field drift.

        For every entry in _NORMALISE_CONTRACT with a non-empty ``sub_fields``
        set, assert that each listed key is present in the corresponding object
        returned by the live Python engine.

        Without this check, a sub-field can be silently dropped from the Python
        serialiser (becoming null on the TypeScript side) while all other tests
        continue to pass — because the outer field is still present and required
        sub-field checks only verify the forward direction (contract → Pydantic).

        Behaviour per ``required`` flag
        --------------------------------
        * required=True  : the parent object must be non-null; all sub-fields
          must be present.  (If the parent itself is null the required-fields
          test already catches that; we skip here to avoid a redundant failure.)
        * required=False : we skip the sub-field check when the parent is null
          or absent — the field is optional, so a null parent is valid.

        Failure message
        ---------------
        Each missing sub-field is reported as:
          <parent_field>.<sub_field> — normalise.ts reads this sub-field …
        so the developer knows exactly which normalise.ts read introduced the
        dependency and which Python object needs updating.
        """
        body = self._evaluate()
        failures: list[str] = []

        for field_name, spec in _NORMALISE_CONTRACT.items():
            sub_fields = spec.get("sub_fields", set())
            if not sub_fields:
                continue

            obj = body.get(field_name)

            if obj is None:
                # Required-parent absence is already caught by
                # test_all_required_top_level_fields_present; optional-parent
                # absence is valid. Either way, skip sub-field checking here.
                continue

            if not isinstance(obj, dict):
                failures.append(
                    f"  • {field_name}: expected a dict to check sub-fields "
                    f"but got {type(obj).__name__!r}"
                )
                continue

            actual_keys = set(obj.keys())
            for key in sorted(sub_fields - actual_keys):
                failures.append(
                    f"  • {field_name}.{key} — normalise.ts reads this "
                    f"sub-field from the '{field_name}' object but the Python "
                    f"engine did not include it in the response"
                )

        self.assertFalse(
            failures,
            msg=(
                "The following sub-fields are listed in _NORMALISE_CONTRACT "
                "(i.e. normalise.ts reads them) but are absent from the live "
                "Python engine response:\n"
                + "\n".join(failures)
                + "\n\nFor each missing sub-field either:\n"
                "  • Emit the field from the Python serialiser "
                "(app/schemas/ballistics.py); or\n"
                "  • Remove it from _NORMALISE_CONTRACT and normalise.ts if "
                "it is no longer needed."
            ),
        )

    def test_response_is_valid_evaluate_response_schema(self):
        """
        The raw response must be parseable by the EvaluateResponse Pydantic model —
        i.e. the router's own serialisation is self-consistent.
        """
        body = self._evaluate()
        try:
            parsed = EvaluateResponse.model_validate(body)
        except Exception as exc:
            self.fail(
                f"EvaluateResponse.model_validate() rejected the actual response: {exc}"
            )
        self.assertEqual(parsed.name, _SMALL_ARMS_PAYLOAD["name"])
        self.assertEqual(parsed.platform, _SMALL_ARMS_PAYLOAD["platform"])


# ---------------------------------------------------------------------------
# Live endpoint tests — rocket platform payload
# ---------------------------------------------------------------------------

class TestLiveRocketEvaluateResponseShape(TestLiveEvaluateResponseShape):
    """
    Re-runs all live shape assertions from TestLiveEvaluateResponseShape against
    a rocket-platform payload.

    Why a second class?
    -------------------
    The small-arms payload never triggers the rocket code paths in the router
    (isp_eps_sweep, the rocket branch of _build_solver_blocks, nozzle station
    computation, etc.).  If those paths silently drop or rename a field that
    normalise.ts reads, the existing test suite would not catch it because
    test_contract_sub_fields_present_in_live_response skips optional parents
    that are null in the live response — and those parents are only non-null
    when the rocket branch runs.

    By subclassing and overriding only _evaluate() and the isp_eps_sweep stub,
    every inherited test method executes unchanged against the rocket response,
    guaranteeing that the same normalise-contract assertions hold for both
    platform families.

    include_time_series is True so the rocket IB path runs and top_metrics is
    populated with peak_chamber_pressure_mpa / burn_time_s from the stub.
    rocket_motor_time_series is patched on the app.services.interior_ballistics
    module (it is a local import inside the handler) and restored in tearDown.
    """

    def setUp(self) -> None:
        import app.services.interior_ballistics as _ib_module
        super().setUp()
        # ── isp_eps_sweep ────────────────────────────────────────────────────
        # Replace the None-returning small-arms stub (already installed by
        # super().setUp()) with one that returns a valid mapping.
        # For rockets the router calls:
        #   eps_raw = isp_eps_sweep(...)
        #   isp_eps_curve = IspEpsCurve(curve=[... for p in eps_raw.get("curve", [])], ...)
        # so eps_raw must be a dict, not None.
        #
        # Do NOT update self._saved["isp_eps_sweep"] here: the parent setUp()
        # already stored the real original before installing the small-arms stub,
        # so parent tearDown() will restore the real function correctly.
        ballistics_router.isp_eps_sweep = _stub_isp_eps_sweep_rocket
        # ── rocket_motor_time_series ─────────────────────────────────────────
        # The evaluate handler imports rocket_motor_time_series *locally*:
        #   from app.services.interior_ballistics import rocket_motor_time_series
        # Patching the function on the service module ensures the local import
        # picks up the stub at call time.
        self._ib_module = _ib_module
        self._ib_rmt_orig = getattr(_ib_module, "rocket_motor_time_series", None)
        _ib_module.rocket_motor_time_series = _stub_rocket_motor_time_series

    def tearDown(self) -> None:
        # Restore the module-level patch first, then let the parent restore
        # the ballistics_router attributes.
        if self._ib_rmt_orig is not None:
            self._ib_module.rocket_motor_time_series = self._ib_rmt_orig
        super().tearDown()

    def _evaluate(self) -> dict[str, Any]:
        resp = self.client.post(
            "/api/ballistics/evaluate", json=_ROCKET_PAYLOAD
        )
        self.assertEqual(
            resp.status_code, 200,
            msg=f"Rocket evaluate endpoint returned {resp.status_code}: {resp.text[:800]}",
        )
        return resp.json()

    def test_response_is_valid_evaluate_response_schema(self):
        """Rocket-payload variant: response must be parseable by EvaluateResponse."""
        body = self._evaluate()
        try:
            parsed = EvaluateResponse.model_validate(body)
        except Exception as exc:
            self.fail(
                f"EvaluateResponse.model_validate() rejected the rocket response: {exc}"
            )
        self.assertEqual(parsed.name, _ROCKET_PAYLOAD["name"])
        self.assertEqual(parsed.platform, _ROCKET_PAYLOAD["platform"])

    def test_solver_blocks_non_null_for_rocket(self):
        """
        solver_blocks must be non-null for a rocket-platform response so that the
        inherited test_contract_sub_fields_present_in_live_response actually
        validates its sub-fields rather than skipping them.
        """
        body = self._evaluate()
        self.assertIsNotNone(
            body.get("solver_blocks"),
            msg=(
                "solver_blocks is null in the rocket response.  "
                "The rocket branch of _build_solver_blocks must always return a "
                "non-null SolverBlocks object so sub-field drift is caught."
            ),
        )

    def test_isp_eps_curve_non_null_for_rocket(self):
        """
        isp_eps_sweep (the nozzle-expansion Isp curve) is only computed for
        rocket platforms.  Confirm the field is present and non-null so that any
        future serialisation change is caught by this live test.
        """
        body = self._evaluate()
        self.assertIsNotNone(
            body.get("isp_eps_sweep"),
            msg=(
                "isp_eps_sweep is null in the rocket response.  "
                "The router should always populate this field for rocket platforms."
            ),
        )


if __name__ == "__main__":
    unittest.main()
