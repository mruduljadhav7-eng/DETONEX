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

    NEW_KEYS = ["GAP", "TMETN", "BTTN", "DINA", "CL20", "TAGN", "B4C", "BN", "PTFE", "VITON"]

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
            "GAP":   (1.20, 1.40),
            "TMETN": (1.40, 1.55),
            "BTTN":  (1.45, 1.60),
            "DINA":  (1.40, 1.60),
            "CL20":  (1.95, 2.10),
            "TAGN":  (1.50, 1.65),
            "B4C":   (2.45, 2.60),
            "BN":    (2.00, 2.30),
            "PTFE":  (2.10, 2.30),
            "VITON": (1.75, 1.90),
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


if __name__ == "__main__":
    unittest.main()
