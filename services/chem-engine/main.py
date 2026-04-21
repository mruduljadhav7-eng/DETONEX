"""
MJ Labs Chemistry Engine — FastAPI microservice.

Provides RDKit-powered retrosynthesis and step validation
endpoints for the Node/Express orchestrator.
"""

import os
import json
import threading
import time
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from typing import Optional
from rdkit import Chem, RDLogger
from rdkit.Chem import Descriptors

# Suppress RDKit atom-map and valence warnings for bulk USPTO data.
# Explicit-valence messages come from malformed SMILES in the USPTO dataset;
# the load code always checks for None returns so these are safely ignored.
RDLogger.DisableLog("rdApp.warning")
RDLogger.DisableLog("rdApp.error")

from engine import retro_search, validate_step, canonical, is_commercial, ENGINE_VERSION
from precedents import invalidate_fp_cache, _warm_cache

from contextlib import asynccontextmanager

@asynccontextmanager
async def lifespan(application: FastAPI):
    threading.Thread(target=_warm_cache, daemon=True, name="fp-cache-warmer").start()
    yield

app = FastAPI(
    title="MJ Labs Chemistry Engine",
    version="1.0.0",
    docs_url="/docs",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


class RetroRequest(BaseModel):
    target_smiles: str = Field(..., description="SMILES of target molecule")
    target_name: Optional[str] = Field(None, description="Common name of target")
    max_depth: int = Field(3, ge=1, le=5, description="Max retro steps")
    max_routes: int = Field(5, ge=1, le=10, description="Max routes to return")


class ValidateRequest(BaseModel):
    reactant_smiles: list[str] = Field(..., description="SMILES of reactants")
    product_smiles: str = Field(..., description="SMILES of product")


class ResolveRequest(BaseModel):
    name: str = Field(..., description="Molecule name to resolve to SMILES")


@app.get("/health")
def health():
    return {"status": "ok", "engine": "rdkit", "version": ENGINE_VERSION}


@app.post("/retro")
def retro(req: RetroRequest):
    """
    Run retrosynthesis on a target SMILES.
    Returns candidate routes with scores, steps, and starting materials.
    """
    mol = Chem.MolFromSmiles(req.target_smiles)
    if not mol:
        raise HTTPException(400, f"Invalid SMILES: {req.target_smiles}")

    can = Chem.MolToSmiles(mol)
    mw = round(Descriptors.MolWt(mol), 2)
    formula = Chem.rdMolDescriptors.CalcMolFormula(mol)

    routes = retro_search(
        target_smiles=can,
        max_depth=req.max_depth,
        max_routes=req.max_routes,
    )

    return {
        "engine_version": ENGINE_VERSION,
        "target": {
            "smiles": can,
            "name": req.target_name,
            "molecular_formula": formula,
            "molecular_weight": mw,
        },
        "route_count": len(routes),
        "routes": [
            {
                "route_id": r.route_id,
                "total_steps": r.total_steps,
                "estimated_yield_pct": r.estimated_yield_pct,
                "score": r.score,
                "all_commercial": r.all_commercial,
                "starting_materials": r.starting_materials,
                "steps": [
                    {
                        "step_index": i + 1,
                        "template_id": s.template_id,
                        "template_name": s.template_name,
                        "category": s.category,
                        "product_smiles": s.product_smiles,
                        "precursor_smiles": s.precursor_smiles,
                        "typical_yield_pct": s.typical_yield_pct,
                        "conditions": s.conditions,
                        "reliability": s.reliability,
                    }
                    for i, s in enumerate(r.steps)
                ],
            }
            for r in routes
        ],
    }


@app.post("/validate")
def validate(req: ValidateRequest):
    """
    Validate a proposed reaction step for chemical plausibility.
    Checks atom balance, MW ratio, and substructure relationships.
    """
    result = validate_step(req.reactant_smiles, req.product_smiles)
    return result


@app.post("/resolve")
def resolve(req: ResolveRequest):
    """
    Attempt to resolve a compound name to canonical SMILES.
    Uses a built-in lookup of common compounds.
    Falls back to returning null if unknown.
    """
    name_lower = req.name.lower().strip()

    NAME_TO_SMILES = {
        "paracetamol": "CC(=O)Nc1ccc(O)cc1",
        "acetaminophen": "CC(=O)Nc1ccc(O)cc1",
        "aspirin": "CC(=O)Oc1ccccc1C(=O)O",
        "acetylsalicylic acid": "CC(=O)Oc1ccccc1C(=O)O",
        "ibuprofen": "CC(C)Cc1ccc(C(C)C(=O)O)cc1",
        "caffeine": "Cn1c(=O)c2c(ncn2C)n(C)c1=O",
        "benzocaine": "CCOC(=O)c1ccc(N)cc1",
        "lidocaine": "CCN(CC)CC(=O)Nc1c(C)cccc1C",
        "aniline": "Nc1ccccc1",
        "benzoic acid": "OC(=O)c1ccccc1",
        "salicylic acid": "OC(=O)c1ccccc1O",
        "phenol": "Oc1ccccc1",
        "toluene": "Cc1ccccc1",
        "acetone": "CC(=O)C",
        "ethanol": "CCO",
        "methanol": "CO",
        "acetic acid": "CC(=O)O",
        "nitrobenzene": "O=[N+]([O-])c1ccccc1",
        "p-aminophenol": "Nc1ccc(O)cc1",
        "4-aminophenol": "Nc1ccc(O)cc1",
        "vanillin": "O=Cc1ccc(O)c(OC)c1",
        "indigo": "O=C1/C(=C2\\Nc3ccccc3/C2=O)Nc2ccccc21",
        "methyl orange": "CN(C)c1ccc(/N=N/c2ccc(S(=O)(=O)O)cc2)cc1",
        "nylon-6,6 monomer (adipoyl chloride)": "ClC(=O)CCCCC(=O)Cl",
        "polystyrene monomer (styrene)": "C=Cc1ccccc1",
        "glyphosate": "OC(=O)CNCP(=O)(O)O",
        "citric acid": "OC(=O)CC(O)(CC(=O)O)C(=O)O",
        "acetanilide": "CC(=O)Nc1ccccc1",
        "p-nitrobenzoic acid": "OC(=O)c1ccc([N+](=O)[O-])cc1",
        "cinnamic acid": "OC(=O)/C=C/c1ccccc1",
        "biphenyl": "c1ccc(-c2ccccc2)cc1",
        "naphthalene": "c1ccc2ccccc2c1",
        "anthracene": "c1ccc2cc3ccccc3cc2c1",
        "pyridine": "c1ccncc1",
        "imidazole": "c1cnc[nH]1",
        "thiophene": "c1ccsc1",
        "furan": "c1ccoc1",
        "glycine": "NCC(=O)O",
        "alanine": "CC(N)C(=O)O",
        "glucose": "OC[C@H]1OC(O)[C@H](O)[C@@H](O)[C@@H]1O",
        "sucrose": "OC[C@H]1OC(O[C@@]2(CO)OC[C@@H](O)[C@@H]2O)[C@H](O)[C@@H](O)[C@@H]1O",
        "urea": "NC(=O)N",
        "formaldehyde": "C=O",
        "acetic anhydride": "CC(=O)OC(=O)C",
    }

    smiles = NAME_TO_SMILES.get(name_lower)
    if smiles:
        mol = Chem.MolFromSmiles(smiles)
        if mol:
            return {
                "name": req.name,
                "smiles": Chem.MolToSmiles(mol),
                "molecular_formula": Chem.rdMolDescriptors.CalcMolFormula(mol),
                "molecular_weight": round(Descriptors.MolWt(mol), 2),
                "resolved": True,
            }

    return {
        "name": req.name,
        "smiles": None,
        "resolved": False,
        "message": f"Could not resolve '{req.name}' to SMILES. Provide SMILES directly.",
    }


# ── Reaction Precedent endpoints ──────────────────────────────────────────────

from precedents import search_precedents, aggregate_conditions, canonical_smiles as _canonical
from dataclasses import asdict

class PrecedentSearchRequest(BaseModel):
    product_smiles:    Optional[str]       = Field(None, description="Target product SMILES")
    reactant_smiles:   list[str]           = Field(default_factory=list, description="Reactant SMILES")
    top_k:            int                  = Field(10, ge=1, le=50, description="Max results")
    min_similarity:   float               = Field(0.10, ge=0.0, le=1.0)


class ConditionsRequest(BaseModel):
    product_smiles:  Optional[str]  = Field(None)
    reactant_smiles: list[str]      = Field(default_factory=list)
    top_k:           int            = Field(15, ge=1, le=50)


@app.post("/precedents")
def find_precedents(req: PrecedentSearchRequest):
    """
    Find similar precedent reactions using Morgan fingerprint Tanimoto similarity.
    Returns top-k hits sorted by combined product + reactant similarity.
    """
    if not req.product_smiles and not req.reactant_smiles:
        raise HTTPException(400, "Provide at least product_smiles or reactant_smiles.")

    # Canonicalize inputs
    prod = _canonical(req.product_smiles) if req.product_smiles else None
    reacts = [s for s in [_canonical(r) for r in req.reactant_smiles] if s]

    try:
        hits = search_precedents(
            product_smiles=prod,
            reactant_smiles_list=reacts,
            top_k=req.top_k,
            min_similarity=req.min_similarity,
        )
    except Exception as exc:
        raise HTTPException(500, f"Precedent search failed: {exc}")

    return {
        "query": {"product_smiles": prod, "reactant_smiles": reacts},
        "n_hits": len(hits),
        "hits": [
            {
                "id": h.id,
                "source": h.source,
                "reaction_type": h.reaction_type,
                "product_smiles": h.product_smiles,
                "reactant_smiles": h.reactant_smiles,
                "reagent_smiles": h.reagent_smiles,
                "solvent_smiles": h.solvent_smiles,
                "conditions": h.conditions,
                "yield_pct": h.yield_pct,
                "reference": h.reference,
                "tier": h.tier,
                "notes": h.notes,
                "similarity": round(h.similarity, 4),
                "reactant_sim": round(h.reactant_sim, 4),
            }
            for h in hits
        ],
    }


@app.post("/conditions")
def suggest_conditions(req: ConditionsRequest):
    """
    Aggregate condition statistics across top-k similar precedents.
    Returns support level, common solvents, temperature range, yield range, etc.

    T008 enhancement: when support is weak / no_support and a reaction_type is
    identified, supplement with statistics from condition_ranges_by_type
    (populated by the build-search-tables pipeline from 1.9M USPTO reactions).
    """
    if not req.product_smiles and not req.reactant_smiles:
        raise HTTPException(400, "Provide at least product_smiles or reactant_smiles.")

    prod   = _canonical(req.product_smiles) if req.product_smiles else None
    reacts = [s for s in [_canonical(r) for r in req.reactant_smiles] if s]

    try:
        hits = search_precedents(product_smiles=prod, reactant_smiles_list=reacts, top_k=req.top_k)
        agg  = aggregate_conditions(hits)
    except Exception as exc:
        raise HTTPException(500, f"Condition aggregation failed: {exc}")

    result = asdict(agg)

    # ── T008: supplement with bulk condition_ranges_by_type when available ────
    if agg.support_level in ("weak", "no_support") and agg.reaction_types:
        try:
            import psycopg2
            db_url = os.environ.get("DATABASE_URL", "")
            conn   = psycopg2.connect(db_url)
            with conn.cursor() as cur:
                cur.execute("""
                    SELECT n_reactions,
                           temp_p25, temp_median, temp_p75,
                           yield_p25, yield_median, yield_p75
                    FROM   condition_ranges_by_type
                    WHERE  reaction_type = %s
                    LIMIT 1
                """, (agg.reaction_types[0],))
                row = cur.fetchone()
            conn.close()

            if row and row[0] and row[0] > 0:
                (n, tp25, tmed, tp75, yp25, ymed, yp75) = row
                # Fill temperature if missing; supplement if present
                if tp25 is not None and result.get("temperature_c") is None:
                    result["temperature_c"] = {
                        "min": None, "median": tmed, "max": None,
                        "iqr_lo": tp25, "iqr_hi": tp75,
                        "source": "bulk_stats", "n_reactions": n,
                    }
                elif tp25 is not None:
                    result["temperature_c"]["bulk_median"] = tmed
                    result["temperature_c"]["bulk_n"] = n

                # Fill yield if missing; supplement if present
                if yp25 is not None and result.get("yield_range") is None:
                    result["yield_range"] = [yp25, ymed, yp75]
                    result["yield_source"] = "bulk_stats"
                    result["yield_n"] = n

                result["bulk_stats_available"] = True
                result["bulk_n_reactions"] = n
        except Exception:
            pass  # DB not ready yet — silently fall back

    return result


# ── Admin: USPTO bulk loader (runs inside the engine process) ─────────────────
#
# Triggering POST /admin/load-uspto starts the 1.9M row load as a background
# thread within this FastAPI process.  The Chemistry Engine must stay running
# for the duration.  Use GET /admin/load-status to monitor progress.

_load_state: dict = {
    "status":    "idle",    # idle | running | done | error
    "rows_read": 0,
    "rows_loaded": 0,
    "chunks_done": 0,
    "rate_per_sec": 0,
    "eta_min": None,
    "error": None,
    "started_at": None,
    "finished_at": None,
}
_load_lock = threading.Lock()


def _run_load(chunk_size: int, limit: int | None):
    """Inner loader — runs inside a daemon thread."""
    import csv, hashlib, time as _time
    import psycopg2, psycopg2.extras
    from rdkit.Chem import AllChem

    _THIS_DIR     = os.path.dirname(os.path.abspath(__file__))
    _ROOT         = os.path.abspath(os.path.join(_THIS_DIR, "..", ".."))
    CSV_PATH      = os.path.join(_ROOT, "data", "tdc_uspto", "uspto_raw.csv")
    MANIFEST_PATH = os.path.join(_ROOT, "data", "tdc_uspto", "load_manifest.txt")
    PIPELINE_VER  = "1.0"
    SOURCE_NAME   = "tdc_uspto"

    def sha256(s): return hashlib.sha256(s.encode()).hexdigest()
    def strip_map(smi):
        mol = Chem.MolFromSmiles(smi)
        if not mol: return None
        for a in mol.GetAtoms(): a.SetAtomMapNum(0)
        return Chem.MolToSmiles(mol, canonical=True)
    def fp_hex(smi):
        mol = Chem.MolFromSmiles(smi)
        if not mol: return None
        fp = AllChem.GetMorganFingerprintAsBitVect(mol, radius=2, nBits=2048)
        return fp.ToBitString()

    # Load manifest
    done_chunks: set[str] = set()
    if os.path.exists(MANIFEST_PATH):
        done_chunks = set(open(MANIFEST_PATH).read().split())

    db_url = os.environ.get("DATABASE_URL", "")
    conn   = psycopg2.connect(db_url)

    CLEAN_COLS = ["reaction_id","source_name","source_record_id","reaction_smiles",
                  "reactants_smiles","agents_smiles","products_smiles",
                  "canonical_reaction_smiles","reaction_hash","parsed_ok","pipeline_version"]
    FP_COLS    = ["id","reaction_id","product_smiles","reactant_smiles",
                  "product_fp","reactant_fp","source_name"]

    INS_C = f"INSERT INTO clean_reactions ({','.join(CLEAN_COLS)}) VALUES ({','.join(['%s']*len(CLEAN_COLS))}) ON CONFLICT (reaction_id) DO NOTHING"
    INS_F = f"INSERT INTO reaction_fingerprints ({','.join(FP_COLS)}) VALUES ({','.join(['%s']*len(FP_COLS))}) ON CONFLICT (id) DO NOTHING"

    def flush(cr, fr):
        with conn.cursor() as cur:
            if cr: psycopg2.extras.execute_batch(cur, INS_C, cr, page_size=5000)
            if fr: psycopg2.extras.execute_batch(cur, INS_F, fr, page_size=5000)
        conn.commit()

    total       = 1_939_253
    rows_read   = 0
    rows_loaded = 0
    chunk_idx   = 0
    t0 = _time.time()
    cr, fr = [], []

    try:
        with open(CSV_PATH, newline="", encoding="utf-8") as f:
            reader = csv.DictReader(f)
            for row in reader:
                rows_read += 1
                if limit and rows_read > limit:
                    break

                cid = f"chunk_{rows_read // chunk_size:05d}"
                if cid in done_chunks:
                    continue

                rraw = (row.get("reactant") or "").strip()
                praw = (row.get("product")  or "").strip()
                if not rraw or not praw:
                    continue

                can_r = strip_map(rraw)
                can_p = strip_map(praw)
                if not can_r or not can_p:
                    continue

                pr = can_r.split(".")[0]
                pp = can_p.split(".")[0]
                rxn = f"{can_r}>>{can_p}"
                rxh = sha256(rxn)

                cr.append((rxh,SOURCE_NAME,str(rows_read),rxn,can_r,None,can_p,rxn,rxh,True,PIPELINE_VER))
                fr.append((sha256(rxh),rxh,pp,pr,fp_hex(pp),fp_hex(pr),SOURCE_NAME))

                if len(cr) >= chunk_size:
                    flush(cr, fr)
                    rows_loaded += len(cr)
                    done_chunks.add(cid)
                    with open(MANIFEST_PATH, "a") as mf:
                        mf.write(cid + "\n")
                    cr, fr = [], []
                    chunk_idx += 1
                    elapsed = _time.time() - t0
                    rate    = rows_loaded / max(elapsed, 1)
                    eta     = (total - rows_read) / max(rate, 1) / 60
                    with _load_lock:
                        _load_state.update({
                            "rows_read":   rows_read,
                            "rows_loaded": rows_loaded,
                            "chunks_done": chunk_idx,
                            "rate_per_sec": round(rate),
                            "eta_min": round(eta, 1),
                        })

        if cr:
            flush(cr, fr)
            rows_loaded += len(cr)
            chunk_idx += 1

        # Rebuild indexes
        with conn.cursor() as cur:
            cur.execute("""
                CREATE INDEX IF NOT EXISTS idx_clean_rxn_hash   ON clean_reactions(reaction_hash);
                CREATE INDEX IF NOT EXISTS idx_clean_rxn_type   ON clean_reactions(reaction_type);
                CREATE INDEX IF NOT EXISTS idx_clean_rxn_source ON clean_reactions(source_name);
                CREATE INDEX IF NOT EXISTS idx_rfp_source       ON reaction_fingerprints(source_name);
                CREATE INDEX IF NOT EXISTS idx_rfp_rxn_id       ON reaction_fingerprints(reaction_id);
            """)
        conn.commit()

        # Rebuild condition stats
        with conn.cursor() as cur:
            cur.execute("""
                INSERT INTO reaction_condition_stats
                    (id, reaction_type, solvent, count)
                SELECT md5(COALESCE(reaction_type,'') || '|' || COALESCE(solvent,'')),
                       reaction_type, solvent, COUNT(*)
                FROM clean_reactions
                GROUP BY reaction_type, solvent
                ON CONFLICT (id) DO UPDATE SET count=EXCLUDED.count, updated_at=NOW()
            """)
        conn.commit()

        with _load_lock:
            _load_state.update({
                "status": "done",
                "rows_read": rows_read,
                "rows_loaded": rows_loaded,
                "chunks_done": chunk_idx,
                "finished_at": _time.time(),
                "eta_min": 0,
            })

    except Exception as exc:
        with _load_lock:
            _load_state.update({"status": "error", "error": str(exc)})
        raise
    finally:
        conn.close()


class LoadRequest(BaseModel):
    chunk_size: int = Field(10_000, ge=1000, le=100_000)
    limit: Optional[int] = Field(None, description="Stop after N rows (None = all)")
    auto_classify: bool = Field(True, description="Run reaction classification after load")
    auto_build_search: bool = Field(True, description="Build search tables after classify")


@app.post("/admin/load-uspto")
def start_load(req: LoadRequest):
    """
    Start loading the 1.9M USPTO reactions into clean_reactions + reaction_fingerprints.
    The load runs in a background thread inside the Chemistry Engine process.
    Poll GET /admin/load-status for progress.
    After the raw load: optionally auto-triggers classify → build-search-tables.
    """
    with _load_lock:
        if _load_state["status"] == "running":
            return {"status": "already_running", "state": _load_state}
        _load_state.update({
            "status": "running", "rows_read": 0, "rows_loaded": 0,
            "chunks_done": 0, "rate_per_sec": 0, "eta_min": None,
            "error": None, "started_at": time.time(), "finished_at": None,
            "pipeline_step": "loading",
        })

    def _pipeline():
        _run_load(req.chunk_size, req.limit)
        if req.auto_classify and _load_state.get("status") == "done":
            with _load_lock:
                _load_state["pipeline_step"] = "classifying"
            _run_classify(batch=5_000, limit=None)
        if req.auto_build_search and _load_state.get("status") == "done":
            with _load_lock:
                _load_state["pipeline_step"] = "building_search_tables"
            _run_build_search()
        with _load_lock:
            _load_state["pipeline_step"] = "complete"

    t = threading.Thread(target=_pipeline, daemon=True)
    t.start()
    return {"status": "started", "chunk_size": req.chunk_size, "limit": req.limit,
            "auto_classify": req.auto_classify, "auto_build_search": req.auto_build_search}


_db_count_cache: dict = {"n": 0, "ts": 0.0}
_db_count_lock = threading.Lock()


def _get_db_count() -> int:
    """Return approximate clean_reactions row count; cached for 30s."""
    with _db_count_lock:
        if time.time() - _db_count_cache["ts"] > 30:
            try:
                import psycopg2
                conn = psycopg2.connect(os.environ.get("DATABASE_URL", ""))
                with conn.cursor() as cur:
                    cur.execute("SELECT reltuples::bigint FROM pg_class WHERE relname='clean_reactions'")
                    n = cur.fetchone()[0] or 0
                conn.close()
                _db_count_cache["n"] = int(n)
                _db_count_cache["ts"] = time.time()
            except Exception:
                pass
    return _db_count_cache["n"]


@app.get("/admin/load-status")
def load_status():
    """Return current status of the USPTO load background job + pipeline step."""
    with _load_lock:
        state = dict(_load_state)
    if state.get("started_at"):
        elapsed = (state.get("finished_at") or time.time()) - state["started_at"]
        state["elapsed_min"] = round(elapsed / 60, 1)
    # Merge classify + search-table states
    with _classify_lock:
        state["classify"] = dict(_classify_state)
    with _build_lock:
        state["build_search"] = dict(_build_state)
    # Add live DB row count for progress display
    state["db_count"] = _get_db_count()
    return state


# ── Admin: reaction classification ────────────────────────────────────────────

_classify_state: dict = {
    "status": "idle",   # idle | running | done | error
    "rows_processed": 0,
    "rows_classified": 0,
    "error": None,
    "started_at": None,
    "finished_at": None,
}
_classify_lock = threading.Lock()


def _run_classify(batch: int = 5_000, limit: int | None = None):
    """Classify clean_reactions.reaction_type using SMARTS rules (runs in-process)."""
    import psycopg2
    from etl.classify_reactions import _compile_rules, classify, FETCH_SQL, UPDATE_SQL

    with _classify_lock:
        _classify_state.update({
            "status": "running", "rows_processed": 0, "rows_classified": 0,
            "error": None, "started_at": time.time(), "finished_at": None,
        })

    try:
        _compile_rules()
        db_url = os.environ.get("DATABASE_URL", "")
        conn = psycopg2.connect(db_url)
        total_processed = 0
        total_classified = 0
        offset = 0
        cap = limit or 10_000_000

        while total_processed < cap:
            with conn.cursor() as cur:
                cur.execute(FETCH_SQL, (min(batch, cap - total_processed), offset))
                rows = cur.fetchall()
            if not rows:
                break

            updates = []
            for (rxn_id, products, reactants) in rows:
                rtype = classify(products, reactants)
                if rtype:
                    updates.append((rtype, rxn_id))

            if updates:
                with conn.cursor() as cur:
                    cur.executemany(UPDATE_SQL, updates)
                conn.commit()

            total_processed  += len(rows)
            total_classified += len(updates)
            offset           += len(rows)

            with _classify_lock:
                _classify_state.update({
                    "rows_processed":  total_processed,
                    "rows_classified": total_classified,
                })

        conn.close()
        with _classify_lock:
            _classify_state.update({
                "status": "done",
                "rows_processed":  total_processed,
                "rows_classified": total_classified,
                "finished_at": time.time(),
            })

    except Exception as exc:
        with _classify_lock:
            _classify_state.update({"status": "error", "error": str(exc)})
        raise


@app.post("/admin/classify")
def start_classify(batch: int = 5_000, limit: Optional[int] = None):
    """Classify reaction types for all unclassified clean_reactions rows."""
    with _classify_lock:
        if _classify_state["status"] == "running":
            return {"status": "already_running"}
    t = threading.Thread(target=_run_classify, args=(batch, limit), daemon=True)
    t.start()
    return {"status": "started", "batch": batch, "limit": limit}


@app.get("/admin/classify-status")
def classify_status():
    with _classify_lock:
        state = dict(_classify_state)
    if state.get("started_at"):
        elapsed = (state.get("finished_at") or time.time()) - state["started_at"]
        state["elapsed_min"] = round(elapsed / 60, 1)
    return state


# ── Admin: build search tables ────────────────────────────────────────────────

_build_state: dict = {
    "status": "idle",   # idle | running | done | error
    "step": None,
    "error": None,
    "started_at": None,
    "finished_at": None,
}
_build_lock = threading.Lock()


def _run_build_search():
    """Build derivative search tables: precedent_by_product, condition_ranges_by_type, etc."""
    import psycopg2

    with _build_lock:
        _build_state.update({
            "status": "running", "step": "starting",
            "error": None, "started_at": time.time(), "finished_at": None,
        })

    _THIS_DIR = os.path.dirname(os.path.abspath(__file__))
    SCRIPT    = os.path.join(_THIS_DIR, "etl", "build_search_tables.py")

    POPULATE_STEPS = [
        ("precedent_by_product", """
            INSERT INTO precedent_by_product
                (product_smiles, reaction_type, reaction_count, yield_median, temp_median, example_rxn_id)
            SELECT
                products_smiles,
                (array_agg(reaction_type ORDER BY reaction_type))[1],
                COUNT(*),
                PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY yield_pct),
                PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY temperature),
                (array_agg(reaction_id ORDER BY reaction_id))[1]
            FROM clean_reactions
            WHERE products_smiles IS NOT NULL
            GROUP BY products_smiles
            ON CONFLICT (product_smiles) DO UPDATE SET
                reaction_type  = EXCLUDED.reaction_type,
                reaction_count = EXCLUDED.reaction_count,
                yield_median   = EXCLUDED.yield_median,
                temp_median    = EXCLUDED.temp_median,
                example_rxn_id = EXCLUDED.example_rxn_id,
                updated_at     = NOW()
        """),
        ("condition_ranges_by_type", """
            INSERT INTO condition_ranges_by_type
                (reaction_type, n_reactions,
                 temp_p10, temp_p25, temp_median, temp_p75, temp_p90,
                 time_p25_min, time_median_min, time_p75_min,
                 yield_p25, yield_median, yield_p75)
            SELECT
                COALESCE(reaction_type, 'unknown'),
                COUNT(*),
                PERCENTILE_CONT(0.10) WITHIN GROUP (ORDER BY temperature),
                PERCENTILE_CONT(0.25) WITHIN GROUP (ORDER BY temperature),
                PERCENTILE_CONT(0.50) WITHIN GROUP (ORDER BY temperature),
                PERCENTILE_CONT(0.75) WITHIN GROUP (ORDER BY temperature),
                PERCENTILE_CONT(0.90) WITHIN GROUP (ORDER BY temperature),
                NULL, NULL, NULL,
                PERCENTILE_CONT(0.25) WITHIN GROUP (ORDER BY yield_pct),
                PERCENTILE_CONT(0.50) WITHIN GROUP (ORDER BY yield_pct),
                PERCENTILE_CONT(0.75) WITHIN GROUP (ORDER BY yield_pct)
            FROM clean_reactions
            WHERE reaction_type IS NOT NULL
            GROUP BY reaction_type
            ON CONFLICT (reaction_type) DO UPDATE SET
                n_reactions  = EXCLUDED.n_reactions,
                temp_p10     = EXCLUDED.temp_p10,
                temp_p25     = EXCLUDED.temp_p25,
                temp_median  = EXCLUDED.temp_median,
                temp_p75     = EXCLUDED.temp_p75,
                temp_p90     = EXCLUDED.temp_p90,
                yield_p25    = EXCLUDED.yield_p25,
                yield_median = EXCLUDED.yield_median,
                yield_p75    = EXCLUDED.yield_p75,
                updated_at   = NOW()
        """),
        ("common_reagents_by_type", """
            INSERT INTO common_reagents_by_type (id, reaction_type, role, name, occurrence, pct_of_type)
            SELECT
                md5(COALESCE(cs.reaction_type,'') || '|solvent|' || COALESCE(cs.solvent,'')),
                cs.reaction_type, 'solvent', cs.solvent, cs.count,
                ROUND(100.0 * cs.count /
                    NULLIF(SUM(cs.count) OVER (PARTITION BY cs.reaction_type), 0), 1)
            FROM reaction_condition_stats cs
            WHERE cs.solvent IS NOT NULL AND cs.count > 0
            ON CONFLICT (id) DO UPDATE SET
                occurrence  = EXCLUDED.occurrence,
                pct_of_type = EXCLUDED.pct_of_type,
                updated_at  = NOW()
        """),
    ]

    try:
        db_url = os.environ.get("DATABASE_URL", "")
        conn = psycopg2.connect(db_url)

        for (step_name, sql) in POPULATE_STEPS:
            with _build_lock:
                _build_state["step"] = step_name
            with conn.cursor() as cur:
                cur.execute(sql)
            conn.commit()

        conn.close()
        with _build_lock:
            _build_state.update({
                "status": "done", "step": "complete", "finished_at": time.time(),
            })
        invalidate_fp_cache()
        threading.Thread(target=_warm_cache, daemon=True, name="fp-cache-refresh").start()

    except Exception as exc:
        with _build_lock:
            _build_state.update({"status": "error", "error": str(exc)})
        raise


@app.post("/admin/build-search-tables")
def start_build_search():
    """Build derivative search tables from classified clean_reactions."""
    with _build_lock:
        if _build_state["status"] == "running":
            return {"status": "already_running"}
    t = threading.Thread(target=_run_build_search, daemon=True)
    t.start()
    return {"status": "started"}


@app.get("/admin/build-search-tables-status")
def build_search_status():
    with _build_lock:
        state = dict(_build_state)
    if state.get("started_at"):
        elapsed = (state.get("finished_at") or time.time()) - state["started_at"]
        state["elapsed_min"] = round(elapsed / 60, 1)
    return state


@app.get("/admin/cache-status")
def cache_status():
    """Report in-memory fingerprint cache size and warming status."""
    from precedents import _CACHED_ROWS, _CACHE_WARMING
    n = len(_CACHED_ROWS) if _CACHED_ROWS else 0
    return {
        "cached_rows": n,
        "warming": _CACHE_WARMING,
        "ready": n > 0 and not _CACHE_WARMING,
    }


@app.post("/admin/warm-cache")
def warm_cache_endpoint():
    """Manually trigger a fingerprint cache refresh."""
    threading.Thread(target=_warm_cache, daemon=True, name="fp-cache-manual").start()
    return {"status": "warming_started"}


if __name__ == "__main__":
    import uvicorn
    port = int(os.environ.get("CHEM_ENGINE_PORT", "8090"))
    uvicorn.run(app, host="0.0.0.0", port=port)
