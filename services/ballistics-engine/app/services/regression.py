"""
Regression-law module for MJ Labs Ballistics Engine.

Implements Saint-Robert / Vieille burn-rate law:
    r = a * P^n   (mm/s, MPa)

Reference calibration defaults:
- AP/HTPB composite 74/14/12 (AP/HTPB/Al):
    a ≈ 5.0, n ≈ 0.35
    Source: Sutton & Biblarz (2016), Table 12-2; Waesche & Wenograd (1969),
    AIAA Paper 69-507.
- NC/NG double-base 57/40/3 (NC/NG/DPA):
    a ≈ 8.0, n ≈ 0.28
    Source: Kubota, N. (2015). Propellants and Explosives (3rd ed.),
    Wiley-VCH, Chapter 3; also Vandenburg & Stephens (1978),
    Propellants and Explosives 3(4), 127-135.
- CL-20/GAP pressed (75/25):
    a ≈ 11.0, n ≈ 0.40
    Source: Yan et al. (2012) ICT Annual Conference Proceedings;
    Qin et al. (2009) Prop. Explos. Pyrotech. 34(4), 329-335.
- ADN-based aqueous gel (LMP-103S analogue):
    a ≈ 3.8, n ≈ 0.50
    Source: Anflo & Möllerberg (2009) Acta Astronautica 65(9-10), 1238-1249;
    Larsson & Wingborg (2011) AIAA 2011-5996.
- GAP/AP composite (20/80):
    a ≈ 6.5, n ≈ 0.36
    Source: Kim et al. (2003) Combust. Flame 134(3), 261-272;
    Kubota, N. (2015) Propellants and Explosives 3rd ed., Chapter 4.
- TAGN/Al composite (80/20):
    a ≈ 9.5, n ≈ 0.45
    Source: Ramakrishna et al. (2002) Prop. Explos. Pyrotech. 27(4), 230-236;
    Kubota, N. (2015) Propellants and Explosives 3rd ed., Chapter 6.
"""

from __future__ import annotations

import math
import logging
from typing import Any

import numpy as np

logger = logging.getLogger(__name__)

REFERENCE_LAWS: dict[str, dict[str, Any]] = {
    "ap_htpb_composite": {
        "a": 5.0,
        "n": 0.35,
        "label": "AP/HTPB composite",
        "pressure_min_mpa": 2.0,
        "pressure_max_mpa": 20.0,
        "law_form": "r=a*p^n",
        "reference": (
            "Sutton & Biblarz (2016), Rocket Propulsion Elements 9th ed., Table 12-2; "
            "Waesche & Wenograd (1969), AIAA Paper 69-507."
        ),
    },
    "nc_ng_double_base": {
        "a": 8.0,
        "n": 0.28,
        "label": "NC/NG double-base",
        "pressure_min_mpa": 0.5,
        "pressure_max_mpa": 30.0,
        "law_form": "r=a*p^n",
        "reference": (
            "Kubota, N. (2015). Propellants and Explosives, 3rd ed., Wiley-VCH, Chapter 3; "
            "Vandenburg & Stephens (1978), Propellants and Explosives 3(4), 127-135."
        ),
    },
    "cl20_gap_pressed": {
        "a": 11.0,
        "n": 0.40,
        "label": "CL-20/GAP pressed",
        "pressure_min_mpa": 2.0,
        "pressure_max_mpa": 20.0,
        "law_form": "r=a*p^n",
        "reference": (
            "Yan et al. (2012), ICT Annual Conference Proceedings; "
            "Qin et al. (2009), Prop. Explos. Pyrotech. 34(4), 329-335."
        ),
    },
    "adn_aqueous_gel": {
        "a": 3.8,
        "n": 0.50,
        "label": "ADN-based aqueous gel",
        "pressure_min_mpa": 0.4,
        "pressure_max_mpa": 2.5,
        "law_form": "r=a*p^n",
        "reference": (
            "Anflo & Möllerberg (2009), Acta Astronautica 65(9-10), 1238-1249; "
            "Larsson & Wingborg (2011), AIAA 2011-5996."
        ),
    },
    "gap_ap_composite": {
        "a": 6.5,
        "n": 0.36,
        "label": "GAP/AP composite",
        "pressure_min_mpa": 2.0,
        "pressure_max_mpa": 20.0,
        "law_form": "r=a*p^n",
        "reference": (
            "Kim et al. (2003), Combust. Flame 134(3), 261-272; "
            "Kubota, N. (2015). Propellants and Explosives, 3rd ed., Wiley-VCH, Chapter 4."
        ),
    },
    "tagn_al_composite": {
        "a": 9.5,
        "n": 0.45,
        "label": "TAGN/Al composite",
        "pressure_min_mpa": 3.0,
        "pressure_max_mpa": 20.0,
        "law_form": "r=a*p^n",
        "reference": (
            "Ramakrishna et al. (2002), Prop. Explos. Pyrotech. 27(4), 230-236; "
            "Kubota, N. (2015). Propellants and Explosives, 3rd ed., Wiley-VCH, Chapter 6."
        ),
    },
    # ── Composition Optimiser Pro: additional propellant/explosive classes ──
    "gap_cl20_advanced": {
        "a": 12.5,
        "n": 0.42,
        "label": "GAP/CL-20 advanced energetic",
        "pressure_min_mpa": 2.0,
        "pressure_max_mpa": 20.0,
        "law_form": "r=a*p^n",
        "reference": (
            "Wang et al. (2012), Prop. Explos. Pyrotech. 37, 264-272; "
            "Provatas (2000), DSTO-TR-0966 (GAP binder review)."
        ),
    },
    "pbx_rdx_hmx": {
        "a": 7.5,
        "n": 0.38,
        "label": "PBX-type (RDX/HMX + polymer)",
        "pressure_min_mpa": 2.0,
        "pressure_max_mpa": 25.0,
        "law_form": "r=a*p^n",
        "reference": "Akhavan (2004), The Chemistry of Explosives, 2nd ed., Ch. 5.",
    },
    "lova_rdx_gap": {
        "a": 6.0,
        "n": 0.32,
        "label": "LOVA (low-vulnerability)",
        "pressure_min_mpa": 1.0,
        "pressure_max_mpa": 20.0,
        "law_form": "r=a*p^n",
        "reference": "Kubota, N. (2015), Propellants and Explosives, 3rd ed., §8.5.",
    },
    "triple_base_ncngnq": {
        "a": 6.8,
        "n": 0.25,
        "label": "Triple-base (NC/NG/NQ)",
        "pressure_min_mpa": 0.5,
        "pressure_max_mpa": 35.0,
        "law_form": "r=a*p^n",
        "reference": "Kubota, N. (2015), Propellants and Explosives, 3rd ed., §3.4.",
    },
    "black_powder_knso3c": {
        "a": 15.0,
        "n": 0.55,
        "label": "Black powder (KNO3/C/S)",
        "pressure_min_mpa": 0.1,
        "pressure_max_mpa": 5.0,
        "law_form": "r=a*p^n",
        "reference": "Kubota, N. (2015), Propellants and Explosives, 3rd ed., §1.3 (historical propellants).",
    },
    "an_htpb_composite": {
        "a": 2.2,
        "n": 0.30,
        "label": "AN/HTPB composite",
        "pressure_min_mpa": 1.0,
        "pressure_max_mpa": 15.0,
        "law_form": "r=a*p^n",
        "reference": "Sutton & Biblarz (2016), RPE 9th ed. §12.6; Kubota (2015) §7.",
    },
    "tatb_insensitive": {
        "a": 3.0,
        "n": 0.33,
        "label": "TATB-based insensitive",
        "pressure_min_mpa": 2.0,
        "pressure_max_mpa": 20.0,
        "law_form": "r=a*p^n",
        "reference": "Akhavan (2004), The Chemistry of Explosives, 2nd ed., Ch. 5.",
    },
    "melt_cast_compb_octol": {
        "a": 1.8,
        "n": 0.28,
        "label": "Melt-cast (Comp B / Octol)",
        "pressure_min_mpa": 1.0,
        "pressure_max_mpa": 20.0,
        "law_form": "r=a*p^n",
        "reference": "Akhavan (2004), The Chemistry of Explosives, 2nd ed., Ch. 5.",
    },
}


def _vieille(p: np.ndarray, a: float, n: float) -> np.ndarray:
    return a * np.power(np.maximum(p, 1e-9), n)


def fit_regression(
    points: list[dict[str, float]],
    law_form: str = "r=a*p^n",
) -> dict[str, Any]:
    """
    Fit Saint-Robert / Vieille burn-rate law to pressure/burn-rate data.

    Args:
        points: list of {"pressure_mpa": float, "burn_rate_mm_s": float}
        law_form: currently only "r=a*p^n" is supported

    Returns:
        {"a": float, "n": float, "r2": float, "law_form": str}
    """
    from scipy.optimize import curve_fit

    if len(points) < 2:
        raise ValueError("At least 2 data points required for regression fit")

    pressures = np.array([p["pressure_mpa"] for p in points], dtype=float)
    rates = np.array([p["burn_rate_mm_s"] for p in points], dtype=float)

    if np.any(pressures <= 0) or np.any(rates <= 0):
        raise ValueError("All pressure and burn-rate values must be positive")

    try:
        popt, _ = curve_fit(
            _vieille,
            pressures,
            rates,
            p0=[5.0, 0.35],
            bounds=([0.01, 0.0], [100.0, 2.0]),
            maxfev=10000,
        )
        a, n = float(popt[0]), float(popt[1])
    except Exception as exc:
        logger.warning("curve_fit failed (%s); using log-log linear fit", exc)
        ln_p = np.log(pressures)
        ln_r = np.log(rates)
        coeffs = np.polyfit(ln_p, ln_r, 1)
        n = float(coeffs[0])
        a = float(math.exp(coeffs[1]))

    predicted = _vieille(pressures, a, n)
    ss_res = float(np.sum((rates - predicted) ** 2))
    ss_tot = float(np.sum((rates - rates.mean()) ** 2))
    r2 = 1.0 - ss_res / ss_tot if ss_tot > 0 else 1.0

    return {
        "a": round(a, 4),
        "n": round(n, 4),
        "r2": round(r2, 4),
        "law_form": law_form,
    }


def predict_burn_rate(p_mpa: float, a: float, n: float) -> float:
    """
    Predict burn rate at pressure p_mpa using Vieille law r = a * p^n.

    Returns burn rate in mm/s.
    """
    return round(a * (max(p_mpa, 1e-9) ** n), 3)


def temperature_sensitivity(
    burn_rate_ref: float,
    p_mpa: float,
    a: float,
    n: float,
    alpha: float = 0.002,
    T_ref_c: float = 20.0,
    T_c: float = 60.0,
) -> float:
    """
    Temperature-corrected burn rate using exponential scaling:
        r(T) = r(T_ref) * exp(alpha * (T - T_ref))

    Args:
        burn_rate_ref: reference burn rate at T_ref_c (mm/s)
        p_mpa: chamber pressure (MPa)
        a, n: Vieille coefficients
        alpha: temperature sensitivity coefficient (1/°C), typical 0.001-0.003
        T_ref_c: reference temperature (°C)
        T_c: operating temperature (°C)

    Returns:
        corrected burn rate (mm/s)
    """
    r_ref = burn_rate_ref if burn_rate_ref > 0 else predict_burn_rate(p_mpa, a, n)
    return round(r_ref * math.exp(alpha * (T_c - T_ref_c)), 3)


def get_reference_law(propellant_class: str) -> dict[str, Any] | None:
    """
    Return the closest reference calibration law for a given propellant class.
    """
    cls = (propellant_class or "").lower().replace("-", "_").replace(" ", "_")

    # ── Composition Optimiser Pro: additional classes (checked first — several
    # share tokens like "gap"/"rdx"/"hmx"/"nc" with the original 8 classes, so
    # the more specific new-class checks must win before the generic ones). ──
    if "advanced" in cls:
        return REFERENCE_LAWS["gap_cl20_advanced"]
    if "pbx" in cls:
        return REFERENCE_LAWS["pbx_rdx_hmx"]
    if "lova" in cls:
        return REFERENCE_LAWS["lova_rdx_gap"]
    if "triple" in cls or "nq" in cls or "nitroguanidine" in cls:
        return REFERENCE_LAWS["triple_base_ncngnq"]
    if "black" in cls and "powder" in cls or "blackpowder" in cls or "knsb" in cls:
        return REFERENCE_LAWS["black_powder_knso3c"]
    if "meltcast" in cls or "melt_cast" in cls or "compb" in cls or "octol" in cls:
        return REFERENCE_LAWS["melt_cast_compb_octol"]
    if "tatb" in cls:
        return REFERENCE_LAWS["tatb_insensitive"]
    if ("an" == cls or "an_" in cls or "_an" in cls or "anbased" in cls or "anhtpb" in cls
            or "ammoniumnitrate" in cls) and "adn" not in cls and "tagn" not in cls:
        return REFERENCE_LAWS["an_htpb_composite"]

    if "cl20" in cls or "cl_20" in cls or "hexanitrohexaaza" in cls:
        return REFERENCE_LAWS["cl20_gap_pressed"]
    if "adn" in cls and ("gel" in cls or "aqueous" in cls):
        return REFERENCE_LAWS["adn_aqueous_gel"]
    if "tagn" in cls:
        return REFERENCE_LAWS["tagn_al_composite"]
    if "gap" in cls and "ap" in cls:
        return REFERENCE_LAWS["gap_ap_composite"]
    if "double" in cls or "nc" in cls or "nitrocellulose" in cls:
        return REFERENCE_LAWS["nc_ng_double_base"]
    if "composite" in cls or "ap" in cls or "htpb" in cls:
        return REFERENCE_LAWS["ap_htpb_composite"]
    if "gap" in cls:
        return REFERENCE_LAWS["gap_ap_composite"]
    if "adn" in cls:
        return REFERENCE_LAWS["adn_aqueous_gel"]
    return None
