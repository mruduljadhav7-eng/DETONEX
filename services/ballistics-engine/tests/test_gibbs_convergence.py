"""
Gibbs solver convergence detection tests — Task #696.

Verifies that silent NR / BKW-fugacity / T-bisection divergence is
detected and surfaced through the standard `detonation_warnings` /
`gibbs_solver_converged` fields rather than passing silently to the
operator as a plausible-looking but inaccurate result.

Test structure
──────────────
Section 1  Unit: _gibbs_nr returns (n_i, converged_bool)
Section 2  Unit: _solve_gibbs_chno returns (gas, nc, solver_ok)
Section 3  Integration: predict_products_chno.solver_converged = True
           for all standard CHNO primaries
Section 4  Integration: forced NR divergence → solver_converged = False
Section 5  End-to-end: forced NR divergence → detonation_warnings carries
           Gibbs convergence message + gibbs_solver_converged = False
Section 6  Regression guard: detonation_warnings still None for clean runs

Run:
  cd services/ballistics-engine
  python -m pytest tests/test_gibbs_convergence.py -v
"""

from __future__ import annotations

import sys
import os
import math
import numpy as np
from unittest.mock import patch

import pytest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from app.services.bkw_eos import (
    _gibbs_nr,
    _solve_gibbs_chno,
    predict_products_chno,
    _EQ_A_RAW,
    _EQ_SPECIES,
)
from app.services.detonation import compute_cj


# ---------------------------------------------------------------------------
# Shared compound fixtures
# ---------------------------------------------------------------------------

_TNT = {
    "formula": {"C": 7, "H": 5, "N": 3, "O": 6},
    "mw": 227.13,
    "Q_kJ_g": 1089.0 * 4.184e-3,
    "rho": 1.654,
    "D_m_s": 6931.0,
}

_RDX = {
    "formula": {"C": 3, "H": 6, "N": 6, "O": 6},
    "mw": 222.12,
    "Q_kJ_g": 1186.0 * 4.184e-3,
    "rho": 1.806,
    "D_m_s": 8750.0,
}

_HMX = {
    "formula": {"C": 4, "H": 8, "N": 8, "O": 8},
    "mw": 296.16,
    "Q_kJ_g": 1236.0 * 4.184e-3,
    "rho": 1.905,
    "D_m_s": 9110.0,
}

_PETN = {
    "formula": {"C": 5, "H": 8, "N": 4, "O": 12},
    "mw": 316.14,
    "Q_kJ_g": 1514.0 * 4.184e-3,
    "rho": 1.770,
    "D_m_s": 8267.0,
}

_TATB = {
    "formula": {"C": 6, "H": 6, "N": 6, "O": 6},
    "mw": 258.15,
    "Q_kJ_g": 628.0 * 4.184e-3,
    "rho": 1.938,
    "D_m_s": 7862.0,
}


def _prods(c: dict):
    return predict_products_chno(
        formula=c["formula"],
        mw_g_mol=c["mw"],
        Q_kJ_g=c["Q_kJ_g"],
        rho_g_cm3=c["rho"],
        D_m_s=c["D_m_s"],
    )


# ---------------------------------------------------------------------------
# Section 1 — Unit: _gibbs_nr returns (n_i, converged_bool)
# ---------------------------------------------------------------------------

class TestGibbsNrReturnSignature:
    """_gibbs_nr must return a 2-tuple (ndarray, bool)."""

    def _make_rdx_inputs(self):
        """Build minimal NR inputs for RDX (balanced, well-conditioned)."""
        A = np.array(_EQ_A_RAW, dtype=float)
        b = np.array([3.0 / 222.12, 6.0 / 222.12, 6.0 / 222.12, 6.0 / 222.12])
        g_eff = np.zeros(A.shape[0])
        return b, A, g_eff

    def test_returns_tuple_of_two(self):
        b, A, g_eff = self._make_rdx_inputs()
        result = _gibbs_nr(b, A, g_eff)
        assert isinstance(result, tuple) and len(result) == 2

    def test_first_element_is_ndarray(self):
        b, A, g_eff = self._make_rdx_inputs()
        n_i, _ = _gibbs_nr(b, A, g_eff)
        assert isinstance(n_i, np.ndarray)
        assert n_i.shape[0] == A.shape[0]

    def test_second_element_is_bool(self):
        b, A, g_eff = self._make_rdx_inputs()
        _, converged = _gibbs_nr(b, A, g_eff)
        assert isinstance(converged, bool)

    def test_converged_true_for_well_conditioned_input(self):
        """With generous iter budget and well-conditioned g_eff, NR must converge."""
        b, A, g_eff = self._make_rdx_inputs()
        _, converged = _gibbs_nr(b, A, g_eff, max_iter=150, tol=1e-8)
        assert converged, "NR should converge for a balanced CHNO system"

    def test_converged_false_when_max_iter_1(self):
        """A single NR iteration is never enough — converged must be False."""
        b, A, g_eff = self._make_rdx_inputs()
        _, converged = _gibbs_nr(b, A, g_eff, max_iter=1, tol=1e-8)
        assert not converged, "max_iter=1 cannot satisfy tol=1e-8 convergence"

    def test_n_i_non_negative_even_when_not_converged(self):
        """Returned mole fractions must be non-negative regardless of convergence."""
        b, A, g_eff = self._make_rdx_inputs()
        n_i, _ = _gibbs_nr(b, A, g_eff, max_iter=1)
        assert np.all(n_i >= 0.0), "Mole fractions must be >= 0 even if NR diverges"


# ---------------------------------------------------------------------------
# Section 2 — Unit: _solve_gibbs_chno returns (gas, nc, solver_ok)
# ---------------------------------------------------------------------------

class TestSolveGibbsChnoReturnSignature:
    """_solve_gibbs_chno must return a 3-tuple (dict, float, bool)."""

    def _tnt_b(self):
        mw = 227.13
        return np.array([7.0 / mw, 5.0 / mw, 3.0 / mw, 6.0 / mw])

    def test_returns_tuple_of_three(self):
        b = self._tnt_b()
        result = _solve_gibbs_chno(b, T_K=3000.0, V_cm3_g=0.38)
        assert isinstance(result, tuple) and len(result) == 3

    def test_gas_mol_g_is_dict(self):
        b = self._tnt_b()
        gas, nc, _ = _solve_gibbs_chno(b, T_K=3000.0, V_cm3_g=0.38)
        assert isinstance(gas, dict)

    def test_nc_is_float(self):
        b = self._tnt_b()
        _, nc, _ = _solve_gibbs_chno(b, T_K=3000.0, V_cm3_g=0.38)
        assert isinstance(nc, float)

    def test_solver_ok_is_bool(self):
        b = self._tnt_b()
        _, _, solver_ok = _solve_gibbs_chno(b, T_K=3000.0, V_cm3_g=0.38)
        assert isinstance(solver_ok, bool)

    def test_solver_ok_true_for_tnt_at_cj_conditions(self):
        """TNT at realistic CJ conditions: NR must converge → solver_ok=True.
        BKW outer-loop exhaustion at non-CJ temperatures (during bisection)
        is normal and does NOT set solver_ok=False."""
        b = self._tnt_b()
        _, _, solver_ok = _solve_gibbs_chno(b, T_K=2890.0, V_cm3_g=0.38)
        assert solver_ok, (
            "NR must converge for TNT at CJ conditions; solver_ok should be True"
        )

    def test_solver_ok_false_when_nr_exhausted(self):
        """When _gibbs_nr is forced to exhaust max_iter, solver_ok must be False."""
        b = self._tnt_b()
        with patch(
            "app.services.bkw_eos._gibbs_nr",
            return_value=(np.full(len(_EQ_SPECIES), 1e-10), False),
        ):
            _, _, solver_ok = _solve_gibbs_chno(b, T_K=3000.0, V_cm3_g=0.38)
        assert not solver_ok, (
            "solver_ok must be False when _gibbs_nr reports non-convergence"
        )


# ---------------------------------------------------------------------------
# Section 3 — Integration: solver_converged = True for all standard primaries
# ---------------------------------------------------------------------------

@pytest.mark.parametrize("name,c", [
    ("TNT", _TNT), ("RDX", _RDX), ("HMX", _HMX), ("PETN", _PETN), ("TATB", _TATB),
])
class TestSolverConvergedTrueForPrimaries:
    """For all standard CHNO primaries, predict_products_chno must report solver_converged=True."""

    def test_solver_converged_is_true(self, name, c):
        p = _prods(c)
        assert p.solver_converged, (
            f"{name}: solver_converged=False — Gibbs NR/BKW/T-bisection "
            f"did not converge. Possible regression in calibration constants "
            f"or iteration budget."
        )

    def test_solver_converged_field_present(self, name, c):
        """DetonationProducts must expose the solver_converged field."""
        p = _prods(c)
        assert hasattr(p, "solver_converged"), (
            f"{name}: DetonationProducts missing solver_converged attribute"
        )

    def test_solver_converged_is_bool(self, name, c):
        p = _prods(c)
        assert isinstance(p.solver_converged, bool), (
            f"{name}: solver_converged must be bool, got {type(p.solver_converged)}"
        )


# ---------------------------------------------------------------------------
# Section 4 — Integration: forced NR divergence → solver_converged = False
# ---------------------------------------------------------------------------

class TestForcedDivergenceSetsConvergedFalse:
    """When _gibbs_nr is monkeypatched to always fail, solver_converged must be False."""

    def test_solver_converged_false_when_nr_never_converges(self):
        c = _RDX
        with patch(
            "app.services.bkw_eos._gibbs_nr",
            return_value=(np.full(len(_EQ_SPECIES), 1e-10), False),
        ):
            p = _prods(c)
        assert not p.solver_converged, (
            "predict_products_chno must set solver_converged=False "
            "when _gibbs_nr exhausts its iteration budget"
        )

    def test_solver_still_returns_detonation_products(self):
        """Even with diverged NR, a DetonationProducts object must be returned."""
        c = _HMX
        from app.services.bkw_eos import DetonationProducts
        with patch(
            "app.services.bkw_eos._gibbs_nr",
            return_value=(np.full(len(_EQ_SPECIES), 1e-10), False),
        ):
            p = _prods(c)
        assert isinstance(p, DetonationProducts), (
            "predict_products_chno must return DetonationProducts even when solver diverges"
        )

    def test_t_cj_still_positive_when_nr_fails(self):
        """T_CJ bisection still runs; even with bad products, T_CJ should be > 0."""
        c = _TNT
        with patch(
            "app.services.bkw_eos._gibbs_nr",
            return_value=(np.full(len(_EQ_SPECIES), 1e-10), False),
        ):
            p = _prods(c)
        assert p.t_cj_k > 0.0, (
            "T_CJ should still be populated (from bisection) even when NR fails"
        )


# ---------------------------------------------------------------------------
# Section 5 — End-to-end: forced NR divergence → detonation_warnings surfaced
# ---------------------------------------------------------------------------

class TestDivergenceWarningInComputeCj:
    """When solver diverges, compute_cj must surface a Gibbs warning in detonation_warnings."""

    def _run_rdx_with_diverged_nr(self):
        with patch(
            "app.services.bkw_eos._gibbs_nr",
            return_value=(np.full(len(_EQ_SPECIES), 1e-10), False),
        ):
            return compute_cj(
                [{"component": "rdx", "role": "high_explosive", "mass_fraction": 1.0}]
            )

    def test_gibbs_solver_converged_field_is_false(self):
        result = self._run_rdx_with_diverged_nr()
        assert result is not None
        assert result.get("gibbs_solver_converged") is False, (
            "gibbs_solver_converged must be False when Gibbs NR fails"
        )

    def test_detonation_warnings_contains_gibbs_message(self):
        result = self._run_rdx_with_diverged_nr()
        assert result is not None
        warnings = result.get("detonation_warnings") or []
        assert any("Gibbs solver" in w for w in warnings), (
            f"Expected 'Gibbs solver' message in detonation_warnings, got: {warnings}"
        )

    def test_detonation_warnings_is_list_not_none(self):
        result = self._run_rdx_with_diverged_nr()
        warnings = result.get("detonation_warnings")
        assert isinstance(warnings, list) and len(warnings) > 0, (
            "detonation_warnings must be a non-empty list when Gibbs diverges"
        )

    def test_primary_cj_fields_still_present(self):
        """D_m_per_s and P_GPa must remain valid even when Gibbs diverges."""
        result = self._run_rdx_with_diverged_nr()
        assert result is not None
        assert isinstance(result.get("D_m_per_s"), (int, float))
        assert result["D_m_per_s"] > 0
        assert isinstance(result.get("P_GPa"), float)
        assert result["P_GPa"] > 0

    def test_gibbs_solver_converged_key_always_present(self):
        """gibbs_solver_converged must be in the returned dict regardless of solver outcome."""
        result = compute_cj(
            [{"component": "rdx", "role": "high_explosive", "mass_fraction": 1.0}]
        )
        assert result is not None
        assert "gibbs_solver_converged" in result, (
            "gibbs_solver_converged key must always be present in compute_cj output"
        )


# ---------------------------------------------------------------------------
# Section 6 — Regression guard: no spurious warnings on clean runs
# ---------------------------------------------------------------------------

@pytest.mark.parametrize("compound", ["rdx", "hmx", "petn", "tnt"])
class TestNoSpuriousConvergenceWarnings:
    """Clean runs for standard HE compounds must produce no Gibbs convergence warnings."""

    def test_gibbs_solver_converged_true_on_clean_run(self, compound):
        result = compute_cj(
            [{"component": compound, "role": "high_explosive", "mass_fraction": 1.0}]
        )
        assert result is not None
        assert result.get("gibbs_solver_converged") is True, (
            f"{compound}: gibbs_solver_converged=False on a clean run — "
            f"possible regression in NR convergence or iteration budget"
        )

    def test_no_gibbs_warning_in_detonation_warnings(self, compound):
        result = compute_cj(
            [{"component": compound, "role": "high_explosive", "mass_fraction": 1.0}]
        )
        assert result is not None
        warnings = result.get("detonation_warnings") or []
        gibbs_warnings = [w for w in warnings if "Gibbs solver" in w]
        assert not gibbs_warnings, (
            f"{compound}: unexpected Gibbs convergence warning on clean run: "
            f"{gibbs_warnings}"
        )
