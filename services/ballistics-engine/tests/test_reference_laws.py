"""
Unit tests for get_reference_law and REFERENCE_LAWS in
app/services/regression.py.

Coverage:
  - All 14 propellant class keys return the correct entry from REFERENCE_LAWS
    (original 6 + 8 added for Composition Optimiser Pro's new propellant
    classes: advanced_energetic, pbx_type, lova, triple_base, black_powder,
    an_based, tatb_based, melt_cast)
  - a/n coefficient values match documented literature values for each entry
  - Routing logic handles hyphens, mixed case, and alternate spellings
  - Unknown / empty / None-like class strings return None
  - REFERENCE_LAWS dict has exactly 14 entries with the required fields
  - New-class routing does not collide with legacy exact keys (e.g. the
    literal string "cl20_gap_pressed" must still resolve to the legacy
    entry, not the new "advanced" GAP/CL-20 entry)
"""

import sys
import os
import unittest

_SERVICE_ROOT = os.path.join(os.path.dirname(__file__), "..")
if _SERVICE_ROOT not in sys.path:
    sys.path.insert(0, _SERVICE_ROOT)

from app.services.regression import (  # noqa: E402
    get_reference_law,
    REFERENCE_LAWS,
)


class TestReferenceLawsDict(unittest.TestCase):
    """Structural checks on the REFERENCE_LAWS constant."""

    REQUIRED_FIELDS = {"a", "n", "label", "pressure_min_mpa", "pressure_max_mpa", "law_form", "reference"}
    EXPECTED_KEYS = {
        "ap_htpb_composite",
        "nc_ng_double_base",
        "cl20_gap_pressed",
        "adn_aqueous_gel",
        "gap_ap_composite",
        "tagn_al_composite",
        # Composition Optimiser Pro: additional propellant/explosive classes
        "gap_cl20_advanced",
        "pbx_rdx_hmx",
        "lova_rdx_gap",
        "triple_base_ncngnq",
        "black_powder_knso3c",
        "an_htpb_composite",
        "tatb_insensitive",
        "melt_cast_compb_octol",
    }

    def test_exactly_fourteen_entries(self):
        self.assertEqual(len(REFERENCE_LAWS), 14)

    def test_expected_keys_present(self):
        self.assertEqual(set(REFERENCE_LAWS.keys()), self.EXPECTED_KEYS)

    def test_all_entries_have_required_fields(self):
        for key, entry in REFERENCE_LAWS.items():
            with self.subTest(key=key):
                for field in self.REQUIRED_FIELDS:
                    self.assertIn(field, entry, f"Missing field '{field}' in {key}")

    def test_law_form_is_vieille(self):
        for key, entry in REFERENCE_LAWS.items():
            with self.subTest(key=key):
                self.assertEqual(entry["law_form"], "r=a*p^n")

    def test_pressure_ranges_are_positive(self):
        for key, entry in REFERENCE_LAWS.items():
            with self.subTest(key=key):
                self.assertGreater(entry["pressure_min_mpa"], 0)
                self.assertGreater(entry["pressure_max_mpa"], entry["pressure_min_mpa"])


class TestReferenceLawCoefficients(unittest.TestCase):
    """Assert a/n values match documented literature values."""

    def _assert_coefficients(self, key: str, expected_a: float, expected_n: float):
        entry = REFERENCE_LAWS[key]
        self.assertAlmostEqual(entry["a"], expected_a, places=6,
                               msg=f"{key}: expected a={expected_a}, got {entry['a']}")
        self.assertAlmostEqual(entry["n"], expected_n, places=6,
                               msg=f"{key}: expected n={expected_n}, got {entry['n']}")

    def test_ap_htpb_composite_coefficients(self):
        # Sutton & Biblarz (2016), Table 12-2
        self._assert_coefficients("ap_htpb_composite", 5.0, 0.35)

    def test_nc_ng_double_base_coefficients(self):
        # Kubota (2015), Chapter 3; Vandenburg & Stephens (1978)
        self._assert_coefficients("nc_ng_double_base", 8.0, 0.28)

    def test_cl20_gap_pressed_coefficients(self):
        # Yan et al. (2012); Qin et al. (2009)
        self._assert_coefficients("cl20_gap_pressed", 11.0, 0.40)

    def test_adn_aqueous_gel_coefficients(self):
        # Anflo & Möllerberg (2009); Larsson & Wingborg (2011)
        self._assert_coefficients("adn_aqueous_gel", 3.8, 0.50)

    def test_gap_ap_composite_coefficients(self):
        # Kim et al. (2003); Kubota (2015), Chapter 4
        self._assert_coefficients("gap_ap_composite", 6.5, 0.36)

    def test_tagn_al_composite_coefficients(self):
        # Ramakrishna et al. (2002); Kubota (2015), Chapter 6
        self._assert_coefficients("tagn_al_composite", 9.5, 0.45)

    # --- Composition Optimiser Pro: additional classes ---

    def test_gap_cl20_advanced_coefficients(self):
        self._assert_coefficients("gap_cl20_advanced", 12.5, 0.42)

    def test_pbx_rdx_hmx_coefficients(self):
        self._assert_coefficients("pbx_rdx_hmx", 7.5, 0.38)

    def test_lova_rdx_gap_coefficients(self):
        self._assert_coefficients("lova_rdx_gap", 6.0, 0.32)

    def test_triple_base_ncngnq_coefficients(self):
        self._assert_coefficients("triple_base_ncngnq", 6.8, 0.25)

    def test_black_powder_knso3c_coefficients(self):
        self._assert_coefficients("black_powder_knso3c", 15.0, 0.55)

    def test_an_htpb_composite_coefficients(self):
        self._assert_coefficients("an_htpb_composite", 2.2, 0.30)

    def test_tatb_insensitive_coefficients(self):
        self._assert_coefficients("tatb_insensitive", 3.0, 0.33)

    def test_melt_cast_compb_octol_coefficients(self):
        self._assert_coefficients("melt_cast_compb_octol", 1.8, 0.28)


class TestGetReferenceLawExactKeys(unittest.TestCase):
    """get_reference_law routes exact canonical key strings correctly."""

    def test_ap_htpb_composite_key(self):
        result = get_reference_law("ap_htpb_composite")
        self.assertIsNotNone(result)
        self.assertIs(result, REFERENCE_LAWS["ap_htpb_composite"])

    def test_nc_ng_double_base_key(self):
        result = get_reference_law("nc_ng_double_base")
        self.assertIsNotNone(result)
        self.assertIs(result, REFERENCE_LAWS["nc_ng_double_base"])

    def test_cl20_gap_pressed_key(self):
        result = get_reference_law("cl20_gap_pressed")
        self.assertIsNotNone(result)
        self.assertIs(result, REFERENCE_LAWS["cl20_gap_pressed"])

    def test_adn_aqueous_gel_key(self):
        result = get_reference_law("adn_aqueous_gel")
        self.assertIsNotNone(result)
        self.assertIs(result, REFERENCE_LAWS["adn_aqueous_gel"])

    def test_gap_ap_composite_key(self):
        result = get_reference_law("gap_ap_composite")
        self.assertIsNotNone(result)
        self.assertIs(result, REFERENCE_LAWS["gap_ap_composite"])

    def test_tagn_al_composite_key(self):
        result = get_reference_law("tagn_al_composite")
        self.assertIsNotNone(result)
        self.assertIs(result, REFERENCE_LAWS["tagn_al_composite"])

    # --- Composition Optimiser Pro: additional classes ---

    def test_gap_cl20_advanced_key(self):
        result = get_reference_law("advanced_energetic")
        self.assertIsNotNone(result)
        self.assertIs(result, REFERENCE_LAWS["gap_cl20_advanced"])

    def test_pbx_rdx_hmx_key(self):
        result = get_reference_law("pbx_type")
        self.assertIsNotNone(result)
        self.assertIs(result, REFERENCE_LAWS["pbx_rdx_hmx"])

    def test_lova_rdx_gap_key(self):
        result = get_reference_law("lova")
        self.assertIsNotNone(result)
        self.assertIs(result, REFERENCE_LAWS["lova_rdx_gap"])

    def test_triple_base_ncngnq_key(self):
        result = get_reference_law("triple_base")
        self.assertIsNotNone(result)
        self.assertIs(result, REFERENCE_LAWS["triple_base_ncngnq"])

    def test_black_powder_knso3c_key(self):
        result = get_reference_law("black_powder")
        self.assertIsNotNone(result)
        self.assertIs(result, REFERENCE_LAWS["black_powder_knso3c"])

    def test_an_htpb_composite_key(self):
        result = get_reference_law("an_based")
        self.assertIsNotNone(result)
        self.assertIs(result, REFERENCE_LAWS["an_htpb_composite"])

    def test_tatb_insensitive_key(self):
        result = get_reference_law("tatb_based")
        self.assertIsNotNone(result)
        self.assertIs(result, REFERENCE_LAWS["tatb_insensitive"])

    def test_melt_cast_compb_octol_key(self):
        result = get_reference_law("melt_cast")
        self.assertIsNotNone(result)
        self.assertIs(result, REFERENCE_LAWS["melt_cast_compb_octol"])

    # --- Regression guard: new-class keyword routing must not shadow the
    #     legacy exact keys it is checked ahead of. ---

    def test_new_class_routing_does_not_shadow_legacy_cl20_gap_pressed(self):
        result = get_reference_law("cl20_gap_pressed")
        self.assertIs(result, REFERENCE_LAWS["cl20_gap_pressed"])
        self.assertIsNot(result, REFERENCE_LAWS["gap_cl20_advanced"])


class TestGetReferenceLawInputVariations(unittest.TestCase):
    """get_reference_law handles hyphens, mixed case, and alternate spellings."""

    # --- AP/HTPB composite ---

    def test_ap_htpb_mixed_case(self):
        self.assertIs(get_reference_law("AP_HTPB_Composite"), REFERENCE_LAWS["ap_htpb_composite"])

    def test_composite_keyword(self):
        self.assertIs(get_reference_law("composite"), REFERENCE_LAWS["ap_htpb_composite"])

    def test_htpb_keyword(self):
        self.assertIs(get_reference_law("htpb"), REFERENCE_LAWS["ap_htpb_composite"])

    def test_ap_keyword(self):
        self.assertIs(get_reference_law("ap"), REFERENCE_LAWS["ap_htpb_composite"])

    def test_ap_htpb_hyphenated(self):
        self.assertIs(get_reference_law("AP-HTPB-composite"), REFERENCE_LAWS["ap_htpb_composite"])

    # --- NC/NG double-base ---

    def test_double_base_spaced(self):
        self.assertIs(get_reference_law("double base"), REFERENCE_LAWS["nc_ng_double_base"])

    def test_double_base_hyphenated(self):
        self.assertIs(get_reference_law("double-base"), REFERENCE_LAWS["nc_ng_double_base"])

    def test_nc_mixed_case(self):
        self.assertIs(get_reference_law("NC_NG"), REFERENCE_LAWS["nc_ng_double_base"])

    def test_nitrocellulose_spelling(self):
        self.assertIs(get_reference_law("nitrocellulose"), REFERENCE_LAWS["nc_ng_double_base"])

    def test_double_base_mixed_case(self):
        self.assertIs(get_reference_law("Double-Base"), REFERENCE_LAWS["nc_ng_double_base"])

    # --- CL-20/GAP pressed ---

    def test_cl20_hyphenated(self):
        self.assertIs(get_reference_law("CL-20"), REFERENCE_LAWS["cl20_gap_pressed"])

    def test_cl20_no_hyphen(self):
        self.assertIs(get_reference_law("cl20"), REFERENCE_LAWS["cl20_gap_pressed"])

    def test_cl20_mixed_case_gap(self):
        self.assertIs(get_reference_law("CL-20/GAP pressed"), REFERENCE_LAWS["cl20_gap_pressed"])

    def test_hexanitrohexaaza_spelling(self):
        self.assertIs(get_reference_law("hexanitrohexaaza"), REFERENCE_LAWS["cl20_gap_pressed"])

    def test_cl_20_underscore(self):
        self.assertIs(get_reference_law("cl_20_gap"), REFERENCE_LAWS["cl20_gap_pressed"])

    # --- ADN aqueous gel ---

    def test_adn_gel(self):
        self.assertIs(get_reference_law("adn gel"), REFERENCE_LAWS["adn_aqueous_gel"])

    def test_adn_aqueous(self):
        self.assertIs(get_reference_law("adn aqueous"), REFERENCE_LAWS["adn_aqueous_gel"])

    def test_adn_mixed_case_gel(self):
        self.assertIs(get_reference_law("ADN-aqueous-gel"), REFERENCE_LAWS["adn_aqueous_gel"])

    def test_adn_lmp103s_analogue(self):
        self.assertIs(get_reference_law("adn aqueous gel lmp103s"), REFERENCE_LAWS["adn_aqueous_gel"])

    # --- GAP/AP composite ---

    def test_gap_ap_keywords(self):
        self.assertIs(get_reference_law("gap ap"), REFERENCE_LAWS["gap_ap_composite"])

    def test_gap_ap_hyphenated(self):
        self.assertIs(get_reference_law("GAP-AP"), REFERENCE_LAWS["gap_ap_composite"])

    def test_gap_ap_slash(self):
        self.assertIs(get_reference_law("GAP/AP composite"), REFERENCE_LAWS["gap_ap_composite"])

    # --- TAGN/Al composite ---

    def test_tagn_keyword(self):
        self.assertIs(get_reference_law("tagn"), REFERENCE_LAWS["tagn_al_composite"])

    def test_tagn_mixed_case(self):
        self.assertIs(get_reference_law("TAGN"), REFERENCE_LAWS["tagn_al_composite"])

    def test_tagn_al_hyphenated(self):
        self.assertIs(get_reference_law("TAGN-Al"), REFERENCE_LAWS["tagn_al_composite"])

    def test_tagn_al_composite_full(self):
        self.assertIs(get_reference_law("TAGN/Al composite 80/20"), REFERENCE_LAWS["tagn_al_composite"])

    # --- Fallback: ADN alone (no gel/aqueous qualifier) routes to adn_aqueous_gel ---

    def test_adn_alone_fallback(self):
        self.assertIs(get_reference_law("adn"), REFERENCE_LAWS["adn_aqueous_gel"])

    # --- Fallback: GAP alone (no AP qualifier) routes to gap_ap_composite ---

    def test_gap_alone_fallback(self):
        self.assertIs(get_reference_law("gap"), REFERENCE_LAWS["gap_ap_composite"])

    # --- Composition Optimiser Pro: additional classes, alternate spellings ---

    def test_advanced_energetic_hyphenated(self):
        self.assertIs(get_reference_law("Advanced-Energetic"), REFERENCE_LAWS["gap_cl20_advanced"])

    def test_pbx_type_mixed_case(self):
        self.assertIs(get_reference_law("PBX-type"), REFERENCE_LAWS["pbx_rdx_hmx"])

    def test_lova_mixed_case(self):
        self.assertIs(get_reference_law("LOVA"), REFERENCE_LAWS["lova_rdx_gap"])

    def test_triple_base_hyphenated(self):
        self.assertIs(get_reference_law("Triple-Base"), REFERENCE_LAWS["triple_base_ncngnq"])

    def test_black_powder_spaced(self):
        self.assertIs(get_reference_law("Black Powder"), REFERENCE_LAWS["black_powder_knso3c"])

    def test_an_based_hyphenated(self):
        self.assertIs(get_reference_law("AN-based"), REFERENCE_LAWS["an_htpb_composite"])

    def test_tatb_based_hyphenated(self):
        self.assertIs(get_reference_law("TATB-based"), REFERENCE_LAWS["tatb_insensitive"])

    def test_melt_cast_hyphenated(self):
        self.assertIs(get_reference_law("Melt-Cast"), REFERENCE_LAWS["melt_cast_compb_octol"])


class TestGetReferenceLawUnknownInputs(unittest.TestCase):
    """get_reference_law returns None for unrecognised class strings."""

    def test_empty_string(self):
        self.assertIsNone(get_reference_law(""))

    def test_whitespace_only(self):
        self.assertIsNone(get_reference_law("   "))

    def test_completely_unknown_class(self):
        self.assertIsNone(get_reference_law("unknown_propellant"))

    def test_random_noise_string(self):
        self.assertIsNone(get_reference_law("xyzzy_foobar_123"))

    def test_number_only_string(self):
        self.assertIsNone(get_reference_law("12345"))

    def test_single_letter(self):
        self.assertIsNone(get_reference_law("z"))


if __name__ == "__main__":
    unittest.main()
