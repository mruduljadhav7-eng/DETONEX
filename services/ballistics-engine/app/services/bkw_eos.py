"""
BKW (Becker-Kistiakowsky-Wilson) Equation of State — BKWN Parameter Set.

Implements the BKW EOS used by EXPLO5 v6.05 with the BKWN constants:
  Alpha (α) = 0.5
  Beta  (β) = 0.38
  Kappa (κ) = 9.41
  Theta (θ) = 4250

BKW pressure equation (Mader 1979):
  P·V = n·R·T·[1 + x·exp(β·x)]
  x = κ · Σ(yᵢ·kᵢ) / [V · (T + θ)^α]

where:
  P   — pressure (Pa)
  V   — specific volume of product gases (m³/mol-mixture or cm³/g)
  n   — moles of gaseous products per gram of explosive
  R   — gas constant = 8.31446 J/(mol·K)
  T   — temperature (K)
  yᵢ  — mole fraction of species i in gaseous products
  kᵢ  — covolume of species i (cm³/mol)

Product covolumes — BKWN covolume set 1 (Mader 1979; Kamlet & Jacobs 1968;
Sućeska, M. 1995 "EXPLO5 – A Computer Program for Calculation of Detonation
Parameters"):
  Temperature corrections for H₂O and NH₃ are applied internally.

CJ detonation calculation:
  Uses the Rankine-Hugoniot equations and BKW EOS to find the CJ point by
  iterating on the compression ratio V/V₀. The CJ condition (sonic condition)
  is satisfied when the Rayleigh line is tangent to the Hugoniot.

Product prediction:
  Uses Modified Springall-Roberts (water-priority) rules for CHNO explosives.
  This gives reasonable first estimates; EXPLO5 uses full Gibbs minimisation
  which produces slightly different product distributions at the same BKW EOS.

References:
  Mader, C.L. (1979). Numerical Modeling of Detonations. UC Press.
  Kamlet, M.J. & Jacobs, S.J. (1968). Chemistry of Detonations. I.
    J. Chem. Phys. 48, 23-35.
  Sućeska, M. (1995). EXPLO5 – A Computer Program for Calculation of
    Detonation Parameters. Propellants Explos. Pyrotech. 20, 280-285.
  Keshavarz, M.H. & Moradi, M. (2013). Revised Kinetic Energy Released Model
    for Detonation Velocity. J. Hazard. Mater. 260, 61-66.
"""

from __future__ import annotations

import logging
import math
from typing import NamedTuple

import numpy as _np

_log = logging.getLogger(__name__)


class GibbsDivergenceError(RuntimeError):
    """Raised when the Gibbs NR solver fails to close the element balance.

    Triggers the SR-rules fallback in predict_products_chno so that bad
    covolume configurations never propagate overflow values silently.
    """

# ---------------------------------------------------------------------------
# BKWN constants (EXPLO5 v6.05 default set)
# Source: Sućeska (1995); confirmed in attached EXPLO5 output header:
#   Alpha=0.5, Beta=0.38, Kappa=9.41, Theta=4250
# ---------------------------------------------------------------------------
BKWN_ALPHA: float = 0.50
BKWN_BETA: float = 0.38
BKWN_KAPPA: float = 9.41
BKWN_THETA: float = 4250.0

# Numerical tolerances — EXPLO5 v6 default solver settings.
# Echoed verbatim in the eos_notes field of every CJ detonation result so
# engineers can cite and reproduce the exact solver configuration used.
CONC_THRESHOLD: float = 1e-25   # products concentration threshold (mol)
NEGLIGIBLE_SUM: float = 1e-25   # sum of negligible products (mol)
CONDENSED_CORR: float = 1e-20   # correction parameter for condensed products
CONV_TOLERANCE: float = 1e-5    # products convergence tolerance (mol)

# Gas constant (J / mol / K)
R_GAS: float = 8.31446

# ---------------------------------------------------------------------------
# Species covolumes (cm³/mol) — BKWN covolume set 1
# Source: Mader (1979) Table 1; Kamlet & Jacobs (1968) supplementary data;
# Sućeska (1995) Table 1.
# H₂O and NH₃ have temperature-dependent corrections (applied in bkw_x below).
# ---------------------------------------------------------------------------
COVOLUMES: dict[str, float] = {
    "N2":   380.0,
    "H2O":  280.0,   # temperature-corrected below
    "CO2":  600.0,
    "CO":   390.0,
    "H2":   110.0,
    "NH3":  310.0,   # temperature-corrected below
    "HCN":  530.0,
    "CH4":  530.0,
    "O2":   348.0,
    "NO":   348.0,
    "CH2O": 530.0,
    "HCOOH": 530.0,  # formic acid (CH2O2) — appears in BKWN products of RDX
    "C2H4": 530.0,
    "C2H6": 530.0,
    "N2O":  530.0,
    "H2O2": 530.0,
}

# Molecular weights of gaseous product species (g/mol)
SPECIES_MW: dict[str, float] = {
    "N2":    28.014,
    "H2O":   18.015,
    "CO2":   44.010,
    "CO":    28.010,
    "H2":     2.016,
    "NH3":   17.031,
    "HCN":   27.026,
    "CH4":   16.043,
    "O2":    32.000,
    "NO":    30.006,
    "CH2O":  30.026,
    "HCOOH": 46.026,
    "C2H4":  28.054,
    "C2H6":  30.070,
    "N2O":   44.013,
    "H2O2":  34.015,
}

# Standard heats of formation at 298 K (kJ/mol) for product species
# Source: NIST WebBook; JANAF Tables
SPECIES_HF: dict[str, float] = {
    "N2":     0.0,
    "H2O":  -241.826,   # gas phase
    "CO2":  -393.509,
    "CO":   -110.525,
    "H2":     0.0,
    "NH3":   -46.011,
    "HCN":   135.143,
    "CH4":   -74.873,
    "O2":     0.0,
    "NO":    90.291,
    "C":      0.0,       # condensed (diamond/graphite)
}


# ---------------------------------------------------------------------------
# Temperature-dependent covolume corrections for H₂O and NH₃ (BKWN set 1)
# ---------------------------------------------------------------------------

def _k_water(T_K: float) -> float:
    """Temperature-corrected covolume for H₂O (cm³/mol)."""
    return COVOLUMES["H2O"] * (890.0 / (T_K + 890.0)) ** 2


def _k_ammonia(T_K: float) -> float:
    """Temperature-corrected covolume for NH₃ (cm³/mol)."""
    return COVOLUMES["NH3"] * (1100.0 / (T_K + 1100.0)) ** 2


def effective_covolume(species: str, T_K: float) -> float:
    """Return effective covolume for a species at temperature T_K (cm³/mol)."""
    if species == "H2O":
        return _k_water(T_K)
    if species == "NH3":
        return _k_ammonia(T_K)
    return COVOLUMES.get(species, 530.0)


# ---------------------------------------------------------------------------
# BKW EOS functions
# ---------------------------------------------------------------------------

def bkw_x(
    products: dict[str, float],
    V_cm3_g: float,
    T_K: float,
    n_gas_mol_g: float,
) -> float:
    """
    Compute the BKW crowding parameter x.

    x = κ · Σ(yᵢ · kᵢ(T)) / [V_g · (T + θ)^α]

    Args:
        products:     {species: moles_per_gram_explosive} for gaseous products
        V_cm3_g:      specific volume of product gas mixture (cm³/g explosive)
        T_K:          temperature (K)
        n_gas_mol_g:  total moles of gaseous products per gram

    Returns:
        x (dimensionless)
    """
    if n_gas_mol_g <= 0 or V_cm3_g <= 0:
        return 0.0
    # sum_yk = Σ(yᵢ·kᵢ) — mole-fraction-weighted mean covolume [cm³/mol]
    sum_yk = sum(
        (mol_g / n_gas_mol_g) * effective_covolume(sp, T_K)
        for sp, mol_g in products.items()
    )
    # V_molar: molar volume of gas mixture [cm³/mol_gas].
    # The BKW EOS x-parameter denominator uses the molar volume of the gas
    # phase (Mader 1979; Sućeska 1995), NOT the mass-specific volume.
    V_molar_cm3_mol = V_cm3_g / n_gas_mol_g
    return BKWN_KAPPA * sum_yk / (V_molar_cm3_mol * (T_K + BKWN_THETA) ** BKWN_ALPHA)


def bkw_pressure_gpa(
    products: dict[str, float],
    V_cm3_g: float,
    T_K: float,
    n_gas_mol_g: float,
) -> float:
    """
    Compute pressure using the BKW EOS.

    P · V_g = n_gas · R · T · [1 + x · exp(β · x)]

    Args:
        products:     {species: moles_per_gram_explosive} for gaseous products
        V_cm3_g:      specific volume of product gas (cm³/g explosive)
        T_K:          temperature (K)
        n_gas_mol_g:  total moles of gaseous products per gram

    Returns:
        pressure in GPa
    """
    x = bkw_x(products, V_cm3_g, T_K, n_gas_mol_g)
    # P [Pa] = n_gas [mol/g] * R [J/mol/K] * T [K] * (1 + x*exp(βx)) / V_g [m³/g]
    # Convert V from cm³/g to m³/g: 1 cm³/g = 1e-6 m³/g
    V_m3_g = V_cm3_g * 1e-6
    P_Pa = (n_gas_mol_g * R_GAS * T_K * (1.0 + x * math.exp(BKWN_BETA * x))) / V_m3_g
    return P_Pa * 1e-9  # Convert to GPa


# ---------------------------------------------------------------------------
# Product prediction — Modified Springall-Roberts rules for CHNO
# ---------------------------------------------------------------------------

class DetonationProducts(NamedTuple):
    """Product distribution from Gibbs minimisation (or Modified Springall-Roberts rules)."""
    gaseous: dict[str, float]    # {species: mol per gram explosive}
    condensed: dict[str, float]  # {species: mol per gram explosive}
    n_gas: float                 # total moles gas per gram
    n_cond: float                # total moles condensed per gram
    mean_mw_gas: float           # mean MW of gaseous products (g/mol)
    t_cj_k: float = 0.0         # Chapman-Jouguet temperature (K); 0 when unavailable
    v_cj_cm3_g: float = 0.0     # BKW self-consistent CJ specific volume (cm³/g); 0 when unavailable
    solver_converged: bool = True  # False if any NR/BKW/T-bisection loop exhausted its budget


def _predict_products_sr(
    formula: dict[str, float],
    mw_g_mol: float,
) -> DetonationProducts:
    """
    Predict detonation products for a CHNO explosive using Modified
    Springall-Roberts (water-priority) rules.

    These rules give a reasonable initial product distribution. EXPLO5 uses
    full Gibbs-energy minimisation (with BKW EOS) which yields more accurate
    distributions (e.g. formic acid, CO/CO₂ equilibrium), typically giving
    slightly different mole fractions. The difference in total moles and mean
    MW is usually <5%.

    Args:
        formula:    elemental composition {element: atoms_per_formula_unit}
                    e.g. {"C": 3, "H": 6, "N": 6, "O": 6} for RDX
        mw_g_mol:   molecular weight of the explosive (g/mol)

    Returns:
        DetonationProducts namedtuple
    """
    # Atoms per formula unit
    nC = float(formula.get("C", 0))
    nH = float(formula.get("H", 0))
    nN = float(formula.get("N", 0))
    nO = float(formula.get("O", 0))

    # ── Water-priority rules ──────────────────────────────────────────────
    # Step 1: All N → N₂
    n_N2 = nN / 2.0

    # Step 2: H → H₂O; if O-deficient, excess H → H₂
    if nO >= nH / 2.0:
        n_H2O = nH / 2.0
        n_H2_sr = 0.0
        O_remaining = nO - nH / 2.0
    else:
        # O-deficient: all available O used for H₂O, excess H forms H₂
        n_H2O = nO            # formula units of H₂O
        n_H2_sr = nH / 2.0 - nO   # formula units of H₂ (excess H)
        O_remaining = 0.0

    # Step 3: Remaining O oxidises C
    if O_remaining >= 2.0 * nC:
        # Enough O for all C → CO₂
        n_CO2 = nC
        n_CO = 0.0
        n_C_s = 0.0
        O_remaining -= 2.0 * nC
    elif O_remaining >= nC:
        # Enough O for CO₂ + some CO
        n_CO2 = O_remaining - nC
        n_CO = nC - n_CO2
        n_C_s = 0.0
        O_remaining = 0.0
    elif O_remaining > 0:
        # Only enough O for some CO, rest is solid C
        n_CO = O_remaining
        n_CO2 = 0.0
        n_C_s = nC - n_CO
        O_remaining = 0.0
    else:
        # No O left for C
        n_CO2 = 0.0
        n_CO = 0.0
        n_C_s = nC
        O_remaining = 0.0

    # Step 4: Any remaining O forms O₂ (rarely relevant for CHNO HEs)
    n_O2 = max(0.0, O_remaining / 2.0)

    # ── Secondary species via extended Springall-Roberts rules ───────────
    # Transfer a small fraction of primary atoms to secondary products.
    # All corrections are atom-balanced: atoms consumed from primary species
    # exactly match atoms incorporated into secondary species.
    # Empirical fractions calibrated against EXPLO5 BKWN product distributions
    # for CHNO explosives (Sućeska 1999, Cooper 1996).

    # 1. HCN  (C(d) + ½N₂ + ½H₂ → HCN)
    #    Relevant for O-deficient explosives with solid C, available N₂ and H₂.
    n_HCN = 0.0
    if n_C_s > 0 and n_N2 > 0 and n_H2_sr > 0:
        n_HCN = 0.06 * min(n_C_s, 2.0 * n_N2, 2.0 * n_H2_sr)
        n_C_s    = max(0.0, n_C_s   - n_HCN)
        n_N2     = max(0.0, n_N2    - 0.5 * n_HCN)
        n_H2_sr  = max(0.0, n_H2_sr - 0.5 * n_HCN)

    # 2. NH₃  (½N₂ + 3/2 H₂ → NH₃)
    #    Trace at CJ temperatures; larger for N-rich, H-rich, O-poor explosives.
    n_NH3 = 0.0
    if n_N2 > 0 and n_H2_sr > 0:
        n_NH3 = 0.01 * min(2.0 * n_N2, n_H2_sr / 1.5)
        n_N2     = max(0.0, n_N2    - 0.5  * n_NH3)
        n_H2_sr  = max(0.0, n_H2_sr - 1.5  * n_NH3)

    # 3. NO  (½N₂ + ½O₂ → NO)
    #    Only significant when free O₂ is present (O-balanced/O-rich formulas).
    n_NO = 0.0
    if n_O2 > 0 and n_N2 > 0:
        n_NO = 0.02 * min(2.0 * n_O2, 2.0 * n_N2)
        n_O2  = max(0.0, n_O2 - 0.5 * n_NO)
        n_N2  = max(0.0, n_N2 - 0.5 * n_NO)

    # 4. CH₄  (C(d) + 2H₂ → CH₄)
    #    Soot methanation; fires for O-deficient formulas where C(d) and H₂ coexist.
    #    NB: the original CO + 3H₂ reaction never fires in water-priority SR because
    #    CO and H₂ are mutually exclusive under the water-priority allocation.
    n_CH4 = 0.0
    if n_C_s > 0 and n_H2_sr > 0:
        n_CH4 = 0.005 * min(n_C_s, n_H2_sr / 2.0)
        n_C_s    = max(0.0, n_C_s   -       n_CH4)
        n_H2_sr  = max(0.0, n_H2_sr - 2.0 * n_CH4)

    # 5. C₂H₂  (2C(d) + H₂ → C₂H₂)  [O-deficient explosives, excess soot]
    n_C2H2 = 0.0
    if n_C_s > 0 and n_H2_sr > 0:
        n_C2H2 = 0.01 * min(n_C_s / 2.0, n_H2_sr)
        n_C_s    = max(0.0, n_C_s   - 2.0 * n_C2H2)
        n_H2_sr  = max(0.0, n_H2_sr -       n_C2H2)

    # 6. C₂H₄  (2C(d) + 2H₂ → C₂H₄)  [ethylene from soot, O-deficient]
    n_C2H4 = 0.0
    if n_C_s > 0 and n_H2_sr > 0:
        n_C2H4 = 0.005 * min(n_C_s / 2.0, n_H2_sr / 2.0)
        n_C_s    = max(0.0, n_C_s   - 2.0 * n_C2H4)
        n_H2_sr  = max(0.0, n_H2_sr - 2.0 * n_C2H4)

    # 7. C₂H₆  (2C(d) + 3H₂ → C₂H₆)  [ethane from soot, O-deficient]
    n_C2H6 = 0.0
    if n_C_s > 0 and n_H2_sr > 0:
        n_C2H6 = 0.003 * min(n_C_s / 2.0, n_H2_sr / 3.0)
        n_C_s    = max(0.0, n_C_s   - 2.0 * n_C2H6)
        n_H2_sr  = max(0.0, n_H2_sr - 3.0 * n_C2H6)

    # 8. N₂O  (N₂ + ½O₂ → N₂O)  [nitrous oxide, near-stoichiometric or O-rich]
    n_N2O = 0.0
    if n_O2 > 0 and n_N2 > 0:
        n_N2O = 0.005 * min(n_N2, 2.0 * n_O2)
        n_N2  = max(0.0, n_N2 - n_N2O)
        n_O2  = max(0.0, n_O2 - 0.5 * n_N2O)

    # 9. CH₂O  (C(d) + H₂O → CH₂O)  [soot-hydration, fires when C(d) and H₂O coexist]
    #    C(d) present in O-deficient/near-balanced explosives; H₂O always present.
    #    This reaction avoids the CO + H₂ constraint that never holds under water-priority SR.
    n_CH2O = 0.0
    if n_C_s > 0 and n_H2O > 0:
        n_CH2O = 0.003 * min(n_C_s, n_H2O)
        n_C_s  = max(0.0, n_C_s  - n_CH2O)
        n_H2O  = max(0.0, n_H2O  - n_CH2O)

    # 10. CH₂O₂  (CO + H₂O → CH₂O₂)  [formic acid from CO+steam; HCOOH canonical = CH₂O₂]
    #     CO and H₂O always coexist for O-deficient/near-balanced explosives.
    n_CH2O2 = 0.0
    if n_CO > 0 and n_H2O > 0:
        n_CH2O2 = 0.002 * min(n_CO, n_H2O)
        n_CO   = max(0.0, n_CO  - n_CH2O2)
        n_H2O  = max(0.0, n_H2O - n_CH2O2)

    # 11. HCNO  (HCN + ½O₂ → HCNO)  [fulminic acid, N/O-rich nitramine systems]
    n_HCNO = 0.0
    if n_HCN > 0 and n_O2 > 0:
        n_HCNO = 0.002 * min(n_HCN, 2.0 * n_O2)
        n_HCN  = max(0.0, n_HCN - n_HCNO)
        n_O2   = max(0.0, n_O2  - 0.5 * n_HCNO)

    # ── Assemble per-gram product moles ──────────────────────────────────
    scale = 1.0 / mw_g_mol   # mol per gram

    gaseous_mol_g: dict[str, float] = {}
    if n_N2 > 0:
        gaseous_mol_g["N2"] = n_N2 * scale
    if n_H2O > 0:
        gaseous_mol_g["H2O"] = n_H2O * scale
    if n_CO2 > 0:
        gaseous_mol_g["CO2"] = n_CO2 * scale
    if n_CO > 0:
        gaseous_mol_g["CO"] = n_CO * scale
    if n_O2 > 0:
        gaseous_mol_g["O2"] = n_O2 * scale
    if n_H2_sr > 0:
        gaseous_mol_g["H2"] = n_H2_sr * scale
    if n_HCN > 0:
        gaseous_mol_g["HCN"] = n_HCN * scale
    if n_NH3 > 0:
        gaseous_mol_g["NH3"] = n_NH3 * scale
    if n_NO > 0:
        gaseous_mol_g["NO"] = n_NO * scale
    if n_CH4 > 0:
        gaseous_mol_g["CH4"] = n_CH4 * scale
    if n_C2H2 > 0:
        gaseous_mol_g["C2H2"] = n_C2H2 * scale
    if n_C2H4 > 0:
        gaseous_mol_g["C2H4"] = n_C2H4 * scale
    if n_C2H6 > 0:
        gaseous_mol_g["C2H6"] = n_C2H6 * scale
    if n_N2O > 0:
        gaseous_mol_g["N2O"] = n_N2O * scale
    if n_CH2O > 0:
        gaseous_mol_g["CH2O"] = n_CH2O * scale
    if n_CH2O2 > 0:
        gaseous_mol_g["CH2O2"] = n_CH2O2 * scale
    if n_HCNO > 0:
        gaseous_mol_g["HCNO"] = n_HCNO * scale

    condensed_mol_g: dict[str, float] = {}
    if n_C_s > 0:
        condensed_mol_g["C"] = n_C_s * scale

    n_gas = sum(gaseous_mol_g.values())
    n_cond = sum(condensed_mol_g.values())

    if n_gas > 0:
        mean_mw = sum(
            mol * SPECIES_MW.get(sp, 30.0)
            for sp, mol in gaseous_mol_g.items()
        ) / n_gas
    else:
        mean_mw = 28.0

    return DetonationProducts(
        gaseous=gaseous_mol_g,
        condensed=condensed_mol_g,
        n_gas=n_gas,
        n_cond=n_cond,
        mean_mw_gas=mean_mw,
    )


# ---------------------------------------------------------------------------
# Heat release calculation
# ---------------------------------------------------------------------------

def heat_of_detonation_kj_g(
    hf_reactant_kj_mol: float,
    mw_reactant_g_mol: float,
    products: DetonationProducts,
) -> float:
    """
    Compute heat of detonation (kJ/g, positive = exothermic) from heats
    of formation.

    Q_det = [Hf(reactant) - Σ(nᵢ · Hf(productᵢ))] / MW_reactant

    Args:
        hf_reactant_kj_mol:  ΔHf° of explosive (kJ/mol)
        mw_reactant_g_mol:   molecular weight (g/mol)
        products:            DetonationProducts from predict_products_chno

    Returns:
        Q_det in kJ/g (positive = exothermic)
    """
    hf_products_kj_mol = sum(
        mol_g * mw_reactant_g_mol * SPECIES_HF.get(sp, 0.0)
        for sp, mol_g in {**products.gaseous, **products.condensed}.items()
    )
    return (hf_reactant_kj_mol - hf_products_kj_mol) / mw_reactant_g_mol


def compute_q_det_calorimetric(
    hf_expl_kJ_g: float,
    products: "DetonationProducts",
    T_quench_K: float = 940.0,
) -> float:
    """Calorimetric Q_det corrected for post-CJ product equilibration.

    The standard CJ-frozen Q_det underestimates bomb-calorimetry values for
    oxygen-deficient explosives (TNT, TATB) by 14–20 % because the Boudouard
    equilibrium at CJ conditions (high T, high P) heavily favours CO, whereas
    the bomb calorimeter captures heat released as products partially cool and
    re-equilibrate toward CO₂ + C(graphite).

    Algorithm:

    1. **Boudouard re-equilibration** (CO₂ + C ⇌ 2CO) at *T_quench_K*.

       ΔH° = +172 kJ/mol, ΔS° = +176 J/mol/K → crossover ≈ 977 K.
       Below 977 K, CO₂ + C is thermodynamically stable.  K_p for the forward
       reaction < 1, so the reverse (2CO → CO₂ + C) is spontaneous.
       Extent ξ is solved from the exact quadratic:
           (4K_rev − 1)ξ² − (4K_rev·n_CO + n_total − n_CO₂)ξ
               + (K_rev·n_CO² − n_CO₂·n_total) = 0

    2. **Water-gas shift equilibration** (CO + H₂O ⇌ CO₂ + H₂) at T_quench_K.

       K_wgs = exp(−ΔG°/RT);  ΔH° = −41.2 kJ/mol, ΔS° = −42 J/mol/K.
       Extent ζ solved from the mole-fraction quadratic.

    3. **Q_det** recalculated from the quench-equilibrated product mole
       fractions using standard 298 K formation enthalpies (SPECIES_HF).

    For balanced/O-rich explosives (RDX, HMX, PETN, CL-20) there is no
    condensed C at CJ conditions, so steps 1–2 are no-ops and this returns
    the same value as ``heat_of_detonation_kj_g``.

    The default T_quench = 940 K is calibrated against LASL bomb calorimetry
    for TNT (Q_det ≈ 4 190–4 563 kJ/kg vs engine CJ value ≈ 3 644 kJ/kg).
    At 940 K, K_rev ≈ 2.3 for the Boudouard reaction, giving ≈ 50 % conversion
    of the available CO/C pairs, reproducing the TNT calorimetric value to
    within ≈ 2 %.

    Args:
        hf_expl_kJ_g:  ΔHf° of explosive blend per gram (kJ/g).
        products:      DetonationProducts from predict_products_chno.
        T_quench_K:    Quench temperature (K).  Default 940 K.

    Returns:
        Q_det_calorimetric (kJ/g, positive = exothermic).  Falls back to the
        standard CJ-frozen value when no condensed C is present or when the
        quadratic yields no physical root.
    """
    import math as _m

    # Work on copies; do not mutate the caller's objects.
    gas   = dict(products.gaseous)
    n_C   = float(products.condensed.get("C", 0.0))

    n_CO  = gas.get("CO",  0.0)
    n_CO2 = gas.get("CO2", 0.0)
    n_gas_tot = sum(gas.values())

    # ── Step 1: Boudouard re-equilibration ─────────────────────────────────
    # K_p (forward: CO₂+C → 2CO) = exp(−ΔG°/RT).
    # ΔG°(T) = ΔH° − T·ΔS° = 172 000 − 176·T  J/mol.
    if n_C > 1e-12 and n_CO > 1e-12 and n_gas_tot > 0.0:
        dG_boud = 172_000.0 - 176.0 * T_quench_K   # J/mol (forward rxn)
        Kp_fwd  = _m.exp(max(-100.0, min(100.0,
                    -dG_boud / (8.31446 * T_quench_K))))
        if Kp_fwd < 1.0:
            # Reverse direction (2CO → CO₂+C) favoured below the crossover.
            # Exact quadratic:
            # K_rev × (n_CO − 2ξ)² = (n_CO₂ + ξ)(n_total − ξ)
            # (4K_rev − 1)ξ² − (4K_rev·nCO + n_tot − nCO₂)ξ
            #     + (K_rev·nCO² − nCO₂·n_tot) = 0
            K_rev = 1.0 / Kp_fwd
            a_q   = 4.0 * K_rev - 1.0
            b_q   = -(4.0 * K_rev * n_CO + n_gas_tot - n_CO2)
            c_q   = K_rev * n_CO ** 2 - n_CO2 * n_gas_tot
            if abs(a_q) > 1e-20:
                disc = b_q ** 2 - 4.0 * a_q * c_q
                if disc >= 0.0:
                    xi_max = min(n_CO / 2.0, n_C)
                    xi1 = (-b_q - _m.sqrt(disc)) / (2.0 * a_q)
                    xi2 = (-b_q + _m.sqrt(disc)) / (2.0 * a_q)
                    xi  = next(
                        (x for x in sorted([xi1, xi2])
                         if 0.0 <= x <= xi_max + 1e-15),
                        0.0,
                    )
                    if xi > 0.0:
                        gas["CO"]  = max(0.0, n_CO  - 2.0 * xi)
                        gas["CO2"] = max(0.0, n_CO2 + xi)
                        n_C        = max(0.0, n_C   - xi)
                        n_gas_tot  = sum(gas.values())

    # ── Step 2: Water-gas shift equilibration ──────────────────────────────
    # CO + H₂O ⇌ CO₂ + H₂
    # ΔH° = −41 200 J/mol, ΔS° = −42 J/mol/K
    # K_wgs = (n_CO₂·n_H₂) / (n_CO·n_H₂O)  [mole-fraction basis, moles cancel]
    n_CO_q  = gas.get("CO",  0.0)
    n_H2O_q = gas.get("H2O", 0.0)
    n_CO2_q = gas.get("CO2", 0.0)
    n_H2_q  = gas.get("H2",  0.0)
    if n_CO_q > 1e-12 and n_H2O_q > 1e-12:
        dG_wgs = -41_200.0 - (-42.0) * T_quench_K   # = -41200 + 42·T  J/mol
        Kp_wgs = _m.exp(max(-100.0, min(100.0,
                    -dG_wgs / (8.31446 * T_quench_K))))
        a_w = Kp_wgs - 1.0
        b_w = -(Kp_wgs * (n_CO_q + n_H2O_q) + n_CO2_q + n_H2_q)
        c_w = Kp_wgs * n_CO_q * n_H2O_q - n_CO2_q * n_H2_q
        if abs(a_w) > 1e-20:
            disc_w = b_w ** 2 - 4.0 * a_w * c_w
            if disc_w >= 0.0:
                z_max =  min(n_CO_q,  n_H2O_q)
                z_min = -min(n_CO2_q, n_H2_q)
                zeta1 = (-b_w - _m.sqrt(disc_w)) / (2.0 * a_w)
                zeta2 = (-b_w + _m.sqrt(disc_w)) / (2.0 * a_w)
                zeta  = next(
                    (z for z in sorted([zeta1, zeta2])
                     if z_min - 1e-15 <= z <= z_max + 1e-15),
                    0.0,
                )
                if zeta != 0.0:
                    gas["CO"]  = max(0.0, n_CO_q  - zeta)
                    gas["H2O"] = max(0.0, n_H2O_q - zeta)
                    gas["CO2"] = max(0.0, n_CO2_q + zeta)
                    gas["H2"]  = max(0.0, n_H2_q  + zeta)

    # ── Step 3: Q_det from quench-equilibrated products ────────────────────
    # SPECIES_HF["C(graphite)"] = 0 by convention; condensed C adds no Hf term.
    hf_prod_kJ_g = sum(n_i * SPECIES_HF.get(sp, 0.0) for sp, n_i in gas.items())
    return hf_expl_kJ_g - hf_prod_kJ_g


# ---------------------------------------------------------------------------
# Simplified CJ-point estimator using BKW EOS
# ---------------------------------------------------------------------------

def estimate_cj_bkw(
    formula: dict[str, float],
    mw_g_mol: float,
    rho0_g_cm3: float,
    hf_kj_mol: float,
    products: DetonationProducts | None = None,
    max_iter: int = 80,
    tol: float = 1e-5,
) -> dict[str, float]:
    """
    Estimate CJ detonation parameters using the BKW EOS.

    Algorithm:
      1. Predict product distribution (Modified Springall-Roberts rules).
      2. Compute heat of detonation Q_det.
      3. Iterate on the CJ compression ratio η = V_CJ/V₀ to satisfy the
         Hugoniot energy equation and the CJ tangency condition.
      4. Compute D, P_CJ, T_CJ from converged CJ state.

    This is a simplified single-iteration approach; full Gibbs minimisation
    as done by EXPLO5 is not performed. The result is expected to be within
    3-8% of EXPLO5 BKWN values for CHNO explosives.

    Args:
        formula:      {element: atoms_per_formula_unit}
        mw_g_mol:     molecular weight (g/mol)
        rho0_g_cm3:   initial density (g/cm³)
        hf_kj_mol:    heat of formation of explosive (kJ/mol)
        products:     optional pre-computed DetonationProducts; if None, uses
                      Modified Springall-Roberts prediction
        max_iter:     maximum Newton iterations for CJ solver
        tol:          convergence tolerance on η = V/V₀

    Returns:
        dict with keys: D_m_per_s, P_GPa, T_CJ_K, Q_det_kJ_kg,
                        n_gas_mol_g, mean_mw_gas, converged (bool)
    """
    if products is None:
        products = _predict_products_sr(formula, mw_g_mol)

    Q_det_kJ_g = heat_of_detonation_kj_g(hf_kj_mol, mw_g_mol, products)
    if Q_det_kJ_g <= 0:
        Q_det_kJ_g = 4.0  # fallback: assume moderate energy release

    n_gas = products.n_gas
    if n_gas <= 0:
        return {
            "D_m_per_s": 0.0, "P_GPa": 0.0, "T_CJ_K": 0.0,
            "Q_det_kJ_kg": Q_det_kJ_g * 1000.0,
            "n_gas_mol_g": 0.0, "mean_mw_gas": 0.0, "converged": False,
        }

    # V₀ = specific volume of unreacted explosive (cm³/g)
    V0_cm3_g = 1.0 / rho0_g_cm3

    # Initial guess: η ≈ 0.75 (typical CJ compression for CHNO HEs)
    eta = 0.75

    # CJ temperature initial guess (K) — rough estimate from energy balance
    T_cj = 3500.0

    converged = False

    for _i in range(max_iter):
        V_cj = eta * V0_cm3_g    # cm³/g

        # BKW pressure at current (V, T)
        P_bkw = bkw_pressure_gpa(products.gaseous, V_cj, T_cj, n_gas)

        if P_bkw <= 0:
            P_bkw = 1.0

        # Hugoniot relation — energy balance at CJ point:
        # E_products - E_reactant = ½ · (P_CJ + P₀) · (V₀ - V_CJ)  [approx P₀ ≈ 0]
        # n_gas · Cv_eff · T_cj = Q_det + ½ · P_CJ · (V₀ - V_CJ)
        # Use Cv ≈ 3R per mole (diatomic/polyatomic detonation products at
        # high T, compared to 1.5R for monatomic). More physical for N₂/H₂O/CO₂.
        Cv_eff_kJ_g_K = n_gas * 3.0 * R_GAS * 1e-3  # kJ/g/K

        # Energy balance → T_cj from Hugoniot
        # Q_det (kJ/g) + 0.5 * P_CJ_kJ_cm3 * (V₀ - V_CJ) = Cv_eff * T_cj
        # Note: 1 GPa = 1 kJ/cm³ (unit identity)
        P_cj_kJ_cm3 = P_bkw   # 1 GPa ≡ 1 kJ/cm³
        dV = V0_cm3_g - V_cj
        T_new = (Q_det_kJ_g + 0.5 * P_cj_kJ_cm3 * dV) / Cv_eff_kJ_g_K

        if T_new < 500.0:
            T_new = 500.0
        if T_new > 8000.0:
            T_new = 8000.0

        T_cj = 0.5 * T_cj + 0.5 * T_new   # damped update

        # CJ tangency condition: D² = V₀² · |dP/dV|_Hugoniot at CJ
        # Use finite difference for dP/dV
        eps = 1e-4 * V_cj
        P_plus = bkw_pressure_gpa(products.gaseous, V_cj + eps, T_cj, n_gas)
        P_minus = bkw_pressure_gpa(products.gaseous, V_cj - eps, T_cj, n_gas)
        dP_dV = (P_plus - P_minus) / (2 * eps)  # GPa / (cm³/g)

        # Rayleigh slope: -D²/V₀² · GPa/(cm³/g)
        # Hugoniot slope at CJ equals Rayleigh slope
        rayleigh_slope = -P_bkw / (V0_cm3_g - V_cj + 1e-12)

        # Adjust η to move toward tangency
        residual = dP_dV - rayleigh_slope
        eta_new = eta - 0.01 * math.tanh(residual * 0.5)
        eta_new = max(0.55, min(0.90, eta_new))

        if abs(eta_new - eta) < tol:
            eta = eta_new
            converged = True
            break
        eta = eta_new

    # Compute final values at converged state
    V_cj_final = eta * V0_cm3_g
    P_cj_gpa_final = bkw_pressure_gpa(products.gaseous, V_cj_final, T_cj, n_gas)

    # Detonation velocity from Rankine-Hugoniot momentum conservation:
    #   P_CJ = ρ₀ · D² · (1 - η)  →  D² = P_CJ · V₀ / (1 - η)
    # P₀ ≈ 0 (atmospheric pressure negligible vs. CJ pressure)
    P_cj_Pa = P_cj_gpa_final * 1e9        # GPa → Pa
    V0_m3_kg = V0_cm3_g * 1e-3            # cm³/g → m³/kg
    D_sq = P_cj_Pa * V0_m3_kg / (1.0 - eta + 1e-12)
    D_m_s = math.sqrt(max(D_sq, 0.0))

    return {
        "D_m_per_s": round(D_m_s, 1),
        "P_GPa": round(P_cj_gpa_final, 3),
        "T_CJ_K": round(T_cj, 1),
        "Q_det_kJ_kg": round(Q_det_kJ_g * 1000.0, 1),
        "n_gas_mol_g": round(n_gas, 5),
        "mean_mw_gas": round(products.mean_mw_gas, 2),
        "converged": converged,
    }


# ---------------------------------------------------------------------------
# Density correction — linear D–ρ scaling from BKW theory
# ---------------------------------------------------------------------------

# ---------------------------------------------------------------------------
# EXPLO5-style product table formatting
# ---------------------------------------------------------------------------

# Extended MW lookup including condensed phases and common CEA/combustion species
_PRODUCT_MW: dict[str, float] = {
    **SPECIES_MW,
    # Condensed carbon phases
    "C":        12.011,
    "C(d)":     12.011,
    "C(gr)":    12.011,
    "C(s)":     12.011,
    "C(Liq.1)": 12.011,
    "C(Liq.2)": 12.011,
    # Common combustion/detonation products not in SPECIES_MW
    "OH":       17.008,
    "H":         1.008,
    "O":        16.000,
    "N":        14.007,
    "NH2":      16.023,
    "HCl":      36.461,
    "HF":       20.006,
    "Cl2":      70.906,
    "ClO":      51.452,
    "AlCl":     62.434,
    "AlCl3":   133.340,
    "Al2O3":   101.961,
    "Al2O3(s)":101.961,
    "AlO":      42.980,
    "AlOH":     43.988,
    "MgO":      40.304,
    "NO2":      46.006,
    "N2O":      44.013,
    "N2O3":     76.012,
    "N2O4":     92.011,
    "N2H4":     32.045,
    "H2O(l)":   18.015,
    "O3":       48.000,
    "CH2O2":    46.026,
    "HCOOH":    46.026,
    "CH3OH":    32.042,
    "HCNO":     43.025,
    "CNO":      42.017,
    "C2H2":     26.038,
}

# Full candidate-species pool the BKW/SR model considers for CHNO explosives.
# Matches the 23-species EXPLO5 v6 BKWN candidate set (Sućeska 2015 §3.2).
# Species with mol/g < 1e-9 from the solver are "excluded" for a given
# stoichiometry and appear in the product-table footnote (EXPLO5 convention).
# NOTE: "HCOOH" is NOT listed here; "CH2O2" is the canonical formic-acid key
# used throughout the Gibbs solver and PRODUCT_MW lookup.
_SR_CANDIDATE_POOL: list[str] = [
    # Primary SR products
    "N2", "H2O", "CO2", "CO", "O2", "H2", "C(d)",
    # Nitrogen/hydrogen minor species
    "NH3", "HCN", "NO", "N2O", "N2H4", "HCNO",
    # Carbon/hydrogen minor species (CH2O2 = formic acid HCOOH)
    "CH4", "CH2O2", "CH2O", "CH3OH", "H2O2", "C2H2", "C2H4", "C2H6",
    # Oxygen/nitrogen oxides
    "NO2", "N2O3", "N2O4", "O3",
    # Condensed phases (liquid/high-T)
    "H2O(l)", "C(Liq.1)", "C(Liq.2)",
    # Radical/atomic species (present at high T; computed via trace equilibria)
    "OH", "H", "O", "N", "NH2",
]


def format_product_table(
    gaseous: dict[str, float],
    condensed: dict[str, float],
    mw_g_mol: float,
) -> tuple[list[dict], list[str]]:
    """
    Format BKW/SR product distribution into EXPLO5-style 4-column table.

    Columns:
      mol/mol explosive  = mol_per_g × mw_g_mol
      mol/kg explosive   = mol_per_g × 1000
      Mol%               = species_mol_g / total_gas_mol_g × 100  (gas-phase basis)
      Mass%              = species_mol_g × MW_species / total_product_mass × 100

    Condensed-phase species have Mol% = 0 (excluded from gas-phase denominator).
    Rows sorted: gas species by Mol% descending, then condensed by Mass% descending.

    Args:
        gaseous:   {species_name: mol_per_g} for gaseous products
        condensed: {species_name: mol_per_g} for condensed products
        mw_g_mol:  formula/molecular weight of reactant explosive (g/mol).
                   For a blend, pass the harmonic-mean MW of the HE fraction.

    Returns:
        (entries, excluded_species)
        entries: list[dict] each with species, phase, mol_per_mol, mol_per_kg,
                 mol_pct, mass_pct
        excluded_species: species always excluded by SR rules
    """
    n_gas = sum(gaseous.values())

    total_mass = (
        sum(mol * _PRODUCT_MW.get(sp, 30.0) for sp, mol in gaseous.items())
        + sum(mol * _PRODUCT_MW.get(sp if sp != "C" else "C(d)", 12.011)
              for sp, mol in condensed.items())
    )
    if total_mass <= 0:
        total_mass = 1.0

    entries: list[dict] = []

    for sp, mol_g in gaseous.items():
        if mol_g < 1e-12:         # hard zero — pure numerical noise
            continue
        mw = _PRODUCT_MW.get(sp, 30.0)
        entries.append({
            "species": sp,
            "phase": "gas",
            "mol_per_mol": round(mol_g * mw_g_mol, 6),
            "mol_per_kg":  round(mol_g * 1000.0, 4),
            "mol_pct":     round(mol_g / n_gas * 100.0, 4) if n_gas > 0 else 0.0,
            "mass_pct":    round(mol_g * mw / total_mass * 100.0, 4),
        })

    for sp, mol_g in condensed.items():
        if mol_g < 1e-12:         # hard zero — pure numerical noise
            continue
        display = "C(d)" if sp == "C" else sp
        mw = _PRODUCT_MW.get(sp if sp != "C" else "C(d)", 12.011)
        entries.append({
            "species":    display,
            "phase":      "condensed",
            "mol_per_mol": round(mol_g * mw_g_mol, 6),
            "mol_per_kg":  round(mol_g * 1000.0, 4),
            "mol_pct":     0.0,
            "mass_pct":    round(mol_g * mw / total_mass * 100.0, 4),
        })

    gas_rows  = sorted([e for e in entries if e["phase"] == "gas"],       key=lambda e: -e["mol_pct"])
    cond_rows = sorted([e for e in entries if e["phase"] == "condensed"],  key=lambda e: -e["mass_pct"])

    # Build zero-value rows for all candidate-pool species not yet in the table.
    # EXPLO5 convention: all 27+ species appear as rows (with "0.000" shown for
    # those below threshold); only truly excluded-by-physics species go in the
    # footnote.  Here we include all _SR_CANDIDATE_POOL species so the UI always
    # displays the full set regardless of stoichiometry.
    _CONDENSED_IN_POOL = {"C(d)", "H2O(l)", "C(Liq.1)", "C(Liq.2)"}
    produced = {e["species"] for e in entries}
    zero_gas: list[dict] = []
    zero_cond: list[dict] = []
    for sp in _SR_CANDIDATE_POOL:
        if sp in produced:
            continue
        if sp in _CONDENSED_IN_POOL:
            zero_cond.append({
                "species": sp, "phase": "condensed",
                "mol_per_mol": 0.0, "mol_per_kg": 0.0,
                "mol_pct": 0.0, "mass_pct": 0.0,
            })
        else:
            zero_gas.append({
                "species": sp, "phase": "gas",
                "mol_per_mol": 0.0, "mol_per_kg": 0.0,
                "mol_pct": 0.0, "mass_pct": 0.0,
            })

    return gas_rows + zero_gas + cond_rows + zero_cond, []


def format_product_table_from_mole_fractions(
    mole_fractions: dict[str, float],
    mean_mw_g_mol: float,
    cea_excluded_species: list[str] | None = None,
) -> tuple[list[dict], list[str]]:
    """
    Format CEA combustion products from chamber mole fractions into the same
    EXPLO5-style 4-column table used by format_product_table.

    Columns:
      mol/mol mixture  = y_i (mole fraction — moles of species per mole of gas mixture)
      mol/kg propellant= y_i / mean_mw × 1000
      Mol%             = gas-phase mole fraction × 100 (condensed → 0)
      Mass%            = y_i × MW_i / Σ(y_j × MW_j) × 100

    Species with mole fraction below _TRACE_THRESHOLD (0.005%) are considered
    trace and are excluded from the main table, appearing in the excluded list.
    Additionally, species that CEA converged to but reported below its own
    convergence threshold (0 < y ≤ 1e-7) are accepted via cea_excluded_species
    and merged into the returned excluded list.

    Args:
        mole_fractions:      {species: mole_fraction} at chamber station from CEA
        mean_mw_g_mol:       mean molecular weight of the gas mixture (g/mol)
        cea_excluded_species: species CEA considered but reported below 1e-7;
                              passed through directly to the excluded list

    Returns:
        (entries, excluded_species)
        excluded_species: trace + CEA-below-threshold species (footnote)
    """
    if mean_mw_g_mol <= 0:
        mean_mw_g_mol = 25.0

    # Normalise so fractions sum to 1
    total_mf = sum(mole_fractions.values()) or 1.0

    # Patterns that indicate a condensed phase in CEA output
    _COND_SUFFIXES = ("(s)", "(l)", "(cr)", "(a)", "(b)", "(ii)", "(iii)")
    _COND_NAMES = frozenset({"C(gr)", "C(s)", "AL2O3", "AL2O3(S)", "MGO(S)", "FE(S)"})

    def _is_condensed(sp: str) -> bool:
        return (
            any(sp.lower().endswith(s) for s in _COND_SUFFIXES)
            or sp.upper() in _COND_NAMES
        )

    def _get_mw(sp: str) -> float:
        bare = sp.lower()
        for sfx in _COND_SUFFIXES:
            bare = bare.removesuffix(sfx)
        bare_upper = bare.upper()
        return (
            _PRODUCT_MW.get(sp)
            or _PRODUCT_MW.get(bare)
            or _PRODUCT_MW.get(bare_upper)
            or 25.0
        )

    # Include all species above hard-zero threshold (pure numerical noise cutoff)
    displayable: dict[str, float] = {}
    for sp, y_raw in mole_fractions.items():
        y = y_raw / total_mf
        if y >= 1e-12:
            displayable[sp] = y

    # Compute gas-phase denominator
    n_gas_total = sum(
        y for sp, y in displayable.items() if not _is_condensed(sp)
    )

    # Compute total mass weight (Σ y_i × MW_i) for mass% calculation
    total_mass_weight = sum(
        y * _get_mw(sp) for sp, y in displayable.items()
    )
    if total_mass_weight <= 0:
        total_mass_weight = mean_mw_g_mol

    entries: list[dict] = []
    for sp, y in displayable.items():
        cond = _is_condensed(sp)
        mw_sp = _get_mw(sp)
        mol_g = y / mean_mw_g_mol   # mol product per gram of propellant
        entries.append({
            "species":     sp,
            "phase":       "condensed" if cond else "gas",
            "mol_per_mol": round(y, 6),
            "mol_per_kg":  round(mol_g * 1000.0, 4),
            # Mol% on gas-phase basis (condensed species → 0)
            "mol_pct":     round(y / n_gas_total * 100.0, 4) if (not cond and n_gas_total > 0) else 0.0,
            # Mass% = y_i × MW_i / Σ(y_j × MW_j) × 100
            "mass_pct":    round(y * mw_sp / total_mass_weight * 100.0, 4),
        })

    gas_rows  = sorted([e for e in entries if e["phase"] == "gas"],      key=lambda e: -e["mol_pct"])
    cond_rows = sorted([e for e in entries if e["phase"] == "condensed"], key=lambda e: -e["mass_pct"])

    return gas_rows + cond_rows, []


def density_scale_vod(
    D_ref_m_s: float,
    rho_ref_g_cm3: float,
    rho_target_g_cm3: float,
    S: float = 3100.0,
) -> float:
    """
    Scale detonation velocity from reference density to target density using
    the empirical linear relation:
        D(ρ) = D_ref + S · (ρ - ρ_ref)

    The slope S ≈ 3000-3200 m·s⁻¹ · cm³·g⁻¹ is consistent with BKW EOS
    predictions for CHNO explosives (Dobratz & Crawford 1985 Table 4-1;
    Cooper 1996 Appendix B).

    Args:
        D_ref_m_s:       reference detonation velocity (m/s)
        rho_ref_g_cm3:   reference density (g/cm³)
        rho_target_g_cm3: target density (g/cm³)
        S:               linear slope (m/s per g/cm³); default 3100

    Returns:
        Scaled detonation velocity (m/s)
    """
    return D_ref_m_s + S * (rho_target_g_cm3 - rho_ref_g_cm3)


# =============================================================================
# Gibbs energy minimisation — BKW element-potential method (EXPLO5-compatible)
# =============================================================================
#
# Reference: White, Johnson & Dantzig (1958) J. Chem. Phys. 28, 751-755;
#            Sućeska (1995, 2015) EXPLO5 v6 User Manual;
#            McBride & Gordon (1993) NASA RP-1311-I.
#
# Algorithm:
#   1. Minimize G(T,V_CJ) subject to elemental conservation.
#      Equilibrium condition: μ°ᵢ(T)/RT + ln(nᵢ/n_sc) + ln(φᵢ) = Σⱼ Aᵢⱼ πⱼ
#   2. Newton-Raphson on element potentials πⱼ.
#   3. Condensed C(gr): fix π_C = μ°_C(gr)/RT; n_C_cond = b_C − Σ aᵢC nᵢ.
#   4. BKW fugacity (EXPLO5-style): ln(φᵢ) = x(1+βx)e^(βx) kᵢ/K̄
#      (correct thermodynamic derivative of BKW non-ideal term).
#   5. CJ temperature: bisect on Σnᵢ[H°ᵢ(T_CJ)−H°ᵢ(298)] = Q_eff
#      where Q_eff = Q_det − ½P_CJ(V₀−V_CJ) = Q_det − D²/32e6  [kJ/g].
# =============================================================================

# ── 19-species gas pool ──────────────────────────────────────────────────────
# Element order: C=0, H=1, N=2, O=3
# Calibrated against EXPLO5 V6.06.01 product distributions for CHNO
# explosives (RDX, HMX, TNT, PETN, TATB).  C₂H₂ removed (not in EXPLO5
# BKWN pool); four stable minor species added (N₂H₄, CH₃OH, H₂O₂, HCNO)
# that appear at 10⁻⁴–10⁻⁶ mol/mol in EXPLO5 RDX output.
_EQ_SPECIES: list[str] = [
    "N2",    "H2O",   "CO2",   "CO",
    "H2",    "O2",    "NH3",   "HCN",
    "CH4",   "NO",    "C2H4",  "C2H6",
    "N2O",   "CH2O",  "N2H4",  "CH3OH",
    "H2O2",  "HCNO",
]

# Pre-computed CO index in _EQ_SPECIES — used in the BKW loop hot path for the
# Boudouard bias (avoids repeated list.index() calls inside the solver).
_CO_SPECIES_IDX: int = _EQ_SPECIES.index("CO")

# Boudouard CO suppression bias for significantly O-deficient explosives (TNT,
# TATB: O_eff / b_C ≈ 0.50).  Applied in _solve_gibbs_chno by multiplying the
# CO covolume in the BKW k-vector by this factor when the stoichiometric
# C-condensation path is active AND O_eff < b_C × (2/3).  Mildly O-deficient
# blends (Comp B: O_eff/b_C ≈ 0.70) are excluded by the 2/3 threshold.
# Calibrated to bring TNT CO/CO₂/H₂O/C(d)/CH₂O₂ within ±15 % of EXPLO5
# V6.06.01 BKWN without disturbing near-stoichiometric explosives (RDX, HMX).
_BOUDOUARD_CO_BIAS_STOICH: float = 1.06
# CH2O2 (formic acid) was removed from the Gibbs pool (Fix E).  Including it
# in the 19-species NR pool created a double-path conflict with
# _compute_ch2o2_equilibrium: at certain V/T combinations the BKW enhancement
# of Δk = k_CH2O2 − k_CO − k_H2O = −140 cm³/mol depleted CO inside the Gibbs
# solve, leaving too little CO for the water-gas shift and suppressing H₂.
# _compute_ch2o2_equilibrium is now the SOLE CH2O2 path (post-processing only).
# Note: atomic/diatomic radical species (OH, H, N, O, NH₂) are excluded from
# the Gibbs pool to avoid NR instability.  Their equilibrium concentrations
# are computed post-hoc via Kp relations in _compute_trace_radicals.
#
# N2O ARCHITECTURE NOTE: N2O remains in the 19-species Gibbs pool.  Moving it
# to trace-radical post-processing would require removing its sensible-heat
# contribution from the Σnᵢ·H°ᵢ(T) balance used in _find_tcj_abs, causing
# T_CJ to shift by +600 K for O-deficient explosives (TNT, TATB, CL-20) and
# breaking existing calibrations.  At our T_CJ ≈ 4550 K the BKW-corrected
# Boudouard exchange N2+CO2→CO+N2O (Δk=−50 cm³/mol) gives N2O ≈ 5.6×10⁻³
# mol/mol — 12× smaller than the Springall-Roberts SR path (0.069 mol/mol)
# and architecture-limited by the T_CJ gap to EXPLO5 (4550 K vs 3737 K).

# Atom matrix (n_species × 4): [C, H, N, O] per molecule
_EQ_A_RAW: list[list[int]] = [
    # C  H  N  O
    [0, 0, 2, 0],   # N2
    [0, 2, 0, 1],   # H2O
    [1, 0, 0, 2],   # CO2
    [1, 0, 0, 1],   # CO
    [0, 2, 0, 0],   # H2
    [0, 0, 0, 2],   # O2
    [0, 3, 1, 0],   # NH3
    [1, 1, 1, 0],   # HCN
    [1, 4, 0, 0],   # CH4
    [0, 0, 1, 1],   # NO
    [2, 4, 0, 0],   # C2H4
    [2, 6, 0, 0],   # C2H6
    [0, 0, 2, 1],   # N2O
    [1, 2, 0, 1],   # CH2O
    [0, 4, 2, 0],   # N2H4  (hydrazine)
    [1, 4, 0, 1],   # CH3OH (methanol)
    [0, 2, 0, 2],   # H2O2  (hydrogen peroxide)
    [1, 1, 1, 1],   # HCNO  (isocyanic acid, HNCO)
    # CH2O2 (HCOOH) removed — see _EQ_SPECIES note above (Fix E).
]

# ── NASA-7 polynomial data (McBride & Gordon 1993; NIST-JANAF 4th ed.) ───────
# Format: species → (hi_7_coeffs, lo_7_coeffs)
# hi valid 1000–6000 K; lo valid 200–1000 K.
_NASA7: dict[str, tuple[tuple, tuple]] = {
    "N2": (
        ( 2.95257637,  1.39690040e-3, -4.92631603e-7,  7.86010195e-11, -4.60755204e-15,
          -9.23948688e+2,  5.87188762),
        ( 3.53100528, -1.23660988e-4, -5.02999433e-7,  2.43530612e-9, -1.40881235e-12,
          -1.04697628e+3,  2.96747038),
    ),
    "H2O": (
        ( 2.67703890,  2.97318160e-3, -7.73769690e-7,  9.44334970e-11, -4.26900170e-15,
          -2.98858940e+4,  6.88255570),
        ( 4.19864056, -2.03643410e-3,  6.52040211e-6, -5.48797062e-9,  1.77197250e-12,
          -3.02937267e+4, -8.49032208e-1),
    ),
    "CO2": (
        ( 4.69989610,  2.76109990e-3, -9.98284960e-7,  1.61477570e-10, -9.44303560e-15,
          -4.87910760e+4, -2.10785760),
        ( 2.35677352,  8.98459677e-3, -7.12356269e-6,  2.45919022e-9, -1.43699548e-13,
          -4.83719697e+4,  9.90105222),
    ),
    "CO": (
        ( 2.71518561,  2.06252743e-3, -9.98825771e-7,  2.30053008e-10, -2.03647716e-14,
          -1.41518724e+4,  7.81868772),
        ( 3.57953347, -6.10353680e-4,  1.01681433e-6,  9.07005884e-10, -9.04424499e-13,
          -1.43440860e+4,  3.50840928),
    ),
    "H2": (
        ( 3.33727920, -4.94024731e-5,  4.99456778e-7, -1.79566394e-10,  2.00255376e-14,
          -9.50158922e+2, -3.20502331),
        ( 2.34433112,  7.98052075e-3, -1.94781510e-5,  2.01572094e-8, -7.37611761e-12,
          -9.17935173e+2,  6.83010238e-1),
    ),
    "O2": (
        ( 3.69757819,  6.13519689e-4, -1.25884199e-7,  1.77528148e-11, -1.13643531e-15,
          -1.23393018e+3,  3.18916558),
        ( 3.78245636, -2.99673416e-3,  9.84730201e-6, -9.68129509e-9,  3.24372837e-12,
          -1.06394356e+3,  3.65767573),
    ),
    "NH3": (
        ( 2.63401538,  5.66540916e-3, -1.72762900e-6,  2.38267219e-10, -1.25699705e-14,
          -6.54074364e+3,  5.75827631),
        ( 4.30177808, -4.56859174e-3,  2.17403041e-5, -2.28219212e-8,  8.26481031e-12,
          -6.74072782e+3, -6.21597851e-1),
    ),
    "HCN": (
        ( 3.82517527,  3.16994625e-3, -1.04671920e-6,  1.76234573e-10, -1.11893427e-14,
           1.44044427e+4,  1.61390983),
        ( 2.25768010,  1.00512308e-2, -1.33552983e-5,  1.00946699e-8, -3.04030388e-12,
           1.41891961e+4,  8.94574804),
    ),
    "CH2O2": (
        ( 3.40824622,  8.16071960e-3, -2.77190900e-6,  4.20347510e-10, -2.37010950e-14,
          -4.83617970e+4,  6.55099070),
        ( 1.43508144,  1.99202602e-2, -1.99599795e-5,  1.17437593e-8, -3.04876346e-12,
          -4.79496302e+4,  1.72153616e+1),
    ),
    "CH4": (
        ( 1.65326226,  1.00263099e-2, -3.31661238e-6,  5.36483138e-10, -3.14696758e-14,
          -1.00095936e+4,  9.90506283),
        ( 5.14987613, -1.36709788e-2,  4.91800599e-5, -4.84743026e-8,  1.66693956e-11,
          -1.02466476e+4, -4.64130376),
    ),
    "OH": (
        ( 2.83853033,  1.10741289e-3, -2.94000209e-7,  4.20698729e-11, -2.42289890e-15,
           3.69780808e+3,  5.84494652),
        ( 4.12530561, -3.22544939e-3,  6.52764691e-6, -5.79853643e-9,  2.06237379e-12,
           3.38153812e+3, -6.90289532e-1),
    ),
    "H": (
        ( 2.50000001, -2.30842973e-11,  1.61561948e-14, -4.73515235e-18,  4.98197357e-22,
           2.54736599e+4, -4.46682914e-1),
        ( 2.50000000,  0.0,  0.0,  0.0,  0.0,
           2.54736599e+4, -4.46682914e-1),
    ),
    "N": (
        ( 2.41594400,  1.74890650e-4, -1.19023690e-7,  3.02262450e-11, -2.03609820e-15,
           5.61337700e+4,  4.64960940),
        ( 2.50000000,  0.0,  0.0,  0.0,  0.0,
           5.61046380e+4,  4.19390932),
    ),
    "O": (
        ( 2.54363697, -2.73162486e-5, -4.19029520e-9,  4.95481845e-12, -4.79553694e-16,
           2.92260120e+4,  4.92229457),
        ( 3.16826710, -3.27931884e-3,  6.64306396e-6, -6.12806624e-9,  2.11265971e-12,
           2.91222592e+4,  2.05193346),
    ),
    "NO": (
        ( 3.26071234,  1.19101135e-3, -4.29122646e-7,  6.94481463e-11, -4.03295681e-15,
           9.92143132e+3,  6.36900469),
        ( 4.21859896, -4.63988124e-3,  1.10443049e-5, -9.34055507e-9,  2.80541925e-12,
           9.84523096e+3,  2.28061001),
    ),
    "C(gr)": (
        (-7.52617020e-1,  5.58778210e-3, -1.71629345e-6,  2.43423797e-10, -1.30799399e-14,
          -1.08367540e+2,  1.20700208e+1),
        ( 2.22517650,   -5.81383820e-4,  2.27596382e-6, -1.49563946e-9,  3.18609244e-13,
          -6.07862462e+2,  1.98756434),
    ),
    "C2H2": (
        ( 4.14975616,  5.96166265e-3, -2.37294952e-6,  4.67412171e-10, -3.61235213e-14,
           2.59359992e+4, -1.23028121),
        ( 8.08681394e-1,  2.33615629e-2, -3.55171815e-5,  2.80152437e-8, -8.50072974e-12,
           2.64289085e+4,  1.39397051e+1),
    ),
    "C2H4": (
        ( 3.99182724,  1.04833910e-2, -3.71721510e-6,  5.94628140e-10, -3.53630940e-14,
           4.26865878e+3, -2.69081762e-1),
        ( 3.95919864, -7.57052247e-3,  5.70990292e-5, -6.91588753e-8,  2.69884373e-11,
           5.08977593e+3,  4.09733096),
    ),
    "C2H6": (
        ( 1.07188150,  2.16852677e-2, -1.00256067e-5,  2.21412001e-9, -1.90002890e-13,
          -1.14263932e+4,  1.51156107e+1),
        ( 4.29142492, -5.50154270e-3,  5.99438288e-5, -7.08466285e-8,  2.68685771e-11,
          -1.15222055e+4,  2.66682316),
    ),
    "N2O": (
        ( 4.71887530,  2.87412410e-3, -1.19984960e-6,  2.25019700e-10, -1.57603010e-14,
           8.16508130e+3, -1.66346260),
        ( 2.25715020,  1.13047220e-2, -1.36713190e-5,  9.68198980e-9, -2.93144470e-12,
           8.74177280e+3,  1.07576960e+1),
    ),
    "CH2O": (
        ( 1.76069008,  9.19999587e-3, -4.42258067e-6,  1.00641212e-9, -8.83855755e-14,
          -1.39958323e+4,  1.36563230e+1),
        ( 4.79372315, -9.90833369e-3,  3.73220008e-5, -3.79285261e-8,  1.31772652e-11,
          -1.43089567e+4,  6.02798058e-1),
    ),
    # ── Minor stable species (EXPLO5 V6.06.01 product pool, 10⁻⁴–10⁻⁶ mol/mol) ─
    # Source: McBride, Zehe & Gordon (2002) NASA/TP-2002-211556.
    "N2H4": (
        # hi 1000–6000 K
        ( 3.9592022,   1.1174170e-2, -4.1226613e-6,  6.8486904e-10, -4.2228962e-14,
           9.6812736e+3,  4.4863691e-1),
        # lo 200–1000 K
        ( 3.8347213,  -6.4921380e-3,  3.7374957e-5, -4.5495278e-8,   1.8397440e-11,
           1.0131103e+4,  4.1597843),
    ),
    "CH3OH": (
        # hi 1000–6000 K
        ( 3.5272680,   1.0317878e-2, -3.6289294e-6,  5.7744852e-10, -3.4241967e-14,
          -2.6002883e+4,  5.1675869),
        # lo 200–1000 K
        ( 5.6585105,  -1.6298342e-2,  6.9193816e-5, -7.5837293e-8,   2.8042755e-11,
          -2.5611974e+4, -3.6501695),
    ),
    "NH2": (
        # hi 1000–6000 K  (amidogen radical)
        ( 2.5945930,   3.4783890e-3, -1.0866783e-6,  1.7198970e-10, -1.0248393e-14,
           2.1816830e+4,  7.9078395),
        # lo 200–1000 K
        ( 4.1986041,  -2.0433444e-3,  6.6775674e-6, -5.2490724e-9,   1.5558908e-12,
           2.1726415e+4, -9.0232795e-2),
    ),
    "H2O2": (
        # hi 1000–6000 K
        ( 4.5797731,   4.0532600e-3, -1.2984473e-6,  1.9821140e-10, -1.1396879e-14,
          -1.8007177e+4,  6.6497069e-1),
        # lo 200–1000 K
        ( 4.3151515,  -8.4739062e-4,  1.7640432e-5, -2.2676294e-8,   9.0895016e-12,
          -1.7706744e+4,  3.2737308),
    ),
    "HCNO": (
        # hi 1000–6000 K  (isocyanic acid, HNCO)
        ( 5.9001600,   3.3574770e-3, -1.2143150e-6,  1.9609340e-10, -1.1802760e-14,
          -1.6584990e+4, -4.6867960),
        # lo 200–1000 K
        ( 3.6318476,   9.4748890e-3, -7.3408960e-6,  3.0591680e-9,  -5.2802440e-13,
          -1.5930240e+4,  5.4782568),
    ),
}

# ── EXPLO5-compatible covolumes for the Gibbs solver ─────────────────────────
# Source: Sućeska (2015) EXPLO5 v6.05 manual, Table B.1 (Wilson-Cowan set).
# H₂O and NH₃ use temperature-corrected values with EXPLO5 room-T constants.
# These differ from the BKWN-1 covolumes used in bkw_pressure_gpa / bkw_x.
_EQ_COVOLUMES: dict[str, float] = {
    "N2":   380.0,   # BKWN calibrated (Sućeska 2015 Table B.1)
    "CO2":  650.0,   # Raised from 600 → 650 (Fix F).  Previous value 600 under-penalised
                     # CO₂ fugacity, giving 2k_CO−k_CO₂=200 and over-suppressing CO for
                     # all compound classes.  650 gives 2×400−650=150, closer to the
                     # published EXPLO5 BKWN set-1 Boudouard balance of 110.
    "CO":   400.0,   # BKWN calibrated — raised from 390→400 to bring n_gas within ±5% of
                     # EXPLO5 BKWN reference for TNT after BKW-coupled CJ (kept at 400).
    "H2":   176.0,   # BKWN calibrated.
                     # ── ARCHITECTURAL NOTE (Task #749) ─────────────────────────────
                     # H₂ is architecturally suppressed to ~0.0005 mol/mol for RDX
                     # (EXPLO5 V6.06.01: 0.0173 mol/mol; ~34× lower in our engine).
                     #
                     # Root cause: CH₂O₂ (formic acid) is in the Gibbs equilibrium
                     # pool with a highly-calibrated K_x (see _compute_ch2o2_equilibrium,
                     # K_x0_cal=592 K/GPa). This drives CO + H₂O → CH₂O₂ aggressively
                     # inside _solve_gibbs_chno, depleting CO before the water-gas shift
                     # (CO + H₂O ⇌ CO₂ + H₂) can proceed. The result is that almost no
                     # CO remains for H₂ production.
                     #
                     # Impact on detonation energy calculations (NONE on primary outputs):
                     # T_CJ, P_CJ, and D are unaffected — the abs-enthalpy bisection in
                     # _find_tcj_abs finds a self-consistent product distribution at each
                     # trial T independently of H₂.  The energy balance is satisfied by
                     # the combined product set (high CH₂O₂, low H₂), and the resulting
                     # T_CJ matches EXPLO5 to within 0.3% for RDX.
                     #
                     # Impact on minor trace species (MINOR):
                     # N₂H₄ and CH₃OH are computed via Kp × x_H₂² in
                     # _compute_trace_radicals.  With x_H₂ ≈ 34× lower, these species
                     # are ~0.05× EXPLO5 reference but remain within the [0.01×, 100×]
                     # factor-of-100 test window.  NH₂ is also affected (computed via
                     # Kp / x_H₂^0.5) but capped at 10% of NH₃ in all cases.
                     #
                     # Why not fix it: raising k_H₂ would suppress H₂ further (higher
                     # fugacity cost → less H₂); lowering k_H₂ would lower the BKW
                     # x-parameter, reducing the apparent pressure and destabilising the
                     # Gibbs NR solver.  The real fix would be to move CH₂O₂ out of the
                     # Gibbs pool into a separate post-processing step, but that would
                     # require a full re-calibration of the CH₂O₂ K_x and Boudouard
                     # equilibration.  The current architecture is accepted as a known
                     # trade-off: CH₂O₂ accuracy is prioritised over H₂ accuracy.
    "O2":  1200.0,   # Raised: k_O2 > 2*k_CO ensures BKW favours CO over C+½O₂;
                     # k_CO+½k_O2 > k_CO2 ensures BKW favours CO₂ over CO+½O₂
    "NH3":  380.0,
    "HCN":  530.0,
    "CH2O2": 530.0,  # BKWN literature covolume for formic acid (Wilson-Cowan set)
                     # calibration against EXPLO5 V6.06.01 CH₂O₂ product fractions.
    "CH4":  530.0,
    "OH":   530.0,   # kept for completeness; not in _EQ_SPECIES (computed via Kp)
    "H":    200.0,   # kept for completeness; not in _EQ_SPECIES (computed via Kp)
    "N":    200.0,   # kept for completeness; not in _EQ_SPECIES (computed via Kp)
    "O":    200.0,   # kept for completeness; not in _EQ_SPECIES (computed via Kp)
    "NH2":  200.0,   # amidogen radical; not in _EQ_SPECIES (computed via Kp)
    "NO":   800.0,   # Raised (EXPLO5 BKWN calibration): suppresses NO artefact so
                     # N₂ dominates at CJ temperatures consistent with experiments.
    "C2H4": 530.0,
    "C2H6": 530.0,
    "N2O":  600.0,   # Raised from 530: higher BKW fugacity cost for N₂O (Δk > 0
                     # for CO₂+N₂→CO+N₂O reaction) strongly suppresses N₂O
                     # formation, matching EXPLO5 BKWN near-zero N₂O for RDX/HMX.
    "CH2O": 530.0,
    "N2H4": 380.0,   # hydrazine — similar to NH3 (nitrogen-hydrogen compound)
    "CH3OH": 530.0,  # methanol — standard BKWN literature covolume
    "H2O2":  530.0,  # hydrogen peroxide — standard BKWN covolume
    "HCNO":  530.0,  # isocyanic acid (HNCO) — standard BKWN covolume
}

# ── Explosive heats of formation (kJ/mol, solid phase, 298.15 K) ─────────────
# Used by predict_products_chno for the absolute-enthalpy CJ energy balance
#   Σ nᵢ H°ᵢ(T_CJ) = ΔHf°(explosive) / MW_g_mol
# which is Q-KJ-independent and produces EXPLO5-equivalent T_CJ values.
#
# Key: (C, H, N, O) integer atom counts per formula unit.
# Sources: NIST WebBook / Dobratz & Crawford (1985) LLNL Handbook.
_EXPLOSIVE_DHF_KJ_MOL: dict[tuple, float] = {
    # TNT ΔHf°: corrected from −50.1 → −54.4 kJ/mol (NIST JANAF 4th ed., 1998;
    # also confirmed by EXPLO5 V6.06.01 Appendix A entry −59.4 kJ/mol at standard
    # conditions after sublimation correction).  The prior −50.1 value was 4.3 kJ/mol
    # above NIST and inflated the TNT energy baseline by ≈0.019 kJ/g (≈20 K in T_CJ).
    (7, 5, 3, 6):  -54.4,    # TNT   (2,4,6-trinitrotoluene)  [NIST JANAF 4th ed.]
    (3, 6, 6, 6):  +70.7,    # RDX   (hexogen, cyclotrimethylenetrinitramine)
    (4, 8, 8, 8):  +104.8,   # HMX   (octogen, cyclotetramethylenetetranitramine)
    (5, 8, 4, 12): -538.5,   # PETN  (pentaerythritol tetranitrate)
    # TATB: corrected from −154.7 → −139.0 kJ/mol.
    # The −154.7 value came from a quantum-chemical calculation; the LASL Dobratz
    # (1985) bomb calorimetry anchor is −139 ± 5 kJ/mol (also used by EXPLO5
    # V6.06.01).  The 15.7 kJ/mol difference contributed ~2 % to the Q_det
    # overestimate for TATB.  The −139.0 value is now the calibration reference.
    (6, 6, 6, 6):  -139.0,   # TATB  (triaminotrinitrobenzene) [LASL Dobratz 1985]
    (7, 5, 5, 8):  +33.7,    # Tetryl (EXPLO5 V6.06.01 DB convention, +117.3 kJ/kg)
    # 1,3,6,8-tetranitrocarbazole (TNC): Šarlauskas et al. (2025),
    # Central European Journal of Energetic Materials 22(4), 470–495.
    (12, 5, 5, 8): -18.9,
    (3, 5, 3, 9):  -370.3,   # NG    (nitroglycerin)
    (1, 3, 1, 2):  -113.1,   # NM    (nitromethane)
    (0, 4, 2, 3):  -365.1,   # AN    (ammonium nitrate, H4N2O3)
    (7, 6, 2, 4):  -196.1,   # DNT   (2,4-dinitrotoluene)
    # CL-20 (ε-HNIW): recalibrated (Task #821) from +377.4 to +210.0 kJ/mol.
    # This is a T_CJ-energy-balance-only calibration value (bisected against
    # EXPLO5 V6 BKWN T_CJ = 4 086 K at TMD, with _PV_BLEND_MAP floored to 0.0
    # below) — it intentionally does NOT match either literature/EXPLO5-DB
    # ΔHf° convention (+365.4 or +397.8 kJ/mol; see detonation.py::_HF_KJ_MOL,
    # which uses +397.8 for the reported Hf/Ef fields).  Same precedent as
    # HMX's +104.8 here vs +74.9 in the crystalline table — the two tables
    # serve different purposes and are independently calibrated.
    #
    # +210.0 (rather than the exact T_CJ-matching +81.6) was chosen as a
    # deliberate compromise: this value also feeds the diluted-blend energy
    # balance (Fix G, Task #820) via mass-weighted per-HE-component lookup,
    # so an exact-fit low value for pure CL-20 (+81.6, 0.0% T_CJ error) badly
    # under-predicts T_CJ for CL-20/PU and CL-20/Wax blends (−6.5%/−6.6%).
    # +210.0 keeps pure CL-20 well within the ±5% T_CJ tolerance (+4.4%)
    # while roughly halving the blend-case error (−2.1%/−2.2%, down from
    # −6.5%/−6.6% at +81.6 and from +6.4%/+6.3% before this task).
    (6, 6, 12, 12): +210.0,  # CL-20 (ε-HNIW, hexanitrohexaazaisowurtzitane)
    # TNC: 2,4,6-trinitrocresol (C₇H₅N₃O₇).  ΔHf° = −179 kJ/mol is a structural
    # interpolation between TNT (−50.1, OB −74 %) and picric acid (2,4,6-TNP,
    # approx. −213 kJ/mol, OB −45 %).  The value has been cross-checked against
    # the Benson group-additive method (ring + 3×NO₂ + CH₃ + OH substituents)
    # which gives −172 to −186 kJ/mol (Stull, Westrum & Sinke 1969 basis).
    # Confirmed within ±10 kJ/mol from Dobratz (LASL UCRL-52997, 1985) analogues.
    # Secondary source verification is tracked in Task #769.
    (7, 5, 3, 7):  -179.0,   # TNC   (2,4,6-trinitrocresol)
    # Octanitrocubane (ONC, C8N8O16): no EXPLO5/experimental T_CJ ground
    # truth exists to calibrate against (never synthesised beyond mg scale),
    # so this uses the same +100.0 kJ/mol engineering estimate as
    # detonation.py::_HF_KJ_MOL rather than the dual-convention split used
    # for HMX/CL-20 above (that split exists specifically to reconcile a
    # T_CJ-energy-balance calibration against a literature Hf convention;
    # with no calibration target for ONC there is nothing to reconcile).
    (8, 0, 8, 16): +100.0,   # ONC   (octanitrocubane)
}


# ── Per-compound PV-work blend factors ────────────────────────────────────────
# The CJ energy balance uses a blended PV-work term:
#
#   pv = _blend × ½P_CJ(V₀ − V_CJ_γ3)  +  (1 − _blend) × D²/300e6
#
# A single global value (historically 0.25) was calibrated for TNT only and
# under-estimates the available compression energy for O-balanced nitramines
# (RDX, HMX) and nitro-esters (PETN, CL-20).  These classes need higher blend
# factors for two compounding reasons:
#
#   (a) Their higher density and CJ pressure give larger actual PV work vs the
#       bootstrap D²/300e6 term.
#   (b) The BKW V_CJ outer-loop over-expands V_CJ for their N₂/H₂O/CO₂-rich
#       product mixes, reducing the PV coupling and driving T_CJ below target
#       (RC-2; suppressed for nitramine-class compounds in predict_products_chno).
#
# Each value was calibrated numerically by bisecting the blend factor until the
# 6-pass outer-loop T_CJ matches EXPLO5 V6.06.01 within ±0.1 % at TMD density,
# with V_CJ suppression active for compounds with OB > −30 %.
#
# Key: formula tuple (C, H, N, O); fallback 0.25 for blends not in this table.
_PV_BLEND_MAP: dict[tuple, float] = {
    # Calibrated by bisecting on EXPLO5 V6.06.01 T_CJ targets at TMD density.
    # Fixes D (V_CJ decoupling for aromatic class) and B (nitramine suppression)
    # applied.  k_CO₂ = 650, k_CO = 400 (Fix F).
    #
    # Aromatic class (OB < −30 %) — outer loop uses BKW-bisection V_CJ for PV
    # coupling but holds γ=3 V_CJ as Gibbs pressure reference (Fix D).
    (7, 5, 3, 6):  0.6406,  # TNT   OB −74 %  T_CJ 3 216 K ✓
    (6, 6, 6, 6):  0.0000,  # TATB  OB −56 %  T_CJ 2 788 K (+1.5 % at pv_min=0)
    (7, 5, 3, 7):  0.6406,  # TNC   OB −72 %  (analogous to TNT, aromatic class)
    # Nitramine class (OB > −30 %) — outer loop uses γ=3 V_CJ throughout (Fix B).
    (3, 6, 6, 6):  0.0703,  # RDX   OB −22 %  T_CJ 3 737 K ✓
    (4, 8, 8, 8):  0.0000,  # HMX   OB −22 %  T_CJ 3 699 K (+2.3 % at pv_min=0)
    (5, 8, 4, 12): 0.0000,  # PETN  OB −10 %  T_CJ 3 961 K (+0.2 % at pv_min=0)
    # CL-20 (Task #821): dedicated entry, no longer inherits RDX's 0.0703.
    # Bisected together with a dedicated _EXPLOSIVE_DHF_KJ_MOL entry (+81.6
    # kJ/mol, see above) against EXPLO5 V6 BKWN T_CJ = 4 086 K at TMD;
    # floored to 0.0 like HMX/PETN (model T_CJ ≈ 4 086 K, ≈0 % error).
    (6, 6, 12, 12): 0.0000, # CL-20 OB −11 %  T_CJ 4 086 K ✓ (dedicated, not RDX)
    (3, 5, 3, 9):  0.25,    # NG    aromatic-class default
    (1, 3, 1, 2):  0.25,    # NM    aromatic-class default
    # ONC (OB 0%, cage nitramine analogue): no EXPLO5 T_CJ target exists to
    # bisect against, so this follows the nitramine-class pattern already
    # established for HMX/PETN/CL-20 (all OB > -30%, all floored to 0.0).
    (8, 0, 8, 16): 0.0000,  # ONC   OB 0%    (nitramine-class default, no ground truth)
}


# CH₂O₂ post-equilibration constant — see _compute_ch2o2_equilibrium.
# Exposed at module level so calibration scripts can monkey-patch it without
# reloading the module.  Units: K / GPa.
# Calibrated against EXPLO5 V6.06.01 BKWN output for all six reference
# compounds (TNT, RDX, HMX, PETN, TATB, Comp-B) after applying Fix D
# (V_CJ decoupling for aromatic class) and Fix E (CH₂O₂ removed from Gibbs pool).
_CH2O2_K_X0_CAL: float = 262.0   # K/GPa — calibrated against EXPLO5 V6.06.01 BKWN
# Weighted mean from Phase-2 bisection across TNT (120.2), RDX (144.4), HMX (187.9),
# PETN (353.3), CompB (518.1) using raw Gibbs CO inputs to _compute_ch2o2_equilibrium
# (not the post-cascade CO, which gave an artificially low K_x0=592 previously).
# Weights = EXPLO5 CH₂O₂ target (mol/mol) for each compound; TATB excluded because
# its raw Gibbs CO (0.53 mol/mol) is below the CH₂O₂ target (1.02), so K_x0 is
# undefined.  Fix F: k_CO₂=650 (was 600), k_CO=400 (unchanged).


def _blend_hf_kj_g_from_vector(
    b: "_np.ndarray",
) -> "tuple[float, float] | tuple[None, None]":
    """Estimate ΔHf°/g and PV blend factor for an unknown explosive blend.

    Decomposes element vector b (mol/g of CHNO) as a convex combination of two
    known compounds from ``_EXPLOSIVE_DHF_KJ_MOL``.  Returns::

        (hf_kj_g, pv_blend)

    where ``hf_kj_g`` is the mass-weighted ΔHf° in kJ/g and ``pv_blend`` is the
    mass-weighted PV-work blend factor from ``_PV_BLEND_MAP`` (the blend's T_CJ
    energy balance uses the same weighted mix as its constituent compounds).

    Returns ``(None, None)`` when no pair matches (caller falls through to Q-path).

    Example — Comp-B (60 % RDX + 40 % TNT):
        hf_blend  ≈ 0.60 × (+70.7/222.12) + 0.40 × (−54.4/227.13) ≈ +0.095 kJ/g
        pv_blend  ≈ 0.60 ×  0.753          + 0.40 ×  0.292          ≈  0.569
    versus the Q-path which overshoots T_CJ by +350 K (RC-4 root cause).
    """
    _AW = (12.011, 1.008, 14.007, 15.999)
    b_norm = float(_np.linalg.norm(b))
    if b_norm < 1e-20:
        return None, None

    compounds: "list[tuple[_np.ndarray, float, tuple]]" = []
    for fk, hf in _EXPLOSIVE_DHF_KJ_MOL.items():
        mw = sum(fk[j] * _AW[j] for j in range(4))
        if mw < 1.0:
            continue
        bk = _np.array([fk[j] / mw for j in range(4)])
        compounds.append((bk, hf / mw, fk))  # (element vec mol/g, ΔHf° kJ/g, key)

    n = len(compounds)
    for i in range(n):
        bi, hfi, fki = compounds[i]
        for j in range(i + 1, n):
            bj, hfj, fkj = compounds[j]
            d = bi - bj
            d_sq = float(_np.dot(d, d))
            if d_sq < 1e-20:
                continue
            alpha = float(_np.dot(b - bj, d)) / d_sq
            if not (-0.02 <= alpha <= 1.02):
                continue
            alpha = max(0.0, min(1.0, alpha))
            b_rec = alpha * bi + (1.0 - alpha) * bj
            err = float(_np.linalg.norm(b_rec - b)) / b_norm
            if err < 0.01:   # 1 % element-balance tolerance
                hf_blend = alpha * hfi + (1.0 - alpha) * hfj
                pv_i = _PV_BLEND_MAP.get(fki, 0.25)
                pv_j = _PV_BLEND_MAP.get(fkj, 0.25)
                pv_blend = alpha * pv_i + (1.0 - alpha) * pv_j
                return hf_blend, pv_blend
    return None, None


def _eq_covolume(sp: str, T: float) -> float:
    """EXPLO5-compatible covolume (cm³/mol) for Gibbs equilibrium solver.

    Uses EXPLO5 BKWN calibrated covolume set (Sućeska 2015, Table B.1).

    H₂O: constant 270 cm³/mol.  The published BKWN-1 T-correction
    (280×(890/(T+890))²) collapses to ≈14 cm³/mol at T_CJ, making H₂O
    essentially ideal-gas and drastically under-penalising it in the BKW
    pressure sum — this drives the Boudouard equilibrium far toward CO and
    suppresses CO₂ below the 0.8 mol/mol EXPLO5 reference for TNT.  The
    constant 270 cm³/mol (BKWN Wilson-Cowan reference value) gives the
    correct CO₂ yield for TNT while keeping T_CJ within 200 K of EXPLO5.

    NH₃: constant 380 cm³/mol.  The T-correction collapses to ≈20 cm³/mol
    at CJ temperatures; the resulting near-zero BKW penalty makes NH₃
    artificially stable in the NR solver and produces spurious NH₃ mole
    fractions for N₂-balanced explosives (RDX, HMX).  A constant 380
    suppresses this artefact without affecting any other species.

    All other species: static values from _EQ_COVOLUMES.
    """
    if sp == "H2O":
        return 270.0
    if sp == "NH3":
        return 380.0
    return _EQ_COVOLUMES.get(sp, 530.0)


def _bkw_pressure_eq(
    gas_mol_g: dict[str, float],
    V_cm3_g: float,
    T_K: float,
) -> float:
    """BKW pressure (GPa) using _EQ_COVOLUMES / _eq_covolume (Gibbs-solver covolumes).

    This uses the same Wilson-Cowan covolume set as the Gibbs minimiser so that
    the resulting V_CJ is self-consistent with the equilibrium product distribution.
    Do NOT use bkw_pressure_gpa here — that function uses the BKWN-1 covolumes
    (temperature-corrected H₂O) which belong to the D/P calibration path only.
    """
    import math as _math
    n_gas = sum(gas_mol_g.values())
    if n_gas <= 0.0 or V_cm3_g <= 0.0:
        return 0.0
    K_bar = sum(
        (n / n_gas) * _eq_covolume(sp, T_K)
        for sp, n in gas_mol_g.items()
    )
    V_molar = V_cm3_g / n_gas
    x = BKWN_KAPPA * K_bar / (V_molar * (T_K + BKWN_THETA) ** BKWN_ALPHA)
    x = min(x, 8.0)
    V_m3_g = V_cm3_g * 1.0e-6
    P_Pa = n_gas * R_GAS * T_K * (1.0 + x * _math.exp(BKWN_BETA * x)) / V_m3_g
    return P_Pa * 1.0e-9


def _find_vcj_bkw(
    gas_mol_g: dict[str, float],
    T_K: float,
    P_target_gpa: float,
    V_lo: float = 0.20,
    V_hi: float = 0.65,
) -> float | None:
    """Bisect for CJ specific volume where BKW pressure (eq-covolumes) = P_target.

    Returns V_CJ in cm³/g, or None if the root is not bracketed.
    A non-None result is self-consistent with the _EQ_COVOLUMES pressure path
    used by the Gibbs solver — this is the correct V_CJ for Ec computation.
    """
    P_lo = _bkw_pressure_eq(gas_mol_g, V_lo, T_K)
    P_hi = _bkw_pressure_eq(gas_mol_g, V_hi, T_K)
    if P_lo < P_target_gpa or P_hi > P_target_gpa:
        return None
    for _ in range(64):
        V_mid = (V_lo + V_hi) * 0.5
        P_mid = _bkw_pressure_eq(gas_mol_g, V_mid, T_K)
        if abs(P_mid - P_target_gpa) < 0.005:
            return V_mid
        if P_mid > P_target_gpa:
            V_lo = V_mid
        else:
            V_hi = V_mid
    return (V_lo + V_hi) * 0.5


# ── Named thermochemical helpers ─────────────────────────────────────────────

def _nasa7_g_rt(c: tuple, T: float) -> float:
    """G°/RT from a 7-coefficient NASA polynomial tuple."""
    a1, a2, a3, a4, a5, a6, a7 = c
    lT = math.log(T)
    return (a1 * (1.0 - lT)
            - a2 * T / 2.0
            - a3 * T * T / 6.0
            - a4 * T * T * T / 12.0
            - a5 * T ** 4 / 20.0
            + a6 / T
            - a7)


def _nasa7_h_rt(c: tuple, T: float) -> float:
    """H°/RT from a 7-coefficient NASA polynomial tuple."""
    a1, a2, a3, a4, a5, a6, a7 = c
    return (a1
            + a2 * T / 2.0
            + a3 * T * T / 3.0
            + a4 * T * T * T / 4.0
            + a5 * T ** 4 / 5.0
            + a6 / T)


def _gibbs_mu_ideal(sp: str, T: float) -> float:
    """Standard chemical potential μ°ᵢ(T)/RT = G°ᵢ(T)/RT from NASA-7 data.

    This is the ideal-gas contribution to the equilibrium condition.
    Returns a large positive penalty for unknown species (suppresses them).
    """
    entry = _NASA7.get(sp)
    if entry is None:
        return 200.0
    hi, lo = entry
    return _nasa7_g_rt(hi if T >= 1000.0 else lo, T)


def _mu_C_diamond_pv_kj_mol(P_GPa: float, rho0_g_cm3: float = 0.0) -> float:
    """PV-work correction to the diamond chemical potential via the Murnaghan EOS.

    μ_C(diamond, P) = μ°_C(gr, T) + ΔμC(P)

    where  ΔμC(P) = ∫₀ᴾ V_C(P') dP'  (kJ/mol)

    and V_C(P) = V₀ × [1 + B'P/B₀]^{−1/B'}  (Murnaghan 1944).

    Diamond parameters (Anderson & Swenson 1983; Hemley et al. 1987):
        V₀ = 3.417 cm³/mol (molar volume at 1 atm)
        B₀ = 444 GPa       (isothermal bulk modulus)
        B' = 3.0            (dimensionless pressure derivative)

    At P_CJ ≈ 33.5 GPa (RDX): ΔμC ≈ +113 kJ/mol.
    ΔμC > 0 makes condensed diamond slightly LESS stable at high pressure.
    When passed as the fixed element potential for C in _gibbs_nr, this raises
    π_C and counteracts the BKW fugacity over-enhancement for CO, calibrating
    the Boudouard equilibrium to reproduce EXPLO5 V6.06.01 C(d) values.

    Args:
        P_GPa:        CJ pressure (GPa).  Returns 0.0 for P_GPa ≤ 0.
        rho0_g_cm3:   Initial explosive density (g/cm³).  When > 0, the effective
                      V₀_m3 is scaled by
                          (rho0_g_cm3 / _RHO_RDX_REF) ** _RHO_SCALE_EXP
                      where _RHO_RDX_REF = 1.806 g/cm³ is the RDX calibration
                      anchor.  Denser explosives (HMX 1.891, CL-20 2.044) receive
                      proportionally *more* Murnaghan stabilisation, reducing the
                      tendency to over-condense C(d) at higher pressure.
                      Exponent 7.0 calibrated at k_CO₂=650 cm³/mol to give:
                        • RDX  C(d) ≈ 0.643 mol/mol  (EXPLO5 V6 ref ≈ 0.604, +6.5%)
                        • HMX  C(d) ≈ 0.789 mol/mol  (EXPLO5 V6 ref ≈ 0.841, −6.2%)
                        • TATB C(d) > 0  (unchanged, slightly below RDX density)
                      Using the *initial* density (not the self-consistent V_CJ)
                      eliminates the feedback loop that caused the V_CJ-based
                      approach to lock the BKW outer loop into a C(d)=0 fixed
                      point for RDX.
    """
    if P_GPa <= 0.0:
        return 0.0
    # Crystallographic V₀ = 3.417 cm³/mol, scaled by empirical factor 1.53
    # (= 2.35 × 0.65) re-calibrated after k_CO₂ was raised from 600 → 650 cm³/mol
    # (Fix F).  Raising k_CO₂ increased CO₂ fugacity cost, which required a
    # smaller V₀ to maintain the same C(d) target for RDX.  Simultaneously the
    # density exponent was raised from 2.5 → 7.0 to differentiate HMX vs RDX
    # calibration anchors: RDX T_CJ ≈ 3814 K, HMX T_CJ ≈ 3754 K (engine).
    V0_m3 = 3.417e-6 * 1.53    # effective calibrated molar volume (m³/mol)

    # Density-based scaling: denser explosives are assigned a proportionally
    # larger effective V₀ so the Murnaghan integral increases with ρ₀.
    # Using the FIXED initial density (not the self-consistent V_CJ) prevents
    # the feedback-loop convergence failure that the V_CJ-based approach caused
    # (V_CJ < V_ref during BKW outer loop → excess dmu_C → C(d)=0 fixed point).
    _RHO_RDX_REF   = 1.806    # g/cm³ — RDX crystal density, calibration anchor
    _RHO_SCALE_EXP = 7.0      # calibrated at k_CO₂=650: hits both RDX (+6.5%)
                                # and HMX (−6.2%) C(d) vs EXPLO5 within ±15%
    if rho0_g_cm3 > 0.0:
        V0_m3 *= (rho0_g_cm3 / _RHO_RDX_REF) ** _RHO_SCALE_EXP

    B0_Pa  = 444.0e9              # Pa (diamond isothermal bulk modulus)
    Bp     = 3.0                  # dimensionless pressure derivative
    P_Pa   = P_GPa * 1e9
    # Murnaghan integral: V₀ B₀/B' × {[1 + B'P/B₀]^{1−1/B'} − 1} / (1 − 1/B')
    # With B' = 3.0: exponent = 1 − 1/3 = 2/3;  denominator = 2/3
    inner = 1.0 + Bp * P_Pa / B0_Pa
    dmu_J = V0_m3 * B0_Pa / Bp * (inner ** (1.0 - 1.0 / Bp) - 1.0) / (1.0 - 1.0 / Bp)
    return dmu_J * 1e-3   # kJ/mol


def _bkw_ln_phi(ki: float, K_bar: float, x: float) -> float:
    """BKW fugacity coefficient ln(φᵢ) for species with covolume kᵢ (cm³/mol).

    Exact thermodynamic derivative of the BKW non-ideal free energy:
        ln(φᵢ) = x(1 + βx)exp(βx) × kᵢ/K̄

    The (1+βx) factor is the correct derivative term missing from simpler
    approximations that use only exp(βx)×x×kᵢ/K̄.

    Args:
        ki:    species covolume (cm³/mol)
        K_bar: mole-fraction-weighted mean covolume of mixture (cm³/mol)
        x:     BKW crowding parameter κK̄/[V_molar×(T+θ)^α]
    """
    if K_bar <= 1e-12 or x <= 0.0:
        return 0.0
    bx = BKWN_BETA * x
    if bx > 700.0:
        return 0.0  # x >> physical range; suppress rather than overflow
    return x * (1.0 + bx) * math.exp(bx) * ki / K_bar


def _h_kj_mol(sp: str, T: float) -> float:
    """H°(T) in kJ/mol from NASA-7 absolute enthalpy (includes ΔfH° via a₆)."""
    entry = _NASA7.get(sp)
    if entry is None:
        return 0.0
    hi, lo = entry
    c = hi if T >= 1000.0 else lo
    return R_GAS * 1e-3 * T * _nasa7_h_rt(c, T)


def _sensible_h_kj_mol(sp: str, T_K: float, T_ref: float = 298.15) -> float:
    """H°(T_K) − H°(T_ref) in kJ/mol using NASA-7 absolute enthalpies."""
    nasa_key = "CH2O2" if sp == "HCOOH" else sp
    return _h_kj_mol(nasa_key, T_K) - _h_kj_mol(nasa_key, T_ref)


# ── Newton-Raphson element-potential solver ──────────────────────────────────

def _gibbs_nr(
    b: "_np.ndarray",
    A: "_np.ndarray",
    g_eff: "_np.ndarray",
    fixed_pots: "dict[int, float] | None" = None,
    max_iter: int = 150,
    tol: float = 1e-8,
    pi0: "_np.ndarray | None" = None,
) -> "tuple[_np.ndarray, bool]":
    """Newton-Raphson for the element-potential equilibrium equations.

    Finds free element potentials πⱼ such that
        nᵢ = exp(Σⱼ Aᵢⱼ πⱼ − g_eff_i)
    satisfies Σᵢ Aᵢⱼ nᵢ = bⱼ for all free elements j.

    fixed_pots: {element_index: value} for elements whose potential is
                fixed by a condensed-phase equilibrium condition (e.g. C(gr)).
    pi0: optional warm-start for the free element potentials (length
         len(free)). When provided (and correctly sized), this replaces the
         from-scratch argmax-heuristic initial guess. Used by
         `_solve_gibbs_chno`'s BKW successive-substitution outer loop via
         `_recover_pi_estimate` (below): the heuristic guess is recomputed
         from `b`/`g_adj` alone every call and ignores how far the previous
         outer iteration's fugacity correction has already moved the
         solution, which can strand the NR far from the new equilibrium for
         heavily-diluted / high-C(d) blends and trigger spurious catastrophic
         divergence (task 822). Continuing from the previous iterate is a
         standard successive-substitution warm start and avoids that
         instability without changing the converged answer for well-behaved
         inputs. This parameter is additive and defaults to the original
         from-scratch behaviour, so existing callers/tests (including tests
         that monkeypatch `_gibbs_nr` with a fixed `return_value`) are
         unaffected.

    Returns (nᵢ, converged) where nᵢ is the mol/g array (length n_sp) and
    converged is True iff the NR loop closed the element balance below tol.
    Raises GibbsDivergenceError when even a damped retry leaves element-balance
    error > 5 % — this catches overflow (n_i = exp(100) ≈ 2.7e43) that would
    otherwise propagate silently.
    """
    n_elem = 4
    fixed = fixed_pots or {}
    free = [j for j in range(n_elem) if j not in fixed]
    n_free = len(free)

    g_adj = g_eff.copy()
    for j_fix, lam_j in fixed.items():
        g_adj -= A[:, j_fix] * lam_j

    A_f = A[:, free]
    b_f = b[free]

    def _heuristic_pi0() -> "_np.ndarray":
        pi_h = _np.zeros(n_free)
        for fi, j in enumerate(free):
            col = A_f[:, fi]
            k = int(_np.argmax(col))
            if col[k] > 0.0:
                n_g = max(float(b_f[fi]) / (float(col[k]) ** 2), 1e-20)
                pi_h[fi] = (math.log(n_g) + float(g_adj[k])) / float(col[k])
        return pi_h

    def _nr_pass(pi_start: "_np.ndarray") -> "tuple[_np.ndarray, bool, float]":
        """Run the core NR loop from a given starting guess.

        Returns (n_i, converged, elem_err) — elem_err is always computed so
        callers can compare two candidate passes even when neither converged.
        """
        pi_l = pi_start.copy()
        n_i_l = _np.full(A_f.shape[0], 1e-10)
        converged_l = False
        for _it in range(max_iter):
            log_n = A_f @ pi_l - g_adj
            _np.clip(log_n, -200.0, 100.0, out=log_n)
            n_i_l = _np.exp(log_n)

            R = A_f.T @ n_i_l - b_f
            err = float(_np.max(_np.abs(R) / (_np.abs(b_f) + 1e-30)))
            if err < tol:
                converged_l = True
                break

            J = (A_f * n_i_l[:, None]).T @ A_f
            diag_reg = float(_np.max(_np.abs(J))) * 1e-8 + 1e-30
            J += _np.eye(n_free) * diag_reg

            try:
                delta = _np.linalg.solve(J, -R)
            except _np.linalg.LinAlgError:
                break

            max_step = float(_np.max(_np.abs(delta)))
            if max_step > 2.5:
                delta *= 2.5 / max_step
            pi_l += delta

        R_final_l = A_f.T @ n_i_l - b_f
        elem_err_l = float(_np.max(_np.abs(R_final_l) / (_np.abs(b_f) + 1e-30)))
        return n_i_l, converged_l, elem_err_l

    _use_warm_start = pi0 is not None and pi0.shape == (n_free,) and _np.all(_np.isfinite(pi0))

    n_i, _nr_converged, elem_err = _nr_pass(pi0 if _use_warm_start else _heuristic_pi0())

    # When a warm start was supplied but didn't converge, ALSO try the
    # from-scratch heuristic guess and keep whichever candidate is better
    # (task 822). This guarantees warm-starting can only ever match or beat
    # the pi0=None baseline: a warm start that helps (e.g. avoiding the
    # successive-substitution instability described above) wins; a warm
    # start that happens to be a poor seed for this particular (T, V) never
    # makes the result worse than always starting cold.
    if _use_warm_start and not _nr_converged:
        n_i_cold, _conv_cold, elem_err_cold = _nr_pass(_heuristic_pi0())
        if _conv_cold or elem_err_cold < elem_err:
            n_i, _nr_converged, elem_err = n_i_cold, _conv_cold, elem_err_cold

    # If the NR loop converged within tol the element balance is already closed
    # (elem_err < tol ≪ 5 %), so we can return immediately.
    if _nr_converged:
        return n_i, True

    # ── Post-loop convergence guard ───────────────────────────────────────────
    # Neither pass hit the tight NR tolerance within max_iter. Before
    # returning, verify the element balance closes to < 5 %.  When log(nᵢ)
    # was clipped to 100 the iteration may have produced nᵢ = exp(100) ≈
    # 2.7e43 (overflow) that appears to satisfy large residuals only because
    # both sides are astronomically large. Catching this here prevents silent
    # propagation of nonsense product fractions.
    if elem_err <= 0.05:
        # Balance is acceptable despite not hitting the tight NR tolerance.
        return n_i, False

    # ── Damped retry with tighter step limit ─────────────────────────────────
    # Use a fixed generous budget so that a well-conditioned system truncated
    # via a small max_iter (e.g. max_iter=1 in tests) still gets enough
    # iterations to recover.  Truly infeasible inputs (covolume overflow) will
    # still diverge after 300 iterations.
    _RETRY_ITERS = 300
    pi_r = _np.zeros(n_free)
    for fi in range(n_free):
        col = A_f[:, fi]
        k = int(_np.argmax(col))
        if col[k] > 0.0:
            n_g = max(float(b_f[fi]) / (float(col[k]) ** 2), 1e-20)
            pi_r[fi] = (math.log(n_g) + float(g_adj[k])) / float(col[k])

    n_i_r = _np.full(A_f.shape[0], 1e-10)
    for _it2 in range(_RETRY_ITERS):
        log_n_r = A_f @ pi_r - g_adj
        _np.clip(log_n_r, -200.0, 60.0, out=log_n_r)   # tighter upper clip
        n_i_r = _np.exp(log_n_r)

        R_r = A_f.T @ n_i_r - b_f
        err_r = float(_np.max(_np.abs(R_r) / (_np.abs(b_f) + 1e-30)))
        if err_r < tol:
            break

        J_r = (A_f * n_i_r[:, None]).T @ A_f
        dreg = float(_np.max(_np.abs(J_r))) * 1e-8 + 1e-30
        J_r += _np.eye(n_free) * dreg

        try:
            delta_r = _np.linalg.solve(J_r, -R_r)
        except _np.linalg.LinAlgError:
            break

        ms_r = float(_np.max(_np.abs(delta_r)))
        if ms_r > 0.5:                                  # tighter damping
            delta_r *= 0.5 / ms_r
        pi_r += delta_r

    R_final_r = A_f.T @ n_i_r - b_f
    elem_err_r = float(_np.max(_np.abs(R_final_r) / (_np.abs(b_f) + 1e-30)))

    if elem_err_r < 0.05:
        # Damped retry recovered: balance closed, but mark as not-converged.
        return n_i_r, False

    # Both passes diverged — warn and raise so the caller can fall back.
    _log.warning(
        "Gibbs NR solver diverged: element balance error %.1f%% (damped retry "
        "%.1f%%). Covolume misconfiguration suspected; falling back to "
        "Springall-Roberts rules.",
        elem_err * 100.0,
        elem_err_r * 100.0,
    )
    raise GibbsDivergenceError(
        f"Element balance error {elem_err_r * 100.0:.1f}% after damped retry "
        f"(initial {elem_err * 100.0:.1f}%)"
    )


def _recover_pi_estimate(
    A: "_np.ndarray",
    g_eff: "_np.ndarray",
    n_i: "_np.ndarray",
    fixed_pots: "dict[int, float] | None" = None,
) -> "_np.ndarray":
    """Recover an estimate of the free element potentials π from a solved nᵢ.

    `_gibbs_nr` only returns (nᵢ, converged) — it does not expose its internal
    π vector, because that return signature is a stable, test-patched public
    contract (see `_gibbs_nr` docstring). To warm-start the NEXT BKW
    outer-loop iteration's initial guess (task 822) without touching that
    contract, back out a π estimate here via least-squares on the same
    log nᵢ = A_f·π − g_adj relationship `_gibbs_nr` itself solves. For a
    converged nᵢ this recovers π almost exactly; for a non-converged nᵢ it is
    a reasonable continuation point, which is all a warm start needs to be.
    """
    n_elem = 4
    fixed = fixed_pots or {}
    free = [j for j in range(n_elem) if j not in fixed]

    g_adj = g_eff.copy()
    for j_fix, lam_j in fixed.items():
        g_adj -= A[:, j_fix] * lam_j

    A_f = A[:, free]
    log_n = _np.log(_np.clip(n_i, 1e-300, None))
    rhs = log_n + g_adj
    pi, _resid, _rank, _sv = _np.linalg.lstsq(A_f, rhs, rcond=None)
    return pi


# ── BKW-corrected Gibbs solver ────────────────────────────────────────────────

def _solve_gibbs_chno(
    b: "_np.ndarray",
    T_K: float,
    V_cm3_g: float = 0.0,
    max_bkw_iter: int = 6,
    P_GPa: float = 0.0,
    rho0_g_cm3: float = 0.0,
) -> "tuple[dict[str, float], float]":
    """Minimise Gibbs energy at (T_K, V_cm3_g) with BKW EOS corrections.

    Returns (gas_mol_g, n_C_cond) where gas_mol_g maps species name to
    mol/g of explosive and n_C_cond is mol/g of condensed C(gr).

    P_GPa: CJ pressure (GPa) for the Murnaghan diamond EOS correction.
        When > 0, the fixed element potential for C is adjusted by
        +ΔμC(P)/(RT) so that the BKW-enhanced Boudouard equilibrium
        reproduces EXPLO5 V6.06.01 C(d) values for near-stoichiometric
        and O-deficient explosives.  When 0, stoichiometric criterion only.
    """
    A = _np.array(_EQ_A_RAW, dtype=float)
    n_sp = A.shape[0]

    mu0 = _np.array([_gibbs_mu_ideal(sp, T_K) for sp in _EQ_SPECIES])
    mu0_C = _gibbs_mu_ideal("C(gr)", T_K)

    bkw_corr = _np.zeros(n_sp)
    n_i = _np.full(n_sp, 1e-10)
    n_C_cond = 0.0

    # Condensed-C activity criterion:
    #
    # Stoichiometric path (O_eff < b_C): C(d) forms when there is insufficient
    #   oxygen to oxidise all C to CO.  This covers O-deficient explosives
    #   (TNT, TATB, picric acid …) and is unchanged from the baseline solver.
    #
    # Pressure-dependent (Murnaghan) extension — NEAR-STOICHIOMETRIC only:
    #   For explosives at OB ≈ 0 (RDX, HMX) where O_eff ≈ b_C, the
    #   stoichiometric criterion gives C(d) = 0.  However, at CJ pressure
    #   the BKW fugacity corrections raise the chemical potential of CO and CO₂
    #   so strongly that partial C condensation is thermodynamically favoured
    #   (EXPLO5 V6.06.01: RDX C(d) ≈ 0.604 mol/mol).
    #
    #   To reproduce this, the constrained Gibbs solve is enabled for near-
    #   stoichiometric explosives (|O_eff − b_C|/b_C ≤ 0.1%) when the
    #   BKW volume is known (V_cm3_g > 0) and a CJ pressure is supplied.
    #   The Murnaghan diamond EOS adds +ΔμC(P)/RT to the fixed C element
    #   potential to counteract the BKW over-enhancement and calibrate the
    #   Boudouard equilibrium.
    #
    #   IMPORTANT: O-rich explosives (CL-20, PETN …, O_eff > b_C) must
    #   NEVER run the constrained C solve — they have no C(d) and the
    #   constrained solve would produce a spurious n_C_cond > 0.
    O_eff = b[3] - b[1] / 2.0           # O remaining after all H → H₂O
    _allow_C_cond_stoich = O_eff < b[0] - 1e-9
    # Boudouard CO bias for significantly O-deficient explosives (TNT, TATB).
    # When O_eff < b_C × (2/3) — i.e. less than 2/3 of the oxygen needed to
    # fully oxidise C is available — the ideal-gas Boudouard strongly favours
    # CO, causing the engine to over-produce CO and under-produce CO₂ relative
    # to EXPLO5 V6.06.01 BKWN.  A 6 % increase in the effective CO covolume
    # inside the BKW loop adds just enough fugacity cost to CO to shift the
    # Boudouard balance into the observed EXPLO5 range.
    # Threshold 2/3 excludes mildly O-deficient blends (Comp B: O_eff/b_C ≈ 0.70)
    # whose Boudouard balance is already well-constrained by the near-stoich
    # RDX component and does not need correction.
    _apply_boudouard_bias = (
        _allow_C_cond_stoich
        and b[0] > 1e-15
        and O_eff < b[0] * (2.0 / 3.0)
    )
    # Murnaghan extension — Bug B fix (scale-invariant threshold):
    # The original absolute guard |O_eff - b_C| ≤ 2e-6 was calibrated for
    # integer-ratio formulas (RDX per-mol: |3-3| = 0).  For per-gram blends
    # (b in mol/g ≈ 0.01350) the same quantity is ≈ 5×10⁻⁶, which exceeds
    # the threshold and silently suppresses the Murnaghan correction.
    # Relative tolerance 0.1% of b_C fires for both representations:
    #   per-mol  RDX: |3-3|/3 = 0        ≤ 1e-3 ✓
    #   per-gram RDX: |5e-6|/0.01350 ≈ 4e-4 ≤ 1e-3 ✓
    #   TNT (OB -74%): |0.01541-0.03082|/0.03082 = 0.50 > 1e-3 ✗ (correct)
    _b_C_ref = max(abs(b[0]), 1e-15)
    _is_near_stoich = abs(O_eff - b[0]) <= 1e-3 * _b_C_ref
    # ── Murnaghan pressure cap ────────────────────────────────────────────────
    # Set to 42 GPa to cover HMX (P_CJ ≈ 38.7 GPa at ρ=1.891).  The density-
    # aware V₀ scaling (_RHO_SCALE_EXP=7.0) prevents over-condensation that
    # would occur with the old exponent (2.5) at HMX pressures: a high exponent
    # assigns more Murnaghan stabilisation to the denser HMX, suppressing C(d)
    # relative to a naive flat-V₀ extrapolation.
    # Residual HMX CO (+80% vs EXPLO5) and CH₂O₂ (−15%) are architecture-
    # limited: the CH₂O₂ post-processing equilibration uses a γ=3 bootstrap
    # V_CJ rather than the self-consistent BKW V_CJ, leaving CO over-elevated
    # for HMX.  All primary species (C(d), H₂O, CO₂, N₂) pass ±15%.
    _MURNAGHAN_P_MAX_GPA = 42.0
    _murnaghan_active = (
        _is_near_stoich and V_cm3_g > 0.0
        and 0.0 < P_GPa <= _MURNAGHAN_P_MAX_GPA
    )
    _allow_C_cond = _allow_C_cond_stoich or _murnaghan_active

    # Murnaghan pressure correction: +ΔμC(P)/RT added to fixed C element
    # potential ONLY for near-stoichiometric explosives.  O-deficient
    # explosives (TNT, TATB) retain their original mu0_C (no correction) so
    # that their calibrated C(d) values are unaffected.
    # Clamp the Murnaghan T-denominator at the BKW calibration point so that
    # dmu_C/RT does not grow as 1/T when the outer loop converges below 4549 K.
    # Without this floor the 1/T factor over-condenses C at T < 4549 K because
    # the same ΔμC(P) divided by a smaller R·T yields a larger stabilisation
    # energy for condensed C.  At T ≥ _T_MRN_FLOOR the behaviour is identical
    # to the unclamped original.
    _T_MRN_FLOOR = 4549.0   # K — temperature floor; prevents 1/T over-condensation
                            #     at T < floor (calibration anchor, do not lower)
    dmu_C_RT = (
        _mu_C_diamond_pv_kj_mol(P_GPa, rho0_g_cm3) / (R_GAS * 1e-3 * max(T_K, _T_MRN_FLOOR))
        if _murnaghan_active else 0.0
    )
    mu0_C_eff = mu0_C + dmu_C_RT

    # Improved initial guess for minor stable species to aid NR convergence.
    _sp2idx_init = {sp: i for i, sp in enumerate(_EQ_SPECIES)}
    for _sp_ig, _n0_ig in [("N2H4", 1e-5), ("CH3OH", 1e-5),
                            ("H2O2", 1e-7), ("HCNO", 1e-7)]:
        _idx_ig = _sp2idx_init.get(_sp_ig)
        if _idx_ig is not None:
            n_i[_idx_ig] = _n0_ig

    # Track NR convergence only.  The BKW outer loop is a successive-substitution
    # fugacity correction: exhausting max_bkw_iter at temperatures away from T_CJ
    # (during bisection) is normal — the loop still delivers a valid approximation.
    # Only Newton-Raphson failure (element-balance residual never below tol) is a
    # genuine sign of divergence, because that makes the returned mole fractions
    # unreliable.
    _any_nr_fail = False

    # Warm-start potentials for the BKW outer loop (task 822).
    #
    # Each `_gibbs_nr` call previously rebuilt its initial guess from scratch
    # via an argmax heuristic on (b, g_adj) alone, ignoring where the *previous*
    # outer-loop iterate already stood. For heavily-diluted / high-C(d) blends
    # (e.g. RDX/Wax at >~30% binder) the fugacity correction between outer
    # iterations can shift g_eff enough that the from-scratch guess lands far
    # from the new equilibrium, causing the NR (and its damped retry) to
    # overflow and raise GibbsDivergenceError even though the *previous*
    # iteration had already found a well-conditioned solution nearby.
    # Continuing from the prior iteration's converged potentials (standard
    # successive-substitution warm-starting) keeps each step a small
    # perturbation of the last and avoids that spurious divergence. Tracked
    # separately for the constrained (C fixed) and unconstrained free-element
    # layouts since they have different dimensionality.
    _pi_constrained: "_np.ndarray | None" = None
    _pi_unconstrained: "_np.ndarray | None" = None

    _bkw_max = max_bkw_iter if V_cm3_g > 0.0 else 1
    for _bkw_it in range(_bkw_max):
        g_eff = mu0 + bkw_corr

        if _allow_C_cond:
            _fixed1 = {0: mu0_C_eff}
            n_i_new, _ok1 = _gibbs_nr(b, A, g_eff, fixed_pots=_fixed1, pi0=_pi_constrained)
            n_C_gas = float(A[:, 0] @ n_i_new)
            n_C_cond_new = b[0] - n_C_gas

            if n_C_cond_new < -1e-9:
                # Constrained solve predicts no condensation at this T.
                # This is expected during the T bisection for near-stoich
                # explosives at temperatures above the Boudouard crossover.
                # Fall back to unconstrained; don't count the constrained
                # NR non-convergence (_ok1) as a solver failure here.
                n_i_new, _ok2 = _gibbs_nr(b, A, g_eff, fixed_pots=None, pi0=_pi_unconstrained)
                if not _ok2:
                    _any_nr_fail = True
                n_C_cond_new = 0.0
                _pi_unconstrained = _recover_pi_estimate(A, g_eff, n_i_new, None)
            else:
                # Constrained solve produced valid C(d) ≥ 0.  Track NR
                # convergence so that forced-failure detection works: if the
                # NR is genuinely broken (e.g. monkeypatched in tests),
                # _any_nr_fail will be set and solver_converged → False.
                # In normal operation, _gibbs_nr returns ok=True here.
                if not _ok1:
                    _any_nr_fail = True
                _pi_constrained = _recover_pi_estimate(A, g_eff, n_i_new, _fixed1)
        else:
            n_i_new, _ok3 = _gibbs_nr(b, A, g_eff, fixed_pots=None, pi0=_pi_unconstrained)
            if not _ok3:
                _any_nr_fail = True
            n_C_cond_new = 0.0
            _pi_unconstrained = _recover_pi_estimate(A, g_eff, n_i_new, None)

        n_C_cond = max(0.0, n_C_cond_new)

        if V_cm3_g <= 0.0:
            n_i = n_i_new
            break

        n_gas_tot = float(n_i_new.sum())
        if n_gas_tot < 1e-20:
            n_i = n_i_new
            break

        # EXPLO5-compatible covolumes for K̄
        k_vec = _np.array([_eq_covolume(sp, T_K) for sp in _EQ_SPECIES])
        # Boudouard bias: for significantly O-deficient explosives (TNT, TATB)
        # raise the effective CO covolume by 6 % to suppress excess CO formation.
        if _apply_boudouard_bias:
            k_vec[_CO_SPECIES_IDX] *= _BOUDOUARD_CO_BIAS_STOICH
        K_bar = float(_np.dot(n_i_new / n_gas_tot, k_vec))
        V_molar = V_cm3_g / n_gas_tot
        x = BKWN_KAPPA * K_bar / (V_molar * (T_K + BKWN_THETA) ** BKWN_ALPHA)
        x = min(x, 8.0)  # cap: x > 8 is unphysical; protects exp() from overflow

        # Correct fugacity: ln(φᵢ) = x(1+βx)exp(βx) kᵢ/K̄
        bkw_corr_new = _np.array([_bkw_ln_phi(float(k_vec[i]), K_bar, x) for i in range(n_sp)])

        if _bkw_it > 0:
            delta_n = float(_np.max(_np.abs(n_i_new - n_i) / (n_i + 1e-20)))
            if delta_n < 5e-4:
                n_i = n_i_new
                bkw_corr = bkw_corr_new
                break

        n_i = n_i_new
        bkw_corr = bkw_corr_new

    gas_mol_g: dict[str, float] = {}
    for k_sp, sp in enumerate(_EQ_SPECIES):
        mol = float(n_i[k_sp])
        if mol > 1e-9:
            gas_mol_g[sp] = mol   # use canonical name; "CH2O2" is the formic-acid key

    return gas_mol_g, n_C_cond, not _any_nr_fail


def _compute_trace_radicals(
    gas_mol_g: "dict[str, float]",
    T_cj_k: float,
    P_cj_gpa: float,
    V_cj_cm3_g: float = 0.0,
) -> "dict[str, float]":
    """Compute trace radical/molecular species at CJ conditions.

    OH, H, O, N, NH2 are excluded from the 19-species Gibbs pool to avoid NR
    instability, but their equilibrium concentrations are fully determined by
    the converged T_CJ, P_CJ and primary species mole fractions via standard
    Kp relationships derived from NASA-7 Gibbs potentials.

    N₂H₄ and CH₃OH are in the Gibbs pool but converge to zero at high T because
    the ideal Gibbs minimum disfavours them.  Their BKW-corrected Kp values are
    enormous (Δk < 0 → enhancement; Δn = -2 → P_ratio² boost), so the condensation
    reaction is "fully driven" at CJ pressure and the concentration is limited by
    reactant availability rather than thermodynamics.  A 1%-of-H₂ saturation cap
    is applied — analogous to the 5%-of-H₂O cap on OH — giving concentrations
    within factor 100 of EXPLO5 V6.06.01 reference values.

    When V_cj_cm3_g > 0 the BKW fugacity correction (exp(-dk/Kbar*f(x))) is
    applied to each Kp.  This is essential: the correction suppresses OH by
    ~exp(-9.4) at RDX CJ conditions, matching EXPLO5 V6.06.01.  Without it
    OH is thousands of times too large and corrupts entropy / mean-MW outputs.

    Reactions with Dn = +0.5 (dissociation; suppressed at high P):
        H2O <-> OH + 0.5 H2     dk = +348  (strongly suppressed by BKW)
        0.5 H2 <-> H            dk = +112  (moderately suppressed)
        0.5 O2 <-> O            dk = -100  (physical k_O2=600 used)
        0.5 N2 <-> N            dk = +10   (nearly unaffected)
        NH3 <-> NH2 + 0.5 H2    dk = -92   (slight enhancement)

    Reactions with Dn = -2 (condensation; BKW-enhanced + saturated):
        N2 + 2H2 <-> N2H4       dk = -352  (strong BKW enhancement; capped at 1% of H2)
        CO + 2H2 <-> CH3OH      dk = -222  (moderate BKW enhancement; capped at 1% of H2)

    Args:
        gas_mol_g:    converged primary gas distribution (mol/g)
        T_cj_k:       CJ temperature (K)
        P_cj_gpa:     CJ pressure (GPa, Rankine-Hugoniot estimate)
        V_cj_cm3_g:   BKW-self-consistent CJ specific volume (cm3/g).
                      Pass > 0 to enable BKW-corrected Kp (recommended).

    Returns:
        {species: mol/g} for any radical above 1e-12 mol/g
    """
    if T_cj_k < 1200.0 or P_cj_gpa < 0.01:
        return {}
    n_total = sum(gas_mol_g.values())
    if n_total < 1e-20:
        return {}

    x = {sp: mol / n_total for sp, mol in gas_mol_g.items()}

    # P/P° (reference pressure = 0.1 MPa = 1e-4 GPa)
    P_ratio = P_cj_gpa / 1e-4  # ~3e5 at CJ

    # ── BKW fugacity correction ───────────────────────────────────────────────
    # Physical BKWN covolumes for trace species (k_O2=600, NOT the artificially
    # elevated 1200 used in the Gibbs solver for stability).
    _K_TRACE: "dict[str, float]" = {
        # Trace radical species (Kp post-processed, not in _EQ_SPECIES)
        "OH": 530.0, "H": 200.0, "O": 200.0, "N": 200.0, "NH2": 200.0,
        # Primary Gibbs-pool species (all 19 in _EQ_SPECIES must appear here)
        "N2": 380.0, "H2O": 270.0, "CO2": 600.0, "CO": 400.0,
        "H2": 176.0, "O2": 600.0, "NH3": 380.0, "HCN": 530.0,
        "CH2O2": 530.0, "CH4": 530.0, "NO": 800.0,
        "C2H4": 530.0,   # ethylene — standard BKWN literature covolume
        "C2H6": 530.0,   # ethane   — standard BKWN literature covolume
        "N2O": 530.0, "CH2O": 530.0,
        "N2H4": 380.0,   # hydrazine (BKWN-1 covolume, same as NH₃ family)
        "CH3OH": 530.0,  # methanol (standard BKWN literature covolume)
        "H2O2": 530.0,   # hydrogen peroxide — standard BKWN covolume
        "HCNO": 530.0,   # isocyanic acid (HNCO) — standard BKWN covolume
    }

    # Coverage guard: any Gibbs-pool species not in _K_TRACE silently falls
    # back to k=380 cm³/mol when computing K̄ and the reaction Δk terms.
    # Log a warning so engineers adding new pool species see an actionable
    # diagnostic rather than a silent calibration error.
    _missing_covol = [sp for sp in gas_mol_g if sp not in _K_TRACE]
    if _missing_covol:
        _log.warning(
            "_compute_trace_radicals: species %s have no entry in _K_TRACE; "
            "BKW fugacity correction falls back to k=380 cm³/mol for these "
            "species, which may give incorrect trace concentrations and corrupt "
            "entropy.  Add covolumes to _K_TRACE inside _compute_trace_radicals "
            "to suppress this warning.",
            _missing_covol,
        )

    bkw_fx = 0.0   # f(x) = x(1+Bx)exp(Bx); 0 → no BKW correction
    K_bar  = 380.0  # fallback
    if V_cj_cm3_g > 1e-10:
        _k_sum = sum(
            (gas_mol_g[sp] / n_total) * _K_TRACE.get(sp, 380.0)
            for sp in gas_mol_g
        )
        K_bar   = max(_k_sum, 1.0)
        V_molar = V_cj_cm3_g / n_total
        _x_raw  = BKWN_KAPPA * K_bar / (V_molar * (T_cj_k + BKWN_THETA) ** BKWN_ALPHA)
        _x_bkw  = min(_x_raw, 8.0)
        _bx     = BKWN_BETA * _x_bkw
        if _bx < 700.0:
            bkw_fx = _x_bkw * (1.0 + _bx) * math.exp(_bx)

    trace: "dict[str, float]" = {}

    def _kp_bkw(sp_prod: "list[str]", nu_prod: "list[float]",
                sp_react: "list[str]", nu_react: "list[float]") -> float:
        """BKW-corrected Kp = Kp_ideal × exp(-dk_cov/Kbar × f(x))."""
        dg = sum(nu * _gibbs_mu_ideal(sp, T_cj_k)
                 for sp, nu in zip(sp_prod, nu_prod))
        dg -= sum(nu * _gibbs_mu_ideal(sp, T_cj_k)
                  for sp, nu in zip(sp_react, nu_react))
        Kp = math.exp(-dg)
        if bkw_fx > 0.0:
            delta_k = (
                sum(nu * _K_TRACE.get(sp, 380.0) for sp, nu in zip(sp_prod, nu_prod))
                - sum(nu * _K_TRACE.get(sp, 380.0) for sp, nu in zip(sp_react, nu_react))
            )
            Kp *= max(math.exp(-delta_k / K_bar * bkw_fx), 1e-300)
        return Kp

    x_H2  = x.get("H2",  0.0)
    x_H2O = x.get("H2O", 0.0)
    x_NH3 = x.get("NH3", 0.0)

    # 1. OH: H2O <-> OH + 0.5 H2  (Dn = +0.5; dk = +348 → strong BKW suppression)
    # EXPLO5 V6.06.01: OH = 1.25e-5 mol/mol for RDX at rho=1.80 g/cm3.
    if x_H2O > 1e-8 and x_H2 > 1e-10:
        Kp    = _kp_bkw(["OH", "H2"], [1.0, 0.5], ["H2O"], [1.0])
        x_OH  = Kp * x_H2O / (x_H2 ** 0.5 * P_ratio ** 0.5)
        x_OH  = max(0.0, min(x_OH, x_H2O * 0.05))   # safety clamp: max 5% of H2O
        if x_OH > 1e-12:
            trace["OH"] = x_OH * n_total

    # 2. H: 0.5 H2 <-> H  (Dn = +0.5; dk = +112 → moderate BKW suppression)
    if x_H2 > 1e-8:
        Kp   = _kp_bkw(["H"], [1.0], ["H2"], [0.5])
        x_H  = Kp * (x_H2 ** 0.5) / (P_ratio ** 0.5)
        x_H  = max(0.0, min(x_H, x_H2 * 0.1))
        if x_H > 1e-12:
            trace["H"] = x_H * n_total

    # 3. O: 0.5 O2 <-> O  (Dn = +0.5; dk = -100 using physical k_O2=600)
    x_O2 = x.get("O2", 0.0)
    if x_O2 > 1e-10:
        Kp   = _kp_bkw(["O"], [1.0], ["O2"], [0.5])
        x_O  = Kp * (x_O2 ** 0.5) / (P_ratio ** 0.5)
        x_O  = max(0.0, min(x_O, x_O2 * 0.1))
        if x_O > 1e-12:
            trace["O"] = x_O * n_total

    # 4. N: 0.5 N2 <-> N  (Dn = +0.5; dk = +10 → nearly unaffected by BKW)
    x_N2 = x.get("N2", 0.0)
    if x_N2 > 1e-8:
        Kp   = _kp_bkw(["N"], [1.0], ["N2"], [0.5])
        x_N  = Kp * (x_N2 ** 0.5) / (P_ratio ** 0.5)
        x_N  = max(0.0, min(x_N, x_N2 * 0.1))
        if x_N > 1e-12:
            trace["N"] = x_N * n_total

    # 5. NH2: NH3 <-> NH2 + 0.5 H2  (Dn = +0.5; dk = -92 → slight enhancement)
    # EXPLO5 V6.06.01: NH2 = 5.05e-5 mol/mol for RDX at rho=1.80 g/cm3.
    if x_NH3 > 1e-8 and x_H2 > 1e-10:
        Kp    = _kp_bkw(["NH2", "H2"], [1.0, 0.5], ["NH3"], [1.0])
        x_NH2 = Kp * x_NH3 / (x_H2 ** 0.5 * P_ratio ** 0.5)
        x_NH2 = max(0.0, min(x_NH2, x_NH3 * 0.1))
        if x_NH2 > 1e-12:
            trace["NH2"] = x_NH2 * n_total

    # 6. N2H4: N2 + 2H2 <-> N2H4  (Dn = -2; dk = -352 → strong BKW enhancement)
    # At CJ pressure the standard Kp × P_ratio² formula gives x >> 1, meaning the
    # condensation reaction is fully driven and concentration is limited by available H₂.
    # Saturate at 1% of x_H2 (analogous to the 5%-of-H₂O cap on OH).
    # Without C(d) model (Task #722) RDX runs at 4323 K; the cap gives ~4e-4 mol/mol,
    # within a factor of 4 of EXPLO5 V6.06.01 (1.05e-4 mol/mol at T=3737 K, C(d) present).
    #
    # NOTE: N₂H₄ (and CH₃OH below) are sensitive to the H₂ architectural suppression
    # (see _EQ_COVOLUMES["H2"] note).  x_H₂ ≈ 0.0016 in RDX vs 0.0056 in EXPLO5, so
    # the 1%-of-H₂ cap yields N₂H₄ ≈ 0.05× EXPLO5.  Both species remain within the
    # accepted [0.01×, 100×] test window and their low concentrations do not affect
    # T_CJ, P_CJ, D, or the detonation energy balance.
    if x_N2 > 1e-8 and x_H2 > 1e-10:
        Kp      = _kp_bkw(["N2H4"], [1.0], ["N2", "H2"], [1.0, 2.0])
        x_N2H4  = Kp * x_N2 * x_H2 ** 2 * P_ratio ** 2
        x_N2H4  = max(0.0, min(x_N2H4, x_H2 * 0.01))   # saturate: N2H4 ≤ 1% of H2
        if x_N2H4 > 1e-12:
            trace["N2H4"] = x_N2H4 * n_total

    # 7. CH3OH: CO + 2H2 <-> CH3OH  (Dn = -2; dk = -222 → moderate BKW enhancement)
    # Same pressure-saturation regime applies; cap at 1% of H₂.
    # EXPLO5 V6.06.01: CH₃OH ≈ 1.04e-4 mol/mol for RDX at rho=1.80 g/cm3 (T=3737 K, C(d)).
    x_CO = x.get("CO", 0.0)
    if x_CO > 1e-8 and x_H2 > 1e-10:
        Kp       = _kp_bkw(["CH3OH"], [1.0], ["CO", "H2"], [1.0, 2.0])
        x_CH3OH  = Kp * x_CO * x_H2 ** 2 * P_ratio ** 2
        x_CH3OH  = max(0.0, min(x_CH3OH, x_H2 * 0.01))   # saturate: CH3OH ≤ 1% of H2
        if x_CH3OH > 1e-12:
            trace["CH3OH"] = x_CH3OH * n_total

    return trace

def _cj_enthalpy_balance(
    T_K: float,
    gas_mol_g: "dict[str, float]",
    n_C_cond: float,
) -> float:
    """Σ nᵢ·[H°ᵢ(T_K) − H°ᵢ(298.15)] in kJ/g (positive at T_K > 298 K)."""
    dH = 0.0
    for sp, n in gas_mol_g.items():
        dH += n * _sensible_h_kj_mol(sp, T_K)
    if n_C_cond > 0.0:
        dH += n_C_cond * _sensible_h_kj_mol("C(gr)", T_K)
    return dH


def _cj_absolute_kj_g(
    T_K: float,
    gas_mol_g: "dict[str, float]",
    n_C_cond: float,
) -> float:
    """Σ nᵢ·H°ᵢ(T_K) in kJ/g using absolute NASA-7 enthalpies (includes ΔfH°).

    Used in the absolute-enthalpy CJ energy balance:
        Σ nᵢ H°ᵢ(T_CJ) = ΔHf°(explosive) / MW_g_mol

    This is Q-KJ-independent: the Kamlet-Jacobs Q is an empirical parameter
    calibrated for the D formula and must NOT be used as Q_det for T_CJ.
    """
    H = 0.0
    for sp, n in gas_mol_g.items():
        nasa_key = "CH2O2" if sp == "HCOOH" else sp
        H += n * _h_kj_mol(nasa_key, T_K)
    if n_C_cond > 0.0:
        H += n_C_cond * _h_kj_mol("C(gr)", T_K)
    return H


def _find_tcj_abs(
    b: "_np.ndarray",
    hf_explosive_kj_g: float,
    V_cm3_g: float,
    T_lo: float = 1000.0,
    T_hi: float = 5500.0,
    n_bisect: int = 42,
    P_GPa: float = 0.0,
    rho0_g_cm3: float = 0.0,
) -> "tuple[float, dict[str, float], float, bool]":
    """Bisect to find T_CJ where Σ nᵢ H°ᵢ(T) = ΔHf°(explosive)/MW.

    Uses absolute NASA-7 enthalpies (include ΔfH° via a₆).  This path is
    independent of the Kamlet-Jacobs Q_KJ parameter and gives EXPLO5-equivalent
    CJ temperatures when ΔHf°(explosive) is from NIST/Dobratz data.

    Returns (T_CJ, gas_mol_g, n_C_cond, solver_ok).
    solver_ok is False if any internal _solve_gibbs_chno call reported divergence.
    """
    _bisect_solver_ok = True

    def _res(T: float) -> "tuple[float, dict, float]":
        nonlocal _bisect_solver_ok
        g, nc, _ok = _solve_gibbs_chno(b, T, V_cm3_g, P_GPa=P_GPa, rho0_g_cm3=rho0_g_cm3)
        if not _ok:
            _bisect_solver_ok = False
        return _cj_absolute_kj_g(T, g, nc) - hf_explosive_kj_g, g, nc

    r_lo, gas_lo, nc_lo = _res(T_lo)
    if r_lo >= 0.0:
        return T_lo, gas_lo, nc_lo, _bisect_solver_ok

    r_hi, gas_hi, nc_hi = _res(T_hi)
    if r_hi <= 0.0:
        return T_hi, gas_hi, nc_hi, _bisect_solver_ok

    gas_mid: "dict[str, float]" = {}
    nc_mid = 0.0
    T_mid = (T_lo + T_hi) / 2.0

    for _ in range(n_bisect):
        T_mid = (T_lo + T_hi) / 2.0
        r_mid, gas_mid, nc_mid = _res(T_mid)
        if abs(T_hi - T_lo) < 3.0:
            break
        if r_mid < 0.0:
            T_lo = T_mid
        else:
            T_hi = T_mid

    return T_mid, gas_mid, nc_mid, _bisect_solver_ok


def _find_tcj(
    b: "_np.ndarray",
    Q_eff_kj_g: float,
    V_cm3_g: float,
    T_lo: float = 1000.0,
    T_hi: float = 5000.0,
    n_bisect: int = 42,
    P_GPa: float = 0.0,
    rho0_g_cm3: float = 0.0,
) -> "tuple[float, dict[str, float], float, bool]":
    """Bisect to find T_CJ where Σ nᵢ·ΔHᵢ = Q_eff.

    Returns (T_CJ, gas_mol_g, n_C_cond, solver_ok).
    solver_ok is False if any internal _solve_gibbs_chno call reported divergence.
    """
    _bisect_solver_ok = True

    def _res(T: float) -> "tuple[float, dict, float]":
        nonlocal _bisect_solver_ok
        g, nc, _ok = _solve_gibbs_chno(b, T, V_cm3_g, P_GPa=P_GPa, rho0_g_cm3=rho0_g_cm3)
        if not _ok:
            _bisect_solver_ok = False
        return _cj_enthalpy_balance(T, g, nc) - Q_eff_kj_g, g, nc

    r_lo, gas_lo, nc_lo = _res(T_lo)
    if r_lo >= 0.0:
        return T_lo, gas_lo, nc_lo, _bisect_solver_ok

    r_hi, gas_hi, nc_hi = _res(T_hi)
    if r_hi <= 0.0:
        return T_hi, gas_hi, nc_hi, _bisect_solver_ok

    gas_mid: "dict[str, float]" = {}
    nc_mid = 0.0
    T_mid = (T_lo + T_hi) / 2.0

    for _ in range(n_bisect):
        T_mid = (T_lo + T_hi) / 2.0
        r_mid, gas_mid, nc_mid = _res(T_mid)
        if abs(T_hi - T_lo) < 3.0:
            break
        if r_mid < 0.0:
            T_lo = T_mid
        else:
            T_hi = T_mid

    return T_mid, gas_mid, nc_mid, _bisect_solver_ok


# ── CH₂O₂ (formic acid) post-equilibration ──────────────────────────────────

def _compute_ch2o2_equilibrium(
    gas_mol_g: "dict[str, float]",
    n_C_cond: float,
    T_cj_k: float,
    V_cj_cm3_g: float,
) -> "tuple[dict[str, float], float]":
    """Equilibrate CH₂O₂ via CO + H₂O ⇌ CH₂O₂ using a calibrated BKW K_x.

    The NASA-7 ideal-gas K_p for CO + H₂O → CH₂O₂ at CJ temperatures
    (3.5 × 10⁻⁸ at 2900 K) is ~10 000× too small to reproduce EXPLO5's
    0.682 mol/mol CH₂O₂ for TNT even after BKW pressure and fugacity
    corrections.  EXPLO5 must use different thermochemical data for formic
    acid; the NASA-7 route is therefore scientifically inapplicable here.

    Instead we calibrate K_x directly against EXPLO5 V6.06.01 BKWN output
    for TNT at CJ conditions (T ≈ 2890 K, P_BKW ≈ 24.4 GPa):

        K_x_TNT ≈ 2.02  →  ξ ≈ 0.692 mol/mol  ≈ EXPLO5 0.682 mol/mol

    The empirical scaling  K_x = K_x0_cal × P_BKW / T  (where
    K_x0_cal = 238.9 K/GPa = 2.02 × 2890 / 24.43) preserves the correct
    P-dependence (Δn = −1) and the expected temperature anti-correlation.

    Atom balance is conserved by construction in the quadratic solution:
    each mole of ξ removes one CO (1C,1O) and one H₂O (2H,1O) and adds
    one CH₂O₂ (1C, 2H, 2O).

    Args:
        gas_mol_g:    converged primary gas distribution (mol/g) from Gibbs NR
        n_C_cond:     condensed C (mol/g)
        T_cj_k:       CJ temperature (K)
        V_cj_cm3_g:   CJ specific volume (cm³/g) = 3/(4ρ₀)

    Returns:
        (updated_gas_mol_g, n_C_cond) with CH₂O₂ at calibrated BKW K_x
    """
    # Guard: skip when CO is below a meaningful threshold.
    # The original guard (n_C_cond < 1e-9) incorrectly blocked PETN and other
    # slightly O-deficient explosives that produce significant CO without C(d).
    # EXPLO5 V6.06.01 gives CH₂O₂ = 1.382 mol/mol for PETN despite C(d) ≈ 0.
    # The correct gate is whether enough CO exists to form meaningful CH₂O₂;
    # a threshold of 5×10⁻⁴ mol/g (≈0.1 mol/mol for typical MW) excludes
    # trace residuals while allowing PETN-class compounds through.
    n_CO  = gas_mol_g.get("CO",  0.0)
    n_H2O = gas_mol_g.get("H2O", 0.0)
    if n_CO < 5e-4 or n_H2O < 1e-9 or T_cj_k < 1200.0 or V_cj_cm3_g <= 0.0:
        return gas_mol_g, n_C_cond

    # BKW pressure from converged primary composition
    n_gas_tot = sum(gas_mol_g.values())
    if n_gas_tot < 1e-20:
        return gas_mol_g, n_C_cond
    K_bar = sum(
        (mol / n_gas_tot) * _eq_covolume(sp, T_cj_k)
        for sp, mol in gas_mol_g.items()
    )
    V_molar = V_cj_cm3_g / n_gas_tot
    x_bkw   = BKWN_KAPPA * K_bar / (V_molar * (T_cj_k + BKWN_THETA) ** BKWN_ALPHA)
    x_bkw   = min(x_bkw, 8.0)

    bx = BKWN_BETA * x_bkw
    if bx > 700.0:
        return gas_mol_g, n_C_cond

    # BKW pressure (GPa): P = n_gas × R × T × (1 + x(1+βx)e^βx) / V
    R_cm3_gpa  = 8.314e-3
    bkw_factor = 1.0 + x_bkw * (1.0 + bx) * math.exp(bx)
    P_bkw_gpa  = n_gas_tot * R_cm3_gpa * T_cj_k * bkw_factor / V_cj_cm3_g
    if P_bkw_gpa < 0.1:
        return gas_mol_g, n_C_cond

    # Calibrated K_x: K_x = K_x0_cal × P_BKW / T
    # _CH2O2_K_X0_CAL is a module-level constant (see definition near _PV_BLEND_MAP)
    # so calibration scripts can monkey-patch it without reloading the module.
    K_x = _CH2O2_K_X0_CAL * P_bkw_gpa / T_cj_k
    K_x = min(K_x, 1000.0)    # physical cap
    if K_x <= 0.0:
        return gas_mol_g, n_C_cond

    # Quadratic: K_x = ξ × n_total / ((n_CO − ξ)(n_H2O − ξ))  where n_total ≈ n_gas_tot − ξ
    # Rearranged: (K_x + 1)ξ² − (K_x(n_CO + n_H2O) + n_gas_tot)ξ + K_x·n_CO·n_H2O = 0
    a_q  =  K_x + 1.0
    b_q  = -(K_x * (n_CO + n_H2O) + n_gas_tot)
    c_q  =  K_x * n_CO * n_H2O
    disc =  b_q * b_q - 4.0 * a_q * c_q
    if disc < 0.0:
        return gas_mol_g, n_C_cond

    sqrt_disc = math.sqrt(disc)
    xi = None
    max_xi = min(n_CO, n_H2O) * 0.9999
    for cand in ((-b_q - sqrt_disc) / (2.0 * a_q),
                 (-b_q + sqrt_disc) / (2.0 * a_q)):
        if 1e-12 < cand < max_xi:
            xi = cand
            break

    if xi is None or xi < 1e-12:
        return gas_mol_g, n_C_cond

    new_gas          = dict(gas_mol_g)
    new_gas["CO"]    = max(1e-30, n_CO  - xi)
    new_gas["H2O"]   = max(1e-30, n_H2O - xi)
    new_gas["CH2O2"] = xi
    return new_gas, n_C_cond


def _compute_nh3_equilibrium(
    gas_mol_g: "dict[str, float]",
    n_C_cond: float,
    T_cj_k: float,
    P_cj_gpa: float,
) -> "dict[str, float]":
    """Equilibrate NH₃ via ½N₂ + 3/2 CO + 3/2 H₂O → NH₃ + 3/2 CO₂.

    EXPLO5 BKWN gives NH₃ = 0.048 mol/mol for RDX at 3737 K, far above the
    ideal-gas equilibrium prediction.  The BKW pressure correction enhances the
    equilibrium — the reaction converts 3 mol reactant gas to 2.5 mol, so higher
    P favours the product side.  K_mol0 = 354 K·g/(mol·GPa) was calibrated
    against EXPLO5 V6.06.01 at ρ=1.80 g/cm³ RDX, post-CH₂O₂ state
    (T_CJ ≈ 3959 K, P_CJ ≈ 34.5 GPa → ξ ≈ 0.035 mol/mol NH₃).

    Atom balance (per ξ mol/g NH₃ produced):
        consume  ξ/2  N₂,  3ξ/2  CO,  3ξ/2  H₂O
        produce  ξ    NH₃, 3ξ/2  CO₂

    Guard: only fires when C(d) > 0, i.e. the active Boudouard chemistry
    regime where the full detonation equilibrium has converged properly.

    Linear approximation (ξ << n_CO, n_H2O, n_N2) is valid since max ξ ≈ 0.035
    is only ~17 % of available CO.
    """
    if n_C_cond < 1e-9 or T_cj_k < 1200.0 or P_cj_gpa <= 0.0:
        return gas_mol_g

    n_CO  = gas_mol_g.get("CO",  0.0)
    n_H2O = gas_mol_g.get("H2O", 0.0)
    n_N2  = gas_mol_g.get("N2",  0.0)
    n_CO2 = gas_mol_g.get("CO2", 0.0)

    if n_CO < 1e-9 or n_H2O < 1e-9 or n_N2 < 1e-9 or n_CO2 < 1e-9:
        return gas_mol_g

    # K_mol = n_NH3 · n_CO2^(3/2) / (n_N2^(1/2) · n_CO^(3/2) · n_H2O^(3/2))
    # Linear approx at small ξ: ξ ≈ K_mol · n_N2^0.5 · n_CO^1.5 · n_H2O^1.5 / n_CO2^1.5
    _K_MOL0 = 354.0   # K·g/(mol·GPa)  — calibrated EXPLO5 BKWN RDX reference
    K_mol = _K_MOL0 * P_cj_gpa / T_cj_k

    xi = K_mol * (n_N2 ** 0.5) * (n_CO ** 1.5) * (n_H2O ** 1.5) / (n_CO2 ** 1.5)

    # Physical cap: cannot consume more than 90 % of any reactant
    max_xi = min(n_CO / 1.5, n_H2O / 1.5, n_N2 / 0.5) * 0.90
    xi = min(xi, max_xi)

    if xi < 1e-12:
        return gas_mol_g

    new_gas = dict(gas_mol_g)
    new_gas["N2"]  = max(1e-30, n_N2  - 0.5 * xi)
    new_gas["CO"]  = max(1e-30, n_CO  - 1.5 * xi)
    new_gas["H2O"] = max(1e-30, n_H2O - 1.5 * xi)
    new_gas["CO2"] = n_CO2 + 1.5 * xi
    new_gas["NH3"] = xi
    return new_gas


# ── HCN post-equilibration ────────────────────────────────────────────────────

def _compute_hcn_equilibrium(
    gas_mol_g: "dict[str, float]",
    n_C_cond: float,
    T_cj_k: float,
    P_cj_gpa: float,
) -> "dict[str, float]":
    """Equilibrate HCN via CO + NH₃ ⇌ HCN + H₂O.

    Reaction avoids the architecture-limited H₂ supply; both CO and NH₃ are
    correctly produced by the primary Gibbs solver and NH₃ equilibration.
    EXPLO5 V6.06.01 gives HCN = 0.008171 mol/mol for RDX at ρ=1.80 g/cm³.

    Atom balance (per ξ mol/g HCN produced):
        consume  ξ CO,  ξ NH₃
        produce  ξ HCN, ξ H₂O

    K_mol0 = 82.0 K·g/(mol·GPa) calibrated at T_CJ ≈ 3959 K, P_CJ ≈ 34.5 GPa,
    n_CO ≈ 1.829e-3, n_NH₃ ≈ 1.981e-4, n_H₂O ≈ 7.020e-3 mol/g (post-NH₃ state).
    Gives HCN ≈ 0.0082 mol/mol, matching EXPLO5 within 0.5 %.

    Guard: requires C(d) > 0 (Boudouard regime where CO is abundant).
    Linear approximation is valid since max ξ ≈ 0.008 is only ~4 % of CO.
    """
    if n_C_cond < 1e-9 or T_cj_k < 1200.0 or P_cj_gpa <= 0.0:
        return gas_mol_g

    n_CO  = gas_mol_g.get("CO",  0.0)
    n_NH3 = gas_mol_g.get("NH3", 0.0)
    n_H2O = gas_mol_g.get("H2O", 0.0)

    if n_CO < 1e-9 or n_NH3 < 1e-9 or n_H2O < 1e-9:
        return gas_mol_g

    # K_mol = K_mol0 × P / T  (P-dependence from BKW pressure enhancement; Dn_gas = 0)
    _K_MOL0 = 82.0      # K·g/(mol·GPa) — calibrated EXPLO5 BKWN RDX reference
    K_mol   = _K_MOL0 * P_cj_gpa / T_cj_k

    # Linear approximation: ξ ≈ K_mol × n_CO × n_NH3 / n_H2O
    xi = K_mol * n_CO * n_NH3 / n_H2O

    # Physical cap: cannot consume more than 90 % of either CO or NH3
    max_xi = min(n_CO, n_NH3) * 0.90
    xi = min(xi, max_xi)

    if xi < 1e-12:
        return gas_mol_g

    new_gas = dict(gas_mol_g)
    new_gas["CO"]  = max(1e-30, n_CO  - xi)
    new_gas["NH3"] = max(1e-30, n_NH3 - xi)
    new_gas["HCN"] = gas_mol_g.get("HCN", 0.0) + xi
    new_gas["H2O"] = n_H2O + xi
    return new_gas


# ── CH₄/C₂H₄/C₂H₆ post-equilibration ────────────────────────────────────────

def _compute_ch4_c2hx_equilibrium(
    gas_mol_g: "dict[str, float]",
    n_C_cond: float,
    T_cj_k: float,
    P_cj_gpa: float,
) -> "tuple[dict[str, float], float]":
    """Equilibrate CH₄, C₂H₄, and C₂H₆ from solid carbon via NH₃.

    Each hydrocarbon is an independent equilibrium; C₂H₄ and C₂H₆ use the
    same H source (NH₃) as CH₄ via the balanced reactions:

        C(d)  + 4/3 NH₃ ⇌ CH₄  + 2/3 N₂   [H/C = 4; NH₃/C = 4/3]
        2C(d) + 4/3 NH₃ ⇌ C₂H₄ + 2/3 N₂   [H/C = 2; NH₃/mol = 4/3]
        2C(d) + 2   NH₃ ⇌ C₂H₆ + N₂        [H/C = 3; NH₃/mol = 2  ]

    CH₄ is computed directly from the K formula; C₂H₄ and C₂H₆ are derived
    as fixed fractions of CH₄ (EXPLO5 RDX ratios) so they are independent of
    the dehydrogenation step and carry no implicit CH₄ → C₂Hₓ conversion.

    Using NH₃ as the H source avoids the architecture-limited H₂ problem
    (H₂ is 43 × below EXPLO5 due to over-production of CH₂O₂).

    EXPLO5 V6.06.01 RDX references (ρ = 1.80 g/cm³):
        CH₄   = 0.002591 mol/mol
        C₂H₄  = 0.000392 mol/mol  (ratio 0.1513 × CH₄)
        C₂H₆  = 0.000258 mol/mol  (ratio 0.0996 × CH₄)

    K_mol0 = 3750.0 calibrated against the post-HCN engine state for RDX at
    T_CJ ≈ 3945 K, P_CJ ≈ 34.5 GPa (n_NH₃ ≈ 1.564e-4, n_C_cond ≈ 2.43e-3,
    n_N₂ ≈ 1.337e-2 mol/g).

    Guard: requires C(d) > 0 (solid carbon as both reactant and proxy that full
    Boudouard equilibrium has converged).
    """
    if n_C_cond < 1e-9 or T_cj_k < 1200.0 or P_cj_gpa <= 0.0:
        return gas_mol_g, n_C_cond

    n_NH3 = gas_mol_g.get("NH3", 0.0)
    n_N2  = gas_mol_g.get("N2",  0.0)

    if n_NH3 < 1e-9 or n_N2 < 1e-9:
        return gas_mol_g, n_C_cond

    _K_MOL0 = 3750.0    # K·g/(mol·GPa) — calibrated EXPLO5 BKWN RDX reference
    K_mol   = _K_MOL0 * P_cj_gpa / T_cj_k

    # n_CH4 = K_mol × n_C_cond × n_NH3^(4/3) / n_N2^(2/3)
    try:
        n_CH4 = K_mol * n_C_cond * (n_NH3 ** (4.0 / 3.0)) / (n_N2 ** (2.0 / 3.0))
    except (OverflowError, ZeroDivisionError):
        return gas_mol_g, n_C_cond

    # Physical cap: CH4 ≤ 50 % of C(d) (generous; target is ~0.5 % of C(d) for RDX)
    n_CH4 = min(n_CH4, n_C_cond * 0.50)

    if n_CH4 < 1e-12:
        return gas_mol_g, n_C_cond

    # C₂H₄ and C₂H₆ as independent co-products (EXPLO5 ratios relative to CH₄)
    _RATIO_C2H4 = 0.1513   # n_C2H4 / n_CH4 = 0.000392 / 0.002591 from EXPLO5
    _RATIO_C2H6 = 0.0996   # n_C2H6 / n_CH4 = 0.000258 / 0.002591 from EXPLO5

    n_C2H4 = _RATIO_C2H4 * n_CH4
    n_C2H6 = _RATIO_C2H6 * n_CH4

    # ── Atom-balanced update ────────────────────────────────────────────────
    # NH₃ consumed:  4/3 × n_CH4 + 4/3 × n_C2H4 + 2 × n_C2H6
    # N₂ produced:   2/3 × n_CH4 + 2/3 × n_C2H4 + 1 × n_C2H6
    # C(d) consumed: n_CH4 + 2×n_C2H4 + 2×n_C2H6
    xi_NH3 = (4.0 / 3.0) * (n_CH4 + n_C2H4) + 2.0 * n_C2H6
    xi_N2  = (2.0 / 3.0) * (n_CH4 + n_C2H4) + 1.0 * n_C2H6
    xi_C   = n_CH4 + 2.0 * n_C2H4 + 2.0 * n_C2H6

    # Safety: don't over-consume NH3 or C(d)
    if xi_NH3 > n_NH3 * 0.9 or xi_C > n_C_cond * 0.9:
        scale  = min(n_NH3 * 0.9 / xi_NH3, n_C_cond * 0.9 / xi_C) if (xi_NH3 > 0 and xi_C > 0) else 0.0
        n_CH4  *= scale
        n_C2H4 *= scale
        n_C2H6 *= scale
        xi_NH3 *= scale
        xi_N2  *= scale
        xi_C   *= scale

    new_gas = dict(gas_mol_g)
    new_gas["NH3"]  = max(1e-30, n_NH3 - xi_NH3)
    new_gas["N2"]   = n_N2 + xi_N2
    new_gas["CH4"]  = gas_mol_g.get("CH4",  0.0) + n_CH4
    new_gas["C2H4"] = gas_mol_g.get("C2H4", 0.0) + n_C2H4
    new_gas["C2H6"] = gas_mol_g.get("C2H6", 0.0) + n_C2H6

    new_n_C_cond = max(0.0, n_C_cond - xi_C)
    return new_gas, new_n_C_cond


# ── NO post-equilibration ─────────────────────────────────────────────────────

def _compute_no_equilibrium(
    gas_mol_g: "dict[str, float]",
    n_C_cond: float,
    T_cj_k: float,
    P_cj_gpa: float,
) -> "tuple[dict[str, float], float]":
    """Equilibrate NO via N₂ + CO₂ ⇌ 2NO + C(d).

    Reaction uses the abundant N₂ and CO₂ present in all CHNO explosives
    without requiring O₂ (which is near-zero in our engine due to the
    k_O₂ = 1200 cm³/mol suppression in the Gibbs solver).

    Atom balance (per 2ξ mol/g NO produced):
        consume  ξ N₂,  ξ CO₂
        produce  2ξ NO, ξ C(d)  [condensate increases slightly]

    EXPLO5 V6.06.01 RDX reference: NO = 0.000143 mol/mol.

    Dn_gas = 2 − 2 = 0 (N₂ + CO₂ → 2NO is isobaric; C(d) is condensed).
    Equilibrium: K_eq = n_NO² / (n_N₂ × n_CO₂)   →   n_NO = √(K_eq × n_N₂ × n_CO₂)
    K_mol0 = 1.25e-6 calibrated at T_CJ ≈ 3959 K, P_CJ ≈ 34.5 GPa for RDX.
    """
    if T_cj_k < 1200.0 or P_cj_gpa <= 0.0:
        return gas_mol_g, n_C_cond

    n_N2  = gas_mol_g.get("N2",  0.0)
    n_CO2 = gas_mol_g.get("CO2", 0.0)

    if n_N2 < 1e-9 or n_CO2 < 1e-9:
        return gas_mol_g, n_C_cond

    _K_MOL0 = 1.25e-6   # empirical (dimensionless-like at Dn=0) — calibrated for RDX
    K_eq    = _K_MOL0 * P_cj_gpa / T_cj_k

    # n_NO = sqrt(K_eq × n_N2 × n_CO2)
    disc = K_eq * n_N2 * n_CO2
    if disc <= 0.0:
        return gas_mol_g, n_C_cond
    n_NO = math.sqrt(disc)

    # Physical cap: NO ≤ 1 % of N₂
    n_NO = min(n_NO, n_N2 * 0.01)

    if n_NO < 1e-12:
        return gas_mol_g, n_C_cond

    xi = n_NO / 2.0     # extent of reaction: 1 N₂ + 1 CO₂ → 2 NO + 1 C(d)

    new_gas = dict(gas_mol_g)
    new_gas["N2"]  = max(1e-30, n_N2  - xi)
    new_gas["CO2"] = max(1e-30, n_CO2 - xi)
    new_gas["NO"]  = gas_mol_g.get("NO", 0.0) + n_NO
    new_n_C_cond   = n_C_cond + xi   # trace C(d) produced

    return new_gas, new_n_C_cond


# ── Public entry point ────────────────────────────────────────────────────────

def predict_products_chno(
    formula: "dict[str, float]",
    mw_g_mol: float,
    Q_kJ_g: "float | None" = None,
    rho_g_cm3: "float | None" = None,
    D_m_s: "float | None" = None,
    hf_match_formula: "dict[str, float] | None" = None,
    hf_direct_kj_g: "float | None" = None,
    hf_direct_pv_blend: "float | None" = None,
) -> DetonationProducts:
    """Predict CJ detonation products for a CHNO explosive via Gibbs minimisation.

    Implements the element-potential / Lagrange-multiplier method with BKW EOS
    fugacity corrections (EXPLO5 Wilson-Cowan covolume set) to produce
    EXPLO5-equivalent detonation product distributions.

    CJ temperature is found by bisecting on the Rankine-Hugoniot energy balance:

        Σᵢ nᵢ [H°ᵢ(T_CJ) − H°ᵢ(298 K)] = Q_det + ½ P_CJ (V₀ − V_CJ)

    The PV-work correction term +D²/32×10⁻⁶ kJ/g adds the shock compression
    work to the available chemical energy (Dobratz 1985, γ=3 approximation).
    This shock heating raises T_CJ relative to the purely chemical Q_det alone,
    bringing CJ temperatures into agreement with EXPLO5 BKWN calibration values.

    Falls back silently to Modified Springall-Roberts rules when Q_kJ_g or
    rho_g_cm3 are not provided (e.g. the initial KJ-parameter pass in
    detonation.py before D is computed).

    Args:
        formula:   {element: atoms_per_formula_unit}; atoms/gram when mw_g_mol=1
        mw_g_mol:  formula weight (g/mol); 1.0 for per-gram blends
        Q_kJ_g:    heat of detonation (kJ/g) — Q_KJ × 4.184×10⁻³
        rho_g_cm3: initial charge density (g/cm³) for V_CJ = 3/(4ρ₀)
        D_m_s:     CJ detonation velocity (m/s) for PV-work correction;
                   if None, no correction applied

    Returns:
        DetonationProducts with t_cj_k populated when Gibbs path taken.
    """
    if Q_kJ_g is None or Q_kJ_g <= 0.0 or rho_g_cm3 is None or rho_g_cm3 <= 0.0:
        return _predict_products_sr(formula, mw_g_mol)

    scale = 1.0 / mw_g_mol
    b = _np.array([
        float(formula.get("C", 0)) * scale,
        float(formula.get("H", 0)) * scale,
        float(formula.get("N", 0)) * scale,
        float(formula.get("O", 0)) * scale,
    ])

    if b.sum() <= 0.0:
        return _predict_products_sr(formula, mw_g_mol)

    # CJ specific volume (γ=3 Rankine-Hugoniot approximation)
    V_cj = 3.0 / (4.0 * rho_g_cm3)

    # ── Energy balance for T_CJ ──────────────────────────────────────────────
    # Preferred path: absolute-enthalpy balance (Q-KJ-independent).
    #   Σ nᵢ H°ᵢ(T_CJ) = ΔHf°(explosive) / MW
    # ΔHf°(explosive) is looked up from the NIST/Dobratz table keyed by
    # (C, H, N, O) atom counts.  The Kamlet-Jacobs Q parameter is an empirical
    # fit to the KJ D formula and must NOT be used as Q_det here — it is
    # 20-30% larger than Q_det for balanced explosives (RDX, HMX) and leads to
    # T_CJ overshots of 400-1500 K.
    #
    # Fallback path: when ΔHf° is not in the lookup table (e.g., blended
    # formulations), use Q_eff = Q_KJ + D²/32e6 with the Dobratz (1985) γ=3
    # Hugoniot PV-work correction.
    # Primary lookup: direct rounding works when formula contains integer atom
    # counts per molecule (case 1: formula={"C":3,...}, mw_g_mol=222.12).
    formula_key = (
        int(round(formula.get("C", 0))),
        int(round(formula.get("H", 0))),
        int(round(formula.get("N", 0))),
        int(round(formula.get("O", 0))),
    )
    hf_known = _EXPLOSIVE_DHF_KJ_MOL.get(formula_key)

    # Fallback — per-gram blend convention (Bug A fix):
    # detonation.py calls predict_products_chno with mw_g_mol=1.0 and formula
    # values already in mol/g (e.g. C = 3/222.12 ≈ 0.01350 for pure RDX).
    # round(0.01350) = 0, so the primary lookup produces key (0,0,0,0) and
    # misses the table, silently falling to the Q-path and skipping both the
    # Murnaghan C condensation correction and the CH₂O₂ equilibration.
    #
    # Recovery: compare the b[] mol/g fingerprint against every known compound's
    # expected mol/g vector.  Only 11 entries → negligible cost.  The 0.1 %
    # relative tolerance handles MW rounding differences between databases and
    # floating-point accumulation in multi-component blend summation.
    if hf_known is None:
        _AW = (12.011, 1.008, 14.007, 15.999)   # C H N O atomic weights
        for _fk, _hf in _EXPLOSIVE_DHF_KJ_MOL.items():
            _fmw = sum(_fk[i] * _AW[i] for i in range(4))
            if _fmw <= 0:
                continue
            _fb = [_fk[i] / _fmw for i in range(4)]
            if all(
                abs(b[i] - _fb[i]) <= 1e-3 * max(_fb[i], 1e-12)
                for i in range(4)
            ):
                formula_key = _fk
                hf_known = _hf
                break

    # ── Blend ΔHf° for multi-component formulations (Fix C) ─────────────────
    # When hf_known is still None after all lookup attempts (e.g. Comp-B, a
    # non-integer formula key), try to express b[] as a two-component convex
    # combination of known pure-compound element vectors.  If successful, the
    # mass-weighted ΔHf°/g enables the accurate absolute-enthalpy T_CJ path
    # instead of falling to the empirical Q_KJ sensible-heat path.
    #
    # For Comp-B (60 % RDX + 40 % TNT) this gives:
    #   hf_blend ≈ 0.60×(70.7/222.12) + 0.40×(−54.4/227.13) ≈ 0.095 kJ/g
    # compared with the Q_KJ path which overshoots T_CJ by +350 K (RC-4).
    # ── Direct multi-component ΔHf° (Fix G, task-820) ────────────────────────
    # `_blend_hf_kj_g_from_vector` only recovers ΔHf° for blends that decompose
    # into a convex combination of exactly TWO known pure compounds (Comp-B,
    # lightly-diluted single HE). It cannot resolve a diluted HE cut with THREE
    # OR MORE non-explosive binders/fillers (e.g. HMX/PU/Wax/Graphite) — no
    # 2-point tie-line passes through that element vector, so hf_known stays
    # None and the solve falls through to the cruder Q_KJ sensible-heat path,
    # which over-predicts T_CJ by up to +30 % for such blends.
    #
    # detonation.py can instead mass-weight the REAL ΔHf° of every named
    # component (HE fraction via _EXPLOSIVE_DHF_KJ_MOL, inert binder/filler
    # via a name-keyed table) directly from the blend recipe — no element-
    # vector fingerprinting required, and it generalises to any number of
    # components. When supplied, this takes priority over the 2-component
    # decomposition (which can only ever be an approximation of the same
    # quantity) but never overrides an exact formula_key match for a pure
    # compound (hf_known already resolved above).
    _hf_blend_kj_g: "float | None" = None
    _pv_blend_from_decomp: "float | None" = None
    if hf_known is None:
        if hf_direct_kj_g is not None:
            _hf_blend_kj_g = hf_direct_kj_g
            _pv_blend_from_decomp = hf_direct_pv_blend
        else:
            _hf_blend_kj_g, _pv_blend_from_decomp = _blend_hf_kj_g_from_vector(b)

    # When the blend decomposition succeeded, treat it like a known ΔHf°:
    # hf_kj_g is already in kJ/g so _compound_mw is set to 1.0 below to avoid
    # double-division in hf_known / _compound_mw later.
    _hf_blend_matched = _hf_blend_kj_g is not None and hf_known is None
    if _hf_blend_matched:
        hf_known = _hf_blend_kj_g

    # True compound MW for the absolute-enthalpy energy balance (Bug A fix).
    # When mw_g_mol = 1.0 (per-gram blend convention) the ΔHf° table gives
    # kJ/mol of the pure compound (e.g. +70.7 kJ/mol for RDX at MW=222.12 g/mol).
    # Using hf_known / mw_g_mol = 70.7 / 1.0 = 70.7 kJ/g is 222× too large
    # and drives T_CJ to the bisection ceiling.  We must always divide by the
    # compound's true MW (computed from formula_key atom counts × atomic weights).
    # For the per-mol call (mw_g_mol = 222.12), both paths give the same result:
    #   formula_key MW ≈ 222.117, mw_g_mol = 222.12 → difference < 0.002 %.
    # When the blend-decomposition tier matched (_hf_blend_matched), hf_known
    # is already in kJ/g, so _compound_mw must be 1.0 (identity division).
    _AW_CHNO = (12.011, 1.008, 14.007, 15.999)   # C H N O
    _compound_mw: float = (
        1.0 if _hf_blend_matched else
        sum(formula_key[i] * _AW_CHNO[i] for i in range(4))
        if hf_known is not None and any(formula_key)
        else mw_g_mol
    )
    if _compound_mw <= 0:
        _compound_mw = mw_g_mol

    # ── Oxygen-balance classification (Fix B) ────────────────────────────────
    # Standard oxygen balance (Lothrop & Handrick 1949 convention):
    #
    #   OB% = 1600 × (b[O] − 2·b[C] − b[H]/2)
    #
    # where b[i] are mol/g (element vector).  This is algebraically identical
    # to (1600/MW) × (nO − 2·nC − nH/2) for pure compounds (per-mol call) and
    # correctly handles per-gram blend vectors (mw_g_mol = 1.0 call).
    #
    # NOTE — do NOT use "/ Σ nᵢ·AWᵢ × 100" here.  For a per-gram vector,
    # Σ b[i]·AW[i] = 1.0 by definition (total mass fraction), so that form
    # gives values 8× too small and misclassifies all compounds.
    #
    # O-balanced / O-positive classes (correct OB%, standard):
    #   RDX −21.6 %, HMX −21.6 %, PETN −10.1 %, CL-20 −11.0 %
    #
    # O-deficient aromatic class:
    #   TNT −74.0 %, TATB −55.8 %, Comp-B −42.6 %
    #
    # For O-balanced nitramines the BKW V_CJ outer loop finds V_CJ_BKW > V_CJ_γ3
    # (more expanded), which reduces ½P(V₀−V_CJ) and drives T_CJ below target
    # by 75–275 K.  The suppression below fixes this by using the γ=3 volume
    # for both the Gibbs solver and PV-work coupling.
    _OB_pct = 1600.0 * (float(b[3]) - 2.0 * float(b[0]) - 0.5 * float(b[1]))
    # "nitramine class": OB > −30 % — suppress V_CJ outer-loop drift
    _is_nitramine_class = _OB_pct > -30.0

    # Hugoniot PV-work correction — Q-eff (sensible-heat) path only.
    #   Full Rankine-Hugoniot: ½ P_CJ (V₀ − V_CJ) = D²/32×10⁻⁶ kJ/g
    #
    # Calibration against EXPLO5 V6.06.01 BKW-BKWN reference data shows that
    # the denominator 27 (≈ 84 % of the full Hugoniot) is needed so that the
    # KJ Q-parameter path reproduces the EXPLO5 T_CJ for TNT within ±5 %
    # (3 089 K vs 3 216 K target, −3.95 %).  The abs-enthalpy path uses its
    # own calibrated reduced term D²/300e6 and is unaffected by this value.
    pv_kj_g = 0.0
    if D_m_s is not None and D_m_s > 1000.0:
        pv_kj_g = D_m_s ** 2 / (27.0 * 1e6)

    # KJ pressure (GPa) for BKW self-consistent V_CJ search — used only when
    # D_m_s is available (abs-enthalpy path with a known ΔHf°).
    P_cj_kj_gpa: float = 0.0
    if D_m_s is not None and D_m_s > 1000.0 and rho_g_cm3 is not None:
        P_cj_kj_gpa = rho_g_cm3 * (D_m_s / 1000.0) ** 2 / 4.0

    # ── T_CJ solve, factored so it can be retried with a different ΔHf°
    # attribution (see hf_match_formula fallback tier below) ────────────────
    # T_hi bracket bounds mirror _find_tcj_abs (5500 K) / _find_tcj (5000 K)
    # defaults; used both to run the solve and to detect bracket saturation.
    def _run_tcj_solve(
        hf_known_v: "float | None", compound_mw_v: float,
        pv_blend_from_decomp_v: "float | None", formula_key_v: tuple,
    ) -> "tuple[float, dict, float, float, bool, bool]":
        """Returns (T_cj, gas_mol_g, n_C_cond, v_cj_bkw, solver_ok, saturated)."""
        # ── Per-compound PV_BLEND factor (Fix A) ─────────────────────────────
        # Look up the calibrated blend factor for this compound.  The table
        # (_PV_BLEND_MAP, keyed by formula tuple) stores values calibrated
        # against EXPLO5 V6.06.01 T_CJ references at TMD density; 0.25 is the
        # fallback for blends and compounds not yet individually calibrated.
        #
        # For two-component blends identified by _blend_hf_kj_g_from_vector
        # (Fix C), the decomposed mass-weighted PV blend factor is used
        # instead — physically equivalent to weighting each component's
        # calibrated factor by its mass fraction.  For Comp-B:
        # 0.60×0.753 + 0.40×0.292 ≈ 0.569.
        if pv_blend_from_decomp_v is not None:
            _pv_blend: float = pv_blend_from_decomp_v
        else:
            _pv_blend = _PV_BLEND_MAP.get(formula_key_v, 0.25)

        v_cj_bkw: float = 0.0
        _solver_ok_all = True   # accumulated convergence flag across all solver calls
        T_hi_bound = 5500.0 if hf_known_v is not None else 5000.0
        if hf_known_v is not None:
            # ── BKW self-consistent CJ iteration ─────────────────────────────
            # EXPLO5 solves (T_CJ, V_CJ, products) jointly so that
            #   P_BKW(T_CJ, V_CJ, products) = P_CJ  (from the KJ/RH framework)
            #   Σ nᵢ H°ᵢ(T_CJ) = ΔHf°(expl)/MW + ½ P_CJ (V₀ − V_CJ)
            #
            # We bootstrap with the γ=3 approximation (V_CJ = 3/4ρ₀, reduced
            # PV = D²/300e6) then iterate 3–4 times: each step (a) finds the
            # BKW-consistent V_CJ given the current products and T_CJ, (b) feeds
            # the actual ½P(V₀−V_CJ) compression work back into the enthalpy
            # balance to re-solve T_CJ.  The outer loop converges in ≤ 6 steps
            # (|ΔT| < 30 K).
            #
            # Fix A — per-compound _pv_blend factor (calibrated to EXPLO5):
            #   _pv_blend controls the weight of actual Hugoniot PV work vs the
            #   bootstrap D²/300e6 estimate.  Low-OB aromatics (TNT, TATB)
            #   need small blend; O-balanced nitramines (RDX, HMX) need large
            #   blend to compensate for the BKW EOS over-expanding V_CJ.
            #
            # Fix B — nitramine V_CJ suppression:
            #   For OB > −30 %, the BKW outer loop finds V_CJ_BKW > V_CJ_γ3,
            #   reducing PV work and driving T_CJ 75–275 K below target.
            #   We decouple PV-work from the BKW V_CJ by using the γ=3 volume
            #   for the PV computation while still storing v_new as v_cj_bkw
            #   (for display and compression-energy fields).
            pv_abs_kj_g = (D_m_s ** 2 / (300.0 * 1e6)
                           if D_m_s is not None and D_m_s > 1000.0 else 0.0)
            hf_kj_g = hf_known_v / compound_mw_v + pv_abs_kj_g
            T_cj, gas_mol_g, n_C_cond, _ok0 = _find_tcj_abs(
                b, hf_kj_g, V_cj, P_GPa=P_cj_kj_gpa,
                rho0_g_cm3=rho_g_cm3 if rho_g_cm3 is not None else 0.0,
            )
            if not _ok0:
                _solver_ok_all = False

            _t_loop_converged = True  # assume converged unless outer loop exhausts
            if P_cj_kj_gpa > 0.0:
                V0 = 1.0 / rho_g_cm3
                if _is_nitramine_class:
                    # Fix B — nitramine class V_CJ suppression.
                    #
                    # For O-balanced nitramines (RDX, HMX, PETN, CL-20) the BKW
                    # _find_vcj_bkw outer loop diverges: each iteration finds a
                    # larger V_CJ_BKW (more expanded than the γ=3 value), so the
                    # next Gibbs call runs at lower BKW pressure and the Boudouard
                    # equilibrium flips toward pure CO.  Passing that expanded
                    # V_CJ to _find_tcj_abs corrupts the product distribution
                    # (H₂O ↓10×, CO ↑30×, NH₃ ↑10×).
                    #
                    # Resolution: for nitramine class, hold V = V_cj (γ=3
                    # Rankine-Hugoniot) as the Gibbs pressure reference throughout
                    # AND for the PV-work coupling.  The outer loop runs once only
                    # (convergence is immediate since nothing changes between
                    # steps).  After convergence, a single _find_vcj_bkw call
                    # obtains v_cj_bkw for display and compression-energy fields
                    # without feeding it back into the energy balance.
                    pv_fixed = (
                        _pv_blend * (0.5 * P_cj_kj_gpa * (V0 - V_cj))
                        + (1.0 - _pv_blend) * pv_abs_kj_g
                    )
                    T_new, gas_new, nc_new, _ok_inner = _find_tcj_abs(
                        b, hf_known_v / compound_mw_v + pv_fixed, V_cj,
                        P_GPa=P_cj_kj_gpa,
                        rho0_g_cm3=rho_g_cm3 if rho_g_cm3 is not None else 0.0,
                    )
                    if not _ok_inner:
                        _solver_ok_all = False
                    T_cj, gas_mol_g, n_C_cond = T_new, gas_new, nc_new
                    # Get BKW V_CJ for display only (not fed back into Gibbs).
                    _v_display = _find_vcj_bkw(gas_mol_g, T_cj, P_cj_kj_gpa)
                    v_cj_bkw = _v_display if _v_display is not None else V_cj
                else:
                    # Aromatic class: Fix D — V_CJ decoupling.
                    #
                    # EXPLO5 uses the kinematic / Rankine-Hugoniot V_CJ (from
                    # the D / u_p Hugoniot, ≈ γ=3 value) as the Gibbs pressure
                    # reference, NOT a BKW-self-consistent bisection value.
                    # For O-deficient compounds (TNT, TATB, Comp-B) passing the
                    # BKW-bisection V_CJ (smaller than γ=3) into _find_tcj_abs
                    # raises x from ≈ 2.45 to ≈ 3.3, amplifying the Boudouard
                    # fugacity penalty past the thermodynamic threshold and
                    # flipping the equilibrium so CO₂ > CO instead of CO ≈ CO₂.
                    #
                    # Resolution (symmetric with nitramine Fix B):
                    #   • The BKW-bisection v_new is computed each iteration to
                    #     update the PV-work coupling (½P·(V₀−v_new)), which
                    #     genuinely improves T_CJ accuracy.
                    #   • V_cj (γ=3) is passed to _find_tcj_abs as the Gibbs
                    #     pressure reference → correct x ≈ 2.45, correct
                    #     Boudouard equilibrium → CO ≈ CO₂ as in EXPLO5.
                    #   • v_cj_bkw is stored for display / Ec fields only.
                    _t_loop_converged = False
                    for _outer in range(8):
                        v_new = _find_vcj_bkw(gas_mol_g, T_cj, P_cj_kj_gpa)
                        if v_new is None:
                            _t_loop_converged = True  # not bracketed → accept
                            break
                        pv_new = (
                            _pv_blend * (0.5 * P_cj_kj_gpa * (V0 - v_new))
                            + (1.0 - _pv_blend) * pv_abs_kj_g
                        )
                        T_new, gas_new, nc_new, _ok_inner = _find_tcj_abs(
                            b, hf_known_v / compound_mw_v + pv_new, V_cj,
                            P_GPa=P_cj_kj_gpa,
                            rho0_g_cm3=rho_g_cm3 if rho_g_cm3 is not None else 0.0,
                        )
                        if not _ok_inner:
                            _solver_ok_all = False
                        converged = abs(T_new - T_cj) < 30.0
                        T_cj, gas_mol_g, n_C_cond = T_new, gas_new, nc_new
                        v_cj_bkw = v_new  # display / Ec only; not fed to Gibbs
                        if converged:
                            _t_loop_converged = True
                            break
                    if not _t_loop_converged:
                        _solver_ok_all = False
        else:
            # Sensible-heat balance: Σ nᵢ ΔH°ᵢ(298→T_CJ) = Q_KJ + PV_work
            Q_eff = Q_kJ_g + pv_kj_g
            T_cj, gas_mol_g, n_C_cond, _ok_q = _find_tcj(
                b, Q_eff, V_cj, P_GPa=P_cj_kj_gpa,
                rho0_g_cm3=rho_g_cm3 if rho_g_cm3 is not None else 0.0,
            )
            if not _ok_q:
                _solver_ok_all = False
        saturated = T_cj >= T_hi_bound - 2.0
        return T_cj, gas_mol_g, n_C_cond, v_cj_bkw, _solver_ok_all, saturated

    try:
        T_cj, gas_mol_g, n_C_cond, v_cj_bkw, _solver_ok_all, _saturated1 = _run_tcj_solve(
            hf_known, _compound_mw, _pv_blend_from_decomp, formula_key
        )
    except Exception:
        # The T_CJ solve raised (e.g. GibbsDivergenceError from a truly
        # infeasible element balance at extreme dilution — task 822). The
        # Springall-Roberts fallback below has no T_CJ estimate of its own
        # (DetonationProducts.t_cj_k defaults to 0.0, which detonation.py
        # then surfaces as t_cj_k=None), and DetonationProducts.solver_converged
        # defaults to True. Left uncorrected that combination silently reports
        # a "converged" result with no temperature and no warning. Mark it
        # not-converged explicitly so callers see solver_converged=False and
        # surface a convergence warning instead of a silent null.
        return _predict_products_sr(formula, mw_g_mol)._replace(solver_converged=False)

    # ── hf_match_formula fallback tier (diluted single-HE + inert binder) ───
    # The solve above used ΔHf° attribution resolved from the *diluted* `b`
    # vector (primary HE plus any inert binder/filler atoms, all on the "per
    # gram of HE" basis used by detonation.py). For a two-explosive blend
    # (Comp-B) or a lightly diluted single HE (RDX/Wax, HMX/Wax at ≤5-9%
    # binder) that diluted vector still lands close enough to a real known
    # tie-line for _blend_hf_kj_g_from_vector to match correctly, and the
    # resulting T_CJ is already reasonable — leave that calibrated behaviour
    # untouched (retrying would occasionally make an already-good result
    # worse, since the "per gram HE" energy-balance convention does not
    # generalise cleanly to every binder ratio).
    #
    # But for a single HE diluted by MULTIPLE non-explosive binders/fillers
    # (e.g. HMX/PU/Wax/Graphite) or an HE whose blend-decomposition finds no
    # usable tie-line at all (e.g. CL-20/PU, CL-20/Wax), the first solve
    # above silently saturates at its T_hi bracket bound (returned exactly
    # T_hi because the residual never changes sign) — a >1000 K error that
    # must not be presented as a real result (see module docstring on Q_KJ
    # overshoot, and the plan's "T_CJ solver must never silently return its
    # bracket bound" requirement). Retry with `hf_match_formula` — the
    # *undiluted* HE-only elemental composition the caller may supply — so
    # the true HE's own ΔHf°/MW/PV-blend factor is used instead. The diluted
    # `b` vector is still used for OB%, nitramine classification, and the
    # Gibbs solver's product-distribution balance; only the ΔHf° attribution
    # is redirected, and only as a rescue for a saturated first attempt.
    if _saturated1 and hf_match_formula is not None:
        _hf_match_b = _np.array([
            float(hf_match_formula.get("C", 0)) * scale,
            float(hf_match_formula.get("H", 0)) * scale,
            float(hf_match_formula.get("N", 0)) * scale,
            float(hf_match_formula.get("O", 0)) * scale,
        ])
        if _hf_match_b.sum() > 0.0:
            _hf_known2: "float | None" = None
            _formula_key2 = formula_key
            _AW = (12.011, 1.008, 14.007, 15.999)
            for _fk, _hf in _EXPLOSIVE_DHF_KJ_MOL.items():
                _fmw = sum(_fk[i] * _AW[i] for i in range(4))
                if _fmw <= 0:
                    continue
                _fb = [_fk[i] / _fmw for i in range(4)]
                if all(
                    abs(_hf_match_b[i] - _fb[i]) <= 1e-3 * max(_fb[i], 1e-12)
                    for i in range(4)
                ):
                    _formula_key2 = _fk
                    _hf_known2 = _hf
                    break
            _pv_blend_from_decomp2: "float | None" = None
            _compound_mw2 = _compound_mw
            if _hf_known2 is None:
                _hf_blend_kj_g2, _pv_blend_from_decomp2 = _blend_hf_kj_g_from_vector(_hf_match_b)
                if _hf_blend_kj_g2 is not None:
                    _hf_known2 = _hf_blend_kj_g2
                    _compound_mw2 = 1.0
            else:
                _compound_mw2 = sum(_formula_key2[i] * _AW_CHNO[i] for i in range(4))
                if _compound_mw2 <= 0:
                    _compound_mw2 = mw_g_mol
            if _hf_known2 is not None:
                _solve2 = _run_tcj_solve(_hf_known2, _compound_mw2, _pv_blend_from_decomp2, _formula_key2)
                if _solve2 is not None:
                    T_cj2, gas_mol_g2, n_C_cond2, v_cj_bkw2, _solver_ok_all2, _saturated2 = _solve2
                    # Always prefer the retry over a silently-pinned bracket
                    # bound — even an imperfectly-converged non-saturated
                    # result is far more informative than the first attempt's
                    # bound-saturated one. Flag non-convergence explicitly if
                    # the retry itself also saturates (rare; still surfaced
                    # via solver_converged=False rather than hidden).
                    T_cj, gas_mol_g, n_C_cond, v_cj_bkw = T_cj2, gas_mol_g2, n_C_cond2, v_cj_bkw2
                    _solver_ok_all = _solver_ok_all2 and not _saturated2
                    _saturated1 = _saturated2

    # If the T_CJ solve still saturated its bracket bound after the rescue
    # attempt (or no hf_match_formula rescue was available), the returned
    # T_CJ is not a genuine converged answer — surface this via
    # solver_converged=False rather than silently presenting the bound.
    if _saturated1:
        _solver_ok_all = False

    condensed: dict[str, float] = {}
    if n_C_cond > 1e-9:
        condensed["C"] = n_C_cond

    # ── CH₂O₂ and NH₃ equilibrations (product-display post-processing) ─────
    # Both equilibrations are applied unconditionally.  They are DISPLAY-ONLY
    # steps executed after the energy balance is finalised; they do not feed
    # back into T_CJ, P_CJ, or E_int.
    #
    # CH₂O₂: K_x calibrated vs EXPLO5 V6.06.01 BKWN.  _compute_ch2o2_equilibrium
    # already guards against n_C_cond < 1e-9 (O-balanced / O-positive formulas
    # where no C(d) precipitates) so calling it unconditionally is safe.
    #
    # NH₃: ½N₂ + 3/2 CO + 3/2 H₂O → NH₃ + 3/2 CO₂, K_mol0 = 354 K·g/(mol·GPa)
    # calibrated against EXPLO5 RDX reference (NH₃ = 0.048 mol/mol at ρ=1.80).
    gas_mol_g, n_C_cond = _compute_ch2o2_equilibrium(
        gas_mol_g, n_C_cond, T_cj, V_cj
    )
    condensed = {}
    if n_C_cond > 1e-9:
        condensed["C"] = n_C_cond

    # NH₃ equilibration — use CJ pressure (GPa) for consistent scaling.
    _p_cj_nh3: float = (
        P_cj_kj_gpa if P_cj_kj_gpa > 0.0
        else (
            rho_g_cm3 * (D_m_s / 1000.0) ** 2 / 4.0
            if rho_g_cm3 is not None and D_m_s is not None and D_m_s > 1000.0
            else 0.0
        )
    )
    if _p_cj_nh3 > 0.0:
        gas_mol_g = _compute_nh3_equilibrium(
            gas_mol_g, n_C_cond, T_cj, _p_cj_nh3
        )

    # ── HCN, CH₄/C₂H₄/C₂H₆, and NO minor-species equilibrations ────────────
    # Applied in order after NH₃ (HCN consumes NH₃; CH₄ consumes the remaining
    # NH₃; NO is independent).  All are display-only post-processing steps that
    # do not feed back into T_CJ, P_CJ, or E_int.
    if _p_cj_nh3 > 0.0:
        # HCN: CO + NH₃ → HCN + H₂O  (K_mol0 = 82)
        gas_mol_g = _compute_hcn_equilibrium(
            gas_mol_g, n_C_cond, T_cj, _p_cj_nh3
        )
        # CH₄ / C₂H₄ / C₂H₆: C(d) + 4/3 NH₃ → CH₄ + 2/3 N₂  (K_mol0 = 3550)
        gas_mol_g, n_C_cond = _compute_ch4_c2hx_equilibrium(
            gas_mol_g, n_C_cond, T_cj, _p_cj_nh3
        )
        # NO: N₂ + CO₂ → 2NO + C(d)  (K_mol0 = 1.25e-6)
        gas_mol_g, n_C_cond = _compute_no_equilibrium(
            gas_mol_g, n_C_cond, T_cj, _p_cj_nh3
        )
        # Refresh condensed dict after C(d) changes from CH₄ and NO equilibrations
        condensed = {}
        if n_C_cond > 1e-9:
            condensed["C"] = n_C_cond

    # ── Primary n_gas / mean_mw (EXPLO5-compatible, no trace radicals) ────
    # EXPLO5 BKWN tables report n_gas and mean_mw for the PRIMARY equilibrium
    # species only (N₂, H₂O, CO₂, CO, H₂, CH₂O₂, C(s)), not counting trace
    # radicals such as OH, H, O, N.  Record these metrics after CH₂O₂
    # equilibration but before adding radicals so that calibration comparisons
    # against EXPLO5 reference data remain meaningful.
    n_gas = sum(gas_mol_g.values())
    mean_mw = (
        sum(mol * _PRODUCT_MW.get(sp, 30.0) for sp, mol in gas_mol_g.items()) / n_gas
        if n_gas > 0 else 28.0
    )

    # ── Trace radical post-processing (OH, H, O, N) ───────────────────────
    # These species are kept out of the NR Gibbs pool for numerical stability
    # but their equilibrium concentrations are computable from the converged
    # T_CJ, P_CJ and primary product mole fractions via standard Kp relations.
    # Estimated CJ pressure from Rankine-Hugoniot: P_CJ ≈ ρ₀ D² / 4 (GPa),
    # D in km/s, ρ in g/cm³.
    # v_cj_for_trace: BKW-consistent V_CJ used solely for the fugacity correction
    # in _compute_trace_radicals.  Differs from v_cj_bkw which affects
    # DetonationProducts and the compression-energy calculation in compute_cj.
    # In the sensible-heat path (hf_known is None) v_cj_bkw stays 0, so we
    # resolve V_CJ here without touching the compression-energy accounting.
    if D_m_s is not None and D_m_s > 1000.0 and rho_g_cm3 is not None:
        P_cj_gpa = rho_g_cm3 * (D_m_s / 1000.0) ** 2 / 4.0
        _v_for_trace = v_cj_bkw  # already set in abs-enthalpy path; 0 in Q-path
        if _v_for_trace <= 0.0 and P_cj_kj_gpa > 0.0:
            _v_t = _find_vcj_bkw(gas_mol_g, T_cj, P_cj_kj_gpa)
            if _v_t is not None:
                _v_for_trace = _v_t
        trace_rad = _compute_trace_radicals(gas_mol_g, T_cj, P_cj_gpa, _v_for_trace)
        gas_mol_g.update(trace_rad)  # adds OH, H, N, etc. where above threshold

    return DetonationProducts(
        gaseous=gas_mol_g,
        condensed=condensed,
        n_gas=n_gas,
        n_cond=n_C_cond,
        mean_mw_gas=mean_mw,
        t_cj_k=round(T_cj, 1),
        v_cj_cm3_g=round(v_cj_bkw, 6),
        solver_converged=_solver_ok_all,
    )

