"""
Automated validation of every entry in data/reactants.yaml.

Checks per entry
----------------
1. Required fields are present and non-null where mandatory.
2. ``class`` is one of the 14 known valid class values.
3. ``cas`` (when non-null) matches the canonical CAS format (1-7 digits, dash, 2 digits, dash, 1 digit).
4. ``formula`` contains at least one recognised element symbol after
   normalising Unicode subscript digits.
5. ``density_g_cm3`` is a positive number.
6. ``oxygen_balance_pct`` (when non-null) falls within a generous
   per-class plausibility window derived from literature data.
7. ``sources`` is a list (possibly empty).

Each invalid entry generates a pytest failure that names the compound
and the specific field that failed, so CI output is immediately actionable.
"""

from __future__ import annotations

import os
import re
import sys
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

# CAS numbers follow the pattern: 1–7 digits, hyphen, 2 digits, hyphen, 1 digit.
CAS_RE = re.compile(r"^\d{1,7}-\d{2}-\d$")

# Unicode subscript digits → ASCII
_SUBSCRIPT_TABLE = str.maketrans("₀₁₂₃₄₅₆₇₈₉", "0123456789")

# Element symbols: upper-case letter optionally followed by one lower-case letter.
ELEMENT_RE = re.compile(r"[A-Z][a-z]?")

# Per-class OB% plausibility windows [lo, hi].
# Values are deliberately generous (2× the observed range) to catch egregious
# data-entry errors without flagging legitimate edge cases.
# Classes where OB% is almost never provided are given a global fallback window.
_GLOBAL_OB_WINDOW = (-600.0, 200.0)

OB_WINDOWS: dict[str, tuple[float, float]] = {
    "HE_primary":           (-250.0,  30.0),
    "HE_secondary":         (-250.0,  60.0),
    "oxidiser":             (-120.0, 150.0),
    "metal_fuel":           (-600.0,  30.0),
    "binder":               (-250.0,  20.0),
    "plasticiser_energetic":(-250.0,  60.0),
    "plasticiser_inert":    (-400.0,  20.0),
    "pyrotechnic":          (-100.0, 120.0),
    "specialty":            (-600.0,  60.0),
    "nanomaterial":         (-150.0,  60.0),
    # Classes that rarely carry OB% — use the global fallback
    "bonding_agent":        _GLOBAL_OB_WINDOW,
    "burn_rate_modifier":   _GLOBAL_OB_WINDOW,
    "curing_agent":         _GLOBAL_OB_WINDOW,
    "stabiliser":           _GLOBAL_OB_WINDOW,
}


# ── helpers ──────────────────────────────────────────────────────────────────

def _load_reactants() -> list[dict[str, Any]]:
    if not YAML_PATH.exists():
        pytest.skip(f"Reactant database not found: {YAML_PATH}", allow_module_level=False)
    with YAML_PATH.open(encoding="utf-8") as fh:
        data = yaml.safe_load(fh)
    assert isinstance(data, list), "reactants.yaml root must be a list"
    return data


def _entry_id(entry: dict[str, Any]) -> str:
    """Stable pytest node ID from the entry name (spaces → underscores)."""
    return str(entry.get("name", "unnamed")).replace(" ", "_")


def _normalise_formula(formula: str) -> str:
    return formula.translate(_SUBSCRIPT_TABLE)


# ── fixtures / parametrize ───────────────────────────────────────────────────

_ALL_REACTANTS: list[dict[str, Any]] = _load_reactants()


def pytest_generate_tests(metafunc: pytest.Metafunc) -> None:
    if "entry" in metafunc.fixturenames:
        metafunc.parametrize(
            "entry",
            _ALL_REACTANTS,
            ids=[_entry_id(e) for e in _ALL_REACTANTS],
        )


# ── test functions ────────────────────────────────────────────────────────────

def test_required_fields_present(entry: dict[str, Any]) -> None:
    """name, class, and density_g_cm3 must be present and non-null.

    formula is optional (null is documented as valid for polymers/ill-defined MW);
    it is checked separately in test_formula_parses.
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
    """When cas is non-null it must match the canonical CAS format."""
    name = entry.get("name", "<unnamed>")
    cas = entry.get("cas")
    if cas is None:
        return  # null CAS is explicitly allowed
    assert CAS_RE.match(str(cas)), (
        f"[{name}] malformed CAS '{cas}'; "
        "expected format: 1234567-89-0  (up to 7 digits, dash, 2 digits, dash, 1 digit)"
    )


def test_formula_parses(entry: dict[str, Any]) -> None:
    """Formula must contain at least one element symbol after subscript normalisation."""
    name = entry.get("name", "<unnamed>")
    formula = entry.get("formula")
    if formula is None:
        return  # formula can be null for polymers; no further check
    norm = _normalise_formula(str(formula))
    elements = ELEMENT_RE.findall(norm)
    assert elements, (
        f"[{name}] formula '{formula}' contains no recognisable element symbols "
        "after normalising Unicode subscripts"
    )


def test_density_positive(entry: dict[str, Any]) -> None:
    """density_g_cm3 must be a positive number."""
    name = entry.get("name", "<unnamed>")
    density = entry.get("density_g_cm3")
    if density is None:
        return  # null density is allowed (checked as required field separately)
    assert isinstance(density, (int, float)), (
        f"[{name}] density_g_cm3 must be numeric, got {type(density).__name__}: {density!r}"
    )
    assert density > 0, (
        f"[{name}] density_g_cm3 must be > 0, got {density}"
    )


def test_oxygen_balance_plausible(entry: dict[str, Any]) -> None:
    """OB% (when non-null) must fall within the per-class plausibility window."""
    name = entry.get("name", "<unnamed>")
    ob = entry.get("oxygen_balance_pct")
    if ob is None:
        return  # null is explicitly allowed for polymers, metals, etc.
    assert isinstance(ob, (int, float)), (
        f"[{name}] oxygen_balance_pct must be numeric, got {type(ob).__name__}: {ob!r}"
    )
    cls = entry.get("class", "")
    lo, hi = OB_WINDOWS.get(cls, _GLOBAL_OB_WINDOW)
    assert lo <= ob <= hi, (
        f"[{name}] oxygen_balance_pct={ob:.1f} is outside the plausibility window "
        f"[{lo}, {hi}] for class '{cls}'"
    )


def test_sources_is_list(entry: dict[str, Any]) -> None:
    """sources must be a list (may be empty)."""
    name = entry.get("name", "<unnamed>")
    sources = entry.get("sources")
    if sources is None:
        return  # missing sources key is tolerated
    assert isinstance(sources, list), (
        f"[{name}] sources must be a list, got {type(sources).__name__}: {sources!r}"
    )
