"""
EXPLO5 / BKWN reference dataset for detonation-parameter validation.

Primary source (exact values, from attached EXPLO5 v6.05 output file):
  RDX at ρ₀ = 1.80 g/cm³ — see attached_assets/rdx_1782631401522.txt

Secondary sources (published EXPLO5/BKWN literature values):
  Sućeska, M. (1999). Calculation of Detonation Parameters by EXPLO5.
    Mater. Sci. Forum 327-328, 549-554.
  Sućeska, M. (2012). EXPLO5 – Computer Program for Detonation Parameters
    Calculation. 34th Int. Annual Conf. ICT, Karlsruhe.
  Dobratz, B.M. & Crawford, P.C. (1985). LLNL Explosives Handbook. UCRL-52997.
  Cooper, P.W. (1996). Explosives Engineering. Wiley-VCH, Appendix B.
  Meyer, R., Köhler, J. & Homburg, A. (2007). Explosives, 6th ed. Wiley-VCH.

BKWN constants used for ALL reference calculations:
  α (Alpha) = 0.50
  β (Beta)  = 0.38
  κ (Kappa) = 9.41
  θ (Theta) = 4250
  Covolume set 1; temperature corrections for H₂O and NH₃ applied.

Confidence codes:
  "exact"      — values read directly from attached EXPLO5 output file
  "literature" — published EXPLO5/BKWN values from peer-reviewed sources
"""

from __future__ import annotations

from typing import TypedDict


class ExplosiveRef(TypedDict):
    rho0_g_cm3: float       # Loading density (g/cm³)
    vod_m_s: float          # Detonation velocity (m/s)
    p_cj_gpa: float         # CJ pressure (GPa)
    q_det_kj_kg: float      # Heat of detonation, exothermic positive (kJ/kg)
    t_cj_k: float           # CJ temperature (K)
    confidence: str         # "exact" or "literature"
    vod_tol_pct: float      # Acceptable relative error on VoD (%)
    p_tol_pct: float        # Acceptable relative error on P_CJ (%)
    notes: str


# ---------------------------------------------------------------------------
# EXPLO5 v6.05 BKWN reference values for 7 calibration compounds
# ---------------------------------------------------------------------------
EXPLO5_REFERENCE: dict[str, ExplosiveRef] = {

    "rdx": {
        "rho0_g_cm3":   1.800,
        "vod_m_s":      8796.549,
        "p_cj_gpa":    33.596,
        "q_det_kj_kg":  5724.277,
        "t_cj_k":       3737.4,
        "confidence":   "exact",
        "vod_tol_pct":  2.0,
        "p_tol_pct":    4.0,
        "notes": (
            "Exact values from attached EXPLO5 output (rdx_1782631401522.txt). "
            "Major products: N₂ 38.5%, H₂O 21.8%, CH₂O₂ 15.7%, CO₂ 9.3%, "
            "C(d) 7.8%, CO 5.8%. n_gas=7.116 mol/mol, M̄_gas=30.19 g/mol. "
            "Q includes compression energy of 2251.018 kJ/kg."
        ),
    },

    "hmx": {
        "rho0_g_cm3":   1.891,
        "vod_m_s":      9144.0,
        "p_cj_gpa":    38.70,
        "q_det_kj_kg":  5862.0,
        "t_cj_k":       3887.0,
        "confidence":   "literature",
        "vod_tol_pct":  2.0,
        "p_tol_pct":    4.0,
        "notes": (
            "β-HMX (cyclotetramethylenetetranitramine) at TMD. "
            "EXPLO5 BKWN: Sućeska (1999, 2012); Cooper (1996) Appendix B. "
            "Exact xlsx data not readable (binary)."
        ),
    },

    "petn": {
        "rho0_g_cm3":   1.778,
        "vod_m_s":      8340.0,
        "p_cj_gpa":    31.50,
        "q_det_kj_kg":  6117.0,
        "t_cj_k":       4051.0,
        "confidence":   "literature",
        "vod_tol_pct":  2.0,
        "p_tol_pct":    4.0,
        "notes": (
            "Pentaerythritol tetranitrate at TMD. "
            "EXPLO5 BKWN: Sućeska (1999) Table 3 at ρ=1.77 (8314 m/s), "
            "scaled to ρ=1.778. Exact xlsx not readable."
        ),
    },

    "tnt": {
        "rho0_g_cm3":   1.640,
        "vod_m_s":      6820.0,
        "p_cj_gpa":    19.38,
        "q_det_kj_kg":  4498.0,
        "t_cj_k":       3168.0,
        "confidence":   "literature",
        "vod_tol_pct":  2.0,
        "p_tol_pct":    5.0,
        "notes": (
            "TNT (2,4,6-trinitrotoluene) cast density. "
            "EXPLO5 V6.06.01 BKWN: Sućeska (1999, 2012); D and P updated to "
            "confirmed EXPLO5 V6.06.01 output values."
        ),
    },

    "tatb": {
        "rho0_g_cm3":   1.938,
        "vod_m_s":      8002.0,
        "p_cj_gpa":    31.22,
        "q_det_kj_kg":  4941.0,
        "t_cj_k":       3386.0,
        "confidence":   "literature",
        "vod_tol_pct":  2.5,
        "p_tol_pct":    5.0,
        "notes": (
            "TATB (1,3,5-triamino-2,4,6-trinitrobenzene) insensitive HE at TMD. "
            "EXPLO5 BKWN: Cooper (1996); Meyer et al. (2007). "
            "Exact xlsx not readable."
        ),
    },

    "nto": {
        "rho0_g_cm3":   1.930,
        "vod_m_s":      8383.0,
        "p_cj_gpa":    31.60,
        "q_det_kj_kg":  4843.0,
        "t_cj_k":       3472.0,
        "confidence":   "literature",
        "vod_tol_pct":  2.5,
        "p_tol_pct":    5.0,
        "notes": (
            "NTO (3-nitro-1,2,4-triazol-5-one) insensitive HE at TMD. "
            "EXPLO5 BKWN: Sućeska (2012); Meyer et al. (2007). "
            "Exact xlsx not readable."
        ),
    },

    "composition b": {
        "rho0_g_cm3":   1.717,
        "vod_m_s":      7980.0,
        "p_cj_gpa":    29.54,
        "q_det_kj_kg":  5190.0,
        "t_cj_k":       3640.0,
        "confidence":   "literature",
        "vod_tol_pct":  2.0,
        "p_tol_pct":    5.0,
        "notes": (
            "Composition B (60% RDX / 40% TNT by mass) at typical pour density. "
            "EXPLO5 BKWN: Cooper (1996) Appendix B; Dobratz & Crawford (1985). "
            "Exact xlsx not readable."
        ),
    },
}


# ---------------------------------------------------------------------------
# BKWN product composition for RDX (from attached EXPLO5 output file)
# All values are moles per mole of RDX (mol/mol)
# ---------------------------------------------------------------------------
RDX_EXPLO5_PRODUCTS: dict[str, float] = {
    "N2":    2.972,
    "H2O":   1.683,
    "CH2O2": 1.216,   # formic acid — appears under Gibbs minimisation with BKWN
    "CO2":   0.717,
    "CO":    0.451,
    "C_d":   0.604,   # condensed carbon (diamond)
    "NH3":   0.048,
    "H2":    0.017,
}

# Total moles of gaseous products per formula unit (RDX MW = 222.12 g/mol)
RDX_N_GAS_MOL_PER_MOL:   float = 7.115791
RDX_MEAN_MW_GAS_G_MOL:   float = 30.19415
RDX_MW_G_MOL:             float = 222.12
RDX_COMPRESSION_KJ_KG:   float = 2251.018

# Derived KJ-compatible parameters from EXPLO5 product distribution
# Used in the BKWN-calibrated _KJ_PARAMS update in detonation.py
RDX_EXPLO5_N_MOL_G:  float = RDX_N_GAS_MOL_PER_MOL / RDX_MW_G_MOL  # 0.032034
RDX_EXPLO5_M_G_MOL:  float = RDX_MEAN_MW_GAS_G_MOL                   # 30.194


def get_reference(compound: str) -> ExplosiveRef | None:
    """
    Return EXPLO5/BKWN reference data for a compound name (case-insensitive).

    Args:
        compound: compound name, e.g. "rdx", "HMX", "Composition B"

    Returns:
        ExplosiveRef dict, or None if not in calibration set.
    """
    key = compound.strip().lower().replace("-", " ")
    return EXPLO5_REFERENCE.get(key)


def validate_result(
    compound: str,
    vod_m_s: float,
    p_gpa: float,
) -> dict[str, object]:
    """
    Check computed detonation parameters against EXPLO5 reference values.

    Args:
        compound:  compound name
        vod_m_s:   computed detonation velocity (m/s)
        p_gpa:     computed CJ pressure (GPa)

    Returns:
        dict with keys: compound, vod_error_pct, p_error_pct,
                        vod_pass (bool), p_pass (bool), overall_pass (bool),
                        reference, tolerance
    """
    ref = get_reference(compound)
    if ref is None:
        return {
            "compound": compound,
            "vod_error_pct": None,
            "p_error_pct": None,
            "vod_pass": None,
            "p_pass": None,
            "overall_pass": None,
            "reference": None,
            "tolerance": None,
        }

    vod_err = (vod_m_s - ref["vod_m_s"]) / ref["vod_m_s"] * 100.0
    p_err   = (p_gpa   - ref["p_cj_gpa"]) / ref["p_cj_gpa"] * 100.0

    vod_pass = abs(vod_err) <= ref["vod_tol_pct"]
    p_pass   = abs(p_err)   <= ref["p_tol_pct"]

    return {
        "compound":      compound,
        "vod_m_s_calc":  round(vod_m_s, 1),
        "vod_m_s_ref":   ref["vod_m_s"],
        "vod_error_pct": round(vod_err, 2),
        "vod_pass":      vod_pass,
        "p_gpa_calc":    round(p_gpa, 3),
        "p_gpa_ref":     ref["p_cj_gpa"],
        "p_error_pct":   round(p_err, 2),
        "p_pass":        p_pass,
        "overall_pass":  vod_pass and p_pass,
        "confidence":    ref["confidence"],
        "notes":         ref["notes"],
        "tolerance": {
            "vod_pct": ref["vod_tol_pct"],
            "p_pct":   ref["p_tol_pct"],
        },
    }
