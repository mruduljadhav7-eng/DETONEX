"""End-to-end validation of the Gibbs equilibrium solver in predict_products_chno().

Catches regressions in the Newton-Raphson / bisection code before they reach
the detonation tab.  The Gibbs solver falls back silently to Springall-Roberts
rules when an exception is thrown; these tests explicitly verify that the Gibbs
path runs end-to-end, that t_cj_k is populated (> 1000 K), that element balance
(CHNO atoms in = atoms out) closes to < 0.1 %, and that n_gas is positive.

Compounds covered: TNT, RDX, HMX, PETN, CL-20
"""

from __future__ import annotations

import sys
import os
import math

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

import pytest
import numpy as np

from app.services.bkw_eos import (
    predict_products_chno,
    _EQ_SPECIES,
    _EQ_A_RAW,
)

# ---------------------------------------------------------------------------
# Reference formulations
# All five compounds are in _EXPLOSIVE_DHF_KJ_MOL, so the absolute-enthalpy
# Gibbs path is always taken.  Q_kJ_g must be > 0 only to pass the SR-fallback
# gate; the actual T_CJ comes from the ΔHf° table and the bisection solver.
#
# Q values: Kamlet-Jacobs Q (cal/g) × 4.184e-3  →  kJ/g
# rho / D:  standard literature TMD conditions
# ---------------------------------------------------------------------------

COMPOUNDS: dict[str, dict] = {
    "TNT": {
        "formula": {"C": 7, "H": 5, "N": 3, "O": 6},
        "mw":      227.13,
        "Q_kJ_g":  1089.0 * 4.184e-3,   # Dobratz 1985
        "rho":     1.654,
        "D_m_s":   6931.0,
    },
    "RDX": {
        "formula": {"C": 3, "H": 6, "N": 6, "O": 6},
        "mw":      222.12,
        "Q_kJ_g":  1186.0 * 4.184e-3,   # Dobratz 1985
        "rho":     1.806,
        "D_m_s":   8750.0,
    },
    "HMX": {
        "formula": {"C": 4, "H": 8, "N": 8, "O": 8},
        "mw":      296.16,
        "Q_kJ_g":  1236.0 * 4.184e-3,   # Dobratz 1985
        "rho":     1.905,
        "D_m_s":   9110.0,
    },
    "PETN": {
        "formula": {"C": 5, "H": 8, "N": 4, "O": 12},
        "mw":      316.14,
        "Q_kJ_g":  1514.0 * 4.184e-3,   # Cooper 1996; Dobratz 1985
        "rho":     1.770,
        "D_m_s":   8267.0,
    },
    "CL-20": {
        "formula": {"C": 6, "H": 6, "N": 12, "O": 12},
        "mw":      438.19,
        "Q_kJ_g":  2127.0 * 4.184e-3,   # Sućeska 2012; Trzcinski 2008
        "rho":     2.044,
        "D_m_s":   9455.0,
    },
}

COMPOUND_NAMES = list(COMPOUNDS.keys())


# ---------------------------------------------------------------------------
# Helper: element balance error (max relative error across C, H, N, O)
# ---------------------------------------------------------------------------

def _element_balance_error(prods, formula: dict[str, float], mw: float) -> float:
    """Return the maximum relative element-balance error across C, H, N, O."""
    b = {e: formula.get(e, 0.0) / mw for e in "CHNO"}
    A = np.array(_EQ_A_RAW, dtype=float)
    sp_map = {sp: i for i, sp in enumerate(_EQ_SPECIES)}

    n_vec = np.zeros(len(_EQ_SPECIES))
    for sp, mol_g in prods.gaseous.items():
        key = "CH2O2" if sp == "HCOOH" else sp
        idx = sp_map.get(key)
        if idx is not None:
            n_vec[idx] = mol_g

    atoms_out = A.T @ n_vec
    atoms_out[0] += prods.condensed.get("C", 0.0)

    errs = []
    for j, e in enumerate("CHNO"):
        bj = b.get(e, 0.0)
        if bj > 1e-12:
            errs.append(abs(atoms_out[j] - bj) / bj)
    return max(errs) if errs else 0.0


# ---------------------------------------------------------------------------
# Parametrised tests
# ---------------------------------------------------------------------------

@pytest.mark.parametrize("name", COMPOUND_NAMES)
class TestGibbsSolverE2E:
    """Gibbs solver end-to-end checks for five primary CHNO explosives."""

    def _prods(self, name: str):
        c = COMPOUNDS[name]
        return predict_products_chno(
            formula=c["formula"],
            mw_g_mol=c["mw"],
            Q_kJ_g=c["Q_kJ_g"],
            rho_g_cm3=c["rho"],
            D_m_s=c["D_m_s"],
        )

    def test_gibbs_path_taken_not_sr_fallback(self, name: str):
        """t_cj_k must be populated (> 0) — confirms Gibbs path ran, not SR fallback."""
        p = self._prods(name)
        assert p.t_cj_k > 0.0, (
            f"{name}: t_cj_k == 0 — solver silently fell back to SR rules"
        )

    def test_t_cj_above_1000_k(self, name: str):
        """CJ temperature must exceed 1000 K for a real detonation."""
        p = self._prods(name)
        assert p.t_cj_k > 1000.0, (
            f"{name}: T_CJ = {p.t_cj_k:.1f} K is below the 1000 K physical minimum"
        )

    def test_t_cj_below_6000_k(self, name: str):
        """CJ temperature must be below 6000 K (no CHNO explosive reaches this)."""
        p = self._prods(name)
        assert p.t_cj_k < 6000.0, (
            f"{name}: T_CJ = {p.t_cj_k:.1f} K exceeds 6000 K upper bound"
        )

    def test_n_gas_positive(self, name: str):
        """Total gaseous product moles must be positive."""
        p = self._prods(name)
        assert p.n_gas > 0.0, f"{name}: n_gas = {p.n_gas} — no gaseous products"

    def test_element_balance_below_0_1_pct(self, name: str):
        """CHNO element balance must close within 0.1 % (atoms in = atoms out)."""
        c = COMPOUNDS[name]
        p = self._prods(name)
        err = _element_balance_error(p, c["formula"], c["mw"])
        assert err < 0.001, (
            f"{name}: element balance error {err * 100:.4f}% exceeds 0.1% threshold"
        )

    def test_mean_mw_gas_physical(self, name: str):
        """Mean MW of gas products must be between 10 and 60 g/mol."""
        p = self._prods(name)
        assert 10.0 < p.mean_mw_gas < 60.0, (
            f"{name}: mean_mw_gas = {p.mean_mw_gas:.2f} g/mol outside 10–60 g/mol"
        )


# ---------------------------------------------------------------------------
# Additional per-compound sanity tests
# ---------------------------------------------------------------------------

class TestTntGibbsSpecific:
    """TNT-specific Gibbs product checks (O-deficient; condensed C expected)."""

    def test_tnt_produces_condensed_carbon(self):
        """TNT OB = -74%: solid carbon must appear in detonation products."""
        c = COMPOUNDS["TNT"]
        p = predict_products_chno(
            formula=c["formula"], mw_g_mol=c["mw"],
            Q_kJ_g=c["Q_kJ_g"], rho_g_cm3=c["rho"], D_m_s=c["D_m_s"],
        )
        assert p.condensed.get("C", 0.0) > 0.0, (
            "TNT (OB = -74%) must produce solid carbon in Gibbs products"
        )

    def test_tnt_n2_present(self):
        """N₂ must appear as a product for TNT."""
        c = COMPOUNDS["TNT"]
        p = predict_products_chno(
            formula=c["formula"], mw_g_mol=c["mw"],
            Q_kJ_g=c["Q_kJ_g"], rho_g_cm3=c["rho"], D_m_s=c["D_m_s"],
        )
        assert p.gaseous.get("N2", 0.0) > 0.0, "N₂ must be present in TNT products"


class TestPetnGibbsSpecific:
    """PETN-specific Gibbs checks (O-excess; no condensed carbon expected)."""

    def test_petn_no_condensed_carbon(self):
        """PETN OB ≈ -10%: near-balanced; condensed C must be zero or negligible."""
        c = COMPOUNDS["PETN"]
        p = predict_products_chno(
            formula=c["formula"], mw_g_mol=c["mw"],
            Q_kJ_g=c["Q_kJ_g"], rho_g_cm3=c["rho"], D_m_s=c["D_m_s"],
        )
        assert p.condensed.get("C", 0.0) < 1e-6, (
            f"PETN: unexpected condensed C = {p.condensed.get('C', 0.0):.2e} mol/g"
        )

    def test_petn_t_cj_higher_than_tnt(self):
        """PETN (higher performance than TNT) must have T_CJ > TNT T_CJ."""
        def _t(name):
            c = COMPOUNDS[name]
            return predict_products_chno(
                formula=c["formula"], mw_g_mol=c["mw"],
                Q_kJ_g=c["Q_kJ_g"], rho_g_cm3=c["rho"], D_m_s=c["D_m_s"],
            ).t_cj_k
        assert _t("PETN") > _t("TNT"), "PETN T_CJ should exceed TNT T_CJ"


class TestCl20GibbsSpecific:
    """CL-20-specific Gibbs checks (highest-performance compound in the set)."""

    def test_cl20_t_cj_highest(self):
        """CL-20 must have the highest T_CJ of all five compounds."""
        def _t(name):
            c = COMPOUNDS[name]
            return predict_products_chno(
                formula=c["formula"], mw_g_mol=c["mw"],
                Q_kJ_g=c["Q_kJ_g"], rho_g_cm3=c["rho"], D_m_s=c["D_m_s"],
            ).t_cj_k
        cl20_t = _t("CL-20")
        for name in ["TNT", "RDX", "HMX", "PETN"]:
            assert cl20_t > _t(name), (
                f"CL-20 T_CJ ({cl20_t:.0f} K) should exceed {name} T_CJ"
            )

    def test_cl20_n2_dominant_nitrogen(self):
        """N₂ must be the dominant species in CL-20 products (N-rich formula)."""
        c = COMPOUNDS["CL-20"]
        p = predict_products_chno(
            formula=c["formula"], mw_g_mol=c["mw"],
            Q_kJ_g=c["Q_kJ_g"], rho_g_cm3=c["rho"], D_m_s=c["D_m_s"],
        )
        n2 = p.gaseous.get("N2", 0.0)
        total_gas = p.n_gas
        assert n2 / total_gas > 0.35, (
            f"CL-20: N₂ fraction {n2/total_gas:.2%} is unexpectedly low"
        )


# ---------------------------------------------------------------------------
# SR-fallback guard
# ---------------------------------------------------------------------------

class TestNoSrFallbackWithFullInputs:
    """When all required inputs are present, the Gibbs path must always be taken."""

    @pytest.mark.parametrize("name", COMPOUND_NAMES)
    def test_sr_fallback_not_triggered(self, name: str):
        """t_cj_k == 0 would indicate an unhandled solver exception caused SR fallback."""
        c = COMPOUNDS[name]
        p = predict_products_chno(
            formula=c["formula"], mw_g_mol=c["mw"],
            Q_kJ_g=c["Q_kJ_g"], rho_g_cm3=c["rho"], D_m_s=c["D_m_s"],
        )
        assert math.isfinite(p.t_cj_k), f"{name}: t_cj_k is not finite"
        assert p.t_cj_k != 0.0, (
            f"{name}: t_cj_k == 0 — Gibbs solver threw an exception and fell back "
            f"to SR rules silently. A regression in the NR/bisection code is likely."
        )
