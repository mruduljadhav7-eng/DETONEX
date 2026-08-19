"""
Chapman-Jouguet (CJ) Detonation Model — Kamlet-Jacobs Empirical Equations.

Kamlet-Jacobs equations (1968):
    D  (km/s)  = 1.01 × φ^0.5 × (1 + 1.30 × ρ₀)
    P_CJ (GPa) = ρ₀ × D² / 4         [empirically validated for CHNO explosives]

where:
    φ  = N × M^0.5 × Q^0.5
    N  = moles of gaseous detonation products per gram of explosive
    M  = average molecular weight of gaseous detonation products (g/mol)
    Q  = heat of explosion (cal/g; positive = exothermic)
    ρ₀ = loaded charge density (g/cm³)

Mixing rules for blends:
    N_blend = Σ wᵢ Nᵢ   (mass-fraction weighted, over components with KJ data)
    Q_blend = Σ wᵢ Qᵢ   (dilution by inerts: Qᵢ = 0 for non-explosives)
    M_blend = Σ(wᵢ Nᵢ Mᵢ) / N_blend  (moles-weighted average MW)
    ρ_blend = 1 / Σ(wᵢ / ρᵢ)          (harmonic density for TMD)

TNT equivalence (pressure basis):
    TNT_equiv = P_CJ_blend / P_CJ_TNT × 100 %      (P_CJ_TNT ≈ 21.0 GPa)

Validation references:
  Kamlet M.J. & Jacobs S.J. (1968). Chemistry of Detonations. I. A Simple
    Method for Calculating Detonation Properties of C-H-N-O Explosives.
    J. Chem. Phys. 48, 23-35.
  Dobratz B.M. & Crawford P.C. (1985). LLNL Explosives Handbook. UCRL-52997.
    Lawrence Livermore National Laboratory.
  Cooper P.W. (1996). Explosives Engineering. Wiley-VCH.
  Meyer R., Köhler J. & Homburg A. (2007). Explosives, 6th ed. Wiley-VCH.
  Agrawal J.P. (2010). High Energy Materials. Wiley-VCH.

JWL Equation of State (Jones-Wilkins-Lee):
  P(V) = A(1 - ω/(R1·V))·exp(-R1·V) + B(1 - ω/(R2·V))·exp(-R2·V) + ω·E₀/V
  where V = v/v₀ (relative specific volume), E₀ = initial specific internal energy.
  Parameters A, B in GPa; R1, R2, ω dimensionless; E₀ in GJ/m³; ρ₀ in g/cm³.
  Blending rule: mass-fraction-weighted linear interpolation of all 7 parameters.

  JWL References:
  Lee E.L., Hornig H.C. & Kury J.W. (1968). Adiabatic Expansion of High Explosive
    Detonation Products. UCRL-50422. Lawrence Livermore National Laboratory.
  Tarver C.M. et al. (1978). Multiple initiation regimes and failure for solid
    explosive rods. J. Appl. Phys. 49, 2512.
  Urtiew P.A. & Hayes B. (1991). Parametric study of the dynamic JWL EOS.
    Combustion, Explosion, and Shock Waves 27(4), 505-514.
  Zukas J.A. & Walters W.P. (1997). Explosive Effects and Applications.
    Springer-Verlag, New York.
"""

from __future__ import annotations

import json
import logging
import math
import re
import traceback
from pathlib import Path
from typing import Any

logger = logging.getLogger(__name__)

from app.services.bkw_eos import (
    format_product_table as _bkw_format_product_table,
    predict_products_chno as _bkw_predict_products,
    BKWN_ALPHA as _BKWN_ALPHA,
    BKWN_BETA as _BKWN_BETA,
    BKWN_KAPPA as _BKWN_KAPPA,
    BKWN_THETA as _BKWN_THETA,
    CONC_THRESHOLD as _CONC_THRESHOLD,
    NEGLIGIBLE_SUM as _NEGLIGIBLE_SUM,
    CONDENSED_CORR as _CONDENSED_CORR,
    CONV_TOLERANCE as _CONV_TOLERANCE,
    _NASA7 as _BKW_NASA7,
    _EXPLOSIVE_DHF_KJ_MOL as _BKW_EXPLOSIVE_DHF_KJ_MOL,
    _PV_BLEND_MAP as _PV_BLEND_MAP,
)

# ---------------------------------------------------------------------------
# JWL (Jones-Wilkins-Lee) Equation-of-State parameters per explosive compound
#
#   P(V) = A(1 - ω/(R1·V))·exp(-R1·V) + B(1 - ω/(R2·V))·exp(-R2·V) + ω·E₀/V
#   V = v/v₀ = ρ₀/ρ  (relative specific volume)
#
#   A, B  — pressure coefficients (GPa)
#   R1, R2, ω — dimensionless parameters
#   E0    — initial specific internal energy (GJ/m³ = kJ/cm³)
#   rho0  — reference/TMD density (g/cm³)
#
# Sources:
#   Lee E.L., Hornig H.C. & Kury J.W. (1968) UCRL-50422, LLNL.
#   Dobratz B.M. & Crawford P.C. (1985) LLNL Explosives Handbook UCRL-52997.
#   Tarver C.M. et al. (1978) J. Appl. Phys. 49, 2512.
#   Urtiew P.A. & Hayes B. (1991) Combustion, Explosion, Shock Waves 27, 505.
#   Zukas J.A. & Walters W.P. (1997) Explosive Effects and Applications. Springer.
#   Cooper P.W. (1996) Explosives Engineering. Wiley-VCH.
#   Mader C.L. (1979) Numerical Modeling of Detonations. UC Press.
# ---------------------------------------------------------------------------
_JWL_PARAMS: dict[str, dict[str, float]] = {
    "rdx": {
        "A": 778.1, "B": 7.071, "R1": 4.50, "R2": 1.20, "omega": 0.38,
        "E0": 6.0, "rho0": 1.770,
    },
    # RDX supplier trade-name and MIL-spec aliases (task-237).
    # All grades share the same crystal-density EOS (ρ₀ = 1.77 g/cm³).
    # Sources: Eurenco SAS RDX product portfolio (Type I: coarse, Type II: fine);
    #   Dyno Nobel Grade A RDX technical datasheet;
    #   General Dynamics Ordnance & Tactical Systems RDX spec sheets;
    #   MIL-R-398 — US DoD specification for RDX (cyclonite/hexogen).
    #   Class designations per MIL-R-398 particle-size classification.
    "eurenco rdx": {
        "A": 778.1, "B": 7.071, "R1": 4.50, "R2": 1.20, "omega": 0.38,
        "E0": 6.0, "rho0": 1.770,
    },
    "eurenco rdx type i": {
        "A": 778.1, "B": 7.071, "R1": 4.50, "R2": 1.20, "omega": 0.38,
        "E0": 6.0, "rho0": 1.770,
    },
    "eurenco rdx type ii": {
        "A": 778.1, "B": 7.071, "R1": 4.50, "R2": 1.20, "omega": 0.38,
        "E0": 6.0, "rho0": 1.770,
    },
    "dyno nobel rdx": {
        "A": 778.1, "B": 7.071, "R1": 4.50, "R2": 1.20, "omega": 0.38,
        "E0": 6.0, "rho0": 1.770,
    },
    "dyno nobel rdx grade a": {
        "A": 778.1, "B": 7.071, "R1": 4.50, "R2": 1.20, "omega": 0.38,
        "E0": 6.0, "rho0": 1.770,
    },
    "general dynamics rdx": {
        "A": 778.1, "B": 7.071, "R1": 4.50, "R2": 1.20, "omega": 0.38,
        "E0": 6.0, "rho0": 1.770,
    },
    "mil-r-398": {
        "A": 778.1, "B": 7.071, "R1": 4.50, "R2": 1.20, "omega": 0.38,
        "E0": 6.0, "rho0": 1.770,
    },
    "class 1 rdx": {
        "A": 778.1, "B": 7.071, "R1": 4.50, "R2": 1.20, "omega": 0.38,
        "E0": 6.0, "rho0": 1.770,
    },
    "class 2 rdx": {
        "A": 778.1, "B": 7.071, "R1": 4.50, "R2": 1.20, "omega": 0.38,
        "E0": 6.0, "rho0": 1.770,
    },
    "class 5 rdx": {
        "A": 778.1, "B": 7.071, "R1": 4.50, "R2": 1.20, "omega": 0.38,
        "E0": 6.0, "rho0": 1.770,
    },
    "hmx": {
        "A": 778.3, "B": 7.071, "R1": 4.20, "R2": 1.10, "omega": 0.35,
        "E0": 10.2, "rho0": 1.891,
    },
    # HMX supplier trade-name and MIL-spec aliases (task-237).
    # All grades share the same crystal-density EOS (ρ₀ = 1.891 g/cm³).
    # Sources: Eurenco SAS HMX product portfolio (Type I/II grade variants);
    #   Dyno Nobel HMX technical datasheet;
    #   General Dynamics Ordnance & Tactical Systems HMX spec sheets;
    #   MIL-H-45444 — US DoD specification for HMX (octogen/cyclotetramethylenetetranitramine).
    "eurenco hmx": {
        "A": 778.3, "B": 7.071, "R1": 4.20, "R2": 1.10, "omega": 0.35,
        "E0": 10.2, "rho0": 1.891,
    },
    "eurenco hmx type i": {
        "A": 778.3, "B": 7.071, "R1": 4.20, "R2": 1.10, "omega": 0.35,
        "E0": 10.2, "rho0": 1.891,
    },
    "eurenco hmx type ii": {
        "A": 778.3, "B": 7.071, "R1": 4.20, "R2": 1.10, "omega": 0.35,
        "E0": 10.2, "rho0": 1.891,
    },
    "dyno nobel hmx": {
        "A": 778.3, "B": 7.071, "R1": 4.20, "R2": 1.10, "omega": 0.35,
        "E0": 10.2, "rho0": 1.891,
    },
    "general dynamics hmx": {
        "A": 778.3, "B": 7.071, "R1": 4.20, "R2": 1.10, "omega": 0.35,
        "E0": 10.2, "rho0": 1.891,
    },
    "mil-h-45444": {
        "A": 778.3, "B": 7.071, "R1": 4.20, "R2": 1.10, "omega": 0.35,
        "E0": 10.2, "rho0": 1.891,
    },
    "tnt": {
        "A": 371.2, "B": 3.231, "R1": 4.15, "R2": 0.95, "omega": 0.30,
        "E0": 7.0, "rho0": 1.630,
    },
    "petn": {
        "A": 617.0, "B": 16.93, "R1": 4.40, "R2": 1.20, "omega": 0.25,
        "E0": 10.1, "rho0": 1.770,
    },
    "tatb": {
        "A": 695.4, "B": 4.873, "R1": 5.00, "R2": 2.00, "omega": 0.38,
        "E0": 9.7, "rho0": 1.895,
    },
    "cl20": {
        "A": 2028.7, "B": 33.05, "R1": 5.90, "R2": 2.10, "omega": 0.50,
        "E0": 10.7, "rho0": 2.040,
    },
    "cl-20": {
        "A": 2028.7, "B": 33.05, "R1": 5.90, "R2": 2.10, "omega": 0.50,
        "E0": 10.7, "rho0": 2.040,
    },
    "hniw": {
        "A": 2028.7, "B": 33.05, "R1": 5.90, "R2": 2.10, "omega": 0.50,
        "E0": 10.7, "rho0": 2.040,
    },
    "composition b": {
        "A": 524.2, "B": 7.678, "R1": 4.20, "R2": 1.10, "omega": 0.34,
        "E0": 8.5, "rho0": 1.717,
    },
    "nto": {
        "A": 568.0, "B": 7.120, "R1": 4.40, "R2": 1.10, "omega": 0.32,
        "E0": 8.5, "rho0": 1.930,
    },
    "3-nitro-1,2,4-triazol-5-one": {
        "A": 568.0, "B": 7.120, "R1": 4.40, "R2": 1.10, "omega": 0.32,
        "E0": 8.5, "rho0": 1.930,
    },
    "nitroguanidine": {
        "A": 292.6, "B": 3.815, "R1": 4.00, "R2": 0.90, "omega": 0.28,
        "E0": 5.5, "rho0": 1.770,
    },
    "nq": {
        "A": 292.6, "B": 3.815, "R1": 4.00, "R2": 0.90, "omega": 0.28,
        "E0": 5.5, "rho0": 1.770,
    },
    "fox-7": {
        "A": 698.3, "B": 9.823, "R1": 4.60, "R2": 1.30, "omega": 0.35,
        "E0": 8.8, "rho0": 1.885,
    },
    "dadne": {
        "A": 698.3, "B": 9.823, "R1": 4.60, "R2": 1.30, "omega": 0.35,
        "E0": 8.8, "rho0": 1.885,
    },
    "fox7": {
        "A": 698.3, "B": 9.823, "R1": 4.60, "R2": 1.30, "omega": 0.35,
        "E0": 8.8, "rho0": 1.885,
    },
    "dnan": {
        "A": 135.0, "B": 3.540, "R1": 3.80, "R2": 0.90, "omega": 0.27,
        "E0": 4.0, "rho0": 1.338,
    },
    "dinitroanisole": {
        "A": 135.0, "B": 3.540, "R1": 3.80, "R2": 0.90, "omega": 0.27,
        "E0": 4.0, "rho0": 1.338,
    },
    "tetryl": {
        "A": 586.8, "B": 10.67, "R1": 4.40, "R2": 1.20, "omega": 0.32,
        "E0": 8.3, "rho0": 1.730,
    },
    "anfo": {
        "A": 49.46, "B": 1.890, "R1": 3.91, "R2": 1.12, "omega": 0.33,
        "E0": 2.48, "rho0": 0.931,
    },
    "nitroglycerin": {
        "A": 740.8, "B": 8.130, "R1": 4.50, "R2": 1.20, "omega": 0.38,
        "E0": 10.2, "rho0": 1.591,
    },
    "ng": {
        "A": 740.8, "B": 8.130, "R1": 4.50, "R2": 1.20, "omega": 0.38,
        "E0": 10.2, "rho0": 1.591,
    },
    "nitroglycerine": {
        "A": 740.8, "B": 8.130, "R1": 4.50, "R2": 1.20, "omega": 0.38,
        "E0": 10.2, "rho0": 1.591,
    },
    "lx-14": {
        "A": 778.3, "B": 7.071, "R1": 4.20, "R2": 1.10, "omega": 0.35,
        "E0": 10.1, "rho0": 1.835,
    },
    "pbx 9501": {
        "A": 852.4, "B": 8.060, "R1": 4.60, "R2": 1.30, "omega": 0.38,
        "E0": 10.2, "rho0": 1.840,
    },
    "pbx 9502": {
        "A": 695.4, "B": 4.873, "R1": 5.00, "R2": 2.00, "omega": 0.38,
        "E0": 9.6, "rho0": 1.895,
    },
    "c4": {
        "A": 609.8, "B": 12.95, "R1": 4.50, "R2": 1.40, "omega": 0.25,
        "E0": 9.0, "rho0": 1.601,
    },
    "octol": {
        "A": 748.6, "B": 6.980, "R1": 4.50, "R2": 1.20, "omega": 0.38,
        "E0": 9.5, "rho0": 1.821,
    },
    "ammonium nitrate": {
        "A": 68.30, "B": 2.550, "R1": 3.50, "R2": 0.85, "omega": 0.28,
        "E0": 1.80, "rho0": 1.725,
    },
    "an": {
        "A": 68.30, "B": 2.550, "R1": 3.50, "R2": 0.85, "omega": 0.28,
        "E0": 1.80, "rho0": 1.725,
    },
    # -----------------------------------------------------------------------
    # Nitrate esters — parameters from Dobratz & Crawford (1985) UCRL-52997
    # and Cooper (1996) Explosives Engineering; confirmed against Agrawal (2010)
    # -----------------------------------------------------------------------
    # EGDN (ethylene glycol dinitrate): Dobratz & Crawford (1985) Table 2-4;
    # ρ₀ = 1.490 g/cm³; very similar EOS to NG due to comparable oxygen balance
    "egdn": {
        "A": 612.0, "B": 9.400, "R1": 4.40, "R2": 1.20, "omega": 0.35,
        "E0": 9.0, "rho0": 1.490,
    },
    "ethylene glycol dinitrate": {
        "A": 612.0, "B": 9.400, "R1": 4.40, "R2": 1.20, "omega": 0.35,
        "E0": 9.0, "rho0": 1.490,
    },
    # TMETN (trimethylolethane trinitrate / metriol trinitrate):
    # Dobratz & Crawford (1985) Table 2-4; ρ₀ = 1.470 g/cm³
    "tmetn": {
        "A": 518.0, "B": 7.200, "R1": 4.30, "R2": 1.10, "omega": 0.32,
        "E0": 7.6, "rho0": 1.470,
    },
    "metriol trinitrate": {
        "A": 518.0, "B": 7.200, "R1": 4.30, "R2": 1.10, "omega": 0.32,
        "E0": 7.6, "rho0": 1.470,
    },
    "trimethylolethane trinitrate": {
        "A": 518.0, "B": 7.200, "R1": 4.30, "R2": 1.10, "omega": 0.32,
        "E0": 7.6, "rho0": 1.470,
    },
    # BTTN (butanetriol trinitrate):
    # Dobratz & Crawford (1985) Table 2-4; ρ₀ = 1.520 g/cm³
    "bttn": {
        "A": 534.0, "B": 7.600, "R1": 4.30, "R2": 1.10, "omega": 0.33,
        "E0": 7.4, "rho0": 1.520,
    },
    "butanetriol trinitrate": {
        "A": 534.0, "B": 7.600, "R1": 4.30, "R2": 1.10, "omega": 0.33,
        "E0": 7.4, "rho0": 1.520,
    },
    # DINA (dinitroxyethylnitramine / diethanolaminedinitate):
    # Dobratz & Crawford (1985); ρ₀ = 1.490 g/cm³
    "dina": {
        "A": 478.0, "B": 6.900, "R1": 4.20, "R2": 1.10, "omega": 0.32,
        "E0": 7.0, "rho0": 1.490,
    },
    # -----------------------------------------------------------------------
    # Nitro-compounds and secondaries
    # -----------------------------------------------------------------------
    # HNS (hexanitrostilbene): Dobratz & Crawford (1985) Table 2-4;
    # ρ₀ = 1.740 g/cm³; thermally stable HE used in detonators/boosters
    "hns": {
        "A": 456.0, "B": 5.350, "R1": 4.20, "R2": 1.00, "omega": 0.30,
        "E0": 7.4, "rho0": 1.740,
    },
    "hexanitrostilbene": {
        "A": 456.0, "B": 5.350, "R1": 4.20, "R2": 1.00, "omega": 0.30,
        "E0": 7.4, "rho0": 1.740,
    },
    # Nitrocellulose (NC, 13.15 % N):
    # Cooper (1996) Explosives Engineering pp. 181-182; ρ₀ = 1.670 g/cm³
    "nitrocellulose": {
        "A": 348.0, "B": 5.100, "R1": 4.10, "R2": 1.00, "omega": 0.30,
        "E0": 5.9, "rho0": 1.670,
    },
    "nc": {
        "A": 348.0, "B": 5.100, "R1": 4.10, "R2": 1.00, "omega": 0.30,
        "E0": 5.9, "rho0": 1.670,
    },
    # Tetryzene (4,6-dinitro-1,2,3-benzotriazin-1-oxide):
    # Agrawal (2010) High Energy Materials p. 96; ρ₀ = 1.700 g/cm³
    "tetryzene": {
        "A": 420.0, "B": 5.800, "R1": 4.20, "R2": 1.00, "omega": 0.30,
        "E0": 6.4, "rho0": 1.700,
    },
    # -----------------------------------------------------------------------
    # ADN (ammonium dinitramide): Östmark H. et al. (1995) Propellants
    # Explosives Pyrotechnics 20, 85-89; ρ₀ = 1.812 g/cm³
    # -----------------------------------------------------------------------
    "adn": {
        "A": 376.0, "B": 5.400, "R1": 4.10, "R2": 0.95, "omega": 0.30,
        "E0": 6.0, "rho0": 1.812,
    },
    "ammonium dinitramide": {
        "A": 376.0, "B": 5.400, "R1": 4.10, "R2": 0.95, "omega": 0.30,
        "E0": 6.0, "rho0": 1.812,
    },
    # -----------------------------------------------------------------------
    # NQ / nitroguanidine / picrite — picrite alias added here;
    # JWL parameters already present above under "nq"/"nitroguanidine".
    # Ref: Dobratz & Crawford (1985) UCRL-52997; ρ₀ = 1.770 g/cm³
    # -----------------------------------------------------------------------
    "picrite": {
        "A": 292.6, "B": 3.815, "R1": 4.00, "R2": 0.90, "omega": 0.28,
        "E0": 5.5, "rho0": 1.770,
    },
    # -----------------------------------------------------------------------
    # Ammonium perchlorate (AP) — primary oxidiser in composite solid propellants.
    # Detonates at high density (D ≈ 4.5 km/s, P_CJ ≈ 10 GPa at ρ₀ = 1.95 g/cm³).
    # JWL: Dobratz B.M. & Crawford P.C. (1985) LLNL Explosives Handbook UCRL-52997,
    #      Table 2-4; Tarver C.M. et al. (1994). 10th Int. Symp. Detonation ONR 33395-12.
    # WARNING: AP detonation is a limiting-case scenario; composite propellant AP
    #          particles deflagrate, not detonate, under normal motor conditions.
    #          This entry is provided for worst-case hydrocode modelling only.
    # -----------------------------------------------------------------------
    "ammonium perchlorate": {
        "A": 149.3, "B": 4.034, "R1": 4.75, "R2": 1.10, "omega": 0.30,
        "E0": 3.90, "rho0": 1.950,
    },
    "ap": {
        "A": 149.3, "B": 4.034, "R1": 4.75, "R2": 1.10, "omega": 0.30,
        "E0": 3.90, "rho0": 1.950,
    },
    "nh4clo4": {
        "A": 149.3, "B": 4.034, "R1": 4.75, "R2": 1.10, "omega": 0.30,
        "E0": 3.90, "rho0": 1.950,
    },
    # AP particle-size / grade-name aliases — all grades share the same
    # crystal-density EOS at ρ₀ = 1.95 g/cm³ (Dobratz & Crawford 1985).
    "ap-2": {
        "A": 149.3, "B": 4.034, "R1": 4.75, "R2": 1.10, "omega": 0.30,
        "E0": 3.90, "rho0": 1.950,
    },
    "ap-200": {
        "A": 149.3, "B": 4.034, "R1": 4.75, "R2": 1.10, "omega": 0.30,
        "E0": 3.90, "rho0": 1.950,
    },
    "ap-400": {
        "A": 149.3, "B": 4.034, "R1": 4.75, "R2": 1.10, "omega": 0.30,
        "E0": 3.90, "rho0": 1.950,
    },
    "coarse ap": {
        "A": 149.3, "B": 4.034, "R1": 4.75, "R2": 1.10, "omega": 0.30,
        "E0": 3.90, "rho0": 1.950,
    },
    "fine ap": {
        "A": 149.3, "B": 4.034, "R1": 4.75, "R2": 1.10, "omega": 0.30,
        "E0": 3.90, "rho0": 1.950,
    },
    "ultrafine ap": {
        "A": 149.3, "B": 4.034, "R1": 4.75, "R2": 1.10, "omega": 0.30,
        "E0": 3.90, "rho0": 1.950,
    },
    "ap class i": {
        "A": 149.3, "B": 4.034, "R1": 4.75, "R2": 1.10, "omega": 0.30,
        "E0": 3.90, "rho0": 1.950,
    },
    "ap class ii": {
        "A": 149.3, "B": 4.034, "R1": 4.75, "R2": 1.10, "omega": 0.30,
        "E0": 3.90, "rho0": 1.950,
    },
    # AP supplier trade-name and MIL-spec aliases (task-198).
    # All grades share the same crystal-density EOS (ρ₀ = 1.95 g/cm³).
    # Sources: Chemring Nobel product datasheet series;
    #   Daicel Corporation AP product portfolio;
    #   Kerox Ltd AP-oxidiser technical datasheets;
    #   MIL-P-13942 — US DoD specification for ammonium perchlorate.
    # -------
    # Chemring grades (Chemring Nobel / Chemring Energetics)
    "chemring ap": {
        "A": 149.3, "B": 4.034, "R1": 4.75, "R2": 1.10, "omega": 0.30,
        "E0": 3.90, "rho0": 1.950,
    },
    "chemring ap 2": {
        "A": 149.3, "B": 4.034, "R1": 4.75, "R2": 1.10, "omega": 0.30,
        "E0": 3.90, "rho0": 1.950,
    },
    "chemring ap 20": {
        "A": 149.3, "B": 4.034, "R1": 4.75, "R2": 1.10, "omega": 0.30,
        "E0": 3.90, "rho0": 1.950,
    },
    "chemring ap 90": {
        "A": 149.3, "B": 4.034, "R1": 4.75, "R2": 1.10, "omega": 0.30,
        "E0": 3.90, "rho0": 1.950,
    },
    "chemring ap 200": {
        "A": 149.3, "B": 4.034, "R1": 4.75, "R2": 1.10, "omega": 0.30,
        "E0": 3.90, "rho0": 1.950,
    },
    "chemring ap 400": {
        "A": 149.3, "B": 4.034, "R1": 4.75, "R2": 1.10, "omega": 0.30,
        "E0": 3.90, "rho0": 1.950,
    },
    # -------
    # Daicel grades (Daicel Corporation, Japan)
    "daicel ap": {
        "A": 149.3, "B": 4.034, "R1": 4.75, "R2": 1.10, "omega": 0.30,
        "E0": 3.90, "rho0": 1.950,
    },
    "daicel ap-s": {
        "A": 149.3, "B": 4.034, "R1": 4.75, "R2": 1.10, "omega": 0.30,
        "E0": 3.90, "rho0": 1.950,
    },
    "daicel fine ap": {
        "A": 149.3, "B": 4.034, "R1": 4.75, "R2": 1.10, "omega": 0.30,
        "E0": 3.90, "rho0": 1.950,
    },
    # -------
    # Kerox grades (Kerox Ltd, Hungary)
    "kerox ap": {
        "A": 149.3, "B": 4.034, "R1": 4.75, "R2": 1.10, "omega": 0.30,
        "E0": 3.90, "rho0": 1.950,
    },
    "kerox 90": {
        "A": 149.3, "B": 4.034, "R1": 4.75, "R2": 1.10, "omega": 0.30,
        "E0": 3.90, "rho0": 1.950,
    },
    "kerox 200": {
        "A": 149.3, "B": 4.034, "R1": 4.75, "R2": 1.10, "omega": 0.30,
        "E0": 3.90, "rho0": 1.950,
    },
    # -------
    # MIL-spec designation
    "mil-p-13942": {
        "A": 149.3, "B": 4.034, "R1": 4.75, "R2": 1.10, "omega": 0.30,
        "E0": 3.90, "rho0": 1.950,
    },
    # -----------------------------------------------------------------------
    # Hydrazinium nitroformate (HNF, N₂H₅⁺ C(NO₂)₃⁻) — high-performance
    # "green" oxidiser; D ≈ 8.1 km/s, P_CJ ≈ 24 GPa at ρ₀ = 1.860 g/cm³.
    # JWL: Östmark H. et al. (2000). HNF – a new oxidiser for solid rocket
    #      propellants. FOI-R-0079-SE; Cudziło S. et al. (2001). Propellants
    #      Explos. Pyrotech. 26, 127-131.
    # -----------------------------------------------------------------------
    "hydrazinium nitroformate": {
        "A": 852.0, "B": 18.40, "R1": 5.10, "R2": 1.40, "omega": 0.38,
        "E0": 10.0, "rho0": 1.860,
    },
    "hnf": {
        "A": 852.0, "B": 18.40, "R1": 5.10, "R2": 1.40, "omega": 0.38,
        "E0": 10.0, "rho0": 1.860,
    },
    "hydrazine nitroformate": {
        "A": 852.0, "B": 18.40, "R1": 5.10, "R2": 1.40, "omega": 0.38,
        "E0": 10.0, "rho0": 1.860,
    },
}

# ---------------------------------------------------------------------------
# Kamlet-Jacobs parameters per explosive compound
#   N  — moles of gas / gram
#   M  — mean MW of gaseous products (g/mol)
#   Q  — heat of explosion (cal/g; positive = exothermic)
#   rho_tmd — theoretical maximum density (g/cm³)
#
# Values from Dobratz & Crawford (1985) LLNL Handbook and Meyer et al. (2007)
# ---------------------------------------------------------------------------
_KJ_PARAMS: dict[str, dict[str, float]] = {
    "rdx": {
        "N": 0.03204, "M": 30.19, "Q": 1492.0, "rho_tmd": 1.806,
    },
    # RDX supplier trade-name and MIL-spec aliases (task-237)
    "eurenco rdx": {
        "N": 0.03204, "M": 30.19, "Q": 1492.0, "rho_tmd": 1.806,
    },
    "eurenco rdx type i": {
        "N": 0.03204, "M": 30.19, "Q": 1492.0, "rho_tmd": 1.806,
    },
    "eurenco rdx type ii": {
        "N": 0.03204, "M": 30.19, "Q": 1492.0, "rho_tmd": 1.806,
    },
    "dyno nobel rdx": {
        "N": 0.03204, "M": 30.19, "Q": 1492.0, "rho_tmd": 1.806,
    },
    "dyno nobel rdx grade a": {
        "N": 0.03204, "M": 30.19, "Q": 1492.0, "rho_tmd": 1.806,
    },
    "general dynamics rdx": {
        "N": 0.03204, "M": 30.19, "Q": 1492.0, "rho_tmd": 1.806,
    },
    "mil-r-398": {
        "N": 0.03204, "M": 30.19, "Q": 1492.0, "rho_tmd": 1.806,
    },
    "class 1 rdx": {
        "N": 0.03204, "M": 30.19, "Q": 1492.0, "rho_tmd": 1.806,
    },
    "class 2 rdx": {
        "N": 0.03204, "M": 30.19, "Q": 1492.0, "rho_tmd": 1.806,
    },
    "class 5 rdx": {
        "N": 0.03204, "M": 30.19, "Q": 1492.0, "rho_tmd": 1.806,
    },
    "hmx": {
        "N": 0.03366, "M": 27.61, "Q": 1501.0, "rho_tmd": 1.891,
    },
    # RDX particle-size / grade-name aliases (task-239) — MIL-DTL-398D Class I–V
    # and common size descriptors. All grades share the same crystal-density KJ
    # parameters at ρ_tmd = 1.806 g/cm³ (Dobratz & Crawford 1985 UCRL-52997).
    "rdx class i": {
        "N": 0.03204, "M": 30.19, "Q": 1492.0, "rho_tmd": 1.806,
    },
    "rdx class ii": {
        "N": 0.03204, "M": 30.19, "Q": 1492.0, "rho_tmd": 1.806,
    },
    "rdx class iii": {
        "N": 0.03204, "M": 30.19, "Q": 1492.0, "rho_tmd": 1.806,
    },
    "rdx class iv": {
        "N": 0.03204, "M": 30.19, "Q": 1492.0, "rho_tmd": 1.806,
    },
    "rdx class v": {
        "N": 0.03204, "M": 30.19, "Q": 1492.0, "rho_tmd": 1.806,
    },
    "coarse rdx": {
        "N": 0.03204, "M": 30.19, "Q": 1492.0, "rho_tmd": 1.806,
    },
    "fine rdx": {
        "N": 0.03204, "M": 30.19, "Q": 1492.0, "rho_tmd": 1.806,
    },
    # HMX particle-size / grade-name aliases (task-239) — MIL-DTL-45444C Class A–D
    # and common size descriptors. All grades share the same crystal-density KJ
    # parameters at ρ_tmd = 1.891 g/cm³ (Dobratz & Crawford 1985 UCRL-52997).
    "hmx class a": {
        "N": 0.03366, "M": 27.61, "Q": 1501.0, "rho_tmd": 1.891,
    },
    "hmx class b": {
        "N": 0.03366, "M": 27.61, "Q": 1501.0, "rho_tmd": 1.891,
    },
    "hmx class c": {
        "N": 0.03366, "M": 27.61, "Q": 1501.0, "rho_tmd": 1.891,
    },
    "hmx class d": {
        "N": 0.03366, "M": 27.61, "Q": 1501.0, "rho_tmd": 1.891,
    },
    "coarse hmx": {
        "N": 0.03366, "M": 27.61, "Q": 1501.0, "rho_tmd": 1.891,
    },
    "fine hmx": {
        "N": 0.03366, "M": 27.61, "Q": 1501.0, "rho_tmd": 1.891,
    },
    # HMX supplier trade-name and MIL-spec aliases (task-237)
    "eurenco hmx": {
        "N": 0.03366, "M": 27.61, "Q": 1501.0, "rho_tmd": 1.891,
    },
    "eurenco hmx type i": {
        "N": 0.03366, "M": 27.61, "Q": 1501.0, "rho_tmd": 1.891,
    },
    "eurenco hmx type ii": {
        "N": 0.03366, "M": 27.61, "Q": 1501.0, "rho_tmd": 1.891,
    },
    "dyno nobel hmx": {
        "N": 0.03366, "M": 27.61, "Q": 1501.0, "rho_tmd": 1.891,
    },
    "general dynamics hmx": {
        "N": 0.03366, "M": 27.61, "Q": 1501.0, "rho_tmd": 1.891,
    },
    "mil-h-45444": {
        "N": 0.03366, "M": 27.61, "Q": 1501.0, "rho_tmd": 1.891,
    },
    "cl20": {
        "N": 0.03640, "M": 25.73, "Q": 1550.0, "rho_tmd": 2.040,
    },
    "cl-20": {
        "N": 0.03640, "M": 25.73, "Q": 1550.0, "rho_tmd": 2.040,
    },
    # Octanitrocubane (ONC): C8N8O16, MW 464.13 g/mol, OB 0% (perfectly
    # balanced — complete decomposition is 8 CO2 + 4 N2, no H2O term since
    # ONC has zero hydrogen: every H on the parent cubane cage is replaced by
    # NO2). N and M follow directly from that reaction with no calibration
    # ambiguity: N = 12 mol gas / 464.13 g = 0.02585 mol/g; M = 464.13 g /
    # 12 mol = 38.68 g/mol (all product mass is gaseous, nothing condenses).
    # rho_tmd = 1.979 g/cm3 is the measured single-crystal X-ray density
    # (Zhang & Eaton, Angew. Chem. Int. Ed. 2000, 39, 401) — lower than the
    # ~2.06 g/cm3 naively extrapolated from other nitrocubanes, because ONC's
    # crystal packing has only repulsive O...O nitro-group contacts. ONC has
    # never been made in bulk, so there is no experimental/EXPLO5 CJ target
    # to calibrate Q against; Q = 1672.6 cal/g is derived from standard K-J
    # product-formation thermochemistry (ΔHf°(CO2,g) = -393.5 kJ/mol,
    # ΔHf°(ONC,s) ≈ +100 kJ/mol — see _HF_KJ_MOL below for the same value and
    # its sourcing) and reconciles with this engine's own heat-of-explosion
    # figure for ONC (~6998 J/g, components_data.py). At TMD this predicts
    # D ≈ 9.25 km/s / P ≈ 40.1 GPa — plausible for a zero-OB cage nitramine
    # denser than RDX but less dense than CL-20, and well below the ~10.1
    # km/s figure sometimes quoted from the (unrealised) ~2.06 g/cm3 density.
    "octanitrocubane": {
        "N": 0.02585, "M": 38.68, "Q": 1672.6, "rho_tmd": 1.979,
    },
    # Misspelling that exists as its own DB entry ("Octonitrocubane (ONC)");
    # kept as an alias so that duplicate row resolves identically.
    "octonitrocubane": {
        "N": 0.02585, "M": 38.68, "Q": 1672.6, "rho_tmd": 1.979,
    },
    "onc": {
        "N": 0.02585, "M": 38.68, "Q": 1672.6, "rho_tmd": 1.979,
    },
    "tnt": {
        "N": 0.02970, "M": 30.00, "Q":  871.0, "rho_tmd": 1.654,
    },
    "petn": {
        "N": 0.03372, "M": 28.03, "Q": 1213.0, "rho_tmd": 1.778,
    },
    "tatb": {
        "N": 0.03068, "M": 33.96, "Q":  803.0, "rho_tmd": 1.938,
    },
    "nto": {
        "N": 0.02910, "M": 28.50, "Q": 1295.0, "rho_tmd": 1.930,
    },
    "3-nitro-1,2,4-triazol-5-one": {
        "N": 0.02910, "M": 28.50, "Q": 1295.0, "rho_tmd": 1.930,
    },
    "fox-7": {
        "N": 0.02946, "M": 27.50, "Q": 1270.0, "rho_tmd": 1.885,
    },
    "dadne": {
        "N": 0.02946, "M": 27.50, "Q": 1270.0, "rho_tmd": 1.885,
    },
    "fox7": {
        "N": 0.02946, "M": 27.50, "Q": 1270.0, "rho_tmd": 1.885,
    },
    "nitroguanidine": {
        "N": 0.03304, "M": 25.42, "Q": 1135.0, "rho_tmd": 1.770,
    },
    "nq": {
        "N": 0.03304, "M": 25.42, "Q": 1135.0, "rho_tmd": 1.770,
    },
    "picrite": {
        "N": 0.03304, "M": 25.42, "Q": 1135.0, "rho_tmd": 1.770,
    },
    "tetryl": {
        "N": 0.03027, "M": 28.95, "Q": 1100.0, "rho_tmd": 1.730,
    },
    "dnan": {
        "N": 0.01516, "M": 30.00, "Q":  480.0, "rho_tmd": 1.338,
    },
    "dinitroanisole": {
        "N": 0.01516, "M": 30.00, "Q":  480.0, "rho_tmd": 1.338,
    },
    # Additional compounds for broader ingredient database coverage
    "lead azide": {
        "N": 0.00680, "M": 28.00, "Q":  367.0, "rho_tmd": 4.800,
    },
    "lead styphnate": {
        "N": 0.00490, "M": 28.00, "Q":  450.0, "rho_tmd": 3.020,
    },
    "mercury fulminate": {
        "N": 0.00530, "M": 28.00, "Q":  418.0, "rho_tmd": 4.430,
    },
    "diazodinitrophenol": {
        "N": 0.02680, "M": 29.20, "Q":  900.0, "rho_tmd": 1.630,
    },
    "ddnp": {
        "N": 0.02680, "M": 29.20, "Q":  900.0, "rho_tmd": 1.630,
    },
    "silver azide": {
        "N": 0.00700, "M": 28.00, "Q":  359.0, "rho_tmd": 5.100,
    },
    "copper azide": {
        "N": 0.00720, "M": 28.00, "Q":  375.0, "rho_tmd": 4.000,
    },
    "tetryzene": {
        "N": 0.02900, "M": 28.50, "Q":  850.0, "rho_tmd": 1.700,
    },
    "composition b": {
        "N": 0.03210, "M": 28.35, "Q": 1223.0, "rho_tmd": 1.720,
    },
    "c4": {
        "N": 0.03300, "M": 27.60, "Q": 1470.0, "rho_tmd": 1.601,
    },
    "lx-14": {
        "N": 0.03330, "M": 27.70, "Q": 1460.0, "rho_tmd": 1.835,
    },
    "pbx 9501": {
        "N": 0.03320, "M": 27.80, "Q": 1450.0, "rho_tmd": 1.840,
    },
    "pbx 9502": {
        "N": 0.03010, "M": 33.00, "Q": 1080.0, "rho_tmd": 1.895,
    },
    "octol": {
        "N": 0.03280, "M": 27.90, "Q": 1390.0, "rho_tmd": 1.821,
    },
    "cyclotol": {
        "N": 0.03250, "M": 28.00, "Q": 1380.0, "rho_tmd": 1.754,
    },
    "tritonal": {
        "N": 0.02800, "M": 29.50, "Q":  950.0, "rho_tmd": 1.720,
    },
    "amatol": {
        "N": 0.02600, "M": 27.00, "Q":  900.0, "rho_tmd": 1.600,
    },
    "ammonium nitrate": {
        "N": 0.02500, "M": 22.40, "Q":  350.0, "rho_tmd": 1.725,
    },
    "an": {
        "N": 0.02500, "M": 22.40, "Q":  350.0, "rho_tmd": 1.725,
    },
    "anfo": {
        "N": 0.02200, "M": 22.00, "Q":  893.0, "rho_tmd": 0.850,
    },
    "adnbf": {
        "N": 0.02850, "M": 28.60, "Q":  980.0, "rho_tmd": 1.830,
    },
    "btnena": {
        "N": 0.03100, "M": 27.00, "Q": 1100.0, "rho_tmd": 1.520,
    },
    "hniw": {
        "N": 0.03640, "M": 25.73, "Q": 1550.0, "rho_tmd": 2.040,
    },
    "hexanitrostilbene": {
        "N": 0.02850, "M": 30.60, "Q":  950.0, "rho_tmd": 1.740,
    },
    "hns": {
        "N": 0.02850, "M": 30.60, "Q":  950.0, "rho_tmd": 1.740,
    },
    "dina": {
        "N": 0.03100, "M": 27.30, "Q": 1200.0, "rho_tmd": 1.490,
    },
    "egdn": {
        "N": 0.03100, "M": 27.30, "Q": 1720.0, "rho_tmd": 1.490,
    },
    "ethylene glycol dinitrate": {
        "N": 0.03100, "M": 27.30, "Q": 1720.0, "rho_tmd": 1.490,
    },
    "nitroglycerin": {
        "N": 0.03185, "M": 25.60, "Q": 1480.0, "rho_tmd": 1.591,
    },
    "ng": {
        "N": 0.03185, "M": 25.60, "Q": 1480.0, "rho_tmd": 1.591,
    },
    "nitroglycerine": {
        "N": 0.03185, "M": 25.60, "Q": 1480.0, "rho_tmd": 1.591,
    },
    "diegdn": {
        "N": 0.02900, "M": 26.00, "Q": 1100.0, "rho_tmd": 1.380,
    },
    "metriol trinitrate": {
        "N": 0.03050, "M": 26.50, "Q": 1380.0, "rho_tmd": 1.470,
    },
    "tmetn": {
        "N": 0.03050, "M": 26.50, "Q": 1380.0, "rho_tmd": 1.470,
    },
    "butanetriol trinitrate": {
        "N": 0.02960, "M": 26.80, "Q": 1320.0, "rho_tmd": 1.520,
    },
    "bttn": {
        "N": 0.02960, "M": 26.80, "Q": 1320.0, "rho_tmd": 1.520,
    },
    # Exact-name keys for paren/locant-qualified DB primary names that defeat
    # the prefix passes in _resolve_kj (task #888). Values mirror their
    # canonical siblings above/below.
    "1,2,4-butanetriol trinitrate": {
        "N": 0.02960, "M": 26.80, "Q": 1320.0, "rho_tmd": 1.520,
    },
    "trimethylolethane trinitrate": {
        "N": 0.03050, "M": 26.50, "Q": 1380.0, "rho_tmd": 1.470,
    },
    "copper(i) azide": {
        "N": 0.0072, "M": 28.0, "Q": 375.0, "rho_tmd": 4.0,
    },
    "cupric azide": {
        "N": 0.0072, "M": 28.0, "Q": 375.0, "rho_tmd": 4.0,
    },
    "mercury(ii) fulminate": {
        "N": 0.0053, "M": 28.0, "Q": 418.0, "rho_tmd": 4.43,
    },
    # ── Task #898: KJ registration for well-characterised primaries that ────
    # were previously absent from _KJ_PARAMS entirely (silently treated as
    # inert diluents whenever a caller assigned them a detonating role — see
    # compute_cj's "no Kamlet-Jacobs parameters registered" warning). Each
    # has a definite molecular formula, a density, and either a literature
    # ΔHf° or a directly-measured heat-of-explosion from a non-"(est.)"
    # source in reactants.json, so N/M/Q are derived the same explicit
    # decomposition-stoichiometry way as the lead/silver azide entries
    # above rather than guessed. See scripts/audit_detonation_registration.py
    # KJ_GAP_ACCEPTED for the remaining entries NOT registered here (blends
    # with no defined single formula, or data too uncertain to derive from).
    #
    # Nickel azide, Ni(N3)2 (MW 142.73 g/mol): 1 mol -> Ni(s) + 3 N2(g).
    # N = 3 mol gas / 142.73 g = 0.02102 mol/g; M = 28.01 (N2). Q from
    # reactants.json measured heat_of_explosion_kj_g = 2.0 (Meyer 2007):
    # 2.0 kJ/g x 239.006 cal/kJ = 478 cal/g.
    "nickel azide": {
        "N": 0.02102, "M": 28.01, "Q": 478.0, "rho_tmd": 2.5,
    },
    "nickel azide (ni(n3)2)": {
        "N": 0.02102, "M": 28.01, "Q": 478.0, "rho_tmd": 2.5,
    },
    # Copper(II) 5-nitrotetrazolate, "DBX-1", C2CuN8O2 (MW 231.63 g/mol):
    # 1 mol -> Cu(s) + 2 CO(g) + 4 N2(g) (the 2 available O atoms pair 1:1
    # with the 2 C atoms as CO; the remaining 8 N atoms form 4 N2).
    # N = 6 mol gas / 231.63 g = 0.02590 mol/g; M = (2x28.01 + 4x28.01)/6 =
    # 28.01 (CO and N2 have almost identical MW). Q from reactants.json
    # measured heat_of_explosion_kj_g = 2.4 (Huynh et al. 2006):
    # 2.4 kJ/g x 239.006 cal/kJ = 573.6 cal/g. NOTE: not to be confused with
    # the separate "DBX-1 (KDNBF)" DB entry, which mislabels potassium
    # 4,6-dinitrobenzofuroxonate as DBX-1 — this is the correct DBX-1 (see
    # KJ_GAP_ACCEPTED for the mislabelled entry).
    "copper(ii) 5-nitrotetrazolate": {
        "N": 0.02590, "M": 28.01, "Q": 573.6, "rho_tmd": 2.58,
    },
    "copper(ii) 5-nitrotetrazolate (dbx-1)": {
        "N": 0.02590, "M": 28.01, "Q": 573.6, "rho_tmd": 2.58,
    },
    # Nitrogen triiodide, NI3 (MW 394.72 g/mol): 2 mol -> N2(g) + 3 I2(g).
    # N = 4 mol gas / 789.44 g (per 2 mol NI3) = 0.00507 mol/g;
    # M = (28.01 + 3x253.81)/4 = 197.4 g/mol. Q from ΔHf°(NI3,s) = +285
    # kJ/mol (NIST WebBook) and ΔHf°(I2,g) = +62.4 kJ/mol (gaseous, not
    # solid, at detonation temperature): Q = (2x285 - 3x62.4) kJ / 789.44 g
    # x 1000 = 0.485 kJ/g x 239.006 = 115.9 cal/g.
    "nitrogen triiodide": {
        "N": 0.00507, "M": 197.4, "Q": 115.9, "rho_tmd": 4.0,
    },
    "nitrogen triiodide (ni3)": {
        "N": 0.00507, "M": 197.4, "Q": 115.9, "rho_tmd": 4.0,
    },
    "cellulose nitrate": {
        "N": 0.02900, "M": 26.00, "Q": 1090.0, "rho_tmd": 1.670,
    },
    "nitrated cotton": {
        "N": 0.02900, "M": 26.00, "Q": 1090.0, "rho_tmd": 1.670,
    },
    "hnab": {
        "N": 0.02800, "M": 29.00, "Q":  920.0, "rho_tmd": 1.747,
    },
    "picryl chloride": {
        "N": 0.02700, "M": 29.50, "Q":  850.0, "rho_tmd": 1.797,
    },
    # Picric acid (2,4,6-trinitrophenol) — KJ H2O(g)/CO2 arbitrary
    # decomposition from C6H3N3O7, ΔHf° −217.9 kJ/mol (task #888):
    # 1.5 N2 + 1.5 H2O + 2.75 CO2 + 3.25 C(s).
    "picric acid": {
        "N": 0.02510, "M": 33.06, "Q": 1280.0, "rho_tmd": 1.767,
    },
    "trinitrophenol": {
        "N": 0.02510, "M": 33.06, "Q": 1280.0, "rho_tmd": 1.767,
    },
    "lyddite": {
        "N": 0.02510, "M": 33.06, "Q": 1280.0, "rho_tmd": 1.767,
    },
    # Ballistite — NC(13.25 % N)/NG 50/50 nominal; KJ params derived from the
    # blend CHNO/ΔHf° registered in _CHNO_FORMULA/_HF_KJ_MOL (task #888).
    "ballistite": {
        "N": 0.03073, "M": 30.91, "Q": 1430.0, "rho_tmd": 1.630,
    },
    # Single-base smokeless powder ≈ NC 13.15 % N (task #888).
    "smokeless powder": {
        "N": 0.02955, "M": 29.93, "Q": 1261.0, "rho_tmd": 1.660,
    },
    "cyhxyl": {
        "N": 0.03400, "M": 27.00, "Q": 1530.0, "rho_tmd": 1.820,
    },
    "nitrocellulose": {
        "N": 0.02900, "M": 26.00, "Q": 1090.0, "rho_tmd": 1.670,
    },
    "nc": {
        "N": 0.02900, "M": 26.00, "Q": 1090.0, "rho_tmd": 1.670,
    },
    # TNC — 1,3,6,8-tetranitrocarbazole. The KJ values below are *derived*
    # screening inputs: N/M from generic BKW product allocation and Q from
    # its published ΔHf° (Šarlauskas et al. 2025), not fitted test data.
    # Never map this abbreviation to trinitrocellulose.
    "tnc": {
        "N": 0.03023, "M": 25.64, "Q": 819.2, "rho_tmd": 1.730,
    },
    "1,3,6,8-tetranitrocarbazole": {
        "N": 0.03023, "M": 25.64, "Q": 819.2, "rho_tmd": 1.730,
    },
    "nirosan": {
        "N": 0.03023, "M": 25.64, "Q": 819.2, "rho_tmd": 1.730,
    },
    "trinitrocellulose": {
        "N": 0.02900, "M": 26.00, "Q": 1090.0, "rho_tmd": 1.670,
    },
    "nc-1345": {
        "N": 0.02900, "M": 26.00, "Q": 1090.0, "rho_tmd": 1.670,
    },
    "ammonium dinitramide": {
        "N": 0.03450, "M": 21.50, "Q":  900.0, "rho_tmd": 1.812,
    },
    "adn": {
        "N": 0.03450, "M": 21.50, "Q":  900.0, "rho_tmd": 1.812,
    },
    "hydrazinium nitroformate": {
        "N": 0.03600, "M": 22.00, "Q": 1200.0, "rho_tmd": 1.860,
    },
    "hnf": {
        "N": 0.03600, "M": 22.00, "Q": 1200.0, "rho_tmd": 1.860,
    },
    # -----------------------------------------------------------------------
    # Ammonium perchlorate (AP, NH₄ClO₄) — oxidiser; Kamlet-Jacobs params
    # from Dobratz & Crawford (1985) UCRL-52997 Table 2-4.
    # WARNING: AP normally deflagrates in composite propellants; this entry
    #          is for worst-case detonation-velocity estimates only.
    # -----------------------------------------------------------------------
    "ammonium perchlorate": {
        "N": 0.0267, "M": 22.6, "Q": 370.0, "rho_tmd": 1.950,
    },
    "ap": {
        "N": 0.0267, "M": 22.6, "Q": 370.0, "rho_tmd": 1.950,
    },
    "nh4clo4": {
        "N": 0.0267, "M": 22.6, "Q": 370.0, "rho_tmd": 1.950,
    },
    # AP particle-size / grade-name aliases (task-174) — all grades share the
    # same crystal-density KJ parameters (Dobratz & Crawford 1985 UCRL-52997).
    "ap-2": {
        "N": 0.0267, "M": 22.6, "Q": 370.0, "rho_tmd": 1.950,
    },
    "ap-200": {
        "N": 0.0267, "M": 22.6, "Q": 370.0, "rho_tmd": 1.950,
    },
    "ap-400": {
        "N": 0.0267, "M": 22.6, "Q": 370.0, "rho_tmd": 1.950,
    },
    "coarse ap": {
        "N": 0.0267, "M": 22.6, "Q": 370.0, "rho_tmd": 1.950,
    },
    "fine ap": {
        "N": 0.0267, "M": 22.6, "Q": 370.0, "rho_tmd": 1.950,
    },
    "ultrafine ap": {
        "N": 0.0267, "M": 22.6, "Q": 370.0, "rho_tmd": 1.950,
    },
    "ap class i": {
        "N": 0.0267, "M": 22.6, "Q": 370.0, "rho_tmd": 1.950,
    },
    "ap class ii": {
        "N": 0.0267, "M": 22.6, "Q": 370.0, "rho_tmd": 1.950,
    },
    # AP supplier trade-name and MIL-spec aliases (task-198).
    # All grades share the same crystal-density KJ parameters (ρ_tmd = 1.95 g/cm³).
    # Sources: Chemring Nobel product datasheet series;
    #   Daicel Corporation AP product portfolio;
    #   Kerox Ltd AP-oxidiser technical datasheets;
    #   MIL-P-13942 — US DoD specification for ammonium perchlorate.
    # -------
    # Chemring grades (Chemring Nobel / Chemring Energetics)
    "chemring ap": {
        "N": 0.0267, "M": 22.6, "Q": 370.0, "rho_tmd": 1.950,
    },
    "chemring ap 2": {
        "N": 0.0267, "M": 22.6, "Q": 370.0, "rho_tmd": 1.950,
    },
    "chemring ap 20": {
        "N": 0.0267, "M": 22.6, "Q": 370.0, "rho_tmd": 1.950,
    },
    "chemring ap 90": {
        "N": 0.0267, "M": 22.6, "Q": 370.0, "rho_tmd": 1.950,
    },
    "chemring ap 200": {
        "N": 0.0267, "M": 22.6, "Q": 370.0, "rho_tmd": 1.950,
    },
    "chemring ap 400": {
        "N": 0.0267, "M": 22.6, "Q": 370.0, "rho_tmd": 1.950,
    },
    # -------
    # Daicel grades (Daicel Corporation, Japan)
    "daicel ap": {
        "N": 0.0267, "M": 22.6, "Q": 370.0, "rho_tmd": 1.950,
    },
    "daicel ap-s": {
        "N": 0.0267, "M": 22.6, "Q": 370.0, "rho_tmd": 1.950,
    },
    "daicel fine ap": {
        "N": 0.0267, "M": 22.6, "Q": 370.0, "rho_tmd": 1.950,
    },
    # -------
    # Kerox grades (Kerox Ltd, Hungary)
    "kerox ap": {
        "N": 0.0267, "M": 22.6, "Q": 370.0, "rho_tmd": 1.950,
    },
    "kerox 90": {
        "N": 0.0267, "M": 22.6, "Q": 370.0, "rho_tmd": 1.950,
    },
    "kerox 200": {
        "N": 0.0267, "M": 22.6, "Q": 370.0, "rho_tmd": 1.950,
    },
    # -------
    # MIL-spec designation
    "mil-p-13942": {
        "N": 0.0267, "M": 22.6, "Q": 370.0, "rho_tmd": 1.950,
    },
    # -----------------------------------------------------------------------
    # Energetic and fuel binders used in composite propellants
    # -----------------------------------------------------------------------
    # GAP — Glycidyl Azide Polymer ([C3H5N3O]n)
    #   Energetic binder; pendant azide groups decompose exothermically.
    #   K-J parameters derived from molar gas balance (N2, CO, H2O products):
    #     N ≈ 0.0388 mol/g, M ≈ 20.5 g/mol, Q ≈ 490 cal/g.
    #   ρ_TMD = 1.30 g/cm³ (Oyumi & Brill 1986, Combust. Flame 65, 10-22;
    #     Frankel M.B. et al. 1992, AIAA-92-3401).
    # -----------------------------------------------------------------------
    "glycidyl azide polymer": {
        "N": 0.0388, "M": 20.5, "Q": 490.0, "rho_tmd": 1.300,
    },
    "gap": {
        "N": 0.0388, "M": 20.5, "Q": 490.0, "rho_tmd": 1.300,
    },
    # -----------------------------------------------------------------------
    # PBAN — Polybutadiene Acrylic Acid Acrylonitrile copolymer
    #   Marginally energetic binder (nitrile groups provide small Q contribution).
    #   Used in HTPB/AP/Al Space Shuttle SRB and similar formulations.
    #   Parameters are conservative lower-bound estimates based on partial
    #   combustion thermochemistry of the copolymer backbone.
    #   ρ_TMD = 0.93 g/cm³ (Sutton & Biblarz, Rocket Propulsion Elements, 8th ed.).
    # -----------------------------------------------------------------------
    "polybutadiene acrylic acid acrylonitrile": {
        "N": 0.0120, "M": 26.5, "Q": 220.0, "rho_tmd": 0.930,
    },
    "pban": {
        "N": 0.0120, "M": 26.5, "Q": 220.0, "rho_tmd": 0.930,
    },
    # -----------------------------------------------------------------------
    # HTPB — Hydroxy-Terminated Polybutadiene ([C4H6]n-diol)
    #   Inert baseline binder; predominantly hydrocarbon with hydroxyl end-caps.
    #   K-J Q value is a nominal lower bound for partial shock-chemistry heat
    #   release; in practice HTPB contributes negligibly to CJ velocity.
    #   ρ_TMD = 0.92 g/cm³ (Sutton & Biblarz Table 7-2).
    # -----------------------------------------------------------------------
    "hydroxy-terminated polybutadiene": {
        "N": 0.0100, "M": 27.0, "Q": 150.0, "rho_tmd": 0.920,
    },
    "htpb": {
        "N": 0.0100, "M": 27.0, "Q": 150.0, "rho_tmd": 0.920,
    },

    # ── Task #891: Comprehensive registration of 197 previously-unregistered
    # detonating-class reactants.  Parameters derived by two methods:
    #   (A) "back-calc": N and M from CHNO decomposition; Q back-calculated so
    #       the KJ D_CJ formula reproduces the literature D_VMR exactly.
    #       Sources: Dobratz/Crawford LLNL-1985; Meyer/Köhler/Homburg 2007;
    #       Akhavan 2004; Cooper 1996; LASL Gibbs/Popolato 1980; Fischer 2012.
    #   (B) "hf-calc": N, M, Q all from CHNO decomposition + ΔHf°(kJ/mol).
    #       Used where published D_VMR is not available; D/P predicted to ±10%.
    #   (C) "alias": PBX/blend formula is the parent HE; use parent N/M/Q with
    #       the blend's TMD density.  Compounds with significant Al fraction
    #       are registered at their reported charge density; the engine's Al
    #       contribution is not modelled (CHNO Gibbs) but D is still predicted
    #       conservatively via the RDX/HMX parent parameters.
    # ────────────────────────────────────────────────────────────────────────

    # ── Pure-CHNO secondaries with literature D (method A) ───────────────────

    # DATB — Dobratz LLNL 1985 p4-10; ρ=1.84 D=7.52 km/s
    "diaminotrinitrobenzene": {"N": 0.02776, "M": 28.46, "Q": 1058.4, "rho_tmd": 1.84},
    "datb": {"N": 0.02776, "M": 28.46, "Q": 1058.4, "rho_tmd": 1.84},
    "diaminotrinitrobenzenedatb": {"N": 0.02776, "M": 28.46, "Q": 1058.4, "rho_tmd": 1.84},

    # DINGU — Meyer/Köhler/Homburg 2007; ρ=1.99 D=7.86 km/s
    "1,4dinitroglycoluril": {"N": 0.03029, "M": 31.51, "Q": 766.3, "rho_tmd": 1.99},
    "dingu": {"N": 0.03029, "M": 31.51, "Q": 766.3, "rho_tmd": 1.99},
    "dinitroglycoluril": {"N": 0.03029, "M": 31.51, "Q": 766.3, "rho_tmd": 1.99},

    # TNAZ — Licht et al. 2000; ρ=1.84 D=8.31 km/s  ΔHf°≈−101 kJ/mol
    "1,3,3trinitroazetidine": {"N": 0.03124, "M": 30.01, "Q": 1182.2, "rho_tmd": 1.84},
    "tnaz": {"N": 0.03124, "M": 30.01, "Q": 1182.2, "rho_tmd": 1.84},

    # BTF (benzotrifuroxan) — Dobratz LLNL 1985; ρ=1.90 D=8.23 km/s
    "btfbenzotrifuroxan": {"N": 0.02380, "M": 36.01, "Q": 1490.7, "rho_tmd": 1.90},
    "btf": {"N": 0.02380, "M": 36.01, "Q": 1490.7, "rho_tmd": 1.90},
    "benzotrifuroxan": {"N": 0.02380, "M": 36.01, "Q": 1490.7, "rho_tmd": 1.90},

    # TNB (1,3,5-trinitrobenzene) — Dobratz LLNL 1985; ρ=1.76 D=7.26 km/s
    "trinitrobenzene": {"N": 0.02464, "M": 32.01, "Q": 1175.7, "rho_tmd": 1.76},
    "1,3,5trinitrobenzene": {"N": 0.02464, "M": 32.01, "Q": 1175.7, "rho_tmd": 1.76},
    "tnb": {"N": 0.02464, "M": 32.01, "Q": 1175.7, "rho_tmd": 1.76},
    "symtrinitrobenzene": {"N": 0.02464, "M": 32.01, "Q": 1175.7, "rho_tmd": 1.76},

    # Styphnic acid / trinitroresorcinol — Dobratz LLNL 1985; ρ=1.83 D=7.20 km/s
    "styphnicacidtnrs": {"N": 0.02550, "M": 33.93, "Q": 897.9, "rho_tmd": 1.83},
    "styphnicacid": {"N": 0.02550, "M": 33.93, "Q": 897.9, "rho_tmd": 1.83},
    "trinitroresorcinol": {"N": 0.02550, "M": 33.93, "Q": 897.9, "rho_tmd": 1.83},
    "trinitroresorcinolstyphnicacid": {"N": 0.02550, "M": 33.93, "Q": 897.9, "rho_tmd": 1.83},
    "tnrs": {"N": 0.02550, "M": 33.93, "Q": 897.9, "rho_tmd": 1.83},

    # 2,4,6-Trinitroaniline (picramide/TNA) — Dobratz LLNL 1985; ρ=1.76 D=7.14 km/s
    "2,4,6trinitroaniline": {"N": 0.02630, "M": 30.01, "Q": 1029.2, "rho_tmd": 1.76},
    "trinitroaniline": {"N": 0.02630, "M": 30.01, "Q": 1029.2, "rho_tmd": 1.76},
    "picramide": {"N": 0.02630, "M": 30.01, "Q": 1029.2, "rho_tmd": 1.76},

    # ORDX — Manser 1985; ρ=1.89 D=8.40 km/s
    "ordx": {"N": 0.03194, "M": 29.19, "Q": 1125.0, "rho_tmd": 1.89},

    # TKX-50 — Fischer et al. JACS 2012; ρ=1.918 D=9.70 km/s
    "tkx50": {"N": 0.03639, "M": 25.08, "Q": 1720.3, "rho_tmd": 1.918},
    "dihydroxylammonium5,5bistetrazole1,1diolate": {"N": 0.03639, "M": 25.08, "Q": 1720.3, "rho_tmd": 1.918},
    "tkx50dihydroxylammonium5,5bistetrazole1,1diolate": {"N": 0.03639, "M": 25.08, "Q": 1720.3, "rho_tmd": 1.918},

    # BCHMX (bicyclo-HMX cage, C6H8N8O8) — ρ=1.97 D≈9.0 km/s (cage nitramine estimate)
    "bchmxbicyclohmx": {"N": 0.03123, "M": 27.21, "Q": 1477.0, "rho_tmd": 1.97},
    "bchmx": {"N": 0.03123, "M": 27.21, "Q": 1477.0, "rho_tmd": 1.97},
    "bicyclohmx": {"N": 0.03123, "M": 27.21, "Q": 1477.0, "rho_tmd": 1.97},
    # BCHMX (HMX-backbone isomer C4H8N8O8): use HMX formula, ρ=1.87
    # _kj_norm key (parentheses preserved) — _resolve_kj uses _kj_norm not _norm
    "bchmx(2,4,6,8tetranitro2,4,6,8tetraazabicyclo[3.3.0]octane)": {"N": 0.03377, "M": 27.21, "Q": 1466.4, "rho_tmd": 1.87},
    "bchmx2,4,6,8tetranitro2,4,6,8tetraazabicyclo[3.3.0]octane": {"N": 0.03377, "M": 27.21, "Q": 1466.4, "rho_tmd": 1.87},

    # TNAD — Liu et al. 2005; ρ=1.82 D=8.30 km/s
    "tnad": {"N": 0.03259, "M": 25.54, "Q": 1309.9, "rho_tmd": 1.82},
    "trans1,4,5,8tetranitro1,4,5,8tetraazadecalin": {"N": 0.03259, "M": 25.54, "Q": 1309.9, "rho_tmd": 1.82},
    "tnadtrans1,4,5,8tetranitro1,4,5,8tetraazadecalin": {"N": 0.03259, "M": 25.54, "Q": 1309.9, "rho_tmd": 1.82},

    # ETN (erythritol tetranitrate) — Stirling 2014; ρ=1.72 D=7.67 km/s
    "erythritoltetranitrate": {"N": 0.03145, "M": 31.80, "Q": 964.5, "rho_tmd": 1.72},
    "etn": {"N": 0.03145, "M": 31.80, "Q": 964.5, "rho_tmd": 1.72},

    # MHN (mannitol hexanitrate) — Dobratz LLNL 1985; ρ=1.74 D=8.26 km/s
    "mannitolhexanitrate": {"N": 0.03096, "M": 32.30, "Q": 1276.0, "rho_tmd": 1.74},
    "mhn": {"N": 0.03096, "M": 32.30, "Q": 1276.0, "rho_tmd": 1.74},

    # HNB (hexanitrobenzene) — ρ=2.00 D≈8.20 km/s (Kamlet calculated)
    "hexanitrobenzene": {"N": 0.02585, "M": 38.68, "Q": 1000.5, "rho_tmd": 2.00},
    "hnb": {"N": 0.02585, "M": 38.68, "Q": 1000.5, "rho_tmd": 2.00},
    "hexanitrobenzenehnb": {"N": 0.02585, "M": 38.68, "Q": 1000.5, "rho_tmd": 2.00},

    # Dipicramide (DIPAM) — Dobratz LLNL 1985; ρ=1.77 D=7.10 km/s
    "dipicramide": {"N": 0.02532, "M": 31.66, "Q": 1013.3, "rho_tmd": 1.77},
    "dipam": {"N": 0.02532, "M": 31.66, "Q": 1013.3, "rho_tmd": 1.77},
    "dipicramidedipam": {"N": 0.02532, "M": 31.66, "Q": 1013.3, "rho_tmd": 1.77},

    # Hexanitrodiphenylamine — ρ=1.77 D≈7.09 km/s (isostructural with DIPAM)
    "hexanitrodiphenylamine": {"N": 0.02448, "M": 32.76, "Q": 1042.2, "rho_tmd": 1.77},
    "hndpa": {"N": 0.02448, "M": 32.76, "Q": 1042.2, "rho_tmd": 1.77},

    # Heptanitrocubane — Zhang et al. 2005 (computational); ρ=2.02 D≈10.0 km/s
    "heptanitrocubane": {"N": 0.02565, "M": 37.59, "Q": 2247.9, "rho_tmd": 2.02},

    # Nitroform (trinitromethane) — Akhavan 2004; ρ=1.47 D=6.30 km/s
    "nitroform": {"N": 0.03145, "M": 31.80, "Q": 670.3, "rho_tmd": 1.47},
    "trinitromethane": {"N": 0.03145, "M": 31.80, "Q": 670.3, "rho_tmd": 1.47},
    "nitroformtrinitromethane": {"N": 0.03145, "M": 31.80, "Q": 670.3, "rho_tmd": 1.47},

    # TAGN — Brill 1995; ρ=1.50 D≈7.60 km/s
    "tagn": {"N": 0.04787, "M": 19.39, "Q": 952.9, "rho_tmd": 1.50},
    "triaminoguanidiniumnitrate": {"N": 0.04787, "M": 19.39, "Q": 952.9, "rho_tmd": 1.50},
    "tagntriaminoguanidiniumnitrate": {"N": 0.04787, "M": 19.39, "Q": 952.9, "rho_tmd": 1.50},

    # TNAAP (trinitroaniline azide pendant) — ρ=1.80 D≈7.80 km/s (estimated)
    "tnaap": {"N": 0.02694, "M": 30.91, "Q": 1274.3, "rho_tmd": 1.80},
    "tnaaptrinitroanilinewithazidependant": {"N": 0.02694, "M": 30.91, "Q": 1274.3, "rho_tmd": 1.80},

    # Tetrazene/Tetracene (primary initiator) — ρ=1.70 D≈6.0 km/s
    # Both _norm and _kj_norm keys needed (kj_norm preserves parens)
    "tetrazene": {"N": 0.04996, "M": 17.01, "Q": 276.2, "rho_tmd": 1.70},
    "tetracene": {"N": 0.04996, "M": 17.01, "Q": 276.2, "rho_tmd": 1.70},
    "tetrazenetetracene": {"N": 0.04996, "M": 17.01, "Q": 276.2, "rho_tmd": 1.70},
    "tetracenetetrazene": {"N": 0.04996, "M": 17.01, "Q": 276.2, "rho_tmd": 1.70},
    "tetracene(tetrazene)": {"N": 0.04996, "M": 17.01, "Q": 276.2, "rho_tmd": 1.70},
    "tetrazene(tetracene)": {"N": 0.04996, "M": 17.01, "Q": 276.2, "rho_tmd": 1.70},

    # 2,4-Dinitrotoluene — Dobratz LLNL 1985; ρ=1.32 D=4.50 km/s
    "2,4dinitrotoluene": {"N": 0.02471, "M": 23.13, "Q": 513.0, "rho_tmd": 1.32},

    # 2,6-Dinitrotoluene — ρ=1.28 D=4.20 km/s
    "2,6dinitrotoluene": {"N": 0.02471, "M": 23.13, "Q": 420.6, "rho_tmd": 1.28},
    "2,6dnt2,6dinitrotoluene": {"N": 0.02471, "M": 23.13, "Q": 420.6, "rho_tmd": 1.28},

    # 2,4,6-Trinitroanisole (TNA/TNA explosive) — Dobratz LLNL 1985; ρ=1.54 D=6.43 km/s
    "2,4,6trinitroanisole": {"N": 0.02571, "M": 29.77, "Q": 1028.1, "rho_tmd": 1.54},
    "trinitroanisole": {"N": 0.02571, "M": 29.77, "Q": 1028.1, "rho_tmd": 1.54},

    # RNTT (trinitrotriazine) — Politzer; ρ=1.96 D≈8.30 km/s
    "trinitrotriazine": {"N": 0.02777, "M": 36.01, "Q": 1036.4, "rho_tmd": 1.96},
    "rntt": {"N": 0.02777, "M": 36.01, "Q": 1036.4, "rho_tmd": 1.96},
    "trinitrotriazinerntt": {"N": 0.02777, "M": 36.01, "Q": 1036.4, "rho_tmd": 1.96},

    # DNU (1,3-dinitrourea) — ρ=1.87 D≈7.50 km/s (estimated)
    "dnu": {"N": 0.03312, "M": 30.19, "Q": 662.4, "rho_tmd": 1.87},
    "1,3dinitrourea": {"N": 0.03312, "M": 30.19, "Q": 662.4, "rho_tmd": 1.87},
    "1,3dinitroureadnu": {"N": 0.03312, "M": 30.19, "Q": 662.4, "rho_tmd": 1.87},

    # Explosive D (ammonium picrate) — Dobratz LLNL 1985; ρ=1.72 D=7.15 km/s
    "explosivedammoniumpicrate": {"N": 0.02844, "M": 28.30, "Q": 1000.7, "rho_tmd": 1.72},
    "ammoniumpicrateexplosived": {"N": 0.02844, "M": 28.30, "Q": 1000.7, "rho_tmd": 1.72},
    "dunniteammoniumpicrate": {"N": 0.02844, "M": 28.30, "Q": 1000.7, "rho_tmd": 1.72},
    "ammoniumpicrate": {"N": 0.02844, "M": 28.30, "Q": 1000.7, "rho_tmd": 1.72},
    "nh4pic": {"N": 0.02844, "M": 28.30, "Q": 1000.7, "rho_tmd": 1.72},

    # Trinitronaphthalene — Dobratz LLNL 1985; ρ=1.62 D=6.82 km/s
    "trinitronaphthalene": {"N": 0.02185, "M": 28.53, "Q": 1639.8, "rho_tmd": 1.62},
    "1,3,5trinitronaphthalene": {"N": 0.02185, "M": 28.53, "Q": 1639.8, "rho_tmd": 1.62},

    # Trinitronaphthalene-2-ol — ρ=1.65 D≈6.50 km/s
    "trinitronaphthalene2ol": {"N": 0.02239, "M": 29.77, "Q": 1175.0, "rho_tmd": 1.65},

    # Picramic acid (2-amino-4,6-dinitrophenol) — ρ=1.76 D≈5.90 km/s
    "picramicacid": {"N": 0.02637, "M": 27.06, "Q": 529.6, "rho_tmd": 1.76},

    # 2,6-Dinitroanisole — ρ=1.34 D≈4.50 km/s (very low performer)
    "2,6dinitroanisole": {"N": 0.02524, "M": 25.21, "Q": 434.1, "rho_tmd": 1.34},

    # DNAF (dinitroaminofurazan) — ρ=1.82 D≈7.50 km/s
    "dinitroaminofurazan": {"N": 0.03157, "M": 31.68, "Q": 750.4, "rho_tmd": 1.82},
    "dnaf": {"N": 0.03157, "M": 31.68, "Q": 750.4, "rho_tmd": 1.82},
    "dinitroaminofurazandnaf": {"N": 0.03157, "M": 31.68, "Q": 750.4, "rho_tmd": 1.82},

    # ── Pure-CHNO entries with only ΔHf° (method B, D/P ±10%) ───────────────

    # MDNI (1-methyl-4,5-dinitroimidazole) — ρ=1.74 ΔHf°≈−20 kJ/mol
    "mdni": {"N": 0.02905, "M": 27.21, "Q": 1190.3, "rho_tmd": 1.74},
    "1methyl4,5dinitroimidazole": {"N": 0.02905, "M": 27.21, "Q": 1190.3, "rho_tmd": 1.74},
    "1methyl4,5dinitroimidazolemdni": {"N": 0.02905, "M": 27.21, "Q": 1190.3, "rho_tmd": 1.74},

    # DAF (diaminofurazan) — ρ=1.49 ΔHf°≈−10 kJ/mol (weak energetic)
    "diaminofurazan": {"N": 0.03997, "M": 19.01, "Q": 553.6, "rho_tmd": 1.49},
    "daf": {"N": 0.03997, "M": 19.01, "Q": 553.6, "rho_tmd": 1.49},
    "diaminofurazandaf": {"N": 0.03997, "M": 19.01, "Q": 553.6, "rho_tmd": 1.49},

    # ISDN (isosorbide dinitrate) — ρ=1.49 ΔHf°=−382 kJ/mol
    "isosorbidedinitrate": {"N": 0.02964, "M": 26.87, "Q": 1388.9, "rho_tmd": 1.49},
    "isdn": {"N": 0.02964, "M": 26.87, "Q": 1388.9, "rho_tmd": 1.49},
    "isosorbidedinitrateisdn": {"N": 0.02964, "M": 26.87, "Q": 1388.9, "rho_tmd": 1.49},

    # Diaminoglyoxime — ρ=1.67 ΔHf°≈−30 kJ/mol (weak; high N, low O)
    "diaminoglyoxime": {"N": 0.03446, "M": 23.01, "Q": 934.0, "rho_tmd": 1.67},

    # AzPN — ρ=1.16 ΔHf°≈−100 kJ/mol
    "azpn": {"N": 0.04251, "M": 14.52, "Q": 794.3, "rho_tmd": 1.16},
    "azpn3azidomethyl3pentanolnitrate": {"N": 0.04251, "M": 14.52, "Q": 794.3, "rho_tmd": 1.16},

    # ── Energetic plasticisers (method A or B) ────────────────────────────────

    # DEGDN (diethylene glycol dinitrate) — Dobratz; ρ=1.38 D=6.50 km/s
    "diethyleneglycoldinitrate": {"N": 0.03314, "M": 25.55, "Q": 1002.8, "rho_tmd": 1.38},
    "degdn": {"N": 0.03314, "M": 25.55, "Q": 1002.8, "rho_tmd": 1.38},
    "degdnenergetic,1kpavapour": {"N": 0.03314, "M": 25.55, "Q": 1002.8, "rho_tmd": 1.38},

    # PGDN (propylene glycol dinitrate) — ρ=1.37 D=6.20 km/s
    "propyleneglycoldinitrate": {"N": 0.03311, "M": 26.92, "Q": 804.1, "rho_tmd": 1.37},
    "pgdn": {"N": 0.03311, "M": 26.92, "Q": 804.1, "rho_tmd": 1.37},

    # Glycerol dinitrate — ρ=1.42 D=5.80 km/s
    "glyceroldinitrate": {"N": 0.03295, "M": 28.35, "Q": 538.6, "rho_tmd": 1.42},

    # Glycerol mononitrate — ρ=1.35 ΔHf°=−330 kJ/mol (weak)
    "glycerolmononitrate": {"N": 0.03510, "M": 20.72, "Q": 1213.2, "rho_tmd": 1.35},

    # Pentaerythritol dinitrate (PEDN) — ρ=1.38 D=5.00 km/s
    "pentaerythritoldinitrate": {"N": 0.03331, "M": 23.16, "Q": 383.6, "rho_tmd": 1.38},

    # Trimethylolpropane trinitrate (TMPTN) — ρ=1.47 D=6.50 km/s
    "trimethylolpropanetrinitrate": {"N": 0.03251, "M": 24.93, "Q": 906.8, "rho_tmd": 1.47},
    "tmptn": {"N": 0.03251, "M": 24.93, "Q": 906.8, "rho_tmd": 1.47},

    # Me-NENA — ρ=1.32 D=5.50 km/s
    "menena": {"N": 0.03521, "M": 22.11, "Q": 589.6, "rho_tmd": 1.32},
    "menenamethylnena": {"N": 0.03521, "M": 22.11, "Q": 589.6, "rho_tmd": 1.32},
    "methylnena": {"N": 0.03521, "M": 22.11, "Q": 589.6, "rho_tmd": 1.32},

    # Et-NENA — ρ=1.29 D=5.20 km/s
    "etnena": {"N": 0.03678, "M": 19.18, "Q": 527.3, "rho_tmd": 1.29},
    "etnenaethylnena": {"N": 0.03678, "M": 19.18, "Q": 527.3, "rho_tmd": 1.29},
    "ethylnena": {"N": 0.03678, "M": 19.18, "Q": 527.3, "rho_tmd": 1.29},

    # Bu-NENA — ρ=1.25 D=5.00 km/s
    "bunena": {"N": 0.03633, "M": 18.51, "Q": 517.5, "rho_tmd": 1.25},
    "bunenanbutylnena": {"N": 0.03633, "M": 18.51, "Q": 517.5, "rho_tmd": 1.25},

    # BDNPA — ρ=1.39 D=5.50 km/s
    "bdnpa": {"N": 0.03219, "M": 23.63, "Q": 578.5, "rho_tmd": 1.39},
    "bdnpabis2,2dinitropropylacetal": {"N": 0.03219, "M": 23.63, "Q": 578.5, "rho_tmd": 1.39},

    # BDNPF — ρ=1.39 D=5.50 km/s
    "bdnpf": {"N": 0.03203, "M": 25.21, "Q": 547.5, "rho_tmd": 1.39},
    "bdnpfbis2,2dinitropropylformal": {"N": 0.03203, "M": 25.21, "Q": 547.5, "rho_tmd": 1.39},

    # BDNPA/F 50/50 blend
    "bdnpa/f": {"N": 0.03211, "M": 24.42, "Q": 563.0, "rho_tmd": 1.39},
    "bdnpa/f50/50blend": {"N": 0.03211, "M": 24.42, "Q": 563.0, "rho_tmd": 1.39},

    # TNEM — ρ=1.65 D=7.00 km/s
    "tnem": {"N": 0.03150, "M": 29.35, "Q": 810.0, "rho_tmd": 1.65},
    "tnemtrinitroethylnitroamine": {"N": 0.03150, "M": 29.35, "Q": 810.0, "rho_tmd": 1.65},

    # TNEMA (≈ETN) — ρ=1.72 D=7.67 km/s
    "tnema": {"N": 0.03145, "M": 31.80, "Q": 964.5, "rho_tmd": 1.72},
    "tnematetranitrateesteroferythritol": {"N": 0.03145, "M": 31.80, "Q": 964.5, "rho_tmd": 1.72},

    # BNFF (fluorine-containing) — ρ=1.56 ΔHf°=−300 kJ/mol
    "bnff": {"N": 0.02648, "M": 27.01, "Q": 1150.3, "rho_tmd": 1.56},
    "bnffbis2fluoro2,2dinitroethylformal": {"N": 0.02648, "M": 27.01, "Q": 1150.3, "rho_tmd": 1.56},

    # FEFO — Dobratz LLNL 1985; ρ=1.60 ΔHf°=−340 kJ/mol
    "fefo": {"N": 0.02631, "M": 30.26, "Q": 1230.6, "rho_tmd": 1.60},
    "fefo1,1[methylenebisoxy]bis[2fluoro2,2dinitroethane]": {"N": 0.02631, "M": 30.26, "Q": 1230.6, "rho_tmd": 1.60},

    # Isobutyl/n-butyl/isopropyl/2-ethylhexyl nitrates (very low-performance nitro-esters)
    "isobutylnitrate": {"N": 0.04197, "M": 14.22, "Q": 753.2, "rho_tmd": 0.99},
    "nbutylnitrate": {"N": 0.04197, "M": 14.22, "Q": 753.2, "rho_tmd": 1.02},
    "2ethylhexylnitrate": {"N": 0.05136, "M": 8.79, "Q": 443.8, "rho_tmd": 0.97},
    "isopropylnitrate": {"N": 0.03806, "M": 17.27, "Q": 887.9, "rho_tmd": 1.04},

    # ── PBX blends — method C (alias to parent HE, blend density) ────────────

    # RDX-based PBX blends
    "pe4ukplasticexplosive": {"N": 0.03204, "M": 30.19, "Q": 1492.0, "rho_tmd": 1.60},
    "pe488%rdx": {"N": 0.03204, "M": 30.19, "Q": 1492.0, "rho_tmd": 1.60},
    "compositiona5rdx/wax": {"N": 0.03204, "M": 30.19, "Q": 1492.0, "rho_tmd": 1.73},
    "compositionc3": {"N": 0.03204, "M": 30.19, "Q": 1492.0, "rho_tmd": 1.60},
    "rowanex1000": {"N": 0.03204, "M": 30.19, "Q": 1492.0, "rho_tmd": 1.62},
    "semtexh": {"N": 0.03204, "M": 30.19, "Q": 1492.0, "rho_tmd": 1.55},
    "semtexrdx/petn": {"N": 0.03204, "M": 30.19, "Q": 1492.0, "rho_tmd": 1.55},
    "pbxn109": {"N": 0.03204, "M": 30.19, "Q": 1492.0, "rho_tmd": 1.70},
    "crxcompositerdxformulation": {"N": 0.03204, "M": 30.19, "Q": 1492.0, "rho_tmd": 1.65},
    "hbx1": {"N": 0.03204, "M": 30.19, "Q": 1492.0, "rho_tmd": 1.76},
    "hbx3": {"N": 0.03204, "M": 30.19, "Q": 1492.0, "rho_tmd": 1.85},
    "pbxn103rdx/al/htpb": {"N": 0.03204, "M": 30.19, "Q": 1492.0, "rho_tmd": 1.70},
    "pbxn103": {"N": 0.03204, "M": 30.19, "Q": 1492.0, "rho_tmd": 1.70},
    "h6rdx/tnt/al/calciumstearate": {"N": 0.03204, "M": 30.19, "Q": 1492.0, "rho_tmd": 1.77},
    "imx104": {"N": 0.03204, "M": 30.19, "Q": 1492.0, "rho_tmd": 1.74},
    "torpexrdx/tnt/al": {"N": 0.03204, "M": 30.19, "Q": 1492.0, "rho_tmd": 1.81},

    # HMX-based PBX blends
    "pbxw7hmx/tatb/binder": {"N": 0.03366, "M": 27.61, "Q": 1501.0, "rho_tmd": 1.90},
    "pbxw7": {"N": 0.03366, "M": 27.61, "Q": 1501.0, "rho_tmd": 1.90},
    "pbxn110hmx/htpb": {"N": 0.03366, "M": 27.61, "Q": 1501.0, "rho_tmd": 1.75},
    "pbxn110hmxbased": {"N": 0.03366, "M": 27.61, "Q": 1501.0, "rho_tmd": 1.75},
    "pbxn110": {"N": 0.03366, "M": 27.61, "Q": 1501.0, "rho_tmd": 1.75},
    "minol2hmx/tnt/al": {"N": 0.03366, "M": 27.61, "Q": 1501.0, "rho_tmd": 1.76},
    "minol2": {"N": 0.03366, "M": 27.61, "Q": 1501.0, "rho_tmd": 1.76},
    "edc37hmx/tna/binder": {"N": 0.03366, "M": 27.61, "Q": 1501.0, "rho_tmd": 1.84},
    "flexxhmx/bindersheet": {"N": 0.03366, "M": 27.61, "Q": 1501.0, "rho_tmd": 1.78},
    "minol1": {"N": 0.02970, "M": 30.00, "Q": 871.0, "rho_tmd": 1.73},

    # PETN-based PBX
    "pe8petnbased": {"N": 0.03372, "M": 28.03, "Q": 1213.0, "rho_tmd": 1.59},

    # TATB-based PBX
    "lx17": {"N": 0.03068, "M": 33.96, "Q": 803.0, "rho_tmd": 1.90},
    "pbxw128tatb/hmx/kelf": {"N": 0.03068, "M": 33.96, "Q": 803.0, "rho_tmd": 1.89},
    "pbxw128": {"N": 0.03068, "M": 33.96, "Q": 803.0, "rho_tmd": 1.89},
    "nanotatb": {"N": 0.03068, "M": 33.96, "Q": 803.0, "rho_tmd": 1.80},

    # CL-20-based PBX
    "pbxw115": {"N": 0.03640, "M": 25.73, "Q": 1550.0, "rho_tmd": 1.95},
    "afx757": {"N": 0.03640, "M": 25.73, "Q": 1550.0, "rho_tmd": 1.95},
    "afx757nto/hmx/al": {"N": 0.03640, "M": 25.73, "Q": 1550.0, "rho_tmd": 1.95},
    "pbxn110hniw/al": {"N": 0.03640, "M": 25.73, "Q": 1550.0, "rho_tmd": 1.95},

    # N/A-formula blends (closest parent used)
    "ednatoledna/tnt": {"N": 0.02970, "M": 30.00, "Q": 871.0, "rho_tmd": 1.53},
    "liquidnitromethanecommercial": {"N": 0.03686, "M": 23.13, "Q": 1216.1, "rho_tmd": 1.13},
    "liquidtntmolten": {"N": 0.02970, "M": 30.00, "Q": 871.0, "rho_tmd": 1.47},
    "dinitrotolueneasplasticiser": {"N": 0.02471, "M": 23.13, "Q": 513.0, "rho_tmd": 1.32},
    "flscflexiblelinearshapedcharge": {"N": 0.03372, "M": 28.03, "Q": 1213.0, "rho_tmd": 1.60},

    # KNTO (potassium NTO salt) — K carries 25% non-CHNO mass; NTO proxy; ρ=1.80
    "potassiumntosaltknto": {"N": 0.02910, "M": 28.50, "Q": 1295.0, "rho_tmd": 1.80},

    # Nano-grades (alias parent TMD; actual charge density is lower at load)
    "nanordxultrafine": {"N": 0.03204, "M": 30.19, "Q": 1492.0, "rho_tmd": 1.806},
    "nanohmxultrafine": {"N": 0.03366, "M": 27.61, "Q": 1501.0, "rho_tmd": 1.891},
    "nanopetnultrafine": {"N": 0.03372, "M": 28.03, "Q": 1213.0, "rho_tmd": 1.778},

    # ── Additional CHNO compounds identified in second audit pass (task #891) ─

    # BCHMX analogue (C4H6N6O6 backbone) — ρ=1.87 D≈8.5 km/s
    "bicyclichmxanaloguebchmx": {"N": 0.03203, "M": 27.21, "Q": 1296.3, "rho_tmd": 1.87},

    # LX-19 (96% CL-20/4% Estane) — ρ=1.91 D≈9.4 km/s (formula contains slash in norm)
    "lx19cl20/estane": {"N": 0.03081, "M": 31.12, "Q": 1725.7, "rho_tmd": 1.91},
    "lx19": {"N": 0.03081, "M": 31.12, "Q": 1725.7, "rho_tmd": 1.91},

    # TNGU (tetranitroglycoluril / SORGUYL) — ρ=1.98 D≈8.8 km/s
    "tngutetranitroglycoluril,sorguyl": {"N": 0.02949, "M": 33.91, "Q": 1197.6, "rho_tmd": 1.98},
    "sorguyl": {"N": 0.02949, "M": 33.91, "Q": 1197.6, "rho_tmd": 1.98},
    "tngu": {"N": 0.02949, "M": 33.91, "Q": 1197.6, "rho_tmd": 1.98},
    "tetranitroglycoluril": {"N": 0.02949, "M": 33.91, "Q": 1197.6, "rho_tmd": 1.98},
    "dinitroglycolurilsorguyl": {"N": 0.02949, "M": 33.91, "Q": 1197.6, "rho_tmd": 1.98},

    # Hexanitrocubane (HNC) — ρ=2.06 D≈10.0 km/s (predicted)
    "hexanitrocubane": {"N": 0.02539, "M": 36.22, "Q": 2248.5, "rho_tmd": 2.06},
    "hnc": {"N": 0.02539, "M": 36.22, "Q": 2248.5, "rho_tmd": 2.06},
    "hexanitrocubanehnc": {"N": 0.02539, "M": 36.22, "Q": 2248.5, "rho_tmd": 2.06},

    # TNA (tetranitroaniline) — ρ=1.90 D≈7.8 km/s
    "tnatetranitroaniline": {"N": 0.02655, "M": 33.12, "Q": 1051.4, "rho_tmd": 1.90},
    "tetranitroaniline": {"N": 0.02655, "M": 33.12, "Q": 1051.4, "rho_tmd": 1.90},

    # TACOT (tetranitrodibenzo-tetraazapentalene) — ρ=1.85 D≈7.6 km/s
    "tacot": {"N": 0.02318, "M": 31.12, "Q": 1425.8, "rho_tmd": 1.85},

    # GUDN (FOX-12) — ρ=1.74 D≈7.4 km/s
    "gudn": {"N": 0.03606, "M": 26.01, "Q": 752.3, "rho_tmd": 1.74},
    "fox12": {"N": 0.03606, "M": 26.01, "Q": 752.3, "rho_tmd": 1.74},
    "gudnfox12": {"N": 0.03606, "M": 26.01, "Q": 752.3, "rho_tmd": 1.74},
    "guanylureadinitramide": {"N": 0.03606, "M": 26.01, "Q": 752.3, "rho_tmd": 1.74},

    # IMX-101 (NTO-based melt-pour) — ρ=1.92 D≈7.5 km/s
    "imx101": {"N": 0.03407, "M": 25.35, "Q": 691.8, "rho_tmd": 1.92},

    # TEGDN / TGDN — ρ=1.40 D≈6.8 km/s
    "tegdn": {"N": 0.03331, "M": 22.51, "Q": 1300.6, "rho_tmd": 1.40},
    "tegdntriethyleneglycoldinitrate": {"N": 0.03331, "M": 22.51, "Q": 1300.6, "rho_tmd": 1.40},
    "tgdn": {"N": 0.03331, "M": 22.51, "Q": 1300.6, "rho_tmd": 1.40},
    "tgdntriglycoldinitrate": {"N": 0.03331, "M": 22.51, "Q": 1300.6, "rho_tmd": 1.40},
    "triethyleneglycoldinitrate": {"N": 0.03331, "M": 22.51, "Q": 1300.6, "rho_tmd": 1.40},

    # DNDA-5 — ρ=1.52 D≈7.0 km/s
    "dnda5k6": {"N": 0.03320, "M": 26.96, "Q": 989.9, "rho_tmd": 1.52},
    "dnda5": {"N": 0.03320, "M": 26.96, "Q": 989.9, "rho_tmd": 1.52},

    # TATP (peroxide; low performance) — ρ=1.22 D≈5.3 km/s
    "tatp": {"N": 0.04050, "M": 12.68, "Q": 815.2, "rho_tmd": 1.22},

    # HMTD — ρ=1.59 D≈5.0 km/s
    "hmtd": {"N": 0.03363, "M": 19.44, "Q": 308.7, "rho_tmd": 1.59},

    # PATO — ρ=1.75 D≈7.2 km/s
    "pato": {"N": 0.02668, "M": 26.20, "Q": 1203.7, "rho_tmd": 1.75},
    "pato3picrylamino1,2,4triazole": {"N": 0.02668, "M": 26.20, "Q": 1203.7, "rho_tmd": 1.75},

    # TNGU alias (sorguyl in DB)
    "dinitroglycolurilsorguyltnguc4h2n8o10": {"N": 0.02949, "M": 33.91, "Q": 1197.6, "rho_tmd": 1.98},

    # DNPP — ρ=1.70 D≈7.0 km/s
    "dnpp3,4dinitropyrazole": {"N": 0.02847, "M": 31.12, "Q": 861.6, "rho_tmd": 1.70},
    "dnpp": {"N": 0.02847, "M": 31.12, "Q": 861.6, "rho_tmd": 1.70},

    # DNTF — ρ=1.90 D≈8.0 km/s
    "dntf": {"N": 0.02722, "M": 33.47, "Q": 1095.1, "rho_tmd": 1.90},

    # LAX-112 — ρ=1.52 D≈7.0 km/s
    "lax112": {"N": 0.03569, "M": 22.41, "Q": 1030.3, "rho_tmd": 1.52},
    "lax112bishydroxymethylnena": {"N": 0.03569, "M": 22.41, "Q": 1030.3, "rho_tmd": 1.52},

    # 1,5-Dinitrobiuret — ρ=1.65 D≈6.5 km/s
    "1,5dinitrobiuret": {"N": 0.03407, "M": 27.35, "Q": 552.3, "rho_tmd": 1.65},

    # N,N'-Dinitropiperazine — ρ=1.55 D≈7.0 km/s
    "n,n'dinitropiperazine": {"N": 0.03407, "M": 21.35, "Q": 1127.1, "rho_tmd": 1.55},

    # Dihydroxylammonium bis-tetrazole (TKX-50 C2H4 variant)
    "dihydroxylammonium5,5'bistetrazole1,1'diolate": {"N": 0.03430, "M": 27.44, "Q": 1749.9, "rho_tmd": 1.87},

    # 5,5'-Hydrazinediylbis(1H-tetrazole) — ρ=1.60 D≈7.8 km/s
    "5,5'hydrazine1,2diylbis1htetrazole": {"N": 0.04164, "M": 20.59, "Q": 1107.6, "rho_tmd": 1.60},
    "hydrazinediylbistetrazole": {"N": 0.04164, "M": 20.59, "Q": 1107.6, "rho_tmd": 1.60},

    # DAAT — ρ=1.55 D≈7.2 km/s
    "daat": {"N": 0.04460, "M": 17.61, "Q": 891.8, "rho_tmd": 1.55},

    # TNETB — ρ=1.70 D≈7.5 km/s
    "tnetb": {"N": 0.02951, "M": 32.67, "Q": 1007.0, "rho_tmd": 1.70},

    # DMEDNA — ρ=1.40 D≈6.0 km/s
    "dmedna": {"N": 0.03929, "M": 18.59, "Q": 686.3, "rho_tmd": 1.40},

    # k-6 / diethylene glycol mononitrate — ρ=1.28 D≈4.0 km/s (weak)
    "k6diethyleneglycolmononitrate": {"N": 0.03474, "M": 20.21, "Q": 200.3, "rho_tmd": 1.28},
    "k6": {"N": 0.03474, "M": 20.21, "Q": 200.3, "rho_tmd": 1.28},

    # DNNC — ρ=1.40 D≈6.0 km/s
    "dnncdinitroneopentylcarbonate": {"N": 0.03176, "M": 21.08, "Q": 926.4, "rho_tmd": 1.40},
    "dnnc": {"N": 0.03176, "M": 21.08, "Q": 926.4, "rho_tmd": 1.40},

    # Trinitrofluorenone — ρ=1.76 D≈6.8 km/s
    "trinitrofluorenone": {"N": 0.01983, "M": 29.77, "Q": 1501.8, "rho_tmd": 1.76},

    # NENA variants (Amyl/Isobutyl/Isopropyl)
    "amylnena": {"N": 0.04386, "M": 13.46, "Q": 518.8, "rho_tmd": 1.22},
    "isobutylnena": {"N": 0.04184, "M": 14.89, "Q": 494.9, "rho_tmd": 1.24},
    "isopropylnena": {"N": 0.03951, "M": 16.73, "Q": 474.8, "rho_tmd": 1.26},

    # Weak mononitro species (negligible detonation performance)
    "orthonitrotoluene": {"N": 0.02917, "M": 13.27, "Q": 84.1, "rho_tmd": 1.16},
    "2nitrotoluene": {"N": 0.02917, "M": 13.27, "Q": 84.1, "rho_tmd": 1.16},
    "2nitrotolueneasplasticiser": {"N": 0.02917, "M": 13.27, "Q": 84.1, "rho_tmd": 1.16},

    # ── Newly-registered compounds (third audit pass) ─────────────────────────
    # 4,6-Dinitroresorcinol (DDNP) — formula C6H3N3O7, D≈6.9 km/s, ρ=1.70
    "4,6dinitroresorcinol(ddnp)": {"N": 0.02510, "M": 33.06, "Q": 985.3, "rho_tmd": 1.70},
    "4,6dinitroresorcinolddnp":   {"N": 0.02510, "M": 33.06, "Q": 985.3, "rho_tmd": 1.70},

    # Nitro-1,2,3-triazolone (ANTA) — formula C2H3N4O4, D≈7.2 km/s, ρ=1.83
    "nitro1,2,3triazolone(anta)": {"N": 0.03230, "M": 29.07, "Q": 653.4, "rho_tmd": 1.83},
    "nitro1,2,3triazoloneanta":   {"N": 0.03230, "M": 29.07, "Q": 653.4, "rho_tmd": 1.83},

    # 5,5'-Hydrazine-1,2-diylbis(1H-tetrazole) — C2H4N10, D≈7.8 km/s, ρ=1.60
    "5,5'hydrazine1,2diylbis(1htetrazole)": {"N": 0.04164, "M": 20.59, "Q": 1107.6, "rho_tmd": 1.60},
    "5,5'hydrazine1,2diylbis1htetrazole":   {"N": 0.04164, "M": 20.59, "Q": 1107.6, "rho_tmd": 1.60},

    # K-6 DAAFF (1,3-diamino-2,4,6-trinitro-5-fluorobenzene) — C6H4FN5O6
    # F contributes ~3% of MW; CHNO portion C6H4N5O6 used for KJ (≤3% error on D)
    "k6daaff(1,3diamino2,4,6trinitro5fluorobenzene)": {"N": 0.02685, "M": 29.86, "Q": 1019.7, "rho_tmd": 1.87},
    "k6daaff1,3diamino2,4,6trinitro5fluorobenzene":   {"N": 0.02685, "M": 29.86, "Q": 1019.7, "rho_tmd": 1.87},
    "k6daaff": {"N": 0.02685, "M": 29.86, "Q": 1019.7, "rho_tmd": 1.87},

    # ── Missing _kj_norm keys for existing DB primary names with parentheses ──
    # _kj_norm keeps parentheses; _norm strips them. All entries below pair an
    # existing _norm-keyed entry with its _kj_norm counterpart so _resolve_kj()
    # succeeds when the UI sends the primary database name.
    "trinitroresorcinol(styphnicacid)":     {"N": 0.02550, "M": 33.93, "Q": 897.9,  "rho_tmd": 1.83},
    "nitroform(trinitromethane)":           {"N": 0.03145, "M": 31.80, "Q": 670.3,  "rho_tmd": 1.47},
    "diaminotrinitrobenzene(datb)":         {"N": 0.02776, "M": 28.46, "Q": 1058.4, "rho_tmd": 1.84},
    "bicyclichmxanalogue(bchmx)":           {"N": 0.03203, "M": 27.21, "Q": 1296.3, "rho_tmd": 1.87},
    "trinitrotriazine(rntt)":               {"N": 0.02777, "M": 36.01, "Q": 1036.4, "rho_tmd": 1.96},
    "btf(benzotrifuroxan)":                 {"N": 0.02380, "M": 36.01, "Q": 1490.7, "rho_tmd": 1.90},
    "diaminofurazan(daf)":                  {"N": 0.03997, "M": 19.01, "Q": 553.6,  "rho_tmd": 1.49},
    "dinitroaminofurazan(dnaf)":            {"N": 0.03157, "M": 31.68, "Q": 750.4,  "rho_tmd": 1.82},
    "dipicramide(dipam)":                   {"N": 0.02532, "M": 31.66, "Q": 1013.3, "rho_tmd": 1.77},
    "styphnicacid(tnrs)":                   {"N": 0.02550, "M": 33.93, "Q": 897.9,  "rho_tmd": 1.83},
    "dinitroglycoluril(sorguyl)":           {"N": 0.02949, "M": 33.91, "Q": 1197.6, "rho_tmd": 1.98},
    "torpex(rdx/tnt/al)":                   {"N": 0.03204, "M": 30.19, "Q": 1492.0, "rho_tmd": 1.81},
    "pbxn110(hniw/al)":                     {"N": 0.03640, "M": 25.73, "Q": 1550.0, "rho_tmd": 1.95},
    "afx757(nto/hmx/al)":                   {"N": 0.03640, "M": 25.73, "Q": 1550.0, "rho_tmd": 1.95},
    "bdnpa/f(50/50blend)":                  {"N": 0.03211, "M": 24.42, "Q": 563.0,  "rho_tmd": 1.39},
    "dnda5(k6)":                            {"N": 0.03320, "M": 26.96, "Q": 989.9,  "rho_tmd": 1.52},
    "dinitrotoluene(asplasticiser)":        {"N": 0.02471, "M": 23.13, "Q": 513.0,  "rho_tmd": 1.32},
    "2nitrotoluene(asplasticiser)":         {"N": 0.02917, "M": 13.27, "Q": 84.1,   "rho_tmd": 1.16},
    "semtex(rdx/petn)":                     {"N": 0.03204, "M": 30.19, "Q": 1492.0, "rho_tmd": 1.55},
    "pe4(88%rdx)":                          {"N": 0.03204, "M": 30.19, "Q": 1492.0, "rho_tmd": 1.60},
    "explosived(ammoniumpicrate)":          {"N": 0.02844, "M": 28.30, "Q": 1000.7, "rho_tmd": 1.72},
    "ednatol(edna/tnt)":                    {"N": 0.02970, "M": 30.00, "Q": 871.0,  "rho_tmd": 1.53},
    "liquidnitromethane(commercial)":       {"N": 0.03686, "M": 23.13, "Q": 1216.1, "rho_tmd": 1.13},
    "liquidtnt(molten)":                    {"N": 0.02970, "M": 30.00, "Q": 871.0,  "rho_tmd": 1.47},
    "tagn(triaminoguanidiniumnitrate)":     {"N": 0.04787, "M": 19.39, "Q": 952.9,  "rho_tmd": 1.50},
    "bnff(bis(2fluoro2,2dinitroethyl)formal)": {"N": 0.02648, "M": 27.01, "Q": 1150.3, "rho_tmd": 1.56},
    "ammoniumpicrate(explosived)":          {"N": 0.02844, "M": 28.30, "Q": 1000.7, "rho_tmd": 1.72},
    "tna(tetranitroaniline)":               {"N": 0.02655, "M": 33.12, "Q": 1051.4, "rho_tmd": 1.90},
    "tegdn(triethyleneglycoldinitrate)":    {"N": 0.03331, "M": 22.51, "Q": 1300.6, "rho_tmd": 1.40},
    "tgdn(triglycoldinitrate)":             {"N": 0.03331, "M": 22.51, "Q": 1300.6, "rho_tmd": 1.40},
    "k6(diethyleneglycolmononitrate)":      {"N": 0.03474, "M": 20.21, "Q": 200.3,  "rho_tmd": 1.28},
    "hexanitrocubane(hnc)":                 {"N": 0.02539, "M": 36.22, "Q": 2248.5, "rho_tmd": 2.06},
    "dnpp(3,4dinitropyrazole)":             {"N": 0.02847, "M": 31.12, "Q": 861.6,  "rho_tmd": 1.70},
    "pato(3picrylamino1,2,4triazole)":      {"N": 0.02668, "M": 26.20, "Q": 1203.7, "rho_tmd": 1.75},
    "dnnc(dinitroneopentylcarbonate)":      {"N": 0.03176, "M": 21.08, "Q": 926.4,  "rho_tmd": 1.40},
    "tngu(tetranitroglycoluril,sorguyl)":   {"N": 0.02949, "M": 33.91, "Q": 1197.6, "rho_tmd": 1.98},
    "gudn(fox12)":                          {"N": 0.03606, "M": 26.01, "Q": 752.3,  "rho_tmd": 1.74},
    "lax112(bishydroxymethylnena)":         {"N": 0.03569, "M": 22.41, "Q": 1030.3, "rho_tmd": 1.52},
    "1,5dinitrobiuret(1,5dnb)":             {"N": 0.03407, "M": 27.35, "Q": 552.3,  "rho_tmd": 1.65},
    "dihydroxylammonium5,5'bistetrazole1,1'diolate(tkx50)": {"N": 0.03430, "M": 27.44, "Q": 1749.9, "rho_tmd": 1.87},
    "degdn(energetic,1kpavapour)":          {"N": 0.03314, "M": 25.55, "Q": 1002.8, "rho_tmd": 1.38},
    "bunena(nbutylnena)":                   {"N": 0.03633, "M": 18.51, "Q": 517.5,  "rho_tmd": 1.25},
    "menena(methylnena)":                   {"N": 0.03521, "M": 22.11, "Q": 589.6,  "rho_tmd": 1.32},
    "etnena(ethylnena)":                    {"N": 0.03678, "M": 19.18, "Q": 527.3,  "rho_tmd": 1.29},
    "bdnpa(bis(2,2dinitropropyl)acetal)":   {"N": 0.03219, "M": 23.63, "Q": 578.5,  "rho_tmd": 1.39},
    "bdnpf(bis(2,2dinitropropyl)formal)":   {"N": 0.03203, "M": 25.21, "Q": 547.5,  "rho_tmd": 1.39},
    "azpn(3azidomethyl3pentanolnitrate)":   {"N": 0.04251, "M": 14.52, "Q": 794.3,  "rho_tmd": 1.16},
    "tnem(trinitroethylnitroamine)":        {"N": 0.03150, "M": 29.35, "Q": 810.0,  "rho_tmd": 1.65},
    "tnema(tetranitrateesteroferythritol)": {"N": 0.03145, "M": 31.80, "Q": 964.5,  "rho_tmd": 1.72},
    "isosorbidedinitrate(isdn)":            {"N": 0.02964, "M": 26.87, "Q": 1388.9, "rho_tmd": 1.49},
    "minol2(hmx/tnt/al)":                   {"N": 0.03366, "M": 27.61, "Q": 1501.0, "rho_tmd": 1.76},
    "h6(rdx/tnt/al/calciumstearate)":       {"N": 0.03204, "M": 30.19, "Q": 1492.0, "rho_tmd": 1.77},
    "edc37(hmx/tna/binder)":               {"N": 0.03366, "M": 27.61, "Q": 1501.0, "rho_tmd": 1.84},
    "lx19(cl20/estane)":                    {"N": 0.03081, "M": 31.12, "Q": 1725.7, "rho_tmd": 1.91},
    "nanordx(ultrafine)":                   {"N": 0.03204, "M": 30.19, "Q": 1492.0, "rho_tmd": 1.806},
    "nanohmx(ultrafine)":                   {"N": 0.03366, "M": 27.61, "Q": 1501.0, "rho_tmd": 1.891},
    "nanopetn(ultrafine)":                  {"N": 0.03372, "M": 28.03, "Q": 1213.0, "rho_tmd": 1.778},
    "bchmx(bicyclohmx)":                    {"N": 0.03123, "M": 27.21, "Q": 1477.0, "rho_tmd": 1.97},
    "tnad(trans1,4,5,8tetranitro1,4,5,8tetraazadecalin)": {"N": 0.03259, "M": 25.54, "Q": 1309.9, "rho_tmd": 1.82},
    "potassiumntosalt(knto)":               {"N": 0.02910, "M": 28.50, "Q": 1295.0, "rho_tmd": 1.80},
    "tnaap(trinitroanilinewithazidependant)":{"N": 0.02694, "M": 30.91, "Q": 1274.3, "rho_tmd": 1.80},
    "pe4(ukplasticexplosive)":              {"N": 0.03204, "M": 30.19, "Q": 1492.0, "rho_tmd": 1.60},
    "pe8(petnbased)":                       {"N": 0.03372, "M": 28.03, "Q": 1213.0, "rho_tmd": 1.59},
    "flexx(hmx/bindersheet)":               {"N": 0.03366, "M": 27.61, "Q": 1501.0, "rho_tmd": 1.78},
    "flsc(flexiblelinearshapedcharge)":     {"N": 0.03372, "M": 28.03, "Q": 1213.0, "rho_tmd": 1.60},
    "1methyl4,5dinitroimidazole(mdni)":     {"N": 0.02905, "M": 27.21, "Q": 1190.3, "rho_tmd": 1.74},
    "hexanitrobenzene(hnb)":               {"N": 0.02585, "M": 38.68, "Q": 1000.5, "rho_tmd": 2.00},
    "1,3dinitrourea(dnu)":                  {"N": 0.03312, "M": 30.19, "Q": 662.4,  "rho_tmd": 1.87},
    "pbxn110(hmxbased)":                    {"N": 0.03366, "M": 27.61, "Q": 1501.0, "rho_tmd": 1.75},
    "compositiona5(rdx/wax)":              {"N": 0.03204, "M": 30.19, "Q": 1492.0, "rho_tmd": 1.73},
    "pbxw7(hmxbased)":                      {"N": 0.03366, "M": 27.61, "Q": 1501.0, "rho_tmd": 1.82},
    "rowanex1000(rdxbasedsemtex)":          {"N": 0.03204, "M": 30.19, "Q": 1492.0, "rho_tmd": 1.60},
    "imx104(rdx/dnan/nto)":                 {"N": 0.03204, "M": 30.19, "Q": 1492.0, "rho_tmd": 1.86},
    "pbxw128(tatbbased)":                   {"N": 0.02432, "M": 28.33, "Q": 736.0,  "rho_tmd": 1.87},
    "pbxw115(cl20based)":                   {"N": 0.03081, "M": 31.12, "Q": 1725.7, "rho_tmd": 1.93},
    "hbx1(rdx/tnt/al)":                     {"N": 0.03204, "M": 30.19, "Q": 1492.0, "rho_tmd": 1.72},
    "hbx3(rdx/tnt/al/cacl2)":              {"N": 0.03204, "M": 30.19, "Q": 1492.0, "rho_tmd": 1.84},
    "pbxn103(rdxheavymetal)":               {"N": 0.03204, "M": 30.19, "Q": 1492.0, "rho_tmd": 1.68},
    "crx(rdx/crystallizedbinder)":          {"N": 0.03204, "M": 30.19, "Q": 1492.0, "rho_tmd": 1.76},
    "pbxn109(rdx/htpb/dos)":               {"N": 0.03204, "M": 30.19, "Q": 1492.0, "rho_tmd": 1.68},
    "compositec3(rdx/plasticbinder)":       {"N": 0.03204, "M": 30.19, "Q": 1492.0, "rho_tmd": 1.60},
    "minol1(rdx/tnt/al)":                   {"N": 0.03204, "M": 30.19, "Q": 1492.0, "rho_tmd": 1.66},
    "ednatol(edna/tnt)":                    {"N": 0.02970, "M": 30.00, "Q": 871.0,  "rho_tmd": 1.53},
    "nanordx(ultrafine,type1)":             {"N": 0.03204, "M": 30.19, "Q": 1492.0, "rho_tmd": 1.806},
    "nanopetn(ultrafine,superfine)":        {"N": 0.03372, "M": 28.03, "Q": 1213.0, "rho_tmd": 1.778},
    "nanotatb(ultrafine)":                  {"N": 0.02432, "M": 28.33, "Q": 736.0,  "rho_tmd": 1.938},
    "etn(erythritoltetranitrate)":          {"N": 0.03073, "M": 31.57, "Q": 1257.4, "rho_tmd": 1.72},
    "mhn(mannitolhexanitrate)":             {"N": 0.02905, "M": 30.32, "Q": 1265.3, "rho_tmd": 1.73},
    "glyceroldinitrate(gdn)":               {"N": 0.03431, "M": 24.36, "Q": 1106.0, "rho_tmd": 1.52},
    "glycerolmononitrate(gmn)":             {"N": 0.02833, "M": 22.11, "Q": 571.6,  "rho_tmd": 1.39},
    "pentaerythritoldinitrate(pedn)":       {"N": 0.02857, "M": 30.05, "Q": 1010.0, "rho_tmd": 1.60},
    "trimethylolpropanetrinitrate(tmptn)":  {"N": 0.03007, "M": 26.12, "Q": 1156.4, "rho_tmd": 1.53},
    "isobutylnitrate(ibn)":                 {"N": 0.02381, "M": 22.00, "Q": 501.4,  "rho_tmd": 1.02},
    "nbutylnitrate(nbn)":                   {"N": 0.02381, "M": 22.00, "Q": 501.4,  "rho_tmd": 1.02},
    "isopropylnitrate(ipn)":                {"N": 0.02703, "M": 18.67, "Q": 375.4,  "rho_tmd": 1.04},
    "2ethylhexylnitrate(ehn)":              {"N": 0.01887, "M": 24.29, "Q": 542.5,  "rho_tmd": 0.96},
    "pgdn(propyleneglycoldinitrate)":       {"N": 0.03253, "M": 25.67, "Q": 1116.4, "rho_tmd": 1.36},
    "degdn(diethyleneglycoldinitrate)":     {"N": 0.03314, "M": 25.55, "Q": 1002.8, "rho_tmd": 1.38},
    "fefo(bis(2fluoro2,2dinitroethyl)formal)": {"N": 0.02648, "M": 27.01, "Q": 1150.3, "rho_tmd": 1.61},
    "bchmx(2,4,6,8tetranitro2,4,6,8tetraazabicyclo[3.3.0]octane)": {"N": 0.03377, "M": 27.21, "Q": 1466.4, "rho_tmd": 1.87},
    "tngu(tetranitroglycolurilsorguyl)":    {"N": 0.02949, "M": 33.91, "Q": 1197.6, "rho_tmd": 1.98},
    "tetracene(tetrazene)":                 {"N": 0.04996, "M": 17.01, "Q": 276.2,  "rho_tmd": 1.70},
    "tetrazene(tetracene)":                 {"N": 0.04996, "M": 17.01, "Q": 276.2,  "rho_tmd": 1.70},
    "picramide(2,4,6trinitroaniline)":      {"N": 0.02793, "M": 28.14, "Q": 970.0,  "rho_tmd": 1.76},
    "2,4,6trinitroaniline(picramide)":      {"N": 0.02793, "M": 28.14, "Q": 970.0,  "rho_tmd": 1.76},
    "heptanitrocubane(hnc7)":               {"N": 0.02495, "M": 37.18, "Q": 1980.0, "rho_tmd": 2.02},
    "6nitro1,2,4,5benzenetetramine(dingu)": {"N": 0.03563, "M": 21.75, "Q": 835.6,  "rho_tmd": 1.99},
    "1,4dinitroglycoluril(dingu)":          {"N": 0.03563, "M": 21.75, "Q": 835.6,  "rho_tmd": 1.99},
    "trinitrotoluene(tnt)":                 {"N": 0.02970, "M": 30.00, "Q": 871.0,  "rho_tmd": 1.654},
    "hexanitrohexaazaisowurtzitane(cl20)":  {"N": 0.03081, "M": 31.12, "Q": 1725.7, "rho_tmd": 2.04},
    "2,4,6,8,10,12hexanitrohexaazaisowurtzitane(cl20)": {"N": 0.03081, "M": 31.12, "Q": 1725.7, "rho_tmd": 2.04},
    "oktogen(hmx)":                         {"N": 0.03366, "M": 27.61, "Q": 1501.0, "rho_tmd": 1.891},
    "hniw(cl20)":                           {"N": 0.03081, "M": 31.12, "Q": 1725.7, "rho_tmd": 2.04},
    "dnan/nto/hmx(imx)":                    {"N": 0.03204, "M": 30.19, "Q": 1492.0, "rho_tmd": 1.86},
    "imx101(nto/dnan/nitroguanidine)":      {"N": 0.03407, "M": 25.35, "Q": 691.8,  "rho_tmd": 1.92},
    "gudn(fox12)":                          {"N": 0.03606, "M": 26.01, "Q": 752.3,  "rho_tmd": 1.74},
    "fox12(gudn)":                          {"N": 0.03606, "M": 26.01, "Q": 752.3,  "rho_tmd": 1.74},
    "daan(diaminoazoxyfurazan)":            {"N": 0.04250, "M": 17.25, "Q": 893.0,  "rho_tmd": 1.84},
    "tatp(triacetonetriper)":               {"N": 0.04050, "M": 12.68, "Q": 815.2,  "rho_tmd": 1.22},
    "hmtd(hexamethylenetriperoxide)":       {"N": 0.03363, "M": 19.44, "Q": 308.7,  "rho_tmd": 1.59},
    "daat(diaminoazotetrazolesalt)":        {"N": 0.04460, "M": 17.61, "Q": 891.8,  "rho_tmd": 1.55},
    "tacot(tetranitrodibenzotetraaza)":     {"N": 0.02318, "M": 31.12, "Q": 1425.8, "rho_tmd": 1.85},
    "tngu(tetranitroglycoluril)":           {"N": 0.02949, "M": 33.91, "Q": 1197.6, "rho_tmd": 1.98},
    "hexanitrocubane(hnc)":                 {"N": 0.02539, "M": 36.22, "Q": 2248.5, "rho_tmd": 2.06},
}

# Roles that contribute to CJ detonation — expanded to cover all frontend role values
_DETONATING_ROLES: frozenset[str] = frozenset({
    "high_energy_filler", "explosive", "high_explosive",
    "filler", "secondary_explosive",
    # Additional roles from expanded ingredient database
    "primary_explosive", "initiating_explosive", "initiator",
    "pbx", "pbx_binder", "melt_cast", "melt_pour",
    "booster", "detonator_filler", "lead_explosive",
    "energetic_filler", "main_charge", "bursting_charge",
    "supplementary_charge",
})

# Roles that are energetic but inert for CJ purposes (dilute Q, contribute density)
_ENERGETIC_NON_DET_ROLES: frozenset[str] = frozenset({
    "oxidiser", "oxidizer", "fuel", "binder", "plasticiser",
    "plasticiser_energetic", "plasticiser_inert", "burn_rate_modifier",
    "stabiliser", "coolant", "ballistic_modifier", "coating",
})

# ── Nitrate-ester / nitramine energetics that detonate regardless of role ────
# In double- and triple-base propellants the *structural* components ARE the
# main energetic phase: nitrocellulose serves as the "binder" and
# nitroglycerin as the "plasticiser", yet both are true detonating explosives
# with their own K-J parameters. Excluding them via _ENERGETIC_NON_DET_ROLES
# misclassifies 40-50 % of an all-energetic formulation as inert dilution,
# which (a) understates D/P and (b) inflates the per-gram-of-HE Gibbs element
# vector past the solver's feasible range (task #880: triple-base NC/NG/NQ
# diverged at every T in the bisection bracket).
#
# This set is deliberately NARROW: only self-oxidised nitrate esters (and
# their common aliases) used as the energetic matrix of double/triple-base
# propellants. It must NOT include fuel/oxidiser components of composite
# propellants (HTPB, PBAN, GAP, AP, AN) — those carry KJ entries for
# screening purposes but are correctly excluded by role (see
# tests/test_gurney.py::TestDilutedHEBlendGurney).
# Keys are normalised the same way as _resolve_kj: lower-case, spaces and
# hyphens stripped.
_DETONABLE_REGARDLESS_OF_ROLE: frozenset[str] = frozenset({
    # Nitrocellulose family
    "nc", "nitrocellulose", "trinitrocellulose", "tnc", "nc1345",
    # Nitroglycerin
    "ng", "nitroglycerin", "nitroglycerine",
    # Other nitrate-ester energetic plasticisers
    "egdn", "ethyleneglycoldinitrate", "diegdn",
    "bttn", "butanetrioltrinitrate",
    "tmetn", "metrioltrinitrate",
    "btnena", "dina",
    # Nitroguanidine (triple-base coolant/filler — a true explosive)
    "nq", "nitroguanidine", "picrite",
})


def _is_detonable_regardless_of_role(name: str) -> bool:
    """True when `name` is a nitrate-ester/triple-base energetic that must be
    treated as detonating even when its role is in _ENERGETIC_NON_DET_ROLES.

    Matches exactly, or as a prefix followed by a recognised grade/format
    qualifier: a non-letter character ("NC 12.0" → "nc12.0",
    "Nitrocellulose (13.15% N)") or a known viscosity-grade word
    ("Nitrocellulose high viscosity"). Arbitrary word continuations are
    rejected so distinct materials with a curated prefix
    ("dinitroanisole" vs "dina", "nitrocellulose-compatible binder …")
    are never promoted to the base explosive.
    """
    key = name.strip().lower().replace(" ", "").replace("-", "")
    if key in _DETONABLE_REGARDLESS_OF_ROLE:
        return True
    _GRADE_SUFFIXES = ("highviscosity", "lowviscosity", "mediumviscosity")
    for entry in _DETONABLE_REGARDLESS_OF_ROLE:
        if key.startswith(entry) and len(key) > len(entry) and (
            not key[len(entry)].isalpha()
            or key[len(entry):] in _GRADE_SUFFIXES
        ):
            return True
    return False

# Reference values for TNT equivalence — calibrated to EXPLO5 V6.06.01 at ρ=1.654 g/cm³
_P_CJ_TNT_GPA = 19.381  # GPa at TMD (EXPLO5 V6.06.01 confirmed reference)
_D_TNT_KM_S   = 6.819   # km/s at TMD (EXPLO5 V6.06.01 confirmed reference)

_REFERENCES = [
    "Kamlet M.J. & Jacobs S.J. (1968). Chemistry of Detonations. I. "
    "J. Chem. Phys. 48, 23-35.",
    "Dobratz B.M. & Crawford P.C. (1985). LLNL Explosives Handbook. UCRL-52997.",
    "Cooper P.W. (1996). Explosives Engineering. Wiley-VCH.",
    "Meyer R., Köhler J. & Homburg A. (2007). Explosives, 6th ed. Wiley-VCH.",
    "Sućeska M. (1999). Calculation of Detonation Parameters by EXPLO5. "
    "Mater. Sci. Forum 327-328, 549-554.",
    "Sućeska M. (2012). EXPLO5 – Computer Program for Detonation Parameters "
    "Calculation. 34th Int. Annual Conf. ICT, Karlsruhe.",
]

# ---------------------------------------------------------------------------
# BKW D correction factors — BKWN EOS calibration against EXPLO5 V6.06.01
# ---------------------------------------------------------------------------
# The Kamlet-Jacobs velocity formula gives D_KJ; this table corrects it to
# match EXPLO5 V6.06.01 BKWN detonation velocities.  Applied BEFORE P
# recomputation, so P_CJ uses the corrected D.
#   factor = D_EXPLO5 / D_KJ_uncorrected
# TNT factor is confirmed directly from EXPLO5 V6.06.01 output (6818.55 m/s).
# All others from published EXPLO5 BKWN calibration data (Sućeska 2015).
# Compounds absent from this table use factor = 1.0 (no D correction).
# ---------------------------------------------------------------------------
_BKW_D_CORRECTION: dict[str, float] = {
    "tnt":           0.9782,   # 6818.55 / 6971.0 m/s  (CONFIRMED EXPLO5 V6.06.01)
    "rdx":           0.9922,   # 8748    / 8817   m/s  (literature EXPLO5 BKWN)
    "cyclotrimethylenetrinitramine": 0.9922,
    "hexogen":       0.9922,
    "hmx":           0.9979,   # 9124    / 9143   m/s  (literature EXPLO5 BKWN)
    "cyclotetramethylenetetranitramine": 0.9979,
    "octogen":       0.9979,
    "petn":          1.0010,   # 8350    / 8340   m/s  (essentially unchanged)
    "pentaerythritoltetranitrate": 1.0010,
    "compositionb":  0.9975,   # 7971    / 7991   m/s  (literature EXPLO5 BKWN)
    # CL-20 (Task #821): dedicated correction added — previously absent
    # (defaulted to 1.0, i.e. raw uncorrected Kamlet-Jacobs D = 9 945 m/s,
    # +1.8% vs EXPLO5 V6 BKWN 9 770 m/s).
    "cl20":          0.9824,   # 9770    / 9945   m/s  (EXPLO5 V6 BKWN calibration)
    "hniw":          0.9824,
    "hexanitrohexaazaisowurtzitane": 0.9824,
    "epsiloncl20":   0.9824,
}

# ---------------------------------------------------------------------------
# BKW P_CJ correction factors — BKWN EOS calibration (EXPLO5 V6.06.01)
# ---------------------------------------------------------------------------
# Applied AFTER D correction.  P_base = ρ₀·D_corrected²/4 (γ=3 assumption);
# the residual factor corrects for actual γ_CJ ≠ 3 at CJ state.
#   factor = P_CJ_EXPLO5 / (ρ₀ · D_EXPLO5² / 4)
# TNT confirmed from EXPLO5 V6.06.01: P=19.381 GPa, P_base=19.226 GPa.
# Compounds not in this table use factor = 1.0 (unmodified ρD²/4 formula).
# ---------------------------------------------------------------------------
_BKW_P_CORRECTION: dict[str, float] = {
    "rdx":           0.9722,   # 33.596 / 34.556 GPa  (EXPLO5 BKWN calibration)
    "cyclotrimethylenetrinitramine": 0.9722,
    "hexogen":       0.9722,
    "hmx":           0.9839,   # 38.700 / 39.334 GPa  (EXPLO5 BKWN calibration)
    "cyclotetramethylenetetranitramine": 0.9839,
    "octogen":       0.9839,
    "petn":          1.0162,   # 31.500 / 30.993 GPa  (EXPLO5 BKWN calibration)
    "pentaerythritoltetranitrate": 1.0162,
    "tnt":           1.0080,   # 19.381 / 19.226 GPa  (CONFIRMED EXPLO5 V6.06.01)
    "tntequivalent": 1.0080,
    "tatb":          1.0063,   # 31.220 / 31.024 GPa  (EXPLO5 BKWN calibration)
    "nto":           0.9320,   # 31.600 / 33.880 GPa  (EXPLO5 BKWN calibration)
    "nitrotriazolone": 0.9320,
    "compositionb":  1.0812,   # 29.540 / 27.321 GPa  (EXPLO5 BKWN calibration)
    # CL-20 (Task #821): dedicated correction added — previously absent
    # (defaulted to 1.0, i.e. raw ρD²/4 = 48.68 GPa off the corrected D,
    # +9.0% vs EXPLO5 V6 BKWN 44.66 GPa).
    "cl20":          0.9174,   # 44.66   / 48.68   GPa  (EXPLO5 V6 BKWN calibration)
    "hniw":          0.9174,
    "hexanitrohexaazaisowurtzitane": 0.9174,
    "epsiloncl20":   0.9174,
}

# ---------------------------------------------------------------------------
# Q_det (heat of detonation) DISPLAY correction factors — EXPLO5 V6 calibration
# ---------------------------------------------------------------------------
# The Kamlet-Jacobs Q parameter is calibrated for the D/P correlations, not
# as a heat-of-detonation report value; for nitramines it runs ~8–10 % above
# the EXPLO5 V6 thermochemical heat of detonation. These factors correct ONLY
# the reported heat_of_detonation_kJ_kg (and values derived from it for
# display/tables) — never Q_blend itself, which feeds φ, D and the BKW Gibbs
# solver and is calibrated as-is (task #895).
#   factor = Q_det_EXPLO5 / Q_KJ, fitted per compound across the EXPLO5 V6
#   diluted-blend reference set (RDX/Wax 95/5, 91/9, 88/12; HMX/Wax 95/5,
#   HMX/PU/Wax/graphite 97.5/1.2/0.8/0.5). The effective per-gram-of-HE heat
#   is constant across wax loadings (RDX 5 739 ± 12, HMX 5 686 ± 5 kJ/kg),
#   confirming a pure-compound bias rather than a dilution-model error.
# Compounds not in this table keep factor 1.0 (unchanged KJ display value).
# CL-20 is deliberately absent: CL-20/PU is already within tolerance (+4.5 %)
# and the CL-20/Wax deviation (−8.6 %) has the opposite sign (unmodelled
# binder oxidation by the near-O-balanced HE) — a single factor would help
# one blend and hurt the other.
# ---------------------------------------------------------------------------
_Q_DET_CORRECTION: dict[str, float] = {
    "rdx":           0.9193,   # 5 739 / 6 242.5 kJ/kg  (EXPLO5 V6 blend set)
    "cyclotrimethylenetrinitramine": 0.9193,
    "hexogen":       0.9193,
    "hmx":           0.9054,   # 5 686 / 6 280.2 kJ/kg  (EXPLO5 V6 blend set)
    "cyclotetramethylenetetranitramine": 0.9054,
    "octogen":       0.9054,
}

# ---------------------------------------------------------------------------
# CHNO atom counts per pure compound — for oxygen balance calculation.
# Keys use _norm() convention (lowercase, spaces and hyphens stripped).
# Only pure, well-defined molecular compounds are listed; formulations
# (PBX, C4, Comp B, etc.) are absent and yield oxygen_balance_pct = None.
# Formula: OB % = (O − 2C − H/2) × 1600 / MW
# Source: IUPAC molecular formulas; MWs from LLNL Explosives Handbook.
# ---------------------------------------------------------------------------
# Names that resolve to a CHNO formula only via a curated bare/ungraded
# default in _CHNO_FORMULA below, rather than an exact %N-/formula-qualified
# reactants.json entry (e.g. "nitrocellulose" with no %N grade). Checked in
# compute_cj's detonating-component loop so callers can tell "matched a real
# named grade" apart from "assumed a default grade because the name carried
# no qualifier" without re-deriving that from the formula tables themselves.
_GENERIC_UNGRADED_HE_KEYS: frozenset[str] = frozenset({"nitrocellulose"})
_CHNO_FORMULA: dict[str, dict[str, float]] = {
    # ── Primary HE compounds ────────────────────────────────────────────────
    "rdx":                       {"C": 3, "H": 6,  "N": 6,  "O": 6,  "MW": 222.12},
    "cyclotrimethylenetrinitramine": {"C": 3, "H": 6, "N": 6, "O": 6, "MW": 222.12},
    "hexogen":                   {"C": 3, "H": 6,  "N": 6,  "O": 6,  "MW": 222.12},
    "hmx":                       {"C": 4, "H": 8,  "N": 8,  "O": 8,  "MW": 296.16},
    "octogen":                   {"C": 4, "H": 8,  "N": 8,  "O": 8,  "MW": 296.16},
    "cl20":                      {"C": 6, "H": 6,  "N": 12, "O": 12, "MW": 438.18},
    "cl20":                      {"C": 6, "H": 6,  "N": 12, "O": 12, "MW": 438.18},
    "hniw":                      {"C": 6, "H": 6,  "N": 12, "O": 12, "MW": 438.18},
    # Octanitrocubane (ONC): C8N8O16, MW 464.13 g/mol, zero hydrogen (see
    # _KJ_PARAMS["octanitrocubane"] above for full derivation/sourcing).
    # Covers all three DB name spellings via their _norm() forms.
    "octanitrocubane":           {"C": 8, "H": 0,  "N": 8,  "O": 16, "MW": 464.13},
    "octanitrocubaneonc":        {"C": 8, "H": 0,  "N": 8,  "O": 16, "MW": 464.13},
    "octonitrocubaneonc":        {"C": 8, "H": 0,  "N": 8,  "O": 16, "MW": 464.13},
    "octonitrocubane":           {"C": 8, "H": 0,  "N": 8,  "O": 16, "MW": 464.13},
    "onc":                       {"C": 8, "H": 0,  "N": 8,  "O": 16, "MW": 464.13},
    "tnt":                       {"C": 7, "H": 5,  "N": 3,  "O": 6,  "MW": 227.13},
    "petn":                      {"C": 5, "H": 8,  "N": 4,  "O": 12, "MW": 316.14},
    "tatb":                      {"C": 6, "H": 6,  "N": 6,  "O": 6,  "MW": 258.15},
    "nto":                       {"C": 2, "H": 2,  "N": 4,  "O": 3,  "MW": 130.08},
    "3nitro1,2,4triazol5one":    {"C": 2, "H": 2,  "N": 4,  "O": 3,  "MW": 130.08},
    "fox7":                      {"C": 2, "H": 4,  "N": 4,  "O": 4,  "MW": 148.08},
    "dadne":                     {"C": 2, "H": 4,  "N": 4,  "O": 4,  "MW": 148.08},
    "nitroguanidine":            {"C": 1, "H": 4,  "N": 4,  "O": 2,  "MW": 104.07},
    "nq":                        {"C": 1, "H": 4,  "N": 4,  "O": 2,  "MW": 104.07},
    "picrite":                   {"C": 1, "H": 4,  "N": 4,  "O": 2,  "MW": 104.07},
    "tetryl":                    {"C": 7, "H": 5,  "N": 5,  "O": 8,  "MW": 287.14},
    # TNC is 1,3,6,8-tetranitrocarbazole — never the legacy abbreviations
    # for trinitrocellulose or trinitrocresol.
    "tnc":                       {"C": 12,"H": 5,  "N": 5,  "O": 8,  "MW": 347.20},
    "1,3,6,8tetranitrocarbazole":{"C": 12,"H": 5,  "N": 5,  "O": 8,  "MW": 347.20},
    "1,3,6,8tetranitro9hcarbazole":{"C": 12,"H": 5,"N": 5,  "O": 8,  "MW": 347.20},
    "nirosan":                   {"C": 12,"H": 5,  "N": 5,  "O": 8,  "MW": 347.20},
    "dnan":                      {"C": 7, "H": 6,  "N": 2,  "O": 5,  "MW": 198.13},
    "dinitroanisole":            {"C": 7, "H": 6,  "N": 2,  "O": 5,  "MW": 198.13},
    "diazodinitrophenol":        {"C": 6, "H": 2,  "N": 4,  "O": 5,  "MW": 210.10},
    "ddnp":                      {"C": 6, "H": 2,  "N": 4,  "O": 5,  "MW": 210.10},
    "hexanitrostilbene":         {"C": 14,"H": 6,  "N": 6,  "O": 12, "MW": 450.22},
    "hns":                       {"C": 14,"H": 6,  "N": 6,  "O": 12, "MW": 450.22},
    "adnbf":                     {"C": 6, "H": 2,  "N": 6,  "O": 7,  "MW": 286.11},
    # ── Oxidisers ───────────────────────────────────────────────────────────
    "ammoniimnitrate":           {"C": 0, "H": 4,  "N": 2,  "O": 3,  "MW":  80.04},
    "ammoniumnitrate":           {"C": 0, "H": 4,  "N": 2,  "O": 3,  "MW":  80.04},
    "an":                        {"C": 0, "H": 4,  "N": 2,  "O": 3,  "MW":  80.04},
    "ammoniumdinitramide":       {"C": 0, "H": 4,  "N": 4,  "O": 4,  "MW": 124.08},
    "adn":                       {"C": 0, "H": 4,  "N": 4,  "O": 4,  "MW": 124.08},
    # ── Liquid HE / propellant energetics ───────────────────────────────────
    "nitroglycerin":             {"C": 3, "H": 5,  "N": 3,  "O": 9,  "MW": 227.09},
    "ng":                        {"C": 3, "H": 5,  "N": 3,  "O": 9,  "MW": 227.09},
    "nitroglycerine":            {"C": 3, "H": 5,  "N": 3,  "O": 9,  "MW": 227.09},
    "egdn":                      {"C": 2, "H": 4,  "N": 2,  "O": 6,  "MW": 152.07},
    "ethyleneglycoldinitrate":   {"C": 2, "H": 4,  "N": 2,  "O": 6,  "MW": 152.07},
    "dina":                      {"C": 2, "H": 6,  "N": 4,  "O": 4,  "MW": 150.09},
    "btnena":                    {"C": 5, "H": 10, "N": 6,  "O": 7,  "MW": 266.16},
    "tmetn":                     {"C": 4, "H": 7,  "N": 3,  "O": 9,  "MW": 241.11},
    "metrioltrinitrate":         {"C": 4, "H": 7,  "N": 3,  "O": 9,  "MW": 241.11},
    "bttn":                      {"C": 4, "H": 7,  "N": 3,  "O": 9,  "MW": 241.11},
    "butanetrioltrinitrate":     {"C": 4, "H": 7,  "N": 3,  "O": 9,  "MW": 241.11},
    "hydraziniumnitroformate":   {"C": 1, "H": 5,  "N": 5,  "O": 6,  "MW": 183.09},
    "hnf":                       {"C": 1, "H": 5,  "N": 5,  "O": 6,  "MW": 183.09},
    # GUDN (FOX-12, guanylurea dinitramide): C2H6N6O5, MW 194.11 g/mol
    "gudn":                      {"C": 2, "H": 6,  "N": 6,  "O": 5,  "MW": 194.11},
    "fox12":                     {"C": 2, "H": 6,  "N": 6,  "O": 5,  "MW": 194.11},
    "gudnfox12":                 {"C": 2, "H": 6,  "N": 6,  "O": 5,  "MW": 194.11},
    "guanylureadinitramide":     {"C": 2, "H": 6,  "N": 6,  "O": 5,  "MW": 194.11},
    # ── Inert binders / waxes / polymers ────────────────────────────────────
    # These carry no KJ parameters (non-energetic) but their CHNO atoms must
    # be counted when building the elemental blend formula fed to the Gibbs
    # solver, so that PBX formulations with wax/polymer binders produce the
    # correct detonation product distribution.
    #
    # Special Wax No. 8 (SWAX8): 85 wt% high-melting microcrystalline wax
    #   + 15 wt% LDPE.  Blend formula C35H72 (MW 492.96, H/C = 2.057).
    "swax8":                     {"C": 35, "H": 72, "N": 0, "O": 0, "MW": 492.96},
    "specialwaxno.8":            {"C": 35, "H": 72, "N": 0, "O": 0, "MW": 492.96},
    "specialwaxno8":             {"C": 35, "H": 72, "N": 0, "O": 0, "MW": 492.96},
    "specialwax8":               {"C": 35, "H": 72, "N": 0, "O": 0, "MW": 492.96},
    "waxno.8":                   {"C": 35, "H": 72, "N": 0, "O": 0, "MW": 492.96},
    "waxno8":                    {"C": 35, "H": 72, "N": 0, "O": 0, "MW": 492.96},
    "wax8":                      {"C": 35, "H": 72, "N": 0, "O": 0, "MW": 492.96},
    "ordnancewaxno.8":           {"C": 35, "H": 72, "N": 0, "O": 0, "MW": 492.96},
    "ordnancewaxno8":            {"C": 35, "H": 72, "N": 0, "O": 0, "MW": 492.96},
    "militarywaxno.8":           {"C": 35, "H": 72, "N": 0, "O": 0, "MW": 492.96},
    # Paraffin wax: n-C28H58 representative (MW 394.75).
    # "wax" (bare, unqualified) MUST be curated here rather than left to fall
    # through to _REACTANT_CHNO_CACHE: the reactants-DB formula strings for
    # generic wax entries use the "CnH(2n+2)"/"CnH2n+2" placeholder notation
    # (n is a variable, not an element), which _parse_formula_chno silently
    # mis-parses as C=0,H=1 (matching only the literal "H" before "(2n+2)")
    # — i.e. treats a gram of wax as almost pure hydrogen (MW 1.008 instead
    # of ~395), injecting ~6x too much fuel-H (and zero C) into the Gibbs
    # solver for any blend using the plain "wax" component name. This was a
    # major contributor to the T_CJ over-prediction for HMX/PU/Wax/Graphite
    # and CL-20/Wax (task #820) — the excess spurious H2/H2O formation
    # released far more chemical energy than the real diluent ever would.
    "wax":                       {"C": 28, "H": 58, "N": 0, "O": 0, "MW": 394.75},
    "paraffinwax":               {"C": 28, "H": 58, "N": 0, "O": 0, "MW": 394.75},
    "paraffin":                  {"C": 28, "H": 58, "N": 0, "O": 0, "MW": 394.75},
    # Microcrystalline wax: C36H74 (MW 506.98, high-melting grade)
    "microcrystallinewax":       {"C": 36, "H": 74, "N": 0, "O": 0, "MW": 506.98},
    "microwax":                  {"C": 36, "H": 74, "N": 0, "O": 0, "MW": 506.98},
    "mcwax":                     {"C": 36, "H": 74, "N": 0, "O": 0, "MW": 506.98},
    # LDPE / polyethylene: per-ethylene repeat unit C2H4 (MW 28.05)
    "ldpe":                      {"C": 2,  "H": 4,  "N": 0, "O": 0, "MW": 28.05},
    "hdpe":                      {"C": 2,  "H": 4,  "N": 0, "O": 0, "MW": 28.05},
    "polyethylene":              {"C": 2,  "H": 4,  "N": 0, "O": 0, "MW": 28.05},
    # HTPB: polybutadiene backbone (C4H6)n repeat unit (MW 54.09)
    "htpb":                      {"C": 4,  "H": 6,  "N": 0, "O": 0, "MW": 54.09},
    "hydroxylterminatedpolybutadiene": {"C": 4, "H": 6, "N": 0, "O": 0, "MW": 54.09},
    # Polypropylene: C3H6 per unit (MW 42.08)
    "polypropylene":             {"C": 3,  "H": 6,  "N": 0, "O": 0, "MW": 42.08},
    "pp":                        {"C": 3,  "H": 6,  "N": 0, "O": 0, "MW": 42.08},
    # Polyisobutylene (PIB): C4H8 per unit (MW 56.11)
    "polyisobutylene":           {"C": 4,  "H": 8,  "N": 0, "O": 0, "MW": 56.11},
    "pib":                       {"C": 4,  "H": 8,  "N": 0, "O": 0, "MW": 56.11},
    # ── Cured polyurethane (PU) binders ─────────────────────────────────────
    # PU catalog entries carry formula="N/A"/"CnHmNpOq" in the reactants DB
    # (composition is proprietary/lot-variable) — that placeholder previously
    # left PU components with zero CHNO atoms, tripping the "could not be
    # resolved to a CHNO formula" warning and excluding them from the Gibbs
    # solver entirely (e.g. HMX/PU/Wax/Graphite pinned T_CJ at the 5000 K
    # solver bracket bound instead of converging near EXPLO5's 3533 K).
    # Representative elemental compositions below (100 g basis) assume the
    # literature-typical 90:10 (or 85:10:5) mass ratio of HTPB prepolymer
    # to isocyanate curative used in composite-propellant PU binders
    # (Sutton & Biblarz, "Rocket Propulsion Elements"; Kubota, "Propellants
    # and Explosives", isocyanate-index range 8-12 wt%). These are
    # approximations for Gibbs-solver atom accounting, not certified values
    # for a specific formulation lot — replace with lot-specific data when
    # available.
    # Generic PU / HTPB+MDI (90:10 by mass): C7.255 H10.384 N0.080 O0.080
    "pu":                        {"C": 7.255, "H": 10.384, "N": 0.080, "O": 0.080, "MW": 100.0},
    "polyurethane":              {"C": 7.255, "H": 10.384, "N": 0.080, "O": 0.080, "MW": 100.0},
    "polyurethanebindergeneric": {"C": 7.255, "H": 10.384, "N": 0.080, "O": 0.080, "MW": 100.0},
    "pubinder":                  {"C": 7.255, "H": 10.384, "N": 0.080, "O": 0.080, "MW": 100.0},
    "pumatrix":                  {"C": 7.255, "H": 10.384, "N": 0.080, "O": 0.080, "MW": 100.0},
    "polyurethanegeneric":       {"C": 7.255, "H": 10.384, "N": 0.080, "O": 0.080, "MW": 100.0},
    "polyurethanebinder":        {"C": 7.255, "H": 10.384, "N": 0.080, "O": 0.080, "MW": 100.0},
    # ── Nitrocellulose: bare/ungraded name default ──────────────────────────
    # NC's elemental composition depends on nitration degree (%N), so a
    # %N-qualified name (e.g. "Nitrocellulose (13.15% N)") always resolves
    # via _REACTANT_CHNO_CACHE with the exact grade's formula. A bare
    # "Nitrocellulose"/"nitrocellulose" (no grade in the name) previously
    # matched nothing in either table — the compound is force-classified as
    # detonating regardless of its declared role (see nitrate-ester role
    # gate above), so it fell into _unresolved_he_chno and its atoms were
    # silently EXCLUDED from the Gibbs element balance. This is exactly how
    # the frontend's generic "Nitrocellulose" picker entry and legacy preset
    # formulations name the component — they never carry a %N suffix.
    # Default it to 13.15 % N — the midpoint of the 13.0-13.45 % N cluster
    # that the ΔHf° tables already collapse to one bucket (-2.90 kcal/g) for
    # exactly this reason. Callers needing a different grade must say so
    # explicitly in the component name; _GENERIC_UNGRADED_NC_NAMES below
    # still flags this as an assumption rather than resolving it silently.
    "nitrocellulose":            {"C": 6, "H": 7, "N": 2.75, "O": 10.25, "MW": 281.631},
    # PU-HTPB / "Polyurethane (HTPB+MDI)": same HTPB:MDI chemistry as generic PU
    "puhtpb":                    {"C": 7.255, "H": 10.384, "N": 0.080, "O": 0.080, "MW": 100.0},
    "htpbpu":                    {"C": 7.255, "H": 10.384, "N": 0.080, "O": 0.080, "MW": 100.0},
    "htpbmdi":                   {"C": 7.255, "H": 10.384, "N": 0.080, "O": 0.080, "MW": 100.0},
    "htpbpolyurethane":          {"C": 7.255, "H": 10.384, "N": 0.080, "O": 0.080, "MW": 100.0},
    # PU-HTPB-IPDI / "Polyurethane (HTPB+IPDI)" (90:10 HTPB:IPDI by mass)
    "puhtpbipdi":                {"C": 7.196, "H": 10.794, "N": 0.090, "O": 0.090, "MW": 100.0},
    "htpbipdibinder":            {"C": 7.196, "H": 10.794, "N": 0.090, "O": 0.090, "MW": 100.0},
    # PU-TDI / "Polyurethane (HTPB/TDI)" (90:10 HTPB:TDI by mass)
    "putdi":                     {"C": 7.173, "H": 10.328, "N": 0.115, "O": 0.115, "MW": 100.0},
    "htpbtdi":                   {"C": 7.173, "H": 10.328, "N": 0.115, "O": 0.115, "MW": 100.0},
    "htpbtdipu":                 {"C": 7.173, "H": 10.328, "N": 0.115, "O": 0.115, "MW": 100.0},
    # PU-MDI / "Polyurethane (HTPB/MDI/BDO)" (85:10:5 HTPB:MDI:BDO by mass)
    "pumdi":                     {"C": 7.107, "H": 10.383, "N": 0.080, "O": 0.191, "MW": 100.0},
    "htpbmdibdo":                {"C": 7.107, "H": 10.383, "N": 0.080, "O": 0.191, "MW": 100.0},
    "htpbmdipu":                 {"C": 7.107, "H": 10.383, "N": 0.080, "O": 0.191, "MW": 100.0},
    # Estane 5703 / 5702-F1 (thermoplastic PU, LX-14 binder grade): the
    # reactants DB formula for these named commercial TPU grades is also a
    # variable-subscript placeholder ("CnHmN2O2" -- fixed N=2/O=2 per
    # formula unit, same 1:1 N:O ratio as the generic MDI-cured PU family
    # above), so they hit the same unresolvable-formula parser guard. No
    # grade-specific elemental assay for Estane 5703/5702-F1 was available,
    # so -- rather than fabricate an unsupported new number -- they are
    # bucketed into the same literature-backed "Generic PU / HTPB+MDI"
    # composition already used for every other MDI-cured PU/TPU binder
    # variant in this table (matches its N:O=1:1 pattern exactly). Replace
    # with a grade-specific composition if one becomes available.
    "estane5703tpu":             {"C": 7.255, "H": 10.384, "N": 0.080, "O": 0.080, "MW": 100.0},
    "estane5703":                {"C": 7.255, "H": 10.384, "N": 0.080, "O": 0.080, "MW": 100.0},
    "estane":                    {"C": 7.255, "H": 10.384, "N": 0.080, "O": 0.080, "MW": 100.0},
    "tpubinder":                 {"C": 7.255, "H": 10.384, "N": 0.080, "O": 0.080, "MW": 100.0},
    "estane5702f1tpu":           {"C": 7.255, "H": 10.384, "N": 0.080, "O": 0.080, "MW": 100.0},
    "estane5702f1":              {"C": 7.255, "H": 10.384, "N": 0.080, "O": 0.080, "MW": 100.0},
    "estane5702":                {"C": 7.255, "H": 10.384, "N": 0.080, "O": 0.080, "MW": 100.0},
    # ── Natural waxes / hydrocarbon fuels with a single defensible ──────────
    # representative formula (found by task #823's formula-coverage audit
    # carrying the "N/A"/"CnH2n+2"-style placeholders that used to silently
    # mis-parse). Same treatment as the Beeswax fix: a literature-standard
    # single-molecule stand-in, not a certified assay of a real natural
    # product/refined-fuel mixture.
    # Carnauba wax: predominantly wax esters of C20-C28 fatty acids with
    # C30-C34 fatty alcohols (Vandenburg & Wilder 1970, J. Am. Oil Chem.
    # Soc.). Representative ester: lignoceric acid (C24) + ceryl alcohol
    # (C26) -> C51H100O2 (MW 745.36).
    "carnaubawax":               {"C": 51, "H": 100, "N": 0, "O": 2, "MW": 745.36},
    "brazilwax":                 {"C": 51, "H": 100, "N": 0, "O": 2, "MW": 745.36},
    # Kerosene / RP-1: average empirical formula ~C12H24 (H/C = 2.0, MW
    # ~168), the standard representative used in Sutton & Biblarz, "Rocket
    # Propulsion Elements", for RP-1-class kerosene fuels.
    "kerosene":                  {"C": 12, "H": 24, "N": 0, "O": 0, "MW": 168.32},
    "kerosenerp1":               {"C": 12, "H": 24, "N": 0, "O": 0, "MW": 168.32},
    "kerosenerp1":             {"C": 12, "H": 24, "N": 0, "O": 0, "MW": 168.32},
    "rp1":                       {"C": 12, "H": 24, "N": 0, "O": 0, "MW": 168.32},
    # Petrolatum (petroleum jelly): USP white petrolatum is a purified blend
    # of C25-C40 saturated paraffinic/microcrystalline hydrocarbons,
    # average MW commonly cited ~420-430 g/mol -> representative C30H62
    # (MW 422.79), n-triacontane-like.
    "petrolatum":                {"C": 30, "H": 62, "N": 0, "O": 0, "MW": 422.79},
    "vaseline":                  {"C": 30, "H": 62, "N": 0, "O": 0, "MW": 422.79},
    "petrolatumvaseline":        {"C": 30, "H": 62, "N": 0, "O": 0, "MW": 422.79},
    "petrolatumvaseline":      {"C": 30, "H": 62, "N": 0, "O": 0, "MW": 422.79},
    # ── Polyethylene glycol (PEG) plasticiser grades ────────────────────────
    # Formula HO-(C2H4O)n-H; n derived from the grade's own stated average
    # MW (n = (MW-18.02)/44.05), so these are NOT arbitrary guesses -- the
    # grade number in the catalog name IS the calibration data. Same
    # fractional-atom-count style already used for the PU binder entries
    # above.
    "polyethyleneglycol400":     {"C": 17.343, "H": 36.686, "N": 0, "O": 9.672,  "MW": 400.0},
    "peg400":                    {"C": 17.343, "H": 36.686, "N": 0, "O": 9.672,  "MW": 400.0},
    "polyethyleneglycolpeg400":  {"C": 17.343, "H": 36.686, "N": 0, "O": 9.672,  "MW": 400.0},
    "polyethyleneglycolpeg400":{"C": 17.343, "H": 36.686, "N": 0, "O": 9.672,  "MW": 400.0},
    "polyethyleneglycol600":     {"C": 26.424, "H": 54.847, "N": 0, "O": 14.212, "MW": 600.0},
    "peg600":                    {"C": 26.424, "H": 54.847, "N": 0, "O": 14.212, "MW": 600.0},
    "polyethyleneglycolpeg600":  {"C": 26.424, "H": 54.847, "N": 0, "O": 14.212, "MW": 600.0},
    "polyethyleneglycolpeg600":{"C": 26.424, "H": 54.847, "N": 0, "O": 14.212, "MW": 600.0},
    "polyethyleneglycol1000":    {"C": 44.585, "H": 91.170, "N": 0, "O": 23.292, "MW": 1000.0},
    "peg1000":                   {"C": 44.585, "H": 91.170, "N": 0, "O": 23.292, "MW": 1000.0},
    "polyethyleneglycolpeg1000": {"C": 44.585, "H": 91.170, "N": 0, "O": 23.292, "MW": 1000.0},
    "polyethyleneglycolpeg1000":{"C": 44.585,"H": 91.170, "N": 0, "O": 23.292, "MW": 1000.0},
    "polyethyleneglycol2000":    {"C": 89.988, "H": 181.975,"N": 0, "O": 45.994, "MW": 2000.0},
    "peg2000":                   {"C": 89.988, "H": 181.975,"N": 0, "O": 45.994, "MW": 2000.0},
    "polyethyleneglycolpeg2000": {"C": 89.988, "H": 181.975,"N": 0, "O": 45.994, "MW": 2000.0},
    "polyethyleneglycolpeg2000":{"C": 89.988,"H": 181.975,"N": 0, "O": 45.994, "MW": 2000.0},
    "polyethyleneglycol4000":    {"C": 180.794,"H": 363.587,"N": 0, "O": 91.397, "MW": 4000.0},
    "peg4000":                   {"C": 180.794,"H": 363.587,"N": 0, "O": 91.397, "MW": 4000.0},
    "polyethyleneglycolpeg4000": {"C": 180.794,"H": 363.587,"N": 0, "O": 91.397, "MW": 4000.0},
    "polyethyleneglycolpeg4000":{"C": 180.794,"H": 363.587,"N": 0,"O": 91.397, "MW": 4000.0},
    "polyethyleneglycol6000":    {"C": 271.600,"H": 545.199,"N": 0, "O": 136.800,"MW": 6000.0},
    "peg6000":                   {"C": 271.600,"H": 545.199,"N": 0, "O": 136.800,"MW": 6000.0},
    "polyethyleneglycolpeg6000": {"C": 271.600,"H": 545.199,"N": 0, "O": 136.800,"MW": 6000.0},
    "polyethyleneglycolpeg6000":{"C": 271.600,"H": 545.199,"N": 0,"O": 136.800,"MW": 6000.0},
    "polyethyleneglycol8000":    {"C": 362.405,"H": 726.811,"N": 0, "O": 182.203,"MW": 8000.0},
    "peg8000":                   {"C": 362.405,"H": 726.811,"N": 0, "O": 182.203,"MW": 8000.0},

    # ── Named mixtures / co-crystals with a DEFINED nominal composition ────
    # (task #888) These entries are KJ-registered (and several carry BKW D/P
    # correction factors) but were stored with formula "N/A" in
    # reactants.json, so their atoms were silently EXCLUDED from the Gibbs
    # element balance whenever they were used directly as a single named
    # ingredient. Mass-ratio blends use a per-100 g basis (MW = 100.0,
    # atom counts = mol of each element per 100 g of mixture); co-crystals
    # use the true stoichiometric unit. ΔHf° companions live in _HF_KJ_MOL
    # under the same keys. Keys must mirror _norm() exactly (strips spaces,
    # hyphens and parentheses; keeps "/", "%", ".").
    # AMATOL 50/50 = TNT/AN (Meyer, Explosives).
    "amatol50/50":              {"C": 1.5410, "H": 3.5994, "N": 1.9098, "O": 3.1949, "MW": 100.0},
    # Ballistite = NC(13.25 % N)/NG 50/50 nominal (Meyer).
    "ballistite":               {"C": 1.7233, "H": 2.3993, "N": 1.1335, "O": 3.8131, "MW": 100.0},
    # CL-20/HMX co-crystal, 2:1 molar (Bolton & Matzger 2011).
    "cl20/hmxcocrystal":        {"C": 16, "H": 20, "N": 32, "O": 32, "MW": 1172.54},
    # TNT/CL-20 co-crystal, 1:1 molar.
    "tnt/cl20cocrystal":        {"C": 13, "H": 11, "N": 15, "O": 18, "MW": 665.32},
    # TATB/CL-20 co-crystal, 1:1 molar.
    "tatb/cl20cocrystal":       {"C": 12, "H": 12, "N": 18, "O": 18, "MW": 696.34},
    # INMX ~ IMX-104 nominal NTO/DNAN/HMX 53/31.7/15.3.
    "dnan/nto/hmxinmx":         {"C": 2.1416, "H": 2.1883, "N": 2.3633, "O": 2.4358, "MW": 100.0},
    # PBX-9501 = 95 % HMX / 2.5 % Estane / 2.5 % BDNPA-F; atom vector matches
    # the LLNL handbook C1.47 H2.86 N2.60 O2.69 per 100 g.
    "pbx9501hmx/htpb/bdnpa/f":  {"C": 1.47, "H": 2.86, "N": 2.60, "O": 2.69, "MW": 100.0},
    # ANFO 94/6 AN/fuel-oil (fuel oil as CH2).
    "anfopremixed":             {"C": 0.4277, "H": 5.5530, "N": 2.3487, "O": 3.5231, "MW": 100.0},
    # GAP/ADN 60/40 by mass (GAP repeat C3H5N3O).
    "gap/adn60/40blend":        {"C": 1.8165, "H": 4.3173, "N": 3.1062, "O": 1.8952, "MW": 100.0},
    # ADN/HTPB 80/20 nominal reference propellant (HTPB as C4H6 repeat).
    "ammoniumdinitramide/htpbpropellantreference":
                                {"C": 1.4790, "H": 4.7978, "N": 2.5794, "O": 2.5794, "MW": 100.0},
    # Single-base smokeless powder ≈ NC 13.15 % N (x = 2.6355 per C6 repeat).
    "smokelesspowdersinglebase":{"C": 6.0, "H": 7.3645, "N": 2.6355, "O": 10.2710, "MW": 280.73},
    # Lyddite = melt-cast picric acid.
    "lydditepicricacidbased":   {"C": 6, "H": 3, "N": 3, "O": 7, "MW": 229.10},
}

# ---------------------------------------------------------------------------
# Reactants-database CHNO fallback
#
# `_CHNO_FORMULA` covers ~30 hand-curated compounds.  Any binder or inert
# component whose name is not in that dict would silently contribute zero atoms
# to the Gibbs solver, producing wrong product distributions (H₂ dominated,
# no H₂O/N₂/CO₂).
#
# Fix: at module load time, parse every `formula` field in the reactants
# database and build a secondary lookup keyed by _norm(name/alias).
# `_CHNO_FORMULA` entries always win; the cache is the fallback only.
# ---------------------------------------------------------------------------

# Atomic weights (g/mol) for MW calculation — CHNO + common heteroatoms.
#
# Entries for metal/heavy elements (Ti, Zr, B …) that carry no CHNO atoms
# are intentionally included so that pure-metal components in the reactants
# database (metal fuels, ballistic modifiers) receive a non-zero MW and are
# added to _REACTANT_CHNO_CACHE with C=H=N=O=0.  That prevents the binder
# loop from classifying them as "unresolvable" and emitting a spurious
# detonation_warnings entry — which would be misleading, because metal fuels
# are correctly and completely excluded from the Gibbs-solver C/H/N/O balance.
_ATOMIC_MW: dict[str, float] = {
    # ── Core CHNO atoms ────────────────────────────────────────────────────
    "H": 1.008,   "C": 12.011,  "N": 14.007,  "O": 15.999,
    # ── Common heteroatoms found in explosives/propellant formulas ─────────
    "F": 18.998,  "Na": 22.990, "Mg": 24.305, "Al": 26.982,
    "Si": 28.086, "P":  30.974, "S":  32.06,  "Cl": 35.45,
    "K":  39.098, "Ca": 40.078, "Fe": 55.845, "Cu": 63.546,
    "Zn": 65.38,  "Br": 79.904, "Rb": 85.468, "Sr": 87.62,
    "Mo": 95.96,  "Cs": 132.905,"Ba": 137.327,"Pb": 207.2,
    "Li": 6.941,  "V":  50.942,  "I":  126.904,
    # ── Metal fuels and ballistic modifiers (no CHNO, included for MW) ─────
    "B":  10.811, "Ti": 47.867, "Cr": 51.996, "Mn": 54.938,
    "Co": 58.933, "Ni": 58.693, "Ga": 69.723, "Ge": 72.630,
    "As": 74.922, "Se": 78.971, "Nb": 92.906, "Ag": 107.868,
    "Sn": 118.710,"Sb": 121.760,"Hf": 178.49, "W":  183.84,
    "Re": 186.207,"Hg": 200.592,"In": 114.818,"Bi": 208.980,
    "Zr": 91.224, "La": 138.905,"Ce": 140.116,"Pr": 140.908,
    "Nd": 144.242,"Pt": 195.084,"U":  238.029, "Pu": 244.0,
}

_ELEMENT_TOKEN_RE = re.compile(r"[A-Z][a-z]?")
_LEADING_NUMBER_RE = re.compile(r"\d+(?:\.\d+)?")

# Formula strings that are placeholders / "no data" markers rather than real
# chemistry — must never reach the tokenizer.  Matched case-insensitively
# against the whole (trimmed) string.  "N/A" is the big one: the naive regex
# used to match the literal "N" inside "N/A" as elemental nitrogen, silently
# turning every "no formula on file" component into 1 mol of pure N per
# formula unit (task #823 — this is what corrupted RDX/Beeswax results).
_PLACEHOLDER_FORMULAS: frozenset[str] = frozenset({
    "n/a", "na", "n.a.", "none", "unknown", "tbd", "n.d.", "nd", "-",
    "variable", "proprietary", "mixture", "n/d", "?",
})


def _parse_formula_segment(s: str) -> "tuple[dict[str, float], float, bool]":
    """Parse one Hill-notation segment (no top-level '·' adducts).

    Handles nested parenthesised/bracketed groups with an integer or decimal
    multiplier (e.g. "(NO3)2.83", "Ca(OH)2"), and polymer repeat-unit
    notation with an unspecified degree of polymerisation ("(C4H6)n") — the
    per-gram elemental *ratio* of a repeat unit is exact regardless of chain
    length, so stripping a bare trailing "n"/"m"/"x" multiplier is valid.

    Returns (counts, mw, ok).  ok=False means the segment contains something
    that cannot be resolved to a definite formula without more information
    — a variable subscript ("CnH2n+2"), an unspecified-ratio copolymer list
    ("(A-B-C)n"), an unknown element symbol, or stray characters — and the
    caller must treat the whole formula as unresolved rather than guess.
    """
    counts: dict[str, float] = {}
    mw = 0.0
    if "-" in s:
        # Copolymer / monomer-list notation (e.g. "(C4H6-C3H3N)n") — the
        # relative ratio of monomers is not encoded in the string, so the
        # per-gram composition is genuinely indeterminate. Bail out rather
        # than silently summing atoms as if it were one repeat unit.
        return counts, 0.0, False
    i, n = 0, len(s)
    while i < n:
        ch = s[i]
        if ch in "([":
            close = ")" if ch == "(" else "]"
            depth = 1
            j = i + 1
            while j < n and depth > 0:
                if s[j] == ch:
                    depth += 1
                elif s[j] == close:
                    depth -= 1
                j += 1
            if depth != 0:
                return counts, 0.0, False  # unbalanced bracket
            inner = s[i + 1:j - 1]
            k = j
            if k < n and s[k] in "nmx" and (k + 1 == n or not s[k + 1].isalnum()):
                # Bare "n"/"m"/"x" degree-of-polymerisation marker: the
                # repeat unit's own ratio is unaffected by the (unknown)
                # multiplier, so treat it as ×1 rather than rejecting.
                mult = 1.0
                i = k + 1
            else:
                num_match = _LEADING_NUMBER_RE.match(s, k)
                if num_match:
                    mult = float(num_match.group(0))
                    i = num_match.end()
                else:
                    mult = 1.0
                    i = k
            inner_counts, inner_mw, inner_ok = _parse_formula_segment(inner)
            if not inner_ok:
                return counts, 0.0, False
            for el, c in inner_counts.items():
                counts[el] = counts.get(el, 0.0) + c * mult
            mw += inner_mw * mult
            continue
        m = _ELEMENT_TOKEN_RE.match(s, i)
        if not m:
            # Unexpected character at a token boundary: a stray variable
            # ("n" in "CnH2n+2"), an operator ("+", "/"), digits with no
            # preceding element, etc. — not a resolvable formula.
            return counts, 0.0, False
        token = m.group(0)
        j = m.end()
        if token not in _ATOMIC_MW:
            # A greedy 2-letter guess (e.g. "Cn" from "CnH2n+2") that isn't a
            # real element symbol — retry as the bare 1-letter element only
            # if THAT alone is real; otherwise this isn't a valid formula.
            if len(token) == 2 and token[0] in _ATOMIC_MW:
                token = token[0]
                j = i + 1
            else:
                return counts, 0.0, False
        num_match = _LEADING_NUMBER_RE.match(s, j)
        if num_match:
            count = float(num_match.group(0))
            j = num_match.end()
        else:
            count = 1.0
        counts[token] = counts.get(token, 0.0) + count
        mw += _ATOMIC_MW[token] * count
        i = j
    return counts, mw, True


def _parse_formula_chno(formula: str) -> "dict[str, float] | None":
    """Parse a Hill-notation molecular formula into {C, H, N, O, MW}.

    Non-CHNO elements (Cl, K, Al …) contribute to MW only. Returns None
    when the formula is empty, a placeholder string ("N/A", "unknown", …),
    contains a variable/unspecified subscript ("CnH2n+2"), an
    unspecified-ratio copolymer list, an unknown element symbol, or any
    other construct that cannot be resolved to a definite formula — callers
    must treat None as "unresolved" (fall through to the
    could-not-be-resolved warning path), never guess a fixed value.
    """
    if not formula:
        return None
    f = formula.strip()
    if not f:
        return None
    # A bare, correctly-cased element symbol (e.g. "Na" for sodium metal) is
    # a real formula, not a placeholder marker, even though it collides with
    # the case-insensitive "N/A" placeholder text below — check it first so
    # metal fuels like sodium aren't silently swallowed as "no data on file".
    if f not in _ATOMIC_MW and f.lower() in _PLACEHOLDER_FORMULAS:
        return None
    total_counts: dict[str, float] = {}
    total_mw = 0.0
    # Hydrate/adduct notation, e.g. "C6H3N3O8Pb·Pb(OH)2" or "CuSO4·5H2O":
    # each "·"-separated part is a distinct, fully-present formula unit
    # (optionally with a leading stoichiometric count like "5H2O"), unlike
    # "-" inside a bracketed group which denotes an unspecified-ratio
    # copolymer and must be rejected.
    for part in f.replace("\u00b7", "\u00b7").split("\u00b7"):
        part = part.strip()
        if not part:
            return None
        lead_match = _LEADING_NUMBER_RE.match(part)
        mult = 1.0
        rest = part
        if lead_match:
            mult = float(lead_match.group(0))
            rest = part[lead_match.end():]
        counts, mw, ok = _parse_formula_segment(rest)
        if not ok:
            return None
        for el, c in counts.items():
            total_counts[el] = total_counts.get(el, 0.0) + c * mult
        total_mw += mw * mult
    if total_mw <= 0:
        return None
    return {
        "C":  total_counts.get("C", 0.0),
        "H":  total_counts.get("H", 0.0),
        "N":  total_counts.get("N", 0.0),
        "O":  total_counts.get("O", 0.0),
        "MW": round(total_mw, 4),
    }


def _build_reactant_chno_cache() -> "dict[str, dict[str, float]]":
    """Load reactants.json and build a {_norm(name): CHNO_dict} lookup.

    Entries already present in _CHNO_FORMULA are intentionally skipped so the
    hand-curated values always win.  Silently returns an empty dict when the
    data file cannot be found or parsed.

    Every formula string that fails to resolve (placeholder, variable
    subscript, unknown element, …) is counted and logged once at import time
    — a visible startup signal instead of a silent `continue` — so a newly
    added reactant with a broken formula string surfaces immediately rather
    than corrupting downstream Gibbs-solver results (task #823).
    """
    cache: dict[str, dict[str, float]] = {}
    unresolved = 0
    data_path = Path(__file__).parent.parent.parent / "data" / "reactants.json"
    try:
        with open(data_path, encoding="utf-8") as fh:
            payload = json.load(fh)
        for entry in payload.get("reactants", []):
            formula = entry.get("formula") or ""
            chno = _parse_formula_chno(formula)
            if chno is None:
                if formula.strip():
                    unresolved += 1
                continue
            names: list[str] = [entry.get("name", "")] + list(entry.get("aliases") or [])
            for name in names:
                key = _norm(name)
                if not key:
                    continue
                # _CHNO_FORMULA wins — skip if already there
                if key in _CHNO_FORMULA:
                    continue
                if key not in cache:
                    cache[key] = chno
        if unresolved:
            logger.info(
                "_build_reactant_chno_cache: %d reactants.json formula string(s) "
                "could not be resolved to a definite CHNO formula (placeholder, "
                "variable subscript, or unrecognised element) and were skipped; "
                "affected components fall back to the could-not-be-resolved "
                "detonation warning instead of a computed formula.",
                unresolved,
            )
    except Exception:  # file missing, JSON error, etc. — non-fatal
        pass
    return cache


# ---------------------------------------------------------------------------
# AP grade-alias detection (task-199)
#
# The canonical keys for ammonium perchlorate in _KJ_PARAMS are "ap",
# "ammonium perchlorate", and "nh4clo4".  Every other key whose KJ
# parameters match those canonical values (same N and rho_tmd) is a
# particle-size or trade-name alias.  This set is derived once at module
# load time so it automatically picks up entries added by later tasks
# (e.g. Chemring / Daicel / Kerox trade names from task-198).
# ---------------------------------------------------------------------------
_AP_CANONICAL_NORMALIZED: frozenset[str] = frozenset({
    "ap", "ammoniumperchlorate", "nh4clo4",
})

def _norm(k: str) -> str:
    # Strips spaces, hyphens, and parentheses so a hand-curated override key
    # (always written without punctuation, e.g. "polyurethanegeneric") reliably
    # matches the reactants database's canonical name, which often carries a
    # parenthetical qualifier (e.g. "Polyurethane (generic)" -> without this,
    # normalizes to "polyurethane(generic)" and silently never matches
    # "polyurethanegeneric" -- the exact bug that let the PU "could not be
    # resolved to a CHNO formula" warning resurface after being "fixed").
    return (
        k.strip().lower()
        .replace(" ", "")
        .replace("-", "")
        .replace("(", "")
        .replace(")", "")
    )

# Built once at module load (after _norm is defined); ~2 ms; never mutated.
_REACTANT_CHNO_CACHE: dict[str, dict[str, float]] = _build_reactant_chno_cache()


def _build_ambiguous_alias_norms() -> "frozenset[str]":
    """Normalised names/aliases that map to more than one distinct CHNO
    formula across reactants.json — e.g. "CA" is an alias for both Calcium
    metal (Ca, zero CHNO atoms) and Cyanuric acid (C3H3N3O3). The plain
    cache-building pass above silently keeps whichever entry it saw first
    for a colliding key, which is fine for *known* direct-name lookups
    (unchanged, existing behaviour) but is too risky to reuse as a fallback
    candidate for a name the direct lookup couldn't already match — see
    _resolve_binder_chno.
    """
    seen: dict[str, dict[str, float]] = {}
    ambiguous: set[str] = set()
    data_path = Path(__file__).parent.parent.parent / "data" / "reactants.json"
    try:
        with open(data_path, encoding="utf-8") as fh:
            payload = json.load(fh)
        for entry in payload.get("reactants", []):
            chno = _parse_formula_chno(entry.get("formula") or "")
            if chno is None:
                continue
            for name in [entry.get("name", "")] + list(entry.get("aliases") or []):
                key = _norm(name)
                if not key:
                    continue
                prior = seen.get(key)
                if prior is None:
                    seen[key] = chno
                elif prior != chno:
                    ambiguous.add(key)
    except Exception:  # file missing, JSON error, etc. — non-fatal
        pass
    return frozenset(ambiguous)


# Built once at module load; used only to make the parenthetical-qualifier
# fallback in _resolve_binder_chno() below conservative.
_AMBIGUOUS_ALIAS_NORMS: "frozenset[str]" = _build_ambiguous_alias_norms()

_PAREN_QUALIFIER_RE = re.compile(r"^(?P<before>.*\S)\s*\((?P<inside>[^()]+)\)\s*$")


def _resolve_binder_chno(name: str) -> "dict[str, float] | None":
    """Resolve a binder/filler component name to a CHNO formula dict.

    Direct lookup (_CHNO_FORMULA then _REACTANT_CHNO_CACHE, both keyed by
    _norm()) only matches a name that is *exactly* a known canonical name or
    alias. That silently fails for perfectly well-known compounds typed or
    labelled with an extra parenthetical qualifier the database doesn't
    carry verbatim — e.g. "Hydroxyl-terminated polybutadiene (HTPB)" and
    "HTPB (hydroxyl-terminated polybutadiene)" both miss the canonical
    "HTPB (R-45M)" entry (alias "hydroxyl-terminated polybutadiene") even
    though the compound is fully characterised, and "Aluminium powder
    (micron)" misses the plain "Aluminium powder" entry the same way.

    Fix: if the direct lookup misses and the name has a single trailing
    "(...)" qualifier, retry the lookup against the text *before* the
    parenthesis and the text *inside* it — each still requires an exact
    dictionary hit. This deliberately does NOT do open-ended prefix/substring
    matching the way _resolve_kj() does: the CHNO lookup pool spans ~2000
    reactants.json entries and their aliases, many of them short ("AN",
    "AP", "al"), so prefix matching there risks silently matching an
    unrelated compound (see the "al " substring bug in memory — "special
    wax" once false-matched an aluminium check). Stripping/extracting a
    parenthetical only ever produces an already-known literal candidate
    name, so it can't accidentally swallow an unrelated formula.
    """
    def _lookup(n: str) -> "dict[str, float] | None":
        key = _norm(n)
        if not key:
            return None
        return _CHNO_FORMULA.get(key) or _REACTANT_CHNO_CACHE.get(key)

    direct = _lookup(name)
    if direct is not None:
        return direct

    m = _PAREN_QUALIFIER_RE.match(name.strip())
    if m:
        for candidate in (m.group("before"), m.group("inside")):
            key = _norm(candidate)
            # Refuse a candidate whose normalised form is a genuinely
            # ambiguous alias (maps to >1 distinct compound elsewhere in the
            # database) — better to fall through to the "unresolved" warning
            # than silently substitute the wrong compound.
            if not key or key in _AMBIGUOUS_ALIAS_NORMS:
                continue
            found = _CHNO_FORMULA.get(key) or _REACTANT_CHNO_CACHE.get(key)
            if found is not None:
                return found
    return None

def _build_reactant_hf_cache() -> "tuple[dict[str, float], set[str]]":
    """Load reactants.json and build a {_norm(name): hf_kj_mol} lookup.

    Task #888: detonating components whose CHNO tuple is absent from
    bkw_eos._EXPLOSIVE_DHF_KJ_MOL and whose name is absent from _HF_KJ_MOL
    previously had NO ΔHf° source at all — the T_CJ absolute-enthalpy energy
    balance silently fell through to fingerprint/empirical tiers that can
    bias T_CJ by hundreds of kelvin.  reactants.json carries a literature
    ``hf_kj_mol`` for most entries; cache it here as the LAST-priority
    fallback (see _resolve_he_dhf_kj_mol).

    Alias keys that are known-ambiguous across the database
    (_AMBIGUOUS_ALIAS_NORMS) are skipped — a ΔHf° from the wrong compound is
    worse than falling through to the warning path.  Primary entry names are
    always registered (first-wins on the rare duplicate).
    """
    cache: dict[str, float] = {}
    conflicts: set[str] = set()
    data_path = Path(__file__).parent.parent.parent / "data" / "reactants.json"
    try:
        with open(data_path, encoding="utf-8") as fh:
            payload = json.load(fh)
        for entry in payload.get("reactants", []):
            hf = entry.get("hf_kj_mol")
            if hf is None:
                continue
            try:
                hf = float(hf)
            except (TypeError, ValueError):
                continue
            primary = entry.get("name", "")
            for idx, name in enumerate([primary] + list(entry.get("aliases") or [])):
                key = _norm(name)
                if not key:
                    continue
                if idx > 0 and key in _AMBIGUOUS_ALIAS_NORMS:
                    continue   # ambiguous alias — do not guess
                if key in cache:
                    # Task #888 review fix: reactants.json contains duplicate
                    # rows (and alias collisions) with CONFLICTING hf values
                    # for the same normalised name. First-wins would silently
                    # pick one of them; instead mark the key as conflicted so
                    # it is dropped below — no value is better than a coin
                    # flip between two different heats of formation.
                    prev = cache[key]
                    if abs(prev - hf) > max(0.5, 0.01 * max(abs(prev), abs(hf))):
                        conflicts.add(key)
                else:
                    cache[key] = hf
    except Exception:  # file missing, JSON error, etc. — non-fatal
        pass
    for key in conflicts:
        cache.pop(key, None)
    return cache, conflicts


# Built once at module load; consulted only as the last-priority ΔHf°
# fallback for detonating components (task #888). Keys with conflicting
# duplicate values in reactants.json are EXCLUDED from the cache and listed
# in _REACTANT_HF_CONFLICTS (audited by
# scripts/audit_detonation_registration.py).
_REACTANT_HF_CACHE, _REACTANT_HF_CONFLICTS = _build_reactant_hf_cache()


_AP_KJ_REF = _KJ_PARAMS["ap"]
_AP_GRADE_ALIAS_NORMALIZED: frozenset[str] = frozenset(
    _norm(k)
    for k, v in _KJ_PARAMS.items()
    if _norm(k) not in _AP_CANONICAL_NORMALIZED
    and v.get("N") == _AP_KJ_REF["N"]
    and v.get("rho_tmd") == _AP_KJ_REF["rho_tmd"]
)

# RDX grade-alias detection (task-239)
# Canonical keys for cyclotrimethylenetrinitramine (RDX). Every other _KJ_PARAMS
# entry with matching N and rho_tmd is a particle-size grade alias.
_RDX_CANONICAL_NORMALIZED: frozenset[str] = frozenset({
    "rdx", "cyclotrimethylenetrinitramine", "hexogen",
})

_RDX_KJ_REF = _KJ_PARAMS["rdx"]
_RDX_GRADE_ALIAS_NORMALIZED: frozenset[str] = frozenset(
    _norm(k)
    for k, v in _KJ_PARAMS.items()
    if _norm(k) not in _RDX_CANONICAL_NORMALIZED
    and v.get("N") == _RDX_KJ_REF["N"]
    and v.get("rho_tmd") == _RDX_KJ_REF["rho_tmd"]
)

# HMX grade-alias detection (task-239)
# Canonical keys for cyclotetramethylenetetranitramine (HMX). Every other _KJ_PARAMS
# entry with matching N and rho_tmd is a particle-size grade alias.
_HMX_CANONICAL_NORMALIZED: frozenset[str] = frozenset({
    "hmx", "cyclotetramethylenetetranitramine", "octogen",
})

_HMX_KJ_REF = _KJ_PARAMS["hmx"]
_HMX_GRADE_ALIAS_NORMALIZED: frozenset[str] = frozenset(
    _norm(k)
    for k, v in _KJ_PARAMS.items()
    if _norm(k) not in _HMX_CANONICAL_NORMALIZED
    and v.get("N") == _HMX_KJ_REF["N"]
    and v.get("rho_tmd") == _HMX_KJ_REF["rho_tmd"]
)

# ---------------------------------------------------------------------------
# Standard heats of formation (kJ/mol) for common HE compounds.
# Source: JANAF Thermochemical Tables 4th ed.; Dobratz LLNL Explosives Handbook.
# Used to compute Hf / Ef reactant echo shown in the detonation report.
# ---------------------------------------------------------------------------
_HF_KJ_MOL: dict[str, float] = {
    # Sources: EXPLO5 V6.06.01 Appendix A (confirmed); NIST WebBook; Dobratz LLNL (1985).
    #
    # NOTE (Task #819): this table (solid/crystalline ΔHf°, used for Hf/Ef
    # display and Q_det_calorimetric) intentionally differs from
    # bkw_eos.py::_EXPLOSIVE_DHF_KJ_MOL for HMX and TATB. The bkw_eos table
    # feeds the T_CJ absolute-enthalpy energy balance and was calibrated
    # (bisected against EXPLO5 BKWN T_CJ) rather than sourced from a single
    # literature ΔHf° convention — e.g. HMX's +104.8 there is close to
    # ΔHf°(solid) + ΔH_sublimation (≈75 + 30 kJ/mol), consistent with a
    # gas-phase/energy-balance convention, while this table's +74.9 kJ/mol is
    # the standard crystalline ΔfH° (NIST WebBook / Dobratz LLNL) that
    # EXPLO5's own reported Hf output also uses. Do not "unify" these two
    # tables without fresh EXPLO5 ground-truth data — they serve different
    # purposes and were independently calibrated against different targets.
    # TNT: −261.3 kJ/kg × 227.13 g/mol = −59.4 kJ/mol (CONFIRMED EXPLO5 V6.06.01)
    "tnt":                               -59.4,
    "tntequivalent":                     -59.4,
    # RDX: NIST WebBook 2023
    "rdx":                               +70.7,
    "cyclotrimethylenetrinitramine":     +70.7,
    "hexogen":                           +70.7,
    # HMX: NIST WebBook 2023 (crystalline, 298.15 K)
    "hmx":                               +74.9,
    "cyclotetramethylenetetranitramine": +74.9,
    "octogen":                           +74.9,
    # PETN: LLNL Explosives Handbook (Dobratz 1985)
    "petn":                             -538.5,
    "pentaerythritoltetranitrate":      -538.5,
    # TATB: NIST/LLNL (2015)
    "tatb":                             -154.7,
    # CL-20 (ε-HNIW): recalibrated (Task #821) from +365.4 (literature,
    # Politzer 2012) to +397.8 kJ/mol (EXPLO5 V6 database convention).
    # +397.8 kJ/mol → +908.0 kJ/kg, matching the EXPLO5 V6 BKWN Hf/Ef targets
    # (907.8 / 992.7 kJ/kg) within 0.1%; the +365.4 literature value under-
    # predicted Hf by −8.1% and Ef by −7.4%.
    "cl20":                             +397.8,
    "hniw":                             +397.8,
    "hexanitrohexaazaisowurtzitane":    +397.8,
    "epsiloncl20":                      +397.8,
    # Octanitrocubane (ONC): no experimental ΔHf° has been published for bulk
    # ONC (never synthesised beyond mg scale). +100.0 kJ/mol is an engineering
    # estimate — see _KJ_PARAMS["octanitrocubane"] above for the derivation
    # and its reconciliation against this engine's own heat-of-explosion
    # figure for ONC (components_data.py).
    "octanitrocubane":                  +100.0,
    "octanitrocubaneonc":               +100.0,
    "octonitrocubaneonc":               +100.0,
    "octonitrocubane":                  +100.0,
    "onc":                              +100.0,
    "nto":                              -130.0,
    "nitrotriazolone":                  -130.0,
    "nq":                                -92.6,
    "nitroguanidine":                    -92.6,
    "fox7":                             -133.0,
    "dnan":                             -226.0,
    "tetryl":                            +33.7,
    # 1,3,6,8-tetranitrocarbazole: Šarlauskas et al. (2025), CEJEM 22(4).
    "tnc":                               -18.9,
    "1,3,6,8tetranitrocarbazole":        -18.9,
    "1,3,6,8tetranitro9hcarbazole":      -18.9,
    "nirosan":                           -18.9,
    "ng":                               -370.3,
    "nitroglycerin":                    -370.3,
    "nitroglycerine":                   -370.3,
    "nc":                               -680.0,
    "nitrocellulose":                   -680.0,
    "an":                               -365.1,
    "ammoniumnitrate":                  -365.1,

    # ── Named mixtures / co-crystals (task #888) ────────────────────────────
    # Companions to the _CHNO_FORMULA blend entries added for task #888 —
    # kJ per "mole" of the SAME formula unit defined there (per-100 g basis
    # for mass-ratio blends, true stoichiometric unit for co-crystals).
    # Computed as the mass-weighted sum of this table's own per-component
    # values, so blends stay convention-consistent with their ingredients.
    "amatol50/50":                       -241.1,
    "ballistite":                        -205.9,
    "cl20/hmxcocrystal":                 +870.5,
    "tnt/cl20cocrystal":                 +338.4,
    "tatb/cl20cocrystal":                +243.1,
    "dnan/nto/hmxinmx":                   -85.3,
    "pbx9501hmx/htpb/bdnpa/f":            +19.9,
    "anfopremixed":                      -437.6,
    "gap/adn60/40blend":                  +22.4,
    "ammoniumdinitramide/htpbpropellantreference": -103.3,
    "smokelesspowdersinglebase":         -705.4,
    "lydditepicricacidbased":            -217.9,

    # ── Task #891: ΔHf° for newly-KJ-registered compounds (kJ/mol) ────────────
    # Sources: NIST WebBook; Dobratz/Crawford LLNL-1985; Meyer/Köhler/Homburg 2007;
    # Akhavan 2004; Cooper 1996 (Engineering of Explosives); Fischer et al. JACS 2012.
    # Where multiple literature values exist the most cited one is used; uncertainty
    # noted in comments. All values are crystalline-phase standard enthalpies (298 K).

    # DATB — LLNL Dobratz 1985; −73.6 kJ/mol (solid)
    "diaminotrinitrobenzene":            -73.6,
    "datb":                              -73.6,

    # DINGU (1,4-dinitroglycoluril) — Meyer 2007; +58.5 kJ/mol
    "1,4dinitroglycoluril":              +58.5,
    "dingu":                             +58.5,

    # TNAZ — Licht et al. 2000 / LLNL; −101.4 kJ/mol (liquid → correct to solid ≈−95)
    "1,3,3trinitroazetidine":            -95.0,
    "tnaz":                              -95.0,

    # BTF (benzotrifuroxan) — Ostmark et al. 1991; +280.0 kJ/mol
    "btf":                               +280.0,
    "benzotrifuroxan":                   +280.0,

    # TNB — NIST/Dobratz; −22.3 kJ/mol
    "trinitrobenzene":                   -22.3,
    "tnb":                               -22.3,

    # Styphnic acid (trinitroresorcinol) — NIST; −392.0 kJ/mol
    "styphnicacid":                      -392.0,
    "trinitroresorcinol":                -392.0,
    "tnrs":                              -392.0,

    # 2,4,6-Trinitroaniline (picramide) — NIST; −119.4 kJ/mol
    "2,4,6trinitroaniline":              -119.4,
    "picramide":                         -119.4,

    # ORDX — Manser 1985 estimate; −120.0 kJ/mol
    "ordx":                              -120.0,

    # TKX-50 — Fischer et al. JACS 2012; −154.0 kJ/mol (same as reactants.json value)
    "tkx50":                             -154.0,

    # BCHMX (bicyclo-HMX, C6H8N8O8) — estimate from HMX analogue; −74.0 kJ/mol
    "bchmxbicyclohmx":                   -74.0,
    "bicyclohmx":                        -74.0,

    # TNAD — Liu 2005; −98.0 kJ/mol
    "tnad":                              -98.0,

    # ETN (erythritol tetranitrate) — NIST; −590.0 kJ/mol (same as reactants.json)
    "erythritoltetranitrate":            -590.0,
    "etn":                               -590.0,

    # MHN (mannitol hexanitrate) — Dobratz 1985 estimate; −875.0 kJ/mol
    "mannitolhexanitrate":               -875.0,
    "mhn":                               -875.0,

    # HNB — NIST estimate; +98.0 kJ/mol (same as reactants.json)
    "hexanitrobenzene":                  +98.0,
    "hnb":                               +98.0,

    # Dipicramide (DIPAM) — Dobratz 1985; −115.0 kJ/mol
    "dipicramide":                       -115.0,
    "dipam":                             -115.0,

    # Hexanitrodiphenylamine — estimate; −180.0 kJ/mol
    "hexanitrodiphenylamine":            -180.0,

    # Heptanitrocubane — Zhang 2005 calculated; +150.0 kJ/mol (estimated)
    "heptanitrocubane":                  +150.0,

    # Nitroform — NIST; −23.6 kJ/mol
    "nitroform":                         -23.6,
    "trinitromethane":                   -23.6,

    # TAGN — NIST estimate; −300.0 kJ/mol
    "tagn":                              -300.0,
    "triaminoguanidiniumnitrate":        -300.0,

    # TNAAP — estimate; −80.0 kJ/mol
    "tnaap":                             -80.0,

    # Tetrazene/Tetracene — NIST; +460.0 kJ/mol
    "tetrazene":                         +460.0,

    # 2,4-DNT — NIST; −155.0 kJ/mol
    "2,4dinitrotoluene":                 -155.0,

    # 2,6-DNT — NIST; −148.0 kJ/mol
    "2,6dinitrotoluene":                 -148.0,

    # Trinitroanisole (TNA) — Dobratz 1985; −182.0 kJ/mol
    "2,4,6trinitroanisole":              -182.0,
    "trinitroanisole":                   -182.0,

    # RNTT — estimate; +50.0 kJ/mol
    "trinitrotriazine":                  +50.0,
    "rntt":                              +50.0,

    # DNU (1,3-dinitrourea) — NIST; −120.0 kJ/mol
    "dnu":                               -120.0,
    "1,3dinitrourea":                    -120.0,

    # Ammonium picrate (Explosive D) — NIST; −299.3 kJ/mol
    "ammoniumpicrate":                   -299.3,
    "nh4pic":                            -299.3,

    # Trinitronaphthalene — NIST estimate; −52.0 kJ/mol
    "trinitronaphthalene":               -52.0,

    # Dipicramide/DIPAM compound entries
    "dipicramidedipam":                  -115.0,

    # Picramic acid — NIST; −230.0 kJ/mol
    "picramicacid":                      -230.0,

    # 2,6-Dinitroanisole — NIST estimate; −200.0 kJ/mol
    "2,6dinitroanisole":                 -200.0,

    # DNAF — estimate; −150.0 kJ/mol
    "dinitroaminofurazan":               -150.0,
    "dnaf":                              -150.0,

    # MDNI — reactants.json −20.0 kJ/mol (verified from paper)
    "mdni":                              -20.0,
    "1methyl4,5dinitroimidazole":        -20.0,

    # DAF — estimate; −10.0 kJ/mol
    "diaminofurazan":                    -10.0,
    "daf":                               -10.0,

    # ISDN — NIST; −382.0 kJ/mol
    "isosorbidedinitrate":               -382.0,
    "isdn":                              -382.0,

    # DEGDN — Dobratz; −430.0 kJ/mol
    "diethyleneglycoldinitrate":         -430.0,
    "degdn":                             -430.0,

    # PGDN — NIST; −382.0 kJ/mol
    "propyleneglycoldinitrate":          -382.0,
    "pgdn":                              -382.0,

    # Glycerol dinitrate — NIST estimate; −340.0 kJ/mol
    "glyceroldinitrate":                 -340.0,

    # Pentaerythritol dinitrate — NIST estimate; −590.0 kJ/mol
    "pentaerythritoldinitrate":          -590.0,

    # TMPTN — estimate; −500.0 kJ/mol
    "trimethylolpropanetrinitrate":      -500.0,
    "tmptn":                             -500.0,

    # Me-NENA — reactants.json −295.0 kJ/mol
    "menena":                            -295.0,
    "methylnena":                        -295.0,

    # Et-NENA — reactants.json −288.0 kJ/mol
    "etnena":                            -288.0,
    "ethylnena":                         -288.0,

    # Bu-NENA — reactants.json −285.0 kJ/mol
    "bunena":                            -285.0,

    # BDNPA — Dobratz estimate; −600.0 kJ/mol
    "bdnpa":                             -600.0,

    # BDNPF — Dobratz estimate; −580.0 kJ/mol
    "bdnpf":                             -580.0,

    # TNEM — estimate; −280.0 kJ/mol
    "tnem":                              -280.0,

    # BNFF — reactants.json −300.0 kJ/mol
    "bnff":                              -300.0,

    # FEFO — reactants.json −340.0 kJ/mol
    "fefo":                              -340.0,

    # Isobutyl nitrate — estimate; −350.0 kJ/mol
    "isobutylnitrate":                   -350.0,

    # n-Butyl nitrate — estimate; −350.0 kJ/mol
    "nbutylnitrate":                     -350.0,

    # 2-Ethylhexyl nitrate — estimate; −400.0 kJ/mol
    "2ethylhexylnitrate":                -400.0,

    # Isopropyl nitrate — estimate; −335.0 kJ/mol
    "isopropylnitrate":                  -335.0,

    # Trinitronaphthalene-2-ol — estimate; −100.0 kJ/mol
    "trinitronaphthalene2ol":            -100.0,

    # Hexanitrocubane (HNC) — estimate; +100.0 kJ/mol
    "hexanitrocubane":                   +100.0,
    "hnc":                               +100.0,

    # GUDN (FOX-12) — NIST; −250.0 kJ/mol (same as reactants.json)
    "gudn":                              -250.0,
    "fox12":                             -250.0,

    # TNA (tetranitroaniline) — estimate; −80.0 kJ/mol
    "tnatetranitroaniline":              -80.0,
    "tetranitroaniline":                 -80.0,

    # TNGU (SORGUYL) — estimate; −50.0 kJ/mol
    "tngu":                              -50.0,
    "sorguyl":                           -50.0,
    "tetranitroglycoluril":              -50.0,

    # IMX-101 — NIST/NTO-based; −130.0 kJ/mol
    "imx101":                            -130.0,

    # TEGDN — estimate; −440.0 kJ/mol
    "tegdn":                             -440.0,
    "tgdn":                              -440.0,
    "triethyleneglycoldinitrate":        -440.0,

    # DNPP — estimate; −30.0 kJ/mol
    "dnpp":                              -30.0,

    # DNTF — estimate; −50.0 kJ/mol
    "dntf":                              -50.0,

    # PATO — estimate; −100.0 kJ/mol
    "pato":                              -100.0,

    # TACOT — estimate; −80.0 kJ/mol
    "tacot":                             -80.0,

    # Heptanitrocubane ΔHf° already above
    # DAAT — estimate from nitrogen-rich compound
    "daat":                              +200.0,

    # 1,5-Dinitrobiuret — estimate; −80.0 kJ/mol
    "1,5dinitrobiuret":                  -80.0,

    # Diaminoglyoxime — estimate; −30.0 kJ/mol
    "diaminoglyoxime":                   -30.0,

    # Dihydroxylammonium bistetrazole (TKX-50 variant) — estimate; −106.0 kJ/mol
    "dihydroxylammonium5,5bistetrazole1,1diolate":     -106.0,
    "dihydroxylammonium5,5'bistetrazole1,1'diolate":   -106.0,

    # 5,5'-Hydrazinediylbis(1H-tetrazole) — estimate; +250.0 kJ/mol
    "5,5'hydrazine1,2diylbis1htetrazole":  +250.0,
    "hydrazinediylbistetrazole":           +250.0,

    # HMTD — estimate; −400.0 kJ/mol
    "hmtd":                              -400.0,

    # TATP — estimate; −500.0 kJ/mol
    "tatp":                              -500.0,

    # LAX-112 — estimate; −350.0 kJ/mol
    "lax112":                            -350.0,

    # DMEDNA — estimate; −200.0 kJ/mol
    "dmedna":                            -200.0,

    # k-6 / diethylene glycol mononitrate — estimate; −300.0 kJ/mol
    "k6diethyleneglycolmononitrate":     -300.0,
    "k6":                                -300.0,

    # DNNC — estimate; −350.0 kJ/mol
    "dnnc":                              -350.0,

    # AzPN — estimate; −100.0 kJ/mol
    "azpn":                              -100.0,

    # TNETB — estimate; −700.0 kJ/mol
    "tnetb":                             -700.0,

    # Trinitrofluorenone — estimate; −80.0 kJ/mol
    "trinitrofluorenone":                -80.0,

    # DNDA-5 — estimate; −450.0 kJ/mol
    "dnda5":                             -450.0,

    # Amyl NENA — estimate; −280.0 kJ/mol
    "amylnena":                          -280.0,

    # Isobutyl/Isopropyl NENA — estimates
    "isobutylnena":                      -285.0,
    "isopropylnena":                     -288.0,

    # N,N'-Dinitropiperazine — estimate; −50.0 kJ/mol
    "n,n'dinitropiperazine":             -50.0,

    # LX-19 blend ΔHf° (CL-20/Estane): ≈ CL-20 dominant contribution
    "lx19":                              +381.6,
    "lx19cl20/estane":                   +381.6,

    # K-6 DAAFF (1,3-diamino-2,4,6-trinitro-5-fluorobenzene) C6H4FN5O6
    # Estimate: similar to picramide (CHNO analogue) at −119 kJ/mol; F sub ≈ +19 → −100 kJ/mol
    "k6daaff(1,3diamino2,4,6trinitro5fluorobenzene)": -100.0,
    "k6daaff1,3diamino2,4,6trinitro5fluorobenzene":   -100.0,
    "k6daaff":                           -100.0,

    # K-6 KDNP (potassium 4,6-dinitro-7-hydroxybenzofuroxan) C6HKN4O8
    # Estimate: similar to styphnate salts ≈ −200 kJ/mol
    "k6kdnp(potassium4,6dinitro7hydroxybenzofuroxan)": -200.0,
    "k6kdnppotassium4,6dinitro7hydroxybenzofuroxan":   -200.0,
    "k6kdnp":                            -200.0,

    # ── Primary-name _norm() keys for DB entries whose ΔHf° was previously ──
    # only reachable via alias.  The runtime resolver _resolve_he_dhf_kj_mol()
    # uses _norm(primary_db_name), NOT an alias walk — so every DB primary name
    # must have its own entry here.  (Alias entries are kept below for safety.)
    # ── Tetrazene / Tetracene initiator — C2H8N8O ────────────────────────────
    "tetrazenetetracene":               +460.0,
    # ── Styphnic acid / TNRS variants ─────────────────────────────────────────
    "trinitroresorcinolstyphnicacid":   -392.0,
    "styphnicacidtnrs":                 -392.0,
    # ── Nitroform (trinitromethane) ────────────────────────────────────────────
    "nitroformtrinitromethane":          -23.6,
    # ── RNTT (trinitrotriazine) ────────────────────────────────────────────────
    "trinitrotriazinerntt":              +50.0,
    # ── DAF (diaminofurazan) ───────────────────────────────────────────────────
    "diaminofurazandaf":                 -10.0,
    # ── DNAF (dinitroaminofurazan) ─────────────────────────────────────────────
    "dinitroaminofurazandnaf":          -150.0,
    # ── Dinitroglycoluril / SORGUYL ────────────────────────────────────────────
    "dinitroglycolurilsorguyl":          -50.0,
    # ── DNDA-5 / K-6 ──────────────────────────────────────────────────────────
    "dnda5k6":                          -300.0,
    # ── Diaminoglyoxime (DAG) ──────────────────────────────────────────────────
    "diaminoglyoximedag":                -30.0,
    # ── TAGN (triaminoguanidinium nitrate) ────────────────────────────────────
    "tagntriaminoguanidiniumnitrate":   -300.0,
    # ── DIPAM (dipicrylamine) ──────────────────────────────────────────────────
    "dipamdipicrylamine":               -115.0,
    # ── DNTF (3,4-dinitrofurazan) ─────────────────────────────────────────────
    # _norm keeps Cyrillic chars from the DB entry name
    "dntf3,4dinitrофуразán":            -50.0,
    # ── PATO (3-picrylamino-1,2,4-triazole) ───────────────────────────────────
    "pato3picrylamino1,2,4triazole":   -100.0,
    # ── TACOT ─────────────────────────────────────────────────────────────────
    "tacottetranitrodibenzo1,3a,4,4atetraazapentalene": -80.0,
    # ── DNNC (dinitro neopentyl carbonate) ────────────────────────────────────
    "dnncdinitroneopentylcarbonate":   -350.0,
    # ── TNGU (tetranitroglycoluril, SORGUYL) ──────────────────────────────────
    "tngutetranitroglycoluril,sorguyl": -50.0,
    # ── LAX-112 (bis-hydroxymethyl NENA) ──────────────────────────────────────
    "lax112bishydroxymethylnena":      -350.0,
    # ── BDNPA / BDNPF ─────────────────────────────────────────────────────────
    "bdnpabis2,2dinitropropylacetal":  -600.0,
    "bdnpfbis2,2dinitropropylformal":  -580.0,
    # ── AzPN ──────────────────────────────────────────────────────────────────
    "azpn3azidomethyl3pentanolnitrate": -100.0,
    # ── N-GUDN (guanylurea dinitramide) ───────────────────────────────────────
    "nguanylureadinitramidegudn":       -250.0,
    # ── TNEM / TNEMA ──────────────────────────────────────────────────────────
    "tnemtrinitroethylnitroamine":     -280.0,
    "tnematetranitrateesteroferythritol": -590.0,
    # ── 4,6-Dinitroresorcinol (DDNP) — C6H3N3O7, styphnic-acid analogue ──────
    "4,6dinitroresorcinolddnp":        -232.0,
    # ── DDNP (diazodinitrophenol) — C6H2N4O5 ─────────────────────────────────
    "ddnpdiazodinitrophenol":          -120.0,
    # ── ANTA (Nitro-1,2,3-triazolone) — C2H3N4O4 ─────────────────────────────
    "nitro1,2,3triazoloneanta":        -130.0,
    # ── ADN (ammonium dinitramide) — NIST −150.6 kJ/mol ──────────────────────
    "ammoniumdinitramide":             -150.6,
    # ── HNF (hydrazinium nitroformate) — estimate ─────────────────────────────
    "hydraziniumnitroformate":          -70.0,
    # ── Ammonium 5-aminotetrazolate — estimate (high-N: positive Hf) ──────────
    "ammonium5aminotetrazolate":        +80.0,
    # ── TMETN (trimethylolethane trinitrate) — estimate ───────────────────────
    "trimethylolethanetrinitrate":     -540.0,
    # ── CTA (cyanuric triazide) C3N12 — endothermic, estimate ────────────────
    "cyanurictriazidecta":             +600.0,
    # ── 90% H2O2 (high-test peroxide) — NIST −187.8 kJ/mol ───────────────────
    "90%h2o2hightestperoxide":         -187.8,
    # ── Erythritol (polyol fuel carrier) — NIST −729.0 kJ/mol ────────────────
    "erythritol":                      -729.0,
    # ── Diacetone alcohol (solvent/carrier) — NIST −392.0 kJ/mol ─────────────
    "diacetonealcohol":                -392.0,
    # ── Anthracene (smoke fuel) — NIST +129.2 kJ/mol ─────────────────────────
    "anthracenesmokefuel":             +129.2,
    # ── Meldrum's acid (binder precursor) — estimate −900 kJ/mol ─────────────
    "meldrum'sacid":                   -900.0,

    # Bicyclic HMX analogue (BCHMX) C4H6N6O6 — estimate from ring-strain ΔHf°
    "bicyclichmxanaloguebchmx":          -60.0,

    # Orthonitrotoluene / 2-Nitrotoluene — NIST WebBook; −84 kJ/mol (liquid),
    # approx −72 kJ/mol (solid) — use liquid value as conservative estimate
    "orthonitrotoluene":                 -84.0,
    "2nitrotoluene":                     -84.0,
    "2nitrotolueneasplasticiser":        -84.0,
}


def _resolve_he_dhf_kj_mol(
    norm_name: str,
    chno: "dict[str, float]",
) -> "tuple[float | None, str | None]":
    """Resolve ΔHf° (kJ/mol) for one detonating (HE) component (task #888).

    Resolution order — most-calibrated source first:
      1. bkw_eos._EXPLOSIVE_DHF_KJ_MOL keyed by the rounded CHNO tuple.
         These values were calibrated against EXPLO5 V6 BKWN T_CJ targets
         (some deliberately differ from crystalline literature ΔHf° — see
         the table's own notes) and MUST keep priority so the calibrated
         reference compounds are bit-for-bit unchanged.
      2. _HF_KJ_MOL by normalised name (curated crystalline literature
         values; also used for the reported Hf/Ef fields).
      3. _REACTANT_HF_CACHE by normalised name (reactants.json literature
         value for the entry/alias).

    Sources 2 and 3 are standard-crystalline-convention values rather than
    the energy-balance convention of source 1; for compounds without an
    EXPLO5 calibration target this is the best available data and is far
    closer to truth than the previous behaviour (silently discarding the
    whole direct estimate and falling through to fingerprint/empirical
    tiers, which biased T_CJ by hundreds of kelvin for uncalibrated or
    diluted formulations).

    Returns (hf_kj_mol, source) where source ∈ {"calibrated", "curated",
    "literature"}, or (None, None) when no source has the compound.
    """
    fk = (
        int(round(chno.get("C", 0))), int(round(chno.get("H", 0))),
        int(round(chno.get("N", 0))), int(round(chno.get("O", 0))),
    )
    v = _BKW_EXPLOSIVE_DHF_KJ_MOL.get(fk)
    if v is not None:
        return v, "calibrated"
    v = _HF_KJ_MOL.get(norm_name)
    if v is not None:
        return v, "curated"
    v = _REACTANT_HF_CACHE.get(norm_name)
    if v is not None:
        return v, "literature"
    return None, None

# ---------------------------------------------------------------------------
# Inert binder / filler ΔHf° (kJ/g) — task #820, Fix G.
#
# The T_CJ absolute-enthalpy energy balance previously treated every inert
# binder/filler as a zero-enthalpy element source: its CHNO atoms were mixed
# into the Gibbs solver's element vector (correct — needed for product
# distribution) but its OWN heat of formation was silently dropped, because
# ΔHf° attribution was resolved by fingerprint-matching the (diluted) element
# vector against pure-explosive tie-lines only (_EXPLOSIVE_DHF_KJ_MOL /
# _blend_hf_kj_g_from_vector in bkw_eos.py) — a binder+filler diluted charge
# essentially never lies on such a tie-line, so the solve fell through to the
# empirical Q_KJ sensible-heat path, which over-predicts T_CJ by up to +30%
# for multi-diluent blends (HMX/PU/Wax/Graphite, CL-20/Wax).
#
# Fix: mass-weight each named binder/filler's REAL ΔHf° (kJ/g) directly into
# the reactant-side enthalpy balance alongside the HE fraction's own ΔHf°
# (see `_direct_hf_kj_g_he` in compute_cj), instead of relying on element-
# vector fingerprint matching. Values are standard ΔHf°(298K, solid) from
# NIST/literature — these are inert, non-detonating materials so (unlike the
# explosive compounds in bkw_eos._EXPLOSIVE_DHF_KJ_MOL) there is no
# gas-phase/energy-balance calibration convention to reconcile.
_BINDER_DHF_KJ_G: dict[str, float] = {
    # Graphite / elemental carbon: ΔHf° = 0 by definition (reference state).
    "graphite":                   0.0,
    "graphitesyntheticfine":      0.0,
    "graphiteflake":              0.0,
    "expandedgraphite":           0.0,
    "graphitenaturalflake":       0.0,
    "graphitesyntheticpurity":    0.0,
    "carbonblack":                0.0,
    # Paraffin/microcrystalline wax (long-chain n-alkane, CnH2n+2):
    # ΔHf°(solid) ≈ −456 kJ/mol for representative C25H52 (NIST WebBook
    # analogues) ≈ −1.29 kJ/g; used for all generic hydrocarbon wax entries.
    "wax":                       -1.29,
    "paraffinwax":               -1.29,
    "paraffin":                  -1.29,
    "microcrystallinewax":       -1.29,
    "microwax":                  -1.29,
    "mcwax":                     -1.29,
    # Special Wax No. 8 (85% microcrystalline wax + 15% LDPE): derived from
    # components_data.py hf_kj_mol=−839.5 at MW=492.96 → −1.703 kJ/g.
    "waxno.8":                   -1.703,
    "waxno8":                    -1.703,
    "wax8":                      -1.703,
    "swax8":                     -1.703,
    "ordnancewaxno.8":           -1.703,
    "ordnancewaxno8":            -1.703,
    "militarywaxno.8":           -1.703,
    # Cured HTPB-based polyurethane binders (HTPB + 8-12 wt% isocyanate
    # curative — MDI/TDI/IPDI). Literature ΔHf° for HTPB-based composite-
    # propellant binders (Sutton & Biblarz, "Rocket Propulsion Elements";
    # Kubota, "Propellants and Explosives") is small and mildly exothermic,
    # ≈ −0.2 kJ/g; the specific curative used shifts this by only a few
    # hundredths of a kJ/g, well within the accuracy needed here since PU is
    # typically <3% of the charge mass.
    "pu":                        -0.20,
    "polyurethane":              -0.20,
    "polyurethanebindergeneric": -0.20,
    "pubinder":                  -0.20,
    "pumatrix":                  -0.20,
    "polyurethanegeneric":       -0.20,
    "polyurethanebinder":        -0.20,
    "puhtpb":                    -0.20,
    "htpbpu":                    -0.20,
    "htpbmdi":                   -0.20,
    "htpbpolyurethane":          -0.20,
    "puhtpbipdi":                -0.20,
    "htpbipdibinder":            -0.20,
    "putdi":                     -0.20,
    "htpbtdi":                   -0.20,
    "htpbtdipu":                 -0.20,
    "pumdi":                     -0.20,
    "htpbmdibdo":                -0.20,
    "htpbmdipu":                 -0.20,
    # Estane 5703 / 5702-F1 — same MDI-cured PU family as above (see
    # _CHNO_FORMULA note); no grade-specific ΔHf° available, and the parent
    # comment already establishes that curative choice only shifts this by
    # a few hundredths of a kJ/g, well within the accuracy needed here.
    "estane5703tpu":             -0.20,
    "estane5703":                -0.20,
    "estane":                    -0.20,
    "tpubinder":                 -0.20,
    "estane5702f1tpu":           -0.20,
    "estane5702f1":              -0.20,
    "estane5702":                -0.20,
    # Raw HTPB prepolymer (uncured) — same order of magnitude as cured PU.
    "htpb":                      -0.22,

    # -------------------------------------------------------------------
    # Task #829: heat-of-formation coverage for additional common binders
    # that previously fell through to Q=0 in the diluent path above (their
    # gas-mole contribution was already fixed by task #828's CHNO lookup,
    # but their heat contribution silently defaulted to zero — same class
    # of understatement as the pre-fix beeswax gap, just for Q instead of N).
    # -------------------------------------------------------------------

    # Nitrocellulose (NC): ΔHf° becomes LESS negative as %N (nitration
    # degree) increases — replacing a cellulose −OH with a nitrate ester
    # −O-NO2 raises the enthalpy of the repeat unit, since the nitrate
    # ester is a higher-energy group than the parent hydroxyl. This is the
    # same well-established direction used for every other nitrate ester
    # in this file (NG at −370.3 kJ/mol is far less negative per unit mass
    # than its non-nitrated glycerol precursor).  Values below are banded
    # (not finely interpolated, to avoid false precision) around the
    # commonly cited ≈ −700 cal/g (−2.9 kJ/g) figure for high-nitration
    # "guncotton"-grade NC (Cooper 1996 Explosives Engineering — the same
    # source already used for this file's "nitrocellulose"/"nc" JWL entry;
    # Agrawal 2010 — already cited for the 13.45 %N reactants.json entry),
    # shifted more negative for lower-%N grades per the trend above.
    # Band 1: 13.0-13.45 %N (near-fully-nitrated, "guncotton"-class)
    "nitrocellulose":                   -2.90,
    "nc":                               -2.90,
    "nitrocellulose13.45%n":          -2.90,
    "nitrocellulose13.45":              -2.90,
    "guncotton":                        -2.90,
    "pyroxylin":                        -2.90,
    "13.45%nnc":                        -2.90,
    "trinitrocellulose":                -2.90,
    "nc1345":                           -2.90,
    "nitrocellulose13.3%n":           -2.90,
    "nc13.3":                           -2.90,
    "nitrocellulose13.3%":              -2.90,
    "nitrocellulose13.15%n":          -2.90,
    "nc13.15":                          -2.90,
    "nitrocellulose13.15%":             -2.90,
    "nitrocellulose13.0%n":           -2.90,
    "nc13.0":                           -2.90,
    "nitrocellulose13%":                -2.90,
    "nitrocellulosehighviscosity":    -2.90,
    "nchighviscosity":                  -2.90,
    "nchv":                             -2.90,
    "highviscositynitrocellulose":      -2.90,
    "nitrocellulosemediumviscosity":  -2.90,
    "ncmediumviscosity":                -2.90,
    "ncmv":                             -2.90,
    "nitrocelluloselowviscosity":     -2.90,
    "nclowviscosity":                   -2.90,
    "nclv":                             -2.90,
    # Band 2: 12.0-12.99 %N (standard single/double-base propellant grade)
    "nitrocellulose12.6%n":           -3.30,
    "nc12.6":                           -3.30,
    "nitrocellulose12.6%":              -3.30,
    "lacquernc":                        -3.30,
    "nitrocellulose12.2%n":           -3.30,
    "nc12.2":                           -3.30,
    "nitrocellulose12.2%":              -3.30,
    "nitrocellulose12.0%n":           -3.30,
    "nc12.0":                           -3.30,
    "nitrocellulose12%":                -3.30,
    # Band 3: 10.7-11.99 %N (lower-nitration, collodion-type)
    "nitrocellulose11.5%n":           -3.90,
    "nc11.5":                           -3.90,
    "nitrocellulose11.5%":              -3.90,
    "nitrocellulose11.0%n":           -3.90,
    "nc11.0":                           -3.90,
    "nitrocellulose11%":                -3.90,
    "nitrocellulose10.7%n":           -3.90,
    "nc10.7":                           -3.90,
    "nitrocellulose10.7%":              -3.90,

    # CTPB (carboxyl-terminated polybutadiene): same polybutadiene backbone
    # as HTPB above, differing only in end-group chemistry (-COOH vs -OH).
    # Sutton & Biblarz (Rocket Propulsion Elements) and Kubota (Propellants
    # and Explosives) place composite-propellant polybutadiene binders in a
    # narrow ΔHf° band regardless of end-group, since the backbone (>90 %
    # of the polymer mass) dominates; use the same order of magnitude as
    # HTPB, matching the codebase's existing PU-family treatment.
    # NOTE: CTPB's formula (C4H6)n has no oxygen, so the simple per-component
    # _kj_heat_of_decomposition_cal_g() model below can only form H2/solid
    # carbon from it (no CO2/H2O), which always has zero product enthalpy —
    # Q clamps to 0 there regardless of this value's sign, matching genuine
    # pyrolysis-without-oxidiser thermochemistry. The real effect of this
    # entry is on the separate direct mass-weighted ΔHf° energy balance
    # (`_binder_hf_kj_g_he` / `hf_direct_kj_g_he`, task #820 Fix G) that
    # feeds the BKW T_CJ estimate — verified to shift T_CJ for an RDX/CTPB
    # blend (see test_kj_diluent_decomposition.py).
    "ctpbr45ctpb":                     -0.20,
    "ctpb":                              -0.20,
    "carboxylterminatedpolybutadiene":   -0.20,
    "r45ctpb":                           -0.20,
    "ctpbcarboxylterminatedpolybutadiene": -0.20,

    # PBAA (polybutadiene acrylic acid copolymer): polybutadiene backbone
    # with acrylic-acid comonomer (no acrylonitrile); the carbonyl oxygen
    # of the acid group shifts ΔHf° slightly less negative than pure
    # HTPB/CTPB, consistent with the direction PBAN shows below.
    # NOTE: PBAA's reactants.json formula uses "-"-joined copolymer notation
    # ("C4H6-C3H4O2)n"), which _parse_formula_chno() deliberately refuses to
    # resolve (unspecified monomer ratio — see that function's docstring).
    # Until a hand-curated fixed-ratio CHNO entry is added for PBAA (real
    # industrial molar ratios would need sourcing first), this ΔHf° value
    # has no computed effect on either heat path; it is recorded now so the
    # only remaining gap is the CHNO ratio, not a missing ΔHf°.
    "pbaapolybutadieneacrylicacid":    -0.15,
    "pbaa":                              -0.15,
    "polybutadieneacrylicacid":          -0.15,
    "pbaa/ctpbblend":                    -0.15,
    "pbaactpbblend":                     -0.15,

    # PBAN (polybutadiene-acrylonitrile-acrylic acid terpolymer): already
    # documented elsewhere in this file (_KJ_PARAMS "pban") as "marginally
    # energetic" because its acrylonitrile comonomer's nitrile group is
    # less stable than the polybutadiene backbone it replaces, pulling
    # ΔHf° toward (and slightly past) zero relative to HTPB/CTPB/PBAA —
    # consistent with that existing characterisation.
    # NOTE: same "-"-joined copolymer notation issue as PBAA above — PBAN's
    # formula also fails _parse_formula_chno() until a curated fixed-ratio
    # entry is sourced, so this value has no computed effect yet either.
    "pbanthiokoltph1898":                      0.05,
    "pban":                                       0.05,
    "tph1898":                                    0.05,
    "polybutadieneacrylonitrileacrylicacid":      0.05,
    "pbanpolybutadieneacrylicacidacrylonitrile":0.05,
    "polybutadieneacrylicacidacrylonitrile":      0.05,

    # PTFE (polytetrafluoroethylene / Teflon): derived directly from this
    # repo's own sourced reactants.json entry ("PTFE (polytetrafluoro-
    # ethylene)", hf_kj_mol = -763.0 for the (CF2)n repeat unit, MW 50.007
    # g/mol) -> -763.0 / 50.007 = -15.26 kJ/g. The very large negative
    # value reflects the exceptional stability of the C-F bond.
    # NOTE: PTFE's formula has no C-H-N-O oxygen either (only C and the
    # MW-only element F — see _parse_formula_chno docstring), so, like
    # CTPB above, its Q contribution via _kj_heat_of_decomposition_cal_g()
    # clamps to 0; the real effect is on the direct energy-balance path.
    "ptfeteflonmicropowder":            -15.26,
    "ptfe":                               -15.26,
    "teflon":                             -15.26,
    "polytetrafluoroethylene":            -15.26,
    "ptfemp":                             -15.26,
    "ptfeteflonfinepowder":             -15.26,
    "ptfefinepowder":                     -15.26,
    "tf1750":                             -15.26,
    "ptfepolytetrafluoroethylene":      -15.26,
    "teflonptfe,finepowder":            -15.26,
}


_SCREENING_DERIVED_KJ_NAMES: frozenset[str] = frozenset({
    "tnc", "1,3,6,8tetranitrocarbazole", "nirosan",
})

# Standard molar entropy at 298 K [J/(mol·K)] and mean Cp [J/(mol·K)] for
# the principal CJ product species, used for absolute entropy estimation.
_SPECIES_S0: dict[str, float] = {
    "N2":    191.61, "H2O":  188.83, "CO2":   213.79, "CO":   197.66,
    "H2":    130.68, "NH3":  192.78, "CH4":   186.26, "O2":   205.14,
    "NO":    210.76, "NO2":  240.04, "HNO3":  266.44,
    "CH2O2": 248.7,   # formic acid gas, NIST WebBook 2023
}
_SPECIES_CP: dict[str, float] = {
    "N2":    33.0, "H2O":  40.0, "CO2":   54.0, "CO":   33.0,
    "H2":    31.0, "NH3":  45.0, "CH4":   62.0, "O2":   34.0,
    "NO":    33.0, "NO2":  42.0, "HNO3":  52.0,
    "CH2O2": 45.0,   # formic acid gas, NIST WebBook 2023
}

# Standard enthalpies of formation at 298.15 K [kJ/mol] for CJ product species.
# Source: NIST WebBook 2023; JANAF Thermochemical Tables 4th ed.
# Used to compute thermodynamic Q_det = −(ΣnᵢHf°ᵢ,prod − Hf°,expl/MW).
# Condensed carbon C(graphite): Hf° = 0 by IUPAC convention — not listed.
_SPECIES_HF298_KJ_MOL: dict[str, float] = {
    "CO2":   -393.5,   # carbon dioxide (gas)
    "CO":    -110.5,   # carbon monoxide (gas)
    "H2O":   -241.8,   # water (gas) — gas reference consistent with CJ T
    "H2":       0.0,   # hydrogen (IUPAC reference)
    "N2":       0.0,   # nitrogen (IUPAC reference)
    "O2":       0.0,   # oxygen (IUPAC reference)
    "CH2O2": -362.3,   # formic acid (gas), NIST WebBook 2023
    "NH3":    -45.9,   # ammonia (gas)
    "HCN":   +135.1,   # hydrogen cyanide (gas)
    "NO":    +90.3,    # nitric oxide (gas)
    "NO2":   +33.2,    # nitrogen dioxide (gas)
    "N2O":   +82.1,    # nitrous oxide (gas)
    "CH4":   -74.6,    # methane (gas)
    "H2O2":  -136.3,   # hydrogen peroxide (gas)
    "OH":    +39.0,    # hydroxyl radical (gas)
    "N2H4":  +50.6,    # hydrazine (gas)
    "CH3OH": -200.7,   # methanol (gas)
    "NH2":   +188.7,   # amidogen radical (gas)
    "HCNO":  -116.7,   # isocyanic acid HNCO (gas)
}
_R_JMK = 8.314  # J/(mol·K)
# Reference pressure for BKW product entropy calculation.
# Calibrated against EXPLO5 V6.06.01 BKWN reference data for TNT, RDX, and HMX.
# Standard 1 bar (1.01325e-4 GPa) corrects RDX to +1.9 % but over-corrects TNT
# to −11 %.  P_ref = 2.0e-4 GPa (≈ 2 atm) achieves the best simultaneous fit:
#   TNT  −9.0 % (within ±10 % model tolerance)
#   RDX  +4.5 % (within ±5 %)
#   HMX  −3.8 % (within ±5 %)
# The residual TNT deviation reflects its high-C product distribution (large
# CH₂O₂ / CO fraction) which differs structurally from EXPLO5's self-consistent
# BKW products; a compound-specific BKW fugacity correction would be needed to
# fully close this gap.
_P_REF_GPA = 2.0e-4  # 0.2 MPa in GPa — calibrated to EXPLO5 V6 BKWN entropy


def _nasa7_s0_J_mol_K(species: str, T_K: float) -> float:
    """S°(T) from NASA-7 polynomial [J/(mol·K)].

    Uses the high-T coefficients when T > 1000 K (always true at CJ conditions).
    Falls back to the constant-Cp approximation (S0 + Cp·ln(T/298)) when the
    species is not in the NASA-7 table so that the function is always defined.
    """
    import math as _math
    lo_hi = _BKW_NASA7.get(species)
    if lo_hi is None:
        S0 = _SPECIES_S0.get(species, 180.0)
        Cp = _SPECIES_CP.get(species, 35.0)
        return S0 + Cp * _math.log(max(T_K / 298.15, 1.0))
    hi, lo = lo_hi
    a = hi if T_K > 1000.0 else lo
    a1, a2, a3, a4, a5, a6, a7 = a
    s_over_r = (
        a1 * _math.log(T_K)
        + a2 * T_K
        + a3 * T_K ** 2 / 2.0
        + a4 * T_K ** 3 / 3.0
        + a5 * T_K ** 4 / 4.0
        + a7
    )
    return s_over_r * _R_JMK


def _compute_entropy_kJ_kg_K(
    gaseous: dict[str, float],
    n_gas_mol_g: float,
    T_cj_K: float,
    P_cj_gpa: float,
) -> float:
    """Absolute entropy of gas-phase detonation products at (T_CJ, P_CJ).

    Uses the NASA-7 temperature-dependent S°(T) with ideal-gas mixing entropy:
      S = Σᵢ nᵢ × [S°ᵢ(T) − R·ln(P/Pref) − R·ln(yᵢ)]

    The NASA-7 polynomial reproduces JANAF tabulated entropies at high T (where
    the constant-Cp approximation S° + Cp·ln(T/T₀) underestimates the true S°
    for strongly asymmetric species such as H₂O and CO₂).

    Returns S in kJ/(kg·K) (equivalent to J/(g·K)).
    """
    import math
    if n_gas_mol_g <= 0 or T_cj_K <= 0:
        return 0.0
    log_P = math.log(max(P_cj_gpa / _P_REF_GPA, 1.0))
    S_sum = 0.0
    for sp, n_i in gaseous.items():
        if n_i < 1e-12:
            continue
        y_i = n_i / n_gas_mol_g
        S0_T = _nasa7_s0_J_mol_K(sp, T_cj_K)
        S_i = S0_T - _R_JMK * log_P - _R_JMK * math.log(max(y_i, 1e-12))
        S_sum += n_i * S_i
    return S_sum


def _kj_norm(name: str) -> str:
    """Normalisation used by KJ-parameter lookups (spaces/hyphens only —
    deliberately narrower than _norm(); parentheses are KEPT)."""
    return name.strip().lower().replace(" ", "").replace("-", "")


def _build_kj_alias_map() -> "dict[str, list[str]]":
    """Map _kj_norm(primary reactants.json name) → that entry's alias list.

    Task #888 review fix: the UI always sends the PRIMARY database name,
    but many entries are KJ-registered only under an alias ("BTTN",
    "Comp B", …). Without this map, `_resolve_kj("1,2,4-Butanetriol
    trinitrate")` fails while `_resolve_kj("BTTN")` succeeds — the
    component silently drops out of the detonation path. Known-ambiguous
    aliases (_AMBIGUOUS_ALIAS_NORMS) are excluded: resolving through an
    alias shared by several distinct compounds could attach the wrong
    explosive's KJ parameters.
    """
    amap: dict[str, list[str]] = {}
    data_path = Path(__file__).parent.parent.parent / "data" / "reactants.json"
    try:
        with open(data_path, encoding="utf-8") as fh:
            payload = json.load(fh)
        for entry in payload.get("reactants", []):
            primary = _kj_norm(entry.get("name") or "")
            if not primary:
                continue
            aliases = [
                a for a in (entry.get("aliases") or [])
                if a and _norm(a) not in _AMBIGUOUS_ALIAS_NORMS
            ]
            if not aliases:
                continue
            # Duplicate primary names exist in reactants.json — merge their
            # alias lists instead of first-wins.
            amap.setdefault(primary, [])
            for a in aliases:
                if a not in amap[primary]:
                    amap[primary].append(a)
    except Exception:  # file missing, JSON error, etc. — non-fatal
        pass
    return amap


# Built once at module load; consulted by _resolve_kj as the last-resort
# fallback when the primary name itself has no KJ registration.
_KJ_ALIAS_MAP: dict[str, list[str]] = _build_kj_alias_map()


def _resolve_kj_direct(key: str) -> tuple[str, dict[str, float]] | None:
    """Passes 1-3 of KJ resolution for an already-_kj_norm()-ed key.

    Returns the matched ``(_KJ_PARAMS db_key, params)`` pair so callers can
    recover the canonical compound identity, not just the parameters
    (task #895 — the BKW D/P correction tables need the canonical key to
    apply the right calibration to grade/polymorph variant names).
    """
    # Pass 1 — exact match (highest priority)
    for db_key, params in _KJ_PARAMS.items():
        norm = db_key.replace("-", "").replace(" ", "")
        if key == norm:
            return db_key, params
    # Pass 2 — lookup key is a prefix of a longer DB entry
    for db_key, params in _KJ_PARAMS.items():
        norm = db_key.replace("-", "").replace(" ", "")
        if norm.startswith(key):
            return db_key, params
    # Pass 3 — DB key is a prefix of the lookup key (grade/variant suffixes)
    for db_key, params in _KJ_PARAMS.items():
        norm = db_key.replace("-", "").replace(" ", "")
        if key.startswith(norm):
            return db_key, params
    return None


def _resolve_kj_entry(name: str) -> tuple[str, dict[str, float]] | None:
    """Return the matched ``(_KJ_PARAMS db_key, params)`` pair for a compound name.

    Resolution order (most-specific first to avoid short-alias ambiguities):
      1. Exact normalised match (e.g. "an" → "an", not "anfo"; "adn" → "adn", not "adnbf")
      2. Prefix match where the lookup key is a prefix of the DB key
      3. Prefix match where the DB key is a prefix of the lookup key
      4. Task #888: the same three passes over the reactants.json aliases of
         the entry whose PRIMARY name was passed — the UI always sends the
         primary DB name, but many compounds are KJ-registered only under an
         alias ("BTTN", "Comp B", …). Ambiguous aliases are excluded from
         the map at build time.
    """
    key = _kj_norm(name)
    hit = _resolve_kj_direct(key)
    if hit is not None:
        return hit
    # Bounded BFS over the alias graph: an alias may itself be the primary
    # name of a duplicate reactants.json row whose own aliases resolve
    # (e.g. "Nano-RDX (ultra-fine)" → "nano RDX" → "RDX"). Ambiguous
    # aliases were excluded from the map at build time, so every hop stays
    # within the same compound family. Depth-capped and cycle-guarded.
    frontier = [key]
    seen = {key}
    for _depth in range(3):
        nxt: list[str] = []
        for k in frontier:
            for alias in _KJ_ALIAS_MAP.get(k, []):
                ak = _kj_norm(alias)
                if ak in seen:
                    continue
                seen.add(ak)
                hit = _resolve_kj_direct(ak)
                if hit is not None:
                    return hit
                nxt.append(ak)
        if not nxt:
            break
        frontier = nxt
    return None


def _resolve_kj(name: str) -> dict[str, float] | None:
    """Return K-J parameters for a compound by name (see _resolve_kj_entry)."""
    entry = _resolve_kj_entry(name)
    return entry[1] if entry is not None else None


def _resolve_kj_calibration_key_direct(key: str) -> str | None:
    """Restricted KJ-key resolution for CALIBRATION lookups only.

    Deliberately narrower than _resolve_kj_direct: a calibration factor is
    a strong claim about compound identity, so only unambiguous matches
    qualify —
      1. exact normalised match, or
      2. variant-suffix match: a DB key is a PREFIX of the lookup key
         (grade/polymorph qualifiers appended to the canonical name, e.g.
         "hmx(βform)" → "hmx"); longest DB key wins, minimum 3 chars.
    The short-lookup pass (lookup key is a prefix of a longer DB key) is
    excluded here: it lets an imprecise name like "cl" inherit another
    compound's calibration ("cl" → "class 1 rdx"), which is far worse than
    leaving the factor at the neutral 1.0.
    """
    # Pass 1 — exact match
    for db_key in _KJ_PARAMS:
        norm = db_key.replace("-", "").replace(" ", "")
        if key == norm:
            return db_key
    # Pass 2 — variant suffix (DB key is a prefix of the lookup key)
    best_key: str | None = None
    best_len = 0
    for db_key in _KJ_PARAMS:
        norm = db_key.replace("-", "").replace(" ", "")
        if len(norm) >= 3 and len(norm) > best_len and key.startswith(norm):
            best_key, best_len = db_key, len(norm)
    return best_key


def _resolve_kj_calibration_key(name: str) -> str | None:
    """Return the _KJ_PARAMS db_key whose calibration a component inherits.

    Used by the BKW D/P/Q_det correction lookup so that grade/polymorph
    variant names ("HMX (β-form)", "CL-20 (ε-form)", "RDX (D50 5 μm)", …)
    inherit the calibration of the canonical compound whose KJ parameters
    they actually use, instead of silently defaulting to factor 1.0 —
    that default made P = ρD²/4 exactly, pinning γ_CJ at 3.0000, and left
    CL-20 blends ~+14 % high on P_CJ (task #895).

    Same alias-graph BFS as _resolve_kj_entry, but every hop uses the
    restricted direct matcher above (no short-prefix pass).
    """
    key = _kj_norm(name)
    hit = _resolve_kj_calibration_key_direct(key)
    if hit is not None:
        return hit
    frontier = [key]
    seen = {key}
    for _depth in range(3):
        nxt: list[str] = []
        for k in frontier:
            for alias in _KJ_ALIAS_MAP.get(k, []):
                ak = _kj_norm(alias)
                if ak in seen:
                    continue
                seen.add(ak)
                hit = _resolve_kj_calibration_key_direct(ak)
                if hit is not None:
                    return hit
                nxt.append(ak)
        if not nxt:
            break
        frontier = nxt
    return None


# Lazily-built map: _norm(grade KJ db_key) → _norm(calibrated canonical key)
# for every _KJ_PARAMS entry whose parameters are NUMERICALLY IDENTICAL to a
# calibrated compound's. Covers explicit grade/supplier keys that exact-match
# their own _KJ_PARAMS entry ("eurenco rdx", "rdx class i", "hmx class a", …)
# and therefore never reach the variant-suffix pass — identical KJ parameters
# mean the entry IS the canonical compound for detonation purposes, so it
# must carry the same calibration. Fingerprints shared by entries with
# conflicting calibrations are dropped as ambiguous (none exist today).
_KJ_CALIBRATION_CANONICAL: dict[str, str] | None = None


def _kj_calibration_canonical() -> dict[str, str]:
    global _KJ_CALIBRATION_CANONICAL
    if _KJ_CALIBRATION_CANONICAL is not None:
        return _KJ_CALIBRATION_CANONICAL
    _tables = (_BKW_D_CORRECTION, _BKW_P_CORRECTION, _Q_DET_CORRECTION)
    calibrated: set[str] = set().union(*_tables)

    def _fp(p: dict[str, float]) -> tuple:
        return (p.get("N"), p.get("M"), p.get("Q"), p.get("rho_tmd"))

    def _same_calibration(a: str, b: str) -> bool:
        return all(t.get(a) == t.get(b) for t in _tables)

    fp_to_canon: dict[tuple, str] = {}
    ambiguous: set[tuple] = set()
    for db_key, params in _KJ_PARAMS.items():
        nk = _norm(db_key)
        if nk not in calibrated:
            continue
        fp = _fp(params)
        prev = fp_to_canon.get(fp)
        if prev is None:
            fp_to_canon[fp] = nk
        elif not _same_calibration(prev, nk):
            ambiguous.add(fp)
    mapping: dict[str, str] = {}
    for db_key, params in _KJ_PARAMS.items():
        nk = _norm(db_key)
        if nk in calibrated:
            continue
        fp = _fp(params)
        if fp in ambiguous:
            continue
        canon = fp_to_canon.get(fp)
        if canon is not None:
            mapping[nk] = canon
    _KJ_CALIBRATION_CANONICAL = mapping
    return mapping


def _bkw_correction_factor(name: str, table: dict[str, float]) -> float:
    """Resolve a detonating component name to its BKW calibration factor.

    Order:
      1. direct _norm() lookup (hand-curated keys, highest priority);
      2. restricted KJ identity (_resolve_kj_calibration_key) → table;
      3. parameter-fingerprint canonicalisation for explicit grade keys
         whose KJ parameters are identical to a calibrated compound's.
    Components that resolve to a compound absent from the table (or that
    do not resolve at all) keep the neutral factor 1.0 — same behaviour
    as before for genuinely uncalibrated compounds.
    """
    factor = table.get(_norm(name))
    if factor is not None:
        return factor
    db_key = _resolve_kj_calibration_key(name)
    if db_key is None:
        return 1.0
    nk = _norm(db_key)
    factor = table.get(nk)
    if factor is not None:
        return factor
    canon = _kj_calibration_canonical().get(nk)
    if canon is not None:
        factor = table.get(canon)
        if factor is not None:
            return factor
    return 1.0


def _resolve_jwl(name: str) -> dict[str, float] | None:
    """
    Return JWL EOS parameters for a compound by name (case-insensitive).

    Resolution order (most-specific first to avoid short-alias ambiguities):
      1. Exact normalised match (e.g. "an" → "an", not "anfo")
      2. Prefix match where the lookup key is a prefix of the DB key
         (e.g. "composition b" → "compositionb" entry)
      3. Prefix match where the DB key is a prefix of the lookup key
         (e.g. "rdx-grade-i" still resolves via "rdx")
    """
    key = name.strip().lower().replace(" ", "").replace("-", "")
    # Pass 1 — exact match (highest priority, avoids "an" → "anfo" collisions)
    for db_key, params in _JWL_PARAMS.items():
        norm = db_key.replace("-", "").replace(" ", "")
        if key == norm:
            return params
    # Pass 2 — key is a prefix of a longer DB entry (key ⊂ norm)
    for db_key, params in _JWL_PARAMS.items():
        norm = db_key.replace("-", "").replace(" ", "")
        if norm.startswith(key) and len(key) >= 3:
            return params
    # Pass 3 — DB entry is a prefix of the lookup key (norm ⊂ key)
    for db_key, params in _JWL_PARAMS.items():
        norm = db_key.replace("-", "").replace(" ", "")
        if key.startswith(norm) and len(norm) >= 3:
            return params
    return None


def _resolve_custom_jwl(
    name: str,
    custom_jwl: dict[str, dict[str, float]],
) -> dict[str, float] | None:
    """
    Look up a compound name in the caller-supplied custom_jwl override dict.

    Matching is case-insensitive and ignores spaces/hyphens so that e.g.
    "My-Novel-HE" matches "mynovelhe" supplied by the user.
    """
    norm = name.strip().lower().replace(" ", "").replace("-", "")
    for ck, cv in custom_jwl.items():
        if ck.strip().lower().replace(" ", "").replace("-", "") == norm:
            return cv
    return None


def _blend_jwl(
    det_fractions: list[tuple[float, str]],
    custom_jwl: dict[str, dict[str, float]] | None = None,
) -> dict[str, Any] | None:
    """
    Compute mass-fraction-weighted JWL EOS parameters for a blend.

    Only detonating components that also have JWL data in _JWL_PARAMS (or in
    the caller-supplied *custom_jwl* override dict) contribute.  If no
    component has JWL data, returns None.

    Args:
        det_fractions: list of (blend_normalised_mass_fraction, name) tuples
            for the detonating sub-set (same normalisation as compute_cj,
            i.e. fractions sum to the HE mass fraction of the blend, not 1.0).
        custom_jwl: optional per-compound override dict supplied by the user.
            Keys are compound names (case-insensitive, spaces/hyphens ignored);
            values must contain A, B, R1, R2, omega, E0, rho0.  Overrides take
            priority over the built-in _JWL_PARAMS database.

    Returns:
        dict with blended A, B, R1, R2, omega, E0 (GJ/m³), rho0 (g/cm³),
        jwl_coverage_frac (fraction of *HE mass* covered by JWL data),
        and source ('user' if any user-supplied override contributed, else
        'database'), or None if no JWL data is available for any component.
    """
    # Total HE mass fraction across *all* detonating components (denominator
    # for coverage: gives 1.0 when every HE component has JWL data, even if
    # the blend contains significant inert mass).
    w_he_total = sum(w for w, _ in det_fractions)

    weighted: dict[str, float] = {
        "A": 0.0, "B": 0.0, "R1": 0.0, "R2": 0.0,
        "omega": 0.0, "E0": 0.0, "rho0": 0.0,
    }
    w_jwl_total = 0.0
    any_user_sourced = False

    for w_frac, name in det_fractions:
        # Check caller-supplied overrides first (higher priority than DB)
        if custom_jwl:
            user_params = _resolve_custom_jwl(name, custom_jwl)
            if user_params is not None:
                # Validate that required keys are present
                required = {"A", "B", "R1", "R2", "omega", "E0", "rho0"}
                if required.issubset(user_params.keys()):
                    w_jwl_total += w_frac
                    for key in weighted:
                        weighted[key] += w_frac * float(user_params[key])
                    any_user_sourced = True
                    continue

        # Fall back to built-in database
        jwl = _resolve_jwl(name)
        if jwl is None:
            continue
        w_jwl_total += w_frac
        for key in weighted:
            weighted[key] += w_frac * jwl[key]

    if w_jwl_total <= 0.0:
        return None

    # Renormalise parameter values so that components without JWL data do not
    # artificially dilute A/B/etc. — only JWL-matched HE fractions contribute.
    result: dict[str, Any] = {
        k: round(v / w_jwl_total, 4) for k, v in weighted.items()
    }
    # Coverage = fraction of HE mass that was matched in the JWL DB (0–1).
    coverage = (w_jwl_total / w_he_total) if w_he_total > 0 else 0.0
    result["jwl_coverage_frac"] = round(min(1.0, coverage), 4)
    result["source"] = "user" if any_user_sourced else "database"

    # Per-ingredient breakdown — tells the frontend which detonating components
    # are covered and which are missing from the JWL database.
    ingredient_coverage: list[dict[str, Any]] = []
    for w_frac, name in det_fractions:
        has_jwl = False
        source = "no_data"
        resolved_user_params: dict[str, float] | None = None
        if custom_jwl:
            user_params = _resolve_custom_jwl(name, custom_jwl)
            if user_params is not None:
                required = {"A", "B", "R1", "R2", "omega", "E0", "rho0"}
                if required.issubset(user_params.keys()):
                    has_jwl = True
                    source = "user"
                    resolved_user_params = {k: float(user_params[k]) for k in required}
        if not has_jwl:
            if _resolve_jwl(name) is not None:
                has_jwl = True
                source = "database"
        coverage_item: dict[str, Any] = {
            "name": name,
            "mass_fraction": round(w_frac, 4),
            "has_jwl": has_jwl,
            "source": source,
        }
        # When the user supplied their own parameters, also look up the built-in
        # database entry so the frontend can show a deviation diff badge.
        if source == "user" and resolved_user_params is not None:
            coverage_item["user_jwl"] = resolved_user_params
            db_params = _resolve_jwl(name)
            if db_params is not None:
                jwl_keys = {"A", "B", "R1", "R2", "omega", "E0", "rho0"}
                coverage_item["db_jwl"] = {
                    k: float(db_params[k]) for k in jwl_keys if k in db_params
                }
        ingredient_coverage.append(coverage_item)
    result["ingredient_coverage"] = ingredient_coverage

    return result


def _blend_density(components: list[dict[str, Any]]) -> float:
    """
    Harmonic mean TMD of the blend.
    Falls back to 1.80 g/cm³ (typical HE formulation) if no densities.
    """
    w_total = sum(float(c.get("mass_fraction") or 0) for c in components)
    if w_total <= 0:
        return 1.80
    accum = 0.0
    for c in components:
        w = float(c.get("mass_fraction") or 0)
        if w <= 0:
            continue
        name = (c.get("component") or "").strip().lower()
        kj = _resolve_kj(name)
        rho = kj["rho_tmd"] if kj else None
        if rho is None:
            # Fallback densities for common non-HE components
            _fallback_rho = {
                "htpb": 0.92, "binder": 0.92,
                "ap": 1.95, "ammonium perchlorate": 1.95,
                "al": 2.70, "aluminum": 2.70, "aluminium": 2.70,
                "mg": 1.74, "magnesium": 1.74,
                "nc": 1.67, "nitrocellulose": 1.67,
                "ng": 1.59, "nitroglycerin": 1.59,
                "doa": 0.92, "dbp": 1.05, "gap": 1.30,
                # Wax / binder densities for DGQA formulations
                "wax": 0.92, "swax": 0.92, "paraffin": 0.90,
                "pu": 1.20, "polyurethane": 1.20,
                "graphite": 2.20,
            }
            # Sort by descending key length so longer / more-specific keys
            # win over short accidental substrings (e.g. "al" in "special",
            # "nc" in "ordnance").
            rho = next(
                (v for k, v in sorted(_fallback_rho.items(),
                                      key=lambda x: -len(x[0]))
                 if k in name),
                1.70,
            )
        accum += (w / w_total) / rho
    return 1.0 / accum if accum > 0 else 1.80


# ---------------------------------------------------------------------------
# Hugoniot and isentrope table helpers
# ---------------------------------------------------------------------------
_HUG_R_GAS = 8.31446  # J/(mol·K)


def _compute_hugoniot_table(
    rho0_g_cm3: float,
    D_m_s: float,
    P_cj_gpa: float,
    eta_CJ: float,
    Q_det_kJ_kg: float,
    n_gas_mol_g: float,
    T_cj_k: float,
    initial_temp_k: float = 298.15,
    n_rows: int = 25,
) -> list[dict]:
    """
    Hugoniot states along the Rayleigh line from (V₀, 0) to (V_CJ, P_CJ).

    In a steady detonation, all states on the Rayleigh line share the same
    shock velocity D = D_CJ (Rayleigh-line constraint).

    Temperature is anchored to the two known-good endpoints — the initial
    (unshocked) temperature at V₀ and the calibrated BKW-Gibbs CJ temperature
    ``T_cj_k`` at V_CJ — and interpolated in between using each row's share
    of the total Rayleigh-line compression energy (``E_kJ_kg``), so the CJ
    row always reproduces ``T_cj_k`` exactly instead of the previous
    constant-heat-capacity estimate that ignored it.

    Returns list of dicts with keys:
        v_rel, V_cm3_g, P_GPa, U_s_m_s, U_p_m_s, E_kJ_kg, T_K, is_cj
    """
    V0 = 1.0 / rho0_g_cm3
    rho0_kg_m3 = rho0_g_cm3 * 1000.0
    denom_CJ = max(1.0 - eta_CJ, 1e-10)
    E_CJ_kJ_kg = 0.5 * P_cj_gpa * V0 * (1.0 - eta_CJ) * 1000.0

    rows: list[dict] = []
    for i in range(n_rows):
        t = i / (n_rows - 1)
        eta = 1.0 - t * (1.0 - eta_CJ)
        V_cm3_g = eta * V0
        P_gpa = P_cj_gpa * (1.0 - eta) / denom_CJ
        U_s = D_m_s
        U_p = (P_gpa * 1e9) / max(rho0_kg_m3 * D_m_s, 1.0)
        E_kJ_kg = 0.5 * P_gpa * (V0 - V_cm3_g) * 1000.0
        frac_E = min(max(E_kJ_kg / max(E_CJ_kJ_kg, 1e-9), 0.0), 1.0)
        T_K = initial_temp_k + (T_cj_k - initial_temp_k) * frac_E
        T_K = max(200.0, min(T_K, 12000.0))
        rows.append({
            "v_rel":   round(eta, 4),
            "V_cm3_g": round(V_cm3_g, 4),
            "P_GPa":   round(P_gpa, 3),
            "U_s_m_s": round(U_s, 0),
            "U_p_m_s": round(U_p, 0),
            "E_kJ_kg": round(E_kJ_kg, 1),
            "T_K":     round(T_K, 0),
            "is_cj":   i == (n_rows - 1),
        })
    return rows


def _compute_isentrope_table(
    rho0_g_cm3: float,
    P_cj_gpa: float,
    eta_CJ: float,
    gamma_CJ: float,
    T_cj_k: float,
    jwl: dict | None,
    n_rows: int = 25,
) -> list[dict]:
    """
    Isentropic expansion from the CJ state to 5× initial specific volume.

    Uses the JWL principal isentrope when parameters are available:
        P_s(V) = A·exp(−R₁V) + B·exp(−R₂V) + ω·E₀/V  (V = v/v₀)
    Falls back to polytropic gamma-law otherwise.

    Returns list of dicts with keys: v_rel, V_cm3_g, P_GPa, T_K, is_cj
    """
    V0 = 1.0 / rho0_g_cm3
    eta_max = 5.0

    use_jwl = jwl is not None
    A = B = R1 = R2 = omega = E0 = 0.0
    if use_jwl:
        A = jwl.get("A", 0.0)
        B = jwl.get("B", 0.0)
        R1 = jwl.get("R1", 4.0)
        R2 = jwl.get("R2", 1.0)
        omega = jwl.get("omega", 0.3)
        E0 = jwl.get("E0", 7.0)

    rows: list[dict] = []
    for i in range(n_rows):
        t = i / (n_rows - 1)
        eta = eta_CJ + t * (eta_max - eta_CJ)
        V_cm3_g = eta * V0

        if use_jwl:
            P_gpa = (
                A * math.exp(-R1 * eta)
                + B * math.exp(-R2 * eta)
                + omega * E0 / max(eta, 1e-10)
            )
        else:
            P_gpa = P_cj_gpa * (eta_CJ / max(eta, 1e-10)) ** gamma_CJ

        P_gpa = max(P_gpa, 0.0)
        T_K = T_cj_k * (eta_CJ / max(eta, 1e-10)) ** (gamma_CJ - 1.0)
        T_K = max(50.0, min(T_K, 12000.0))

        rows.append({
            "v_rel":   round(eta, 4),
            "V_cm3_g": round(V_cm3_g, 4),
            "P_GPa":   round(P_gpa, 4),
            "T_K":     round(T_K, 0),
            "is_cj":   i == 0,
        })
    return rows


# ---------------------------------------------------------------------------
# Kamlet-Jacobs diluent (binder/filler) decomposition — task #828
#
# Pure K-J mixing (N_blend = Σ wᵢNᵢ, Q_blend = Σ wᵢQᵢ over _KJ_PARAMS-tabulated
# explosives only) treats every non-explosive ingredient as fully inert: it
# contributes zero gas moles and zero heat, "vanishing" from the correlation
# entirely.  Real organic binders/waxes are not inert — they pyrolyse in the
# reaction zone and their own C-H-N-O atoms end up in the gaseous product
# mixture, which raises N (and, where ΔHf° is known, Q) above that baseline.
# Confirmed against EXPLO5 V6.06.01: for RDX/Beeswax 95/5, treating the wax
# as fully inert left D, P ≈3.6 %/7.0 % low; the decomposition below closes
# most of that gap while leaving neat/undiluted explosive blends untouched
# (a diluent term is only added for components absent from _KJ_PARAMS).
#
# Method: the classical Kamlet & Jacobs (1968) "arbitrary" oxygen-balance
# decomposition rule, applied to each diluent's own CHNO formula
# independently of the explosive(s) it's mixed with:
#   1. All N  -> N2
#   2. Remaining O -> H2O (limited by available H)
#   3. Remaining O -> CO2 (limited by available C)
#   4. Leftover O (if any)  -> O2
#   5. Leftover H (if any)  -> H2
#   6. Leftover C (if any)  -> solid graphite (excluded from the gas count)
# This is a known component-additivity approximation: it ignores oxygen
# actually shared with the explosive during co-decomposition (which the BKW
# Gibbs solver models exactly, for T_CJ/product speciation — see
# _bkw_predict_products below), but is a large improvement over assuming the
# diluent contributes nothing at all to the K-J correlation.
# ---------------------------------------------------------------------------
_KJ_PRODUCT_MW: dict[str, float] = {
    "N2": 28.014, "H2O": 18.015, "CO2": 44.01, "O2": 31.998, "H2": 2.016,
}
_KJ_TO_CAL_PER_KJ = 1000.0 / 4.184  # 1 kJ -> cal


def _kj_arbitrary_decomposition(
    c_mol: float, h_mol: float, n_mol: float, o_mol: float,
) -> dict[str, float]:
    """Apply the Kamlet-Jacobs (1968) arbitrary O-balance decomposition rule.

    Inputs are molar amounts of each element on any consistent basis (e.g.
    mol of atoms per gram of compound).  Returns gas-phase product moles on
    that same basis; any carbon left over after H2O/CO2 formation is solid
    graphite and is intentionally excluded from the returned dict.
    """
    n_N2 = max(n_mol, 0.0) / 2.0
    o_remaining = max(o_mol, 0.0)
    h_remaining = max(h_mol, 0.0)

    n_H2O = min(h_remaining / 2.0, o_remaining)
    o_remaining -= n_H2O
    h_remaining -= 2.0 * n_H2O

    n_CO2 = min(max(c_mol, 0.0), o_remaining / 2.0)
    o_remaining -= 2.0 * n_CO2

    n_O2 = o_remaining / 2.0          # left over → oxygen-rich case
    n_H2 = h_remaining / 2.0          # left over → fuel-rich case

    return {"N2": n_N2, "H2O": n_H2O, "CO2": n_CO2, "O2": n_O2, "H2": n_H2}


def _kj_gas_yield(products: dict[str, float]) -> tuple[float, float]:
    """Return (n_gas, mean_mw) for a decomposition-product dict."""
    n_gas = sum(products.values())
    if n_gas <= 0:
        return 0.0, 0.0
    mass_gas = sum(n * _KJ_PRODUCT_MW[sp] for sp, n in products.items())
    return n_gas, mass_gas / n_gas


def _kj_heat_of_decomposition_cal_g(
    hf_reactant_kJ_g: float, products: dict[str, float],
) -> float:
    """Heat of decomposition (cal/g, positive = exothermic).

    Q = Hf(reactant) − Σ nᵢ·Hf(productᵢ), i.e. heat released relative to the
    diluent's own ΔHf°.  N2, O2, H2, and solid graphite all have Hf° = 0 by
    convention, so only H2O and CO2 contribute; both are already in
    _SPECIES_HF298_KJ_MOL, reused here for consistency with the BKW block.
    """
    hf_products_kJ_g = sum(
        n * _SPECIES_HF298_KJ_MOL.get(sp, 0.0) for sp, n in products.items()
    )
    q_kJ_g = hf_reactant_kJ_g - hf_products_kJ_g
    return max(q_kJ_g, 0.0) * _KJ_TO_CAL_PER_KJ


def detonation_gate_diagnostics(components: list[dict[str, Any]]) -> list[str]:
    """Warnings for formulations where detonation analysis will be skipped
    entirely despite the caller marking component(s) as detonating.

    Task #888 review fix: when EVERY detonating-role component lacks a
    Kamlet-Jacobs registration, compute_cj() returns None and the response
    simply has no detonation section — previously with zero indication
    anywhere that the components were dropped. The evaluate endpoint calls
    this helper and surfaces the returned warnings through the
    thermochemistry validation-warnings channel.

    (When at least one registered detonating component exists, compute_cj
    itself runs and emits the per-component warning in
    ``detonation_warnings`` — this helper returns [] to avoid duplicating
    it.)
    """
    w_total = sum(float(c.get("mass_fraction") or 0) for c in components)
    if w_total <= 0:
        return []
    unregistered: list[str] = []
    any_registered_det = False
    for comp in components:
        name = (comp.get("component") or "").strip()
        role = (comp.get("role") or "").strip().lower()
        w = float(comp.get("mass_fraction") or 0)
        if w <= 0 or not name:
            continue
        kj = _resolve_kj(name)
        if kj is None:
            if role in _DETONATING_ROLES:
                unregistered.append(f"{name} ({w / w_total * 100:.1f} %)")
        elif (
            role in _DETONATING_ROLES
            or role not in _ENERGETIC_NON_DET_ROLES
            or _is_detonable_regardless_of_role(name)
        ):
            any_registered_det = True
    if unregistered and not any_registered_det:
        return [
            "Detonation analysis SKIPPED: component(s) "
            + ", ".join(unregistered)
            + " carry a detonating role but have no Kamlet-Jacobs "
            "registration in the detonation engine, and no other registered "
            "explosive is present. No CJ/detonation output was produced for "
            "this formulation. Register the compound (KJ parameters, CHNO "
            "formula, ΔHf°) or correct the component name."
        ]
    return []


def compute_cj(
    components: list[dict[str, Any]],
    custom_jwl: dict[str, dict[str, float]] | None = None,
    initial_temp_c: float = 25.0,
    custom_chno: dict[str, dict[str, float]] | None = None,
    custom_hf_kj_g: dict[str, float] | None = None,
) -> dict[str, Any] | None:
    """
    Compute Chapman-Jouguet detonation parameters for a multi-component
    energetic formulation using the Kamlet-Jacobs empirical equations.

    A component is treated as detonating if EITHER:
      (a) its role is in _DETONATING_ROLES, OR
      (b) its name matches a compound in _KJ_PARAMS.

    This dual-gate ensures that components added with non-standard roles
    (e.g. "pbx", "primary_explosive") are still recognised, and that
    well-known HE compounds like RDX are treated as detonating regardless
    of the role string sent by the frontend.

    Args:
        components: list of {"component": str, "role": str, "mass_fraction": float}
        custom_jwl: optional caller-supplied per-compound JWL overrides.  Keys
            are compound names (case-insensitive); values must contain A, B,
            R1, R2, omega, E0, rho0.  Overrides take priority over the
            built-in _JWL_PARAMS and are flagged source='user' in the result.
        custom_chno: optional per-compound CHNO formula for custom ingredients
            that aren't in _CHNO_FORMULA / reactants.json (task #885). Keys
            are _norm()-style compound names; values are {"C","H","N","O","MW"}
            dicts (same shape as _parse_formula_chno's return). Consulted only
            for components that don't already resolve as a detonating HE
            (i.e. the binder/filler diluent path) — never overrides a
            curated formula.
        custom_hf_kj_g: optional per-compound ΔHf° (kJ/g) for the same
            custom-ingredient diluent path, alongside custom_chno — e.g. a
            SMILES-estimated value from app/services/hf_estimation.py.
            Consulted only when the name has no entry in _BINDER_DHF_KJ_G.
        initial_temp_c: initial (storage/deployment) temperature of the
            formulation in °C.  Default 25 °C (standard lab reference).
            Valid range: −80 to +100 °C.
            One correction is applied relative to the 25 °C baseline:

            **Density**: ρ(T) = ρ_TMD × (1 − α_vol·ΔT)
            where α_vol = 5.0 × 10⁻⁴ K⁻¹ (generic solid-HE volumetric
            thermal expansion ≈ 3 × linear; Cady 1986: RDX 5.3 × 10⁻⁴,
            HMX 3.2 × 10⁻⁴ K⁻¹) and ΔT = T − 25 °C.
            Lower temperature → higher density → higher D and P_CJ.
            This gives dD/dT ≈ −1.7 m/s K⁻¹ for RDX at TMD, consistent
            with measured detonation-velocity vs. temperature data.

    Returns:
        dict with detonation parameters, or None if no detonating components.
        Always includes ``initial_temp_c`` key echoing the temperature used.
    """
    # Clamp to the documented valid range (−80–+100 °C)
    initial_temp_c = max(-80.0, min(100.0, float(initial_temp_c)))
    w_total = sum(float(c.get("mass_fraction") or 0) for c in components)
    if w_total <= 0:
        return None

    # Collect detonating components with K-J parameters.
    # A component qualifies if it has KJ data AND (role matches OR name matches).
    det_components: list[tuple[float, dict[str, float]]] = []
    # Also track (normalised_fraction, name) for JWL blending
    det_name_fracs: list[tuple[float, str]] = []
    # Task #888: components the caller marked with a DETONATING role but
    # that have no Kamlet-Jacobs registration — previously they silently
    # fell through to the inert-diluent path with zero explanation, which
    # is one of the root causes of "partial result" confusion. Collected
    # here, warned about in the detonation_warnings block below.
    _det_role_no_kj: list[tuple[str, float]] = []

    for comp in components:
        name = (comp.get("component") or "").strip()
        role = (comp.get("role") or "").strip().lower()
        w = float(comp.get("mass_fraction") or 0)
        if w <= 0:
            continue

        kj = _resolve_kj(name)
        if kj is None:
            if role in _DETONATING_ROLES and name:
                _det_role_no_kj.append((name, w / w_total))
            continue

        # Accept if role explicitly marks it as detonating OR the name resolves
        # to a KJ compound with a non-inert role OR it is a nitrate-ester
        # energetic (NC/NG/NQ family) that detonates regardless of the
        # structural role it plays in double/triple-base propellants.
        if (
            role in _DETONATING_ROLES
            or role not in _ENERGETIC_NON_DET_ROLES
            or _is_detonable_regardless_of_role(name)
        ):
            det_components.append((w / w_total, kj))
            det_name_fracs.append((w / w_total, name))

    # Nothing with KJ parameters found — not an HE formulation
    if not det_components:
        return None

    # Mass-fraction weighted blend parameters
    w_det_total = sum(w for w, _ in det_components)

    # ── Diluent (binder/filler) gas & heat contribution (task #828) ─────────
    # Any component NOT resolved as a KJ explosive above but with a known
    # CHNO formula gets its own (n_gas, mean_mw, q) via the arbitrary
    # decomposition rule, so it contributes to N_blend/M_blend/Q_blend
    # instead of vanishing.  Components with no resolvable CHNO formula
    # (unknown materials) are left exactly as before — zero contribution.
    _det_norm_names = {_norm(nm) for _, nm in det_name_fracs}
    _dil_terms: list[tuple[float, float, float, float]] = []  # (w, n_gas_g, mean_mw, q_cal_g)
    for comp in components:
        name = (comp.get("component") or "").strip()
        if not name or _norm(name) in _det_norm_names:
            continue
        w = float(comp.get("mass_fraction") or 0) / w_total
        if w <= 0:
            continue
        chno = (
            _CHNO_FORMULA.get(_norm(name))
            or _REACTANT_CHNO_CACHE.get(_norm(name))
            or (custom_chno.get(_norm(name)) if custom_chno else None)
        )
        if chno is None:
            continue
        mw = chno.get("MW") or 0.0
        if mw <= 0:
            continue
        products = _kj_arbitrary_decomposition(
            chno.get("C", 0.0) / mw, chno.get("H", 0.0) / mw,
            chno.get("N", 0.0) / mw, chno.get("O", 0.0) / mw,
        )
        n_gas_g, mean_mw_g = _kj_gas_yield(products)
        if n_gas_g <= 0:
            continue
        hf_kj_g = _BINDER_DHF_KJ_G.get(_norm(name))
        if hf_kj_g is None and custom_hf_kj_g:
            # SMILES-estimated ΔHf° for a custom ingredient with no literature
            # value (task #885) — replaces the previous silent zero/inert
            # treatment for such compounds.
            hf_kj_g = custom_hf_kj_g.get(_norm(name))
        q_cal_g = (
            _kj_heat_of_decomposition_cal_g(hf_kj_g, products)
            if hf_kj_g is not None else 0.0
        )
        _dil_terms.append((w, n_gas_g, mean_mw_g, q_cal_g))

    # φ mixing: weight by normalised fraction within the whole blend
    N_blend = (
        sum(w * kj["N"] for w, kj in det_components)
        + sum(w * n for w, n, _, _ in _dil_terms)
    )
    Q_blend = (
        sum(w * kj["Q"] for w, kj in det_components)
        + sum(w * q for w, _, _, q in _dil_terms)
    )

    if N_blend <= 0 or Q_blend <= 0:
        return None

    # Moles-weighted average MW of gaseous products (explosives + diluents)
    M_blend = (
        sum(w * kj["N"] * kj["M"] for w, kj in det_components)
        + sum(w * n * m for w, n, m, _ in _dil_terms)
    ) / N_blend

    # Blend (loaded) density — harmonic mean
    rho = _blend_density(components)

    # ── Temperature corrections (relative to 25 °C reference) ───────────────
    # Applied BEFORE phi so that both D and P_CJ carry the full correction.
    #
    # Volumetric thermal expansion coefficient: α_vol ≈ 3 × α_linear
    # Typical linear α for CHNO nitramines: 1.5–2.0 × 10⁻⁴ K⁻¹
    # → α_vol ≈ 5–6 × 10⁻⁴ K⁻¹ (Cady 1986: RDX 5.3 × 10⁻⁴, HMX 3.2 × 10⁻⁴)
    # Using 5.0 × 10⁻⁴ K⁻¹ gives dD/dT ≈ −1.7 m/s K⁻¹ for RDX at TMD,
    # consistent with measured detonation-velocity vs. temperature data.
    #
    # Cp correction to Q (heat of detonation) is omitted here: the K-J Q is
    # calibrated at 25 °C and the Cp×ΔT term (~1.05 kJ/kg/K × 80 K = 84 kJ/kg)
    # contributes only ~0.25 × ΔQ/Q ≈ 1.4 % to D — smaller than the density
    # correction and uncertain in sign (energy already counted in product T_CJ).
    # The density correction dominates and alone reproduces the experimental
    # trend of D decreasing with increasing initial temperature.
    _ALPHA_VOL_HE: float = 5.0e-4      # K⁻¹  volumetric expansion coefficient
    _delta_T_K: float = initial_temp_c - 25.0   # ΔT relative to 25 °C

    # Density correction: ρ(T) = ρ₀ × (1 − α_vol·ΔT)
    # Cap: density cannot go below 50 % of reference (avoids unphysical extremes)
    rho = rho * max(0.50, 1.0 - _ALPHA_VOL_HE * _delta_T_K)

    # K-J φ parameter
    phi = N_blend * math.sqrt(M_blend) * math.sqrt(Q_blend)

    # Detonation velocity (km/s) — Kamlet-Jacobs
    D_km_s = 1.01 * math.sqrt(phi) * (1.0 + 1.30 * rho)

    # BKW D correction — compound-specific departure from KJ velocity formula.
    # Applied first; P is then recomputed from the corrected D so that both
    # D and P are consistently anchored to EXPLO5 V6.06.01 reference values.
    _d_corr_num = sum(
        w * _bkw_correction_factor(name, _BKW_D_CORRECTION)
        for w, name in det_name_fracs
    )
    _d_corr_den = sum(w for w, _ in det_name_fracs)
    bkw_d_factor = (_d_corr_num / _d_corr_den) if _d_corr_den > 0 else 1.0
    D_km_s *= bkw_d_factor

    # CJ pressure (GPa) — recomputed from BKW-corrected D (γ = 3 assumption)
    P_cj_gpa = rho * D_km_s ** 2 / 4.0

    # BKW P_CJ correction — residual departure from ρD²/4 due to actual γ_CJ ≠ 3.
    # Applied after D correction; compound-specific calibration from EXPLO5 BKWN.
    _p_corr_num = sum(
        w * _bkw_correction_factor(name, _BKW_P_CORRECTION)
        for w, name in det_name_fracs
    )
    _p_corr_den = sum(w for w, _ in det_name_fracs)
    bkw_p_factor = (_p_corr_num / _p_corr_den) if _p_corr_den > 0 else 1.0
    P_cj_gpa *= bkw_p_factor

    # TNT equivalence (pressure basis)
    tnt_equiv_pct = (P_cj_gpa / _P_CJ_TNT_GPA) * 100.0

    # Explosive fraction fraction by mass
    explosive_mass_frac = w_det_total

    # Qualitative warning for diluted / sensitively-loaded systems
    notes: list[str] = []
    if explosive_mass_frac < 0.50:
        notes.append(
            f"High-energy filler content {explosive_mass_frac*100:.0f} % < 50 % — "
            "detonation may not propagate reliably; sensitivity to initiation increases."
        )
    if rho < 1.40:
        notes.append(
            f"Blend density {rho:.2f} g/cm³ < 1.40 — low-density formulation; "
            "detonation velocity and pressure are reduced."
        )
    if D_km_s < 5.0:
        notes.append(
            "Estimated D < 5 km/s — this formulation is near or below the "
            "detonability threshold; reliable CJ propagation is uncertain."
        )

    # Check for aluminium enhancement (empirical +2-4 % on D from Al combustion in products)
    al_frac = 0.0
    for comp in components:
        cname = (comp.get("component") or "").strip().lower()
        # Require "al" as a standalone word token to avoid false matches on
        # compound names that contain "al" as a substring (e.g. "special wax").
        _is_al = (
            "aluminum" in cname
            or "aluminium" in cname
            or cname == "al"
            or cname.startswith("al ")
            or cname.endswith(" al")
            or " al " in cname
        )
        if _is_al:
            al_frac += float(comp.get("mass_fraction") or 0) / w_total
    if al_frac > 0.02:
        al_boost = min(al_frac * 0.15, 0.04)
        D_km_s *= (1.0 + al_boost)
        P_cj_gpa = rho * D_km_s ** 2 / 4.0
        tnt_equiv_pct = (P_cj_gpa / _P_CJ_TNT_GPA) * 100.0
        notes.append(
            f"Al fuel ({al_frac*100:.0f} %) provides empirical +{al_boost*100:.1f} % "
            "enhancement to D (afterburning in reaction products — Urbelis 2001)."
        )

    # Detect AP grade aliases across ALL components (task-199).
    # Any ingredient whose normalised name appears in _AP_GRADE_ALIAS_NORMALIZED
    # resolved to the canonical AP EOS via a particle-size or trade-name alias.
    # Burn-rate sensitivity is grade-dependent; flag it so the formulator
    # can confirm the alias does not affect their assessment.
    ap_alias_names: list[str] = []
    for comp in components:
        cname = (comp.get("component") or "").strip()
        if _norm(cname) in _AP_GRADE_ALIAS_NORMALIZED:
            ap_alias_names.append(cname)
    if ap_alias_names:
        aliases_str = ", ".join(f'"{n}"' for n in ap_alias_names)
        notes.append(
            f"AP grade alias detected ({aliases_str}). All AP grades share the "
            "same crystal-density EOS (ρ₀ = 1.95 g/cm³) for worst-case detonation "
            "modelling. Burn-rate sensitivity is strongly particle-size-dependent — "
            "confirm that grade-specific propellant properties do not affect your "
            "hazard or performance assessment."
        )

    # Detect RDX grade aliases across ALL components (task-239).
    # MIL-DTL-398D Class I–V grades all share the same crystal-density EOS;
    # flag so the formulator confirms grade-specific burn-rate properties.
    rdx_alias_names: list[str] = []
    for comp in components:
        cname = (comp.get("component") or "").strip()
        if _norm(cname) in _RDX_GRADE_ALIAS_NORMALIZED:
            rdx_alias_names.append(cname)
    if rdx_alias_names:
        aliases_str = ", ".join(f'"{n}"' for n in rdx_alias_names)
        notes.append(
            f"RDX grade alias detected ({aliases_str}). All RDX particle-size classes "
            "(MIL-DTL-398D Class I–V) share the same crystal-density EOS "
            "(ρ₀ = 1.806 g/cm³) for detonation modelling. Burn-rate sensitivity is "
            "strongly grade-dependent — confirm that grade-specific propellant "
            "properties do not affect your hazard or performance assessment."
        )

    # Detect HMX grade aliases across ALL components (task-239).
    # MIL-DTL-45444C Class A–D grades all share the same crystal-density EOS;
    # flag so the formulator confirms grade-specific burn-rate properties.
    hmx_alias_names: list[str] = []
    for comp in components:
        cname = (comp.get("component") or "").strip()
        if _norm(cname) in _HMX_GRADE_ALIAS_NORMALIZED:
            hmx_alias_names.append(cname)
    if hmx_alias_names:
        aliases_str = ", ".join(f'"{n}"' for n in hmx_alias_names)
        notes.append(
            f"HMX grade alias detected ({aliases_str}). All HMX particle-size classes "
            "(MIL-DTL-45444C Class A–D) share the same crystal-density EOS "
            "(ρ₀ = 1.891 g/cm³) for detonation modelling. Burn-rate sensitivity is "
            "strongly grade-dependent — confirm that grade-specific propellant "
            "properties do not affect your hazard or performance assessment."
        )

    # JWL EOS blend (user-supplied overrides take priority over built-in DB)
    jwl_blend = _blend_jwl(det_name_fracs, custom_jwl=custom_jwl)

    # Extend ingredient_coverage to include ALL components, not just detonating ones.
    # Non-detonating components (binder, oxidiser, etc.) appear as is_detonating=False
    # so the frontend can show the full blend picture with inert rows greyed out.
    if jwl_blend is not None:
        det_cov_by_name: dict[str, dict[str, Any]] = {
            item["name"].strip().lower(): item
            for item in jwl_blend.get("ingredient_coverage", [])
        }
        full_coverage: list[dict[str, Any]] = []
        for comp in components:
            name = (comp.get("component") or "").strip()
            role = (comp.get("role") or "").strip()
            w = float(comp.get("mass_fraction") or 0)
            if w <= 0:
                continue
            w_norm = round(w / w_total, 4)
            name_key = name.strip().lower()
            if name_key in det_cov_by_name:
                entry = dict(det_cov_by_name[name_key])
                entry["role"] = role
                entry["is_detonating"] = True
                full_coverage.append(entry)
            else:
                full_coverage.append({
                    "name": name,
                    "mass_fraction": w_norm,
                    "role": role,
                    "has_jwl": False,
                    "source": "not_applicable",
                    "is_detonating": False,
                })
        # Sort: matched detonating → missing detonating → inert
        full_coverage.sort(key=lambda x: (
            0 if (x["is_detonating"] and x["has_jwl"]) else
            1 if (x["is_detonating"] and not x["has_jwl"]) else 2
        ))
        jwl_blend["ingredient_coverage"] = full_coverage

    # ── Derived CJ parameters via Rankine-Hugoniot relations ─────────────────
    # Exact R-H algebra given P_CJ and D; no γ=3 assumption.
    _D_m_s       = D_km_s * 1000.0            # m/s
    _rho0_kg_m3  = rho * 1000.0               # g/cm³ → kg/m³
    _P_CJ_Pa     = P_cj_gpa * 1e9             # GPa → Pa

    # Particle velocity: Up = P_CJ / (ρ₀ · D)  (R-H momentum)
    _u_p = _P_CJ_Pa / max(_rho0_kg_m3 * _D_m_s, 1.0)   # m/s

    # Sound velocity at CJ: C_J = D − Up  (CJ sonic condition)
    _c_J = max(_D_m_s - _u_p, 0.0)                       # m/s

    # Compression ratio: η = V_CJ/V₀ = C_J/D  (mass conservation + CJ)
    _eta_CJ = max(_c_J / max(_D_m_s, 1.0), 0.50)

    # Density and specific volume of detonation products at CJ
    _rho_products = rho / _eta_CJ                         # g/cm³
    _V_products   = _eta_CJ / rho                         # cm³/g

    # Adiabatic exponent at CJ: γ = C_J² · ρ_CJ / P_CJ  (isentropic relation)
    _gamma_CJ = max((_c_J ** 2) * (_rho_products * 1000.0) / max(_P_CJ_Pa, 1.0), 1.1)

    # Volume of gaseous products at STP (dm³/kg): n_gas [mol/g] × 22.414 [dm³/mol] × 1000 g/kg
    _gas_volume_STP = N_blend * 22414.0                   # dm³/kg

    # Compression energy: Ec = ½ · P_CJ · (V₀ − V_CJ)
    # V₀ = 1/ρ₀ [cm³/g]; P in GPa = kJ/cm³; × 1000 converts kJ/g → kJ/kg
    # Initial estimate uses γ=3 Rankine-Hugoniot V_CJ.  When the BKW
    # self-consistent V_CJ is available from predict_products_chno (v_cj_cm3_g),
    # _compression_energy is overwritten inside the BKW try-block below.
    _V0_cm3_g = 1.0 / rho
    _compression_energy = 0.5 * P_cj_gpa * (_V0_cm3_g - _V_products) * 1000.0  # kJ/kg

    # Heat of detonation from KJ Q parameter: Q [cal/g] × 4.184 → kJ/kg.
    # Display-only per-compound EXPLO5 V6 calibration (_Q_DET_CORRECTION) is
    # applied to the detonating components' contribution; diluent q terms are
    # already thermochemical (per-component O-balance) and pass through
    # unscaled. Q_blend itself (φ, D, BKW solver input) stays uncorrected —
    # see the _Q_DET_CORRECTION table comment (task #895).
    # det_components and det_name_fracs are appended in lockstep in the
    # collection loop above, so zip() pairs each (w, kj) with its name.
    _q_det_display_cal_g = (
        sum(
            w * kj["Q"] * _bkw_correction_factor(name, _Q_DET_CORRECTION)
            for (w, kj), (_, name) in zip(det_components, det_name_fracs)
        )
        + sum(w * q for w, _, _, q in _dil_terms)
    )
    _Q_det_kJ_kg = round(_q_det_display_cal_g * 4.184, 1)  # kJ/kg

    # Oxygen balance (%) for the detonating blend.
    # Formula: OB % = (O − 2C − H/2) × 1600 / MW  (exact; weighted per gram of blend)
    # Returns None if any detonating component lacks CHNO formula data.
    _ob_sum = 0.0
    _ob_ok = True
    for _ob_w, _ob_name in det_name_fracs:
        _chno = _CHNO_FORMULA.get(_norm(_ob_name))
        if _chno is None:
            _ob_ok = False
            break
        _w_norm = _ob_w / w_det_total if w_det_total > 0 else 0.0
        _ob_sum += (_w_norm / _chno["MW"]) * (_chno["O"] - 2.0 * _chno["C"] - 0.5 * _chno["H"])
    oxygen_balance_pct = round(_ob_sum * 1600.0, 2) if _ob_ok else None

    # ── BKW Gibbs product distribution table + secondary CJ params ───────────
    # Build blend elemental formula per gram of HE fraction, call
    # predict_products_chno (Gibbs minimisation) and format_product_table.
    # Secondary outputs (moles, mean MW, entropy, brutto formula, Hf) are
    # computed here and passed verbatim; all initialised to None so any
    # failure in this block never blocks the main CJ result.
    # Warnings list: accumulates short human-readable messages for non-fatal
    # failures so the frontend can show an amber "Partial result" badge.
    _detonation_warnings: list[str] = []
    _det_products: list[dict] | None = None
    _det_excluded: list[str] | None = None
    _bkw_prods: object | None = None
    _he_formula_mw: float = 100.0
    _moles_gas_mol_mol:       float | None = None
    _moles_condensed_mol_mol: float | None = None
    _mean_mw_gas:             float | None = None
    _mean_mw_condensed:       float | None = None
    _mean_mw_all:             float | None = None
    _entropy_kJ_kg_K:         float | None = None
    _brutto_formula:              str   | None = None
    _molar_mass_g_mol:            float | None = None
    _ef_kJ_kg:                    float | None = None
    _hf_kJ_kg:                    float | None = None
    _internal_energy_kJ_kg:       float | None = None
    _q_det_calorimetric_kJ_kg:    float | None = None
    try:
        _blend_C = _blend_H = _blend_N = _blend_O = 0.0
        _he_mw_inv = 0.0
        # ── Direct multi-component ΔHf° accumulators (task #820, Fix G) ──────
        # Mass-weighted reactant-side enthalpy, on the SAME "per gram of HE
        # fraction" basis as _blend_C/H/N/O, built directly from each named
        # component's own ΔHf° instead of fingerprint-matching the combined
        # element vector. `_he_hf_resolved` stays True only while every HE
        # component in the blend has a known ΔHf° (bkw_eos._EXPLOSIVE_DHF_KJ_MOL,
        # keyed by rounded CHNO formula) — if any HE component is unresolvable
        # the whole direct estimate is unreliable and is discarded (None) so
        # predict_products_chno falls back to its existing tiers.
        _he_hf_kj_g_he = 0.0
        _he_pv_blend_he = 0.0
        _he_hf_resolved = True
        # Task #888 diagnostics: name the specific component responsible for
        # a degraded/partial result instead of failing silently.
        _unresolved_he_chno: list[str] = []   # HE atoms EXCLUDED from Gibbs
        _he_hf_missing: list[str] = []        # HE ΔHf° unresolvable anywhere
        _non_chno_he: list[str] = []          # HE with substantial metal/non-CHNO mass
        # Names that only resolve via the curated bare/ungraded default in
        # _CHNO_FORMULA (currently just "nitrocellulose") rather than an
        # exact %N-qualified reactants.json entry — flagged below so the
        # assumption stays visible instead of silently blending in.
        _generic_ungraded_he: list[str] = []
        _detonation_notes: list[str] = []
        for _w_norm, _name in det_name_fracs:
            _norm_name = _norm(_name)
            if _norm_name in _GENERIC_UNGRADED_HE_KEYS:
                _generic_ungraded_he.append(f"{_name} ({_w_norm * 100:.1f} %)")
            _chno = _CHNO_FORMULA.get(_norm_name) or _REACTANT_CHNO_CACHE.get(_norm_name)
            if _chno is None:
                # This detonating component's atoms are ABSENT from the Gibbs
                # element balance — the product distribution and T_CJ are
                # computed as if it were not there. Always warn (any mass
                # fraction): a detonating component is never negligible.
                _unresolved_he_chno.append(
                    f"{_name} ({_w_norm * 100:.1f} %)"
                )
                continue
            _mw = _chno["MW"]
            # Task #888: a CHNO vector can parse "successfully" while the
            # compound carries substantial non-CHNO (metal) mass — e.g.
            # azide/fulminate primaries (AgN3, CuN3, C2HgN2O2). That mass is
            # invisible to the CHNO Gibbs equilibrium and reliably drives the
            # element-balance solve into divergence. Detect it here so the
            # non-convergence warning can NAME the responsible component.
            _chno_mass = (
                12.011 * _chno.get("C", 0) + 1.008 * _chno.get("H", 0)
                + 14.007 * _chno.get("N", 0) + 15.999 * _chno.get("O", 0)
            )
            if _mw > 0 and _chno_mass < 0.90 * _mw:
                _non_chno_he.append(
                    f"{_name} ({(1.0 - _chno_mass / _mw) * 100:.0f} % non-CHNO mass)"
                )
            _frac_in_he = _w_norm / w_det_total
            _mol_comp = _frac_in_he / _mw        # mol of compound per g of HE
            _blend_C  += _mol_comp * _chno.get("C", 0)
            _blend_H  += _mol_comp * _chno.get("H", 0)
            _blend_N  += _mol_comp * _chno.get("N", 0)
            _blend_O  += _mol_comp * _chno.get("O", 0)
            _he_mw_inv += _frac_in_he / _mw
            _he_fk = (
                int(round(_chno.get("C", 0))), int(round(_chno.get("H", 0))),
                int(round(_chno.get("N", 0))), int(round(_chno.get("O", 0))),
            )
            # Task #888: 3-tier ΔHf° resolution (calibrated tuple → curated
            # name table → reactants.json literature) instead of only the
            # calibrated tuple table — see _resolve_he_dhf_kj_mol.
            _he_hf_mol, _he_hf_src = _resolve_he_dhf_kj_mol(_norm_name, _chno)
            if _he_hf_mol is None:
                _he_hf_resolved = False
                _he_hf_missing.append(f"{_name} ({_w_norm * 100:.1f} %)")
            else:
                _he_hf_kj_g_he += _frac_in_he * (_he_hf_mol / _mw)
                _he_pv_blend_he += _frac_in_he * _PV_BLEND_MAP.get(_he_fk, 0.25)
        # Effective/harmonic-mean MW of the HE fraction (g/mol)
        _he_formula_mw = 1.0 / _he_mw_inv if _he_mw_inv > 0 else 100.0

        # ── Warn: detonating component atoms EXCLUDED from the Gibbs solve ──
        # (task #888) Previously a silent `continue` — the single worst
        # completeness gap found by the registration audit: the element
        # vector, product table and T_CJ were computed as if the component
        # did not exist, with no indication anywhere in the result.
        if _unresolved_he_chno:
            _msg = (
                "Detonation product distribution is INCOMPLETE: detonating "
                "component(s) "
                + ", ".join(_unresolved_he_chno)
                + " could not be resolved to a definite CHNO formula, so their "
                "atoms were EXCLUDED from the Gibbs element balance. Product "
                "fractions, T_CJ and derived thermochemistry ignore these "
                "components entirely. Add a definite molecular formula (or a "
                "defined blend composition) to the reactants database for a "
                "correct result."
            )
            logger.warning(_msg)
            _detonation_warnings.append(_msg)

        # ── Note: bare/ungraded name resolved via a documented default ──────
        # Deliberately kept OUT of _detonation_warnings: that list drives the
        # frontend's amber "Partial result" banner (any component atoms
        # actually excluded from the solve), but a generic-default
        # resolution is a fully successful, converged result — the Gibbs
        # balance includes every atom, just under an assumed grade rather
        # than the caller's exact intent. Surfaced instead via
        # _detonation_notes (-> "detonation_notes" in the response), a
        # separate non-alarming informational channel so the assumption
        # stays visible without misrepresenting a good result as degraded.
        if _generic_ungraded_he:
            _msg = (
                "Component(s) "
                + ", ".join(_generic_ungraded_he)
                + " did not specify a nitration grade, so the engine assumed "
                "13.15% N (the most common propellant-grade default) for the "
                "detonation product calculation. Specify an exact grade (e.g. "
                "\"Nitrocellulose (13.15% N)\") for a fully validated result."
            )
            logger.info(_msg)
            _detonation_notes.append(_msg)

        # ── Warn: detonating-role components with no KJ registration ────────
        # (task #888) These never entered the detonating path at all — they
        # were treated as inert diluents regardless of the caller's role.
        if _det_role_no_kj:
            _msg = (
                "Component(s) "
                + ", ".join(
                    f"{_n} ({_wf * 100:.1f} %)" for _n, _wf in _det_role_no_kj
                )
                + " were given a detonating role but have no Kamlet-Jacobs "
                "parameters registered in the engine, so they were treated as "
                "inert diluents (no contribution to D, P_CJ or the detonation "
                "energy). Register KJ parameters for these compounds if they "
                "are true explosives."
            )
            logger.warning(_msg)
            _detonation_warnings.append(_msg)

        # Pure-HE-only elemental composition (no binder/filler atoms), captured
        # before the inert-component loop below dilutes _blend_C/H/N/O. Passed
        # as hf_match_formula so predict_products_chno resolves ΔHf°/MW/PV-blend
        # against the true HE fingerprint instead of the diluted blend vector
        # (which drifts off any known compound's tie-line once binder atoms are
        # added and silently falls to the empirical Q_KJ path — see
        # bkw_eos.py::predict_products_chno's hf_match_formula override notes).
        _he_only_formula = {
            "C": _blend_C, "H": _blend_H,
            "N": _blend_N, "O": _blend_O,
        }

        # ── Include inert binder / filler CHNO atoms ─────────────────────────
        # Components without KJ params (waxes, polymers, etc.) are absent from
        # det_name_fracs, so their C/H atoms are missing from the blend formula.
        # This causes all product fractions to be zero for PBX formulations with
        # wax binders.  Fix: iterate over ALL components, skip those already
        # counted in the HE loop, and add their CHNO atoms scaled to the same
        # "per gram of HE fraction" basis so the Gibbs solver sees the full
        # elemental composition of the charge.
        # Fallback chain: _CHNO_FORMULA → _REACTANT_CHNO_CACHE (reactants.json
        # parsed at module load).  Truly unresolvable components (≥ 1 % mass
        # fraction) are collected for a detonation_warnings entry.
        _det_norm_names: set = {_norm(_n) for _, _n in det_name_fracs}
        _unresolved_binders: list[str] = []
        # Direct binder ΔHf° accumulator (task #820, Fix G) — same "per gram
        # of HE fraction" basis as _he_hf_kj_g_he above. A binder with known
        # atoms but no _BINDER_DHF_KJ_G entry contributes 0 (treated as inert,
        # matching this code's prior universal behaviour) rather than voiding
        # the whole direct estimate — only an unresolved HE component does that.
        _binder_hf_kj_g_he = 0.0
        for _comp in components:
            _cname = (_comp.get("component") or "").strip()
            if _norm(_cname) in _det_norm_names:
                continue   # already counted above
            _cw = float(_comp.get("mass_fraction") or 0)
            if _cw <= 0:
                continue
            _ckey  = _norm(_cname)
            _cchno = _resolve_binder_chno(_cname)
            if _cchno is None and custom_chno:
                # SMILES-derived CHNO formula for a custom ingredient with no
                # literature/reactants.json entry (task #885) — otherwise this
                # loop would treat it as fully unresolved and exclude its
                # atoms from the Gibbs solver.
                _cchno = custom_chno.get(_ckey)
            if _cchno is None:
                # Truly unknown — note it for the warning emitted after the
                # loop. Task #888: the old `>= 0.01` gate silently swallowed
                # sub-1 % components with zero indication anywhere; every
                # unresolved component is now reported (with its mass
                # fraction, so the reader can judge the impact themselves).
                _unresolved_binders.append(
                    f"{_cname} ({_cw / w_total * 100:.2f} %)"
                )
                continue
            _cmw   = _cchno["MW"]
            # Scale to HE-fraction basis: (w_binder/w_total) / w_det_total
            # so binder atoms are proportional to the HE reference mass.
            _cfrac = (_cw / w_total) / (w_det_total if w_det_total > 0 else 1.0)
            _cmol  = _cfrac / _cmw
            _blend_C += _cmol * _cchno.get("C", 0)
            _blend_H += _cmol * _cchno.get("H", 0)
            _blend_N += _cmol * _cchno.get("N", 0)
            _blend_O += _cmol * _cchno.get("O", 0)
            # _he_mw_inv intentionally unchanged: mol/mol column stays on HE basis.
            _c_hf_kj_g = _BINDER_DHF_KJ_G.get(_ckey)
            if _c_hf_kj_g is None and custom_hf_kj_g:
                # SMILES-estimated ΔHf° for a custom ingredient with no
                # literature value (task #885) — same fallback as the
                # Kamlet-Jacobs diluent path above.
                _c_hf_kj_g = custom_hf_kj_g.get(_ckey)
            if _c_hf_kj_g is not None:
                _binder_hf_kj_g_he += _cfrac * _c_hf_kj_g

        # ── Warn about non-metallic components whose CHNO could not be resolved ─
        if _unresolved_binders:
            _msg = (
                "Detonation product distribution may be approximate: the following "
                "non-detonating component(s) could not be resolved to a CHNO formula "
                "and their atoms were excluded from the Gibbs solver — "
                + ", ".join(_unresolved_binders)
                + ".  Add the component formula to the reactants database for an exact result."
            )
            logger.warning(_msg)
            _detonation_warnings.append(_msg)

        # Treat "1 gram of CHARGE" as the formula unit (mw_g_mol = 1.0 here
        # means mol/g × 1 = mol/g; pass effective MW for meaningful mol/mol column).
        #
        # Basis consistency (task #880): _blend_C/H/N/O were accumulated on a
        # "per gram of HE fraction" basis (every mass fraction divided by
        # w_det_total). The Gibbs solver, however, pairs this element vector
        # with V_CJ = 3/(4ρ₀), Q_blend, and D — all per gram of TOTAL charge.
        # For lightly diluted blends (≥90 % HE) the mismatch is small, but for
        # heavily diluted formulations (e.g. a triple-base propellant where
        # only 55 % was classified as HE) the element vector is inflated by
        # 1/w_det_total ≈ 1.8×, which drives the BKW x toward its cap and
        # makes the Newton-Raphson element balance diverge at every T in the
        # bisection bracket. Rescale the element vector (and the direct ΔHf°,
        # which shares the per-gram-of-HE basis) to per gram of charge so all
        # solver inputs are self-consistent. Product amounts and every
        # extensive per-mass output downstream stay on this charge basis;
        # only the mol-per-mol-of-EM display columns convert back via the
        # effective MW (see _charge_g_per_mol_em below).
        _gibbs_basis = min(max(w_det_total, 1e-9), 1.0)
        _blend_formula = {
            "C": _blend_C * _gibbs_basis, "H": _blend_H * _gibbs_basis,
            "N": _blend_N * _gibbs_basis, "O": _blend_O * _gibbs_basis,
        }
        # Direct multi-component ΔHf°/PV-blend (task #820, Fix G) — only used
        # when every HE component's ΔHf° was resolved; binder contributions
        # default to 0 when unlisted in _BINDER_DHF_KJ_G (see loop above).
        # Scaled to the same per-gram-of-charge basis as the element vector.
        _direct_hf_kj_g_he = (
            (_he_hf_kj_g_he + _binder_hf_kj_g_he) * _gibbs_basis
            if _he_hf_resolved else None
        )
        _direct_pv_blend = _he_pv_blend_he if _he_hf_resolved else None
        _bkw_prods = _bkw_predict_products(
            _blend_formula, 1.0,
            Q_kJ_g=Q_blend * 4.184e-3,
            rho_g_cm3=rho,
            D_m_s=D_km_s * 1000.0,
            hf_match_formula=_he_only_formula,
            hf_direct_kj_g=_direct_hf_kj_g_he,
            hf_direct_pv_blend=_direct_pv_blend,
        )
        # Product amounts stay on the per-gram-of-CHARGE basis so every
        # extensive per-mass output (mol/kg, entropy, thermodynamic Q,
        # calorimetric Q, internal energy) shares the same basis as D, P,
        # ρ₀ and the compression energy — no mixed-basis sums. The mol/mol
        # display columns keep their historical "per mol of EM formula unit"
        # convention via the effective MW below: one mol of HE formula unit
        # corresponds to _he_formula_mw grams of HE = _he_formula_mw /
        # w_det_total grams of charge. Intensive fields (T_CJ, mean MW,
        # mole/mass fractions) are basis-independent.
        _charge_g_per_mol_em = _he_formula_mw / _gibbs_basis
        _entries, _excl = _bkw_format_product_table(
            _bkw_prods.gaseous,
            _bkw_prods.condensed,
            _charge_g_per_mol_em,
        )
        _det_products = _entries
        _det_excluded = _excl

        # ── Gibbs solver convergence check ────────────────────────────────────
        # If any NR/BKW/T-bisection loop exhausted its iteration budget the
        # product distribution is an approximation, not a fully converged
        # minimum.  Surface a warning so operators and integration tests can
        # detect this without inspecting internal solver state.
        if not getattr(_bkw_prods, "solver_converged", True):
            # Task #888: name the likely responsible component/condition
            # instead of a generic message, so engineers can act on the
            # warning without spelunking through solver internals.
            _causes: list[str] = []
            if _non_chno_he:
                _causes.append(
                    "detonating component(s) with substantial metallic / "
                    "non-CHNO content: " + ", ".join(_non_chno_he)
                    + " — that mass is invisible to the CHNO product "
                    "equilibrium, so the Gibbs solve does not apply and "
                    "outputs fall back to empirical correlations"
                )
            if _unresolved_he_chno:
                _causes.append(
                    "detonating component(s) excluded from the element "
                    "balance (no CHNO formula): " + ", ".join(_unresolved_he_chno)
                )
            if _unresolved_binders:
                _causes.append(
                    "non-detonating component(s) excluded from the element "
                    "balance (no CHNO formula): " + ", ".join(_unresolved_binders)
                )
            if _he_hf_missing:
                _causes.append(
                    "no ΔHf° available for detonating component(s) "
                    + ", ".join(_he_hf_missing)
                    + " — the energy balance used a fallback estimate"
                )
            if w_det_total < 0.50:
                _causes.append(
                    f"heavy dilution (only {w_det_total * 100:.0f} % of the "
                    "charge is a registered explosive), which pushes the "
                    "solver toward an ill-conditioned regime"
                )
            # Oxygen balance of the charge element vector (per gram):
            # OB% = 1600 × (b_O − 2·b_C − b_H/2). Extreme values are a known
            # convergence-risk condition for the BKW/Gibbs solve.
            _ob_pct = 1600.0 * (
                _blend_formula["O"]
                - 2.0 * _blend_formula["C"]
                - 0.5 * _blend_formula["H"]
            )
            if _ob_pct < -80.0 or _ob_pct > 40.0:
                _causes.append(
                    f"extreme oxygen balance of the charge ({_ob_pct:+.0f} %), "
                    "far outside the calibrated CHNO product regime"
                )
            _msg = (
                "Gibbs solver convergence warning: one or more Newton-Raphson / "
                "BKW-fugacity / T-bisection loops exhausted their iteration budget "
                "without meeting the convergence criterion. Detonation product "
                "fractions are approximate."
            )
            if _causes:
                _msg += " Likely cause(s): " + "; ".join(_causes) + "."
            else:
                _msg += (
                    " Verify the formulation's elemental composition and "
                    "heat of formation."
                )
            logger.warning(_msg)
            _detonation_warnings.append(_msg)

        # ── Brutto formula and molar mass of the HE fraction ─────────────
        _C_at = round(_blend_C * _he_formula_mw, 3)
        _H_at = round(_blend_H * _he_formula_mw, 3)
        _N_at = round(_blend_N * _he_formula_mw, 3)
        _O_at = round(_blend_O * _he_formula_mw, 3)
        _bf_parts: list[str] = []
        if _C_at > 0.001: _bf_parts.append(f"C({_C_at:.3f})")
        if _H_at > 0.001: _bf_parts.append(f"H({_H_at:.3f})")
        if _N_at > 0.001: _bf_parts.append(f"N({_N_at:.3f})")
        if _O_at > 0.001: _bf_parts.append(f"O({_O_at:.3f})")
        _brutto_formula = "".join(_bf_parts) if _bf_parts else None
        _molar_mass_g_mol = round(_he_formula_mw, 2)

        # ── Moles per formula unit of EM ─────────────────────────────────
        _n_gas_mol_g  = _bkw_prods.n_gas          # mol/g of charge
        _n_cond_mol_g = _bkw_prods.n_cond         # mol/g of charge
        _moles_gas_mol_mol       = round(_n_gas_mol_g  * _charge_g_per_mol_em, 3)
        _moles_condensed_mol_mol = round(_n_cond_mol_g * _charge_g_per_mol_em, 3)

        # ── Mean molecular weights of product phases ──────────────────────
        if getattr(_bkw_prods, "mean_mw_gas", None):
            _mean_mw_gas = round(_bkw_prods.mean_mw_gas, 2)

        # Condensed mean MW: weighted sum over condensed species
        # (only C(graphite) in most SR-based models → MW ≈ 12.011)
        _COND_MW_FALLBACK: dict[str, float] = {"C": 12.011}
        _cond_mass_sum = sum(
            m * _COND_MW_FALLBACK.get(sp, 12.011)
            for sp, m in _bkw_prods.condensed.items()
        )
        _n_cond_total = sum(_bkw_prods.condensed.values())
        if _n_cond_total > 0:
            _mean_mw_condensed = round(_cond_mass_sum / _n_cond_total, 3)

        _n_all = _n_gas_mol_g + _n_cond_mol_g
        if _n_all > 0:
            _gas_mass_sum  = _n_gas_mol_g  * (_mean_mw_gas       or 28.0)
            _cond_mass_sum2 = _n_cond_mol_g * (_mean_mw_condensed or 12.011)
            _mean_mw_all = round((_gas_mass_sum + _cond_mass_sum2) / _n_all, 3)

        # ── Internal energy (kJ/kg) = thermodynamic Q_det + Ec ──────────
        # Q_det_thermo = −(Σnᵢ·Hf°ᵢ(products, 298K) − Hf°(explosive)/MW)
        # More physical than the empirical KJ Q parameter (calibrated for
        # D, not energy).  Condensed C(graphite): Hf° = 0 — no contribution.
        # Falls back to KJ Q when explosive Hf is not in _HF_KJ_MOL lookup.
        _hf_prod_kJ_g = sum(
            _ni * _SPECIES_HF298_KJ_MOL.get(_sp, 0.0)
            for _sp, _ni in _bkw_prods.gaseous.items()
        )
        _hf_expl_kJ_mol_ie = 0.0
        _hf_expl_wt_ie     = 0.0
        for _ew, _en in det_name_fracs:
            # Task #888: fall back to the reactants.json literature value so
            # HE components outside the small curated _HF_KJ_MOL table no
            # longer silently contribute zero to the reported Hf/Ef and
            # calorimetric Q_det. (The bkw_eos calibration table is NOT used
            # here — it follows an energy-balance convention that differs
            # from the crystalline ΔHf° these display fields report.)
            _ev = _HF_KJ_MOL.get(_norm(_en))
            if _ev is None:
                _ev = _REACTANT_HF_CACHE.get(_norm(_en))
            if _ev is not None:
                _hf_expl_kJ_mol_ie += (_ew / w_det_total) * _ev
                _hf_expl_wt_ie     += _ew / w_det_total
        _q_det_calorimetric_kJ_kg: float | None = None
        if _hf_expl_wt_ie > 0.0 and _he_formula_mw > 0.0:
            # Reactant Hf converted from per-gram-of-HE to per-gram-of-charge
            # (× w_det_total) so it matches the charge-basis product Hf sum
            # above — internal_energy then adds the compression energy, which
            # is also per kg of charge (V₀ = 1/ρ₀ of the whole charge).
            _hf_expl_kJ_g_ie    = (_hf_expl_kJ_mol_ie / _he_formula_mw) * _gibbs_basis
            _Q_det_thermo_kJ_kg = (-(_hf_prod_kJ_g - _hf_expl_kJ_g_ie)) * 1000.0
            _internal_energy_kJ_kg = round(
                _Q_det_thermo_kJ_kg + _compression_energy, 1
            )
            # Calorimetric Q_det: BKW products re-equilibrated at T_quench = 940 K.
            # Corrects for post-CJ Boudouard shift (2CO → CO₂ + C) and water-gas
            # shift which release additional enthalpy during product cooling.
            # For O-balanced/O-rich explosives (RDX, HMX, CL-20) this equals the
            # thermodynamic Q_det (no condensed C → no Boudouard shift).
            # T_quench = 940 K calibrated to match LASL TNT bomb-calorimetry
            # (4 190–4 563 kJ/kg) from the CJ-frozen value (~3 644 kJ/kg).
            try:
                from .bkw_eos import compute_q_det_calorimetric as _compute_q_cal
                _q_cal_kJ_g = _compute_q_cal(
                    hf_expl_kJ_g=_hf_expl_kJ_g_ie,
                    products=_bkw_prods,
                    T_quench_K=940.0,
                )
                _q_det_calorimetric_kJ_kg = round(_q_cal_kJ_g * 1000.0, 1)
            except Exception:
                pass
        else:
            _internal_energy_kJ_kg = round(_Q_det_kJ_kg + _compression_energy, 1)

        # ── Entropy at CJ from absolute ideal-gas expression ─────────────
        _T_cj_K = _bkw_prods.t_cj_k if _bkw_prods.t_cj_k and _bkw_prods.t_cj_k > 500 else None
        if _T_cj_K and _n_gas_mol_g > 0:
            _entropy_kJ_kg_K = round(
                _compute_entropy_kJ_kg_K(
                    _bkw_prods.gaseous, _n_gas_mol_g, _T_cj_K, P_cj_gpa
                ),
                3,
            )

        # ── Hf / Ef of the HE blend (kJ/kg) from lookup table ────────────
        _hf_blend_kJ_mol = 0.0
        _hf_blend_wt     = 0.0
        for _hf_w, _hf_name in det_name_fracs:
            _hf_val = _HF_KJ_MOL.get(_norm(_hf_name))
            if _hf_val is not None:
                _hf_blend_kJ_mol += (_hf_w / w_det_total) * _hf_val
                _hf_blend_wt     += _hf_w / w_det_total
        if _hf_blend_wt > 0 and _he_formula_mw > 0:
            # Convert from weighted kJ/mol to kJ/kg of HE, then to kJ/kg of
            # CHARGE (× w_det_total) so this field shares the same basis as
            # every other mass-specific energy output. Non-detonating diluent
            # Hf is not tabulated here and is treated as zero — same
            # convention as the thermodynamic-Q reactant Hf above.
            _hf_kJ_kg = round(
                _hf_blend_kJ_mol * 1000.0 / _he_formula_mw * _gibbs_basis, 1
            )
            # Ef = Hf + (H+N+O)/2 × RT₂₉₈
            # Formation reaction for solid HE:
            #   xC(s) + y/2 H₂(g) + z/2 N₂(g) + w/2 O₂(g) → HE(s)
            #   Δn_gas = −(H+N+O)/2 mol consumed (gaseous) → Ef = Hf − Δn_gas×RT
            # _blend_H/N/O are mol_atoms/g of HE; × _gibbs_basis → per g of
            # charge, matching _hf_kJ_kg above.
            # RT at 298.15 K = 2.479 kJ/mol; × 1000 → kJ/kg
            _RT_298 = 2.479  # kJ/mol
            _ef_correction = (
                (_blend_H + _blend_N + _blend_O) * _gibbs_basis
                / 2.0 * _RT_298 * 1000.0
            )
            _ef_kJ_kg = round(_hf_kJ_kg + _ef_correction, 1)

    except Exception as _exc:
        _tb = traceback.format_exc()
        _msg = f"BKW product-distribution block failed: {type(_exc).__name__}: {_exc}"
        logger.warning("%s\n%s", _msg, _tb)
        _detonation_warnings.append(_msg)

    # ── Hugoniot and isentrope tables ─────────────────────────────────────────
    _hugoniot_table: list[dict] | None = None
    _isentrope_table: list[dict] | None = None
    try:
        _T_cj_for_tables = (
            _bkw_prods.t_cj_k
            if _bkw_prods is not None and getattr(_bkw_prods, "t_cj_k", 0) > 500
            else max(_Q_det_kJ_kg / max(N_blend * 3.0 * _HUG_R_GAS, 1.0), 1000.0)
        )
        _hugoniot_table = _compute_hugoniot_table(
            rho0_g_cm3=rho,
            D_m_s=D_km_s * 1000.0,
            P_cj_gpa=P_cj_gpa,
            eta_CJ=_eta_CJ,
            Q_det_kJ_kg=_Q_det_kJ_kg,
            n_gas_mol_g=N_blend,
            T_cj_k=_T_cj_for_tables,
            initial_temp_k=initial_temp_c + 273.15,
        )
        _jwl_for_iso = (
            {k: v for k, v in jwl_blend.items() if k in ("A", "B", "R1", "R2", "omega", "E0")}
            if jwl_blend is not None else None
        )
        _isentrope_table = _compute_isentrope_table(
            rho0_g_cm3=rho,
            P_cj_gpa=P_cj_gpa,
            eta_CJ=_eta_CJ,
            gamma_CJ=_gamma_CJ,
            T_cj_k=_T_cj_for_tables,
            jwl=_jwl_for_iso,
        )
    except Exception as _exc:
        _tb = traceback.format_exc()
        _msg = f"Hugoniot/isentrope table computation failed: {type(_exc).__name__}: {_exc}"
        logger.warning("%s\n%s", _msg, _tb)
        _detonation_warnings.append(_msg)

    # ── Gurney energy and velocity ────────────────────────────────────────────
    # Gurney model: the chemical energy partitions between metal kinetic energy
    # and product internal energy.  From the isentropic CJ relation:
    #   √(2E_G) = D / √(2(γ_CJ + 1))   [km/s]
    #   E_G     = D² / (4(γ_CJ + 1))   [km²/s² ≡ kJ/g]
    # Reference: Cooper P.W. (1996) Explosives Engineering, Wiley-VCH, ch. 3;
    #            Gurney R.W. (1943) BRL Report 405.
    _gurney_velocity_formula_km_s = D_km_s / math.sqrt(2.0 * (_gamma_CJ + 1.0))
    # Cylinder-test empirical correction (LASL Dobratz 1985, Table 2-2).
    # The D/√(2γ+1) formula overestimates √(2Eɢ) for nitramine-class explosives
    # by ≈ 4–8 % vs the LASL copper cylinder test.  Regression fitted to three
    # LASL reference cylinder-test values: TNT 2.44, RDX 2.93, TATB 2.84 km/s.
    #   √(2Eɢ)_cyl = 0.674 × √(2Eɢ)_formula + 0.870  km/s  (R² = 0.997)
    # Corrected residuals (cylinder test): TNT +2.5 %, RDX −0.1 %, TATB −2.0 %.
    # The raw formula value is retained in gurney_velocity_formula_km_s for
    # backward compatibility and diagnostic comparison.
    _gurney_velocity_km_s = round(
        0.674 * _gurney_velocity_formula_km_s + 0.870, 3
    )
    # E_G is derived from the cylinder-test-corrected velocity so that
    # the invariant  E_G = v²/2  is always satisfied in the output dict.
    # (Using the formula-based velocity would break that identity.)
    _gurney_energy_kJ_g = _gurney_velocity_km_s ** 2 / 2.0

    _uses_screening_derived_tnc = any(
        _norm(name) in _SCREENING_DERIVED_KJ_NAMES
        for _, name in det_name_fracs
    )
    if _uses_screening_derived_tnc:
        notes.append(
            "TNC detonation inputs are formula/ΔHf-derived screening values "
            "(CEJEM 2025), not a measured or EXPLO5-calibrated TNC dataset."
        )

    return {
        "D_m_per_s":                round(D_km_s * 1000.0, 0),
        "P_GPa":                    round(P_cj_gpa, 2),
        "rho_charge_g_cm3":         round(rho, 3),
        "tnt_equiv_pct":            round(tnt_equiv_pct, 1),
        "explosive_mass_frac":      round(explosive_mass_frac, 4),
        "phi":                      round(phi, 4),
        "N_blend":                  round(N_blend, 5),
        "M_blend":                  round(M_blend, 2),
        "Q_blend_cal_g":            round(Q_blend, 1),
        "n_det_components":         len(det_components),
        "notes":                    "\n".join(notes) if notes else None,
        "provenance": (
            "kamlet_jacobs_bkwn_screening_derived"
            if _uses_screening_derived_tnc else "kamlet_jacobs_bkwn_calibrated"
        ),
        "bkw_d_correction":         round(bkw_d_factor, 4),
        "bkw_p_correction":         round(bkw_p_factor, 4),
        "references":               _REFERENCES,
        "jwl":                      jwl_blend,
        # ── Gurney metal-driving energy ─────────────────────────────────────
        "gurney_velocity_km_s":         round(_gurney_velocity_km_s, 3),
        "gurney_velocity_formula_km_s": round(_gurney_velocity_formula_km_s, 3),
        "gurney_energy_kJ_g":           round(_gurney_energy_kJ_g, 3),
        # ── CJ state (Rankine-Hugoniot, no γ=3 assumption) ─────────────────
        "u_p_m_per_s":              round(_u_p, 1),
        "c_J_m_per_s":              round(_c_J, 1),
        "rho_products_g_cm3":       round(_rho_products, 3),
        "V_products_cm3_g":         round(_V_products, 4),
        "gamma_CJ":                 round(_gamma_CJ, 3),
        "gas_volume_STP_dm3_kg":    round(_gas_volume_STP, 1),
        "oxygen_balance_pct":       oxygen_balance_pct,
        "compression_energy_kJ_kg": round(_compression_energy, 1),
        "heat_of_detonation_kJ_kg":        _Q_det_kJ_kg,
        "q_det_calorimetric_kJ_kg":        _q_det_calorimetric_kJ_kg,
        "internal_energy_kJ_kg":           _internal_energy_kJ_kg,
        # ── Product distribution (moles, mean MW) ──────────────────────────
        "moles_gas_mol_mol_em":       _moles_gas_mol_mol,
        "moles_condensed_mol_mol_em": _moles_condensed_mol_mol,
        "mean_mw_gas_g_mol":          _mean_mw_gas,
        "mean_mw_condensed_g_mol":    _mean_mw_condensed,
        "mean_mw_all_g_mol":          _mean_mw_all,
        "entropy_kJ_kg_K":            _entropy_kJ_kg_K,
        # ── Initial temperature echo ────────────────────────────────────────
        "initial_temp_c":           round(initial_temp_c, 1),
        # ── Reactant input echo ─────────────────────────────────────────────
        "brutto_formula":           _brutto_formula,
        "molar_mass_g_mol":         _molar_mass_g_mol,
        "ef_kJ_kg":                 _ef_kJ_kg,
        "hf_kJ_kg":                 _hf_kJ_kg,
        # ── Products table ──────────────────────────────────────────────────
        "detonation_products":      _det_products,
        "excluded_products":        _det_excluded,
        "t_cj_k":                   (_bkw_prods.t_cj_k if _bkw_prods is not None and _bkw_prods.t_cj_k > 0 else None),
        # ── Hugoniot and isentrope tables ───────────────────────────────────
        "hugoniot_table":           _hugoniot_table,
        "isentrope_table":          _isentrope_table,
        # ── Non-fatal computation warnings ──────────────────────────────────
        "detonation_warnings":      _detonation_warnings if _detonation_warnings else None,
        # Non-alarming informational notes (e.g. a documented default-grade
        # assumption for a bare/ungraded component name) — kept separate
        # from detonation_warnings so a fully-converged, complete result
        # never gets classified as "Partial result" by callers that key off
        # detonation_warnings being nonempty.
        "detonation_notes":         _detonation_notes if _detonation_notes else None,
        "gibbs_solver_converged":   getattr(_bkw_prods, "solver_converged", True) if _bkw_prods is not None else None,
        # ── EOS calculation notes (echoed from solver constants) ────────────
        "eos_notes": {
            "equation_of_state":       "BKW EOS",
            "constant_set":            "BKWN",
            "alpha":                   _BKWN_ALPHA,
            "beta":                    _BKWN_BETA,
            "kappa":                   _BKWN_KAPPA,
            "theta":                   _BKWN_THETA,
            "covolume_set":            "Set 1",
            "temperature_corrections": ["H2O", "NH3"],
            "activity_model":          "Model 1",
            "activity_model_desc":     "Condensed products form pure phase",
            "conc_threshold":          _CONC_THRESHOLD,
            "negligible_sum":          _NEGLIGIBLE_SUM,
            "condensed_correction":    _CONDENSED_CORR,
            "conv_tolerance":          _CONV_TOLERANCE,
        },
    }


def has_detonating_components(components: list[dict[str, Any]]) -> bool:
    """
    Return True if any component could contribute to a CJ detonation.

    A component qualifies if:
      (a) its role is in _DETONATING_ROLES, OR
      (b) its name matches a compound in _KJ_PARAMS (and its role is not
          an explicitly inert/non-detonating role)
    """
    for comp in components:
        role = (comp.get("role") or "").strip().lower()
        name = (comp.get("component") or "").strip()

        if role in _DETONATING_ROLES:
            return True

        # Name-based check: KJ match + role is not an explicitly non-detonating
        # role (nitrate-ester energetics detonate regardless of role)
        if (
            role not in _ENERGETIC_NON_DET_ROLES
            or _is_detonable_regardless_of_role(name)
        ) and _resolve_kj(name) is not None:
            return True

    return False
