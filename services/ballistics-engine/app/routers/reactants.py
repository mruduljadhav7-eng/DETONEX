"""
Reactant / propellant-ingredient database endpoint.

GET /database/reactants
    Query the components_data.py database (2001 curated entries).

Query params:
    query / q    — free-text fuzzy search on name / formula / class / CAS / aliases
    cls          — filter by compound class (HE_secondary, oxidiser, metal_fuel, …)
    element      — filter to entries whose formula contains the given element symbol
    min_hf       — minimum heat of formation (kJ/mol)
    max_hf       — maximum heat of formation (kJ/mol)
    min_density  — minimum density (g/cm³)
    max_density  — maximum density (g/cm³)
    min_ob       — minimum oxygen balance (%)
    max_ob       — maximum oxygen balance (%)
    limit        — max results (default 500, max 2000)
    offset       — pagination offset (default 0)
"""

from __future__ import annotations

import re
import unicodedata
from functools import lru_cache
from typing import Any

from fastapi import APIRouter, Query

router = APIRouter(tags=["database"])

# ── Category → API class mapping ───────────────────────────────────────────────
# Maps the human-readable `category` labels used in components_data.py to the
# machine-readable `class` slugs used by the API and frontend filters.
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
    # Lowercase variants that appear in the data
    "pyrotechnic_oxidiser":  "pyrotechnic",
    "primary_explosive":     "HE_primary",
}


def _normalise_entry(comp: dict[str, Any]) -> dict[str, Any]:
    """Convert a components_data.py entry to the API response schema."""
    category = comp.get("category") or ""
    cls = _CATEGORY_TO_CLASS.get(category, "specialty")
    # role_primary overrides for metal fuels regardless of category label
    if comp.get("role_primary") == "metal_fuel":
        cls = "metal_fuel"

    thermo: dict = comp.get("thermochem") or {}
    sens: dict = comp.get("sensitivity") or {}

    # heat_of_explosion: components_data stores kJ/kg; API schema uses kJ/g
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
        # BAM impact in components_data is in Joules; API field is h50 (cm) — incompatible units
        "impact_sensitivity_h50_cm":  None,
        "friction_sensitivity_n":     sens.get("bam_friction_n"),
        "esd_mj":                     sens.get("esd_mj"),
        "melting_point_c":            thermo.get("melting_point_c"),
        "decomp_onset_c":             thermo.get("decomposition_onset_c"),
        "heat_of_explosion_kj_g":     heat_kj_g,
        "cea_species":                thermo.get("cea_species_name"),
        # ob_convention: metal_fuel class is detected by isExtendedOb() in the
        # frontend via class === "metal_fuel"; no need to duplicate here.
        "ob_convention":              None,
        "ob_note":                    None,
        "ob_auto_computed":           False,
    }


@lru_cache(maxsize=1)
def _load_reactants() -> list[dict[str, Any]]:
    """
    Load all 2001 curated entries from components_data.py and normalise
    them to the API response schema (field names matching reactants.yaml).
    Result is cached permanently for the lifetime of the process.
    """
    import sys
    from pathlib import Path
    data_dir = Path(__file__).resolve().parent.parent.parent / "data"
    if str(data_dir) not in sys.path:
        sys.path.insert(0, str(data_dir))
    from components_data import get_all_components  # type: ignore
    return [_normalise_entry(c) for c in get_all_components()]


def _element_in_formula(formula: str | None, element: str) -> bool:
    """Return True if element symbol appears as a distinct token in the formula."""
    if not formula or not element:
        return False
    formula_ascii = (
        formula
        .replace("₀", "0").replace("₁", "1").replace("₂", "2")
        .replace("₃", "3").replace("₄", "4").replace("₅", "5")
        .replace("₆", "6").replace("₇", "7").replace("₈", "8")
        .replace("₉", "9")
    )
    tokens = set(re.findall(r"[A-Z][a-z]?", formula_ascii))
    return element in tokens


def _norm(s: str) -> str:
    """Lowercase, strip accents, remove non-alphanum for fuzzy comparison."""
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]", "", s.lower())


def _fuzzy_score(query_norm: str, r: dict[str, Any]) -> int:
    """Return a score in [0, 100] for how well the record matches the query."""
    haystack_parts = [
        r.get("name", ""),
        r.get("formula", ""),
        r.get("class", ""),
        r.get("cas", "") or "",
    ]
    for alias in r.get("aliases", []):
        haystack_parts.append(alias)

    best = 0
    for part in haystack_parts:
        if not part:
            continue
        norm_part = _norm(part)
        if not norm_part:
            continue

        if norm_part == query_norm:
            return 100
        if norm_part.startswith(query_norm):
            best = max(best, 85)
            continue
        if query_norm in norm_part:
            best = max(best, 55)
            continue

        q_tokens = re.findall(r"[a-z0-9]+", query_norm)
        h_tokens = set(re.findall(r"[a-z0-9]+", norm_part))
        if q_tokens:
            matches = sum(1 for t in q_tokens if any(t in ht or ht.startswith(t) for ht in h_tokens))
            if matches > 0:
                overlap = matches / len(q_tokens)
                best = max(best, int(30 * overlap))

    return best


@router.get("/database/reactants", summary="Search reactant / ingredient database")
def search_reactants(
    query: str = Query("", description="Free-text fuzzy search on name, formula, class, CAS (alias: q)"),
    q: str = Query("", description="Alias for query"),
    cls: str | None = Query(None, alias="class", description="Compound class filter"),
    element: str | None = Query(None, description="Element symbol filter (e.g. 'Al')"),
    min_hf: float | None = Query(None, description="Minimum heat of formation (kJ/mol)"),
    max_hf: float | None = Query(None, description="Maximum heat of formation (kJ/mol)"),
    min_density: float | None = Query(None, description="Minimum density (g/cm³)"),
    max_density: float | None = Query(None, description="Maximum density (g/cm³)"),
    min_ob: float | None = Query(None, description="Minimum oxygen balance (%)"),
    max_ob: float | None = Query(None, description="Maximum oxygen balance (%)"),
    limit: int = Query(500, ge=1, le=2000, description="Max results"),
    offset: int = Query(0, ge=0, description="Pagination offset"),
) -> dict[str, Any]:
    search_text = (query or q).strip()
    q_norm = _norm(search_text)

    all_reactants = _load_reactants()
    cls_lower = cls.strip().lower() if cls else None

    results: list[tuple[int, dict[str, Any]]] = []

    for r in all_reactants:
        if cls_lower and (r.get("class") or "").lower() != cls_lower:
            continue
        if element and not _element_in_formula(r.get("formula"), element):
            continue
        hf = r.get("hf_kj_mol")
        if min_hf is not None and (hf is None or hf < min_hf):
            continue
        if max_hf is not None and (hf is None or hf > max_hf):
            continue
        density = r.get("density_g_cm3")
        if min_density is not None and (density is None or density < min_density):
            continue
        if max_density is not None and (density is None or density > max_density):
            continue
        ob = r.get("oxygen_balance_pct")
        if min_ob is not None and (ob is None or ob < min_ob):
            continue
        if max_ob is not None and (ob is None or ob > max_ob):
            continue
        if q_norm:
            score = _fuzzy_score(q_norm, r)
            if score == 0:
                continue
            results.append((score, r))
        else:
            results.append((0, r))

    if q_norm:
        results.sort(key=lambda x: -x[0])

    items = [r for _, r in results]
    total = len(items)
    page = items[offset: offset + limit]

    return {
        "total": total,
        "count": len(page),
        "offset": offset,
        "items": page,
    }
