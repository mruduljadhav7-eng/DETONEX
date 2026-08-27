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


class TestParticleSizeCorrection(unittest.TestCase):
    """
    Particle-size-aware burn-rate corrections.

    Calibration source for Al: Galfetti et al. (2006), J. Phys.: Condens.
    Matter 18 S1991–S2005, Table 7 (Series I monomodal Al, AP/HTPB/Al 68/17/15).
    AP: Beckstead, Derr & Price (1970), AIAA J. 8(12); Kubota (2015) Ch.4.
    """

    from app.services.regression import (  # pulled in at class body level
        _extract_d50_um,
        _particle_size_correction,
    )

    # ── D50 parsing ──────────────────────────────────────────────────────────

    def test_d50_parse_um_from_psv_format(self):
        from app.services.regression import _extract_d50_um
        self.assertAlmostEqual(_extract_d50_um("Ammonium perchlorate (D50 50.0 μm)"), 50.0)

    def test_d50_parse_um_small(self):
        from app.services.regression import _extract_d50_um
        self.assertAlmostEqual(_extract_d50_um("Aluminium (D50 0.1 μm)"), 0.1)

    def test_d50_parse_nm_converts_to_um(self):
        from app.services.regression import _extract_d50_um
        result = _extract_d50_um("Alex (nanoAl, 50 nm, uncoated)")
        self.assertIsNotNone(result)
        self.assertAlmostEqual(result, 0.05, places=4)

    def test_d50_none_for_bare_name(self):
        from app.services.regression import _extract_d50_um
        self.assertIsNone(_extract_d50_um("Aluminium powder"))
        self.assertIsNone(_extract_d50_um("Ammonium perchlorate"))
        self.assertIsNone(_extract_d50_um("HTPB"))

    # ── Core property: nano-Al gives higher burn rate than micro-Al ──────────

    def test_nano_al_higher_than_micro_al(self):
        """100 nm Al should produce a materially higher 'a' than 30 µm Al."""
        nano = _comps(
            ("Ammonium perchlorate (D50 200.0 μm)", "oxidiser", 0.68),
            ("HTPB", "binder", 0.17),
            ("Aluminium (D50 0.1 μm)", "fuel", 0.15),
        )
        micro = _comps(
            ("Ammonium perchlorate (D50 200.0 μm)", "oxidiser", 0.68),
            ("HTPB", "binder", 0.17),
            ("Aluminium (D50 30.0 μm)", "fuel", 0.15),
        )
        result_nano = get_composition_adjusted_law("ap_htpb_composite", nano)
        result_micro = get_composition_adjusted_law("ap_htpb_composite", micro)

        self.assertGreater(result_nano["a"], result_micro["a"],
                           "nano-Al should increase burn-rate coefficient vs micro-Al")
        # Galfetti 2006: nano (0.1 µm) gives ~+79% vs 30 µm reference.
        # Allow ±15% tolerance around the predicted multiplier.
        expected_mult = 1.791   # from Table 7 calibration
        actual_mult = result_nano["a"] / result_micro["a"]
        self.assertAlmostEqual(actual_mult, expected_mult, delta=0.15,
                               msg=f"Al size multiplier {actual_mult:.3f} not close to {expected_mult:.3f}")

    def test_coarse_al_50um_lower_than_reference_30um(self):
        """50 µm flake Al should be slightly slower than 30 µm reference."""
        ref30 = _comps(
            ("Ammonium perchlorate", "oxidiser", 0.68),
            ("HTPB", "binder", 0.17),
            ("Aluminium (D50 30.0 μm)", "fuel", 0.15),
        )
        coarse50 = _comps(
            ("Ammonium perchlorate", "oxidiser", 0.68),
            ("HTPB", "binder", 0.17),
            ("Aluminium (D50 50.0 μm)", "fuel", 0.15),
        )
        r30 = get_composition_adjusted_law("ap_htpb_composite", ref30)
        r50 = get_composition_adjusted_law("ap_htpb_composite", coarse50)
        self.assertLess(r50["a"], r30["a"],
                        "50 µm (coarse flake) Al should give lower 'a' than 30 µm spherical")

    def test_pressure_exponent_unchanged_by_al_particle_size(self):
        """n should be unaffected by Al D50 (Galfetti 2006: 'very similar pressure exponent')."""
        nano = _comps(
            ("Ammonium perchlorate (D50 200.0 μm)", "oxidiser", 0.68),
            ("HTPB", "binder", 0.17),
            ("Aluminium (D50 0.1 μm)", "fuel", 0.15),
        )
        micro = _comps(
            ("Ammonium perchlorate (D50 200.0 μm)", "oxidiser", 0.68),
            ("HTPB", "binder", 0.17),
            ("Aluminium (D50 30.0 μm)", "fuel", 0.15),
        )
        r_nano = get_composition_adjusted_law("ap_htpb_composite", nano)
        r_micro = get_composition_adjusted_law("ap_htpb_composite", micro)
        self.assertAlmostEqual(r_nano["n"], r_micro["n"], places=4,
                               msg="Al particle size should not change the pressure exponent n")

    # ── Al particle-size is monotone: smaller = faster ────────────────────

    def test_al_size_monotone_ordering(self):
        """a should decrease monotonically as Al D50 increases over the range."""
        sizes = [0.1, 0.2, 2.5, 30.0, 50.0]
        a_vals = []
        for d in sizes:
            comps = _comps(
                ("Ammonium perchlorate", "oxidiser", 0.68),
                ("HTPB", "binder", 0.17),
                (f"Aluminium (D50 {d} μm)", "fuel", 0.15),
            )
            a_vals.append(get_composition_adjusted_law("ap_htpb_composite", comps)["a"])
        for i in range(len(a_vals) - 1):
            self.assertGreater(
                a_vals[i], a_vals[i + 1],
                f"a at D50={sizes[i]}µm ({a_vals[i]:.3f}) should exceed "
                f"a at D50={sizes[i+1]}µm ({a_vals[i+1]:.3f})",
            )

    # ── Bare name (no D50 tag) → no particle-size correction ──────────────

    def test_no_d50_tag_produces_no_particle_size_adjustment_note(self):
        """Components with no D50 in the name must not trigger a particle-size note."""
        comps = _comps(
            ("Ammonium perchlorate", "oxidiser", 0.68),
            ("HTPB", "binder", 0.17),
            ("Aluminium powder", "fuel", 0.15),
        )
        result = get_composition_adjusted_law("ap_htpb_composite", comps)
        ps_notes = [n for n in (result.get("adjustment_notes") or []) if "particle" in n.lower()]
        self.assertEqual(ps_notes, [],
                         "A bare component name with no D50 tag must not generate a particle-size note")

    # ── AP particle-size effect ────────────────────────────────────────────

    def test_fine_ap_higher_than_coarse_ap(self):
        """Ultra-fine AP (5 µm) should produce a higher 'a' than coarse (200 µm)."""
        fine = _comps(
            ("Ammonium perchlorate (D50 5.0 μm)", "oxidiser", 0.68),
            ("HTPB", "binder", 0.17),
            ("Aluminium", "fuel", 0.15),
        )
        coarse = _comps(
            ("Ammonium perchlorate (D50 200.0 μm)", "oxidiser", 0.68),
            ("HTPB", "binder", 0.17),
            ("Aluminium", "fuel", 0.15),
        )
        r_fine = get_composition_adjusted_law("ap_htpb_composite", fine)
        r_coarse = get_composition_adjusted_law("ap_htpb_composite", coarse)
        self.assertGreater(r_fine["a"], r_coarse["a"],
                           "Fine AP should give higher burn-rate coefficient than coarse AP")

    def test_ap_size_effect_absent_for_double_base_class(self):
        """AP particle-size correction must not apply to double-base propellants."""
        comps = _comps(
            ("Ammonium perchlorate (D50 5.0 μm)", "oxidiser", 0.40),
            ("Nitrocellulose (13.15% N)", "binder", 0.55),
            ("DPA", "stabiliser", 0.05),
        )
        result = get_composition_adjusted_law("nc_ng_double_base", comps)
        ps_notes = [n for n in (result.get("adjustment_notes") or []) if "AP particle" in n]
        self.assertEqual(ps_notes, [],
                         "AP particle-size correction must not apply to double-base class")

    # ── Combined effects stack correctly ──────────────────────────────────

    def test_nano_al_plus_catalyst_both_increase_a(self):
        """Nano-Al and a burn-rate catalyst should both increase 'a'."""
        bare = _comps(
            ("Ammonium perchlorate", "oxidiser", 0.72),
            ("HTPB", "binder", 0.15),
            ("Aluminium (D50 30.0 μm)", "fuel", 0.11),
            ("Iron oxide", "catalyst", 0.02),
        )
        nano = _comps(
            ("Ammonium perchlorate", "oxidiser", 0.72),
            ("HTPB", "binder", 0.15),
            ("Aluminium (D50 0.1 μm)", "fuel", 0.11),
            ("Iron oxide", "catalyst", 0.02),
        )
        r_bare = get_composition_adjusted_law("ap_htpb_composite", bare)
        r_nano = get_composition_adjusted_law("ap_htpb_composite", nano)
        self.assertGreater(r_nano["a"], r_bare["a"])

    # ── Clamping keeps values physically sane ─────────────────────────────

    def test_particle_size_correction_stays_within_overall_clamp(self):
        """Even with extreme nano-Al, the overall a must stay within ±3× the base."""
        comps = _comps(
            ("Ammonium perchlorate (D50 5.0 μm)", "oxidiser", 0.68),
            ("HTPB", "binder", 0.17),
            ("Aluminium (D50 0.05 μm)", "fuel", 0.15),   # smallest tabulated
        )
        result = get_composition_adjusted_law("ap_htpb_composite", comps)
        base_a = REFERENCE_LAWS["ap_htpb_composite"]["a"]
        self.assertLessEqual(result["a"], base_a * 3.0 + 1e-9)
        self.assertGreaterEqual(result["a"], base_a * 0.5 - 1e-9)

    # ── adjustment_notes are informative and disclosed ─────────────────────

    def test_nano_al_note_mentions_source(self):
        comps = _comps(
            ("Ammonium perchlorate", "oxidiser", 0.68),
            ("HTPB", "binder", 0.17),
            ("Aluminium (D50 0.1 μm)", "fuel", 0.15),
        )
        result = get_composition_adjusted_law("ap_htpb_composite", comps)
        ps_notes = [n for n in (result.get("adjustment_notes") or []) if "particle" in n.lower()]
        self.assertTrue(len(ps_notes) > 0, "nano-Al should generate a particle-size adjustment note")
        self.assertTrue(any("Galfetti" in n for n in ps_notes),
                        "Al particle-size note should cite Galfetti et al. (2006)")

    def test_double_base_with_nano_al_not_adjusted(self):
        """Al particle-size correction must NOT apply to double-base propellants.

        Galfetti's calibration used AP/HTPB/Al composite propellants. The
        surface-combustion mechanism it models is absent in double-base systems,
        so applying the multiplier there would produce uncalibrated, wrong output.
        """
        comps = _comps(
            ("Nitrocellulose (13.15% N)", "binder", 0.55),
            ("Nitroglycerin", "oxidiser", 0.25),
            ("Aluminium (D50 0.1 μm)", "fuel", 0.15),
            ("DPA", "stabiliser", 0.05),
        )
        base_comps = _comps(
            ("Nitrocellulose (13.15% N)", "binder", 0.55),
            ("Nitroglycerin", "oxidiser", 0.25),
            ("Aluminium (D50 30.0 μm)", "fuel", 0.15),
            ("DPA", "stabiliser", 0.05),
        )
        result_nano = get_composition_adjusted_law("nc_ng_double_base", comps)
        result_base = get_composition_adjusted_law("nc_ng_double_base", base_comps)
        ps_notes = [n for n in (result_nano.get("adjustment_notes") or []) if "particle" in n.lower()]
        self.assertEqual(ps_notes, [],
                         "Al particle-size note must not appear for double-base class")
        self.assertAlmostEqual(
            result_nano["a"], result_base["a"], places=5,
            msg="Al D50 must not affect 'a' for nc_ng_double_base (uncalibrated domain)",
        )

    def test_ap_shorthand_with_d50_parenthetical_is_recognized(self):
        """'AP (D50 90 μm)' format (the _psv() shorthand) must be recognized as AP
        and trigger the AP particle-size correction for composite classes.
        """
        fine_ap = _comps(
            ("AP (D50 5.0 μm)", "oxidiser", 0.68),
            ("HTPB", "binder", 0.17),
            ("Aluminium", "fuel", 0.15),
        )
        coarse_ap = _comps(
            ("AP (D50 200.0 μm)", "oxidiser", 0.68),
            ("HTPB", "binder", 0.17),
            ("Aluminium", "fuel", 0.15),
        )
        r_fine = get_composition_adjusted_law("ap_htpb_composite", fine_ap)
        r_coarse = get_composition_adjusted_law("ap_htpb_composite", coarse_ap)
        self.assertGreater(
            r_fine["a"], r_coarse["a"],
            "AP (D50 5 μm) shorthand should produce higher 'a' than AP (D50 200 μm)",
        )
        ps_notes_fine = [n for n in (r_fine.get("adjustment_notes") or []) if "AP particle" in n]
        self.assertTrue(len(ps_notes_fine) > 0,
                        "AP (D50 5 μm) shorthand must trigger an AP particle-size note")


if __name__ == "__main__":
    unittest.main()
