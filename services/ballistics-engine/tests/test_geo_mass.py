"""
Unit and integration tests for task-116: pre-calculate propellant mass from
grain geometry so the IB integrator's mass budget is always consistent with
geometric web consumption.

Covers:
  1. _geo_mass_kg() formula correctness for all geometry types
  2. Auto-compute behaviour in the /evaluate router — when charge_mass_g is
     absent AND grain_geometry is present the router must set propellant_mass_kg
     from geometry (not from the 1 kg default).
  3. Explicit charge_mass_g still overrides geometry-derived mass.
  4. geo_mass_kg is surfaced in details for the frontend hint.
  5. Without grain_geometry, geo_mass_kg is None in details.
"""

from __future__ import annotations

import math
import os
import sys
import unittest
from typing import Any

_SERVICE_ROOT = os.path.join(os.path.dirname(__file__), "..")
if _SERVICE_ROOT not in sys.path:
    sys.path.insert(0, _SERVICE_ROOT)

from app.routers.ballistics import _geo_mass_kg  # noqa: E402
from app.schemas.ballistics import GrainGeometryInput  # noqa: E402


# ---------------------------------------------------------------------------
# 1. _geo_mass_kg() formula tests (no FastAPI stack required)
# ---------------------------------------------------------------------------

class TestGeoMassFormula(unittest.TestCase):
    """Direct tests of the _geo_mass_kg helper function."""

    def _make(self, **kw) -> GrainGeometryInput:
        defaults = dict(
            geometry_type="bates",
            outer_diameter_mm=50.0,
            port_diameter_mm=25.0,
            segment_length_mm=200.0,
            n_segments=4,
        )
        defaults.update(kw)
        return GrainGeometryInput(**defaults)

    def test_bates_default_formula(self):
        """
        BATES default: OD=50mm, port=25mm, L=200mm, N=4, density=1.70 g/cm³
        Expected volume = π/4 × (5² − 2.5²) × 20 × 4 = 1178.1 cm³
        Expected mass   = 1.70 × 1178.1 g = 2002.8 g = 2.0028 kg
        """
        g = self._make()
        mass = _geo_mass_kg(g, 1.70)
        expected_vol = math.pi / 4 * (5.0 ** 2 - 2.5 ** 2) * 20.0 * 4
        expected_mass_kg = 1.70 * expected_vol / 1000.0
        self.assertAlmostEqual(mass, expected_mass_kg, places=4)

    def test_bates_returns_kg_not_grams(self):
        """Return value must be in kg (order of magnitude check for small motor)."""
        g = self._make(outer_diameter_mm=50, port_diameter_mm=25,
                       segment_length_mm=200, n_segments=1)
        mass = _geo_mass_kg(g, 1.70)
        self.assertGreater(mass, 0.0)
        self.assertLess(mass, 10.0, "Sanity: single 50mm BATES segment < 10 kg")

    def test_end_burning_no_port_subtraction(self):
        """End-burning grain: full cylinder cross-section, no port subtracted."""
        g = self._make(geometry_type="end_burning", port_diameter_mm=25)
        mass_eb = _geo_mass_kg(g, 1.70)
        mass_bates = _geo_mass_kg(self._make(), 1.70)
        self.assertGreater(mass_eb, mass_bates,
                           "End-burning (solid) must be heavier than hollow BATES")

    def test_end_burning_formula(self):
        """
        End-burning: OD=50mm, L=200mm, N=4, density=1.70 g/cm³
        Volume = π/4 × 5² × 20 × 4 = 1570.8 cm³ → mass = 2670.3 g = 2.6703 kg
        """
        g = self._make(geometry_type="end_burning", n_segments=4)
        mass = _geo_mass_kg(g, 1.70)
        expected_vol = math.pi / 4 * (5.0 ** 2) * 20.0 * 4
        expected_mass_kg = 1.70 * expected_vol / 1000.0
        self.assertAlmostEqual(mass, expected_mass_kg, places=4)

    def test_mass_scales_with_n_segments(self):
        """Doubling n_segments must double the mass."""
        g1 = self._make(n_segments=2)
        g2 = self._make(n_segments=4)
        self.assertAlmostEqual(_geo_mass_kg(g2, 1.70), 2 * _geo_mass_kg(g1, 1.70), places=6)

    def test_mass_scales_with_density(self):
        """Higher density propellant gives proportionally higher mass."""
        g = self._make()
        m_low  = _geo_mass_kg(g, 1.50)
        m_high = _geo_mass_kg(g, 1.80)
        ratio  = m_high / m_low
        self.assertAlmostEqual(ratio, 1.80 / 1.50, places=5)

    def test_mass_scales_with_segment_length(self):
        """Doubling segment_length_mm must double the mass."""
        g1 = self._make(segment_length_mm=100)
        g2 = self._make(segment_length_mm=200)
        self.assertAlmostEqual(_geo_mass_kg(g2, 1.70), 2 * _geo_mass_kg(g1, 1.70), places=6)

    def test_mass_positive_for_all_geometry_types(self):
        """Every supported geometry_type must produce a positive mass."""
        density = 1.70
        for gtype in ("bates", "cylindrical_core", "finocyl", "star", "end_burning"):
            g = self._make(geometry_type=gtype)
            mass = _geo_mass_kg(g, density)
            self.assertGreater(mass, 0.0, f"geometry_type={gtype!r} gave non-positive mass")

    def test_floor_prevents_zero_return(self):
        """Even a degenerate grain (tiny dimensions) returns a positive number."""
        g = self._make(outer_diameter_mm=0.1, port_diameter_mm=0.05,
                       segment_length_mm=0.1, n_segments=1)
        mass = _geo_mass_kg(g, 0.01)
        self.assertGreater(mass, 0.0)


# ---------------------------------------------------------------------------
# 2. Router integration — auto-compute and surfacing in details
# ---------------------------------------------------------------------------

def _make_thermochem_stub(density: float = 1.70) -> Any:
    """Return a minimal compute_thermochemistry stand-in with fixed density."""
    def _stub(components, propellant_class, chamber_pressure_mpa, **kwargs):
        return {
            "Isp_s":        260.0,
            "c_star_m_s":   1550.0,
            "T_flame_K":    3100.0,
            "density_g_cm3": density,
            "provenance":   "stub_heuristic",
        }
    return _stub


def _empty_isp_of_sweep_stub(*_args, **_kwargs) -> dict:
    return {
        "curve": [], "current_of": None, "optimal_of": None,
        "optimal_isp_s": None, "provenance": "unavailable",
        "note": "test stub", "of_range": None, "propellant_class": None,
    }


def _no_db_engine(*_args, **_kwargs):
    return None


def _apply_nozzle_stub(isp_theoretical_s, **_kw) -> dict:
    return {
        "isp_delivered_s": isp_theoretical_s,
        "correction_breakdown": {},
    }


def _altitude_isp_stub(isp_delivered_s, **_kw) -> dict:
    return {"isp_sl_s": isp_delivered_s, "altitude_km": 0.0, "ambient_pressure_pa": 101325.0}


def _isp_eps_sweep_stub(*_args, **_kwargs) -> dict:
    return {"curve": [], "current_eps": 10.0, "current_isp_s": None,
            "provenance": "correction_factors_literature"}


class _RouterBase(unittest.TestCase):
    """Patches the ballistics router to keep tests hermetic."""

    def setUp(self) -> None:
        from fastapi.testclient import TestClient
        from app.main import app
        from app.routers import ballistics as br
        import app.routers.ballistics as _br

        self._br = br
        self._saved = {
            "compute_thermochemistry":  br.compute_thermochemistry,
            "compute_isp_of_sweep":     br.compute_isp_of_sweep,
            "_get_engine":              br._get_engine,
            "apply_nozzle_corrections": br.apply_nozzle_corrections,
            "compute_altitude_isp":     br.compute_altitude_isp,
            "isp_eps_sweep":            br.isp_eps_sweep,
        }

        br.compute_thermochemistry  = _make_thermochem_stub(density=1.70)
        br.compute_isp_of_sweep     = _empty_isp_of_sweep_stub
        br._get_engine              = _no_db_engine
        br.apply_nozzle_corrections = _apply_nozzle_stub
        br.compute_altitude_isp     = _altitude_isp_stub
        br.isp_eps_sweep            = _isp_eps_sweep_stub

        self.client = TestClient(app)

    def tearDown(self) -> None:
        for name, orig in self._saved.items():
            setattr(self._br, name, orig)

    def _post(self, payload: dict):
        return self.client.post("/api/ballistics/evaluate", json=payload)

    def _rocket_base(self) -> dict:
        return {
            "name":               "TestRocket",
            "platform":           "rocket",
            "objective":          "maximize_isp",
            "propellant_class":   "composite",
            "components": [
                {"component": "ap",   "role": "oxidiser", "mass_fraction": 0.70},
                {"component": "htpb", "role": "binder",   "mass_fraction": 0.20},
                {"component": "al",   "role": "fuel",     "mass_fraction": 0.10},
            ],
            "chamber_pressure_mpa": 7.0,
            "include_time_series":  False,
            "storage_temp_c":       25.0,
        }


class TestGeoMassAutoCompute(_RouterBase):
    """
    When charge_mass_g is absent AND grain_geometry is present, the router
    must auto-compute propellant_mass_kg from geometry.

    The IB time-series is NOT requested here (include_time_series=False)
    so we only verify that geo_mass_kg appears in details and is plausible.
    """

    def _payload(self) -> dict:
        p = self._rocket_base()
        p["grain_geometry"] = {
            "geometry_type":    "bates",
            "outer_diameter_mm": 50,
            "port_diameter_mm":  25,
            "segment_length_mm": 200,
            "n_segments":         4,
        }
        return p

    def test_response_is_200(self):
        resp = self._post(self._payload())
        self.assertEqual(resp.status_code, 200, resp.text)

    def test_geo_mass_kg_present_in_details(self):
        """geo_mass_kg must be a non-None float in the response details."""
        body = self._post(self._payload()).json()
        geo  = body["details"].get("geo_mass_kg")
        self.assertIsNotNone(geo, "details.geo_mass_kg must be present when grain_geometry supplied")
        self.assertIsInstance(geo, float)
        self.assertGreater(geo, 0.0)

    def test_geo_mass_kg_matches_formula(self):
        """
        geo_mass_kg must equal _geo_mass_kg(grain_geom, density=1.70) within rounding.
        Expected: 2.0028 kg (BATES default, density 1.70 g/cm³).
        """
        body = self._post(self._payload()).json()
        geo  = body["details"]["geo_mass_kg"]
        expected = _geo_mass_kg(
            GrainGeometryInput(
                geometry_type="bates",
                outer_diameter_mm=50, port_diameter_mm=25,
                segment_length_mm=200, n_segments=4,
            ),
            1.70,
        )
        self.assertAlmostEqual(geo, expected, places=3)

    def test_geo_mass_kg_absent_without_grain_geometry(self):
        """geo_mass_kg must be None when no grain_geometry is provided."""
        p = self._rocket_base()
        body = self._post(p).json()
        self.assertIsNone(body["details"].get("geo_mass_kg"),
                          "geo_mass_kg must be None when grain_geometry is absent")


class TestGeoMassExplicitOverride(_RouterBase):
    """
    When charge_mass_g is supplied explicitly it must take precedence over
    the geometry-derived mass.
    """

    def test_explicit_charge_mass_not_overridden(self):
        """
        geo_mass_kg in details still reflects the geometric estimate, but
        the explicit charge_mass_g must also appear in details unchanged.
        """
        p = self._rocket_base()
        p["charge_mass_g"] = 500.0      # 0.5 kg
        p["grain_geometry"] = {
            "geometry_type":     "bates",
            "outer_diameter_mm":  50,
            "port_diameter_mm":   25,
            "segment_length_mm":  200,
            "n_segments":          4,
        }
        resp = self._post(p)
        self.assertEqual(resp.status_code, 200, resp.text)
        body = resp.json()
        self.assertEqual(body["details"]["charge_mass_g"], 500.0)


if __name__ == "__main__":
    unittest.main()
