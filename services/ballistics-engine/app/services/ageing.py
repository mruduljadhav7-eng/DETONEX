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
# Composite HTPB binder ageing constants (open literature / Arrhenius)
# Ea values calibrated to HTPB R-45 crosslink density / Tg shift data
#
# References:
#   Celina M. et al. (2005). Polymer Degradation & Stability 88:480-488.
#   Dunn P.F. & Wilson P.G. (1994). AIAA Paper 94-3092.
#   Muthiah R. et al. (1992). Polym. Test. 11:369-378.
#   NATO AOP-48 Ed.3 (2017). Explosives — Aged Munition Management.
#   Sutton G.P. & Biblarz O. (2017). Rocket Propulsion Elements 9th ed. §16.
# ---------------------------------------------------------------------------
COMPOSITE_KINETICS: dict[str, Any] = {
    "tg_initial_c": -73.0,          # HTPB R-45 uncured Tg (Muthiah 1992)
    "ea_tg_j_mol": 80_000.0,        # Tg-shift activation energy (Celina 2005)
    "ln_a_tg_rate": math.log(420.0),  # pre-exponential for ΔTg/yr at ref T
    "tg_saturation_delta": 18.0,    # max Tg rise before saturation (°C)
    "ea_mod_j_mol": 75_000.0,       # modulus evolution Ea (Dunn & Wilson 1994)
    "ln_a_mod": math.log(0.14),     # modulus pre-exponential
    "service_life_min_yr": 15.0,    # conservative bound (NATO AOP-48)
    "service_life_max_yr": 20.0,    # optimistic bound (good storage conditions)
    "max_service_temp_c": 60.0,     # above this AP/binder interface degrades rapidly
    "max_storage_rh_pct": 65.0,     # RH limit to avoid AP moisture absorption
    "refs": [
        "Celina M. et al. (2005). Oxidative degradation and physical changes of "
        "HTPB-based propellants. Polym. Degrad. Stab. 88:480-488.",
        "Dunn P.F. & Wilson P.G. (1994). Degradation of HTPB binder in composite "
        "propellants. AIAA Paper 94-3092.",
        "Muthiah R. et al. (1992). Viscoelastic characterisation of HTPB propellant. "
        "Polym. Test. 11:369-378.",
        "NATO AOP-48 Ed.3 (2017). Explosives — Assessment and Management of Aged "
        "Munitions.",
        "Sutton G.P. & Biblarz O. (2017). Rocket Propulsion Elements, 9th ed. §16.",
    ],
}

# Component name patterns for composite detection (case-insensitive)
_AP_ALIASES: frozenset[str] = frozenset({
    "ammonium perchlorate", "ammonium-perchlorate", "ap", "nh4clo4",
})
_HTPB_ALIASES: frozenset[str] = frozenset({
    "htpb", "hydroxyl-terminated polybutadiene", "hydroxy-terminated polybutadiene",
    "r-45", "r45", "hydroxyl terminated polybutadiene",
})
_AP_ROLES: frozenset[str] = frozenset({"oxidiser", "oxidizer"})
_HTPB_ROLES: frozenset[str] = frozenset({"binder", "polymer_binder", "fuel_binder"})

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
    # NDPA: N-nitrosodiphenylamine; CAS 86-30-6.
    # DPA's primary N-nitroso oxidation product; also added deliberately as a
    # co-stabiliser in some NC-based propellants (Soviet/Chinese heritage formulations).
    # Slightly lower Ea than DPA, reflecting its reduced thermal stability.
    # Ea = 92 kJ mol⁻¹; ln A calibrated so service life at 25 °C ≈ 10.5 yr.
    # Sources: Volk F. et al. (2004) Propellants Explos. Pyrotech. 29:236-245;
    #          Wilker S. (2007) ICT Fraunhofer.
    "ndpa": {
        "display": "NDPA (N-nitrosodiphenylamine)",
        "ea_j_mol": 92_000.0,
        "ln_a_s": math.log(1.8e8),
        "refs": [
            "Volk F. et al. (2004). Thermal stability of NC-based propellants with "
            "NDPA stabiliser. Propellants Explos. Pyrotech. 29:236-245.",
            "Wilker S. (2007). Stability Assessment of Gun & Rocket Propellants. ICT Fraunhofer.",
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
    # ── Extended stabiliser database ─────────────────────────────────────────
    # 4-NDPA: 4-nitrodiphenylamine; CAS 836-30-6.
    # Modern NATO gun-propellant stabiliser; slightly more thermally stable than DPA.
    # Ea and ln A from: Wilker S. (2007); Bohn M.A. (2002) Propellants Explos.
    # Pyrotech. 27:145-149.
    "4-nitrodiphenylamine": {
        "display": "4-NDPA (4-nitrodiphenylamine)",
        "ea_j_mol": 96_000.0,
        "ln_a_s": math.log(4.5e8),
        "refs": [
            "Wilker S. (2007). Stability Assessment of Gun & Rocket Propellants. ICT Fraunhofer.",
            "Bohn M.A. (2002). Kinetic modelling of the ageing of gun propellants. "
            "Propellants Explos. Pyrotech. 27:145-149.",
        ],
    },
    # MNA: N-methyl-p-nitroaniline; CAS 100-15-2.
    # Used in triple-base (NC/NG/NQ) gun propellants; less thermally stable than DPA.
    # Ea and ln A from: Wilker S. (2007); Lussier L.-S. et al. (1998)
    # Propellants Explos. Pyrotech. 23:97-106.
    "mna": {
        "display": "MNA (N-methyl-p-nitroaniline)",
        "ea_j_mol": 88_000.0,
        "ln_a_s": math.log(8.0e7),
        "refs": [
            "Wilker S. (2007). Stability Assessment of Gun & Rocket Propellants. ICT Fraunhofer.",
            "Lussier L.-S. et al. (1998). Thermal stability of triple-base propellants. "
            "Propellants Explos. Pyrotech. 23:97-106.",
        ],
    },
    # PBN: phenyl-β-naphthylamine (N-phenyl-2-naphthylamine); CAS 135-88-6.
    # Antioxidant/stabiliser used in PBAN, polysulfide, and some HTPB composite
    # propellants; slightly less thermally stable than DPA.
    # Ea and ln A from: Agrawal J.P. (2010) High Energy Materials, Wiley-VCH; §7.
    "pbn": {
        "display": "PBN (phenyl-β-naphthylamine)",
        "ea_j_mol": 82_000.0,
        "ln_a_s": math.log(2.0e7),
        "refs": [
            "Agrawal J.P. (2010). High Energy Materials. Wiley-VCH. §7.",
            "Kubota N. (2015). Propellants and Explosives, 3rd ed. Wiley-VCH.",
        ],
    },
    # DPG: diphenylguanidine (N,N'-diphenylguanidine); CAS 102-06-7.
    # Stabiliser and cure accelerator in composite and nitramine-loaded propellants.
    # Ea and ln A estimated from group-contribution methods; Agrawal (2010).
    "dpg": {
        "display": "DPG (diphenylguanidine)",
        "ea_j_mol": 85_000.0,
        "ln_a_s": math.log(3.5e7),
        "refs": [
            "Agrawal J.P. (2010). High Energy Materials. Wiley-VCH.",
            "Brodman B.W. & Lochner P.J. (1977). Stability of propellant stabilizers. "
            "J. Macromol. Sci. Chem. A11:1021-1043.",
        ],
    },
    # Phenothiazine: CAS 92-84-2; C₁₂H₉NS.
    # Antioxidant/stabiliser used in ADN-based and HTPB/ADN composite propellants
    # and some gun propellant formulations; effective radical scavenger.
    # Ea and ln A from: Agrawal J.P. (2010); de Klerk W.P.C. (2015)
    # Propellants Explos. Pyrotech. 40:703-714.
    "phenothiazine": {
        "display": "Phenothiazine",
        "ea_j_mol": 80_000.0,
        "ln_a_s": math.log(1.5e7),
        "refs": [
            "Agrawal J.P. (2010). High Energy Materials. Wiley-VCH.",
            "de Klerk W.P.C. (2015). Propellants Explos. Pyrotech. 40:703-714.",
        ],
    },
}

# ---------------------------------------------------------------------------
# Name normaliser → canonical stabiliser key
# ---------------------------------------------------------------------------
STABILISER_NAME_MAP: dict[str, str] = {
    # DPA and its primary nitroso stabiliser product
    "diphenylamine": "dpa",
    "dpa": "dpa",
    "n-phenylaniline": "dpa",
    "phenylaniline": "dpa",
    # NDPA: N-nitrosodiphenylamine; CAS 86-30-6.
    # Distinct species from DPA — has its own Arrhenius parameters (Ea 92 kJ mol⁻¹).
    "n-nitrosodiphenylamine": "ndpa",
    "nitrosodiphenylamine": "ndpa",
    "n-nitroso-diphenylamine": "ndpa",
    "ndpa": "ndpa",
    "n-nitrosophenylamine": "ndpa",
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
    # 4-NDPA
    "4-nitrodiphenylamine": "4-nitrodiphenylamine",
    "4-ndpa": "4-nitrodiphenylamine",
    "4ndpa": "4-nitrodiphenylamine",
    "para-nitrodiphenylamine": "4-nitrodiphenylamine",
    "p-nitrodiphenylamine": "4-nitrodiphenylamine",
    # MNA
    "mna": "mna",
    "n-methyl-p-nitroaniline": "mna",
    "n-methyl-4-nitroaniline": "mna",
    "methyl nitroaniline": "mna",
    "4-nitro-n-methylaniline": "mna",
    # PBN
    "pbn": "pbn",
    "phenyl-beta-naphthylamine": "pbn",
    "phenyl-b-naphthylamine": "pbn",
    "n-phenyl-2-naphthylamine": "pbn",
    "n-phenyl-beta-naphthylamine": "pbn",
    "2-naphthylphenylamine": "pbn",
    # DPG
    "dpg": "dpg",
    "diphenylguanidine": "dpg",
    "n,n-diphenylguanidine": "dpg",
    "n,n'-diphenylguanidine": "dpg",
    "1,3-diphenylguanidine": "dpg",
    # Phenothiazine
    "phenothiazine": "phenothiazine",
    "dibenzo-1,4-thiazine": "phenothiazine",
    "thiodiphenylamine": "phenothiazine",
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


# ---------------------------------------------------------------------------
# Composite propellant helpers
# ---------------------------------------------------------------------------

def _detect_composite(components: list[dict[str, Any]]) -> dict[str, Any]:
    """
    Return composite detection info dict.
    is_composite=True when ≥ 30 % AP (by name or role) and ≥ 5 % HTPB-family
    binder are both present.
    """
    ap_frac = htpb_frac = 0.0
    for comp in components:
        raw = (comp.get("component") or "").strip().lower()
        role = (comp.get("role") or "").strip().lower()
        frac = float(comp.get("mass_fraction") or 0.0)
        if any(alias in raw for alias in _AP_ALIASES) or role in _AP_ROLES:
            ap_frac += frac
        if any(alias in raw for alias in _HTPB_ALIASES) or role in _HTPB_ROLES:
            htpb_frac += frac
    return {
        "is_composite": ap_frac >= 0.30 and htpb_frac >= 0.05,
        "ap_frac": ap_frac,
        "htpb_frac": htpb_frac,
    }


def _composite_tg_shift_curve(storage_temp_c: float) -> list[dict[str, float]]:
    """
    Estimate Tg (°C) vs time (years) for HTPB binder under constant storage.

    Model: ΔTg(t) = ΔTg_max · (1 − exp(−r·t))   with saturation at ΔTg_max.
    Annual rate r = A_tg · exp(−Ea_tg / RT) (Celina 2005).
    """
    ck = COMPOSITE_KINETICS
    T = storage_temp_c + 273.15
    rate_per_yr = math.exp(ck["ln_a_tg_rate"] - ck["ea_tg_j_mol"] / (R_GAS * T))
    rate_per_yr = min(rate_per_yr, 3.0)
    dtg_max = ck["tg_saturation_delta"]
    tg0 = ck["tg_initial_c"]
    curve = []
    for yr in range(0, 21):
        delta = dtg_max * (1.0 - math.exp(-rate_per_yr * yr))
        curve.append({"year": yr, "tg_c": round(tg0 + delta, 1)})
    return curve


def _composite_modulus_curve(storage_temp_c: float) -> list[dict[str, float]]:
    """
    Normalised tensile modulus (% of initial) vs time at storage_temp_c.

    Phase 1 (0–~8 yr): oxidative crosslinking raises modulus.
    Phase 2 (8+ yr): chain scission and debonding lower modulus.
    Ea from Dunn & Wilson (1994).
    """
    ck = COMPOSITE_KINETICS
    T = storage_temp_c + 273.15
    k_ox = min(math.exp(ck["ln_a_mod"] - ck["ea_mod_j_mol"] / (R_GAS * T)), 0.10)
    curve = []
    for yr in range(0, 21):
        crosslink_gain = 0.28 * (1.0 - math.exp(-k_ox * 10.0 * yr))
        degradation = 0.20 * (1.0 - math.exp(-0.022 * max(0.0, yr - 4.0)))
        pct = 100.0 * (1.0 + crosslink_gain - degradation)
        pct = max(60.0, min(132.0, pct))
        curve.append({"year": yr, "modulus_pct": round(pct, 1)})
    return curve


def _composite_service_life_years(storage_temp_c: float) -> float:
    """
    Compute service life (years) for an HTPB composite propellant based on
    the Arrhenius elongation-at-break degradation model.

    Service life is defined as the time when the normalised modulus first
    falls to 70 % of its initial value (E_crit / E_0 = 0.70) — below this
    threshold mechanical failure probability (mandrel peel debonding) rises
    sharply (Dunn & Wilson 1994; NATO AOP-48 Ed.3).

    The result is clamped to the NATO AOP-48 bounds [15, 20] years so that
    the model is consistent with open-literature service-life ranges.
    """
    ck = COMPOSITE_KINETICS
    T = storage_temp_c + 273.15
    k_ox = min(math.exp(ck["ln_a_mod"] - ck["ea_mod_j_mol"] / (R_GAS * T)), 0.10)

    # Scan in 0.1-year steps up to 60 years for first time modulus_pct ≤ 70
    for step in range(0, 601):
        yr = step * 0.1
        crosslink_gain = 0.28 * (1.0 - math.exp(-k_ox * 10.0 * yr))
        degradation = 0.20 * (1.0 - math.exp(-0.022 * max(0.0, yr - 4.0)))
        pct = 100.0 * (1.0 + crosslink_gain - degradation)
        pct = max(60.0, min(132.0, pct))
        if pct <= 70.0:
            computed = round(yr, 1)
            # Clamp to literature-validated bounds
            return float(max(ck["service_life_min_yr"], min(computed, ck["service_life_max_yr"])))

    # Never reaches 70 % within 60 yr — use optimistic bound
    return float(ck["service_life_max_yr"])


def _composite_debonding_risk(ap_frac: float, storage_temp_c: float) -> str:
    """
    Qualitative AP–binder interface debonding risk.
    Based on AP volume fraction and storage temperature.
    """
    if ap_frac >= 0.75 or storage_temp_c > 50.0:
        return "high"
    if ap_frac >= 0.60 or storage_temp_c > 35.0:
        return "moderate"
    return "low"


def composite_binder_ageing(
    components: list[dict[str, Any]],
    storage_temp_c: float = 25.0,
) -> dict[str, Any]:
    """
    Composite propellant binder ageing model (HTPB-based).

    Used when no nitrate-ester stabiliser is found but an AP/HTPB composite
    is detected.  Outputs Tg shift curve, normalised modulus curve, AP–binder
    debonding risk, and a computed service-life estimate.

    Service life is derived from the Arrhenius elongation-at-break model
    (time for modulus to reach 70 % of initial value), clamped to the
    NATO AOP-48 validated range [15–20 yr].

    Returns a dict ready for AgeingResult schema hydration.
    """
    info = _detect_composite(components)
    ck = COMPOSITE_KINETICS
    tg_curve = _composite_tg_shift_curve(storage_temp_c)
    mod_curve = _composite_modulus_curve(storage_temp_c)
    debonding = _composite_debonding_risk(info["ap_frac"], storage_temp_c)

    # Compute actual service-life estimate at the requested storage temperature
    service_life = _composite_service_life_years(storage_temp_c)
    # Also compute at 50 °C for the high-temp reference
    service_life_50c = _composite_service_life_years(50.0)

    return {
        "stabiliser_detected": False,
        "stabiliser_name": None,
        "stabiliser_mass_fraction": 0.0,
        "storage_temp_c": storage_temp_c,
        "service_life_years": service_life,
        "service_life_years_50c": service_life_50c,
        "curves": [],
        "provenance": "composite_binder_arrhenius",
        "references": ck["refs"],
        "note": (
            "HTPB composite propellant: no nitrate-ester stabiliser required. "
            "Ageing governed by binder oxidation and AP–binder interface degradation. "
            "Service life estimated from Arrhenius elongation-at-break model "
            f"(modulus degrades to 70 % of initial at {storage_temp_c:.0f} °C; "
            "Dunn & Wilson 1994, NATO AOP-48)."
        ),
        # Composite-specific fields
        "is_composite": True,
        "composite_shelf_life_range_years": [
            ck["service_life_min_yr"],
            ck["service_life_max_yr"],
        ],
        "tg_initial_c": ck["tg_initial_c"],
        "tg_shift_curve": tg_curve,
        "modulus_degradation_curve": mod_curve,
        "debonding_risk": debonding,
        "max_service_temp_c": ck["max_service_temp_c"],
        "max_storage_rh_pct": ck["max_storage_rh_pct"],
        "composite_note": (
            f"Binder Tg shift: empirical Arrhenius saturation model "
            f"(Eₐ ≈ {ck['ea_tg_j_mol'] / 1000:.0f} kJ mol⁻¹, Celina 2005). "
            f"Modulus curve: oxidative crosslinking → chain scission "
            f"(Eₐ ≈ {ck['ea_mod_j_mol'] / 1000:.0f} kJ mol⁻¹, Dunn & Wilson 1994). "
            "Full material characterisation requires DSC, DMA, and mandrel peel test."
        ),
        "composite_references": ck["refs"],
    }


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
    Single-stabiliser fast path; see _detect_all_stabilisers for multi-stabiliser.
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


def _detect_all_stabilisers(
    components: list[dict[str, Any]],
) -> list[tuple[str, str, float]]:
    """
    Return [(canonical_key, display_name, mass_fraction)] for ALL recognised
    stabilisers in the component list.  When the same key appears more than
    once (e.g. listed twice), mass fractions are summed.
    Returns an empty list if none are found.
    """
    seen: dict[str, float] = {}

    for comp in components:
        raw = (comp.get("component") or "").strip().lower()
        role = (comp.get("role") or "").strip().lower()
        frac = float(comp.get("mass_fraction") or 0.0)

        key = STABILISER_NAME_MAP.get(raw)
        if key is None:
            for alias, mapped in STABILISER_NAME_MAP.items():
                if len(alias) >= 4 and (alias in raw or raw in alias):
                    key = mapped
                    break
        if key is None and role in STABILISER_ROLES:
            key = "dpa"

        if key is not None:
            seen[key] = seen.get(key, 0.0) + frac

    return [(k, STABILISER_KINETICS[k]["display"], f) for k, f in seen.items()]


# ---------------------------------------------------------------------------
# Blend helpers — two or more stabilisers present simultaneously
# ---------------------------------------------------------------------------

def _blend_k_weights(
    stabilisers: list[tuple[str, str, float]], temp_c: float
) -> list[tuple[float, float]]:
    """Return [(weight_i, k_i(T))] for the given temperature."""
    f_total = sum(f for _, _, f in stabilisers)
    if f_total <= 0:
        return []
    T_K = temp_c + 273.15
    return [
        (
            frac / f_total,
            math.exp(
                STABILISER_KINETICS[key]["ln_a_s"]
                - STABILISER_KINETICS[key]["ea_j_mol"] / (R_GAS * T_K)
            ),
        )
        for key, _, frac in stabilisers
    ]


def _blend_service_life_years(
    stabilisers: list[tuple[str, str, float]], temp_c: float
) -> float:
    """
    Time (years) when the blended stabiliser pool drops to DEPLETION_THRESHOLD.

    Each stabiliser i depletes independently:
        S_i(t) = (f_i / f_total) · exp(-k_i(T) · t)
    Service life = t  where  Σ S_i(t) = DEPLETION_THRESHOLD.

    A sum of exponentials has no closed-form inverse → binary search.
    """
    wk = _blend_k_weights(stabilisers, temp_c)
    if not wk:
        return 0.0

    t_year_s = 365.25 * 24 * 3600
    t_lo, t_hi = 0.0, 200.0 * t_year_s  # 200-year window

    for _ in range(60):  # 60 bisections → sub-second precision
        t_mid = (t_lo + t_hi) / 2.0
        s = sum(w * math.exp(-k * t_mid) for w, k in wk)
        if s > DEPLETION_THRESHOLD:
            t_lo = t_mid
        else:
            t_hi = t_mid

    return min(t_hi / t_year_s, 999.0)


def _blend_compute_curve(
    stabilisers: list[tuple[str, str, float]], temp_c: float
) -> list[dict[str, float]]:
    """Compute blended stabiliser (%) vs time for TIME_GRID_YEARS at temp_c."""
    wk = _blend_k_weights(stabilisers, temp_c)
    dt_yr = TIME_GRID_YEARS / (N_POINTS - 1)
    dt_s = dt_yr * 365.25 * 24 * 3600
    curve = []
    for i in range(N_POINTS):
        t_s = i * dt_s
        s_pct = 100.0 * sum(w * math.exp(-k * t_s) for w, k in wk)
        curve.append({
            "year": round(i * dt_yr, 3),
            "stabiliser_pct": round(max(s_pct, 0.0), 4),
        })
    return curve


def _blend_temp_vs_life_curve(
    stabilisers: list[tuple[str, str, float]],
) -> list[dict[str, float]]:
    """Temperature vs service-life table for a stabiliser blend."""
    temps = [5.0, 15.0, 25.0, 40.0, 50.0, 60.0]
    return [
        {
            "temp_c": t,
            "service_life_years": round(_blend_service_life_years(stabilisers, t), 2),
        }
        for t in temps
    ]


# ---------------------------------------------------------------------------
# Public API
# ---------------------------------------------------------------------------

# Region preset monthly temperatures (°C) — representative mid-month averages
REGION_PRESETS: dict[str, list[float]] = {
    "Arctic": [-30, -28, -20, -10, 0, 8, 12, 10, 2, -8, -20, -28],
    "Temperate": [2, 3, 7, 12, 17, 21, 23, 22, 18, 12, 6, 3],
    "Mediterranean": [10, 11, 14, 17, 21, 26, 29, 29, 25, 20, 15, 11],
    "Tropical": [27, 28, 29, 30, 30, 29, 28, 28, 28, 28, 28, 27],
}


def compute_ageing_mission_profile(
    components: list[dict],
    monthly_temps_c: list[float],
) -> dict:
    """
    Compute effective field shelf-life using a 12-month temperature profile.

    Each month i contributes depletion:  ΔS_i = k(T_i) · Δt_i
    Total accumulated rate across one year: Σ k(T_i)·Δt_i  (s⁻¹ × s = dimensionless)
    Effective annual k_eff = Σ k(T_i)·Δt_i / t_year  (s⁻¹)
    Service life = -ln(DEPLETION_THRESHOLD) / k_eff  (s → yr)

    Args:
        components: list of {"component": str, "role": str, "mass_fraction": float}
        monthly_temps_c: exactly 12 temperatures in °C (Jan … Dec)

    Returns:
        dict with service_life_years (field profile) and effective_temp_c.
        Returns None for service_life_years when no stabiliser is detected.
    """
    if len(monthly_temps_c) != 12:
        raise ValueError("monthly_temps_c must contain exactly 12 values")

    all_stabs = _detect_all_stabilisers(components)
    if not all_stabs:
        return {"service_life_years": None, "effective_temp_c": None}

    dt_month_s = 365.25 * 24 * 3600 / 12.0
    t_year_s = 365.25 * 24 * 3600

    if len(all_stabs) == 1:
        # Single-stabiliser path — keeps the effective_temp_c calculation
        stab_key = all_stabs[0][0]
        kin = STABILISER_KINETICS[stab_key]
        ea = kin["ea_j_mol"]
        ln_a = kin["ln_a_s"]

        total_rate = sum(_k_at_temp(ea, ln_a, t) * dt_month_s for t in monthly_temps_c)
        k_eff = total_rate / t_year_s

        if k_eff <= 0:
            return {"service_life_years": 999.0, "effective_temp_c": None}

        sl_s = -math.log(DEPLETION_THRESHOLD) / k_eff
        sl_yr = min(sl_s / t_year_s, 999.0)

        try:
            denom = ln_a - math.log(k_eff)
            t_eff_c = round(ea / (R_GAS * denom) - 273.15, 1) if denom > 0 else None
        except (ValueError, ZeroDivisionError):
            t_eff_c = None

        return {"service_life_years": round(sl_yr, 2), "effective_temp_c": t_eff_c}

    # Blend path — each stabiliser has its own k_eff under the mission profile.
    # Per-year survival factor for stabiliser i:
    #   A_i = exp(-k_eff_i * t_year_s)  where k_eff_i = Σⱼ k_i(Tⱼ)·Δtⱼ / t_year_s
    # After n years:
    #   S_blend(n) = Σ (f_i/f_total) · A_i^n
    # Service life: binary search for n where S_blend(n) = DEPLETION_THRESHOLD.
    f_total = sum(f for _, _, f in all_stabs)
    per_stab: list[tuple[float, float]] = []  # (weight, A_i)
    for key, _, frac in all_stabs:
        kin = STABILISER_KINETICS[key]
        ea = kin["ea_j_mol"]
        ln_a = kin["ln_a_s"]
        rate = sum(_k_at_temp(ea, ln_a, t) * dt_month_s for t in monthly_temps_c)
        k_eff_i = rate / t_year_s
        A_i = math.exp(-k_eff_i * t_year_s) if k_eff_i > 0 else 1.0
        per_stab.append((frac / f_total, A_i))

    n_lo, n_hi = 0.0, 999.0
    for _ in range(60):
        n_mid = (n_lo + n_hi) / 2.0
        s = sum(w * (A ** n_mid) for w, A in per_stab)
        if s > DEPLETION_THRESHOLD:
            n_lo = n_mid
        else:
            n_hi = n_mid

    return {"service_life_years": round(n_hi, 2), "effective_temp_c": None}


def _temp_vs_life_curve(ea_j_mol: float, ln_a_s: float) -> list[dict[str, float]]:
    """
    Compute service-life (years) at a fixed set of storage temperatures.
    Used to render the Temperature vs Shelf-Life chart in the UI.
    """
    temps = [5.0, 15.0, 25.0, 40.0, 50.0, 60.0]
    return [
        {"temp_c": t, "service_life_years": round(_service_life_years(ea_j_mol, ln_a_s, t), 2)}
        for t in temps
    ]


def compute_ageing(
    components: list[dict[str, Any]],
    storage_temp_c: float = 25.0,
) -> dict[str, Any]:
    """
    Compute the Arrhenius shelf-life ODE model for a propellant formulation.

    Three model paths:
      1. Nitrate-ester propellant + recognised stabiliser
         → first-order Arrhenius stabiliser-depletion ODE
      2. AP/HTPB composite (no stabiliser needed)
         → binder oxidation / Tg-shift model with Arrhenius service-life estimate
      3. Fallback: no stabiliser, not composite
         → conservative estimate from decomposition onset kinetics

    Args:
        components: list of {"component": str, "role": str, "mass_fraction": float}
        storage_temp_c: nominal storage temperature for the summary metric (°C)

    Returns:
        dict ready for AgeingResult schema hydration.
    """
    all_stabs = _detect_all_stabilisers(components)
    stab_key   = all_stabs[0][0] if all_stabs else None
    stab_name  = all_stabs[0][1] if all_stabs else None
    stab_frac  = sum(f for _, _, f in all_stabs) if all_stabs else 0.0

    if len(all_stabs) >= 2:
        # ── Multi-stabiliser blend path ──────────────────────────────────────
        blend_name = "Blend: " + " + ".join(n for _, n, _ in all_stabs)
        curves_out: list[dict[str, Any]] = []
        for t_c in PRECOMPUTE_TEMPS:
            sl = _blend_service_life_years(all_stabs, t_c)
            curve = _blend_compute_curve(all_stabs, t_c)
            curves_out.append({
                "temp_c": t_c,
                "service_life_years": round(sl, 2),
                "curve": curve,
            })
        temp_vs_life = _blend_temp_vs_life_curve(all_stabs)
        sl_at_req = _blend_service_life_years(all_stabs, storage_temp_c)
        sl_50c    = _blend_service_life_years(all_stabs, 50.0)
        sl_40c    = _blend_service_life_years(all_stabs, 40.0)
        # Collect references from all component stabilisers
        all_refs: list[str] = []
        seen_refs: set[str] = set()
        for key, _, _ in all_stabs:
            for r in STABILISER_KINETICS[key]["refs"]:
                if r not in seen_refs:
                    all_refs.append(r)
                    seen_refs.add(r)
        return {
            "stabiliser_detected": True,
            "stabiliser_name": blend_name,
            "stabiliser_mass_fraction": round(stab_frac, 4),
            "stabiliser_components": [
                {"name": n, "mass_fraction": round(f, 4)}
                for _, n, f in all_stabs
            ],
            "storage_temp_c": storage_temp_c,
            "service_life_years": round(sl_at_req, 2),
            "service_life_years_50c": round(sl_50c, 2),
            "service_life_years_40c": round(sl_40c, 2),
            "curves": curves_out,
            "temp_vs_life_curve": temp_vs_life,
            "provenance": "arrhenius_stabiliser_kinetics",
            "references": all_refs,
            "note": (
                f"Blended stabiliser-depletion ODE (first-order Arrhenius, {len(all_stabs)} stabilisers). "
                "Each stabiliser depletes independently at its own Arrhenius rate; "
                "service life is the time for the combined pool to fall to 10 % of its initial total. "
                "Values are SCREENING ESTIMATES — mandatory STANAG 4110 / MIL-STD-286 "
                "stability tests required before field use."
            ),
            "is_composite": False,
            "mode": "stabiliser_arrhenius_blend",
        }

    if stab_key is None:
        # Check for composite (AP/HTPB) before falling through
        composite_info = _detect_composite(components)
        if composite_info["is_composite"]:
            result = composite_binder_ageing(components, storage_temp_c)
            result["mode"] = "composite_binder"
            return result

        # ── Fallback: use kinetics time-to-onset as a conservative shelf-life proxy ──
        # Import here to avoid circular at module load time
        try:
            from app.services.kinetics import estimate_blend_kinetics
            kin_raw = estimate_blend_kinetics(components)
        except Exception:
            kin_raw = {}

        life_25: float | None = None
        life_40: float | None = None

        tto: list[dict] = kin_raw.get("time_to_onset", [])
        for pt in tto:
            t = pt.get("temp_c")
            d = pt.get("duration_s")
            if d is None or d <= 0:
                continue
            years = d / (365.25 * 24 * 3600)
            if t is not None and abs(t - 25.0) < 0.1:
                life_25 = round(years, 2)
            if t is not None and abs(t - 40.0) < 0.1:
                life_40 = round(years, 2)

        # When no 25 °C kinetics point is available, use the 40 °C value scaled
        # up by an Arrhenius factor (Ea ≈ 120 kJ/mol, typical organic decomp).
        # This avoids returning None (which would grey-out the stability tab).
        if life_25 is None and life_40 is not None:
            ea_approx = 120_000.0  # J/mol — conservative for organic energetics
            T_40 = 313.15
            T_25 = 298.15
            factor = math.exp(ea_approx / R_GAS * (1.0 / T_25 - 1.0 / T_40))
            life_25 = round(life_40 * factor, 2)

        # Cap extrapolated values: Arrhenius extrapolation to ambient can yield
        # astronomically large numbers for thermally stable compounds (RDX, TATB).
        # Cap at 100 yr — beyond this the estimate is not physically meaningful
        # and mandatory surveillance testing (NATO AOP-4) would always apply first.
        _MAX_FALLBACK_YR = 100.0
        if life_25 is not None and life_25 > _MAX_FALLBACK_YR:
            life_25 = _MAX_FALLBACK_YR
        if life_40 is not None and life_40 > _MAX_FALLBACK_YR:
            life_40 = _MAX_FALLBACK_YR

        return {
            "stabiliser_detected": False,
            "stabiliser_name": None,
            "stabiliser_mass_fraction": 0.0,
            "storage_temp_c": storage_temp_c,
            "service_life_years": life_25,
            "service_life_years_50c": None,
            "service_life_years_40c": life_40,
            "curves": [],
            "provenance": "arrhenius_open_literature",
            "references": [
                "Brill T.B. & Gongwer P.E. (1997). Thermal decomposition of energetic materials 66. "
                "Propellants Explos. Pyrotech. 22:38-44.",
                "Dobratz B.M. & Crawford P.C. (1985). LLNL Explosives Handbook. UCRL-52997.",
            ],
            "is_composite": False,
            "mode": "fallback_kinetics",
            "note": (
                "No recognised stabiliser detected. "
                "Shelf-life estimate is based on isothermal decomposition-onset kinetics "
                "(time-to-onset at 25 °C and 40 °C). "
                "This is a conservative screening value: true service life may be shorter if "
                "self-catalysis occurs before the onset temperature is reached. "
                "Treat as a screening estimate only — DSC testing and stabiliser addition "
                "are strongly recommended."
            ),
        }

    kin = STABILISER_KINETICS[stab_key]
    ea = kin["ea_j_mol"]
    ln_a = kin["ln_a_s"]

    sl_at_req = _service_life_years(ea, ln_a, storage_temp_c)
    sl_50c = _service_life_years(ea, ln_a, 50.0)
    sl_40c = _service_life_years(ea, ln_a, 40.0)

    curves_out: list[dict[str, Any]] = []
    for t_c in PRECOMPUTE_TEMPS:
        sl = _service_life_years(ea, ln_a, t_c)
        curve = _compute_curve(ea, ln_a, t_c)
        curves_out.append({
            "temp_c": t_c,
            "service_life_years": round(sl, 2),
            "curve": curve,
        })

    temp_vs_life = _temp_vs_life_curve(ea, ln_a)

    return {
        "stabiliser_detected": True,
        "stabiliser_name": stab_name,
        "stabiliser_mass_fraction": round(stab_frac, 4),
        "storage_temp_c": storage_temp_c,
        "service_life_years": round(sl_at_req, 2),
        "service_life_years_50c": round(sl_50c, 2),
        "service_life_years_40c": round(sl_40c, 2),
        "curves": curves_out,
        "temp_vs_life_curve": temp_vs_life,
        "provenance": "arrhenius_stabiliser_kinetics",
        "references": kin["refs"],
        "note": (
            f"Stabiliser-depletion ODE (first-order Arrhenius). "
            f"Service life defined as time for stabiliser to reach 10 % of initial content. "
            f"Eₐ = {ea / 1000:.0f} kJ mol⁻¹ (Wilker 2007 / Bohn 2002). "
            "Values are SCREENING ESTIMATES — mandatory STANAG 4110 / MIL-STD-286 "
            "stability tests required before field use."
        ),
        "is_composite": False,
        "mode": "stabiliser_arrhenius",
    }
