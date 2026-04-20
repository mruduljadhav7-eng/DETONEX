"""
Reaction Precedent Search — RDKit fingerprint-based similarity engine.

Loads all product fingerprints from the reaction_precedents table and
performs Tanimoto similarity search in-memory using RDKit.  Aggregates
condition statistics (most common solvent, temperature range, yield
distribution) across the top-k hits.

This module is deliberately self-contained so it can be tested standalone.
"""

import os
import json
import hashlib
from dataclasses import dataclass, field, asdict
from typing import Optional

import psycopg2
import psycopg2.extras
from rdkit import Chem
from rdkit.Chem import AllChem, DataStructs


# ── Connection ────────────────────────────────────────────────────────────────

def _get_conn():
    url = os.environ.get("DATABASE_URL")
    if not url:
        raise RuntimeError("DATABASE_URL not set")
    return psycopg2.connect(url, cursor_factory=psycopg2.extras.RealDictCursor)


# ── Fingerprint helpers ───────────────────────────────────────────────────────

def morgan_fp(smiles: str, radius: int = 2, n_bits: int = 2048) -> Optional[DataStructs.ExplicitBitVect]:
    """Return an RDKit Morgan bit-vector fingerprint, or None for bad SMILES."""
    mol = Chem.MolFromSmiles(smiles)
    if mol is None:
        return None
    return AllChem.GetMorganFingerprintAsBitVect(mol, radius, nBits=n_bits)


def fp_to_hex(fp: DataStructs.ExplicitBitVect) -> str:
    """Encode a bit-vector as a hex string (256 hex chars for 2048 bits)."""
    return fp.ToBitString()  # '0' / '1' chars — compact, lossless


def hex_to_fp(bits: str) -> DataStructs.ExplicitBitVect:
    """Decode a bit-string back to an ExplicitBitVect."""
    fp = DataStructs.CreateFromBitString(bits)
    return fp


def canonical_smiles(smiles: str) -> Optional[str]:
    mol = Chem.MolFromSmiles(smiles)
    return Chem.MolToSmiles(mol) if mol else None


# ── DB operations ─────────────────────────────────────────────────────────────

def compute_and_store_fp(conn, row_id: str, product_smiles: str):
    """Compute the Morgan fingerprint for a row and update the DB column."""
    fp = morgan_fp(product_smiles)
    if fp is None:
        return
    bits = fp_to_hex(fp)
    with conn.cursor() as cur:
        cur.execute(
            "UPDATE reaction_precedents SET product_fp = %s WHERE id = %s",
            (bits, row_id),
        )
    conn.commit()


def load_all_fingerprints(conn) -> list[dict]:
    """
    Return all rows that have a product_fp set, as a list of dicts with keys:
      id, product_fp (decoded ExplicitBitVect), reaction_type, product_smiles,
      reactant_smiles, reagent_smiles, solvent_smiles, conditions, yield_pct,
      reference, tier, notes, source.
    """
    with conn.cursor() as cur:
        cur.execute("""
            SELECT id, source, reaction_type, product_smiles,
                   reactant_smiles, reagent_smiles, solvent_smiles,
                   conditions, yield_pct, reference, tier, notes, product_fp
            FROM reaction_precedents
            WHERE product_fp IS NOT NULL
        """)
        rows = cur.fetchall()

    result = []
    for row in rows:
        row = dict(row)
        try:
            row["_fp"] = hex_to_fp(row["product_fp"])
        except Exception:
            continue
        result.append(row)
    return result


# ── Similarity search ─────────────────────────────────────────────────────────

@dataclass
class PrecedentHit:
    id:            str
    source:        str
    reaction_type: Optional[str]
    product_smiles: str
    reactant_smiles: list
    reagent_smiles:  list
    solvent_smiles:  list
    conditions:    dict
    yield_pct:     Optional[float]
    reference:     Optional[str]
    tier:          int
    notes:         Optional[str]
    similarity:    float        # product Tanimoto (0–1)
    reactant_sim:  float = 0.0  # mean reactant Tanimoto (0–1)


def search_precedents(
    product_smiles: Optional[str] = None,
    reactant_smiles_list: Optional[list[str]] = None,
    top_k: int = 10,
    min_similarity: float = 0.1,
    conn=None,
) -> list[PrecedentHit]:
    """
    Find the top-k most similar precedents given a query product (and
    optionally reactants).  Similarity is a weighted blend:
      0.7 × product_Tanimoto + 0.3 × mean_reactant_Tanimoto
    If no product_smiles is supplied, only reactant similarity is used.
    """
    close_conn = conn is None
    if conn is None:
        conn = _get_conn()

    try:
        rows = load_all_fingerprints(conn)
        if not rows:
            return []

        # Query fingerprints
        query_prod_fp = morgan_fp(product_smiles) if product_smiles else None
        query_react_fps = []
        for smi in (reactant_smiles_list or []):
            fp = morgan_fp(smi)
            if fp:
                query_react_fps.append(fp)

        hits: list[tuple[float, PrecedentHit]] = []
        for row in rows:
            row_fp = row["_fp"]

            # Product similarity
            if query_prod_fp and row_fp:
                prod_sim = DataStructs.TanimotoSimilarity(query_prod_fp, row_fp)
            elif query_prod_fp:
                prod_sim = 0.0
            else:
                prod_sim = 0.0

            # Reactant similarity — compare query reactants against stored reactants
            react_sims = []
            stored_react = row.get("reactant_smiles") or []
            stored_fps = [morgan_fp(s) for s in stored_react if isinstance(s, str)]
            stored_fps = [fp for fp in stored_fps if fp is not None]

            for qfp in query_react_fps:
                if stored_fps:
                    best = max(
                        DataStructs.TanimotoSimilarity(qfp, sfp)
                        for sfp in stored_fps
                    )
                    react_sims.append(best)

            mean_react_sim = (sum(react_sims) / len(react_sims)) if react_sims else 0.0

            if query_prod_fp:
                combined = 0.7 * prod_sim + 0.3 * mean_react_sim
            elif query_react_fps:
                combined = mean_react_sim
            else:
                combined = 0.0

            if combined < min_similarity:
                continue

            hit = PrecedentHit(
                id=row["id"],
                source=row["source"],
                reaction_type=row.get("reaction_type"),
                product_smiles=row["product_smiles"],
                reactant_smiles=row.get("reactant_smiles") or [],
                reagent_smiles=row.get("reagent_smiles") or [],
                solvent_smiles=row.get("solvent_smiles") or [],
                conditions=row.get("conditions") or {},
                yield_pct=row.get("yield_pct"),
                reference=row.get("reference"),
                tier=row.get("tier") or 2,
                notes=row.get("notes"),
                similarity=prod_sim,
                reactant_sim=mean_react_sim,
            )
            hits.append((combined, hit))

        hits.sort(key=lambda x: x[0], reverse=True)
        return [h for _, h in hits[:top_k]]

    finally:
        if close_conn:
            conn.close()


# ── Condition aggregation ─────────────────────────────────────────────────────

@dataclass
class AggregatedConditions:
    n_precedents:     int
    support_level:    str           # "strong" | "moderate" | "weak" | "no_support"
    reaction_types:   list[str]     = field(default_factory=list)
    common_solvents:  list[dict]    = field(default_factory=list)  # [{name, pct}]
    temperature_c:    Optional[dict] = None   # {min, median, max, iqr_lo, iqr_hi}
    time_min:         Optional[dict] = None
    common_catalysts: list[str]     = field(default_factory=list)
    common_bases:     list[str]     = field(default_factory=list)
    yield_range:      Optional[list[float]] = None   # [p25, median, p75]
    top_references:   list[str]     = field(default_factory=list)
    warnings:         list[str]     = field(default_factory=list)


def _pct(vals: list[float], p: float) -> float:
    """Return the p-th percentile of a sorted list (0–100)."""
    if not vals:
        return 0.0
    idx = (p / 100) * (len(vals) - 1)
    lo, hi = int(idx), min(int(idx) + 1, len(vals) - 1)
    return vals[lo] + (vals[hi] - vals[lo]) * (idx - lo)


def aggregate_conditions(hits: list[PrecedentHit]) -> AggregatedConditions:
    n = len(hits)
    if n == 0:
        return AggregatedConditions(n_precedents=0, support_level="no_support",
                                    warnings=["No precedent reactions found."])

    support = "strong" if n >= 8 else "moderate" if n >= 3 else "weak"

    # Reaction types
    types = [h.reaction_type for h in hits if h.reaction_type]

    # Solvents — count occurrences
    sol_count: dict[str, int] = {}
    for h in hits:
        for s in h.solvent_smiles:
            s = s.strip()
            if s:
                sol_count[s] = sol_count.get(s, 0) + 1
    common_solvents = sorted(
        [{"smiles": k, "count": v, "pct": round(100 * v / n)}
         for k, v in sol_count.items()],
        key=lambda x: -x["count"],
    )[:5]

    # Temperature
    temps: list[float] = []
    for h in hits:
        tc = h.conditions.get("temperature_c")
        if isinstance(tc, (int, float)):
            temps.append(float(tc))
        elif isinstance(tc, list) and len(tc) == 2:
            temps.append(float((tc[0] + tc[1]) / 2))
    temps_sorted = sorted(temps)
    temp_stat = None
    if temps_sorted:
        temp_stat = {
            "min": temps_sorted[0],
            "median": _pct(temps_sorted, 50),
            "max": temps_sorted[-1],
            "iqr_lo": _pct(temps_sorted, 25),
            "iqr_hi": _pct(temps_sorted, 75),
        }

    # Time
    times: list[float] = []
    for h in hits:
        tm = h.conditions.get("time_min")
        if isinstance(tm, (int, float)):
            times.append(float(tm))
        elif isinstance(tm, list) and len(tm) == 2:
            times.append(float((tm[0] + tm[1]) / 2))
    times_sorted = sorted(times)
    time_stat = None
    if times_sorted:
        time_stat = {
            "min": times_sorted[0],
            "median": _pct(times_sorted, 50),
            "max": times_sorted[-1],
            "iqr_lo": _pct(times_sorted, 25),
            "iqr_hi": _pct(times_sorted, 75),
        }

    # Catalysts / bases
    cats = [h.conditions.get("catalyst") for h in hits if h.conditions.get("catalyst")]
    bases = [h.conditions.get("base") for h in hits if h.conditions.get("base")]

    # Yield
    yields = sorted([h.yield_pct for h in hits if h.yield_pct is not None and h.yield_pct > 0])
    yield_range = None
    if yields:
        yield_range = [_pct(yields, 25), _pct(yields, 50), _pct(yields, 75)]

    # Top references
    refs = [h.reference for h in hits[:5] if h.reference]

    warnings = []
    if support == "weak":
        warnings.append(f"Only {n} precedent(s) found; treat suggestions as weakly supported.")
    if not temps_sorted:
        warnings.append("No temperature data in precedents; treat temperature as unverified.")

    return AggregatedConditions(
        n_precedents=n,
        support_level=support,
        reaction_types=list(dict.fromkeys(types))[:5],
        common_solvents=common_solvents,
        temperature_c=temp_stat,
        time_min=time_stat,
        common_catalysts=list(dict.fromkeys(cats))[:4],
        common_bases=list(dict.fromkeys(bases))[:4],
        yield_range=yield_range,
        top_references=refs,
        warnings=warnings,
    )
