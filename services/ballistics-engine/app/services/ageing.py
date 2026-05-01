"""
Shelf life & ageing ODE model for energetic propellant formulations.

Models stabiliser depletion using a first-order Arrhenius-integrated ODE:

    d[S]/dt = -k₀ · exp(-Eₐ/RT) · [S]

Analytical solution (exact for first-order):

    S(t) = S₀ · exp(-k(T) · t)

Service life is defined as the time when S(t) falls to 10 % of S₀
(i.e. 90 % of the stabiliser consumed).

Pre-computes curves at 14 discrete storage temperatures so the frontend can
update the depletion chart client-side without a new API call.

References:
- Wilker, S. (2007). Stability Assessment of Gun and Rocket Propellants. ICT
  Fraunhofer. ISBN 978-3-00-022070-7.
- Bohn, M.A. (2002). Kinetic modelling of the ageing of gun propellants.
  Propellants Explos. Pyrotech. 27: 145-149.
- Langlet, A. et al. (1995). Thermal behaviour of NC/NG propellants. J. Hazard.
  Mater. 40: 263-284.
- MIL-PRF-10547G (2006). Propellant, Solid, Stabiliser Requirements.
- NATO STANAG 4110 (2016). Stability Requirements for Propellants.
"""

from __future__ import annotations

import math
from typing import Any

R_GAS = 8.314          # J / mol / K
DEPLETION_THRESHOLD = 0.10   # service life ends when 10 % of stabiliser remains
TIME_GRID_YEARS = 30
N_POINTS = 61          # one point per ~6 months (30 yr × 2 + 1)

# ---------------------------------------------------------------------------
# Stabiliser kinetics database
# Ea calibrated to effective depletion rate in propellant matrices
# (not pure-compound decomposition; see Bohn 2002, Wilker 2007)
# ---------------------------------------------------------------------------
STABILISER_KINETICS: dict[str, dict[str, Any]] = {
    "dpa": {
        "display": "DPA (diphenylamine)",
        "ea_j_mol": 95_000.0,
        "ln_a_s": math.log(2.5e8),
        "refs": [
            "Wilker S. (2007). Stability Assessment of Gun & Rocket Propellants. ICT Fraunhofer.",
            "Bohn M.A. (2002). Kinetic modelling of the ageing of gun propellants. "
            "Propellants Explos. Pyrotech. 27:145-149.",
        ],
    },
    "ec": {
        "display": "EC (ethyl centralite / diethyldiphenylurea)",
        "ea_j_mol": 102_000.0,
        "ln_a_s": math.log(8.0e8),
        "refs": [
            "Langlet A. et al. (1995). Thermal behaviour of NC-NG propellants. "
            "J. Hazard. Mater. 40:263-284.",
            "Bohn M.A. (2002). Propellants Explos. Pyrotech. 27:145-149.",
        ],
    },
    "akardite ii": {
        "display": "Akardite II (diphenyl urea / carbamite)",
        "ea_j_mol": 108_000.0,
        "ln_a_s": math.log(5.0e9),
        "refs": [
            "Bohn M.A. (2002). Kinetic modelling of the ageing of gun propellants. "
            "Propellants Explos. Pyrotech. 27:145-149.",
        ],
    },
    "methyl centralite": {
        "display": "MC (methyl centralite / dimethyldiphenylurea)",
        "ea_j_mol": 100_000.0,
        "ln_a_s": math.log(6.5e8),
        "refs": [
            "Bohn M.A. (2002). Propellants Explos. Pyrotech. 27:145-149.",
        ],
    },
    "resorcinol": {
        "display": "Resorcinol (composite propellant stabiliser)",
        "ea_j_mol": 88_000.0,
        "ln_a_s": math.log(5.0e7),
        "refs": [
            "Agrawal J.P. (2010). High Energy Materials. Wiley-VCH. Table 7.3.",
        ],
    },
    "2-nitrodiphenylamine": {
        "display": "2-NDPA (2-nitrodiphenylamine)",
        "ea_j_mol": 98_000.0,
        "ln_a_s": math.log(4.0e8),
        "refs": [
            "Wilker S. (2007). Stability Assessment of Gun & Rocket Propellants. ICT Fraunhofer.",
        ],
    },
}

# ---------------------------------------------------------------------------
# Name normaliser → canonical stabiliser key
# ---------------------------------------------------------------------------
STABILISER_NAME_MAP: dict[str, str] = {
    # DPA
    "diphenylamine": "dpa",
    "dpa": "dpa",
    "n-phenylaniline": "dpa",
    "phenylaniline": "dpa",
    # EC
    "ethyl centralite": "ec",
    "ec": "ec",
    "centralite i": "ec",
    "diethyldiphenylurea": "ec",
    "diethyl-diphenylurea": "ec",
    "sym-diethyldiphenylurea": "ec",
    # Akardite II
    "akardite ii": "akardite ii",
    "akardite": "akardite ii",
    "diphenyl urea": "akardite ii",
    "carbamite": "akardite ii",
    "n,n-diphenylurea": "akardite ii",
    "diphenylurea": "akardite ii",
    # Methyl centralite
    "methyl centralite": "methyl centralite",
    "mc": "methyl centralite",
    "centralite ii": "methyl centralite",
    "dimethyldiphenylurea": "methyl centralite",
    # Resorcinol
    "resorcinol": "resorcinol",
    # 2-NDPA
    "2-nitrodiphenylamine": "2-nitrodiphenylamine",
    "2ndpa": "2-nitrodiphenylamine",
    "2-ndpa": "2-nitrodiphenylamine",
}

# Roles that unambiguously indicate a stabiliser component
STABILISER_ROLES: frozenset[str] = frozenset({
    "stabiliser", "stabilizer", "stabilizer/coolant", "coolant",
    "additive_stabiliser", "additive_stabilizer",
})

# Temperatures (°C) at which to pre-compute the depletion curve
PRECOMPUTE_TEMPS: list[float] = [
    5.0, 10.0, 15.0, 20.0, 25.0, 30.0, 35.0, 40.0,
    45.0, 50.0, 55.0, 60.0, 70.0, 80.0,
]


# ---------------------------------------------------------------------------
# Internal helpers
# ---------------------------------------------------------------------------

def _k_at_temp(ea_j_mol: float, ln_a_s: float, temp_c: float) -> float:
    """First-order rate constant k(T) in s⁻¹ (Arrhenius)."""
    T = temp_c + 273.15
    return math.exp(ln_a_s - ea_j_mol / (R_GAS * T))


def _service_life_years(ea_j_mol: float, ln_a_s: float, temp_c: float) -> float:
    """Time (years) for stabiliser content to reach DEPLETION_THRESHOLD."""
    k = _k_at_temp(ea_j_mol, ln_a_s, temp_c)
    if k <= 0:
        return 999.0
    # Analytical inversion: S(t)=S0·exp(-kt) → t = -ln(THRESHOLD)/k
    t_s = -math.log(DEPLETION_THRESHOLD) / k
    t_yr = t_s / (365.25 * 24 * 3600)
    return min(t_yr, 999.0)


def _compute_curve(
    ea_j_mol: float, ln_a_s: float, temp_c: float
) -> list[dict[str, float]]:
    """Compute stabiliser (%) vs time (years) for TIME_GRID_YEARS at temp_c."""
    k = _k_at_temp(ea_j_mol, ln_a_s, temp_c)
    dt_yr = TIME_GRID_YEARS / (N_POINTS - 1)
    dt_s = dt_yr * 365.25 * 24 * 3600
    curve = []
    for i in range(N_POINTS):
        t_s = i * dt_s
        s_pct = 100.0 * math.exp(-k * t_s)
        curve.append({
            "year": round(i * dt_yr, 3),
            "stabiliser_pct": round(max(s_pct, 0.0), 4),
        })
    return curve


def _detect_stabiliser(
    components: list[dict[str, Any]],
) -> tuple[str | None, str | None, float]:
    """
    Return (canonical_key, display_name, mass_fraction) for the best-matched
    stabiliser in the component list, or (None, None, 0.0) if none found.
    """
    best_key: str | None = None
    best_name: str | None = None
    best_frac = 0.0

    for comp in components:
        raw = (comp.get("component") or "").strip().lower()
        role = (comp.get("role") or "").strip().lower()
        frac = float(comp.get("mass_fraction") or 0.0)

        # Exact / alias lookup
        key = STABILISER_NAME_MAP.get(raw)

        if key is None:
            # Partial match: raw contains a known alias or vice-versa
            for alias, mapped in STABILISER_NAME_MAP.items():
                if len(alias) >= 4 and (alias in raw or raw in alias):
                    key = mapped
                    break

        # Role-based fallback: if the role says "stabiliser" but name is unknown
        if key is None and role in STABILISER_ROLES:
            key = "dpa"  # default to DPA — most common gun-propellant stabiliser

        if key is not None:
            if best_key is None or frac > best_frac:
                best_key = key
                best_frac = frac
                best_name = STABILISER_KINETICS[key]["display"]

    return best_key, best_name, best_frac


# ---------------------------------------------------------------------------
# Public API
# ---------------------------------------------------------------------------

def compute_ageing(
    components: list[dict[str, Any]],
    storage_temp_c: float = 25.0,
) -> dict[str, Any]:
    """
    Compute the Arrhenius shelf-life ODE model for a propellant formulation.

    Args:
        components: list of {"component": str, "role": str, "mass_fraction": float}
        storage_temp_c: nominal storage temperature for the summary metric (°C)

    Returns:
        dict ready for AgeingResult schema hydration.
    """
    stab_key, stab_name, stab_frac = _detect_stabiliser(components)

    if stab_key is None:
        return {
            "stabiliser_detected": False,
            "stabiliser_name": None,
            "stabiliser_mass_fraction": 0.0,
            "storage_temp_c": storage_temp_c,
            "service_life_years": None,
            "service_life_years_50c": None,
            "curves": [],
            "provenance": "arrhenius_open_literature",
            "references": [],
            "note": (
                "No recognised stabiliser detected in this formulation. "
                "Shelf-life modelling requires a stabiliser component "
                "(DPA, EC, Akardite II, or methyl centralite). "
                "Consider adding a stabiliser at 0.5–2 % to suppress "
                "auto-decomposition of nitrate-ester base."
            ),
        }

    kin = STABILISER_KINETICS[stab_key]
    ea = kin["ea_j_mol"]
    ln_a = kin["ln_a_s"]

    sl_at_req = _service_life_years(ea, ln_a, storage_temp_c)
    sl_50c = _service_life_years(ea, ln_a, 50.0)

    curves_out: list[dict[str, Any]] = []
    for t_c in PRECOMPUTE_TEMPS:
        sl = _service_life_years(ea, ln_a, t_c)
        curve = _compute_curve(ea, ln_a, t_c)
        curves_out.append({
            "temp_c": t_c,
            "service_life_years": round(sl, 2),
            "curve": curve,
        })

    return {
        "stabiliser_detected": True,
        "stabiliser_name": stab_name,
        "stabiliser_mass_fraction": stab_frac,
        "storage_temp_c": storage_temp_c,
        "service_life_years": round(sl_at_req, 2),
        "service_life_years_50c": round(sl_50c, 2),
        "curves": curves_out,
        "provenance": "arrhenius_open_literature",
        "references": kin["refs"],
        "note": (
            f"First-order depletion ODE solved analytically. "
            f"Eₐ = {ea / 1000:.0f} kJ mol⁻¹ for {stab_name}. "
            f"Service life = time for 90 % stabiliser consumption "
            f"(10 % remaining). Effective Eₐ calibrated to propellant "
            f"matrix data (Wilker 2007, Bohn 2002)."
        ),
    }
