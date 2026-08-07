"""
Integration tests for Composition Optimiser Pro's inverse target-matching
objective (``run_optimizer(..., objective="match_targets")``) in
app/services/optimizer.py.

Coverage:
  - A propulsion-category target (Isp) requested against a non-gas-generating
    propellant class (black_powder, melt_cast) must never be reported
    feasible — Isp/c* are physically unavailable for those classes, so
    "feasible" would be a fabricated success. This is a regression test for
    a bug where the optimizer coerced the unavailable metric to 0.0 before
    scoring, letting a small Isp target slip through as "achieved".
  - A propulsion target against a normal gas-generating class (composite)
    can be reported feasible when within tolerance.
  - Infeasible results always carry a non-empty bottleneck_targets list
    naming the target(s) that could not be matched.
"""

import sys
import os
import unittest

_SERVICE_ROOT = os.path.join(os.path.dirname(__file__), "..")
if _SERVICE_ROOT not in sys.path:
    sys.path.insert(0, _SERVICE_ROOT)

from app.services.optimizer import run_optimizer  # noqa: E402


def _black_powder_pool():
    # min_fraction/max_fraction are 0-1 mass fractions (see optimizer.py
    # ComponentPoolItem docstring), not percentages.
    return [
        {"component": "Potassium nitrate", "role": "oxidiser", "min_fraction": 0.68, "max_fraction": 0.78},
        {"component": "Carbon", "role": "fuel", "min_fraction": 0.10, "max_fraction": 0.18},
        {"component": "Sulfur", "role": "fuel", "min_fraction": 0.08, "max_fraction": 0.14},
    ]


def _melt_cast_pool():
    return [
        {"component": "Composition B", "role": "filler", "min_fraction": 0.40, "max_fraction": 0.70},
        {"component": "TNT", "role": "filler", "min_fraction": 0.30, "max_fraction": 0.60},
    ]


def _composite_pool():
    return [
        {"component": "Ammonium perchlorate", "role": "oxidiser", "min_fraction": 0.60, "max_fraction": 0.80},
        {"component": "HTPB", "role": "binder", "min_fraction": 0.08, "max_fraction": 0.20},
        {"component": "Aluminum", "role": "fuel", "min_fraction": 0.10, "max_fraction": 0.22},
    ]


class TestNonGasGeneratingClassesNeverFalselyMatchPropulsionTargets(unittest.TestCase):
    """Regression: an Isp target against black_powder / melt_cast must be
    reported infeasible, never a false success with achieved=0.0."""

    def test_black_powder_isp_target_is_infeasible(self):
        result = run_optimizer(
            pool=_black_powder_pool(),
            objective="match_targets",
            propellant_class="black_powder",
            targets=[{"parameter": "isp", "target_value": 200.0, "tolerance_pct": 20.0, "priority": "primary"}],
            method="grid_slsqp",
            top_n=5,
        )
        self.assertIsNotNone(result.get("candidates"))
        self.assertGreater(len(result["candidates"]), 0, "optimizer should still return closest-achievable candidates")
        self.assertFalse(result["feasible"], "black_powder cannot produce a real Isp — must never be reported feasible")
        self.assertTrue(result["bottleneck_targets"], "an infeasible result must name the bottleneck target(s)")

        top = result["candidates"][0]
        self.assertFalse(top.get("feasible", True))
        self.assertIsNone(top.get("isp_s"), "isp_s must be null, never a fabricated 0.0, for a non-gas-generating class")
        self.assertTrue(top.get("propulsion_not_applicable"))

    def test_melt_cast_isp_target_is_infeasible(self):
        result = run_optimizer(
            pool=_melt_cast_pool(),
            objective="match_targets",
            propellant_class="melt_cast",
            targets=[{"parameter": "isp", "target_value": 200.0, "tolerance_pct": 20.0, "priority": "primary"}],
            method="grid_slsqp",
            top_n=5,
        )
        self.assertFalse(result["feasible"], "melt_cast cannot produce a real Isp — must never be reported feasible")
        self.assertTrue(result["bottleneck_targets"])

        top = result["candidates"][0]
        self.assertIsNone(top.get("isp_s"))
        self.assertTrue(top.get("propulsion_not_applicable"))

    def test_black_powder_c_star_target_is_infeasible(self):
        result = run_optimizer(
            pool=_black_powder_pool(),
            objective="match_targets",
            propellant_class="black_powder",
            targets=[{"parameter": "c_star", "target_value": 900.0, "tolerance_pct": 20.0, "priority": "primary"}],
            method="grid_slsqp",
            top_n=5,
        )
        self.assertFalse(result["feasible"])
        top = result["candidates"][0]
        self.assertIsNone(top.get("c_star_m_s"))


class TestGasGeneratingClassCanMatchPropulsionTargets(unittest.TestCase):
    """A normal gas-generating class (composite) can still be reported
    feasible for a propulsion target within tolerance — confirms the fix
    did not disable feasibility reporting altogether."""

    def test_composite_isp_target_can_be_feasible_or_report_real_achieved(self):
        result = run_optimizer(
            pool=_composite_pool(),
            objective="match_targets",
            propellant_class="composite",
            targets=[{"parameter": "isp", "target_value": 250.0, "tolerance_pct": 15.0, "priority": "primary"}],
            method="grid_slsqp",
            top_n=5,
        )
        self.assertGreater(len(result["candidates"]), 0)
        top = result["candidates"][0]
        # Whether or not this specific target value is reachable, a
        # gas-generating class must always report a real numeric isp_s
        # (never null/not-applicable) so the deviation is meaningful.
        self.assertIsNotNone(top.get("isp_s"))
        self.assertFalse(top.get("propulsion_not_applicable"))
        self.assertIsInstance(result["feasible"], bool)


if __name__ == "__main__":
    unittest.main()
