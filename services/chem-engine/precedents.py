"""
Reaction Precedent Search — RDKit fingerprint-based similarity engine.

Searches TWO sources and merges results:
  1. reaction_precedents   — 88 curated reactions (hand-annotated, always present)
  2. reaction_fingerprints — production-scale fingerprint table populated by the
                             ETL pipeline (empty until run_pipeline.sh is executed)

Both tables are queried in parallel and merged by Tanimoto similarity score before
returning the top-k hits.  This allows the app to function at any dataset scale.

Similarity formula:  0.7 × product_Tanimoto + 0.3 × mean_reactant_Tanimoto
"""

import os
import hashlib
from dataclasses import dataclass, field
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
    mol = Chem.MolFromSmiles(smiles)
    if mol is None:
        return None
    return AllChem.GetMorganFingerprintAsBitVect(mol, radius, nBits=n_bits)


def fp_to_hex(fp: DataStructs.ExplicitBitVect) -> str:
    return fp.ToBitString()


def hex_to_fp(bits: str) -> Optional[DataStructs.ExplicitBitVect]:
    try:
        return DataStructs.CreateFromBitString(bits)
    except Exception:
        return None


def canonical_smiles(smiles: str) -> Optional[str]:
    mol = Chem.MolFromSmiles(smiles)
    return Chem.MolToSmiles(mol) if mol else None


def smiles_to_morgan_fp_hex(smiles: str | None) -> str | None:
    if not smiles:
        return None
    fp = morgan_fp(smiles)
    return fp_to_hex(fp) if fp else None


# ── DB: compute and store fingerprint ────────────────────────────────────────

def compute_and_store_fp(conn, row_id: str, product_smiles: str):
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


# ── Load fingerprints from curated table ─────────────────────────────────────

def _load_curated_fingerprints(conn) -> list[dict]:
    """Return curated reaction_precedents rows with decoded fp."""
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
        fp = hex_to_fp(row["product_fp"])
        if fp is None:
            continue
        row["_fp"] = fp
        row["_table"] = "curated"
        row["reactant_smiles"] = row.get("reactant_smiles") or []
        row["reagent_smiles"]  = row.get("reagent_smiles")  or []
        row["solvent_smiles"]  = row.get("solvent_smiles")  or []
        row["conditions"]      = row.get("conditions")      or {}
        result.append(row)
    return result


# ── Load fingerprints from production table ───────────────────────────────────

def _load_production_fingerprints(conn, limit: int = 50_000) -> list[dict]:
    """
    Return rows from reaction_fingerprints (production ETL) with decoded fp.
    Limits to `limit` rows to keep memory bounded; the table may have 1.9M rows.
    Ordered by id so results are deterministic.
    """
    with conn.cursor() as cur:
        cur.execute("""
            SELECT id, reaction_id, product_smiles, reactant_smiles,
                   product_fp, reaction_type, yield_pct, temperature,
                   solvent, source_name, reference
            FROM reaction_fingerprints
            WHERE product_fp IS NOT NULL
            ORDER BY id
            LIMIT %s
        """, (limit,))
        rows = cur.fetchall()

    result = []
    for row in rows:
        row = dict(row)
        fp = hex_to_fp(row["product_fp"])
        if fp is None:
            continue
        row["_fp"]      = fp
        row["_table"]   = "production"
        row["source"]   = row.get("source_name") or "tdc_uspto"
        row["tier"]     = 2
        row["notes"]    = None
        # Normalise to same shape as curated rows
        row["reactant_smiles"] = [row["reactant_smiles"]] if row.get("reactant_smiles") else []
        row["reagent_smiles"]  = []
        row["solvent_smiles"]  = [row["solvent"]] if row.get("solvent") else []
        row["conditions"]      = {
            "temperature_c": row.get("temperature"),
        }
        result.append(row)
    return result


# ── Combined fingerprint loader ───────────────────────────────────────────────

def load_all_fingerprints(conn, max_production: int = 50_000) -> list[dict]:
    """
    Merge curated + production fingerprints.  Curated rows take priority (appear
    first); production rows are appended up to max_production.
    """
    curated    = _load_curated_fingerprints(conn)
    production = _load_production_fingerprints(conn, limit=max_production)
    return curated + production


# ── In-memory fingerprint cache (loaded once at startup) ──────────────────────

import threading

_FP_CACHE_LOCK    = threading.Lock()
_CACHE_WARMING    = False                        # True while a warm is in progress
_CACHED_ROWS: list[dict] | None = None          # row metadata (no _fp key)
_CACHED_FPS:  list | None = None                # parallel list of RDKit FP objects
_CACHE_MAX_PRODUCTION = 100_000                 # load up to this many production rows


def _warm_cache(conn=None) -> None:
    """Load all fingerprints into module-level cache (idempotent, thread-safe)."""
    global _CACHED_ROWS, _CACHED_FPS, _CACHE_WARMING
    with _FP_CACHE_LOCK:
        if _CACHE_WARMING:
            return                          # another thread is already warming
        _CACHE_WARMING = True
    close_conn = conn is None
    if conn is None:
        conn = _get_conn()
    try:
        rows = load_all_fingerprints(conn, max_production=_CACHE_MAX_PRODUCTION)
        fps  = [r.pop("_fp") for r in rows]     # separate FP objects from metadata
        with _FP_CACHE_LOCK:
            _CACHED_ROWS = rows
            _CACHED_FPS  = fps
    finally:
        if close_conn:
            conn.close()
        with _FP_CACHE_LOCK:
            _CACHE_WARMING = False


def invalidate_fp_cache() -> None:
    """Force a cache refresh on the next search request."""
    global _CACHED_ROWS, _CACHED_FPS
    with _FP_CACHE_LOCK:
        _CACHED_ROWS = None
        _CACHED_FPS  = None


def _get_cached(conn=None):
    """Return (rows, fps), warming cache on first call or after invalidation."""
    if _CACHED_ROWS is None and not _CACHE_WARMING:
        _warm_cache(conn)
    return _CACHED_ROWS or [], _CACHED_FPS or []


# ── Similarity search ─────────────────────────────────────────────────────────

@dataclass
class PrecedentHit:
    id:              str
    source:          str
    reaction_type:   Optional[str]
    product_smiles:  str
    reactant_smiles: list
    reagent_smiles:  list
    solvent_smiles:  list
    conditions:      dict
    yield_pct:       Optional[float]
    reference:       Optional[str]
    tier:            int
    notes:           Optional[str]
    similarity:      float          # product Tanimoto (0–1)
    reactant_sim:    float = 0.0   # mean reactant Tanimoto (0–1)
    data_source:     str  = "curated"  # "curated" | "production"


def search_precedents(
    product_smiles:       Optional[str]       = None,
    reactant_smiles_list: Optional[list[str]] = None,
    top_k:                int                 = 10,
    min_similarity:       float               = 0.1,
    conn                                      = None,
    max_production_rows:  int                 = 50_000,
) -> list[PrecedentHit]:
    """
    Fast similarity search using an in-memory cache + BulkTanimotoSimilarity.
    Cache is warmed on first call (~30s); all subsequent calls are <1s.
    Similarity: 0.7 × product_Tanimoto + 0.3 × mean_reactant_Tanimoto
    """
    rows, fps = _get_cached(conn)
    if not rows:
        return []

    query_prod_fp   = morgan_fp(product_smiles) if product_smiles else None
    query_react_fps = [fp for smi in (reactant_smiles_list or [])
                       if (fp := morgan_fp(smi)) is not None]

    # ── Bulk product Tanimoto (C-accelerated, all rows in one call) ───────────
    if query_prod_fp is not None:
        prod_sims = DataStructs.BulkTanimotoSimilarity(query_prod_fp, fps)
    else:
        prod_sims = [0.0] * len(fps)

    hits: list[tuple[float, PrecedentHit]] = []

    for i, (row, prod_sim) in enumerate(zip(rows, prod_sims)):
        if prod_sim < min_similarity and not query_react_fps:
            continue

        # Reactant similarity — only for curated rows that carry reactant SMILES
        mean_react_sim = 0.0
        if query_react_fps and row.get("_table") == "curated":
            stored_react = row.get("reactant_smiles") or []
            stored_fps   = [fp for s in stored_react
                            if isinstance(s, str) and (fp := morgan_fp(s)) is not None]
            if stored_fps:
                react_sims = [
                    max(DataStructs.BulkTanimotoSimilarity(qfp, stored_fps), default=0.0)
                    for qfp in query_react_fps
                ]
                mean_react_sim = sum(react_sims) / len(react_sims)

        combined = (0.7 * prod_sim + 0.3 * mean_react_sim) if query_prod_fp \
            else mean_react_sim

        if combined < min_similarity:
            continue

        hit = PrecedentHit(
            id=row.get("id") or row.get("reaction_id", f"row_{i}"),
            source=row.get("source", "unknown"),
            reaction_type=row.get("reaction_type"),
            product_smiles=row.get("product_smiles", ""),
            reactant_smiles=row.get("reactant_smiles") or [],
            reagent_smiles=row.get("reagent_smiles")  or [],
            solvent_smiles=row.get("solvent_smiles")  or [],
            conditions=row.get("conditions") or {},
            yield_pct=row.get("yield_pct"),
            reference=row.get("reference"),
            tier=row.get("tier") or 2,
            notes=row.get("notes"),
            similarity=round(prod_sim, 4),
            reactant_sim=round(mean_react_sim, 4),
            data_source=row.get("_table", "curated"),
        )
        hits.append((combined, hit))

    hits.sort(key=lambda x: x[0], reverse=True)
    return [h for _, h in hits[:top_k]]


# ── Condition aggregation ─────────────────────────────────────────────────────

@dataclass
class AggregatedConditions:
    n_precedents:     int
    support_level:    str           # "strong" | "moderate" | "weak" | "no_support"
    n_curated:        int           = 0   # hits from curated table
    n_production:     int           = 0   # hits from production ETL table
    reaction_types:   list[str]     = field(default_factory=list)
    common_solvents:  list[dict]    = field(default_factory=list)
    temperature_c:    Optional[dict] = None
    time_min:         Optional[dict] = None
    common_catalysts: list[str]     = field(default_factory=list)
    common_bases:     list[str]     = field(default_factory=list)
    yield_range:      Optional[list[float]] = None   # [p25, median, p75]
    top_references:   list[str]     = field(default_factory=list)
    warnings:         list[str]     = field(default_factory=list)


def _pct(vals: list[float], p: float) -> float:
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

    n_curated    = sum(1 for h in hits if h.data_source == "curated")
    n_production = sum(1 for h in hits if h.data_source == "production")

    support = "strong" if n >= 8 else "moderate" if n >= 3 else "weak"

    types = [h.reaction_type for h in hits if h.reaction_type]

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

    temps: list[float] = []
    for h in hits:
        tc = h.conditions.get("temperature_c")
        if isinstance(tc, (int, float)):
            temps.append(float(tc))
        elif isinstance(tc, list) and len(tc) == 2:
            temps.append(float((tc[0] + tc[1]) / 2))
    temps_sorted = sorted(temps)
    temp_stat = {
        "min": temps_sorted[0], "median": _pct(temps_sorted, 50),
        "max": temps_sorted[-1], "iqr_lo": _pct(temps_sorted, 25),
        "iqr_hi": _pct(temps_sorted, 75),
    } if temps_sorted else None

    times: list[float] = []
    for h in hits:
        tm = h.conditions.get("time_min")
        if isinstance(tm, (int, float)):
            times.append(float(tm))
        elif isinstance(tm, list) and len(tm) == 2:
            times.append(float((tm[0] + tm[1]) / 2))
    times_sorted = sorted(times)
    time_stat = {
        "min": times_sorted[0], "median": _pct(times_sorted, 50),
        "max": times_sorted[-1], "iqr_lo": _pct(times_sorted, 25),
        "iqr_hi": _pct(times_sorted, 75),
    } if times_sorted else None

    cats  = [h.conditions.get("catalyst") for h in hits if h.conditions.get("catalyst")]
    bases = [h.conditions.get("base")     for h in hits if h.conditions.get("base")]

    yields = sorted([h.yield_pct for h in hits if h.yield_pct and h.yield_pct > 0])
    yield_range = [_pct(yields, 25), _pct(yields, 50), _pct(yields, 75)] if yields else None

    refs = [h.reference for h in hits[:5] if h.reference]

    warnings = []
    if support == "weak":
        warnings.append(f"Only {n} precedent(s) found; treat suggestions as weakly supported.")
    if not temps_sorted:
        warnings.append("No temperature data in precedents; treat temperature as unverified.")

    return AggregatedConditions(
        n_precedents=n,
        n_curated=n_curated,
        n_production=n_production,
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
