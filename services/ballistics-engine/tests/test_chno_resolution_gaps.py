"""
CHNO Resolution Gap Regression Suite — task #832
=================================================
Regression coverage for three confirmed CHNO-resolution bugs that let the
"Partial result — some secondary outputs could not be computed" warning
resurface for specific named components despite earlier fixes:

  1. `_norm()` did not strip parentheses, so hand-curated `_CHNO_FORMULA`/
     `_BINDER_DHF_KJ_G` override keys (always written without punctuation,
     e.g. "polyurethanegeneric") never matched a database canonical name
     that carries a parenthetical qualifier (e.g. "Polyurethane (generic)"
     normalizes to "polyurethane(generic)" pre-fix).
  2. Named commercial Estane 5703 / 5702-F1 TPU binder grades had no
     `_CHNO_FORMULA`/`_BINDER_DHF_KJ_G` coverage at all (their DB formula
     field is a variable-subscript placeholder, "CnHmN2O2", which the
     formula parser correctly rejects as unresolvable).
  3. "Dioctyl adipate (DOA)" — the exact name used in real formulation
     records — matched none of the three DOA-family reactants.json/
     components_data.py entries' names or alias lists, despite the
     chemistry (C22H42O4) being unambiguous and already catalogued twice.

Run:
  cd services/ballistics-engine && python -m pytest tests/test_chno_resolution_gaps.py -v
"""

from __future__ import annotations

import os
import sys

import pytest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from app.services.detonation import (
    _norm,
    _CHNO_FORMULA,
    _BINDER_DHF_KJ_G,
    _build_reactant_chno_cache,
    compute_cj,
)


# ---------------------------------------------------------------------------
# Section 1 — `_norm()` parenthesis stripping
# ---------------------------------------------------------------------------

class TestNormParenthesisStripping:
    def test_norm_strips_parentheses(self):
        assert _norm("Polyurethane (generic)") == "polyurethanegeneric"
        assert _norm("Estane 5703 (TPU)") == "estane5703tpu"
        assert _norm("Dioctyl adipate (DOA)") == "dioctyladipatedoa"

    def test_norm_still_strips_spaces_and_hyphens(self):
        """Guard against regressing the pre-existing behaviour this fix builds on."""
        assert _norm("Estane 5702-F1 (TPU)") == "estane5702f1tpu"
        assert _norm("RDX-based") == "rdxbased"


# ---------------------------------------------------------------------------
# Section 2 — every previously-unresolvable name now hits a lookup table
# ---------------------------------------------------------------------------

class TestOverrideTablesResolveAllThreeNames:
    """Confirms the exact strings seen in real formulation records resolve
    through either the hand-curated `_CHNO_FORMULA` override or the
    reactants.json-derived fallback cache -- whichever path a given
    component is meant to use."""

    NAMES_VIA_CHNO_FORMULA = [
        "Polyurethane (generic)",
        "Estane 5703 (TPU)",
        "Estane 5702-F1 (TPU)",
    ]

    def test_names_resolve_in_chno_formula_table(self):
        for name in self.NAMES_VIA_CHNO_FORMULA:
            key = _norm(name)
            assert key in _CHNO_FORMULA, f"{name!r} (norm={key!r}) missing from _CHNO_FORMULA"
            entry = _CHNO_FORMULA[key]
            assert entry["MW"] > 0
            assert entry.get("C", 0) > 0
            assert entry.get("H", 0) > 0

    def test_names_have_heat_of_formation_coverage(self):
        for name in self.NAMES_VIA_CHNO_FORMULA:
            key = _norm(name)
            assert key in _BINDER_DHF_KJ_G, f"{name!r} (norm={key!r}) missing from _BINDER_DHF_KJ_G"

    def test_doa_resolves_via_reactants_cache(self):
        cache = _build_reactant_chno_cache()
        key = _norm("Dioctyl adipate (DOA)")
        assert key in cache, f"'Dioctyl adipate (DOA)' (norm={key!r}) missing from reactant CHNO cache"
        entry = cache[key]
        assert entry.get("C") == pytest.approx(22, abs=1e-6)
        assert entry.get("H") == pytest.approx(42, abs=1e-6)
        assert entry.get("O") == pytest.approx(4, abs=1e-6)


# ---------------------------------------------------------------------------
# Section 3 — end-to-end: compute_cj emits no "could not be resolved" warning
# ---------------------------------------------------------------------------

class TestComputeCjNoResolutionWarning:
    """Each of the three components, blended as a binder/diluent alongside
    a reference explosive, must not trigger the 'could not be resolved to
    a CHNO formula' detonation_warnings entry."""

    def _assert_no_unresolved_warning(self, result):
        assert result is not None
        warnings = result.get("detonation_warnings") or []
        for w in warnings:
            assert "could not be resolved" not in w, f"Unexpected unresolved-CHNO warning: {w}"

    def test_generic_pu_no_warning(self):
        r = compute_cj([
            {"component": "RDX", "role": "explosive", "mass_fraction": 0.95},
            {"component": "Polyurethane (generic)", "role": "binder", "mass_fraction": 0.05},
        ])
        self._assert_no_unresolved_warning(r)

    def test_estane_5703_no_warning(self):
        r = compute_cj([
            {"component": "HMX", "role": "explosive", "mass_fraction": 0.955},
            {"component": "Estane 5703 (TPU)", "role": "binder", "mass_fraction": 0.045},
        ])
        self._assert_no_unresolved_warning(r)

    def test_estane_5702_f1_no_warning(self):
        r = compute_cj([
            {"component": "HMX", "role": "explosive", "mass_fraction": 0.955},
            {"component": "Estane 5702-F1 (TPU)", "role": "binder", "mass_fraction": 0.045},
        ])
        self._assert_no_unresolved_warning(r)

    def test_doa_no_warning(self):
        r = compute_cj([
            {"component": "RDX", "role": "explosive", "mass_fraction": 0.90},
            {"component": "Dioctyl adipate (DOA)", "role": "binder", "mass_fraction": 0.10},
        ])
        self._assert_no_unresolved_warning(r)

    def test_estane_binder_raises_N_blend_above_naive_inert_baseline(self):
        """Sanity check that Estane's contribution is real (non-inert), not
        just silently swallowed without a warning -- mirrors the existing
        diluent-decomposition regression pattern used for other binders."""
        r_inert_baseline = compute_cj([
            {"component": "HMX", "role": "explosive", "mass_fraction": 1.0},
        ])
        r = compute_cj([
            {"component": "HMX", "role": "explosive", "mass_fraction": 0.955},
            {"component": "Estane 5703 (TPU)", "role": "binder", "mass_fraction": 0.045},
        ])
        naive_N_blend = 0.955 * float(r_inert_baseline["N_blend"])
        assert float(r["N_blend"]) > naive_N_blend, (
            f"N_blend={r['N_blend']} did not increase above the naive-dilution "
            f"baseline {naive_N_blend:.5f} -- Estane binder may be treated as inert"
        )
