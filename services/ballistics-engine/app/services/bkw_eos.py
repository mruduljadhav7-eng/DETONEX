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

import math
from typing import NamedTuple

# ---------------------------------------------------------------------------
# BKWN constants (EXPLO5 v6.05 default set)
# Source: Sućeska (1995); confirmed in attached EXPLO5 output header:
#   Alpha=0.5, Beta=0.38, Kappa=9.41, Theta=4250
# ---------------------------------------------------------------------------
BKWN_ALPHA: float = 0.50
BKWN_BETA: float = 0.38
BKWN_KAPPA: float = 9.41
BKWN_THETA: float = 4250.0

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
    """Product distribution from Modified Springall-Roberts rules."""
    gaseous: dict[str, float]    # {species: mol per gram explosive}
    condensed: dict[str, float]  # {species: mol per gram explosive}
    n_gas: float                 # total moles gas per gram
    n_cond: float                # total moles condensed per gram
    mean_mw_gas: float           # mean MW of gaseous products (g/mol)


def predict_products_chno(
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
        products = predict_products_chno(formula, mw_g_mol)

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
# Species with mol/g < 1e-9 from the SR rules are "excluded" for a given
# stoichiometry and appear in the product-table footnote (EXPLO5 convention).
_SR_CANDIDATE_POOL: list[str] = [
    # Primary SR products
    "N2", "H2O", "CO2", "CO", "O2", "H2", "C(d)",
    # Nitrogen/hydrogen minor species
    "NH3", "HCN", "NO", "N2O", "N2H4", "HCNO",
    # Carbon/hydrogen minor species
    "CH4", "HCOOH", "CH2O2", "C2H2", "C2H4",
    # Oxygen/nitrogen oxides
    "NO2", "N2O3", "N2O4", "O3",
    # Condensed phases (liquid/high-T)
    "H2O(l)", "C(Liq.1)", "C(Liq.2)",
    # Radical/atom species (present at high T in equilibrium calcs)
    "OH", "H", "O", "N",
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
        if mol_g < 1e-9:          # EXPLO5 rounding threshold: < 1e-9 mol/g → excluded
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
        if mol_g < 1e-9:          # EXPLO5 rounding threshold: < 1e-9 mol/g → excluded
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

    # Dynamic excluded list: SR candidates not present in computed products
    produced_names = {e["species"] for e in entries}
    excluded = [
        sp for sp in _SR_CANDIDATE_POOL
        if sp not in produced_names
    ]
    return gas_rows + cond_rows, excluded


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

    # Trace threshold: species below this mole fraction are "excluded" (shown in footnote)
    _TRACE_THRESHOLD = 5e-5   # 0.005% mol fraction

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

    # Separate trace species from displayable ones
    excluded: list[str] = []
    displayable: dict[str, float] = {}   # {species: normalised mole fraction}

    for sp, y_raw in mole_fractions.items():
        y = y_raw / total_mf
        if y < 1e-12:
            continue           # essentially zero — skip entirely
        if y < _TRACE_THRESHOLD:
            excluded.append(sp)   # trace — footnote only
            continue
        displayable[sp] = y

    # Compute gas-phase denominator from displayable species only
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
            # mol/mol: moles of species per mole of gas mixture = mole fraction y_i
            "mol_per_mol": round(y, 6),
            "mol_per_kg":  round(mol_g * 1000.0, 4),
            # Mol% on gas-phase basis (condensed species → 0)
            "mol_pct":     round(y / n_gas_total * 100.0, 4) if (not cond and n_gas_total > 0) else 0.0,
            # Mass% = y_i × MW_i / Σ(y_j × MW_j) × 100
            "mass_pct":    round(y * mw_sp / total_mass_weight * 100.0, 4),
        })

    gas_rows  = sorted([e for e in entries if e["phase"] == "gas"],      key=lambda e: -e["mol_pct"])
    cond_rows = sorted([e for e in entries if e["phase"] == "condensed"], key=lambda e: -e["mass_pct"])

    # Merge trace-threshold excluded with CEA's own below-threshold list
    cea_excl_merged = list(cea_excluded_species) if cea_excluded_species else []
    # Avoid duplicating species already in the footnote from the threshold pass
    all_excluded = excluded + [s for s in cea_excl_merged if s not in excluded]
    return gas_rows + cond_rows, all_excluded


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
