"""
Regression test suite for _validate_cea_outputs and _detect_propellant_class
in app/services/thermochem.py.

Coverage:
  - Class detection via explicit propellant_class string (composite, double_base,
    rdx_based, hmx_based, adn_based) using whole-token matching, mixed-case,
    hyphenated tokens
  - Class detection via component sniffing when propellant_class string gives no match
  - In-range values: no warnings, result dict unchanged
  - Out-of-range warnings for every metric (Isp_s, c_star_m_s, T_flame_K) in
    every recognised class (composite, double_base, rdx_based, hmx_based, adn_based)
  - Note concatenation: existing "note" is preserved and warning text is appended
  - Original dict immutability: caller's dict is never mutated when warnings fire
  - Unknown-class bypass: returns the dict untouched when class cannot be determined
    or is not in _REFERENCE_BOUNDS
"""

import sys
import os
import copy
import unittest

_SERVICE_ROOT = os.path.join(os.path.dirname(__file__), "..")
if _SERVICE_ROOT not in sys.path:
    sys.path.insert(0, _SERVICE_ROOT)

from app.services.thermochem import (  # noqa: E402
    _detect_propellant_class,
    _validate_cea_outputs,
    _REFERENCE_BOUNDS,
    _TOLERANCE,
)


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _comp(name: str) -> dict:
    return {"component": name, "mass_fraction": 0.5}


def _nominal_result(cls: str) -> dict:
    """Return a result dict with every bounded metric sitting in the
    dead-centre of the reference range for *cls*."""
    bounds = _REFERENCE_BOUNDS[cls]
    return {field: (lo + hi) / 2.0 for field, (lo, hi) in bounds.items()}


def _value_just_outside_lo(lo: float) -> float:
    """Return a value that sits just beyond the lower tolerance limit."""
    tol_lo = lo * (1.0 - _TOLERANCE)
    return tol_lo - 1.0  # one unit below the tolerance floor


def _value_just_outside_hi(hi: float) -> float:
    """Return a value that sits just beyond the upper tolerance limit."""
    tol_hi = hi * (1.0 + _TOLERANCE)
    return tol_hi + 1.0  # one unit above the tolerance ceiling


def _value_just_inside_lo(lo: float) -> float:
    """Return a value that is still within tolerance from below."""
    tol_lo = lo * (1.0 - _TOLERANCE)
    return tol_lo + 0.5


def _value_just_inside_hi(hi: float) -> float:
    """Return a value that is still within tolerance from above."""
    tol_hi = hi * (1.0 + _TOLERANCE)
    return tol_hi - 0.5


# ---------------------------------------------------------------------------
# 1. Class-detection tests
# ---------------------------------------------------------------------------

class TestDetectPropellantClassStringPath(unittest.TestCase):
    """_detect_propellant_class() returns the correct key from the
    explicit propellant_class string argument."""

    # --- composite ---
    def test_composite_exact(self):
        self.assertEqual(_detect_propellant_class([], "composite"), "composite")

    def test_composite_ap_token(self):
        self.assertEqual(_detect_propellant_class([], "AP"), "composite")

    def test_composite_htpb_token(self):
        self.assertEqual(_detect_propellant_class([], "HTPB"), "composite")

    def test_composite_ap_htpb_hyphenated(self):
        self.assertEqual(_detect_propellant_class([], "AP-HTPB"), "composite")

    def test_composite_mixed_case(self):
        self.assertEqual(_detect_propellant_class([], "Composite"), "composite")

    # --- double_base ---
    def test_double_base_exact(self):
        self.assertEqual(_detect_propellant_class([], "double_base"), "double_base")

    def test_double_base_spaced(self):
        self.assertEqual(_detect_propellant_class([], "double base"), "double_base")

    def test_double_base_db_token(self):
        self.assertEqual(_detect_propellant_class([], "db"), "double_base")

    def test_double_base_nc_token(self):
        self.assertEqual(_detect_propellant_class([], "NC"), "double_base")

    def test_double_base_mixed_case(self):
        self.assertEqual(_detect_propellant_class([], "Double-Base"), "double_base")

    # --- rdx_based ---
    def test_rdx_based_rdx_token(self):
        self.assertEqual(_detect_propellant_class([], "rdx"), "rdx_based")

    def test_rdx_based_cyclonite(self):
        self.assertEqual(_detect_propellant_class([], "cyclonite"), "rdx_based")

    def test_rdx_based_hexogen(self):
        self.assertEqual(_detect_propellant_class([], "hexogen"), "rdx_based")

    def test_rdx_based_explicit_key(self):
        self.assertEqual(_detect_propellant_class([], "rdx_based"), "rdx_based")

    def test_rdx_based_mixed_case(self):
        self.assertEqual(_detect_propellant_class([], "RDX"), "rdx_based")

    # --- hmx_based ---
    def test_hmx_based_hmx_token(self):
        self.assertEqual(_detect_propellant_class([], "HMX"), "hmx_based")

    def test_hmx_based_octogen(self):
        self.assertEqual(_detect_propellant_class([], "octogen"), "hmx_based")

    def test_hmx_based_explicit_key(self):
        self.assertEqual(_detect_propellant_class([], "hmx_based"), "hmx_based")

    def test_rdx_hmx_hyphenated_returns_hmx_based(self):
        """When both rdx and hmx appear, hmx_based wins (higher energy)."""
        self.assertEqual(_detect_propellant_class([], "rdx-hmx"), "hmx_based")

    # --- adn_based ---
    def test_adn_based_adn_token(self):
        self.assertEqual(_detect_propellant_class([], "adn"), "adn_based")

    def test_adn_based_dinitramide_token(self):
        self.assertEqual(_detect_propellant_class([], "dinitramide"), "adn_based")

    def test_adn_based_explicit_key(self):
        self.assertEqual(_detect_propellant_class([], "adn_based"), "adn_based")

    def test_adn_based_mixed_case(self):
        self.assertEqual(_detect_propellant_class([], "ADN"), "adn_based")

    # --- unknown ---
    def test_unknown_string_returns_none(self):
        self.assertIsNone(_detect_propellant_class([], "some_exotic"))

    def test_empty_string_returns_none(self):
        self.assertIsNone(_detect_propellant_class([], ""))


class TestDetectPropellantClassComponentSniff(unittest.TestCase):
    """_detect_propellant_class() sniffs component names when the
    propellant_class string does not resolve to a known class."""

    def test_sniff_composite_via_ammonium_perchlorate(self):
        comps = [_comp("ammonium perchlorate"), _comp("HTPB")]
        self.assertEqual(_detect_propellant_class(comps, ""), "composite")

    def test_sniff_composite_via_ap_abbreviation(self):
        comps = [_comp("ap"), _comp("aluminum")]
        self.assertEqual(_detect_propellant_class(comps, ""), "composite")

    def test_sniff_double_base_via_nitrocellulose(self):
        comps = [_comp("nitrocellulose"), _comp("nitroglycerin")]
        self.assertEqual(_detect_propellant_class(comps, ""), "double_base")

    def test_sniff_double_base_via_nc_abbreviation(self):
        comps = [_comp("nc")]
        self.assertEqual(_detect_propellant_class(comps, ""), "double_base")

    def test_sniff_double_base_via_ng(self):
        comps = [_comp("ng")]
        self.assertEqual(_detect_propellant_class(comps, ""), "double_base")

    def test_sniff_rdx_based_via_rdx(self):
        comps = [_comp("rdx"), _comp("aluminum")]
        self.assertEqual(_detect_propellant_class(comps, ""), "rdx_based")

    def test_sniff_rdx_based_via_cyclonite(self):
        comps = [_comp("cyclonite"), _comp("HTPB")]
        self.assertEqual(_detect_propellant_class(comps, ""), "rdx_based")

    def test_sniff_rdx_based_via_hexogen(self):
        comps = [_comp("hexogen")]
        self.assertEqual(_detect_propellant_class(comps, ""), "rdx_based")

    def test_sniff_hmx_based_via_hmx(self):
        comps = [_comp("hmx")]
        self.assertEqual(_detect_propellant_class(comps, ""), "hmx_based")

    def test_sniff_hmx_based_via_octogen(self):
        comps = [_comp("octogen"), _comp("HTPB")]
        self.assertEqual(_detect_propellant_class(comps, ""), "hmx_based")

    def test_sniff_hmx_wins_over_rdx_when_both_present(self):
        """HMX should win when both RDX and HMX appear in components."""
        comps = [_comp("rdx"), _comp("hmx"), _comp("HTPB")]
        self.assertEqual(_detect_propellant_class(comps, ""), "hmx_based")

    def test_sniff_adn_based_via_adn(self):
        comps = [_comp("adn"), _comp("HTPB")]
        self.assertEqual(_detect_propellant_class(comps, ""), "adn_based")

    def test_sniff_adn_based_via_ammonium_dinitramide(self):
        comps = [_comp("ammonium dinitramide"), _comp("GAP")]
        self.assertEqual(_detect_propellant_class(comps, ""), "adn_based")

    def test_sniff_none_for_unknown_components(self):
        comps = [_comp("magnesium"), _comp("PTFE")]
        self.assertIsNone(_detect_propellant_class(comps, ""))

    def test_string_path_wins_over_sniff(self):
        # Even if components look like double_base, an explicit 'composite'
        # string should dominate (string-path checked first).
        comps = [_comp("nitrocellulose"), _comp("nitroglycerin")]
        self.assertEqual(_detect_propellant_class(comps, "composite"), "composite")


# ---------------------------------------------------------------------------
# 2. In-range pass-through tests
# ---------------------------------------------------------------------------

class TestValidateCeaOutputsInRange(unittest.TestCase):
    """When all values sit inside their reference range (within tolerance),
    _validate_cea_outputs() must return the dict unchanged."""

    def _assert_passthrough(self, cls: str):
        result = _nominal_result(cls)
        original = copy.deepcopy(result)
        out = _validate_cea_outputs(result, [], cls)
        self.assertNotIn("validation_warnings", out)
        self.assertNotIn("note", out)
        # Original values should be identical.
        for k, v in original.items():
            self.assertAlmostEqual(out[k], v)

    def test_composite_nominal_values_pass(self):
        self._assert_passthrough("composite")

    def test_double_base_nominal_values_pass(self):
        self._assert_passthrough("double_base")

    def test_rdx_based_nominal_values_pass(self):
        self._assert_passthrough("rdx_based")

    def test_hmx_based_nominal_values_pass(self):
        self._assert_passthrough("hmx_based")

    def test_adn_based_nominal_values_pass(self):
        self._assert_passthrough("adn_based")

    def test_value_at_tolerance_boundary_lo_passes(self):
        lo, hi = _REFERENCE_BOUNDS["composite"]["Isp_s"]
        result = {"Isp_s": _value_just_inside_lo(lo)}
        out = _validate_cea_outputs(result, [], "composite")
        self.assertNotIn("validation_warnings", out)

    def test_value_at_tolerance_boundary_hi_passes(self):
        lo, hi = _REFERENCE_BOUNDS["composite"]["Isp_s"]
        result = {"Isp_s": _value_just_inside_hi(hi)}
        out = _validate_cea_outputs(result, [], "composite")
        self.assertNotIn("validation_warnings", out)

    def test_missing_metric_field_is_skipped(self):
        """If the result dict lacks a bounded field, no warning is raised."""
        result = {}  # no Isp_s, c_star_m_s, T_flame_K
        out = _validate_cea_outputs(result, [], "composite")
        self.assertNotIn("validation_warnings", out)


# ---------------------------------------------------------------------------
# 3. Out-of-range warning tests — one metric at a time
# ---------------------------------------------------------------------------

class TestValidateCeaOutputsOutOfRangeComposite(unittest.TestCase):
    """Out-of-range behaviour for composite propellants."""

    def setUp(self):
        self.cls = "composite"

    def _out_result(self, field: str, direction: str) -> dict:
        lo, hi = _REFERENCE_BOUNDS[self.cls][field]
        val = _value_just_outside_lo(lo) if direction == "lo" else _value_just_outside_hi(hi)
        nominal = _nominal_result(self.cls)
        nominal[field] = val
        return nominal

    # Isp_s
    def test_isp_below_range_warns(self):
        result = self._out_result("Isp_s", "lo")
        out = _validate_cea_outputs(result, [], self.cls)
        self.assertIn("validation_warnings", out)
        self.assertTrue(any("Isp_s" in w for w in out["validation_warnings"]))

    def test_isp_above_range_warns(self):
        result = self._out_result("Isp_s", "hi")
        out = _validate_cea_outputs(result, [], self.cls)
        self.assertIn("validation_warnings", out)
        self.assertTrue(any("Isp_s" in w for w in out["validation_warnings"]))

    # c_star_m_s
    def test_c_star_below_range_warns(self):
        result = self._out_result("c_star_m_s", "lo")
        out = _validate_cea_outputs(result, [], self.cls)
        self.assertIn("validation_warnings", out)
        self.assertTrue(any("c_star_m_s" in w for w in out["validation_warnings"]))

    def test_c_star_above_range_warns(self):
        result = self._out_result("c_star_m_s", "hi")
        out = _validate_cea_outputs(result, [], self.cls)
        self.assertIn("validation_warnings", out)
        self.assertTrue(any("c_star_m_s" in w for w in out["validation_warnings"]))

    # T_flame_K
    def test_t_flame_below_range_warns(self):
        result = self._out_result("T_flame_K", "lo")
        out = _validate_cea_outputs(result, [], self.cls)
        self.assertIn("validation_warnings", out)
        self.assertTrue(any("T_flame_K" in w for w in out["validation_warnings"]))

    def test_t_flame_above_range_warns(self):
        result = self._out_result("T_flame_K", "hi")
        out = _validate_cea_outputs(result, [], self.cls)
        self.assertIn("validation_warnings", out)
        self.assertTrue(any("T_flame_K" in w for w in out["validation_warnings"]))

    def test_warning_message_contains_value(self):
        lo, _ = _REFERENCE_BOUNDS[self.cls]["Isp_s"]
        bad_val = _value_just_outside_lo(lo)
        out = _validate_cea_outputs({"Isp_s": bad_val}, [], self.cls)
        msg = out["validation_warnings"][0]
        self.assertIn("below", msg)
        self.assertIn("Isp_s", msg)

    def test_warning_message_contains_class_name(self):
        lo, _ = _REFERENCE_BOUNDS[self.cls]["Isp_s"]
        bad_val = _value_just_outside_lo(lo)
        out = _validate_cea_outputs({"Isp_s": bad_val}, [], self.cls)
        msg = out["validation_warnings"][0]
        self.assertIn(self.cls, msg)

    def test_multiple_metrics_out_of_range_all_warned(self):
        result = {}
        for field, (lo, hi) in _REFERENCE_BOUNDS[self.cls].items():
            result[field] = _value_just_outside_lo(lo)
        out = _validate_cea_outputs(result, [], self.cls)
        warned_fields = {w.split("=")[0] for w in out["validation_warnings"]}
        self.assertEqual(warned_fields, set(_REFERENCE_BOUNDS[self.cls].keys()))


class TestValidateCeaOutputsOutOfRangeDoubleBase(unittest.TestCase):
    """Out-of-range behaviour for double_base propellants."""

    def setUp(self):
        self.cls = "double_base"

    def _out_result(self, field: str, direction: str) -> dict:
        lo, hi = _REFERENCE_BOUNDS[self.cls][field]
        val = _value_just_outside_lo(lo) if direction == "lo" else _value_just_outside_hi(hi)
        nominal = _nominal_result(self.cls)
        nominal[field] = val
        return nominal

    def test_isp_below_range_warns(self):
        result = self._out_result("Isp_s", "lo")
        out = _validate_cea_outputs(result, [], self.cls)
        self.assertIn("validation_warnings", out)
        self.assertTrue(any("Isp_s" in w for w in out["validation_warnings"]))

    def test_isp_above_range_warns(self):
        result = self._out_result("Isp_s", "hi")
        out = _validate_cea_outputs(result, [], self.cls)
        self.assertIn("validation_warnings", out)

    def test_c_star_below_range_warns(self):
        result = self._out_result("c_star_m_s", "lo")
        out = _validate_cea_outputs(result, [], self.cls)
        self.assertIn("validation_warnings", out)
        self.assertTrue(any("c_star_m_s" in w for w in out["validation_warnings"]))

    def test_c_star_above_range_warns(self):
        result = self._out_result("c_star_m_s", "hi")
        out = _validate_cea_outputs(result, [], self.cls)
        self.assertIn("validation_warnings", out)

    def test_t_flame_below_range_warns(self):
        result = self._out_result("T_flame_K", "lo")
        out = _validate_cea_outputs(result, [], self.cls)
        self.assertIn("validation_warnings", out)
        self.assertTrue(any("T_flame_K" in w for w in out["validation_warnings"]))

    def test_t_flame_above_range_warns(self):
        result = self._out_result("T_flame_K", "hi")
        out = _validate_cea_outputs(result, [], self.cls)
        self.assertIn("validation_warnings", out)

    def test_warning_message_contains_above_direction(self):
        _, hi = _REFERENCE_BOUNDS[self.cls]["Isp_s"]
        bad_val = _value_just_outside_hi(hi)
        out = _validate_cea_outputs({"Isp_s": bad_val}, [], self.cls)
        msg = out["validation_warnings"][0]
        self.assertIn("above", msg)


class TestValidateCeaOutputsOutOfRangeRdxBased(unittest.TestCase):
    """Out-of-range behaviour for rdx_based propellants."""

    def setUp(self):
        self.cls = "rdx_based"

    def _out_result(self, field: str, direction: str) -> dict:
        lo, hi = _REFERENCE_BOUNDS[self.cls][field]
        val = _value_just_outside_lo(lo) if direction == "lo" else _value_just_outside_hi(hi)
        nominal = _nominal_result(self.cls)
        nominal[field] = val
        return nominal

    def test_isp_below_range_warns(self):
        result = self._out_result("Isp_s", "lo")
        out = _validate_cea_outputs(result, [], self.cls)
        self.assertIn("validation_warnings", out)
        self.assertTrue(any("Isp_s" in w for w in out["validation_warnings"]))

    def test_isp_above_range_warns(self):
        result = self._out_result("Isp_s", "hi")
        out = _validate_cea_outputs(result, [], self.cls)
        self.assertIn("validation_warnings", out)

    def test_c_star_below_range_warns(self):
        result = self._out_result("c_star_m_s", "lo")
        out = _validate_cea_outputs(result, [], self.cls)
        self.assertIn("validation_warnings", out)
        self.assertTrue(any("c_star_m_s" in w for w in out["validation_warnings"]))

    def test_c_star_above_range_warns(self):
        result = self._out_result("c_star_m_s", "hi")
        out = _validate_cea_outputs(result, [], self.cls)
        self.assertIn("validation_warnings", out)

    def test_t_flame_below_range_warns(self):
        result = self._out_result("T_flame_K", "lo")
        out = _validate_cea_outputs(result, [], self.cls)
        self.assertIn("validation_warnings", out)
        self.assertTrue(any("T_flame_K" in w for w in out["validation_warnings"]))

    def test_t_flame_above_range_warns(self):
        result = self._out_result("T_flame_K", "hi")
        out = _validate_cea_outputs(result, [], self.cls)
        self.assertIn("validation_warnings", out)

    def test_nominal_values_pass(self):
        result = _nominal_result(self.cls)
        out = _validate_cea_outputs(result, [], self.cls)
        self.assertNotIn("validation_warnings", out)

    def test_detected_via_rdx_string(self):
        """Validation fires when propellant_class='rdx' triggers rdx_based detection."""
        lo, _ = _REFERENCE_BOUNDS[self.cls]["Isp_s"]
        result = {"Isp_s": _value_just_outside_lo(lo)}
        out = _validate_cea_outputs(result, [], "rdx")
        self.assertIn("validation_warnings", out)

    def test_detected_via_component_sniff(self):
        """Out-of-range values on an RDX component blend trigger warnings."""
        comps = [_comp("rdx"), _comp("HTPB")]
        lo, _ = _REFERENCE_BOUNDS[self.cls]["Isp_s"]
        result = {"Isp_s": _value_just_outside_lo(lo)}
        out = _validate_cea_outputs(result, comps, "")
        self.assertIn("validation_warnings", out)


class TestValidateCeaOutputsOutOfRangeHmxBased(unittest.TestCase):
    """Out-of-range behaviour for hmx_based propellants."""

    def setUp(self):
        self.cls = "hmx_based"

    def _out_result(self, field: str, direction: str) -> dict:
        lo, hi = _REFERENCE_BOUNDS[self.cls][field]
        val = _value_just_outside_lo(lo) if direction == "lo" else _value_just_outside_hi(hi)
        nominal = _nominal_result(self.cls)
        nominal[field] = val
        return nominal

    def test_isp_below_range_warns(self):
        result = self._out_result("Isp_s", "lo")
        out = _validate_cea_outputs(result, [], self.cls)
        self.assertIn("validation_warnings", out)
        self.assertTrue(any("Isp_s" in w for w in out["validation_warnings"]))

    def test_isp_above_range_warns(self):
        result = self._out_result("Isp_s", "hi")
        out = _validate_cea_outputs(result, [], self.cls)
        self.assertIn("validation_warnings", out)

    def test_c_star_below_range_warns(self):
        result = self._out_result("c_star_m_s", "lo")
        out = _validate_cea_outputs(result, [], self.cls)
        self.assertIn("validation_warnings", out)
        self.assertTrue(any("c_star_m_s" in w for w in out["validation_warnings"]))

    def test_c_star_above_range_warns(self):
        result = self._out_result("c_star_m_s", "hi")
        out = _validate_cea_outputs(result, [], self.cls)
        self.assertIn("validation_warnings", out)

    def test_t_flame_below_range_warns(self):
        result = self._out_result("T_flame_K", "lo")
        out = _validate_cea_outputs(result, [], self.cls)
        self.assertIn("validation_warnings", out)
        self.assertTrue(any("T_flame_K" in w for w in out["validation_warnings"]))

    def test_t_flame_above_range_warns(self):
        result = self._out_result("T_flame_K", "hi")
        out = _validate_cea_outputs(result, [], self.cls)
        self.assertIn("validation_warnings", out)

    def test_nominal_values_pass(self):
        result = _nominal_result(self.cls)
        out = _validate_cea_outputs(result, [], self.cls)
        self.assertNotIn("validation_warnings", out)

    def test_detected_via_hmx_string(self):
        """Validation fires when propellant_class='hmx' triggers hmx_based detection."""
        lo, _ = _REFERENCE_BOUNDS[self.cls]["Isp_s"]
        result = {"Isp_s": _value_just_outside_lo(lo)}
        out = _validate_cea_outputs(result, [], "hmx")
        self.assertIn("validation_warnings", out)

    def test_detected_via_octogen_string(self):
        lo, _ = _REFERENCE_BOUNDS[self.cls]["Isp_s"]
        result = {"Isp_s": _value_just_outside_lo(lo)}
        out = _validate_cea_outputs(result, [], "octogen")
        self.assertIn("validation_warnings", out)

    def test_detected_via_component_sniff(self):
        """Out-of-range values on an HMX component blend trigger warnings."""
        comps = [_comp("hmx"), _comp("HTPB")]
        lo, _ = _REFERENCE_BOUNDS[self.cls]["Isp_s"]
        result = {"Isp_s": _value_just_outside_lo(lo)}
        out = _validate_cea_outputs(result, comps, "")
        self.assertIn("validation_warnings", out)

    def test_hmx_bounds_are_tighter_than_rdx(self):
        """HMX lower Isp bound must be at least as high as RDX lower bound."""
        rdx_lo, _ = _REFERENCE_BOUNDS["rdx_based"]["Isp_s"]
        hmx_lo, _ = _REFERENCE_BOUNDS["hmx_based"]["Isp_s"]
        self.assertGreaterEqual(hmx_lo, rdx_lo)


class TestValidateCeaOutputsOutOfRangeAdnBased(unittest.TestCase):
    """Out-of-range behaviour for adn_based propellants."""

    def setUp(self):
        self.cls = "adn_based"

    def _out_result(self, field: str, direction: str) -> dict:
        lo, hi = _REFERENCE_BOUNDS[self.cls][field]
        val = _value_just_outside_lo(lo) if direction == "lo" else _value_just_outside_hi(hi)
        nominal = _nominal_result(self.cls)
        nominal[field] = val
        return nominal

    def test_isp_below_range_warns(self):
        result = self._out_result("Isp_s", "lo")
        out = _validate_cea_outputs(result, [], self.cls)
        self.assertIn("validation_warnings", out)
        self.assertTrue(any("Isp_s" in w for w in out["validation_warnings"]))

    def test_isp_above_range_warns(self):
        result = self._out_result("Isp_s", "hi")
        out = _validate_cea_outputs(result, [], self.cls)
        self.assertIn("validation_warnings", out)

    def test_c_star_below_range_warns(self):
        result = self._out_result("c_star_m_s", "lo")
        out = _validate_cea_outputs(result, [], self.cls)
        self.assertIn("validation_warnings", out)
        self.assertTrue(any("c_star_m_s" in w for w in out["validation_warnings"]))

    def test_c_star_above_range_warns(self):
        result = self._out_result("c_star_m_s", "hi")
        out = _validate_cea_outputs(result, [], self.cls)
        self.assertIn("validation_warnings", out)

    def test_t_flame_below_range_warns(self):
        result = self._out_result("T_flame_K", "lo")
        out = _validate_cea_outputs(result, [], self.cls)
        self.assertIn("validation_warnings", out)
        self.assertTrue(any("T_flame_K" in w for w in out["validation_warnings"]))

    def test_t_flame_above_range_warns(self):
        result = self._out_result("T_flame_K", "hi")
        out = _validate_cea_outputs(result, [], self.cls)
        self.assertIn("validation_warnings", out)

    def test_nominal_values_pass(self):
        result = _nominal_result(self.cls)
        out = _validate_cea_outputs(result, [], self.cls)
        self.assertNotIn("validation_warnings", out)

    def test_detected_via_adn_string(self):
        """Validation fires when propellant_class='adn' triggers adn_based detection."""
        lo, _ = _REFERENCE_BOUNDS[self.cls]["Isp_s"]
        result = {"Isp_s": _value_just_outside_lo(lo)}
        out = _validate_cea_outputs(result, [], "adn")
        self.assertIn("validation_warnings", out)

    def test_detected_via_component_sniff(self):
        """Out-of-range values on an ADN component blend trigger warnings."""
        comps = [_comp("adn"), _comp("HTPB")]
        lo, _ = _REFERENCE_BOUNDS[self.cls]["Isp_s"]
        result = {"Isp_s": _value_just_outside_lo(lo)}
        out = _validate_cea_outputs(result, comps, "")
        self.assertIn("validation_warnings", out)

    def test_warning_contains_class_name(self):
        lo, _ = _REFERENCE_BOUNDS[self.cls]["Isp_s"]
        result = {"Isp_s": _value_just_outside_lo(lo)}
        out = _validate_cea_outputs(result, [], self.cls)
        self.assertTrue(any("adn_based" in w for w in out["validation_warnings"]))


# ---------------------------------------------------------------------------
# 4. Note concatenation tests
# ---------------------------------------------------------------------------

class TestValidateCeaOutputsNoteConcatenation(unittest.TestCase):
    """The 'note' field is correctly created / extended."""

    def _triggering_result(self) -> dict:
        lo, _ = _REFERENCE_BOUNDS["composite"]["Isp_s"]
        return {"Isp_s": _value_just_outside_lo(lo)}

    def test_note_created_when_absent(self):
        out = _validate_cea_outputs(self._triggering_result(), [], "composite")
        self.assertIn("note", out)
        self.assertGreater(len(out["note"]), 0)

    def test_note_contains_validation_keyword(self):
        out = _validate_cea_outputs(self._triggering_result(), [], "composite")
        self.assertIn("Validation", out["note"])

    def test_existing_note_is_preserved(self):
        result = self._triggering_result()
        result["note"] = "Original note text."
        out = _validate_cea_outputs(result, [], "composite")
        self.assertIn("Original note text.", out["note"])

    def test_existing_note_and_warning_both_present(self):
        result = self._triggering_result()
        result["note"] = "Pre-existing."
        out = _validate_cea_outputs(result, [], "composite")
        self.assertIn("Pre-existing.", out["note"])
        self.assertIn("Validation", out["note"])

    def test_warning_detail_appears_in_note(self):
        out = _validate_cea_outputs(self._triggering_result(), [], "composite")
        self.assertIn("Isp_s", out["note"])

    def test_no_note_added_when_in_range(self):
        result = _nominal_result("composite")
        out = _validate_cea_outputs(result, [], "composite")
        self.assertNotIn("note", out)


# ---------------------------------------------------------------------------
# 5. Original dict immutability
# ---------------------------------------------------------------------------

class TestValidateCeaOutputsImmutability(unittest.TestCase):
    """The caller's dict must never be mutated when warnings are triggered."""

    def test_original_dict_not_mutated_on_warning(self):
        lo, _ = _REFERENCE_BOUNDS["composite"]["Isp_s"]
        original = {"Isp_s": _value_just_outside_lo(lo)}
        original_snapshot = copy.deepcopy(original)
        _validate_cea_outputs(original, [], "composite")
        self.assertEqual(original, original_snapshot,
                         "Original dict was mutated by _validate_cea_outputs")

    def test_original_dict_has_no_validation_warnings_key(self):
        lo, _ = _REFERENCE_BOUNDS["composite"]["Isp_s"]
        original = {"Isp_s": _value_just_outside_lo(lo)}
        _validate_cea_outputs(original, [], "composite")
        self.assertNotIn("validation_warnings", original)

    def test_original_note_not_modified(self):
        lo, _ = _REFERENCE_BOUNDS["composite"]["Isp_s"]
        original = {"Isp_s": _value_just_outside_lo(lo), "note": "keep this"}
        _validate_cea_outputs(original, [], "composite")
        self.assertEqual(original["note"], "keep this")

    def test_returned_dict_is_distinct_object_on_warning(self):
        lo, _ = _REFERENCE_BOUNDS["composite"]["Isp_s"]
        original = {"Isp_s": _value_just_outside_lo(lo)}
        out = _validate_cea_outputs(original, [], "composite")
        self.assertIsNot(out, original)

    def test_returned_dict_is_same_object_when_in_range(self):
        """When no warnings fire, the original dict is returned as-is."""
        result = _nominal_result("composite")
        out = _validate_cea_outputs(result, [], "composite")
        self.assertIs(out, result)


# ---------------------------------------------------------------------------
# 6. Unknown-class bypass tests
# ---------------------------------------------------------------------------

class TestValidateCeaOutputsUnknownClassBypass(unittest.TestCase):
    """When the class cannot be determined or is not in _REFERENCE_BOUNDS,
    _validate_cea_outputs() must return the original dict unchanged."""

    def _exotic_result(self) -> dict:
        return {"Isp_s": 9999.0, "c_star_m_s": 9999.0, "T_flame_K": 9999.0}

    def test_none_class_bypasses_validation(self):
        result = self._exotic_result()
        out = _validate_cea_outputs(result, [], "")
        self.assertNotIn("validation_warnings", out)
        self.assertIs(out, result)

    def test_unknown_class_string_bypasses_validation(self):
        result = self._exotic_result()
        out = _validate_cea_outputs(result, [], "exotic_ternary")
        self.assertNotIn("validation_warnings", out)
        self.assertIs(out, result)

    def test_truly_unknown_class_bypasses_validation(self):
        """A class string that maps to no known family skips validation entirely."""
        result = self._exotic_result()
        out = _validate_cea_outputs(result, [], "exotic_ternary_blend")
        self.assertNotIn("validation_warnings", out)

    def test_empty_components_and_empty_class_bypasses(self):
        result = self._exotic_result()
        out = _validate_cea_outputs(result, [], "")
        self.assertIs(out, result)

    def test_unknown_components_and_class_bypasses(self):
        comps = [_comp("magnesium"), _comp("PTFE")]
        result = self._exotic_result()
        out = _validate_cea_outputs(result, comps, "")
        self.assertNotIn("validation_warnings", out)


# ---------------------------------------------------------------------------
# 7. Component-sniff integration with validate
# ---------------------------------------------------------------------------

class TestValidateCeaOutputsWithComponentSniff(unittest.TestCase):
    """_validate_cea_outputs() uses component sniffing when the class string is
    empty, so out-of-range values on AP/HTPB blends still trigger warnings."""

    def test_composite_detected_via_sniff_triggers_warning(self):
        comps = [_comp("ammonium perchlorate"), _comp("HTPB")]
        lo, _ = _REFERENCE_BOUNDS["composite"]["Isp_s"]
        result = {"Isp_s": _value_just_outside_lo(lo)}
        out = _validate_cea_outputs(result, comps, "")
        self.assertIn("validation_warnings", out)
        self.assertTrue(any("Isp_s" in w for w in out["validation_warnings"]))

    def test_double_base_detected_via_sniff_triggers_warning(self):
        comps = [_comp("nitrocellulose"), _comp("nitroglycerin")]
        lo, _ = _REFERENCE_BOUNDS["double_base"]["Isp_s"]
        result = {"Isp_s": _value_just_outside_lo(lo)}
        out = _validate_cea_outputs(result, comps, "")
        self.assertIn("validation_warnings", out)

    def test_composite_detected_via_sniff_passes_when_in_range(self):
        comps = [_comp("ammonium perchlorate"), _comp("HTPB")]
        result = _nominal_result("composite")
        out = _validate_cea_outputs(result, comps, "")
        self.assertNotIn("validation_warnings", out)


if __name__ == "__main__":
    unittest.main()
