"""
Octanitrocubane (ONC) Detonation Resolution Regression — task #836
====================================================================
Regression coverage for a bug where a formulation containing Octanitrocubane
(ONC) with role "filler" (a valid _DETONATING_ROLES entry) still failed to
produce Chapman-Jouguet detonation results and the frontend showed "No
high-energy filler detected in this formulation".

Root cause: ONC had no entry in `_KJ_PARAMS`, the Kamlet-Jacobs parameter
table `_resolve_kj()` uses to decide whether a named component detonates at
all -- role alone is not sufficient. A secondary issue was three duplicate/
inconsistent ONC rows in components_data.py (wrong MW, wrong oxygen balance,
missing thermochemical data on the row actually used by real formulations).

Run:
  cd services/ballistics-engine && python -m pytest tests/test_onc_detonation_resolution.py -v
"""

from __future__ import annotations

import os
import sys

import pytest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from app.services.detonation import (
    _norm,
    _resolve_kj,
    _CHNO_FORMULA,
    _HF_KJ_MOL,
    compute_cj,
)
from app.services.bkw_eos import _EXPLOSIVE_DHF_KJ_MOL, _PV_BLEND_MAP

ONC_FORMULA_TUPLE = (8, 0, 8, 16)  # (C, H, N, O)
ONC_NAME_VARIANTS = [
    "Octanitrocubane",
    "Octanitrocubane (ONC)",
    "Octonitrocubane (ONC)",  # misspelled duplicate DB entry
]


class TestOncResolvesInKjParams:
    """Every name variant used across the three DB entries must resolve to
    a Kamlet-Jacobs parameter set, or compute_cj() silently skips ONC."""

    def test_all_name_variants_resolve(self):
        for name in ONC_NAME_VARIANTS:
            kj = _resolve_kj(name)
            assert kj is not None, f"{name!r} did not resolve via _resolve_kj"
            assert kj["N"] == pytest.approx(0.02585, rel=1e-3)
            assert kj["M"] == pytest.approx(38.68, rel=1e-3)
            assert kj["Q"] > 0
            assert kj["rho_tmd"] == pytest.approx(1.979, rel=1e-3)

    def test_short_code_resolves(self):
        assert _resolve_kj("ONC") is not None


class TestOncChnoAndHfCoverage:
    def test_chno_formula_present_for_all_norm_variants(self):
        for name in ONC_NAME_VARIANTS:
            key = _norm(name)
            assert key in _CHNO_FORMULA, f"{name!r} (norm={key!r}) missing from _CHNO_FORMULA"
            entry = _CHNO_FORMULA[key]
            assert entry == {"C": 8, "H": 0, "N": 8, "O": 16, "MW": 464.13}

    def test_hf_kj_mol_present_for_all_norm_variants(self):
        for name in ONC_NAME_VARIANTS:
            key = _norm(name)
            assert key in _HF_KJ_MOL, f"{name!r} (norm={key!r}) missing from _HF_KJ_MOL"
            assert _HF_KJ_MOL[key] == pytest.approx(100.0)

    def test_bkw_tables_cover_onc_formula_tuple(self):
        assert ONC_FORMULA_TUPLE in _EXPLOSIVE_DHF_KJ_MOL
        assert _EXPLOSIVE_DHF_KJ_MOL[ONC_FORMULA_TUPLE] == pytest.approx(100.0)
        assert ONC_FORMULA_TUPLE in _PV_BLEND_MAP


class TestComputeCjRecognizesOnc:
    """End-to-end: reproduce the exact bug-report formulation (ONC 88%
    filler + Polyurethane (generic) 12% binder) and confirm the solver runs
    and does not raise the 'no high-energy filler' warning."""

    def _assert_detonation_ran(self, result):
        assert result is not None
        assert result.get("D_m_per_s") not in (None, 0)
        assert result.get("P_GPa") not in (None, 0)
        warnings = result.get("detonation_warnings") or []
        for w in warnings:
            assert "no high-energy filler" not in w.lower(), (
                f"Unexpected 'no high-energy filler' warning: {w}"
            )

    def test_onc_filler_with_pu_binder_runs(self):
        r = compute_cj([
            {"component": "Octanitrocubane", "role": "filler", "mass_fraction": 0.88},
            {"component": "Polyurethane (generic)", "role": "binder", "mass_fraction": 0.12},
        ])
        self._assert_detonation_ran(r)

    def test_onc_onc_suffix_name_variant_runs(self):
        r = compute_cj([
            {"component": "Octanitrocubane (ONC)", "role": "filler", "mass_fraction": 0.88},
            {"component": "Polyurethane (generic)", "role": "binder", "mass_fraction": 0.12},
        ])
        self._assert_detonation_ran(r)

    def test_onc_misspelled_variant_runs(self):
        r = compute_cj([
            {"component": "Octonitrocubane (ONC)", "role": "filler", "mass_fraction": 0.88},
            {"component": "Polyurethane (generic)", "role": "binder", "mass_fraction": 0.12},
        ])
        self._assert_detonation_ran(r)

    def test_pure_onc_gives_plausible_cj_values(self):
        """Sanity check the derived K-J parameters give physically plausible
        CJ velocity/pressure at TMD (D in the RDX-CL20 range, not overflow
        or near-zero)."""
        r = compute_cj([
            {"component": "Octanitrocubane", "role": "explosive", "mass_fraction": 1.0},
        ])
        assert r is not None
        D = float(r["D_m_per_s"]) / 1000.0
        P = float(r["P_GPa"])
        assert 8.0 < D < 11.0, f"D={D} km/s outside plausible range for a zero-OB cage nitramine"
        assert 30.0 < P < 55.0, f"P={P} GPa outside plausible range"
