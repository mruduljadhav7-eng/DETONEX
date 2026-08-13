"""
Tests for composition-sensitive adjustment of the literature burn-rate
default (app/services/regression.py: get_composition_adjusted_law) and for
the DB calibration kNN lookup's class-aware distance threshold
(app/routers/ballistics.py: _lookup_regression_knn).

Background: before this fix, every formulation that fell through to the
literature reference law got back the exact same (a, n) pair for its whole
propellant class, regardless of oxidizer loading or added burn-rate
catalysts, and the kNN DB lookup would unconditionally return the single
nearest stored propellant no matter how dissimilar it was.
"""

from __future__ import annotations

import os
import sys
import unittest

_SERVICE_ROOT = os.path.join(os.path.dirname(__file__), "..")
if _SERVICE_ROOT not in sys.path:
    sys.path.insert(0, _SERVICE_ROOT)

from app.services.regression import (  # noqa: E402
    REFERENCE_LAWS,
    get_composition_adjusted_law,
    get_reference_law,
)


def _comps(*rows: tuple[str, str, float]) -> list[dict]:
    return [{"component": name, "role": role, "mass_fraction": frac} for name, role, frac in rows]


class TestCompositionAdjustedLawBaseline(unittest.TestCase):
    """Falls back cleanly to the flat literature default when there is no
    adjustable signal in the composition (matches pre-fix behaviour)."""

    def test_unknown_class_returns_none(self):
        self.assertIsNone(get_composition_adjusted_law("totally_unknown_class", []))

    def test_no_components_returns_unadjusted_default(self):
        result = get_composition_adjusted_law("ap_htpb_composite", [])
        self.assertIsNotNone(result)
        self.assertFalse(result["adjusted"])
        self.assertEqual(result["a"], REFERENCE_LAWS["ap_htpb_composite"]["a"])
        self.assertEqual(result["n"], REFERENCE_LAWS["ap_htpb_composite"]["n"])
        self.assertEqual(result["adjustment_notes"], [])

    def test_baseline_composition_is_not_flagged_as_adjusted(self):
        # Same oxidizer loading as the literature baseline (74% AP) -> no
        # meaningful adjustment, since ratio ~= 1.0.
        comps = _comps(
            ("Ammonium perchlorate", "oxidiser", 0.74),
            ("HTPB", "binder", 0.14),
            ("Aluminum", "fuel", 0.12),
        )
        result = get_composition_adjusted_law("ap_htpb_composite", comps)
        self.assertFalse(result["adjusted"])


class TestOxidizerLoadingSensitivity(unittest.TestCase):
    """Two formulations in the same class with different oxidizer loading
    must not produce identical burn-rate coefficients."""

    def test_higher_oxidizer_loading_increases_coefficient_a(self):
        low_ox = _comps(
            ("Ammonium perchlorate", "oxidiser", 0.68),
            ("HTPB", "binder", 0.20),
            ("Aluminum", "fuel", 0.12),
        )
        high_ox = _comps(
            ("Ammonium perchlorate", "oxidiser", 0.88),
            ("HTPB", "binder", 0.06),
            ("Aluminum", "fuel", 0.06),
        )
        low_result = get_composition_adjusted_law("ap_htpb_composite", low_ox)
        high_result = get_composition_adjusted_law("ap_htpb_composite", high_ox)

        self.assertTrue(low_result["adjusted"])
        self.assertTrue(high_result["adjusted"])
        self.assertNotAlmostEqual(low_result["a"], high_result["a"])
        self.assertGreater(high_result["a"], low_result["a"])

    def test_class_without_known_baseline_is_not_fabricated(self):
        # gap_cl20_advanced has no entry in _CLASS_BASELINE_OXIDIZER_FRACTION,
        # so oxidizer loading must NOT silently affect its coefficients.
        comps_a = _comps(("CL-20", "oxidiser", 0.60), ("GAP", "binder", 0.40))
        comps_b = _comps(("CL-20", "oxidiser", 0.90), ("GAP", "binder", 0.10))
        result_a = get_composition_adjusted_law("gap_cl20_advanced", comps_a)
        result_b = get_composition_adjusted_law("gap_cl20_advanced", comps_b)
        self.assertEqual(result_a["a"], result_b["a"])
        self.assertEqual(result_a["a"], REFERENCE_LAWS["gap_cl20_advanced"]["a"])


class TestCatalystSensitivity(unittest.TestCase):
    """A recognised burn-rate catalyst must change the coefficients even
    when oxidizer loading is left at the class baseline."""

    def test_copper_chromite_increases_a_and_lowers_n(self):
        baseline = _comps(
            ("Ammonium perchlorate", "oxidiser", 0.74),
            ("HTPB", "binder", 0.14),
            ("Aluminum", "fuel", 0.12),
        )
        with_catalyst = _comps(
            ("Ammonium perchlorate", "oxidiser", 0.72),
            ("HTPB", "binder", 0.14),
            ("Aluminum", "fuel", 0.12),
            ("Copper chromite", "catalyst", 0.02),
        )
        base_result = get_composition_adjusted_law("ap_htpb_composite", baseline)
        cat_result = get_composition_adjusted_law("ap_htpb_composite", with_catalyst)

        self.assertFalse(base_result["adjusted"])
        self.assertTrue(cat_result["adjusted"])
        self.assertGreater(cat_result["a"], base_result["a"])
        self.assertLess(cat_result["n"], base_result["n"])
        self.assertTrue(any("copper chromite" in note.lower() for note in cat_result["adjustment_notes"]))

    def test_catalyst_effect_scales_with_loading(self):
        light = _comps(
            ("Ammonium perchlorate", "oxidiser", 0.735),
            ("HTPB", "binder", 0.14),
            ("Aluminum", "fuel", 0.12),
            ("Iron oxide", "catalyst", 0.005),
        )
        heavy = _comps(
            ("Ammonium perchlorate", "oxidiser", 0.72),
            ("HTPB", "binder", 0.14),
            ("Aluminum", "fuel", 0.12),
            ("Iron oxide", "catalyst", 0.02),
        )
        light_result = get_composition_adjusted_law("ap_htpb_composite", light)
        heavy_result = get_composition_adjusted_law("ap_htpb_composite", heavy)
        self.assertGreater(heavy_result["a"], light_result["a"])

    def test_alias_matching_is_case_and_hyphen_insensitive(self):
        comps = _comps(
            ("Ammonium perchlorate", "oxidiser", 0.72),
            ("HTPB", "binder", 0.14),
            ("Aluminum", "fuel", 0.12),
            ("Fe2O3", "catalyst", 0.02),
        )
        result = get_composition_adjusted_law("ap_htpb_composite", comps)
        self.assertTrue(result["adjusted"])


class TestSanityClamping(unittest.TestCase):
    """Adjustments must stay within physically sane bounds even for
    extreme/malformed inputs."""

    def test_extreme_oxidizer_loading_is_clamped(self):
        comps = _comps(("Ammonium perchlorate", "oxidiser", 0.999))
        result = get_composition_adjusted_law("ap_htpb_composite", comps)
        base_a = REFERENCE_LAWS["ap_htpb_composite"]["a"]
        self.assertLessEqual(result["a"], base_a * 3.0 + 1e-9)
        self.assertGreaterEqual(result["a"], base_a * 0.5 - 1e-9)

    def test_pressure_exponent_stays_in_sane_range(self):
        comps = _comps(
            ("Ammonium perchlorate", "oxidiser", 0.70),
            ("HTPB", "binder", 0.10),
            ("Copper chromite", "catalyst", 0.05),
            ("Ferrocene", "catalyst", 0.05),
        )
        result = get_composition_adjusted_law("ap_htpb_composite", comps)
        self.assertGreaterEqual(result["n"], 0.15)
        self.assertLessEqual(result["n"], 0.65)

    def test_unadjusted_law_matches_get_reference_law(self):
        # For classes with no baseline/catalyst signal, adjusted output must
        # still be numerically identical to the plain literature default.
        plain = get_reference_law("nc_ng_double_base")
        adjusted = get_composition_adjusted_law("nc_ng_double_base", [])
        self.assertEqual(adjusted["a"], plain["a"])
        self.assertEqual(adjusted["n"], plain["n"])


class TestKnnClassAwareThreshold(unittest.TestCase):
    """
    _lookup_regression_knn must not unconditionally return the nearest
    stored propellant regardless of how different it is from the query.
    A same-class candidate is trusted up to a looser distance; a
    cross-class candidate needs to be much closer to be trusted at all.
    """

    def setUp(self):
        from unittest.mock import MagicMock
        self._MagicMock = MagicMock

    def _make_engine(self, prop_rows, comp_rows_by_id, law_rows_by_id):
        MagicMock = self._MagicMock

        def fake_execute(stmt, params=None):
            sql = str(stmt)
            result = MagicMock()
            if "FROM propellants p" in sql:
                result.fetchall.return_value = prop_rows
            elif "FROM propellant_components" in sql:
                pid = params["pid"]
                result.fetchall.return_value = comp_rows_by_id.get(pid, [])
            elif "FROM regression_laws rl WHERE" in sql:
                pid = params["pid"]
                result.fetchone.return_value = law_rows_by_id.get(pid)
            else:
                raise AssertionError(f"Unexpected SQL in test: {sql}")
            return result

        mock_conn = MagicMock()
        mock_conn.__enter__ = lambda s: s
        mock_conn.__exit__ = MagicMock(return_value=False)
        mock_conn.execute.side_effect = fake_execute

        mock_engine = MagicMock()
        mock_engine.connect.return_value = mock_conn
        return mock_engine

    def test_rejects_dissimilar_cross_class_match(self):
        from app.routers.ballistics import _lookup_regression_knn

        # Stored propellant is a completely different class and composition.
        prop_rows = [(1, "nc_ng_double_base")]
        comp_rows = {1: [("Nitrocellulose", 0.55), ("Nitroglycerin", 0.45)]}
        law_rows = {1: (12.0, 0.7, "r=a*p^n", "some ref")}
        engine = self._make_engine(prop_rows, comp_rows, law_rows)

        query_components = [
            {"component": "Ammonium perchlorate", "mass_fraction": 0.74},
            {"component": "HTPB", "mass_fraction": 0.14},
            {"component": "Aluminum", "mass_fraction": 0.12},
        ]
        result = _lookup_regression_knn(engine, query_components, "ap_htpb_composite")
        self.assertIsNone(result, "dissimilar cross-class DB row must not be silently matched")

    def test_accepts_close_same_class_match(self):
        from app.routers.ballistics import _lookup_regression_knn

        prop_rows = [(1, "ap_htpb_composite")]
        comp_rows = {1: [
            ("Ammonium perchlorate", 0.75),
            ("HTPB", 0.13),
            ("Aluminum", 0.12),
        ]}
        law_rows = {1: (7.5, 0.32, "r=a*p^n", "lab calibration")}
        engine = self._make_engine(prop_rows, comp_rows, law_rows)

        query_components = [
            {"component": "Ammonium perchlorate", "mass_fraction": 0.74},
            {"component": "HTPB", "mass_fraction": 0.14},
            {"component": "Aluminum", "mass_fraction": 0.12},
        ]
        result = _lookup_regression_knn(engine, query_components, "ap_htpb_composite")
        self.assertIsNotNone(result)
        self.assertEqual(result.provenance, "db_calibration")
        self.assertAlmostEqual(result.a, 7.5)

    def test_prefers_same_class_over_closer_cross_class(self):
        from app.routers.ballistics import _lookup_regression_knn

        # Row 1: cross-class but numerically closer composition vector.
        # Row 2: same-class, slightly further composition vector.
        # Same-class must win despite being "further" in raw L1 distance.
        prop_rows = [(1, "some_other_class"), (2, "ap_htpb_composite")]
        comp_rows = {
            1: [("Ammonium perchlorate", 0.745), ("HTPB", 0.14), ("Aluminum", 0.115)],
            2: [("Ammonium perchlorate", 0.70), ("HTPB", 0.18), ("Aluminum", 0.12)],
        }
        law_rows = {
            1: (99.0, 0.99, "r=a*p^n", "wrong class"),
            2: (7.1, 0.33, "r=a*p^n", "right class"),
        }
        engine = self._make_engine(prop_rows, comp_rows, law_rows)

        query_components = [
            {"component": "Ammonium perchlorate", "mass_fraction": 0.74},
            {"component": "HTPB", "mass_fraction": 0.14},
            {"component": "Aluminum", "mass_fraction": 0.12},
        ]
        result = _lookup_regression_knn(engine, query_components, "ap_htpb_composite")
        self.assertIsNotNone(result)
        self.assertAlmostEqual(result.a, 7.1)


if __name__ == "__main__":
    unittest.main()
