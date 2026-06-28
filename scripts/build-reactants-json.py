#!/usr/bin/env python3
"""
Build the offline reactant bundle from components_data.py (2001 entries).

Writes two files:
  artifacts/chem-lab/public/reactants.json   — frontend offline fallback (Vite)
  services/ballistics-engine/data/reactants.json — engine API fast-path sidecar

Run from workspace root:
  python3 scripts/build-reactants-json.py

Field normalisation
-------------------
components_data.py uses different field names from the API / YAML schema.
This script applies the same mapping used in app/routers/reactants.py so that
the offline bundle is bit-for-bit compatible with the live API response format:
  name_common              → name
  category                 → class   (via _CATEGORY_TO_CLASS lookup)
  oxygen_balance_co2_pct   → oxygen_balance_pct
  thermochem.q_explosion_kj_kg / 1000  → heat_of_explosion_kj_g
  thermochem.melting_point_c           → melting_point_c
  thermochem.decomposition_onset_c     → decomp_onset_c
  thermochem.cea_species_name          → cea_species
  sensitivity.bam_friction_n           → friction_sensitivity_n
  sensitivity.esd_mj                   → esd_mj
  impact_sensitivity_h50_cm            → null  (units differ: J ≠ cm)
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ENGINE_DATA = ROOT / "services" / "ballistics-engine" / "data"
JSON_DST = ROOT / "artifacts" / "chem-lab" / "public" / "reactants.json"
JSON_BACKEND = ENGINE_DATA / "reactants.json"

# Make components_data importable
sys.path.insert(0, str(ENGINE_DATA))
try:
    from components_data import get_all_components  # type: ignore
except ImportError as exc:
    print(f"ERROR: cannot import components_data: {exc}", file=sys.stderr)
    sys.exit(1)

# ── Category → API class slug ──────────────────────────────────────────────────
_CATEGORY_TO_CLASS: dict[str, str] = {
    "Oxidiser":              "oxidiser",
    "Propellant Oxidiser":   "oxidiser",
    "Pyrotechnic Oxidiser":  "pyrotechnic",
    "Metal Fuel":            "metal_fuel",
    "Non-Metal Fuel":        "specialty",
    "High Explosive":        "HE_secondary",
    "High-energy Filler":    "HE_secondary",
    "Primary Explosive":     "HE_primary",
    "Binder":                "binder",
    "Energetic Binder":      "binder",
    "Plasticiser (inert)":   "plasticiser_inert",
    "Plasticiser (energetic)": "plasticiser_energetic",
    "Energetic Plasticiser": "plasticiser_energetic",
    "Stabiliser":            "stabiliser",
    "Burn-rate Modifier":    "burn_rate_modifier",
    "Burn Rate Modifier":    "burn_rate_modifier",
    "Bonding Agent":         "bonding_agent",
    "Nanomaterial":          "nanomaterial",
    "Nano-Energetic":        "nanomaterial",
    "Pyrotechnic":           "pyrotechnic",
    "Pyrotechnic Component": "pyrotechnic",
    "Pyrotechnic Colorant":  "pyrotechnic",
    "Pyrotechnic Fuel":      "pyrotechnic",
    "Flare Composition":     "pyrotechnic",
    "Delay Composition":     "pyrotechnic",
    "Smoke Agent":           "specialty",
    "Curative":              "curing_agent",
    "Curing Agent":          "curing_agent",
    "Solvent":               "specialty",
    "Gas Generator":         "specialty",
    "Specialty":             "specialty",
    "Propellant":            "specialty",
    "Melt-Pour Matrix":      "specialty",
    "Energetic Salt":        "specialty",
    "Sheet Explosive":       "HE_secondary",
    "Incendiary":            "specialty",
    "Blasting Agent":        "specialty",
    "Industrial Explosive":  "HE_secondary",
    "Energetic Propellant":  "HE_secondary",
    "Filler":                "specialty",
    "Igniter":               "specialty",
    "Historical":            "specialty",
    "Flame Retardant":       "specialty",
    "pyrotechnic_oxidiser":  "pyrotechnic",
    "primary_explosive":     "HE_primary",
}


def _normalise(comp: dict) -> dict:
    category = comp.get("category") or ""
    cls = _CATEGORY_TO_CLASS.get(category, "specialty")
    if comp.get("role_primary") == "metal_fuel":
        cls = "metal_fuel"

    thermo: dict = comp.get("thermochem") or {}
    sens: dict = comp.get("sensitivity") or {}

    qex_kj_kg = thermo.get("q_explosion_kj_kg")
    heat_kj_g = round(qex_kj_kg / 1000.0, 4) if qex_kj_kg is not None else None

    return {
        "name":                      comp.get("name_common") or comp.get("name_short", ""),
        "cas":                        comp.get("cas"),
        "formula":                    comp.get("formula"),
        "hf_kj_mol":                  comp.get("hf_kj_mol"),
        "density_g_cm3":              comp.get("density_g_cm3"),
        "oxygen_balance_pct":         comp.get("oxygen_balance_co2_pct"),
        "class":                      cls,
        "sources":                    comp.get("sources") or [],
        "aliases":                    comp.get("aliases") or [],
        "impact_sensitivity_h50_cm":  None,
        "friction_sensitivity_n":     sens.get("bam_friction_n"),
        "esd_mj":                     sens.get("esd_mj"),
        "melting_point_c":            thermo.get("melting_point_c"),
        "decomp_onset_c":             thermo.get("decomposition_onset_c"),
        "heat_of_explosion_kj_g":     heat_kj_g,
        "cea_species":                thermo.get("cea_species_name"),
        "ob_convention":              None,
        "ob_note":                    None,
        "ob_auto_computed":           False,
    }


def main() -> None:
    raw = get_all_components()
    normalised = [_normalise(c) for c in raw]

    payload = {"version": 2, "count": len(normalised), "reactants": normalised}

    JSON_DST.parent.mkdir(parents=True, exist_ok=True)
    with JSON_DST.open("w", encoding="utf-8") as fh:
        json.dump(payload, fh, ensure_ascii=False, indent=2)
    print(f"Written {len(normalised)} entries → {JSON_DST.relative_to(ROOT)}")

    JSON_BACKEND.parent.mkdir(parents=True, exist_ok=True)
    with JSON_BACKEND.open("w", encoding="utf-8") as fh:
        json.dump(payload, fh, ensure_ascii=False, indent=2)
    print(f"Written {len(normalised)} entries → {JSON_BACKEND.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
