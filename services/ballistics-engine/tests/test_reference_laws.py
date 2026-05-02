"""
Unit tests for get_reference_law and REFERENCE_LAWS in
app/services/regression.py.

Coverage:
  - All 6 propellant class keys return the correct entry from REFERENCE_LAWS
  - a/n coefficient values match documented literature values for each entry
  - Routing logic handles hyphens, mixed case, and alternate spellings
  - Unknown / empty / None-like class strings return None
  - REFERENCE_LAWS dict has exactly 6 entries with the required fields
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
    }

    def test_exactly_six_entries(self):
        self.assertEqual(len(REFERENCE_LAWS), 6)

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
