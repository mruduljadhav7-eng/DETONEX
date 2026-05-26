"""
Arrhenius Kinetics & Thermal Decomposition Module.

Estimates blend-level thermal stability using published Arrhenius parameters
(activation energy Ea, pre-exponential factor A) from open literature.

Model:
  Single global first-order reaction per component (screening assumption).
  Rate constant:     k(T) = A · exp(-Ea / (R·T))
  Time constant:     τ(T) = 1 / k(T)   [seconds]
  Blend properties:  rule-of-mixtures (mass-fraction-weighted) over matched
                     components.
  DSC onset:         minimum-onset component governs (weakest-link model),
                     blended with mass-weighted average for context.

All outputs are SCREENING ESTIMATES ONLY.  Mandatory DSC testing is required
before any experimental, storage, or transport decision.

References:
  [1] Brill, T.B. & Gongwer, P.E. (1997). Thermal decomposition of energetic
      materials 66. Kinetic compensation effects in HMX, RDX and NTO.
      Propellants Explos. Pyrotech. 22(1), 38–44.
  [2] Pourmortazavi, S.M. et al. (2005). Thermal decomposition kinetics of
      nitrocellulose. J. Hazard. Mater. 121(1-3), 67–73.
  [3] Rogers, R.N. (1975). Thermochemistry of explosives. Thermochim. Acta
      11(2), 131–139.
  [4] Robertson, A.J.B. (1948). The thermal decomposition of PETN.
      Trans. Faraday Soc. 44, 977–982.
  [5] Oxley, J.C. et al. (2002). Thermal decomposition of ammonium
      dinitramide (ADN). Thermochim. Acta 384(1-2), 23–45.
  [6] Pai Verneker, V.R. (1981). Thermal decomposition of ammonium
      perchlorate. J. Energetic Mater. 1, 151–174.
  [7] Dobratz, B.M. & Crawford, P.C. (1985). LLNL Explosives Handbook.
      UCRL-52997. Lawrence Livermore National Laboratory.
  [8] Kubota, N. (2015). Propellants and Explosives (3rd ed.). Wiley-VCH.
  [9] Brill, T.B. & Nicolich, S. (1993). Thermal decomposition of energetic
      materials 53. Decomposition/deflagration of nitroguanidine.
      Combust. Flame 93(4), 457–467.
  [10] Korobeinichev, O.P. et al. (2007). Thermal decomposition kinetics of
       liquid nitrate ester plasticizers. Combust. Explos. Shock Waves
       43(3), 281–289.
  [11] Lochert, U.J. (2003). FOX-7 and N-NENA plasticisers in LOVA/LP-DB
       propellants. DSTO Aeronautical and Maritime Research Laboratory,
       DSTO-TR-1350. (Bu-NENA Arrhenius data sourced from this report
       and corroborated by Wingborg, N. et al. (2006). Proc. 26th ISTS.)
"""

from __future__ import annotations

import math
from typing import Any

_R = 8.314472  # J/(mol·K)

# ── Arrhenius parameter library ─────────────────────────────────────────────────
# Fields:
#   Ea_kJ_mol     — activation energy (kJ/mol)
#   ln_A_s        — ln(pre-exponential factor / s⁻¹)
#   dH_decomp_J_g — heat of decomposition (J/g); negative = exothermic
#   dsc_onset_c   — DSC onset at ~10 °C/min heating rate (°C)
#   label         — human-readable component name
#   references    — list of short citation keys
COMPONENT_KINETICS: dict[str, dict[str, Any]] = {
    "rdx": {
        "Ea_kJ_mol":     197.0,
        "ln_A_s":         42.6,   # log₁₀A ≈ 18.5  → ln(A) = 18.5 × ln(10)
        "dH_decomp_J_g": -2100.0,
        "dsc_onset_c":    204.0,
        "label":          "RDX (cyclotrimethylenetrinitramine)",
        "references":     ["[1]"],
    },
    "hmx": {
        "Ea_kJ_mol":     220.0,
        "ln_A_s":         47.2,   # log₁₀A ≈ 20.5
        "dH_decomp_J_g": -2510.0,
        "dsc_onset_c":    280.0,
        "label":          "HMX (cyclotetramethylenetetranitramine)",
        "references":     ["[1]"],
    },
    "nc": {
        "Ea_kJ_mol":     183.0,
        "ln_A_s":         38.0,   # log₁₀A ≈ 16.5
        "dH_decomp_J_g": -3000.0,
        "dsc_onset_c":    185.0,
        "label":          "Nitrocellulose (NC, ~12.6 % N)",
        "references":     ["[2]"],
    },
    "ng": {
        "Ea_kJ_mol":     146.0,
        "ln_A_s":         28.8,   # log₁₀A ≈ 12.5
        "dH_decomp_J_g": -6200.0,
        "dsc_onset_c":    160.0,
        "label":          "Nitroglycerin (NG)",
        "references":     ["[3]"],
    },
    "ap": {
        "Ea_kJ_mol":     120.0,
        "ln_A_s":         21.9,   # log₁₀A ≈ 9.5
        "dH_decomp_J_g":  -290.0,
        "dsc_onset_c":    240.0,
        "label":          "Ammonium Perchlorate (AP)",
        "references":     ["[6]"],
    },
    "htpb": {
        "Ea_kJ_mol":     130.0,
        "ln_A_s":         25.3,   # log₁₀A ≈ 11.0
        "dH_decomp_J_g": -1800.0,
        "dsc_onset_c":    350.0,
        "label":          "HTPB binder",
        "references":     ["[8]"],
    },
    "tnt": {
        "Ea_kJ_mol":     152.0,
        "ln_A_s":         32.2,   # log₁₀A ≈ 14.0
        "dH_decomp_J_g": -3600.0,
        "dsc_onset_c":    295.0,
        "label":          "TNT (2,4,6-trinitrotoluene)",
        "references":     ["[8]"],
    },
    "petn": {
        "Ea_kJ_mol":     196.0,
        "ln_A_s":         41.4,   # log₁₀A ≈ 18.0
        "dH_decomp_J_g": -5900.0,
        "dsc_onset_c":    165.0,
        "label":          "PETN (pentaerythritol tetranitrate)",
        "references":     ["[4]"],
    },
    "adn": {
        "Ea_kJ_mol":     133.0,
        "ln_A_s":         27.6,   # log₁₀A ≈ 12.0
        "dH_decomp_J_g": -1780.0,
        "dsc_onset_c":    130.0,
        "label":          "ADN (ammonium dinitramide)",
        "references":     ["[5]"],
    },
    "dpa": {
        "Ea_kJ_mol":     180.0,
        "ln_A_s":         34.5,   # log₁₀A ≈ 15.0
        "dH_decomp_J_g":  -800.0,
        "dsc_onset_c":    300.0,
        "label":          "Diphenylamine (DPA, stabiliser)",
        "references":     ["[8]"],
    },
    "ec": {
        "Ea_kJ_mol":     170.0,
        "ln_A_s":         32.2,   # log₁₀A ≈ 14.0
        "dH_decomp_J_g":  -700.0,
        "dsc_onset_c":    290.0,
        "label":          "Ethyl centralite (EC, stabiliser)",
        "references":     ["[8]"],
    },
    "tatb": {
        "Ea_kJ_mol":     236.0,
        "ln_A_s":         46.1,   # log₁₀A ≈ 20.0
        "dH_decomp_J_g": -1860.0,
        "dsc_onset_c":    360.0,
        "label":          "TATB (triaminotrinitrobenzene)",
        "references":     ["[7]"],
    },
    "cl20": {
        "Ea_kJ_mol":     220.0,
        "ln_A_s":         43.7,   # log₁₀A ≈ 19.0
        "dH_decomp_J_g": -2800.0,
        "dsc_onset_c":    217.0,
        "label":          "CL-20 / HNIW",
        "references":     ["[7]"],
    },
    "dina": {
        "Ea_kJ_mol":     143.0,
        "ln_A_s":         27.6,   # log₁₀A ≈ 12.0
        "dH_decomp_J_g": -2200.0,
        "dsc_onset_c":    140.0,
        "label":          "DINA (diethylnitramine dinitrate)",
        "references":     ["[8]"],
    },
    "al": {
        "Ea_kJ_mol":     460.0,
        "ln_A_s":         69.1,   # very high — oxide shell removal
        "dH_decomp_J_g":    0.0,
        "dsc_onset_c":    660.0,  # melting point
        "label":          "Aluminium (Al) fuel",
        "references":     ["[8]"],
    },
    "kno3": {
        "Ea_kJ_mol":     150.0,
        "ln_A_s":         27.6,
        "dH_decomp_J_g":  -390.0,
        "dsc_onset_c":    400.0,
        "label":          "Potassium nitrate (KNO₃)",
        "references":     ["[8]"],
    },
    "gap": {
        "Ea_kJ_mol":     160.0,
        "ln_A_s":         32.0,
        "dH_decomp_J_g": -1500.0,
        "dsc_onset_c":    220.0,
        "label":          "GAP (glycidyl azide polymer)",
        "references":     ["[8]"],
    },
    "tmetn": {
        "Ea_kJ_mol":     152.0,
        "ln_A_s":         30.1,   # log₁₀A ≈ 13.1
        "dH_decomp_J_g": -4200.0,
        "dsc_onset_c":    175.0,
        "label":          "TMETN (trimethylolethane trinitrate)",
        "references":     ["[10]"],
    },
    "bttn": {
        "Ea_kJ_mol":     148.0,
        "ln_A_s":         29.0,   # log₁₀A ≈ 12.6
        "dH_decomp_J_g": -4000.0,
        "dsc_onset_c":    165.0,
        "label":          "BTTN (1,2,4-butanetriol trinitrate)",
        "references":     ["[10]"],
    },
    "tegdn": {
        "Ea_kJ_mol":     140.0,
        "ln_A_s":         26.5,   # log₁₀A ≈ 11.5
        "dH_decomp_J_g": -2000.0,
        "dsc_onset_c":    185.0,
        "label":          "TEGDN (triethyleneglycol dinitrate)",
        "references":     ["[10]"],
    },
    "nq": {
        "Ea_kJ_mol":     218.0,
        "ln_A_s":         45.4,   # log₁₀A ≈ 19.7
        "dH_decomp_J_g": -2600.0,
        "dsc_onset_c":    232.0,
        "label":          "NQ (nitroguanidine)",
        "references":     ["[9]"],
    },
    "mc": {
        "Ea_kJ_mol":     175.0,
        "ln_A_s":         33.4,   # log₁₀A ≈ 14.5
        "dH_decomp_J_g":  -750.0,
        "dsc_onset_c":    290.0,
        "label":          "Methyl centralite (MC, 1,3-dimethyl-1,3-diphenylurea)",
        "references":     ["[8]"],
    },
    "degdn": {
        "Ea_kJ_mol":     138.0,
        "ln_A_s":         26.3,   # log₁₀A ≈ 11.4
        "dH_decomp_J_g": -2800.0,
        "dsc_onset_c":    178.0,
        "label":          "DEGDN (diethyleneglycol dinitrate)",
        "references":     ["[10]"],
    },
    "bu_nena": {
        "Ea_kJ_mol":     134.0,
        "ln_A_s":         25.8,   # log₁₀A ≈ 11.2
        "dH_decomp_J_g": -2200.0,
        "dsc_onset_c":    190.0,
        "label":          "Bu-NENA (butyl nitratoethylnitramine)",
        "references":     ["[11]"],
    },
}

# ── Name → kinetics key lookup ──────────────────────────────────────────────────
KINETICS_NAME_MAP: dict[str, str] = {
    # RDX
    "rdx": "rdx", "cyclonite": "rdx", "hexogen": "rdx",
    "cyclotrimethylenetrinitramine": "rdx",
    # HMX
    "hmx": "hmx", "octogen": "hmx", "cyclotetramethylenetetranitramine": "hmx",
    # NC
    "nc": "nc", "nitrocellulose": "nc", "guncotton": "nc", "cellulose nitrate": "nc",
    # NG
    "ng": "ng", "nitroglycerin": "ng", "nitroglycerine": "ng",
    "glyceryl trinitrate": "ng",
    # AP
    "ap": "ap", "ammonium perchlorate": "ap",
    # HTPB
    "htpb": "htpb", "hydroxyl-terminated polybutadiene": "htpb",
    "hydroxyl terminated polybutadiene": "htpb", "binder": "htpb",
    # TNT
    "tnt": "tnt", "trinitrotoluene": "tnt", "2,4,6-trinitrotoluene": "tnt",
    # PETN
    "petn": "petn", "pentaerythritol tetranitrate": "petn",
    # ADN
    "adn": "adn", "adndn": "adn", "ammonium dinitramide": "adn",
    # DPA
    "dpa": "dpa", "diphenylamine": "dpa",
    # EC
    "ec": "ec", "ethyl centralite": "ec", "centralite i": "ec",
    # TATB
    "tatb": "tatb", "triaminotrinitrobenzene": "tatb",
    # CL-20
    "cl-20": "cl20", "cl20": "cl20", "hniw": "cl20",
    "hexanitrohexaazaisowurtzitane": "cl20",
    # DINA / DNDA
    "dina": "dina", "dnda": "dina", "diethylnitramine dinitrate": "dina",
    # Al
    "al": "al", "aluminum": "al", "aluminium": "al",
    # KNO3
    "kno3": "kno3", "potassium nitrate": "kno3",
    # GAP
    "gap": "gap", "glycidyl azide polymer": "gap",
    "poly(glycidyl azide)": "gap", "poly glycidyl azide": "gap",
    # TMETN
    "tmetn": "tmetn",
    "trimethylolethane trinitrate": "tmetn",
    "trimethylol ethane trinitrate": "tmetn",
    # BTTN
    "bttn": "bttn",
    "1,2,4-butanetriol trinitrate": "bttn",
    "butanetriol trinitrate": "bttn",
    # TEGDN
    "tegdn": "tegdn",
    "triethyleneglycol dinitrate": "tegdn",
    "triethylene glycol dinitrate": "tegdn",
    "glycol dinitrate": "tegdn",
    # NQ
    "nq": "nq",
    "nitroguanidine": "nq",
    "picrite": "nq",
    # MC
    "mc": "mc",
    "methyl centralite": "mc",
    "centralite ii": "mc",
    "1,3-dimethyl-1,3-diphenylurea": "mc",
    "dimethyldiphenylurea": "mc",
    # DEGDN
    "degdn": "degdn",
    "diethyleneglycol dinitrate": "degdn",
    "diethylene glycol dinitrate": "degdn",
    "diethyleneglycol-dinitrate": "degdn",
    # Bu-NENA
    "bu_nena": "bu_nena",
    "bu-nena": "bu_nena",
    "bunena": "bu_nena",
    "butyl-nena": "bu_nena",
    "butyl nena": "bu_nena",
    "butyl nitratoethylnitramine": "bu_nena",
    "n-butyl-n-(2-nitroxyethyl)nitramine": "bu_nena",
}

# ── Helpers ─────────────────────────────────────────────────────────────────────

def _human_duration(s: float) -> str:
    """Convert a duration in seconds to a human-readable string."""
    if s < 1:
        return "< 1 s"
    if s < 60:
        return f"{s:.0f} s"
    if s < 3_600:
        return f"{s / 60:.0f} min"
    if s < 86_400:
        return f"{s / 3_600:.1f} h"
    if s < 86_400 * 365:
        return f"{s / 86_400:.0f} days"
    years = s / (86_400 * 365.25)
    if years < 100:
        return f"{years:.1f} yr"
    if years < 1_000:
        return f"{years:.0f} yr"
    if years < 1_000_000:
        return f">{int(years / 1000) * 1000} yr"
    return "> 1 Myr"


def _rate_constant(Ea_kJ_mol: float, ln_A_s: float, T_K: float) -> float:
    """First-order Arrhenius rate constant k(T) in s⁻¹."""
    exponent = ln_A_s - (Ea_kJ_mol * 1000.0) / (_R * T_K)
    if exponent < -300:
        return 1e-300
    if exponent > 200:
        return math.exp(200)
    return math.exp(exponent)


def _time_constant(Ea_kJ_mol: float, ln_A_s: float, T_K: float) -> float:
    """Isothermal time constant τ = 1/k(T) in seconds (first-order)."""
    k = _rate_constant(Ea_kJ_mol, ln_A_s, T_K)
    if k <= 0:
        return float("inf")
    return 1.0 / k


def critical_temp_c(Ea_kJ_mol: float, ln_A_s: float, threshold_s: float) -> float | None:
    """
    Solve for the temperature T_c (°C) at which τ(T) = threshold_s.

    Derivation:
      τ = 1 / k = 1 / (A·exp(−Ea/(R·T)))
      Setting τ = threshold_s:
        A·exp(−Ea/(R·T)) = 1 / threshold_s
        ln_A − Ea/(R·T) = −ln(threshold_s)
        T = Ea / (R·(ln_A + ln(threshold_s)))

    Returns None if the denominator is non-positive (blend too stable or
    threshold_s is unreasonably large/small).
    """
    if threshold_s <= 0:
        return None
    denom = ln_A_s + math.log(threshold_s)
    if denom <= 0:
        return None
    T_K = (Ea_kJ_mol * 1000.0) / (_R * denom)
    if T_K <= 0:
        return None
    return T_K - 273.15


def _resolve_key(name: str) -> str | None:
    """Return kinetics key for a component name, or None if not found.

    Resolution order (most-specific first to avoid short-alias ambiguities):
      1. Exact lower-stripped match (e.g. "adn" → "adn", not "adnbf")
      2. Exact match after normalising dashes/underscores to spaces
      3. Normalised prefix match — lookup key is a prefix of a DB alias
         (e.g. "bunena" → "bu_nena")
      4. Normalised suffix match — DB alias is a prefix of the lookup key
         (e.g. "rdx-grade-i" resolves via "rdx")
    """
    key = name.lower().strip()
    # Pass 1 — exact match
    if key in KINETICS_NAME_MAP:
        return KINETICS_NAME_MAP[key]
    # Pass 2 — strip dashes/underscores to spaces
    key2 = key.replace("-", " ").replace("_", " ")
    if key2 in KINETICS_NAME_MAP:
        return KINETICS_NAME_MAP[key2]
    # Normalise further: remove all punctuation/spaces for prefix checks
    key_norm = key.replace("-", "").replace("_", "").replace(" ", "")
    if not key_norm:
        return None
    # Pass 3 — lookup key is a prefix of a DB alias (key ⊂ alias)
    for alias, mapped in KINETICS_NAME_MAP.items():
        alias_norm = alias.replace("-", "").replace("_", "").replace(" ", "")
        if alias_norm.startswith(key_norm) and len(key_norm) >= 2:
            return mapped
    # Pass 4 — DB alias is a prefix of the lookup key (alias ⊂ key)
    for alias, mapped in KINETICS_NAME_MAP.items():
        alias_norm = alias.replace("-", "").replace("_", "").replace(" ", "")
        if key_norm.startswith(alias_norm) and len(alias_norm) >= 2:
            return mapped
    return None


# Storage temperatures for time-to-onset table
_STORAGE_TEMPS_C: list[float] = [25.0, 50.0, 70.0]


def estimate_blend_kinetics(
    components: list[dict[str, Any]],
) -> dict[str, Any]:
    """
    Estimate blend-level thermal decomposition kinetics using rule-of-mixtures.

    Args:
        components: list of {"component": str, "role": str, "mass_fraction": float}

    Returns:
        dict with Ea_kJ_mol, ln_A_s, dH_decomp_J_g, dsc_onset_c,
        time_to_onset, controlling_component, provenance, note, references,
        n_components_matched, n_components_total.
    """
    total_frac = sum(float(c.get("mass_fraction", 0.0)) for c in components)
    if total_frac <= 0:
        total_frac = 1.0

    # ── Match components ──────────────────────────────────────────────────────
    matched: list[tuple[str, dict[str, Any], float]] = []  # (key, data, frac)
    for comp in components:
        name = comp.get("component", "")
        frac = float(comp.get("mass_fraction", 0.0)) / total_frac
        key = _resolve_key(name)
        if key and key in COMPONENT_KINETICS:
            matched.append((key, COMPONENT_KINETICS[key], frac))

    n_total = len(components)
    n_matched = len(matched)

    if not matched:
        return {
            "ea_kj_mol": None,
            "ln_a_s": None,
            "dH_decomp_J_g": None,
            "dsc_onset_c": None,
            "time_to_onset": [],
            "critical_storage_temp_c": None,
            "controlling_component": None,
            "provenance": "arrhenius_open_literature",
            "note": (
                "No known energetic components identified in the formulation. "
                "Kinetics estimates require at least one component with published "
                "Arrhenius parameters."
            ),
            "references": [],
            "n_components_matched": 0,
            "n_components_total": n_total,
        }

    # ── Blend-level properties (rule of mixtures) ─────────────────────────────
    ea_blend = sum(d["Ea_kJ_mol"] * f for _, d, f in matched)
    ln_a_blend = sum(d["ln_A_s"] * f for _, d, f in matched)
    dh_blend = sum(d["dH_decomp_J_g"] * f for _, d, f in matched)
    dsc_weighted = sum(d["dsc_onset_c"] * f for _, d, f in matched)

    # Controlling component: lowest DSC onset with mass fraction ≥ 0.05
    # (weakest-link model — but never let a trace component drive the estimate)
    significant = [(k, d, f) for k, d, f in matched if f >= 0.05]
    if not significant:
        significant = matched  # fall back to all if none exceed 5%
    controlling_key, controlling_data, _ = min(significant, key=lambda x: x[1]["dsc_onset_c"])
    dsc_onset = controlling_data["dsc_onset_c"]

    # ── Critical storage temperature (τ < 30 days) ────────────────────────────
    _THRESHOLD_30_DAYS_S: float = 30.0 * 86_400.0  # 2 592 000 s
    _crit = critical_temp_c(ea_blend, ln_a_blend, _THRESHOLD_30_DAYS_S)
    critical_storage_temp_c_val: float | None = (
        round(_crit, 1) if _crit is not None else None
    )

    # ── Isothermal time-to-onset ──────────────────────────────────────────────
    time_to_onset: list[dict[str, Any]] = []
    for T_c in _STORAGE_TEMPS_C:
        T_K = T_c + 273.15
        tau_s = _time_constant(ea_blend, ln_a_blend, T_K)
        time_to_onset.append({
            "temp_c": T_c,
            "duration_s": min(tau_s, 1e15),  # cap for JSON serialisation
            "duration_human": _human_duration(tau_s),
        })

    # ── Deduplicate references ────────────────────────────────────────────────
    seen: set[str] = set()
    refs: list[str] = []
    for _, d, _ in matched:
        for r in d.get("references", []):
            if r not in seen:
                seen.add(r)
                refs.append(r)

    ref_list = [
        "[1] Brill & Gongwer (1997). Propellants Explos. Pyrotech. 22(1), 38–44.",
        "[2] Pourmortazavi et al. (2005). J. Hazard. Mater. 121(1-3), 67–73.",
        "[3] Rogers (1975). Thermochim. Acta 11(2), 131–139.",
        "[4] Robertson (1948). Trans. Faraday Soc. 44, 977–982.",
        "[5] Oxley et al. (2002). Thermochim. Acta 384(1-2), 23–45.",
        "[6] Pai Verneker (1981). J. Energetic Mater. 1, 151–174.",
        "[7] Dobratz & Crawford (1985). LLNL Explosives Handbook. UCRL-52997.",
        "[8] Kubota (2015). Propellants and Explosives, 3rd ed. Wiley-VCH.",
        "[9] Brill & Nicolich (1993). Combust. Flame 93(4), 457–467.",
        "[10] Korobeinichev et al. (2007). Combust. Explos. Shock Waves 43(3), 281–289.",
        "[11] Lochert, U.J. (2003). FOX-7 and N-NENA plasticisers in LOVA/LP-DB propellants. DSTO-TR-1350.",
    ]
    used_refs = [r for r in ref_list if any(tag in r for tag in refs)]

    return {
        "ea_kj_mol": round(ea_blend, 1),
        "ln_a_s": round(ln_a_blend, 2),
        "dH_decomp_J_g": round(dh_blend, 0),
        "dsc_onset_c": round(dsc_onset, 1),
        "dsc_onset_weighted_c": round(dsc_weighted, 1),
        "time_to_onset": time_to_onset,
        "critical_storage_temp_c": critical_storage_temp_c_val,
        "controlling_component": controlling_data["label"],
        "provenance": "arrhenius_open_literature",
        "note": (
            f"Blend Ea and ln(A) computed by rule-of-mixtures over "
            f"{n_matched}/{n_total} identified components. "
            f"DSC onset governed by weakest component "
            f"({controlling_data['label']}, {dsc_onset:.0f} °C). "
            "SCREENING ESTIMATES ONLY — mandatory DSC testing required."
        ),
        "references": used_refs,
        "n_components_matched": n_matched,
        "n_components_total": n_total,
    }
