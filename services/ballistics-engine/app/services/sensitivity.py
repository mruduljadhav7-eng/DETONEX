"""
Sensitivity and stability heuristics for energetic material formulations.

Estimates are based on published open-literature screening data:
- BAM drop-hammer impact sensitivity (J)
- BAM friction sensitivity (N)
- ESD sensitivity (mJ)
- DSC onset temperature (°C) — thermal stability
- Shelf life estimate (years)

All outputs carry provenance = "open_literature_heuristic" and must be
treated as SCREENING ESTIMATES ONLY, not validated test results.

References:
- Cooper, P.W. (1996). Explosives Engineering. Wiley-VCH. Chapters 3, 13.
- Akhavan, J. (2011). The Chemistry of Explosives, 3rd ed. RSC. Chapter 5.
- Agrawal, J.P. (2010). High Energy Materials. Wiley-VCH. Table 1.2.
- NATO AOP-7 (2003). Manual of Data Requirements and Tests for the
  Qualification of Explosive Materials for Military Use.
- MIL-STD-1751A (2001). Safety and Performance Tests for the Qualification
  of Explosives (High Explosives, Propellants, and Pyrotechnics).
"""

from __future__ import annotations

from typing import Any


COMPONENT_SENSITIVITY: dict[str, dict[str, Any]] = {
    "ammonium perchlorate": {
        "impact_j": 30.0,
        "friction_n": 360.0,
        "esd_mj": 500.0,
        "dsc_onset_c": 240.0,
        "class": "oxidiser_salt",
    },
    "ap": {
        "impact_j": 30.0,
        "friction_n": 360.0,
        "esd_mj": 500.0,
        "dsc_onset_c": 240.0,
        "class": "oxidiser_salt",
    },
    "htpb": {
        "impact_j": 100.0,
        "friction_n": 360.0,
        "esd_mj": 1000.0,
        "dsc_onset_c": 350.0,
        "class": "inert_binder",
    },
    "aluminum": {
        "impact_j": 100.0,
        "friction_n": 360.0,
        "esd_mj": 200.0,
        "dsc_onset_c": 660.0,
        "class": "metal_fuel",
    },
    "aluminium": {
        "impact_j": 100.0,
        "friction_n": 360.0,
        "esd_mj": 200.0,
        "dsc_onset_c": 660.0,
        "class": "metal_fuel",
    },
    "al": {
        "impact_j": 100.0,
        "friction_n": 360.0,
        "esd_mj": 200.0,
        "dsc_onset_c": 660.0,
        "class": "metal_fuel",
    },
    "nitrocellulose": {
        "impact_j": 3.0,
        "friction_n": 120.0,
        "esd_mj": 200.0,
        "dsc_onset_c": 185.0,
        "class": "nitrate_ester",
    },
    "nc": {
        "impact_j": 3.0,
        "friction_n": 120.0,
        "esd_mj": 200.0,
        "dsc_onset_c": 185.0,
        "class": "nitrate_ester",
    },
    "nitroglycerin": {
        "impact_j": 0.2,
        "friction_n": 0.1,
        "esd_mj": 0.1,
        "dsc_onset_c": 160.0,
        "class": "nitrate_ester_liquid",
    },
    "nitroglycerine": {
        "impact_j": 0.2,
        "friction_n": 0.1,
        "esd_mj": 0.1,
        "dsc_onset_c": 160.0,
        "class": "nitrate_ester_liquid",
    },
    "ng": {
        "impact_j": 0.2,
        "friction_n": 0.1,
        "esd_mj": 0.1,
        "dsc_onset_c": 160.0,
        "class": "nitrate_ester_liquid",
    },
    "rdx": {
        "impact_j": 7.5,
        "friction_n": 120.0,
        "esd_mj": 200.0,
        "dsc_onset_c": 204.0,
        "class": "nitroamine",
    },
    "hmx": {
        "impact_j": 7.0,
        "friction_n": 120.0,
        "esd_mj": 200.0,
        "dsc_onset_c": 280.0,
        "class": "nitroamine",
    },
    "diphenylamine": {
        "impact_j": 100.0,
        "friction_n": 360.0,
        "esd_mj": 1000.0,
        "dsc_onset_c": 300.0,
        "class": "stabiliser",
    },
    "dpa": {
        "impact_j": 100.0,
        "friction_n": 360.0,
        "esd_mj": 1000.0,
        "dsc_onset_c": 300.0,
        "class": "stabiliser",
    },
    "potassium nitrate": {
        "impact_j": 50.0,
        "friction_n": 360.0,
        "esd_mj": 2000.0,
        "dsc_onset_c": 400.0,
        "class": "oxidiser_salt",
    },
    "kno3": {
        "impact_j": 50.0,
        "friction_n": 360.0,
        "esd_mj": 2000.0,
        "dsc_onset_c": 400.0,
        "class": "oxidiser_salt",
    },
}

SHELF_LIFE_BY_CLASS: dict[str, float] = {
    "composite_ap_htpb": 15.0,
    "double_base": 10.0,
    "nc_only": 12.0,
    "rdx_based": 20.0,
    "hmx_based": 20.0,
    "nitrate_salt": 5.0,
}


def estimate_sensitivity(
    components: list[dict[str, Any]],
    propellant_class: str = "composite",
) -> dict[str, Any]:
    """
    Estimate formulation-level sensitivity metrics using mixture rules
    (rule of mixtures with sensitivity-dominated by most sensitive component).

    Args:
        components: list of {"component": str, "role": str, "mass_fraction": float}
        propellant_class: "composite" | "double_base" | ...

    Returns:
        dict with impact_j, friction_n, esd_mj, dsc_onset_c, shelf_life_years,
        provenance, and note.
    """
    total = sum(c.get("mass_fraction", 0.0) for c in components)
    if total <= 0:
        total = 1.0

    min_impact = 100.0
    min_friction = 360.0
    min_esd = 1000.0
    weighted_dsc = 0.0
    dsc_total_frac = 0.0

    for comp in components:
        key = comp.get("component", "").lower().strip()
        frac = float(comp.get("mass_fraction", 0.0)) / total
        data = COMPONENT_SENSITIVITY.get(key, {})
        if not data:
            key_parts = key.split()
            for k in COMPONENT_SENSITIVITY:
                if any(part in k for part in key_parts if len(part) > 3):
                    data = COMPONENT_SENSITIVITY[k]
                    break

        if data:
            min_impact = min(min_impact, data.get("impact_j", 100.0))
            min_friction = min(min_friction, data.get("friction_n", 360.0))
            min_esd = min(min_esd, data.get("esd_mj", 1000.0))
            dsc = data.get("dsc_onset_c", 250.0)
            weighted_dsc += dsc * frac
            dsc_total_frac += frac

    if dsc_total_frac <= 0:
        weighted_dsc = 200.0
        dsc_total_frac = 1.0

    cls = (propellant_class or "").lower().replace("-", "_").replace(" ", "_")
    if "double" in cls or "nc" in cls:
        shelf = SHELF_LIFE_BY_CLASS["double_base"]
    elif "composite" in cls or "ap" in cls:
        shelf = SHELF_LIFE_BY_CLASS["composite_ap_htpb"]
    elif "rdx" in cls:
        shelf = SHELF_LIFE_BY_CLASS["rdx_based"]
    elif "hmx" in cls:
        shelf = SHELF_LIFE_BY_CLASS["hmx_based"]
    else:
        shelf = 10.0

    return {
        "impact_j": round(min_impact, 1),
        "friction_n": round(min_friction, 1),
        "esd_mj": round(min_esd, 1),
        "dsc_onset_c": round(weighted_dsc / dsc_total_frac, 1),
        "shelf_life_years": shelf,
        "provenance": "open_literature_heuristic",
        "note": (
            "SCREENING ESTIMATES ONLY. Values derived from component-class "
            "sensitivity data in open literature (Cooper 1996, Akhavan 2011, "
            "Agrawal 2010, NATO AOP-7). These are NOT validated test results. "
            "Mandatory laboratory testing (BAM drop-hammer, BAM friction, ESD, "
            "DSC) required before any experimental work."
        ),
    }
