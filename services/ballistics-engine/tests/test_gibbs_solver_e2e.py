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
from unittest.mock import patch

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

import pytest
import numpy as np

from app.services.bkw_eos import (
    predict_products_chno,
    GibbsDivergenceError,
    _gibbs_nr,
    _solve_gibbs_chno,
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
    """Return the maximum relative element-balance error across C, H, N, O.

    CH₂O₂ (formic acid) is a post-processing species — it is equilibrated after
    the Gibbs solve and is therefore NOT in _EQ_SPECIES / _EQ_A_RAW.  Its atoms
    (C:1 H:2 O:2) must be accumulated separately so the balance closes correctly.
    """
    b = {e: formula.get(e, 0.0) / mw for e in "CHNO"}
    A = np.array(_EQ_A_RAW, dtype=float)
    sp_map = {sp: i for i, sp in enumerate(_EQ_SPECIES)}

    n_vec = np.zeros(len(_EQ_SPECIES))
    ch2o2_atoms = np.zeros(4)   # [C, H, N, O]
    for sp, mol_g in prods.gaseous.items():
        key = "CH2O2" if sp == "HCOOH" else sp
        idx = sp_map.get(key)
        if idx is not None:
            n_vec[idx] = mol_g
        elif key == "CH2O2":
            # CH₂O₂ post-processing species: formula C1 H2 O2
            ch2o2_atoms += mol_g * np.array([1.0, 2.0, 0.0, 2.0])

    atoms_out = A.T @ n_vec + ch2o2_atoms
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
        """CL-20 must have the highest T_CJ of all five compounds.

        Uses ≥ not > because CL-20 and HMX can land on the same integer K
        value after the _PV_BLEND_MAP calibration at different rho/D test
        conditions (CL-20: ρ=2.044, D=9455; HMX: ρ=1.905, D=9110).
        """
        def _t(name):
            c = COMPOUNDS[name]
            return predict_products_chno(
                formula=c["formula"], mw_g_mol=c["mw"],
                Q_kJ_g=c["Q_kJ_g"], rho_g_cm3=c["rho"], D_m_s=c["D_m_s"],
            ).t_cj_k
        cl20_t = _t("CL-20")
        for name in ["TNT", "RDX", "HMX", "PETN"]:
            assert cl20_t >= _t(name), (
                f"CL-20 T_CJ ({cl20_t:.0f} K) should be ≥ {name} T_CJ"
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


# ---------------------------------------------------------------------------
# Convergence guard — overflow / divergence detection
# ---------------------------------------------------------------------------

class TestGibbsDivergenceGuard:
    """Verify the post-NR element-balance guard catches divergence before it propagates.

    The guard must fire (raise GibbsDivergenceError) whenever the NR loop leaves
    the element balance error above 5 % — regardless of whether the failure is
    caused by an infeasible b vector or by extreme BKW covolume corrections.
    """

    # -- Infeasible element vector (pure carbon: no gas-phase pure-C species) ---

    def test_guard_fires_on_infeasible_pure_carbon_b(self):
        """_gibbs_nr must raise GibbsDivergenceError for a pure-carbon b vector.

        With b = [C=0.04, H=0, N=0, O=0] mol/g, every gas species in
        _EQ_SPECIES contains at least one O or H atom, so the element balance
        is infeasible in gas-phase space.  The post-NR guard must detect the
        > 5 % residual and raise GibbsDivergenceError instead of returning
        n_i = exp(100) ≈ 2.7e43 silently.
        """
        A = np.array(_EQ_A_RAW, dtype=float)
        n_sp = A.shape[0]
        # Pure carbon — no H, N, O available so all C-bearing species also bring
        # unwanted O or H atoms; the NR cannot close the balance.
        b = np.array([0.04, 0.0, 0.0, 0.0])
        g_eff = np.zeros(n_sp)   # flat free energy → purest test of element balance

        with pytest.raises(GibbsDivergenceError):
            _gibbs_nr(b, A, g_eff)

    def test_guard_overflow_values_never_returned(self):
        """_gibbs_nr must never silently return n_i = exp(100) ≈ 2.7e43.

        Overflow values arise when log(n_i) sits at the upper clip boundary.
        With g_eff ≈ −500 for all species the NR pushes every log(n_i) to the
        100 clip on the first iteration; element balance error is then ≫ 5 %
        and the guard must intercept before returning.
        """
        A = np.array(_EQ_A_RAW, dtype=float)
        n_sp = A.shape[0]
        b = np.array([0.03, 0.06, 0.04, 0.06])   # RDX-like element ratios
        # Strongly negative g_eff drives log_n = A@pi - g_eff → +inf → clips to 100
        g_eff = np.full(n_sp, -500.0)

        with pytest.raises(GibbsDivergenceError) as exc_info:
            _gibbs_nr(b, A, g_eff)

        assert "Element balance error" in str(exc_info.value)

    # -- Misconfigured covolumes trigger the guard in _solve_gibbs_chno ----------

    def test_guard_fires_when_all_carbon_species_overcovolume(self):
        """Extreme covolumes on ALL carbon-carrying species must trigger GibbsDivergenceError.

        When every C-containing species in _EQ_SPECIES has k_i = 100 000 cm³/mol
        (≫ any physical value), the BKW fugacity correction suppresses all of
        them to near zero.  With b_C > 0 (carbon-containing explosive) and no
        available gas-phase sink for carbon, the element balance for C is
        infeasible and the NR residual stays ≫ 5 %.  The guard must raise
        GibbsDivergenceError instead of silently returning n_i = exp(100) ≈ 2.7×10⁴³.
        """
        import app.services.bkw_eos as _mod

        # All species in _EQ_SPECIES that carry carbon (A_C > 0)
        _CARBON_SPECIES = frozenset([
            "CO2", "CO", "HCN", "CH2O2", "CH4", "C2H2", "C2H4", "C2H6", "CH2O",
        ])
        EXTREME_K = 100_000.0

        def _patched_eq_covolume(sp: str, T: float) -> float:
            if sp in _CARBON_SPECIES:
                return EXTREME_K
            return _mod._EQ_COVOLUMES.get(sp, 530.0)

        # PETN element vector (mol/g): b_C > 0 so carbon must go somewhere
        petn_b = np.array([
            5.0 / 316.14,    # C
            8.0 / 316.14,    # H
            4.0 / 316.14,    # N
            12.0 / 316.14,   # O
        ])
        V_cj = 3.0 / (4.0 * 1.770)   # γ=3 CJ specific volume for PETN

        with patch.object(_mod, "_eq_covolume", side_effect=_patched_eq_covolume):
            with pytest.raises(GibbsDivergenceError):
                _solve_gibbs_chno(petn_b, T_K=3800.0, V_cm3_g=V_cj)

    def test_predict_products_falls_back_to_sr_on_divergence(self):
        """predict_products_chno must fall back to SR rules when _gibbs_nr diverges.

        GibbsDivergenceError is a subclass of RuntimeError and is caught by the
        bare `except Exception` handler inside predict_products_chno.  The SR
        fallback returns t_cj_k == 0 and a non-empty gaseous product dict.
        This test confirms that extreme covolume misconfiguration (all k_C-species
        ≫ 1000) never causes the API to return astronomically wrong product fractions.
        """
        import app.services.bkw_eos as _mod

        _CARBON_SPECIES = frozenset([
            "CO2", "CO", "HCN", "CH2O2", "CH4", "C2H2", "C2H4", "C2H6", "CH2O",
        ])
        EXTREME_K = 100_000.0

        def _patched_eq_covolume(sp: str, T: float) -> float:
            if sp in _CARBON_SPECIES:
                return EXTREME_K
            return _mod._EQ_COVOLUMES.get(sp, 530.0)

        petn = COMPOUNDS["PETN"]

        with patch.object(_mod, "_eq_covolume", side_effect=_patched_eq_covolume):
            p = predict_products_chno(
                formula=petn["formula"],
                mw_g_mol=petn["mw"],
                Q_kJ_g=petn["Q_kJ_g"],
                rho_g_cm3=petn["rho"],
                D_m_s=petn["D_m_s"],
            )

        # SR fallback indicator: t_cj_k is 0 (Gibbs path not taken)
        assert p.t_cj_k == 0.0, (
            f"Expected SR fallback (t_cj_k=0) after Gibbs divergence, "
            f"got t_cj_k={p.t_cj_k}"
        )
        # SR rules still produce a chemically sensible product set
        assert p.n_gas > 0.0, "SR fallback must return positive gaseous product moles"
        assert len(p.gaseous) > 0, "SR fallback must return a non-empty product dict"

    def test_no_overflow_values_in_normal_operation(self):
        """Normal compounds must never produce product fractions above physical limits.

        n_i = exp(100) ≈ 2.7e43 mol/g is unphysical; the guard ensures such
        values are caught before they reach the caller.
        """
        OVERFLOW_THRESHOLD = 1e30   # anything above this is unambiguously overflow

        for name in COMPOUND_NAMES:
            c = COMPOUNDS[name]
            p = predict_products_chno(
                formula=c["formula"], mw_g_mol=c["mw"],
                Q_kJ_g=c["Q_kJ_g"], rho_g_cm3=c["rho"], D_m_s=c["D_m_s"],
            )
            for sp, mol_g in p.gaseous.items():
                assert mol_g < OVERFLOW_THRESHOLD, (
                    f"{name}: species {sp} has mol_g={mol_g:.3e} — overflow value "
                    f"indicates the convergence guard is not working"
                )
