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
"""

from __future__ import annotations

import math
from typing import Any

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
        "N": 0.03372, "M": 27.46, "Q": 1510.0, "rho_tmd": 1.806,
    },
    "hmx": {
        "N": 0.03366, "M": 27.61, "Q": 1480.0, "rho_tmd": 1.891,
    },
    "cl20": {
        "N": 0.03640, "M": 25.73, "Q": 1550.0, "rho_tmd": 2.040,
    },
    "cl-20": {
        "N": 0.03640, "M": 25.73, "Q": 1550.0, "rho_tmd": 2.040,
    },
    "tnt": {
        "N": 0.02970, "M": 30.00, "Q": 1010.0, "rho_tmd": 1.654,
    },
    "petn": {
        "N": 0.03372, "M": 28.03, "Q": 1510.0, "rho_tmd": 1.778,
    },
    "tatb": {
        "N": 0.03068, "M": 33.96, "Q": 1110.0, "rho_tmd": 1.938,
    },
    "nto": {
        "N": 0.02910, "M": 28.50, "Q":  955.0, "rho_tmd": 1.930,
    },
    "3-nitro-1,2,4-triazol-5-one": {
        "N": 0.02910, "M": 28.50, "Q":  955.0, "rho_tmd": 1.930,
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
        "N": 0.03210, "M": 28.35, "Q": 1326.0, "rho_tmd": 1.720,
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
    "hnab": {
        "N": 0.02800, "M": 29.00, "Q":  920.0, "rho_tmd": 1.747,
    },
    "picryl chloride": {
        "N": 0.02700, "M": 29.50, "Q":  850.0, "rho_tmd": 1.797,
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

# Reference values for TNT equivalence
_P_CJ_TNT_GPA = 21.0   # GPa at TMD (Cooper 1996)
_D_TNT_KM_S   = 6.93   # km/s at TMD (Cooper 1996)

_REFERENCES = [
    "Kamlet M.J. & Jacobs S.J. (1968). Chemistry of Detonations. I. "
    "J. Chem. Phys. 48, 23-35.",
    "Dobratz B.M. & Crawford P.C. (1985). LLNL Explosives Handbook. UCRL-52997.",
    "Cooper P.W. (1996). Explosives Engineering. Wiley-VCH.",
    "Meyer R., Köhler J. & Homburg A. (2007). Explosives, 6th ed. Wiley-VCH.",
]


def _resolve_kj(name: str) -> dict[str, float] | None:
    """Return K-J parameters for a compound by name (case-insensitive)."""
    key = name.strip().lower().replace(" ", "").replace("-", "")
    for db_key, params in _KJ_PARAMS.items():
        norm = db_key.replace("-", "").replace(" ", "")
        if key == norm or key.startswith(norm) or norm.startswith(key):
            return params
    return None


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
            }
            rho = next(
                (v for k, v in _fallback_rho.items() if k in name),
                1.70,
            )
        accum += (w / w_total) / rho
    return 1.0 / accum if accum > 0 else 1.80


def compute_cj(components: list[dict[str, Any]]) -> dict[str, Any] | None:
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

    Returns:
        dict with detonation parameters, or None if no detonating components.
    """
    w_total = sum(float(c.get("mass_fraction") or 0) for c in components)
    if w_total <= 0:
        return None

    # Collect detonating components with K-J parameters.
    # A component qualifies if it has KJ data AND (role matches OR name matches).
    det_components: list[tuple[float, dict[str, float]]] = []

    for comp in components:
        name = (comp.get("component") or "").strip()
        role = (comp.get("role") or "").strip().lower()
        w = float(comp.get("mass_fraction") or 0)
        if w <= 0:
            continue

        kj = _resolve_kj(name)
        if kj is None:
            continue

        # Accept if role explicitly marks it as detonating OR the name resolves
        # to a KJ compound (name-match alone is sufficient for HE recognition)
        if role in _DETONATING_ROLES or role not in _ENERGETIC_NON_DET_ROLES:
            det_components.append((w / w_total, kj))

    # Nothing with KJ parameters found — not an HE formulation
    if not det_components:
        return None

    # Mass-fraction weighted blend parameters
    w_det_total = sum(w for w, _ in det_components)

    # φ mixing: weight by normalised fraction within the whole blend
    N_blend = sum(w * kj["N"] for w, kj in det_components)
    Q_blend = sum(w * kj["Q"] for w, kj in det_components)

    if N_blend <= 0 or Q_blend <= 0:
        return None

    # Moles-weighted average MW of gaseous products
    M_blend = sum(w * kj["N"] * kj["M"] for w, kj in det_components) / N_blend

    # K-J φ parameter
    phi = N_blend * math.sqrt(M_blend) * math.sqrt(Q_blend)

    # Blend (loaded) density — harmonic mean
    rho = _blend_density(components)

    # Detonation velocity (km/s)
    D_km_s = 1.01 * math.sqrt(phi) * (1.0 + 1.30 * rho)

    # CJ pressure (GPa)
    P_cj_gpa = rho * D_km_s ** 2 / 4.0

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
        if any(al in cname for al in ("aluminum", "aluminium", " al", "al ")):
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

    return {
        "D_m_per_s": round(D_km_s * 1000.0, 0),
        "P_GPa": round(P_cj_gpa, 2),
        "rho_charge_g_cm3": round(rho, 3),
        "tnt_equiv_pct": round(tnt_equiv_pct, 1),
        "explosive_mass_frac": round(explosive_mass_frac, 4),
        "phi": round(phi, 4),
        "N_blend": round(N_blend, 5),
        "M_blend": round(M_blend, 2),
        "Q_blend_cal_g": round(Q_blend, 1),
        "n_det_components": len(det_components),
        "notes": "\n".join(notes) if notes else None,
        "provenance": "kamlet_jacobs_empirical",
        "references": _REFERENCES,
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

        # Name-based check: KJ match + role is not an explicitly non-detonating role
        if role not in _ENERGETIC_NON_DET_ROLES and _resolve_kj(name) is not None:
            return True

    return False
