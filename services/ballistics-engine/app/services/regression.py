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
import re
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


# ── Composition-sensitive adjustment of the literature reference law ───────
#
# REFERENCE_LAWS above is a flat, single (a, n) pair per broad propellant
# *class*. Two formulations that both fall into e.g. "ap_htpb_composite"
# would previously receive the exact same burn-rate coefficient regardless
# of how much oxidizer they actually contain or whether a burn-rate catalyst
# was added — which is what produced identical IB numbers for materially
# different formulations. The adjustments below are deliberately modest,
# order-of-magnitude corrections layered on top of the literature default;
# they are NOT a substitute for real strand-burner/closed-bomb calibration
# (use the "Lab" fit-regression workflow for that), and every adjustment is
# reported back so the UI can disclose it rather than presenting it as an
# unadjusted, "engine-computed" fit.

# Baseline oxidizer mass fraction implicitly assumed by each REFERENCE_LAWS
# entry, taken from the literature composition each entry was calibrated
# against (see seed.py REFERENCE_PROPELLANTS, which encodes the same source
# compositions). Only classes with a documented reference composition are
# included — extrapolating an oxidizer-loading trend for classes with no
# known baseline would fabricate false precision.
_CLASS_BASELINE_OXIDIZER_FRACTION: dict[str, float] = {
    "ap_htpb_composite": 0.74,   # Caveny & Glick (1975), AIAA J. 13(10)
    "nc_ng_double_base": 0.57,   # NC content, Kubota (2015) Ch.3
    "cl20_gap_pressed": 0.75,    # Yan et al. (2012)
    "adn_aqueous_gel": 0.63,     # Anflo & Möllerberg (2009)
    "gap_ap_composite": 0.80,    # Kim et al. (2003)
    "tagn_al_composite": 0.80,   # Ramakrishna et al. (2002)
}

# Approximate exponent for scaling the Vieille "a" coefficient with the
# ratio of actual-to-baseline oxidizer loading. Order-of-magnitude only —
# consistent with the general trend (higher oxidizer loading -> faster burn)
# documented qualitatively in Sutton & Biblarz (2016) Ch.12 and Kubota (2015)
# Ch.4; the exact exponent is formulation-specific and requires calibration.
_OXIDIZER_LOADING_EXPONENT = 1.8
_OXIDIZER_RATIO_CLAMP = (0.6, 1.5)
_OXIDIZER_FRACTION_SANE_RANGE = (0.30, 0.95)

# Burn-rate catalysts/modifiers and their approximate effect on the Vieille
# coefficients at a "typical" reference loading. Values are broad literature
# approximations (Kubota (2015) Ch.4-5 on burn-rate modifiers; catalysts
# generally raise "a" and can flatten "n" via plateau/mesa burning), not a
# precise fit — real magnitude depends heavily on particle size/dispersion
# which this model has no visibility into.
_BURN_RATE_CATALYSTS: dict[str, dict[str, Any]] = {
    "iron oxide": {"ref_loading": 0.02, "a_mult_at_ref": 1.35, "n_delta_at_ref": -0.02,
                   "aliases": ("fe2o3", "ferric oxide", "iron(iii) oxide", "iron iii oxide")},
    "copper chromite": {"ref_loading": 0.02, "a_mult_at_ref": 1.8, "n_delta_at_ref": -0.05,
                        "aliases": ("copper ii chromite", "cuo cr2o3")},
    "catocene": {"ref_loading": 0.02, "a_mult_at_ref": 1.6, "n_delta_at_ref": -0.03, "aliases": ()},
    "n-butylferrocene": {"ref_loading": 0.02, "a_mult_at_ref": 1.5, "n_delta_at_ref": -0.03,
                         "aliases": ("n butylferrocene", "nbf", "n-butyl ferrocene")},
    "ferrocene": {"ref_loading": 0.02, "a_mult_at_ref": 1.4, "n_delta_at_ref": -0.02, "aliases": ()},
}

_A_ADJUSTMENT_CLAMP = (0.5, 3.0)
_N_SANE_RANGE = (0.15, 0.65)

# ── Particle-size-sensitive burn-rate correction ───────────────────────────
#
# Metal-fuel (primarily Al) and oxidiser (primarily AP) particle size
# significantly affects the Vieille pre-exponential factor (a) in composite
# propellants. The pressure exponent (n) is essentially unchanged
# (Galfetti et al. 2006, §5: "All the investigated propellants showed a very
# similar pressure exponent").
#
# Calibration source for Al: Galfetti et al. (2006), J. Phys.: Condens.
# Matter 18, S1991–S2005, Table 7 (Series I, AP/HTPB/Al at 68/17/15 mass%,
# bimodal AP).  Measured Vieille parameters are in bar-basis (rb = a*p^n,
# p in bar); converted here to MPa-basis (a_MPa = a_bar × 10^n) and then
# expressed as multipliers relative to the 30 µm spherical Al reference
# (P 05 in their notation, a=1.32, n=0.39 → a_MPa=3.241 mm/s/MPa^n).
#
# Breakpoints: (D50_um, a_multiplier_vs_30um_reference)
_AL_D50_BREAKPOINTS: list[tuple[float, float]] = [
    (0.10, 1.791),   # P 01a: 100 nm EEW nano-Al, a_bar=2.42, n=0.38
    (0.20, 1.315),   # P 04a: 200 nm plasma-coated nano-Al, a_bar=1.86, n=0.36
    (2.50, 1.056),   # P 03d: 2.5 µm, a_bar=1.46, n=0.37
    (30.0, 1.000),   # P 05: 30 µm (reference spherical industrial Al)
    (50.0, 0.876),   # P 06: 50 µm flakes, a_bar=1.08, n=0.42
]
# Cap: below 0.05 µm or above 300 µm we extrapolate no further than the
# nearest measured endpoint.
_AL_D50_CLAMP = (0.05, 300.0)   # µm

# AP particle-size effect on composite propellant burn rate.
# Sources: Beckstead, Derr & Price (1970), AIAA J. 8(12), 2200–2207;
# Kubota, N. (2015), Propellants and Explosives, 3rd ed., Wiley, Ch.4;
# Sutton & Biblarz (2016), RPE 9th ed., §12.3.
# Effect is real but ~4–5× smaller than the Al-size effect.
# Reference: 200 µm (typical coarse AP in composite propellants).
_AP_D50_BREAKPOINTS: list[tuple[float, float]] = [
    (5.0,   1.25),   # ultra-fine AP, Kubota (2015) §4.3 experimental data
    (50.0,  1.10),   # fine AP
    (200.0, 1.00),   # reference coarse AP
    (400.0, 0.94),   # very coarse AP
]
_AP_D50_CLAMP = (2.0, 500.0)    # µm

# Only apply the Al particle-size correction to composite propellant classes
# where the Galfetti et al. (2006) AP/HTPB/Al calibration is physically
# applicable.  Double-base, nitramine-only, and gun-propellant classes are
# excluded; Al in those systems does not act through the same surface-burning
# mechanism and the multipliers are uncalibrated.
_AL_SIZE_APPLICABLE_CLASSES = frozenset({
    "ap_htpb_composite",
    "gap_ap_composite",
    "tagn_al_composite",
    "an_htpb_composite",
    "cl20_gap_pressed",
    "gap_cl20_advanced",
})

# Only apply AP size correction to composite-type propellants where AP is the
# primary oxidiser (not to double-base / nitramine classes which have no AP).
_AP_SIZE_APPLICABLE_CLASSES = frozenset({
    "ap_htpb_composite",
    "gap_ap_composite",
    "tagn_al_composite",
    "an_htpb_composite",    # AN classes respond similarly to fine oxidiser
})

# Regex that extracts a D50 value and its unit from a component name string.
# Handles both formats produced by _psv() and any manually-written parenthetical:
#   "Ammonium perchlorate (D50 50.0 μm)", "Aluminium (D50 0.1 μm)"
#   "Alex (nanoAl, 50 nm, uncoated)", "AP (D50≈90µm)"
_D50_RE = re.compile(
    r"[Dd]50\s*[≈=\s]?\s*(\d+(?:\.\d+)?)\s*(μm|um|µm|nm)"
    r"|(?:^|[,(/ ])\s*(\d+(?:\.\d+)?)\s*(nm|μm|um|µm)\b",
    re.UNICODE,
)
# Standalone "50 nm" at start of note field (Alex series names): second branch


def _extract_d50_um(name: str) -> float | None:
    """
    Parse a D50 particle-size from a component name string.

    Returns the size in µm, or None if no recognisable D50 tag is found.

    Examples
    --------
    >>> _extract_d50_um("Ammonium perchlorate (D50 50.0 μm)")
    50.0
    >>> _extract_d50_um("Aluminium (D50 0.1 μm)")
    0.1
    >>> _extract_d50_um("Alex (nanoAl, 50 nm, uncoated)")
    0.05
    >>> _extract_d50_um("Aluminium powder")  # → None (no size info)
    """
    if not name:
        return None
    # Prefer an explicit "D50" tag
    for m in _D50_RE.finditer(name):
        val_str = m.group(1) or m.group(3)
        unit    = (m.group(2) or m.group(4) or "").lower().replace("μ", "u").replace("µ", "u")
        if val_str is None:
            continue
        val = float(val_str)
        if unit in ("nm",):
            return val / 1000.0
        return val   # µm
    return None


def _is_al_fuel(name: str, role: str) -> bool:
    """Return True if this component is an aluminium metal fuel."""
    n = (name or "").lower()
    r = (role or "").lower()
    return (
        "alumin" in n          # aluminium / aluminum
        or "alex" in n         # Alex nano-Al series
        or n.startswith("al ") or n == "al"
    ) and ("oxid" not in n)    # exclude Al2O3, AlN, aluminium oxide etc.


def _is_ap_oxidiser(name: str, role: str) -> bool:
    """Return True if this component is ammonium perchlorate (AP).

    Handles the long name, the chemical formula, and common shorthands
    including forms produced by _psv() ("AP (D50 50.0 μm)") where the
    two-letter symbol is immediately followed by a space, parenthesis,
    slash, hyphen, or end-of-string.
    """
    n = (name or "").lower()
    if "ammonium perchlorate" in n or n == "nh4clo4":
        return True
    # Match bare "ap" or "ap" followed by a non-alpha delimiter, e.g.
    # "ap (d50 50 μm)", "ap/htpb", "ap-coarse".  This avoids false
    # matches on "apatite", "apex", etc.
    if n == "ap" or (n.startswith("ap") and len(n) > 2 and n[2] in (" ", "(", "/", "-", "_")):
        return True
    return False


def _interp_log_breakpoints(d50_um: float, breakpoints: list[tuple[float, float]]) -> float:
    """
    Linearly interpolate a multiplier in log(D50) space from a breakpoint table.

    The table must be sorted by D50 ascending. Values outside the table's range
    are extrapolated as the nearest endpoint (no extrapolation beyond the calibrated
    regime).
    """
    bp = breakpoints  # already sorted ascending
    if d50_um <= bp[0][0]:
        return bp[0][1]
    if d50_um >= bp[-1][0]:
        return bp[-1][1]
    for i in range(len(bp) - 1):
        d_lo, m_lo = bp[i]
        d_hi, m_hi = bp[i + 1]
        if d_lo <= d50_um <= d_hi:
            # linear interpolation in log(D50) space
            t = (math.log(d50_um) - math.log(d_lo)) / (math.log(d_hi) - math.log(d_lo))
            return m_lo + t * (m_hi - m_lo)
    return 1.0


def _particle_size_correction(
    components: list[dict[str, Any]],
    propellant_class: str,
) -> tuple[float, list[str]]:
    """
    Compute an overall a-coefficient multiplier due to particle size effects.

    Returns (a_multiplier, notes_list).

    The correction covers:
    - Aluminium metal fuel D50 (dominant effect, calibrated from Galfetti et
      al. 2006 Series I data; only for classes in _AL_SIZE_APPLICABLE_CLASSES).
      Double-base, nitramine-only, and gun-propellant classes are excluded —
      the calibration is uncalibrated for those systems.
    - Ammonium perchlorate D50 (secondary effect, from Beckstead 1970 /
      Kubota 2015; only for classes in _AP_SIZE_APPLICABLE_CLASSES).

    When multiple Al or AP components are present (bimodal particle size
    distribution), the effective multiplier is the mass-fraction-weighted
    average of each component's individual multiplier. This is a conservative
    estimate — real synergistic effects in bimodal nano+micro blends are
    larger (Galfetti 2006, Series II) but require a more complex model.

    No correction is applied for components without a recognisable D50 tag in
    their name — the literature-default reference law already reflects typical
    industrial particle sizes (Al ~30 µm, AP ~200 µm), so an absence of D50
    info is treated as "use reference particle size".
    """
    cls = (propellant_class or "").lower().replace("-", "_").replace(" ", "_")
    notes: list[str] = []
    overall_mult = 1.0

    # ── Aluminium particle-size effect ────────────────────────────────────
    # Gated to classes calibrated by Galfetti et al. (2006): composite/PBX
    # propellants where Al burns at the surface and feeds heat back via AP
    # decomposition.  Double-base, nitramine-only, and gun-propellant classes
    # are excluded — the multipliers are uncalibrated for those systems.
    if cls in _AL_SIZE_APPLICABLE_CLASSES:
        al_total_frac = 0.0
        al_weighted_mult = 0.0
        al_any_sized = False

        for c in components or []:
            name = str(c.get("component") or "")
            role = str(c.get("role") or "")
            frac = float(c.get("mass_fraction") or 0.0)
            if frac <= 0 or not _is_al_fuel(name, role):
                continue
            d50 = _extract_d50_um(name)
            if d50 is None:
                # No size tag → treat as reference (mult = 1.0, no adjustment)
                al_total_frac += frac
                al_weighted_mult += frac * 1.0
                continue
            al_any_sized = True
            d50_clamped = max(_AL_D50_CLAMP[0], min(_AL_D50_CLAMP[1], d50))
            mult = _interp_log_breakpoints(d50_clamped, _AL_D50_BREAKPOINTS)
            al_total_frac += frac
            al_weighted_mult += frac * mult

        if al_total_frac > 1e-4 and al_any_sized:
            eff_al_mult = al_weighted_mult / al_total_frac
            overall_mult *= eff_al_mult
            # Report only if the effect is non-trivial (>1%)
            if abs(eff_al_mult - 1.0) > 0.01:
                pct_str = f"{(eff_al_mult - 1.0) * 100:+.0f}%"
                notes.append(
                    f"Al particle-size effect: effective D50-weighted multiplier on burn-rate "
                    f"coefficient 'a' = x{eff_al_mult:.3f} ({pct_str} vs 30 µm reference). "
                    f"Source: Galfetti et al. (2006), J. Phys.: Condens. Matter 18, S1991."
                )

    # ── AP particle-size effect (only for AP-primary composite classes) ────
    if cls in _AP_SIZE_APPLICABLE_CLASSES:
        ap_total_frac = 0.0
        ap_weighted_mult = 0.0
        ap_any_sized = False

        for c in components or []:
            name = str(c.get("component") or "")
            role = str(c.get("role") or "")
            frac = float(c.get("mass_fraction") or 0.0)
            if frac <= 0 or not _is_ap_oxidiser(name, role):
                continue
            d50 = _extract_d50_um(name)
            if d50 is None:
                ap_total_frac += frac
                ap_weighted_mult += frac * 1.0
                continue
            ap_any_sized = True
            d50_clamped = max(_AP_D50_CLAMP[0], min(_AP_D50_CLAMP[1], d50))
            mult = _interp_log_breakpoints(d50_clamped, _AP_D50_BREAKPOINTS)
            ap_total_frac += frac
            ap_weighted_mult += frac * mult

        if ap_total_frac > 1e-4 and ap_any_sized:
            eff_ap_mult = ap_weighted_mult / ap_total_frac
            overall_mult *= eff_ap_mult
            if abs(eff_ap_mult - 1.0) > 0.01:
                pct_str = f"{(eff_ap_mult - 1.0) * 100:+.0f}%"
                notes.append(
                    f"AP particle-size effect: effective D50-weighted multiplier on 'a' "
                    f"= x{eff_ap_mult:.3f} ({pct_str} vs 200 µm reference). "
                    f"Source: Beckstead, Derr & Price (1970), AIAA J. 8(12); "
                    f"Kubota (2015), Ch.4."
                )

    return overall_mult, notes


def _norm_component_name(name: str) -> str:
    return (name or "").strip().lower().replace("-", " ").replace("_", " ")


def _oxidizer_mass_fraction(components: list[dict[str, Any]]) -> float | None:
    """Sum mass_fraction of components whose declared role is an oxidizer."""
    total = 0.0
    found = False
    for c in components or []:
        role = str(c.get("role") or "").strip().lower()
        if "oxid" in role:
            frac = c.get("mass_fraction")
            if frac is not None:
                total += float(frac)
                found = True
    return total if found else None


def _matched_catalyst(components: list[dict[str, Any]]) -> tuple[str, float, dict[str, Any]] | None:
    """
    Return (catalyst_key, mass_fraction, params) for the strongest-effect
    burn-rate catalyst found in the composition, or None if none present.
    """
    best: tuple[str, float, dict[str, Any]] | None = None
    for c in components or []:
        name = _norm_component_name(str(c.get("component") or ""))
        if not name:
            continue
        frac = float(c.get("mass_fraction") or 0.0)
        if frac <= 0:
            continue
        for key, params in _BURN_RATE_CATALYSTS.items():
            tokens = (key,) + tuple(params.get("aliases", ()))
            if any(t in name for t in tokens):
                scale = min(frac / params["ref_loading"], 2.5)
                effective_mult = 1.0 + (params["a_mult_at_ref"] - 1.0) * scale
                if best is None or effective_mult > best[2].get("_effective_mult", 0.0):
                    enriched = dict(params)
                    enriched["_effective_mult"] = effective_mult
                    enriched["_scale"] = scale
                    best = (key, frac, enriched)
    return best


def get_composition_adjusted_law(
    propellant_class: str,
    components: list[dict[str, Any]] | None,
) -> dict[str, Any] | None:
    """
    Return the literature reference law for `propellant_class`, adjusted for
    the actual formulation's oxidizer loading and burn-rate catalyst content
    when that signal is available. Returns None if no reference law matches
    the class at all.

    The returned dict includes the base REFERENCE_LAWS fields plus:
      - "adjusted": bool — whether any composition-based adjustment fired
      - "adjustment_notes": list[str] — human-readable explanation, if any
    """
    base = get_reference_law(propellant_class)
    if base is None:
        return None

    cls = (propellant_class or "").lower().replace("-", "_").replace(" ", "_")
    a, n = base["a"], base["n"]
    notes: list[str] = []
    adjusted = False
    components = components or []

    baseline_ox = _CLASS_BASELINE_OXIDIZER_FRACTION.get(cls)
    if baseline_ox is not None:
        ox_frac = _oxidizer_mass_fraction(components)
        if ox_frac is not None:
            lo, hi = _OXIDIZER_FRACTION_SANE_RANGE
            ox_frac_clamped = max(lo, min(hi, ox_frac))
            ratio = ox_frac_clamped / baseline_ox
            ratio = max(_OXIDIZER_RATIO_CLAMP[0], min(_OXIDIZER_RATIO_CLAMP[1], ratio))
            if abs(ratio - 1.0) > 0.02:
                a = a * (ratio ** _OXIDIZER_LOADING_EXPONENT)
                adjusted = True
                notes.append(
                    f"Oxidizer loading {ox_frac * 100:.0f}% vs literature baseline "
                    f"{baseline_ox * 100:.0f}% for this class -> burn-rate coefficient "
                    f"scaled by an approximate oxidizer-loading trend (x{ratio ** _OXIDIZER_LOADING_EXPONENT:.2f})."
                )

    catalyst = _matched_catalyst(components)
    if catalyst is not None:
        key, frac, params = catalyst
        a = a * params["_effective_mult"]
        n = n + params["n_delta_at_ref"] * params["_scale"]
        adjusted = True
        notes.append(
            f"Burn-rate catalyst '{key}' detected at {frac * 100:.2f}% mass fraction -> "
            f"coefficient scaled x{params['_effective_mult']:.2f}, exponent shifted by "
            f"{params['n_delta_at_ref'] * params['_scale']:+.3f} (approximate, literature-typical effect)."
        )

    ps_mult, ps_notes = _particle_size_correction(components, propellant_class)
    if abs(ps_mult - 1.0) > 0.01:
        a = a * ps_mult
        adjusted = True
        notes.extend(ps_notes)

    a_lo, a_hi = base["a"] * _A_ADJUSTMENT_CLAMP[0], base["a"] * _A_ADJUSTMENT_CLAMP[1]
    a = max(a_lo, min(a_hi, a))
    n = max(_N_SANE_RANGE[0], min(_N_SANE_RANGE[1], n))

    result = dict(base)
    result["a"] = round(a, 4)
    result["n"] = round(n, 4)
    result["adjusted"] = adjusted
    result["adjustment_notes"] = notes
    return result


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
