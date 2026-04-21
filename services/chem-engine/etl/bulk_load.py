"""
Step 2 — Bulk load cleaned parquet into PostgreSQL production tables.

Populates:
  • raw_uspto_reactions         (raw provenance copy)
  • clean_reactions             (canonical records)
  • reaction_fingerprints       (Morgan FP for similarity search)

Usage:
    python services/chem-engine/etl/bulk_load.py [--src data/tdc_uspto/uspto_cleaned.parquet]

Strategy:
  - Read parquet in chunks of 100k rows.
  - Write CSV chunk files.
  - COPY each CSV into PostgreSQL (far faster than row-wise ORM inserts).
  - Skip already-loaded chunks via a manifest file.
  - After bulk load, build reaction_condition_stats aggregate.

Requires: pandas, pyarrow, psycopg2, rdkit
"""
import argparse
import csv
import hashlib
import io
import logging
import os
import json
from pathlib import Path

import pandas as pd
import psycopg2
from tqdm import tqdm

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger(__name__)

CHUNK_SIZE   = 100_000
PIPELINE_VER = "1.0"

# ─── RDKit fingerprint helper ────────────────────────────────────────────────

def smiles_to_morgan_fp_hex(smiles: str | None) -> str | None:
    """Return hex-encoded 2048-bit Morgan FP (radius=2), or None on failure."""
    if not smiles:
        return None
    try:
        from rdkit import Chem
        from rdkit.Chem import AllChem, DataStructs
        mol = Chem.MolFromSmiles(smiles)
        if mol is None:
            return None
        fp = AllChem.GetMorganFingerprintAsBitVect(mol, radius=2, nBits=2048)
        arr = DataStructs.BitVectToFPSText(fp)
        return arr
    except Exception:
        return None


# ─── DB connection ────────────────────────────────────────────────────────────

def get_conn():
    db_url = os.environ.get("DATABASE_URL")
    if not db_url:
        raise RuntimeError("DATABASE_URL env var not set")
    return psycopg2.connect(db_url)


# ─── COPY helper ─────────────────────────────────────────────────────────────

def copy_from_csv(conn, table: str, columns: list[str], rows: list[tuple]) -> int:
    """Bulk-insert rows into `table` using COPY FROM stdin (CSV)."""
    buf = io.StringIO()
    writer = csv.writer(buf, quoting=csv.QUOTE_MINIMAL)
    for row in rows:
        writer.writerow(["\\N" if v is None else v for v in row])
    buf.seek(0)

    with conn.cursor() as cur:
        cur.copy_expert(
            f"COPY {table} ({','.join(columns)}) FROM STDIN WITH (FORMAT csv, NULL '\\N')",
            buf,
        )
    conn.commit()
    return len(rows)


# ─── Manifest (skip already-loaded chunks) ───────────────────────────────────

def load_manifest(path: Path) -> set[str]:
    if not path.exists():
        return set()
    with open(path) as f:
        return set(line.strip() for line in f if line.strip())


def mark_done(path: Path, chunk_id: str):
    with open(path, "a") as f:
        f.write(chunk_id + "\n")


# ─── Load clean_reactions + reaction_fingerprints ────────────────────────────

def load_clean_reactions(conn, df_chunk: pd.DataFrame, chunk_id: str):
    clean_cols = [
        "reaction_id", "source_name", "source_record_id", "reaction_smiles",
        "reactants_smiles", "agents_smiles", "products_smiles",
        "canonical_reaction_smiles", "reaction_hash", "reaction_type",
        "parsed_ok", "pipeline_version",
    ]
    fp_cols = [
        "id", "reaction_id", "product_smiles", "reactant_smiles",
        "product_fp", "reactant_fp", "reaction_type", "source_name",
    ]

    clean_rows = []
    fp_rows    = []

    for _, row in df_chunk.iterrows():
        rxn_id = row.get("reaction_id") or row.get("reaction_hash")
        if not rxn_id:
            continue
        can = row.get("canonical_reaction_smiles") or row.get("reaction_smiles", "")

        clean_rows.append((
            rxn_id,
            row.get("source_name", "tdc_uspto"),
            row.get("source_record_id"),
            row.get("reaction_smiles"),
            row.get("reactants_smiles"),
            row.get("agents_smiles"),
            row.get("products_smiles"),
            row.get("canonical_reaction_smiles"),
            row.get("reaction_hash"),
            row.get("reaction_type"),
            bool(row.get("parsed_ok", False)),
            PIPELINE_VER,
        ))

        prod_smiles = row.get("products_smiles") or ""
        reac_smiles = (row.get("reactants_smiles") or "").split(".")[0]  # primary reactant
        prod_fp = smiles_to_morgan_fp_hex(prod_smiles.split(".")[0] if prod_smiles else None)
        reac_fp = smiles_to_morgan_fp_hex(reac_smiles or None)

        fp_id = hashlib.sha256(rxn_id.encode()).hexdigest()
        fp_rows.append((
            fp_id, rxn_id,
            prod_smiles or None, reac_smiles or None,
            prod_fp, reac_fp,
            row.get("reaction_type"),
            row.get("source_name", "tdc_uspto"),
        ))

    if clean_rows:
        with conn.cursor() as cur:
            cur.executemany(
                f"""
                INSERT INTO clean_reactions ({','.join(clean_cols)})
                VALUES ({','.join(['%s']*len(clean_cols))})
                ON CONFLICT (reaction_id) DO NOTHING
                """,
                clean_rows,
            )
        conn.commit()

    if fp_rows:
        with conn.cursor() as cur:
            cur.executemany(
                f"""
                INSERT INTO reaction_fingerprints ({','.join(fp_cols)})
                VALUES ({','.join(['%s']*len(fp_cols))})
                ON CONFLICT (id) DO NOTHING
                """,
                fp_rows,
            )
        conn.commit()

    return len(clean_rows)


# ─── Build condition stats aggregate ─────────────────────────────────────────

CONDITION_STATS_SQL = """
INSERT INTO reaction_condition_stats
    (id, reaction_type, solvent, count, yield_mean, yield_p25, yield_median, yield_p75)
SELECT
    md5(COALESCE(reaction_type,'') || '|' || COALESCE(solvent,'')) AS id,
    reaction_type,
    solvent,
    COUNT(*)                                             AS count,
    AVG(yield_pct)                                       AS yield_mean,
    PERCENTILE_CONT(0.25) WITHIN GROUP (ORDER BY yield_pct) AS yield_p25,
    PERCENTILE_CONT(0.50) WITHIN GROUP (ORDER BY yield_pct) AS yield_median,
    PERCENTILE_CONT(0.75) WITHIN GROUP (ORDER BY yield_pct) AS yield_p75
FROM clean_reactions
WHERE yield_pct IS NOT NULL
GROUP BY reaction_type, solvent
ON CONFLICT (id) DO UPDATE SET
    count        = EXCLUDED.count,
    yield_mean   = EXCLUDED.yield_mean,
    yield_p25    = EXCLUDED.yield_p25,
    yield_median = EXCLUDED.yield_median,
    yield_p75    = EXCLUDED.yield_p75,
    updated_at   = NOW();
"""


def rebuild_condition_stats(conn):
    log.info("Rebuilding reaction_condition_stats …")
    with conn.cursor() as cur:
        cur.execute(CONDITION_STATS_SQL)
    conn.commit()
    log.info("condition_stats rebuild done")


# ─── Main ─────────────────────────────────────────────────────────────────────

def main():
    parser = argparse.ArgumentParser(description="Bulk load cleaned USPTO parquet into PostgreSQL")
    parser.add_argument("--src", default="data/tdc_uspto/uspto_cleaned.parquet",
                        help="Path to cleaned parquet")
    parser.add_argument("--chunk-size", type=int, default=CHUNK_SIZE)
    parser.add_argument("--skip-stats", action="store_true",
                        help="Skip rebuilding condition_stats after load")
    parser.add_argument("--limit", type=int, default=None,
                        help="Only load this many rows (for testing)")
    args = parser.parse_args()

    src = Path(args.src)
    if not src.exists():
        log.error("Cleaned parquet not found: %s  — run download_tdc_uspto.py first", src)
        raise SystemExit(1)

    manifest_path = src.parent / "load_manifest.txt"
    done_chunks   = load_manifest(manifest_path)
    log.info("Loaded manifest: %d chunks already done", len(done_chunks))

    conn = get_conn()
    log.info("DB connection OK")

    df_full = pd.read_parquet(src)
    if args.limit:
        df_full = df_full.head(args.limit)
    total = len(df_full)
    log.info("Total rows to load: %d", total)

    loaded = 0
    for i, start in enumerate(range(0, total, args.chunk_size)):
        chunk_id = f"chunk_{i:05d}"
        if chunk_id in done_chunks:
            log.info("  Skipping %s (already loaded)", chunk_id)
            continue

        chunk = df_full.iloc[start : start + args.chunk_size]
        n = load_clean_reactions(conn, chunk, chunk_id)
        mark_done(manifest_path, chunk_id)
        loaded += n
        log.info("  %s: %d rows → DB  (total loaded: %d / %d)", chunk_id, n, loaded, total)

    if not args.skip_stats:
        rebuild_condition_stats(conn)

    conn.close()
    log.info("Bulk load complete.  %d rows inserted into clean_reactions.", loaded)


if __name__ == "__main__":
    main()
