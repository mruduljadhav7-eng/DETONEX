"""
Automated validation of every entry in data/reactants.yaml.

Checks per entry
----------------
1. Required fields are present and non-null where mandatory.
2. ``class`` is one of the 14 known valid class values.
3. ``cas`` (when non-null) matches the canonical CAS format
   (1-7 digits, dash, 2 digits, dash, 1 digit).
4. ``formula`` fully parses as a valid molecular formula after normalising
   Unicode subscript digits — the entire string must be consumed by the
   structural grammar (element-count pairs and parenthesised groups).
5. ``density_g_cm3`` is a positive number.
6. ``oxygen_balance_pct`` (when non-null) falls within a generous
   per-class plausibility window derived from literature data.
7. ``sources`` is a list (possibly empty).

Each invalid entry generates a pytest failure that names the compound
and the specific field that failed, so CI output is immediately actionable.
"""

from __future__ import annotations

import re
import sys
import unittest
from pathlib import Path
from typing import Any

import pytest

# ── path setup ──────────────────────────────────────────────────────────────
_ENGINE_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(_ENGINE_ROOT))

try:
    import yaml
except ImportError:
    pytest.skip("PyYAML not installed", allow_module_level=True)

# ── constants ────────────────────────────────────────────────────────────────

YAML_PATH = _ENGINE_ROOT / "data" / "reactants.yaml"

VALID_CLASSES = frozenset(
    {
        "HE_primary",
        "HE_secondary",
        "binder",
        "bonding_agent",
        "burn_rate_modifier",
        "curing_agent",
        "metal_fuel",
        "nanomaterial",
        "oxidiser",
        "plasticiser_energetic",
        "plasticiser_inert",
        "pyrotechnic",
        "specialty",
        "stabiliser",
    }
)

# CAS numbers follow the pattern: 1-7 digits, hyphen, 2 digits, hyphen, 1 digit.
CAS_RE = re.compile(r"^\d{1,7}-\d{2}-\d$")

# Unicode subscript digits → ASCII
_SUBSCRIPT_TABLE = str.maketrans("₀₁₂₃₄₅₆₇₈₉", "0123456789")

# ── formula parser ────────────────────────────────────────────────────────────
#
# Valid molecular formula grammar (after Unicode subscript normalisation):
#
#   formula  := component+
#   component := separator | paren_group | element
#   separator := [-·. ]+           (hyphens, middle-dot, period, space)
#   element   := \d* [A-Z][a-z]? \d*   (optional leading coeff + symbol + count)
#   paren_group := '(' element+ ')' [0-9n]*  (n = polymer repeat unit)
#
# Using this grammar we build a single regex and use fullmatch so that
# every character in the normalised formula must be accounted for.

_D = r"(?:\d+(?:\.\d+)?|\.\d+)"    # integer or decimal digit sequence (e.g. 2, 0.5, .5)
_E = r"\d*[A-Z][a-z]?(?:" + _D + r")?"  # element: optional leading int + symbol + optional count
_P = r"\((?:" + _E + r")+\)(?:" + _D + r"|n)?"  # parenthesised group + optional count
_S = r"[-·. ]+"                     # notation separators (hyphens, middle-dot, period, space)

FORMULA_FULL_RE = re.compile(r"(?:" + _S + r"|" + _P + r"|" + _E + r")+")


def _formula_valid(formula: str) -> tuple[bool, str]:
    """Return (ok, detail). ok=True iff the formula fully parses."""
    norm = formula.translate(_SUBSCRIPT_TABLE)
    m = FORMULA_FULL_RE.fullmatch(norm)
    if m:
        return True, ""
    # Report the first unparseable character position
    partial = FORMULA_FULL_RE.match(norm)
    consumed = partial.end() if partial else 0
    snippet = norm[consumed : consumed + 15]
    return False, (
        f"normalised formula '{norm}' fails to parse fully; "
        f"stuck at position {consumed}: ...{snippet!r}"
    )


# ── per-class OB% plausibility windows [lo, hi] ──────────────────────────────
#
# Windows are 2× the observed data range to catch egregious entry errors
# (wrong sign, order-of-magnitude mistake) without flagging edge cases.
_GLOBAL_OB_WINDOW = (-600.0, 200.0)

OB_WINDOWS: dict[str, tuple[float, float]] = {
    "HE_primary":            (-250.0,  30.0),
    "HE_secondary":          (-250.0,  60.0),
    "oxidiser":              (-120.0, 150.0),
    "metal_fuel":            (-600.0,  30.0),
    "binder":                (-400.0,  20.0),
    "plasticiser_energetic": (-250.0,  60.0),
    "plasticiser_inert":     (-400.0,  20.0),
    "pyrotechnic":           (-300.0, 120.0),
    "specialty":             (-600.0,  60.0),
    "nanomaterial":          (-300.0,  60.0),
    # Classes that rarely carry OB% — wide fallback window
    "bonding_agent":         _GLOBAL_OB_WINDOW,
    "burn_rate_modifier":    _GLOBAL_OB_WINDOW,
    "curing_agent":          _GLOBAL_OB_WINDOW,
    "stabiliser":            _GLOBAL_OB_WINDOW,
}


# ── load data ────────────────────────────────────────────────────────────────

def _load_reactants() -> list[dict[str, Any]]:
    if not YAML_PATH.exists():
        pytest.skip(f"Reactant database not found: {YAML_PATH}")
    with YAML_PATH.open(encoding="utf-8") as fh:
        data = yaml.safe_load(fh)
    assert isinstance(data, list), "reactants.yaml root must be a list"
    return data


def _entry_id(entry: dict[str, Any]) -> str:
    return str(entry.get("name", "unnamed")).replace(" ", "_")


_ALL_REACTANTS: list[dict[str, Any]] = _load_reactants()


# ── parametrize hook ─────────────────────────────────────────────────────────

def pytest_generate_tests(metafunc: pytest.Metafunc) -> None:
    if "entry" in metafunc.fixturenames:
        metafunc.parametrize(
            "entry",
            _ALL_REACTANTS,
            ids=[_entry_id(e) for e in _ALL_REACTANTS],
        )


# ── parametrised entry tests ──────────────────────────────────────────────────

def test_required_fields_present(entry: dict[str, Any]) -> None:
    """name, class, and density_g_cm3 must be present and non-null.

    formula is optional (null is documented as valid for polymers/ill-defined MW);
    it is validated structurally in test_formula_parses when non-null.
    """
    name = entry.get("name") or "<unnamed>"
    for field in ("name", "class", "density_g_cm3"):
        val = entry.get(field)
        assert val is not None, (
            f"[{name}] required field '{field}' is missing or null"
        )
        if isinstance(val, str):
            assert val.strip(), (
                f"[{name}] required field '{field}' is blank"
            )


def test_class_is_valid(entry: dict[str, Any]) -> None:
    """class must be one of the 14 recognised class strings."""
    name = entry.get("name", "<unnamed>")
    cls = entry.get("class")
    assert cls in VALID_CLASSES, (
        f"[{name}] unknown class '{cls}'; "
        f"valid values: {sorted(VALID_CLASSES)}"
    )


def test_cas_format(entry: dict[str, Any]) -> None:
    """When cas is non-null it must be either the sentinel 'no CAS' (for
    polymers, mixtures, proprietary compounds, and alloys that genuinely have
    no single registry number) or a canonical CAS format string.
    """
    name = entry.get("name", "<unnamed>")
    cas = entry.get("cas")
    if cas is None:
        return
    if cas == "no CAS":
        return  # explicit sentinel for compounds without a CAS number
    assert CAS_RE.match(str(cas)), (
        f"[{name}] malformed CAS '{cas}'; "
        "expected format: 1234567-89-0  (up to 7 digits, dash, 2 digits, dash, 1 digit)"
        " or the sentinel 'no CAS'"
    )


def test_formula_parses(entry: dict[str, Any]) -> None:
    """formula (when non-null) must fully parse as a valid molecular formula.

    Every character in the normalised string must be accounted for by the
    structural grammar: element-count pairs, parenthesised groups, and
    notation separators (hyphens, middle-dot, period, space).  Residual
    characters that the grammar cannot consume cause a failure.
    """
    name = entry.get("name", "<unnamed>")
    formula = entry.get("formula")
    if formula is None:
        return
    ok, detail = _formula_valid(str(formula))
    assert ok, f"[{name}] formula '{formula}' did not parse: {detail}"


def test_density_positive(entry: dict[str, Any]) -> None:
    """density_g_cm3 must be a positive number."""
    name = entry.get("name", "<unnamed>")
    density = entry.get("density_g_cm3")
    if density is None:
        return
    assert isinstance(density, (int, float)), (
        f"[{name}] density_g_cm3 must be numeric, "
        f"got {type(density).__name__}: {density!r}"
    )
    assert density > 0, (
        f"[{name}] density_g_cm3 must be > 0, got {density}"
    )


def test_oxygen_balance_plausible(entry: dict[str, Any]) -> None:
    """OB% (when non-null) must fall within the per-class plausibility window."""
    name = entry.get("name", "<unnamed>")
    ob = entry.get("oxygen_balance_pct")
    if ob is None:
        return
    assert isinstance(ob, (int, float)), (
        f"[{name}] oxygen_balance_pct must be numeric, "
        f"got {type(ob).__name__}: {ob!r}"
    )
    cls = entry.get("class", "")
    lo, hi = OB_WINDOWS.get(cls, _GLOBAL_OB_WINDOW)
    assert lo <= ob <= hi, (
        f"[{name}] oxygen_balance_pct={ob:.1f} is outside the plausibility "
        f"window [{lo}, {hi}] for class '{cls}'"
    )


def test_sources_is_list(entry: dict[str, Any]) -> None:
    """sources must be a list (may be empty)."""
    name = entry.get("name", "<unnamed>")
    sources = entry.get("sources")
    if sources is None:
        return
    assert isinstance(sources, list), (
        f"[{name}] sources must be a list, "
        f"got {type(sources).__name__}: {sources!r}"
    )


# ── unit tests for the formula parser itself ──────────────────────────────────

class TestFormulaParser(unittest.TestCase):
    """Focused tests proving the formula parser accepts valid structures
    and rejects malformed ones — independent of the YAML data."""

    # --- valid formulas ---

    def test_simple_element(self):
        ok, _ = _formula_valid("Al")
        self.assertTrue(ok)

    def test_element_with_count(self):
        ok, _ = _formula_valid("C₃H₆N₆O₆")  # Unicode subscripts
        self.assertTrue(ok)

    def test_element_ascii_count(self):
        ok, _ = _formula_valid("C3H6N6O6")
        self.assertTrue(ok)

    def test_parenthesised_group(self):
        ok, _ = _formula_valid("Cu(N₃)₂")
        self.assertTrue(ok)

    def test_parenthesised_group_starting(self):
        ok, _ = _formula_valid("(NH4)2C2O4")
        self.assertTrue(ok)

    def test_hydrate_middle_dot(self):
        ok, _ = _formula_valid("Bi(NO3)3·5H2O")
        self.assertTrue(ok)

    def test_polymer_notation(self):
        ok, _ = _formula_valid("-(C2H4)n-")
        self.assertTrue(ok)

    def test_formula_with_hyphen_separator(self):
        ok, _ = _formula_valid("C2H4-O")
        self.assertTrue(ok)

    def test_multi_element_paren_group(self):
        ok, _ = _formula_valid("Ca(NO3)2")
        self.assertTrue(ok)

    def test_mercury_fulminate(self):
        ok, _ = _formula_valid("Hg(CNO)2")
        self.assertTrue(ok)

    def test_single_atom(self):
        ok, _ = _formula_valid("B")
        self.assertTrue(ok)

    # --- invalid / malformed formulas ---

    def test_rejects_iupac_name(self):
        """A plain IUPAC name must not be accepted as a formula."""
        ok, detail = _formula_valid("1,1,1-tris(nitratomethyl)etane")
        self.assertFalse(ok, f"Expected parse failure, got ok. Detail: {detail}")

    def test_rejects_comma_in_formula(self):
        ok, detail = _formula_valid("C,H,N")
        self.assertFalse(ok)

    def test_rejects_slash(self):
        ok, detail = _formula_valid("C/H")
        self.assertFalse(ok)

    def test_rejects_at_sign(self):
        ok, detail = _formula_valid("C@H4")
        self.assertFalse(ok)

    def test_rejects_lowercase_start(self):
        """A formula starting with a lowercase letter has no valid element token."""
        ok, detail = _formula_valid("carbon")
        self.assertFalse(ok)

    def test_rejects_pure_digits(self):
        ok, detail = _formula_valid("123")
        self.assertFalse(ok)

    def test_rejects_empty_string(self):
        ok, detail = _formula_valid("")
        self.assertFalse(ok)

    def test_error_detail_mentions_position(self):
        """The error detail should mention where parsing stopped."""
        ok, detail = _formula_valid("CH4,extra")
        self.assertFalse(ok)
        self.assertIn("position", detail)
