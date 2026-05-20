"""
End-to-end integration tests for CEA thermochemistry validation warnings
(Task #111).

The unit suite in test_thermochem_validation.py exercises _validate_cea_outputs
in isolation.  This suite verifies that the warnings actually survive the
full FastAPI request → response round-trip:

    compute_thermochemistry  →  router result dict  →  ThermochemResult
                            →  EvaluateResponse JSON (thermochem +
                                details.thermochem_validation_warnings)

A regression where any layer drops the warnings (e.g. a Pydantic field
default change, a missing key in details, or a route swap to a different
schema) would let a bad CEA card silently slip past — exactly the class
of silent regression Task #111 targets.

Strategy:
  * Use fastapi.testclient.TestClient against the real ballistics router.
  * Construct TestClient WITHOUT a `with` block so the FastAPI lifespan
    (alembic migrations) does not run.
  * Monkeypatch app.routers.ballistics.compute_thermochemistry so the
    test is hermetic — no RocketCEA install required, and we control
    whether the values are in-range or out-of-range.  The patched
    callable still routes through the real _validate_cea_outputs so we
    are testing the production validator, not an inline fake.
  * Monkeypatch compute_isp_of_sweep and the DB lookup the same way to
    keep the test hermetic and fast.

Coverage:
  * composite class — Isp/c*/T_flame all forced below the reference
    range → expect validation_warnings to surface in the JSON response,
    on both ThermochemResult.validation_warnings and details.thermochem_validation_warnings
  * double_base class — values forced above the reference range →
    expect "above" warnings, with the class name in each message
  * happy path — nominal in-range values → no validation_warnings
"""

from __future__ import annotations

import os
import sys
import unittest
from typing import Any

_SERVICE_ROOT = os.path.join(os.path.dirname(__file__), "..")
if _SERVICE_ROOT not in sys.path:
    sys.path.insert(0, _SERVICE_ROOT)

from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402
from app.routers import ballistics as ballistics_router  # noqa: E402
from app.services.thermochem import _validate_cea_outputs  # noqa: E402


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _make_request_payload(propellant_class: str, components: list[dict]) -> dict:
    """A minimal small_arms / gun-platform payload that exercises the
    full router pipeline without requiring rocket-only inputs."""
    return {
        "name": "TestProp",
        "platform": "small_arms",
        "objective": "muzzle_velocity",
        "propellant_class": propellant_class,
        "components": components,
        "chamber_pressure_mpa": 200.0,
        "charge_mass_g": 5.0,
        "include_time_series": False,
        "storage_temp_c": 25.0,
    }


def _composite_components() -> list[dict]:
    return [
        {"component": "ammonium perchlorate", "role": "oxidiser", "mass_fraction": 0.7},
        {"component": "HTPB", "role": "binder", "mass_fraction": 0.2},
        {"component": "aluminum", "role": "fuel", "mass_fraction": 0.1},
    ]


def _double_base_components() -> list[dict]:
    return [
        {"component": "nitrocellulose", "role": "energetic", "mass_fraction": 0.6},
        {"component": "nitroglycerin", "role": "energetic", "mass_fraction": 0.4},
    ]


def _make_compute_thermochem_stub(values: dict[str, float]):
    """
    Build a stand-in for compute_thermochemistry that returns the supplied
    Isp/c*/T_flame values and then routes them through the REAL
    _validate_cea_outputs so the warning-attachment behaviour under test
    is the production code path.
    """
    def _stub(components, propellant_class, chamber_pressure_mpa, **kwargs):
        raw: dict[str, Any] = {
            "Isp_s":          values["Isp_s"],
            "c_star_m_s":     values["c_star_m_s"],
            "T_flame_K":      values["T_flame_K"],
            "density_g_cm3":  values.get("density_g_cm3", 1.70),
            "provenance":     "stub_heuristic",
            "note":           "Test stub",
        }
        return _validate_cea_outputs(raw, components, propellant_class)
    return _stub


def _empty_isp_of_sweep_stub(*_args, **_kwargs) -> dict[str, Any]:
    """Skip the CEA-backed Isp/OF sweep — irrelevant to this test."""
    return {
        "curve":            [],
        "current_of":       None,
        "optimal_of":       None,
        "optimal_isp_s":    None,
        "provenance":       "unavailable",
        "note":             "test stub",
        "of_range":         None,
        "propellant_class": None,
    }


def _no_db_engine(*_args, **_kwargs):
    """Force the regression-kNN DB lookup to short-circuit in tests."""
    return None


# ---------------------------------------------------------------------------
# Test base — common setup / teardown for monkeypatching the router
# ---------------------------------------------------------------------------

class _RouterMonkeypatchBase(unittest.TestCase):
    """Patches the names imported INTO the router module (not the
    services modules), because that is the binding the route function
    actually sees."""

    saved_compute_thermochemistry = None
    saved_compute_isp_of_sweep = None
    saved_get_engine = None

    def setUp(self) -> None:
        # Snapshot originals so each test restores cleanly even if it raises.
        self.saved_compute_thermochemistry = ballistics_router.compute_thermochemistry
        self.saved_compute_isp_of_sweep    = ballistics_router.compute_isp_of_sweep
        self.saved_get_engine              = ballistics_router._get_engine

        # Hermetic stubs by default.  Subclasses override compute_thermochemistry.
        ballistics_router.compute_isp_of_sweep = _empty_isp_of_sweep_stub
        ballistics_router._get_engine          = _no_db_engine

        # Construct WITHOUT a `with` block — bypasses the lifespan
        # (alembic migrations) which is unrelated to the unit under test.
        self.client = TestClient(app)

    def tearDown(self) -> None:
        ballistics_router.compute_thermochemistry = self.saved_compute_thermochemistry
        ballistics_router.compute_isp_of_sweep    = self.saved_compute_isp_of_sweep
        ballistics_router._get_engine             = self.saved_get_engine

    def _post_evaluate(self, payload: dict):
        return self.client.post("/api/ballistics/evaluate", json=payload)


# ---------------------------------------------------------------------------
# 1. Composite — forced out-of-range BELOW
# ---------------------------------------------------------------------------

class TestCompositeOutOfRangeWarningsSurface(_RouterMonkeypatchBase):
    """For a composite payload whose CEA values are forced well below
    the reference range, the JSON response must carry validation_warnings."""

    def setUp(self) -> None:
        super().setUp()
        # composite reference: Isp [250, 330], c* [1400, 1700], T [2800, 3500]
        # 15 % tolerance → values must lie below ~213 / ~1190 / ~2380 to fail
        ballistics_router.compute_thermochemistry = _make_compute_thermochem_stub({
            "Isp_s":      150.0,
            "c_star_m_s": 900.0,
            "T_flame_K":  1800.0,
        })

    def test_response_is_200(self):
        resp = self._post_evaluate(_make_request_payload("composite", _composite_components()))
        self.assertEqual(resp.status_code, 200, resp.text)

    def test_thermochem_validation_warnings_present(self):
        body = self._post_evaluate(
            _make_request_payload("composite", _composite_components())
        ).json()
        warnings = body["thermochem"]["validation_warnings"]
        self.assertIsInstance(warnings, list)
        self.assertGreater(len(warnings), 0)

    def test_warnings_include_each_metric(self):
        body = self._post_evaluate(
            _make_request_payload("composite", _composite_components())
        ).json()
        warnings = body["thermochem"]["validation_warnings"]
        joined = " ".join(warnings)
        for metric in ("Isp_s", "c_star_m_s", "T_flame_K"):
            self.assertIn(metric, joined)

    def test_warnings_mention_below_direction(self):
        body = self._post_evaluate(
            _make_request_payload("composite", _composite_components())
        ).json()
        warnings = body["thermochem"]["validation_warnings"]
        self.assertTrue(any("below" in w for w in warnings))

    def test_warnings_mention_class_name(self):
        body = self._post_evaluate(
            _make_request_payload("composite", _composite_components())
        ).json()
        warnings = body["thermochem"]["validation_warnings"]
        self.assertTrue(any("composite" in w for w in warnings))

    def test_details_mirror_thermochem_warnings(self):
        """
        details.thermochem_validation_warnings is the secondary surface used
        by the chem-lab UI.  It must mirror thermochem.validation_warnings
        exactly so frontend code can read either path.
        """
        body = self._post_evaluate(
            _make_request_payload("composite", _composite_components())
        ).json()
        thermo_warns   = body["thermochem"]["validation_warnings"]
        details_warns  = body["details"]["thermochem_validation_warnings"]
        self.assertEqual(thermo_warns, details_warns)


# ---------------------------------------------------------------------------
# 2. Double-base — forced out-of-range ABOVE
# ---------------------------------------------------------------------------

class TestDoubleBaseOutOfRangeWarningsSurface(_RouterMonkeypatchBase):
    """For a double_base payload whose CEA values are forced well above
    the reference range, the JSON response must carry "above" warnings."""

    def setUp(self) -> None:
        super().setUp()
        # double_base reference: Isp [200, 265], c* [1200, 1550], T [2000, 2700]
        # 15 % tolerance → must exceed ~305 / ~1782 / ~3105 to fail
        ballistics_router.compute_thermochemistry = _make_compute_thermochem_stub({
            "Isp_s":      400.0,
            "c_star_m_s": 2200.0,
            "T_flame_K":  4500.0,
        })

    def test_response_is_200(self):
        resp = self._post_evaluate(_make_request_payload("double_base", _double_base_components()))
        self.assertEqual(resp.status_code, 200, resp.text)

    def test_thermochem_validation_warnings_present(self):
        body = self._post_evaluate(
            _make_request_payload("double_base", _double_base_components())
        ).json()
        warnings = body["thermochem"]["validation_warnings"]
        self.assertIsInstance(warnings, list)
        self.assertGreater(len(warnings), 0)

    def test_warnings_mention_above_direction(self):
        body = self._post_evaluate(
            _make_request_payload("double_base", _double_base_components())
        ).json()
        warnings = body["thermochem"]["validation_warnings"]
        self.assertTrue(any("above" in w for w in warnings))

    def test_warnings_mention_double_base_class(self):
        body = self._post_evaluate(
            _make_request_payload("double_base", _double_base_components())
        ).json()
        warnings = body["thermochem"]["validation_warnings"]
        self.assertTrue(any("double_base" in w for w in warnings))

    def test_details_mirror_thermochem_warnings(self):
        body = self._post_evaluate(
            _make_request_payload("double_base", _double_base_components())
        ).json()
        self.assertEqual(
            body["thermochem"]["validation_warnings"],
            body["details"]["thermochem_validation_warnings"],
        )


# ---------------------------------------------------------------------------
# 3. Happy path — nominal in-range values produce no warnings
# ---------------------------------------------------------------------------

class TestNominalValuesProduceNoWarnings(_RouterMonkeypatchBase):
    """When the CEA outputs lie inside the published reference range,
    the API response must NOT carry any validation_warnings — defensive
    proof that the validator is not over-eagerly tagging good values."""

    def setUp(self) -> None:
        super().setUp()
        # composite reference: Isp [250, 330], c* [1400, 1700], T [2800, 3500]
        ballistics_router.compute_thermochemistry = _make_compute_thermochem_stub({
            "Isp_s":      290.0,
            "c_star_m_s": 1550.0,
            "T_flame_K":  3150.0,
        })

    def test_response_is_200(self):
        resp = self._post_evaluate(_make_request_payload("composite", _composite_components()))
        self.assertEqual(resp.status_code, 200, resp.text)

    def test_thermochem_validation_warnings_empty(self):
        body = self._post_evaluate(
            _make_request_payload("composite", _composite_components())
        ).json()
        # Pydantic default is [], so the field is always present —
        # we just assert it is empty.
        self.assertEqual(body["thermochem"]["validation_warnings"], [])

    def test_details_validation_warnings_empty(self):
        body = self._post_evaluate(
            _make_request_payload("composite", _composite_components())
        ).json()
        self.assertEqual(body["details"]["thermochem_validation_warnings"], [])

    def test_thermochem_isp_round_trips(self):
        """Sanity check: the in-range Isp value we injected actually
        appears in the response (proves the router did not drop it)."""
        body = self._post_evaluate(
            _make_request_payload("composite", _composite_components())
        ).json()
        self.assertAlmostEqual(body["thermochem"]["Isp_s"], 290.0, places=1)


if __name__ == "__main__":
    unittest.main()
