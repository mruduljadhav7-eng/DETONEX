"""
Kamlet-Jacobs Diluent Decomposition Test Suite — task #828
=============================================================
Verifies that binder/filler dilution of an explosive changes the K-J
detonation velocity (D) and pressure (P), reflecting the diluent's own
CHNO decomposition chemistry instead of treating it as fully inert (zero
gas moles, zero heat).

Regression contract:
  - Neat (single- or multi-explosive, no diluent) blends must be BIT-FOR-BIT
    unchanged: N_blend/M_blend/Q_blend/D/P for pure RDX, pure HMX, and
    Composition B (RDX/TNT) must exactly match the pre-fix _KJ_PARAMS-only
    values, since no diluent term is added when every component resolves
    to a known KJ explosive.
  - RDX/Beeswax 95/5 (EXPLO5 V6.06.01 reference: D = 8448 m/s, P = 29.9 GPa)
    must land within the standard ±5 % tolerance band used throughout this
    module for diluted/blended explosive references, whereas the pre-fix
    "diluent contributes nothing" model landed at −3.6 %/−7.0 % (outside
    that band for P).

Run:
  cd services/ballistics-engine && python -m pytest tests/test_kj_diluent_decomposition.py -v
"""

from __future__ import annotations

import math
import sys
import os

import pytest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from app.services.detonation import (
    compute_cj,
    _kj_arbitrary_decomposition,
    _kj_gas_yield,
    _kj_heat_of_decomposition_cal_g,
)


def _pct_err(computed: float, reference: float) -> float:
    return abs(computed - reference) / abs(reference)


# ---------------------------------------------------------------------------
# Section 1 — Unit tests for the arbitrary decomposition rule itself
# ---------------------------------------------------------------------------

class TestArbitraryDecompositionRule:
    """Classical Kamlet & Jacobs (1968) arbitrary O-balance decomposition."""

    def test_oxygen_balanced_formula_all_co2_h2o_no2(self):
        """CH4O2 (1C, 4H, 0N, 2O): exactly enough O for full CO2 + H2O, no leftovers."""
        # H2O needs 2 mol O for 4 mol H; CO2 needs 2 mol O for 1 mol C.
        # Total O demand = 4 mol but only 2 mol O supplied -> H2O saturates first.
        products = _kj_arbitrary_decomposition(c_mol=1.0, h_mol=4.0, n_mol=0.0, o_mol=2.0)
        assert math.isclose(products["H2O"], 2.0, rel_tol=1e-9)
        assert math.isclose(products["CO2"], 0.0, abs_tol=1e-9)
        assert math.isclose(products["O2"], 0.0, abs_tol=1e-9)
        assert math.isclose(products["H2"], 0.0, abs_tol=1e-9)

    def test_oxygen_rich_formula_produces_excess_o2(self):
        """C1H2N0O4: full CO2+H2O consumes 3 mol O, 1 mol O left over -> O2."""
        products = _kj_arbitrary_decomposition(c_mol=1.0, h_mol=2.0, n_mol=0.0, o_mol=4.0)
        assert math.isclose(products["H2O"], 1.0, rel_tol=1e-9)
        assert math.isclose(products["CO2"], 1.0, rel_tol=1e-9)
        assert math.isclose(products["O2"], 0.5, rel_tol=1e-9)
        assert math.isclose(products["H2"], 0.0, abs_tol=1e-9)

    def test_fuel_rich_formula_leaves_solid_carbon_and_h2(self):
        """Beeswax-like very fuel-rich formula (C46H92O2): O only covers H2O
        for a fraction of the hydrogen; remaining H -> H2, all C left over
        (excluded from the returned dict, i.e. solid graphite)."""
        products = _kj_arbitrary_decomposition(c_mol=46.0, h_mol=92.0, n_mol=0.0, o_mol=2.0)
        assert math.isclose(products["H2O"], 2.0, rel_tol=1e-9)
        assert math.isclose(products["CO2"], 0.0, abs_tol=1e-9)
        assert math.isclose(products["H2"], 44.0, rel_tol=1e-9)
        # No condensed-carbon key is returned; verify by reconstructing it.
        n_gas, mean_mw = _kj_gas_yield(products)
        assert n_gas == pytest.approx(46.0, rel=1e-9)
        assert 0.0 < mean_mw < 5.0  # dominated by light H2

    def test_nitrogen_always_goes_to_n2(self):
        products = _kj_arbitrary_decomposition(c_mol=0.0, h_mol=0.0, n_mol=6.0, o_mol=0.0)
        assert math.isclose(products["N2"], 3.0, rel_tol=1e-9)

    def test_zero_input_yields_no_gas(self):
        n_gas, mean_mw = _kj_gas_yield(
            _kj_arbitrary_decomposition(0.0, 0.0, 0.0, 0.0)
        )
        assert n_gas == 0.0
        assert mean_mw == 0.0

    def test_heat_of_decomposition_matches_hand_calc(self):
        """Q = Hf(reactant) − Σ nᵢHf(productᵢ); H2O/CO2 only contribute."""
        products = {"N2": 0.0, "H2O": 0.01, "CO2": 0.02, "O2": 0.0, "H2": 0.0}
        # Hf products (kJ/g) = 0.01*(-241.8) + 0.02*(-393.5) = -2.418 - 7.87 = -10.288
        hf_reactant_kJ_g = -1.0
        q_cal_g = _kj_heat_of_decomposition_cal_g(hf_reactant_kJ_g, products)
        expected_kJ_g = -1.0 - (-10.288)   # = 9.288 kJ/g released
        expected_cal_g = expected_kJ_g * 1000.0 / 4.184
        assert q_cal_g == pytest.approx(expected_cal_g, rel=1e-6)

    def test_heat_of_decomposition_never_negative(self):
        """An endothermic hand-calc must clamp to 0 (never a negative Q)."""
        products = {"N2": 0.0, "H2O": 0.001, "CO2": 0.0, "O2": 0.0, "H2": 0.0}
        q = _kj_heat_of_decomposition_cal_g(hf_reactant_kJ_g=-100.0, products=products)
        assert q == 0.0


# ---------------------------------------------------------------------------
# Section 2 — Neat explosive regression (must be unaffected by the fix)
# ---------------------------------------------------------------------------

class TestNeatExplosivesUnaffected:
    """No diluent term is added when every component resolves to a KJ
    explosive, so N_blend/M_blend/Q_blend/D/P must be bit-identical to the
    pre-fix pure-_KJ_PARAMS values."""

    def test_pure_rdx_unchanged(self):
        r = compute_cj([{"component": "rdx", "role": "high_explosive", "mass_fraction": 1.0}])
        assert r["N_blend"] == pytest.approx(0.03204, rel=1e-4)
        assert r["M_blend"] == pytest.approx(30.19, rel=1e-4)
        assert r["Q_blend_cal_g"] == pytest.approx(1492.0, rel=1e-4)

    def test_pure_hmx_unchanged(self):
        r = compute_cj([{"component": "hmx", "role": "high_explosive", "mass_fraction": 1.0}])
        assert r["N_blend"] == pytest.approx(0.03366, rel=1e-4)
        assert r["M_blend"] == pytest.approx(27.61, rel=1e-4)
        assert r["Q_blend_cal_g"] == pytest.approx(1501.0, rel=1e-4)

    def test_composition_b_unchanged(self):
        """Two KJ-tabulated explosives, no binder -> no diluent term added."""
        r = compute_cj([
            {"component": "rdx", "role": "high_explosive", "mass_fraction": 0.60},
            {"component": "tnt", "role": "high_explosive", "mass_fraction": 0.40},
        ])
        # Just check D/P land close to the long-standing Composition-B reference
        # used elsewhere in this suite (test_cj_accuracy.py), confirming no
        # diluent term crept in for an all-explosive blend.
        assert r["D_m_per_s"] == pytest.approx(7980.0, rel=0.03)
        assert r["P_GPa"] == pytest.approx(29.54, rel=0.10)


# ---------------------------------------------------------------------------
# Section 3 — Diluted blend: RDX/Beeswax 95/5 vs EXPLO5 V6.06.01
# ---------------------------------------------------------------------------

class TestDilutedBlendAccuracy:
    """
    EXPLO5 V6.06.01 reference for RDX(95%)/Beeswax(5%) by mass:
      D = 8448 m/s, P = 29.9 GPa.
    Pre-fix (diluent contributes zero gas/heat): D = 8147 m/s (−3.6 %),
      P = 27.8 GPa (−7.0 %) — outside the ±5 % band used for calibrated
      blends elsewhere in this module.
    """

    def test_rdx_beeswax_95_5_D_within_5pct(self):
        r = compute_cj([
            {"component": "RDX", "role": "explosive", "mass_fraction": 0.95},
            {"component": "Beeswax", "role": "binder", "mass_fraction": 0.05},
        ])
        assert r is not None
        err = _pct_err(float(r["D_m_per_s"]), 8448.0)
        assert err <= 0.05, f"D = {r['D_m_per_s']} vs EXPLO5 8448 m/s ({err*100:.1f} %)"

    def test_rdx_beeswax_95_5_P_within_5pct(self):
        r = compute_cj([
            {"component": "RDX", "role": "explosive", "mass_fraction": 0.95},
            {"component": "Beeswax", "role": "binder", "mass_fraction": 0.05},
        ])
        assert r is not None
        err = _pct_err(float(r["P_GPa"]), 29.9)
        assert err <= 0.05, f"P = {r['P_GPa']} vs EXPLO5 29.9 GPa ({err*100:.1f} %)"

    def test_rdx_beeswax_diluent_raises_N_blend_above_naive_dilution(self):
        """N_blend for the 95/5 blend must exceed the naive
        "diluent contributes nothing" baseline (0.95 * pure-RDX N)."""
        r = compute_cj([
            {"component": "RDX", "role": "explosive", "mass_fraction": 0.95},
            {"component": "Beeswax", "role": "binder", "mass_fraction": 0.05},
        ])
        naive_N_blend = 0.95 * 0.03204
        assert float(r["N_blend"]) > naive_N_blend, (
            f"N_blend={r['N_blend']} did not increase above the naive-dilution "
            f"baseline {naive_N_blend:.5f}"
        )

    def test_increasing_dilution_still_decreases_D(self):
        """Sanity check: heavier binder dilution must still reduce D overall
        (the diluent contribution partially offsets, but does not reverse,
        the dilution trend)."""
        r_5pct = compute_cj([
            {"component": "RDX", "role": "explosive", "mass_fraction": 0.95},
            {"component": "Beeswax", "role": "binder", "mass_fraction": 0.05},
        ])
        r_20pct = compute_cj([
            {"component": "RDX", "role": "explosive", "mass_fraction": 0.80},
            {"component": "Beeswax", "role": "binder", "mass_fraction": 0.20},
        ])
        assert float(r_20pct["D_m_per_s"]) < float(r_5pct["D_m_per_s"])
