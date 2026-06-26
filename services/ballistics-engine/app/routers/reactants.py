"""
Reactant / propellant-ingredient database endpoint.

GET /database/reactants
    Query the YAML-sourced reactant database (Dobratz LLNL + NIST).

Query params:
    query / q    — free-text fuzzy search on name / formula / class / CAS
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

import json
import re
import unicodedata
from functools import lru_cache
from pathlib import Path
from typing import Any

from fastapi import APIRouter, Query

router = APIRouter(tags=["database"])

_DATA_DIR = Path(__file__).resolve().parent.parent.parent / "data"
_REACTANTS_YAML = _DATA_DIR / "reactants.yaml"
_REACTANTS_JSON = _DATA_DIR / "reactants.json"


@lru_cache(maxsize=1)
def _load_reactants() -> list[dict[str, Any]]:
    """
    Load the reactant database once from JSON sidecar (fast) or YAML fallback.
    """
    if _REACTANTS_JSON.exists():
        with _REACTANTS_JSON.open(encoding="utf-8") as fh:
            payload = json.load(fh)
        return payload.get("reactants", [])

    try:
        import yaml  # type: ignore
    except ImportError:
        return []

    if not _REACTANTS_YAML.exists():
        return []

    with _REACTANTS_YAML.open(encoding="utf-8") as fh:
        data = yaml.safe_load(fh)

    return data if isinstance(data, list) else []


def _element_in_formula(formula: str | None, element: str) -> bool:
    """Return True if element symbol appears as a distinct token in the formula.

    Parses the formula into element-symbol tokens ([A-Z][a-z]?) so that
    adjacent symbols are handled correctly, e.g. 'Cl' in 'KClO4' → True,
    'O' in 'KNO3' → True, 'K' in 'KClO4' → True.
    """
    if not formula or not element:
        return False
    # Normalise Unicode subscript digits to ASCII before tokenising
    formula_ascii = (
        formula
        .replace("₀", "0").replace("₁", "1").replace("₂", "2")
        .replace("₃", "3").replace("₄", "4").replace("₅", "5")
        .replace("₆", "6").replace("₇", "7").replace("₈", "8")
        .replace("₉", "9")
    )
    # Extract every element symbol: one uppercase letter + optional lowercase
    tokens = set(re.findall(r"[A-Z][a-z]?", formula_ascii))
    return element in tokens


def _norm(s: str) -> str:
    """Lowercase, strip accents, remove non-alphanum for fuzzy comparison."""
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]", "", s.lower())


def _fuzzy_score(query_norm: str, r: dict[str, Any]) -> int:
    """
    Return a score in [0, 100] for how well the record matches the query.
    0 means no match (record should be excluded).
    """
    haystack_parts = [
        r.get("name", ""),
        r.get("formula", ""),
        r.get("class", ""),
        r.get("cas", "") or "",
    ]
    # Also check aliases if present
    for alias in r.get("aliases", []):
        haystack_parts.append(alias)

    best = 0
    for part in haystack_parts:
        if not part:
            continue
        norm_part = _norm(part)
        if not norm_part:
            continue

        # Exact normalised match
        if norm_part == query_norm:
            return 100

        # Prefix match
        if norm_part.startswith(query_norm):
            best = max(best, 85)
            continue

        # Substring match
        if query_norm in norm_part:
            best = max(best, 55)
            continue

        # Token (word) overlap: score by fraction of query tokens found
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
    # Accept either `query` or `q`; `query` takes precedence
    search_text = (query or q).strip()
    q_norm = _norm(search_text)

    all_reactants = _load_reactants()
    cls_lower = cls.strip().lower() if cls else None

    results: list[tuple[int, dict[str, Any]]] = []

    for r in all_reactants:
        # Class filter (exact)
        if cls_lower and (r.get("class") or "").lower() != cls_lower:
            continue
        # Element filter
        if element and not _element_in_formula(r.get("formula"), element):
            continue
        # Range filters — entries with null values are excluded when a bound is set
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
        # Text search / fuzzy
        if q_norm:
            score = _fuzzy_score(q_norm, r)
            if score == 0:
                continue
            results.append((score, r))
        else:
            results.append((0, r))

    # Sort by score descending (stable sort preserves YAML order for ties)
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
