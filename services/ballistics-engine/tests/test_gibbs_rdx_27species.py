"""test_gibbs_rdx_27species.py — Validates the 19-species Gibbs pool expansion for RDX.

Task #721 expanded the BKW Gibbs species pool from ~16 to 19 species by:
  - Removing C2H2 (not in EXPLO5 BKWN pool)
  - Adding N2H4, CH3OH, H2O2, HCNO (with NASA-7 data and covolumes)
  - Adding OH, NH2 as BKW-corrected trace radicals in _compute_trace_radicals

Task #723 added N2H4 and CH3OH to _compute_trace_radicals as BKW-corrected
Kp post-processing species for Δn = −2 condensation reactions:
  N2 + 2H2 ⇌ N2H4   (dk = −352 → BKW-enhanced; capped at 1% of H2)
  CO + 2H2 ⇌ CH3OH  (dk = −222 → BKW-enhanced; capped at 1% of H2)

IMPORTANT KNOWN LIMITATION — RDX C(d) and CH2O2:
  EXPLO5 V6.06.01 shows C(d)=0.604 mol/mol and CH2O2=1.216 mol/mol for RDX at
  rho=1.80 g/cm3.  Our _allow_C_cond criterion (stoichiometric, no pressure
  correction) correctly gives C(d)=0 for RDX.  Without C(d), the CH2O2
  equilibration never runs and the H2O/CO/CO2 distribution differs
  substantially from EXPLO5.  This is a known limitation requiring a future
  pressure-corrected condensed-C activity model (Murnaghan EOS for diamond).

  As a result, the gas-only RDX equilibrium at T_CJ≈4323 K gives:
    N2≈3.0, H2O≈2.96, CO≈2.96, CO2≈0.04 mol/mol
  rather than EXPLO5's 1.68/0.45/0.72.  All species are thermodynamically
  correct given zero condensed carbon.

  For N2H4 and CH3OH: EXPLO5 gives 1.05e-4 and 1.04e-4 mol/mol at T=3737 K
  (with C(d)).  Without C(d) we run at 4323 K; the 1%-of-H2 saturation cap
  gives ~4e-4 mol/mol for both (within a factor of 4 of EXPLO5).

What these tests validate:
  1. T_CJ in the expected range for a CHNO primary explosive
  2. N2 close to stoichiometric (3 mol/mol for RDX)
  3. Element (C, H, N, O) balance preserved after Gibbs + trace radicals
  4. New pool species appear where thermodynamically expected:
       HCNO, H2O2 non-zero (Gibbs pool contribution)
  5. BKW fugacity correction correctly suppresses OH at CJ pressure
  6. NH2 absent when NH3=0 (thermodynamically correct at 4323 K)
  7. N2H4 and CH3OH non-zero, within factor 100 of EXPLO5 reference
  8. N, H radicals computed and non-zero
  9. Solver convergence flag is True
"""

import sys
import math
import pytest
sys.path.insert(0, ".")

from app.services.bkw_eos import predict_products_chno

# ── RDX reference conditions ──────────────────────────────────────────────────
# C3H6N6O6, TMD = 1.80 g/cm³.
# Using the EXPLO5 calibration D = 8750 m/s and Q_det from Hf literature.
RDX_FORMULA = {"C": 3, "H": 6, "N": 6, "O": 6}
RDX_MW      = 222.12          # g/mol
RDX_RHO     = 1.80            # g/cm³
RDX_Q       = 1186 * 4.184e-3 # kJ/g (Dobratz 1985 Q_det in cal/g → kJ/g)
RDX_D       = 8750.0          # m/s

@pytest.fixture(scope="module")
def rdx_prods():
    """Compute once and share across all tests in this module."""
    p = predict_products_chno(
        RDX_FORMULA, RDX_MW,
        Q_kJ_g=RDX_Q, rho_g_cm3=RDX_RHO, D_m_s=RDX_D,
    )
    return p


# ── Helpers ───────────────────────────────────────────────────────────────────
def mol_mol(prods, sp: str) -> float:
    """Return mol/mol of RDX for species sp (0 if absent)."""
    return prods.gaseous.get(sp, 0.0) * RDX_MW


# ── 1. T_CJ plausibility ─────────────────────────────────────────────────────
def test_tcj_in_range(rdx_prods):
    """T_CJ for RDX should be in [3500, 5500] K."""
    T = rdx_prods.t_cj_k
    assert 3500 <= T <= 5500, f"T_CJ = {T:.1f} K outside expected [3500, 5500] K"


# ── 2. Solver converged ───────────────────────────────────────────────────────
def test_solver_converged(rdx_prods):
    assert getattr(rdx_prods, "solver_converged", True), \
        "Gibbs solver did not converge — NR or T-bisection exhausted budget"


# ── 3. N2 close to stoichiometric ────────────────────────────────────────────
def test_n2_stoichiometric(rdx_prods):
    """RDX has 6 N atoms → N2 ≈ 3 mol/mol (within 2%)."""
    n2 = mol_mol(rdx_prods, "N2")
    assert abs(n2 - 3.0) / 3.0 <= 0.02, f"N2 = {n2:.4f} mol/mol; expected ~3.0"


# ── 4. Element balances ───────────────────────────────────────────────────────
def test_element_balance_nitrogen(rdx_prods):
    """All N atoms must be accounted for in gaseous products (6 N per RDX)."""
    _N_CONTENT = {
        "N2": 2, "N2O": 2, "NH3": 1, "NO": 1, "N": 1,
        "N2H4": 2, "NH2": 1, "HCNO": 1,
    }
    n_total = sum(mol_mol(rdx_prods, sp) * cnt for sp, cnt in _N_CONTENT.items())
    # 6 N atoms per RDX; allow ±2% tolerance
    assert abs(n_total - 6.0) / 6.0 <= 0.02, \
        f"Nitrogen balance = {n_total:.4f} N-atoms (expected 6.0)"


def test_element_balance_carbon(rdx_prods):
    """All C atoms must be accounted for (3 C per RDX)."""
    _C_CONTENT = {
        "CO": 1, "CO2": 1, "CH4": 1, "CH2O2": 1,
        "CH3OH": 1, "HCNO": 1, "HCN": 1,
    }
    c_gas = sum(mol_mol(rdx_prods, sp) * cnt for sp, cnt in _C_CONTENT.items())
    c_cond = rdx_prods.condensed.get("C", 0.0) * RDX_MW
    c_total = c_gas + c_cond
    assert abs(c_total - 3.0) / 3.0 <= 0.02, \
        f"Carbon balance = {c_total:.4f} C-atoms (expected 3.0)"


def test_element_balance_hydrogen(rdx_prods):
    """All H atoms must be accounted for (6 H per RDX)."""
    _H_CONTENT = {
        "H2O": 2, "H2": 2, "H": 1, "OH": 1, "NH3": 3, "NH2": 2,
        "CH2O2": 2, "CH4": 4, "CH3OH": 4, "N2H4": 4, "H2O2": 2, "HCNO": 1,
    }
    h_total = sum(mol_mol(rdx_prods, sp) * cnt for sp, cnt in _H_CONTENT.items())
    assert abs(h_total - 6.0) / 6.0 <= 0.02, \
        f"Hydrogen balance = {h_total:.4f} H-atoms (expected 6.0)"


# ── 5. New pool species appear ────────────────────────────────────────────────
def test_hcno_nonzero(rdx_prods):
    """HCNO is a new pool species (Task #721); it should appear at trace level."""
    hcno = mol_mol(rdx_prods, "HCNO")
    assert hcno > 0.0, "HCNO = 0; expected a trace amount from expanded pool"


def test_h2o2_nonzero(rdx_prods):
    """H2O2 is a new pool species (Task #721); it should appear at trace level."""
    h2o2 = mol_mol(rdx_prods, "H2O2")
    assert h2o2 > 0.0, "H2O2 = 0; expected a trace amount from expanded pool"


# ── 6. BKW fugacity correction suppresses OH ─────────────────────────────────
def test_oh_suppressed_by_bkw(rdx_prods):
    """OH at CJ pressure must be << 1e-3 mol/mol due to BKW fugacity correction.

    Without BKW correction, ideal-gas Kp at 4323 K gives OH > 0.14 mol/mol
    (hitting the 5%-of-H2O clamp), which inflates entropy by >5%.  The BKW
    correction (exp(-348/Kbar * f(x))) reduces OH to essentially zero.
    """
    oh = mol_mol(rdx_prods, "OH")
    assert oh < 1e-3, \
        f"OH = {oh:.4e} mol/mol; BKW fugacity correction not working (should be < 1e-3)"


# ── 7. NH2 absent (NH3 = 0 at 4323 K) ────────────────────────────────────────
def test_nh2_absent_when_nh3_zero(rdx_prods):
    """NH3 is thermodynamically unstable at 4323 K; NH2 trace is computed from
    NH3 via Kp.  When NH3=0, NH2 should also be zero."""
    nh3 = mol_mol(rdx_prods, "NH3")
    nh2 = mol_mol(rdx_prods, "NH2")
    if nh3 < 1e-6:
        assert nh2 < 1e-6, \
            f"NH2 = {nh2:.3e} mol/mol despite NH3 = {nh3:.3e}; inconsistency in trace radical calculation"


# ── 8. N2H4 and CH3OH: BKW-corrected Kp post-processing (Task #723) ─────────
# EXPLO5 V6.06.01 references for RDX at rho=1.80 g/cm³:
#   N2H4  = 1.046e-4 mol/mol  (computed at T=3737 K with C(d) present)
#   CH3OH = 1.035e-4 mol/mol  (computed at T=3737 K with C(d) present)
# Without C(d) (Task #722) our T_CJ = 4323 K; the 1%-of-H₂ saturation clamp
# gives ~4e-4 mol/mol for both — within a factor of 4 of EXPLO5.
# The test checks for non-zero presence and a factor-of-100 window.
@pytest.mark.parametrize("sp,ref_mol_mol", [
    ("N2H4",  1.046e-4),   # EXPLO5 V6.06.01, RDX rho=1.80 g/cm³
    ("CH3OH", 1.035e-4),   # EXPLO5 V6.06.01, RDX rho=1.80 g/cm³
])
def test_minor_stable_species_present(sp, ref_mol_mol, rdx_prods):
    """N2H4 and CH3OH appear via BKW-corrected Kp post-processing.

    The Δn = −2 condensation reactions (N2+2H2→N2H4, CO+2H2→CH3OH) are
    fully driven at CJ pressure; concentrations are capped at 1% of x_H2.
    Without C(d) the cap is always active, giving values ~4× EXPLO5 (acceptable
    within the factor-of-100 validation window).
    """
    got = mol_mol(rdx_prods, sp)
    assert got > 0.0, f"{sp}: expected > 0 mol/mol from BKW post-processing; got {got:.2e}"
    ratio = got / ref_mol_mol
    assert 0.01 <= ratio <= 100.0, (
        f"{sp}: {got:.3e} mol/mol is {ratio:.1f}× EXPLO5 ref {ref_mol_mol:.2e} "
        "— outside factor-of-100 window; check _compute_trace_radicals N2H4/CH3OH block"
    )


# ── 9. N and H radicals present ──────────────────────────────────────────────
def test_n_radical_present(rdx_prods):
    """N radical should be non-zero at T_CJ ≈ 4323 K."""
    n_rad = mol_mol(rdx_prods, "N")
    assert n_rad > 0.0, "N radical absent — check _compute_trace_radicals N path"


def test_h_radical_present(rdx_prods):
    """H radical should be non-zero at T_CJ ≈ 4323 K."""
    h_rad = mol_mol(rdx_prods, "H")
    assert h_rad > 0.0, "H radical absent — check _compute_trace_radicals H path"


# ── 10. V_CJ stored (abs-enthalpy path) ─────────────────────────────────────
def test_v_cj_stored(rdx_prods):
    """v_cj_cm3_g must be set for the absolute-enthalpy (Hf-known) path used
    here.  It is needed by the BKW trace-radical correction and E_c calculation."""
    v = getattr(rdx_prods, "v_cj_cm3_g", 0.0)
    assert v > 0.1, \
        f"v_cj_cm3_g = {v}; expected > 0.1 cm³/g for RDX at rho=1.80 g/cm³"


# ── 11. Known limitation: C(d) and CH2O2 for RDX ────────────────────────────
def test_no_condensed_carbon_gas_only_equilibrium(rdx_prods):
    """Verify that the gas-only equilibrium (no C(d)) is in effect for RDX.

    RDX is at the stoichiometric boundary (OB = 0): the current solver uses a
    stoichiometric criterion for C condensation that gives C(d) = 0 for RDX.
    This is a known limitation: EXPLO5 V6.06.01 shows C(d) = 0.604 mol/mol
    due to a pressure-corrected Murnaghan activity model for diamond.

    This test documents the limitation — it should PASS with C(d) = 0 now
    and be updated when the condensed-C activity model is implemented.
    """
    c_cond = rdx_prods.condensed.get("C", 0.0) * RDX_MW
    assert c_cond == 0.0, \
        ("C(d) is now non-zero — the condensed-C model may have changed. "
         "Update this test to validate the C(d) distribution against EXPLO5.")
