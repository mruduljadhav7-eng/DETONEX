"""
Unit tests for advanced propellant ingredient support in thermochem.py.

Covers the new ingredients added in task-17:
  GAP, TMETN, BTTN, DINA, CL-20 (CL20), TAGN

Also covers boron-based igniter ingredients added in task-34:
  B4C (boron carbide), BN (boron nitride)

Also covers MTV igniter components added in task-100:
  PTFE (polytetrafluoroethylene / Teflon), VITON (FKM fluoroelastomer binder)

Tests verify:
  1. COMPONENT_ALIASES maps every known name variant to the correct CEA key.
  2. Every new CEA key is present in _CEA_CARD_DATA with plausible data.
  3. compute_thermochemistry() returns provenance="rocketcea" when RocketCEA
     is available and the formulation contains only new-ingredient types.
     (RocketCEA calls are mocked so the test does not require CEA data files.)
"""

import sys
import types
import unittest
from unittest.mock import MagicMock, patch

# ---------------------------------------------------------------------------
# Make sure the services package root is on sys.path so we can import
# app.services.thermochem regardless of how pytest is invoked.
# ---------------------------------------------------------------------------
import os

_SERVICE_ROOT = os.path.join(os.path.dirname(__file__), "..")
if _SERVICE_ROOT not in sys.path:
    sys.path.insert(0, _SERVICE_ROOT)

from app.services.thermochem import (  # noqa: E402
    COMPONENT_ALIASES,
    _CEA_CARD_DATA,
    _map_component,
    compute_thermochemistry,
)


class TestComponentAliasesAdvanced(unittest.TestCase):
    """_map_component() resolves every new name variant correctly."""

    # GAP
    def test_gap_short(self):
        self.assertEqual(_map_component("gap"), "GAP")

    def test_gap_full_name(self):
        self.assertEqual(_map_component("glycidyl azide polymer"), "GAP")

    def test_gap_poly_form(self):
        self.assertEqual(_map_component("poly(glycidyl azide)"), "GAP")

    def test_gap_poly_space(self):
        self.assertEqual(_map_component("poly glycidyl azide"), "GAP")

    # TMETN
    def test_tmetn_short(self):
        self.assertEqual(_map_component("tmetn"), "TMETN")

    def test_tmetn_full(self):
        self.assertEqual(_map_component("trimethylolethane trinitrate"), "TMETN")

    def test_tmetn_space(self):
        self.assertEqual(_map_component("trimethylol ethane trinitrate"), "TMETN")

    # BTTN
    def test_bttn_short(self):
        self.assertEqual(_map_component("bttn"), "BTTN")

    def test_bttn_full(self):
        self.assertEqual(_map_component("1,2,4-butanetriol trinitrate"), "BTTN")

    def test_bttn_partial(self):
        self.assertEqual(_map_component("butanetriol trinitrate"), "BTTN")

    # DINA
    def test_dina_short(self):
        self.assertEqual(_map_component("dina"), "DINA")

    def test_dina_full(self):
        self.assertEqual(_map_component("diethylnitramine dinitrate"), "DINA")

    def test_dina_alt(self):
        self.assertEqual(_map_component("dioxyethylnitramine dinitrate"), "DINA")

    # CL-20
    def test_cl20_hyphen(self):
        self.assertEqual(_map_component("cl-20"), "CL20")

    def test_cl20_nohyphen(self):
        self.assertEqual(_map_component("cl20"), "CL20")

    def test_cl20_hniw(self):
        self.assertEqual(_map_component("hniw"), "CL20")

    def test_cl20_full(self):
        self.assertEqual(_map_component("hexanitrohexaazaisowurtzitane"), "CL20")

    def test_cl20_epsilon(self):
        self.assertEqual(_map_component("epsilon-cl-20"), "CL20")

    # TAGN
    def test_tagn_short(self):
        self.assertEqual(_map_component("tagn"), "TAGN")

    def test_tagn_full(self):
        self.assertEqual(_map_component("triaminoguanidine nitrate"), "TAGN")

    def test_tagn_inium(self):
        self.assertEqual(_map_component("triaminoguanidinium nitrate"), "TAGN")

    # B4C (boron carbide)
    def test_b4c_short(self):
        self.assertEqual(_map_component("b4c"), "B4C")

    def test_b4c_full_name(self):
        self.assertEqual(_map_component("boron carbide"), "B4C")

    # BN (boron nitride)
    def test_bn_short(self):
        self.assertEqual(_map_component("bn"), "BN")

    def test_bn_full_name(self):
        self.assertEqual(_map_component("boron nitride"), "BN")

    # PTFE (polytetrafluoroethylene / Teflon)
    def test_ptfe_short(self):
        self.assertEqual(_map_component("ptfe"), "PTFE")

    def test_ptfe_full_name(self):
        self.assertEqual(_map_component("polytetrafluoroethylene"), "PTFE")

    def test_ptfe_teflon(self):
        self.assertEqual(_map_component("teflon"), "PTFE")

    # VITON (FKM fluoroelastomer binder)
    def test_viton_name(self):
        self.assertEqual(_map_component("viton"), "VITON")

    def test_viton_fkm(self):
        self.assertEqual(_map_component("fkm"), "VITON")

    def test_viton_fluoroelastomer(self):
        self.assertEqual(_map_component("fluoroelastomer"), "VITON")

    # ── Grade/form-qualified real DB names (task #907 audit fix) ──────────
    # Real component-database entries almost always carry a grade, form, or
    # particle-size qualifier that the bare COMPONENT_ALIASES table doesn't
    # carry verbatim. Left unhandled, these silently fail to map to CEA
    # species, so RocketCEA either falls back to the disconnected heuristic
    # stub or (worse) runs on only the subset of components that happen to
    # match exactly, silently renormalizing the rest away.
    def test_ap_military_grade_qualifier(self):
        self.assertEqual(_map_component("Ammonium perchlorate (military grade)"), "AP")

    def test_ap_particle_size_qualifier(self):
        self.assertEqual(_map_component("Ammonium perchlorate (ultra-fine, 0.4 μm)"), "AP")

    def test_htpb_grade_qualifier(self):
        self.assertEqual(_map_component("HTPB (R-45M)"), "HTPB")

    def test_aluminium_form_qualifier_paren(self):
        self.assertEqual(_map_component("Aluminium (flake)"), "AL")

    def test_aluminium_bare_powder_suffix(self):
        self.assertEqual(_map_component("Aluminium powder"), "AL")

    def test_aluminium_flake_particle_size(self):
        self.assertEqual(_map_component("Aluminium flake (D50 20 μm)"), "AL")

    def test_boron_bare_powder_suffix_with_qualifier(self):
        self.assertEqual(_map_component("Boron powder (amorphous)"), "B")

    def test_magnesium_bare_powder_suffix(self):
        self.assertEqual(_map_component("Magnesium powder"), "MG")

    def test_nitrocellulose_percent_n_qualifier(self):
        self.assertEqual(_map_component("Nitrocellulose (13.15% N)"), "NC")

    def test_hmx_form_qualifier(self):
        self.assertEqual(_map_component("HMX (β-form)"), "HMX")

    def test_potassium_nitrate_grade_qualifier(self):
        self.assertEqual(_map_component("Potassium nitrate (fine)"), "KNO3")

    # ── Negative cases: must NOT be conflated with a chemically distinct
    # compound just because it shares a word with a canonical alias ──────
    def test_aluminium_oxide_not_mapped_to_al(self):
        self.assertIsNone(_map_component("Aluminium oxide (α-Al2O3)"))

    def test_aluminium_nitrate_not_mapped_to_al(self):
        self.assertIsNone(_map_component("Aluminium nitrate"))

    def test_aluminium_hydroxide_not_mapped_to_al(self):
        self.assertIsNone(_map_component("Aluminium hydroxide"))

    def test_boron_carbide_not_mapped_to_boron(self):
        self.assertEqual(_map_component("Boron carbide (B4C)"), "B4C")

    def test_black_powder_not_mapped(self):
        self.assertIsNone(_map_component("Black powder"))

    def test_aluminium_potassium_perchlorate_mix_not_mapped(self):
        self.assertIsNone(_map_component("Aluminium/potassium perchlorate"))

    # Existing aliases still work
    def test_rdx_cyclonite(self):
        self.assertEqual(_map_component("cyclonite"), "RDX")

    def test_rdx_full(self):
        self.assertEqual(_map_component("cyclotrimethylenetrinitramine"), "RDX")

    def test_hmx_octogen(self):
        self.assertEqual(_map_component("octogen"), "HMX")

    def test_adn_full(self):
        self.assertEqual(_map_component("ammonium dinitramide"), "ADN")


class TestCEACardDataAdvanced(unittest.TestCase):
    """Every new CEA key must be present in _CEA_CARD_DATA with sensible values."""

    NEW_KEYS = ["GAP", "TMETN", "BTTN", "DINA", "CL20", "TAGN", "B4C", "BN", "PTFE", "VITON", "DEGDN", "BUNENA"]

    def test_all_keys_present(self):
        for key in self.NEW_KEYS:
            with self.subTest(key=key):
                self.assertIn(key, _CEA_CARD_DATA, f"{key} missing from _CEA_CARD_DATA")

    def test_card_structure(self):
        for key in self.NEW_KEYS:
            with self.subTest(key=key):
                card = _CEA_CARD_DATA[key]
                self.assertEqual(len(card), 4, f"{key} card should have 4 elements")
                species_name, formula, h_cal, rho = card
                self.assertIsInstance(species_name, str)
                self.assertIsNotNone(formula, f"{key} should have an explicit formula")
                self.assertIsNotNone(h_cal, f"{key} should have an explicit heat of formation")
                self.assertIsNotNone(rho, f"{key} should have an explicit density")

    def test_densities_plausible(self):
        expected_ranges = {
            "GAP":    (1.20, 1.40),
            "TMETN":  (1.40, 1.55),
            "BTTN":   (1.45, 1.60),
            "DINA":   (1.40, 1.60),
            "CL20":   (1.95, 2.10),
            "TAGN":   (1.50, 1.65),
            "B4C":    (2.45, 2.60),
            "BN":     (2.00, 2.30),
            "PTFE":   (2.10, 2.30),
            "VITON":  (1.75, 1.90),
            "DEGDN":  (1.30, 1.50),
            "BUNENA": (1.10, 1.30),
        }
        for key, (lo, hi) in expected_ranges.items():
            with self.subTest(key=key):
                rho = _CEA_CARD_DATA[key][3]
                self.assertGreaterEqual(rho, lo, f"{key} density too low")
                self.assertLessEqual(rho, hi, f"{key} density too high")

    def test_formula_contains_elements(self):
        for key in self.NEW_KEYS:
            formula = _CEA_CARD_DATA[key][1]
            self.assertRegex(
                formula,
                r"[A-Z]",
                f"{key} formula '{formula}' contains no element symbols",
            )


class TestComputeThermochemAdvancedWithMock(unittest.TestCase):
    """
    compute_thermochemistry() returns provenance='rocketcea' for new ingredients
    when RocketCEA is available.  CEA calls are mocked to avoid needing data files.
    """

    def _make_cea_mock(self, isp=260.0, cstar=1550.0, tcomb=3100.0):
        cea_instance = MagicMock()
        cea_instance.get_Isp.return_value = isp
        cea_instance.get_Cstar.return_value = cstar
        cea_instance.get_Tcomb.return_value = tcomb
        return cea_instance

    def _patch_rocketcea(self, isp=260.0, cstar=1550.0, tcomb=3100.0):
        """Return a context manager that patches rocketcea imports."""
        cea_instance = self._make_cea_mock(isp, cstar, tcomb)
        cea_obj_module = types.ModuleType("rocketcea.cea_obj")
        cea_obj_module.add_new_propellant = MagicMock()
        cea_obj_w_units_module = types.ModuleType("rocketcea.cea_obj_w_units")
        cea_obj_w_units_module.CEA_Obj = MagicMock(return_value=cea_instance)
        rocketcea_module = types.ModuleType("rocketcea")
        patches = {
            "rocketcea": rocketcea_module,
            "rocketcea.cea_obj": cea_obj_module,
            "rocketcea.cea_obj_w_units": cea_obj_w_units_module,
        }
        return patch.dict("sys.modules", patches)

    def test_gap_ap_formulation_returns_rocketcea_provenance(self):
        """GAP/AP formulation should use CEA and return provenance='rocketcea'."""
        components = [
            {"component": "gap", "role": "fuel", "mass_fraction": 0.15},
            {"component": "ap",  "role": "oxidiser", "mass_fraction": 0.70},
            {"component": "al",  "role": "fuel", "mass_fraction": 0.15},
        ]
        with self._patch_rocketcea(isp=265.0):
            result = compute_thermochemistry(components, "composite", 7.0)
        self.assertEqual(result["provenance"], "rocketcea")
        self.assertAlmostEqual(result["Isp_s"], 265.0, places=0)

    def test_tmetn_rdx_formulation_returns_rocketcea_provenance(self):
        """TMETN/RDX formulation should use CEA and return provenance='rocketcea'."""
        components = [
            {"component": "tmetn", "role": "binder/plasticizer", "mass_fraction": 0.25},
            {"component": "rdx",   "role": "oxidiser",           "mass_fraction": 0.60},
            {"component": "al",    "role": "fuel",               "mass_fraction": 0.15},
        ]
        with self._patch_rocketcea(isp=255.0, cstar=1500.0, tcomb=3000.0):
            result = compute_thermochemistry(components, "composite", 7.0)
        self.assertEqual(result["provenance"], "rocketcea")
        self.assertAlmostEqual(result["Isp_s"], 255.0, places=0)

    def test_cl20_gap_formulation_returns_rocketcea_provenance(self):
        """CL-20/GAP formulation should use CEA and return provenance='rocketcea'."""
        components = [
            {"component": "cl-20", "role": "oxidiser", "mass_fraction": 0.80},
            {"component": "gap",   "role": "fuel",     "mass_fraction": 0.20},
        ]
        with self._patch_rocketcea(isp=275.0, cstar=1600.0, tcomb=3300.0):
            result = compute_thermochemistry(components, "composite", 7.0)
        self.assertEqual(result["provenance"], "rocketcea")

    def test_tagn_al_formulation_returns_rocketcea_provenance(self):
        """TAGN/AL formulation should use CEA and return provenance='rocketcea'."""
        components = [
            {"component": "tagn", "role": "oxidiser", "mass_fraction": 0.75},
            {"component": "al",   "role": "fuel",     "mass_fraction": 0.20},
            {"component": "htpb", "role": "binder",   "mass_fraction": 0.05},
        ]
        with self._patch_rocketcea(isp=240.0, cstar=1450.0, tcomb=2900.0):
            result = compute_thermochemistry(components, "composite", 7.0)
        self.assertEqual(result["provenance"], "rocketcea")

    def test_dina_nc_formulation_returns_rocketcea_provenance(self):
        """DINA/NC double-base variant should use CEA and return provenance='rocketcea'."""
        components = [
            {"component": "dina", "role": "plasticizer", "mass_fraction": 0.25},
            {"component": "nc",   "role": "binder",      "mass_fraction": 0.55},
            {"component": "rdx",  "role": "filler",      "mass_fraction": 0.20},
        ]
        with self._patch_rocketcea(isp=245.0, cstar=1480.0, tcomb=3050.0):
            result = compute_thermochemistry(components, "double_base", 7.0)
        self.assertEqual(result["provenance"], "rocketcea")

    def test_bttn_ap_formulation_returns_rocketcea_provenance(self):
        """BTTN/AP formulation should use CEA and return provenance='rocketcea'."""
        components = [
            {"component": "bttn", "role": "plasticizer", "mass_fraction": 0.20},
            {"component": "ap",   "role": "oxidiser",    "mass_fraction": 0.65},
            {"component": "al",   "role": "fuel",        "mass_fraction": 0.15},
        ]
        with self._patch_rocketcea(isp=262.0):
            result = compute_thermochemistry(components, "composite", 7.0)
        self.assertEqual(result["provenance"], "rocketcea")

    def test_bkno3_b4c_igniter_returns_rocketcea_provenance(self):
        """Classic BKNO₃-style igniter with B4C fuel returns provenance='rocketcea'."""
        components = [
            {"component": "b4c",  "role": "fuel",     "mass_fraction": 0.25},
            {"component": "kno3", "role": "oxidiser", "mass_fraction": 0.75},
        ]
        with self._patch_rocketcea(isp=180.0, cstar=1100.0, tcomb=2600.0):
            result = compute_thermochemistry(components, "igniter", 7.0)
        self.assertEqual(result["provenance"], "rocketcea")
        self.assertAlmostEqual(result["Isp_s"], 180.0, places=0)

    def test_bkno3_b4c_mixed_igniter_returns_rocketcea_provenance(self):
        """BKNO₃ igniter with both B and B4C as fuel returns provenance='rocketcea'."""
        components = [
            {"component": "boron carbide", "role": "fuel",     "mass_fraction": 0.20},
            {"component": "boron",         "role": "fuel",     "mass_fraction": 0.05},
            {"component": "potassium nitrate", "role": "oxidiser", "mass_fraction": 0.75},
        ]
        with self._patch_rocketcea(isp=175.0, cstar=1080.0, tcomb=2550.0):
            result = compute_thermochemistry(components, "igniter", 7.0)
        self.assertEqual(result["provenance"], "rocketcea")

    def test_bn_kno3_igniter_returns_rocketcea_provenance(self):
        """BN/KNO₃ igniter blend returns provenance='rocketcea'."""
        components = [
            {"component": "boron nitride", "role": "fuel",     "mass_fraction": 0.30},
            {"component": "kno3",          "role": "oxidiser", "mass_fraction": 0.70},
        ]
        with self._patch_rocketcea(isp=150.0, cstar=980.0, tcomb=2300.0):
            result = compute_thermochemistry(components, "igniter", 7.0)
        self.assertEqual(result["provenance"], "rocketcea")

    def test_mtv_mg_ptfe_viton_returns_rocketcea_provenance(self):
        """Classic MTV igniter (MG + PTFE + Viton binder) returns provenance='rocketcea'."""
        components = [
            {"component": "magnesium", "role": "fuel",    "mass_fraction": 0.60},
            {"component": "ptfe",      "role": "oxidiser","mass_fraction": 0.30},
            {"component": "viton",     "role": "binder",  "mass_fraction": 0.10},
        ]
        with self._patch_rocketcea(isp=190.0, cstar=1150.0, tcomb=2700.0):
            result = compute_thermochemistry(components, "igniter", 7.0)
        self.assertEqual(result["provenance"], "rocketcea")
        self.assertAlmostEqual(result["Isp_s"], 190.0, places=0)

    def test_mtv_alias_variants_resolve(self):
        """MTV using teflon / fkm name variants still reaches rocketcea path."""
        components = [
            {"component": "mg",     "role": "fuel",    "mass_fraction": 0.60},
            {"component": "teflon", "role": "oxidiser","mass_fraction": 0.30},
            {"component": "fkm",    "role": "binder",  "mass_fraction": 0.10},
        ]
        with self._patch_rocketcea(isp=190.0, cstar=1150.0, tcomb=2700.0):
            result = compute_thermochemistry(components, "igniter", 7.0)
        self.assertEqual(result["provenance"], "rocketcea")

    def test_ptfe_only_formulation_with_mg_returns_rocketcea(self):
        """Binary MG/PTFE (no Viton) also resolves via rocketcea."""
        components = [
            {"component": "magnesium",             "role": "fuel",    "mass_fraction": 0.65},
            {"component": "polytetrafluoroethylene","role": "oxidiser","mass_fraction": 0.35},
        ]
        with self._patch_rocketcea(isp=185.0, cstar=1120.0, tcomb=2650.0):
            result = compute_thermochemistry(components, "igniter", 7.0)
        self.assertEqual(result["provenance"], "rocketcea")

    def test_unrecognised_only_falls_back_to_stub(self):
        """A formulation with no mappable ingredients still falls back gracefully."""
        components = [
            {"component": "unobtainium", "role": "fuel",     "mass_fraction": 0.30},
            {"component": "voidite",     "role": "oxidiser", "mass_fraction": 0.70},
        ]
        result = compute_thermochemistry(components, "composite", 7.0)
        self.assertEqual(result["provenance"], "stub_heuristic")


class TestBuildCEACardFormatAdvanced(unittest.TestCase):
    """
    _build_cea_prop_card() produces correctly structured card strings for new
    ingredients so that regressions in the card-format logic surface early.
    """

    def setUp(self):
        from app.services.thermochem import _build_cea_prop_card
        self._build = _build_cea_prop_card

    def test_gap_card_contains_species_name(self):
        card = self._build([("GAP", 0.15), ("AP", 0.70), ("AL", 0.15)])
        self.assertIn("GlycidylAzidePolymer", card)

    def test_gap_card_contains_formula(self):
        card = self._build([("GAP", 0.15), ("AP", 0.70), ("AL", 0.15)])
        self.assertIn("C 3 H 5 N 3 O 1", card)

    def test_gap_card_contains_wt_pct(self):
        card = self._build([("GAP", 0.15), ("AP", 0.70), ("AL", 0.15)])
        self.assertIn("wt%=", card)

    def test_gap_card_contains_heat_of_formation(self):
        card = self._build([("GAP", 0.15), ("AP", 0.70)])
        self.assertIn("h,cal=", card)

    def test_cl20_card_contains_species_name(self):
        card = self._build([("CL20", 0.80), ("GAP", 0.20)])
        self.assertIn("CL-20", card)

    def test_cl20_card_contains_formula(self):
        card = self._build([("CL20", 0.80), ("GAP", 0.20)])
        self.assertIn("C 6 H 6 N 12 O 12", card)

    def test_tmetn_card_contains_species_name(self):
        card = self._build([("TMETN", 0.25), ("RDX", 0.75)])
        self.assertIn("TMETN", card)

    def test_tmetn_card_contains_formula(self):
        card = self._build([("TMETN", 0.25), ("RDX", 0.75)])
        self.assertIn("C 5 H 9 N 3 O 9", card)

    def test_tagn_card_contains_species_name(self):
        card = self._build([("TAGN", 0.75), ("AL", 0.25)])
        self.assertIn("TAGN", card)

    def test_wt_pct_sums_to_100(self):
        import re
        card = self._build([("GAP", 0.15), ("AP", 0.70), ("AL", 0.15)])
        pcts = [float(m) for m in re.findall(r"wt%=([\d.]+)", card)]
        self.assertAlmostEqual(sum(pcts), 100.0, places=1)

    def test_unknown_alias_silently_skipped(self):
        card = self._build([("GAP", 0.50), ("UNKNOWN_INGR", 0.50)])
        self.assertIn("GlycidylAzidePolymer", card)
        self.assertNotIn("UNKNOWN_INGR", card)


# ---------------------------------------------------------------------------
# Optional real-CEA integration test — skipped automatically when CEA thermo
# data files are absent or the RocketCEA environment is not fully configured.
# ---------------------------------------------------------------------------

_rocketcea_available = False
try:
    from rocketcea.cea_obj import add_new_propellant  # noqa: F401
    from rocketcea.cea_obj_w_units import CEA_Obj  # noqa: F401
    _rocketcea_available = True
except Exception:
    pass


@unittest.skipUnless(_rocketcea_available, "RocketCEA not fully available in this environment")
class TestRealCEAIntegrationAdvanced(unittest.TestCase):
    """
    Integration tests that exercise real RocketCEA calls (not mocked).

    These tests are skipped automatically when the CEA library or its data
    files are absent.  They confirm that the generated card strings are
    parseable by RocketCEA and return positive Isp values.
    """

    def _run_cea(self, components: list[dict]) -> dict:
        from app.services.thermochem import compute_thermochemistry
        return compute_thermochemistry(components, "composite", 7.0)

    def test_gap_ap_al_real_cea_returns_positive_isp(self):
        result = self._run_cea([
            {"component": "glycidyl azide polymer", "role": "binder", "mass_fraction": 0.15},
            {"component": "ap",  "role": "oxidiser", "mass_fraction": 0.70},
            {"component": "al",  "role": "fuel",     "mass_fraction": 0.15},
        ])
        self.assertEqual(result["provenance"], "rocketcea",
                         f"Expected rocketcea provenance, got: {result.get('note', result['provenance'])}")
        self.assertGreater(result["Isp_s"], 0.0)

    def test_tmetn_rdx_al_real_cea_returns_positive_isp(self):
        result = self._run_cea([
            {"component": "tmetn", "role": "plasticizer", "mass_fraction": 0.20},
            {"component": "rdx",   "role": "oxidiser",    "mass_fraction": 0.65},
            {"component": "al",    "role": "fuel",        "mass_fraction": 0.15},
        ])
        self.assertEqual(result["provenance"], "rocketcea",
                         f"Expected rocketcea provenance, got: {result.get('note', result['provenance'])}")
        self.assertGreater(result["Isp_s"], 0.0)

    def test_b4c_kno3_igniter_real_cea_returns_positive_isp(self):
        """B4C/KNO₃ (BKNO₃-style) igniter: live CEA must parse the B4C card and return Isp > 0."""
        from app.services.thermochem import compute_thermochemistry
        result = compute_thermochemistry(
            [
                {"component": "b4c",  "role": "fuel",     "mass_fraction": 0.25},
                {"component": "kno3", "role": "oxidiser", "mass_fraction": 0.75},
            ],
            propellant_class="igniter",
            chamber_pressure_mpa=7.0,
        )
        self.assertEqual(
            result["provenance"], "rocketcea",
            f"Expected rocketcea provenance, got: {result.get('note', result['provenance'])}",
        )
        self.assertGreater(result["Isp_s"], 0.0)

    def test_bn_kno3_igniter_real_cea_returns_positive_isp(self):
        """BN/KNO₃ igniter: live CEA must parse the BN card and return Isp > 0."""
        from app.services.thermochem import compute_thermochemistry
        result = compute_thermochemistry(
            [
                {"component": "boron nitride", "role": "fuel",     "mass_fraction": 0.30},
                {"component": "kno3",          "role": "oxidiser", "mass_fraction": 0.70},
            ],
            propellant_class="igniter",
            chamber_pressure_mpa=7.0,
        )
        self.assertEqual(
            result["provenance"], "rocketcea",
            f"Expected rocketcea provenance, got: {result.get('note', result['provenance'])}",
        )
        self.assertGreater(result["Isp_s"], 0.0)

    def test_ap_htpb_rdx_al_diat_65pct_matches_nasa_cea_reference(self):
        """
        AP/HTPB/RDX/Al/DOA/TMP/nBD/TDI composite (DIAT reference case, 65% AP,
        Pc=1015.3 psia = 7.0004 MPa). Real NASA CEA2 output for this exact
        card: T_flame=3115.3K, C*=1564.4 m/s. Regression test for the fixed
        _CEA_CARD_DATA entries (HTPB/RDX/DOA/TMP/nBD/TDI) and the card-builder
        formatting bug where thermo.lib species and multi-field custom
        species lines silently corrupted the whole mixture's energetics.
        """
        result = self._run_cea_at([
            {"component": "ammonium perchlorate", "role": "oxidiser",   "mass_fraction": 0.65},
            {"component": "htpb",                 "role": "binder",     "mass_fraction": 0.10},
            {"component": "rdx",                  "role": "secondary",  "mass_fraction": 0.10},
            {"component": "aluminum",              "role": "fuel",       "mass_fraction": 0.10},
            {"component": "dioctyl adipate",      "role": "plasticizer", "mass_fraction": 0.03},
            {"component": "tmp",                  "role": "curative",   "mass_fraction": 0.005},
            {"component": "nbd",                  "role": "curative",   "mass_fraction": 0.0015},
            {"component": "tdi",                  "role": "curative",   "mass_fraction": 0.01},
        ], chamber_pressure_mpa=7.0004)
        self.assertEqual(result["provenance"], "rocketcea",
                          f"Expected rocketcea provenance, got: {result.get('note', result['provenance'])}")
        self.assertAlmostEqual(result["T_flame_K"], 3115.3, delta=15.0)
        self.assertAlmostEqual(result["c_star_m_s"], 1564.4, delta=10.0)

    def test_ap_htpb_rdx_al_diat_60pct_matches_nasa_cea_reference(self):
        """
        Second DIAT reference case (60% AP, Pc=70 bar=7.0 MPa). Real NASA
        CEA2 output: T_chamber=2779.06K, MW=22.352. Cross-validates the same
        card-data fix against an independent reference deck.
        """
        result = self._run_cea_at([
            {"component": "ammonium perchlorate", "role": "oxidiser",   "mass_fraction": 0.60},
            {"component": "htpb",                 "role": "binder",     "mass_fraction": 0.15},
            {"component": "rdx",                  "role": "secondary",  "mass_fraction": 0.05},
            {"component": "aluminum",              "role": "fuel",       "mass_fraction": 0.15},
            {"component": "dioctyl adipate",      "role": "plasticizer", "mass_fraction": 0.03},
            {"component": "tmp",                  "role": "curative",   "mass_fraction": 0.005},
            {"component": "nbd",                  "role": "curative",   "mass_fraction": 0.005},
            {"component": "tdi",                  "role": "curative",   "mass_fraction": 0.01},
        ], chamber_pressure_mpa=7.0)
        self.assertEqual(result["provenance"], "rocketcea",
                          f"Expected rocketcea provenance, got: {result.get('note', result['provenance'])}")
        self.assertAlmostEqual(result["T_flame_K"], 2779.06, delta=15.0)
        self.assertAlmostEqual(result["c_star_m_s"], 1533.6, delta=10.0)

    def _run_cea_at(self, components: list[dict], chamber_pressure_mpa: float) -> dict:
        from app.services.thermochem import compute_thermochemistry
        return compute_thermochemistry(components, "composite", chamber_pressure_mpa)


class TestHeuristicStubBranches(unittest.TestCase):
    """
    _heuristic_stub() routes to the correct propellant-class branch for every
    family added in task-114 (rdx_based, hmx_based, adn_based) and the two
    families added in task-112 (cl20_based, tagn_based).

    All tests force the CEA import to fail so that compute_thermochemistry()
    falls through to the stub.  Values are checked to be within the published
    reference bounds stored in _REFERENCE_BOUNDS (±2 % tolerance to allow for
    metal-fraction adjustments that legitimately push estimates toward the cap).

    Literature anchors used for each branch:
      RDX-based:  Kubota (2015) §8; Sutton & Biblarz (2016) Table 6-3
      HMX-based:  Kubota (2015) §8; slightly higher than RDX
      ADN-based:  Larsson & Wingborg (2011) InTech ch.5
      CL-20:      Wang et al. (2012) Propell. Explos. Pyrotech. 37, 264-272
      TAGN:       Sikder & Sikder (2004) J. Hazard. Mater. 112, 1-15
    """

    def setUp(self):
        from app.services.thermochem import _heuristic_stub, _REFERENCE_BOUNDS
        self._stub = _heuristic_stub
        self._bounds = _REFERENCE_BOUNDS

    def _no_cea_result(self, components, propellant_class):
        """Run compute_thermochemistry with CEA import blocked."""
        import importlib, sys
        with patch.dict("sys.modules", {"rocketcea": None,
                                         "rocketcea.cea_obj": None,
                                         "rocketcea.cea_obj_w_units": None}):
            from app.services.thermochem import compute_thermochemistry
            return compute_thermochemistry(components, propellant_class, 7.0)

    def _assert_in_bounds(self, result, family, tolerance=0.02):
        """Check Isp, c*, T_flame all lie within reference bounds ± tolerance."""
        bounds = self._bounds[family]
        lo_isp, hi_isp = bounds["Isp_s"]
        lo_cs,  hi_cs  = bounds["c_star_m_s"]
        lo_t,   hi_t   = bounds["T_flame_K"]
        margin_isp = (hi_isp - lo_isp) * tolerance
        margin_cs  = (hi_cs  - lo_cs)  * tolerance
        margin_t   = (hi_t   - lo_t)   * tolerance
        self.assertGreaterEqual(result["Isp_s"],      lo_isp - margin_isp,
                                f"{family} Isp too low: {result['Isp_s']}")
        self.assertLessEqual(   result["Isp_s"],      hi_isp + margin_isp,
                                f"{family} Isp too high: {result['Isp_s']}")
        self.assertGreaterEqual(result["c_star_m_s"], lo_cs  - margin_cs,
                                f"{family} c* too low: {result['c_star_m_s']}")
        self.assertLessEqual(   result["c_star_m_s"], hi_cs  + margin_cs,
                                f"{family} c* too high: {result['c_star_m_s']}")
        self.assertGreaterEqual(result["T_flame_K"],  lo_t   - margin_t,
                                f"{family} T too low: {result['T_flame_K']}")
        self.assertLessEqual(   result["T_flame_K"],  hi_t   + margin_t,
                                f"{family} T too high: {result['T_flame_K']}")

    # ------------------------------------------------------------------
    # RDX-based
    # ------------------------------------------------------------------

    def test_rdx_stub_returns_stub_heuristic_provenance(self):
        """Pure RDX/HTPB blend falls back to stub when CEA is absent."""
        result = self._no_cea_result([
            {"component": "rdx",  "role": "oxidiser", "mass_fraction": 0.80},
            {"component": "htpb", "role": "binder",   "mass_fraction": 0.20},
        ], "rdx_based")
        self.assertEqual(result["provenance"], "stub_heuristic")

    def test_rdx_stub_values_within_reference_bounds(self):
        """RDX/HTPB stub Isp, c*, T_flame all lie within rdx_based bounds."""
        result = self._no_cea_result([
            {"component": "rdx",  "role": "oxidiser", "mass_fraction": 0.80},
            {"component": "htpb", "role": "binder",   "mass_fraction": 0.20},
        ], "rdx_based")
        self._assert_in_bounds(result, "rdx_based")

    def test_rdx_stub_metal_raises_isp(self):
        """Adding Al to an RDX blend increases the stub Isp estimate."""
        base = self._stub([
            {"component": "rdx",  "role": "oxidiser", "mass_fraction": 0.80},
            {"component": "htpb", "role": "binder",   "mass_fraction": 0.20},
        ], "rdx_based", 7.0)
        with_metal = self._stub([
            {"component": "rdx",  "role": "oxidiser", "mass_fraction": 0.70},
            {"component": "htpb", "role": "binder",   "mass_fraction": 0.15},
            {"component": "al",   "role": "fuel",     "mass_fraction": 0.15},
        ], "rdx_based", 7.0)
        self.assertGreater(with_metal["Isp_s"], base["Isp_s"])
        self.assertGreater(with_metal["T_flame_K"], base["T_flame_K"])

    def test_rdx_stub_density_is_plausible(self):
        """RDX/HTPB stub density lies between HTPB (0.93) and RDX (1.82) g/cm³."""
        result = self._stub([
            {"component": "rdx",  "role": "oxidiser", "mass_fraction": 0.80},
            {"component": "htpb", "role": "binder",   "mass_fraction": 0.20},
        ], "rdx_based", 7.0)
        self.assertGreater(result["density_g_cm3"], 0.92)
        self.assertLess(   result["density_g_cm3"], 1.90)

    # ------------------------------------------------------------------
    # HMX-based
    # ------------------------------------------------------------------

    def test_hmx_stub_returns_stub_heuristic_provenance(self):
        """HMX/HTPB blend falls back to stub when CEA is absent."""
        result = self._no_cea_result([
            {"component": "hmx",  "role": "oxidiser", "mass_fraction": 0.80},
            {"component": "htpb", "role": "binder",   "mass_fraction": 0.20},
        ], "hmx_based")
        self.assertEqual(result["provenance"], "stub_heuristic")

    def test_hmx_stub_values_within_reference_bounds(self):
        """HMX/HTPB stub values lie within hmx_based reference bounds."""
        result = self._no_cea_result([
            {"component": "hmx",  "role": "oxidiser", "mass_fraction": 0.80},
            {"component": "htpb", "role": "binder",   "mass_fraction": 0.20},
        ], "hmx_based")
        self._assert_in_bounds(result, "hmx_based")

    def test_hmx_stub_isp_exceeds_rdx_stub_isp(self):
        """HMX base Isp should be higher than equivalent RDX formulation."""
        rdx = self._stub([
            {"component": "rdx",  "role": "oxidiser", "mass_fraction": 0.80},
            {"component": "htpb", "role": "binder",   "mass_fraction": 0.20},
        ], "rdx_based", 7.0)
        hmx = self._stub([
            {"component": "hmx",  "role": "oxidiser", "mass_fraction": 0.80},
            {"component": "htpb", "role": "binder",   "mass_fraction": 0.20},
        ], "hmx_based", 7.0)
        self.assertGreater(hmx["Isp_s"], rdx["Isp_s"])

    def test_hmx_stub_metal_raises_isp(self):
        """Adding Al to an HMX blend increases the stub Isp estimate."""
        base = self._stub([
            {"component": "hmx",  "role": "oxidiser", "mass_fraction": 0.80},
            {"component": "htpb", "role": "binder",   "mass_fraction": 0.20},
        ], "hmx_based", 7.0)
        with_metal = self._stub([
            {"component": "hmx",  "role": "oxidiser", "mass_fraction": 0.70},
            {"component": "htpb", "role": "binder",   "mass_fraction": 0.15},
            {"component": "al",   "role": "fuel",     "mass_fraction": 0.15},
        ], "hmx_based", 7.0)
        self.assertGreater(with_metal["Isp_s"], base["Isp_s"])

    # ------------------------------------------------------------------
    # ADN-based
    # ------------------------------------------------------------------

    def test_adn_stub_returns_stub_heuristic_provenance(self):
        """ADN/HTPB blend falls back to stub when CEA is absent."""
        result = self._no_cea_result([
            {"component": "adn",  "role": "oxidiser", "mass_fraction": 0.65},
            {"component": "htpb", "role": "binder",   "mass_fraction": 0.20},
            {"component": "al",   "role": "fuel",     "mass_fraction": 0.15},
        ], "adn_based")
        self.assertEqual(result["provenance"], "stub_heuristic")

    def test_adn_stub_values_within_reference_bounds(self):
        """ADN/HTPB/Al stub values lie within adn_based reference bounds."""
        result = self._no_cea_result([
            {"component": "adn",  "role": "oxidiser", "mass_fraction": 0.65},
            {"component": "htpb", "role": "binder",   "mass_fraction": 0.20},
            {"component": "al",   "role": "fuel",     "mass_fraction": 0.15},
        ], "adn_based")
        self._assert_in_bounds(result, "adn_based")

    def test_adn_stub_metal_raises_isp(self):
        """Adding Al to an ADN blend increases the stub Isp estimate."""
        base = self._stub([
            {"component": "adn",  "role": "oxidiser", "mass_fraction": 0.80},
            {"component": "htpb", "role": "binder",   "mass_fraction": 0.20},
        ], "adn_based", 7.0)
        with_metal = self._stub([
            {"component": "adn",  "role": "oxidiser", "mass_fraction": 0.65},
            {"component": "htpb", "role": "binder",   "mass_fraction": 0.20},
            {"component": "al",   "role": "fuel",     "mass_fraction": 0.15},
        ], "adn_based", 7.0)
        self.assertGreater(with_metal["Isp_s"], base["Isp_s"])

    def test_adn_stub_t_flame_lower_than_hmx(self):
        """ADN flame temperature should be lower than HMX (halogen-free, lower energy)."""
        adn = self._stub([
            {"component": "adn",  "role": "oxidiser", "mass_fraction": 0.80},
            {"component": "htpb", "role": "binder",   "mass_fraction": 0.20},
        ], "adn_based", 7.0)
        hmx = self._stub([
            {"component": "hmx",  "role": "oxidiser", "mass_fraction": 0.80},
            {"component": "htpb", "role": "binder",   "mass_fraction": 0.20},
        ], "hmx_based", 7.0)
        self.assertLess(adn["T_flame_K"], hmx["T_flame_K"])

    # ------------------------------------------------------------------
    # CL-20-based (class added task-112, stub branch added task-114)
    # ------------------------------------------------------------------

    def test_cl20_stub_returns_stub_heuristic_provenance(self):
        """CL-20/GAP blend falls back to stub when CEA is absent."""
        result = self._no_cea_result([
            {"component": "cl-20", "role": "oxidiser", "mass_fraction": 0.80},
            {"component": "gap",   "role": "binder",   "mass_fraction": 0.20},
        ], "cl20_based")
        self.assertEqual(result["provenance"], "stub_heuristic")

    def test_cl20_stub_values_within_reference_bounds(self):
        """CL-20/GAP stub values lie within cl20_based reference bounds."""
        result = self._no_cea_result([
            {"component": "cl-20", "role": "oxidiser", "mass_fraction": 0.80},
            {"component": "gap",   "role": "binder",   "mass_fraction": 0.20},
        ], "cl20_based")
        self._assert_in_bounds(result, "cl20_based")

    def test_cl20_stub_isp_exceeds_hmx_stub_isp(self):
        """CL-20 base Isp should exceed equivalent HMX formulation (higher energy density)."""
        hmx = self._stub([
            {"component": "hmx",  "role": "oxidiser", "mass_fraction": 0.80},
            {"component": "htpb", "role": "binder",   "mass_fraction": 0.20},
        ], "hmx_based", 7.0)
        cl20 = self._stub([
            {"component": "cl-20", "role": "oxidiser", "mass_fraction": 0.80},
            {"component": "gap",   "role": "binder",   "mass_fraction": 0.20},
        ], "cl20_based", 7.0)
        self.assertGreater(cl20["Isp_s"], hmx["Isp_s"])

    # ------------------------------------------------------------------
    # TAGN-based (class added task-112, stub branch added task-114)
    # ------------------------------------------------------------------

    def test_tagn_stub_returns_stub_heuristic_provenance(self):
        """TAGN/HTPB blend falls back to stub when CEA is absent."""
        result = self._no_cea_result([
            {"component": "tagn", "role": "oxidiser", "mass_fraction": 0.80},
            {"component": "htpb", "role": "binder",   "mass_fraction": 0.20},
        ], "tagn_based")
        self.assertEqual(result["provenance"], "stub_heuristic")

    def test_tagn_stub_values_within_reference_bounds(self):
        """TAGN/HTPB stub values lie within tagn_based reference bounds."""
        result = self._no_cea_result([
            {"component": "tagn", "role": "oxidiser", "mass_fraction": 0.80},
            {"component": "htpb", "role": "binder",   "mass_fraction": 0.20},
        ], "tagn_based")
        self._assert_in_bounds(result, "tagn_based")

    def test_tagn_stub_isp_lower_than_adn(self):
        """TAGN Isp should be lower than ADN (lower oxygen balance)."""
        adn  = self._stub([
            {"component": "adn",  "role": "oxidiser", "mass_fraction": 0.80},
            {"component": "htpb", "role": "binder",   "mass_fraction": 0.20},
        ], "adn_based", 7.0)
        tagn = self._stub([
            {"component": "tagn", "role": "oxidiser", "mass_fraction": 0.80},
            {"component": "htpb", "role": "binder",   "mass_fraction": 0.20},
        ], "tagn_based", 7.0)
        self.assertLess(tagn["Isp_s"], adn["Isp_s"])

    # ------------------------------------------------------------------
    # Cross-class monotonicity invariants
    # ------------------------------------------------------------------

    def test_energy_ranking_isp_cl20_gt_hmx_gt_rdx_gt_adn_gt_tagn(self):
        """
        Known Isp energy ranking (no metal, baseline binder only):
        CL-20 > HMX > RDX ≈ ADN > TAGN
        """
        make = lambda comp, cls: self._stub(
            [{"component": comp, "role": "oxidiser", "mass_fraction": 0.80},
             {"component": "htpb", "role": "binder", "mass_fraction": 0.20}],
            cls, 7.0
        )["Isp_s"]
        isp_cl20 = make("cl-20", "cl20_based")
        isp_hmx  = make("hmx",   "hmx_based")
        isp_rdx  = make("rdx",   "rdx_based")
        isp_adn  = make("adn",   "adn_based")
        isp_tagn = make("tagn",  "tagn_based")
        self.assertGreater(isp_cl20, isp_hmx,  "CL-20 must beat HMX")
        self.assertGreater(isp_hmx,  isp_rdx,  "HMX must beat RDX")
        self.assertGreater(isp_rdx,  isp_tagn, "RDX must beat TAGN")
        self.assertGreater(isp_adn,  isp_tagn, "ADN must beat TAGN")

    def test_stub_always_returns_required_keys(self):
        """Every branch must return all five required output keys."""
        cases = [
            ([{"component": "rdx",   "role": "oxidiser", "mass_fraction": 0.80},
              {"component": "htpb",  "role": "binder",   "mass_fraction": 0.20}], "rdx_based"),
            ([{"component": "hmx",   "role": "oxidiser", "mass_fraction": 0.80},
              {"component": "htpb",  "role": "binder",   "mass_fraction": 0.20}], "hmx_based"),
            ([{"component": "adn",   "role": "oxidiser", "mass_fraction": 0.80},
              {"component": "htpb",  "role": "binder",   "mass_fraction": 0.20}], "adn_based"),
            ([{"component": "cl-20", "role": "oxidiser", "mass_fraction": 0.80},
              {"component": "gap",   "role": "binder",   "mass_fraction": 0.20}], "cl20_based"),
            ([{"component": "tagn",  "role": "oxidiser", "mass_fraction": 0.80},
              {"component": "htpb",  "role": "binder",   "mass_fraction": 0.20}], "tagn_based"),
        ]
        required_keys = {"Isp_s", "c_star_m_s", "T_flame_K", "density_g_cm3", "provenance"}
        for components, cls in cases:
            with self.subTest(cls=cls):
                result = self._stub(components, cls, 7.0)
                self.assertTrue(required_keys.issubset(result.keys()),
                                f"{cls}: missing keys — got {set(result.keys())}")

    def test_rdx_class_not_silently_routed_to_composite(self):
        """
        Before task-114 RDX blends fell through to the composite branch,
        giving Isp ~255 s (AP/HTPB range).  Now they must be in rdx_based range.
        """
        result = self._stub([
            {"component": "rdx",  "role": "oxidiser", "mass_fraction": 0.80},
            {"component": "htpb", "role": "binder",   "mass_fraction": 0.20},
        ], "rdx_based", 7.0)
        # Composite branch caps at ~270 s; rdx_based starts at 265 s
        # and produces different c_star/T_flame — the distinguishing assert is T
        self.assertGreater(result["T_flame_K"], 3000.0,
                           "RDX T_flame must be >>3000 K; composite branch gives ~2800 K")

    # ------------------------------------------------------------------
    # Double-base regression (nc_only, ng_rich, mid-ng, cap behaviour)
    # ------------------------------------------------------------------

    def test_double_base_nc_only_isp_in_bounds(self):
        """Pure NC (ng_frac=0) gives base Isp 215 s — within double_base [200,265]."""
        result = self._stub([
            {"component": "nc", "role": "binder", "mass_fraction": 1.0},
        ], "double_base", 7.0)
        lo, hi = self._bounds["double_base"]["Isp_s"]
        self.assertGreaterEqual(result["Isp_s"], lo)
        self.assertLessEqual(   result["Isp_s"], hi)

    def test_double_base_ng_rich_isp_higher_than_nc_only(self):
        """NG-rich formulation gives higher Isp than NC-only (monotonicity)."""
        nc_only = self._stub([
            {"component": "nc", "role": "binder", "mass_fraction": 1.0},
        ], "double_base", 7.0)
        ng_rich = self._stub([
            {"component": "nc",           "role": "binder",      "mass_fraction": 0.50},
            {"component": "nitroglycerin","role": "plasticizer",  "mass_fraction": 0.50},
        ], "double_base", 7.0)
        self.assertGreater(ng_rich["Isp_s"], nc_only["Isp_s"])

    def test_double_base_cstar_responsive_at_high_ng_fraction(self):
        """c_star must still vary between nc_only and ng_rich (no early saturation)."""
        nc_only = self._stub([
            {"component": "nc", "role": "binder", "mass_fraction": 1.0},
        ], "double_base", 7.0)
        ng_rich = self._stub([
            {"component": "nc",           "role": "binder",     "mass_fraction": 0.50},
            {"component": "nitroglycerin","role": "plasticizer", "mass_fraction": 0.50},
        ], "double_base", 7.0)
        self.assertGreater(ng_rich["c_star_m_s"], nc_only["c_star_m_s"],
                           "c_star must increase with NG fraction; formula should not saturate early")

    def test_double_base_cstar_within_reference_bounds(self):
        """c_star for mid-NG formulation lies within double_base c_star bounds."""
        result = self._stub([
            {"component": "nc",           "role": "binder",     "mass_fraction": 0.70},
            {"component": "nitroglycerin","role": "plasticizer", "mass_fraction": 0.30},
        ], "double_base", 7.0)
        lo, hi = self._bounds["double_base"]["c_star_m_s"]
        self.assertGreaterEqual(result["c_star_m_s"], lo,
                                f"double_base c* too low: {result['c_star_m_s']}")
        self.assertLessEqual(   result["c_star_m_s"], hi,
                                f"double_base c* too high: {result['c_star_m_s']}")

    def test_double_base_isp_cap_respected(self):
        """Even with ng_frac = 1.0 the Isp cap of 255 s is not exceeded."""
        result = self._stub([
            {"component": "nitroglycerin", "role": "plasticizer", "mass_fraction": 1.0},
        ], "double_base", 7.0)
        self.assertLessEqual(result["Isp_s"], 255.0)

    def test_double_base_t_flame_cap_respected(self):
        """Even with ng_frac = 1.0 the T_flame cap of 2700 K is not exceeded."""
        result = self._stub([
            {"component": "nitroglycerin", "role": "plasticizer", "mass_fraction": 1.0},
        ], "double_base", 7.0)
        self.assertLessEqual(result["T_flame_K"], 2700.0)


class TestNitramineFillerFractionAwareValidation(unittest.TestCase):
    """
    _validate_cea_outputs() must not produce spurious warnings for
    legitimately fuel-rich RDX/HMX formulations.

    Background: the _REFERENCE_BOUNDS["rdx_based"]["T_flame_K"] = (3100, 3500) K
    window was calibrated for near-pure-filler (≥95% RDX) compositions.
    RDX/HTPB at 80/20 produces T_flame = 1751 K from CEA — correct physics —
    but the old fixed-lower-bound check flagged this as out of range.

    The fix scales the lower bounds with (filler_frac)^2.9 (calibrated from
    CEA: 90%→2404 K, 80%→1751 K) while keeping upper bounds fixed.
    """

    def _validate(self, comps, cls, result):
        from app.services.thermochem import _validate_cea_outputs
        return _validate_cea_outputs(result, comps, cls)

    def _comps(self, *rows):
        return [{"component": name, "role": role, "mass_fraction": frac}
                for name, role, frac in rows]

    # ── Core false-positive cases (should produce NO warnings) ────────────

    def test_rdx_80_20_no_spurious_warning(self):
        """RDX/HTPB 80/20 at T=1751 K must not be flagged — correct CEA result."""
        comps = self._comps(
            ("RDX", "oxidiser", 0.80),
            ("HTPB", "binder", 0.20),
        )
        result = {"Isp_s": 200.0, "c_star_m_s": 1350.0, "T_flame_K": 1751.0}
        out = self._validate(comps, "rdx_based", result)
        self.assertNotIn(
            "validation_warnings", out,
            "RDX 80/20 at T=1751 K is physically correct and must not produce warnings",
        )

    def test_rdx_90_10_no_spurious_warning(self):
        """RDX/HTPB 90/10 at T=2404 K must not be flagged."""
        comps = self._comps(
            ("RDX", "oxidiser", 0.90),
            ("HTPB", "binder", 0.10),
        )
        result = {"Isp_s": 240.0, "c_star_m_s": 1510.0, "T_flame_K": 2404.0}
        out = self._validate(comps, "rdx_based", result)
        self.assertNotIn(
            "validation_warnings", out,
            "RDX 90/10 at T=2404 K is physically correct and must not produce warnings",
        )

    def test_hmx_80_20_no_spurious_warning(self):
        """HMX/HTPB 80/20 at a comparably fuel-rich temperature must not warn."""
        comps = self._comps(
            ("HMX", "oxidiser", 0.80),
            ("HTPB", "binder", 0.20),
        )
        # HMX pure ≈ 3279 K; at 80/20 HTPB (OB ~-140%) the drop is similar to RDX
        result = {"Isp_s": 200.0, "c_star_m_s": 1370.0, "T_flame_K": 1750.0}
        out = self._validate(comps, "hmx_based", result)
        self.assertNotIn(
            "validation_warnings", out,
            "HMX 80/20 at T≈1750 K is physically correct and must not produce warnings",
        )

    # ── Genuine errors at high filler fraction must still warn ────────────

    def test_rdx_95_genuinely_wrong_t_still_warns(self):
        """A clearly erroneous T=1000 K at 95% RDX should still trigger a warning."""
        comps = self._comps(
            ("RDX", "oxidiser", 0.95),
            ("HTPB", "binder", 0.05),
        )
        result = {"Isp_s": 180.0, "c_star_m_s": 1200.0, "T_flame_K": 1000.0}
        out = self._validate(comps, "rdx_based", result)
        self.assertIn(
            "validation_warnings", out,
            "T=1000 K at 95% RDX is a genuine calculation error and must produce a warning",
        )

    def test_hmx_95_genuinely_wrong_t_still_warns(self):
        """T=900 K at 95% HMX loading is clearly wrong and must produce a warning."""
        comps = self._comps(
            ("HMX", "oxidiser", 0.95),
            ("HTPB", "binder", 0.05),
        )
        result = {"Isp_s": 150.0, "c_star_m_s": 1100.0, "T_flame_K": 900.0}
        out = self._validate(comps, "hmx_based", result)
        self.assertIn(
            "validation_warnings", out,
            "T=900 K at 95% HMX is a genuine calculation error and must produce a warning",
        )

    def test_rdx_80_implausibly_high_t_warns(self):
        """T=5000 K at 80% RDX is physically impossible and must still warn."""
        comps = self._comps(
            ("RDX", "oxidiser", 0.80),
            ("HTPB", "binder", 0.20),
        )
        result = {"Isp_s": 400.0, "c_star_m_s": 2500.0, "T_flame_K": 5000.0}
        out = self._validate(comps, "rdx_based", result)
        self.assertIn(
            "validation_warnings", out,
            "T=5000 K is impossible for any RDX formulation and must produce a warning",
        )

    # ── Correct high-filler-fraction values must be accepted ─────────────

    def test_rdx_95_correct_t_no_warning(self):
        """Correct T≈3100 K at 95% RDX must be accepted."""
        comps = self._comps(
            ("RDX", "oxidiser", 0.95),
            ("HTPB", "binder", 0.05),
        )
        result = {"Isp_s": 270.0, "c_star_m_s": 1680.0, "T_flame_K": 3100.0}
        out = self._validate(comps, "rdx_based", result)
        self.assertNotIn("validation_warnings", out)

    # ── Helper functions ──────────────────────────────────────────────────

    def test_filler_fraction_computed_correctly(self):
        from app.services.thermochem import _nitramine_filler_fraction
        comps = self._comps(
            ("RDX", "oxidiser", 0.80),
            ("HTPB", "binder", 0.20),
        )
        ff = _nitramine_filler_fraction(comps, "rdx_based")
        self.assertAlmostEqual(ff, 0.80, places=3)

    def test_filler_fraction_hmx(self):
        from app.services.thermochem import _nitramine_filler_fraction
        comps = self._comps(
            ("HMX", "oxidiser", 0.85),
            ("HTPB", "binder", 0.15),
        )
        ff = _nitramine_filler_fraction(comps, "hmx_based")
        self.assertAlmostEqual(ff, 0.85, places=3)

    def test_adjusted_lower_bound_decreases_with_filler_fraction(self):
        """Lower T bound must be smaller at 70% filler than at 90% filler."""
        from app.services.thermochem import _nitramine_adjusted_bounds, _REFERENCE_BOUNDS
        comps_70 = self._comps(("RDX", "oxidiser", 0.70), ("HTPB", "binder", 0.30))
        comps_90 = self._comps(("RDX", "oxidiser", 0.90), ("HTPB", "binder", 0.10))
        bounds_70 = _nitramine_adjusted_bounds(_REFERENCE_BOUNDS["rdx_based"], "rdx_based", comps_70)
        bounds_90 = _nitramine_adjusted_bounds(_REFERENCE_BOUNDS["rdx_based"], "rdx_based", comps_90)
        self.assertLess(
            bounds_70["T_flame_K"][0],
            bounds_90["T_flame_K"][0],
            "Lower T bound should be smaller for lower filler fraction",
        )

    def test_upper_bound_unchanged_by_filler_fraction(self):
        """Upper T bound must be identical regardless of filler fraction."""
        from app.services.thermochem import _nitramine_adjusted_bounds, _REFERENCE_BOUNDS
        comps_low  = self._comps(("RDX", "oxidiser", 0.60), ("HTPB", "binder", 0.40))
        comps_high = self._comps(("RDX", "oxidiser", 0.95), ("HTPB", "binder", 0.05))
        b_lo = _nitramine_adjusted_bounds(_REFERENCE_BOUNDS["rdx_based"], "rdx_based", comps_low)
        b_hi = _nitramine_adjusted_bounds(_REFERENCE_BOUNDS["rdx_based"], "rdx_based", comps_high)
        self.assertEqual(
            b_lo["T_flame_K"][1], b_hi["T_flame_K"][1],
            "Upper T bound must be identical at all filler fractions",
        )
        self.assertEqual(_REFERENCE_BOUNDS["rdx_based"]["T_flame_K"][1], b_lo["T_flame_K"][1])

    def test_non_nitramine_class_bounds_unchanged(self):
        """_nitramine_adjusted_bounds must be a no-op for composite/double-base classes."""
        from app.services.thermochem import _nitramine_adjusted_bounds, _REFERENCE_BOUNDS
        comps = self._comps(
            ("Ammonium perchlorate", "oxidiser", 0.70),
            ("HTPB", "binder", 0.30),
        )
        ref = _REFERENCE_BOUNDS["composite"]
        adj = _nitramine_adjusted_bounds(ref, "composite", comps)
        self.assertEqual(ref, adj, "_nitramine_adjusted_bounds must return unchanged bounds for non-nitramine classes")

    def test_no_filler_match_returns_conservative_frac(self):
        """_nitramine_filler_fraction must return 1.0 (tight bounds) when no filler name matches."""
        from app.services.thermochem import _nitramine_filler_fraction
        # Component names that don't match any nitramine substring
        comps = self._comps(
            ("HTPB", "binder", 0.20),
            ("Al", "fuel", 0.15),
            ("AP", "oxidiser", 0.65),
        )
        ff = _nitramine_filler_fraction(comps, "rdx_based")
        self.assertEqual(ff, 1.0, "No matching filler should return 1.0 (conservative)")

    def test_empty_components_returns_conservative_frac(self):
        """_nitramine_filler_fraction must return 1.0 for an empty component list."""
        from app.services.thermochem import _nitramine_filler_fraction
        self.assertEqual(_nitramine_filler_fraction([], "rdx_based"), 1.0)
        self.assertEqual(_nitramine_filler_fraction([], "hmx_based"), 1.0)

    def test_no_match_does_not_suppress_warnings(self):
        """When no filler name matches, tight bounds apply and real errors still warn."""
        # propellant_class="rdx_based" but component list has no recognizable name →
        # conservative frac=1.0 → tight reference bounds → value just outside lo warns.
        comps = self._comps(
            ("high explosive batch #7", "filler", 0.85),
            ("inert binder", "binder", 0.15),
        )
        from app.services.thermochem import _REFERENCE_BOUNDS
        lo, _ = _REFERENCE_BOUNDS["rdx_based"]["Isp_s"]
        tol_lo = lo * (1.0 - 0.15)
        result = {"Isp_s": tol_lo - 1.0}  # just below tolerance floor
        out = self._validate(comps, "rdx_based", result)
        self.assertIn(
            "validation_warnings", out,
            "Unknown-name component should not suppress warnings (conservative fallback)",
        )

    def test_mixed_rdx_hmx_both_counted_in_hmx_class(self):
        """In an RDX+HMX blend classified as hmx_based, both fillers are counted."""
        from app.services.thermochem import _nitramine_filler_fraction
        comps = self._comps(
            ("HMX", "oxidiser", 0.50),
            ("RDX", "oxidiser", 0.25),
            ("HTPB", "binder", 0.25),
        )
        ff = _nitramine_filler_fraction(comps, "hmx_based")
        self.assertAlmostEqual(ff, 0.75, places=3,
            msg="RDX fraction (0.25) must be counted alongside HMX (0.50)")

    def test_mixed_rdx_hmx_blend_no_spurious_warning(self):
        """A mixed 50% HMX + 25% RDX + 25% HTPB blend at the expected T must not warn."""
        comps = self._comps(
            ("HMX",  "oxidiser", 0.50),
            ("RDX",  "oxidiser", 0.25),
            ("HTPB", "binder",   0.25),
        )
        # T_flame for 75% total nitramine / 25% HTPB — lower than pure-nitramine reference
        result = {"Isp_s": 195.0, "c_star_m_s": 1330.0, "T_flame_K": 2000.0}
        out = self._validate(comps, "hmx_based", result)
        self.assertNotIn(
            "validation_warnings", out,
            "Mixed HMX+RDX 75% total filler at T=2000 K is physically plausible",
        )


class TestEstimateDensityQualifiedNames(unittest.TestCase):
    """
    _estimate_density() must resolve grade/form/particle-size qualified
    component names to the correct base-compound density, using the same
    paren-qualifier-fallback pattern as _map_component().

    Before the fix, "Ammonium perchlorate (military grade)" and
    "Aluminium powder" both fell back to the generic 1.5 g/cm³ sentinel
    because the lookup was bare exact-match only.
    """

    from app.services.thermochem import _estimate_density  # pulled in here

    def _density(self, comps: list[tuple[str, float]]) -> float:
        """Convenience wrapper: list of (name, mass_fraction) → estimated density."""
        from app.services.thermochem import _estimate_density
        return _estimate_density(
            [{"component": name, "mass_fraction": frac} for name, frac in comps]
        )

    # ── Parenthetical grade qualifiers ─────────────────────────────────────

    def test_ap_military_grade_resolves_to_ap_density(self):
        """'Ammonium perchlorate (military grade)' must match AP's 1.95 g/cm³."""
        rho = self._density([("Ammonium perchlorate (military grade)", 1.0)])
        self.assertAlmostEqual(rho, 1.95, delta=0.01,
                               msg="AP with grade qualifier should resolve to 1.95 g/cm³")

    def test_nc_nitrogen_content_qualifier_resolves(self):
        """'Nitrocellulose (13.15% N)' is the standard DB propellant NC name."""
        rho = self._density([("Nitrocellulose (13.15% N)", 1.0)])
        self.assertAlmostEqual(rho, 1.67, delta=0.01,
                               msg="NC with %N qualifier should resolve to 1.67 g/cm³")

    def test_htpb_grade_qualifier_resolves(self):
        rho = self._density([("HTPB (R-45M)", 1.0)])
        self.assertAlmostEqual(rho, 0.93, delta=0.01,
                               msg="HTPB with grade qualifier should resolve to 0.93 g/cm³")

    def test_cl20_polymorph_qualifier_resolves(self):
        rho = self._density([("CL-20 (epsilon form)", 1.0)])
        self.assertAlmostEqual(rho, 2.04, delta=0.02)

    # ── Particle-size (_psv) qualifiers ────────────────────────────────────

    def test_ap_d50_qualifier_resolves(self):
        """'Ammonium perchlorate (D50 50.0 μm)' — the _psv() canonical name."""
        rho = self._density([("Ammonium perchlorate (D50 50.0 μm)", 1.0)])
        self.assertAlmostEqual(rho, 1.95, delta=0.01)

    def test_aluminium_d50_qualifier_resolves(self):
        """'Aluminium (D50 0.1 μm)' — nano-Al _psv name."""
        rho = self._density([("Aluminium (D50 0.1 μm)", 1.0)])
        self.assertAlmostEqual(rho, 2.70, delta=0.01)

    def test_ap_shorthand_d50_resolves(self):
        """'AP (D50 90 μm)' — short AP name with size tag."""
        rho = self._density([("AP (D50 90 μm)", 1.0)])
        self.assertAlmostEqual(rho, 1.95, delta=0.01)

    # ── Form-descriptor suffix stripping ───────────────────────────────────

    def test_aluminium_powder_resolves(self):
        rho = self._density([("Aluminium powder", 1.0)])
        self.assertAlmostEqual(rho, 2.70, delta=0.01,
                               msg="'Aluminium powder' should strip 'powder' and match aluminium")

    def test_magnesium_powder_resolves(self):
        rho = self._density([("Magnesium powder", 1.0)])
        self.assertAlmostEqual(rho, 1.738, delta=0.01)

    def test_boron_powder_resolves(self):
        rho = self._density([("Boron powder", 1.0)])
        self.assertAlmostEqual(rho, 2.34, delta=0.02)

    def test_boron_powder_amorphous_resolves_before_qualifier(self):
        """'Boron powder (amorphous)' → strip '(amorphous)' → 'Boron powder'
        → strip 'powder' → 'Boron' → 2.34 g/cm³."""
        rho = self._density([("Boron powder (amorphous)", 1.0)])
        self.assertAlmostEqual(rho, 2.34, delta=0.02)

    # ── Realistic AP/HTPB/Al formulation: full pipeline test ───────────────

    def test_ap_htpb_al_qualified_names_match_bare_names(self):
        """A real formulation with qualified names must give the same density
        as the identical formulation expressed with bare canonical names."""
        bare = [
            ("ammonium perchlorate", 0.68),
            ("htpb", 0.17),
            ("aluminium", 0.15),
        ]
        qualified = [
            ("Ammonium perchlorate (military grade)", 0.68),
            ("HTPB (R-45M)", 0.17),
            ("Aluminium powder (D50 30 μm)", 0.15),
        ]
        rho_bare = self._density(bare)
        rho_qualified = self._density(qualified)
        self.assertAlmostEqual(rho_qualified, rho_bare, delta=0.001,
                               msg="Qualified names must resolve to identical density as bare names")

    # ── No-match → generic fallback (explicit, not wrong) ──────────────────

    def test_unknown_component_uses_generic_fallback(self):
        """A completely unrecognised name falls back to 1.5 g/cm³ (the
        generic propellant ingredient fallback), not zero or crash."""
        rho = self._density([("XYZ ExoticBinder Ultra-3000", 1.0)])
        self.assertAlmostEqual(rho, 1.5, delta=0.001)


if __name__ == "__main__":
    unittest.main()
