"""
Binder/Filler CHNO Resolution Robustness — task #839
=======================================================
Regression coverage for a bug where well-known, fully-characterised binders
and fillers (HTPB, Aluminium powder) triggered a misleading "Detonation
product distribution may be approximate ... could not be resolved to a CHNO
formula ... add the component formula to the reactants database" warning
purely because the exact display-name string didn't literally match a
canonical database name/alias -- not because the compound was actually
unknown.

Root cause: compute_cj()'s binder/filler CHNO lookup only tried an
exact-normalised match against _CHNO_FORMULA / _REACTANT_CHNO_CACHE, unlike
the HE-filler lookup (_resolve_kj), which already tolerates reasonable name
variants via prefix matching.

Fix: _resolve_binder_chno() adds a conservative fallback -- when the literal
name has a single trailing "(...)" qualifier and the exact match misses,
retry against the text before and inside the parentheses. This is
deliberately NOT open-ended prefix/substring matching (the CHNO lookup pool
spans ~2000 reactants.json aliases, many of them short and collision-prone,
e.g. "CA" aliases both Calcium metal and Cyanuric acid) -- each fallback
candidate must still be an exact, unambiguous dictionary hit.

Separately, `_parse_formula_chno("Na")` (sodium metal) was being swallowed by
the case-insensitive "N/A" placeholder check, so "Sodium metal" resolved to
None even via a fully exact-name match -- a bare correctly-cased element
symbol is now checked before the placeholder list.

Run:
  cd services/ballistics-engine && python -m pytest tests/test_binder_chno_resolution.py -v
"""

from __future__ import annotations

import os
import sys

import pytest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from app.services.detonation import (
    _AMBIGUOUS_ALIAS_NORMS,
    _parse_formula_chno,
    _resolve_binder_chno,
    compute_cj,
)


class TestResolveBinderChnoNameVariants:
    """Reasonable, real-world name variants of known compounds must resolve
    to the same CHNO formula as their canonical database entry."""

    def test_htpb_full_name_with_abbreviation_suffix(self):
        chno = _resolve_binder_chno("Hydroxyl-terminated polybutadiene (HTPB)")
        assert chno == {"C": 4, "H": 6, "N": 0, "O": 0, "MW": pytest.approx(54.09, abs=0.01)}

    def test_htpb_abbreviation_with_full_name_suffix(self):
        chno = _resolve_binder_chno("HTPB (hydroxyl-terminated polybutadiene)")
        assert chno == {"C": 4, "H": 6, "N": 0, "O": 0, "MW": pytest.approx(54.09, abs=0.01)}

    def test_aluminium_powder_with_grade_qualifier(self):
        chno = _resolve_binder_chno("Aluminium powder (micron)")
        assert chno is not None
        assert chno["C"] == chno["H"] == chno["N"] == chno["O"] == 0.0
        assert chno["MW"] == pytest.approx(26.982, abs=0.01)

    def test_aluminium_powder_exact_name_still_resolves(self):
        chno = _resolve_binder_chno("Aluminium powder")
        assert chno is not None
        assert chno["MW"] == pytest.approx(26.982, abs=0.01)

    def test_sodium_metal_no_longer_swallowed_by_na_placeholder(self):
        assert _parse_formula_chno("Na") is not None
        chno = _resolve_binder_chno("Sodium metal")
        assert chno is not None
        assert chno["MW"] == pytest.approx(22.99, abs=0.01)


class TestResolveBinderChnoStaysAccurate:
    """The fallback must not paper over genuinely unknown/placeholder
    components, and must not resolve a name via a short, ambiguous alias."""

    def test_genuinely_unknown_component_stays_unresolved(self):
        assert _resolve_binder_chno("Some Totally Unknown Compound XYZ") is None

    def test_placeholder_formula_names_stay_unresolved(self):
        for placeholder in ("N/A", "Unknown", "TBD", "Proprietary"):
            assert _parse_formula_chno(placeholder) is None

    def test_ambiguous_short_alias_is_not_used_as_a_fallback_candidate(self):
        # "CA" aliases both Calcium metal and Cyanuric acid in reactants.json;
        # resolving "Cellulose acetate (CA)" via the "CA" fallback candidate
        # would silently substitute the wrong compound (zero CHNO atoms
        # instead of cellulose acetate's real composition).
        assert "ca" in _AMBIGUOUS_ALIAS_NORMS
        assert _resolve_binder_chno("Cellulose acetate (CA)") is None


class TestComputeCjNoFalsePartialWarning:
    """End-to-end: reproduce the reported formulations and confirm no
    misleading 'could not be resolved to a CHNO formula' warning appears."""

    def _assert_no_chno_warning(self, result):
        assert result is not None
        warnings = result.get("detonation_warnings") or []
        for w in warnings:
            assert "could not be resolved to a chno formula" not in w.lower(), (
                f"Unexpected CHNO-resolution warning: {w}"
            )

    def test_onc_with_htpb_full_name_variant(self):
        r = compute_cj([
            {"component": "Octanitrocubane", "role": "filler", "mass_fraction": 0.88},
            {"component": "Hydroxyl-terminated polybutadiene (HTPB)", "role": "binder", "mass_fraction": 0.12},
        ])
        self._assert_no_chno_warning(r)

    def test_onc_with_htpb_abbreviation_first_variant(self):
        r = compute_cj([
            {"component": "Octanitrocubane", "role": "filler", "mass_fraction": 0.88},
            {"component": "HTPB (hydroxyl-terminated polybutadiene)", "role": "binder", "mass_fraction": 0.12},
        ])
        self._assert_no_chno_warning(r)

    def test_onc_with_aluminium_powder_and_htpb(self):
        r = compute_cj([
            {"component": "Octanitrocubane", "role": "filler", "mass_fraction": 0.70},
            {"component": "Aluminium powder (micron)", "role": "fuel", "mass_fraction": 0.18},
            {"component": "HTPB (hydroxyl-terminated polybutadiene)", "role": "binder", "mass_fraction": 0.12},
        ])
        self._assert_no_chno_warning(r)

    def test_onc_with_carnauba_wax(self):
        r = compute_cj([
            {"component": "Octanitrocubane", "role": "filler", "mass_fraction": 0.88},
            {"component": "Carnauba wax", "role": "binder", "mass_fraction": 0.12},
        ])
        self._assert_no_chno_warning(r)

    def test_genuinely_unknown_binder_still_warns(self):
        r = compute_cj([
            {"component": "Octanitrocubane", "role": "filler", "mass_fraction": 0.88},
            {"component": "Some Totally Unknown Compound XYZ", "role": "binder", "mass_fraction": 0.12},
        ])
        warnings = r.get("detonation_warnings") or []
        assert any("could not be resolved to a chno formula" in w.lower() for w in warnings), (
            "Expected a CHNO-resolution warning for a genuinely unknown component"
        )
