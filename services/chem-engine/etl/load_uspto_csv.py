"""
Direct loader for the Harvard Dataverse USPTO CSV (data/tdc_uspto/uspto_raw.csv).

The CSV has exactly two columns: reactant, product  (both with atom-map numbers).
This script:
  1. Reads the CSV in 50k-row chunks.
  2. Strips atom-map numbers with RDKit (Chem.MolToSmiles after mol load).
  3. Builds canonical reaction SMILES: reactant >> product.
  4. sha256-hashes the canonical rxn for dedup.
  5. Computes Morgan FP (radius=2, 2048-bit) for the first product fragment.
  6. Batch-inserts into clean_reactions + reaction_fingerprints via executemany.
  7. Logs progress and writes a chunk manifest for resumability.

Usage:
    python services/chem-engine/etl/load_uspto_csv.py [--limit N] [--chunk 50000]

Run time estimate:
    ~45–90 minutes for 1.9M rows (RDKit canonicalization is the bottleneck).
    Use --limit 10000 for a smoke test.
"""
import argparse
import csv
import hashlib
import logging
import os
import sys
import time
from pathlib import Path

import psycopg2
import psycopg2.extras
from rdkit import Chem, RDLogger
from rdkit.Chem import AllChem, DataStructs
from tqdm import tqdm

# Suppress RDKit atom-map warnings — expected for USPTO data with atom maps
RDLogger.DisableLog("rdApp.warning")
RDLogger.DisableLog("rdApp.error")

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s %(message)s",
    handlers=[logging.StreamHandler(sys.stdout)],
)
log = logging.getLogger(__name__)

CSV_PATH        = Path("data/tdc_uspto/uspto_raw.csv")
MANIFEST_PATH   = Path("data/tdc_uspto/load_manifest.txt")
PIPELINE_VER    = "1.0"
SOURCE_NAME     = "tdc_uspto"
DEFAULT_CHUNK   = 50_000


# ── Chemistry helpers ─────────────────────────────────────────────────────────

def strip_atom_map(smiles: str) -> str | None:
    """Remove atom-map numbers and return canonical SMILES, or None on failure."""
    mol = Chem.MolFromSmiles(smiles)
    if mol is None:
        return None
    # Clear atom map numbers
    for atom in mol.GetAtoms():
        atom.SetAtomMapNum(0)
    return Chem.MolToSmiles(mol, canonical=True)


def morgan_fp_hex(smiles: str) -> str | None:
    mol = Chem.MolFromSmiles(smiles)
    if mol is None:
        return None
    fp = AllChem.GetMorganFingerprintAsBitVect(mol, radius=2, nBits=2048)
    return fp.ToBitString()


def sha256(s: str) -> str:
    return hashlib.sha256(s.encode("utf-8")).hexdigest()


# ── DB helpers ────────────────────────────────────────────────────────────────

def get_conn():
    url = os.environ.get("DATABASE_URL")
    if not url:
        raise RuntimeError("DATABASE_URL not set")
    return psycopg2.connect(url)


CLEAN_COLS = [
    "reaction_id", "source_name", "source_record_id",
    "reaction_smiles", "reactants_smiles", "agents_smiles", "products_smiles",
    "canonical_reaction_smiles", "reaction_hash",
    "parsed_ok", "pipeline_version",
]

FP_COLS = [
    "id", "reaction_id",
    "product_smiles", "reactant_smiles",
    "product_fp", "reactant_fp",
    "source_name",
]

INSERT_CLEAN = f"""
    INSERT INTO clean_reactions ({','.join(CLEAN_COLS)})
    VALUES ({','.join(['%s'] * len(CLEAN_COLS))})
    ON CONFLICT (reaction_id) DO NOTHING
"""

INSERT_FP = f"""
    INSERT INTO reaction_fingerprints ({','.join(FP_COLS)})
    VALUES ({','.join(['%s'] * len(FP_COLS))})
    ON CONFLICT (id) DO NOTHING
"""


def flush(conn, clean_rows, fp_rows):
    with conn.cursor() as cur:
        if clean_rows:
            psycopg2.extras.execute_batch(cur, INSERT_CLEAN, clean_rows, page_size=5_000)
        if fp_rows:
            psycopg2.extras.execute_batch(cur, INSERT_FP, fp_rows, page_size=5_000)
    conn.commit()


# ── Manifest (resumable chunks) ───────────────────────────────────────────────

def load_manifest() -> set[str]:
    if not MANIFEST_PATH.exists():
        return set()
    return set(MANIFEST_PATH.read_text().split())


def mark_done(chunk_id: str):
    with open(MANIFEST_PATH, "a") as f:
        f.write(chunk_id + "\n")


# ── Main ──────────────────────────────────────────────────────────────────────

def main():
    parser = argparse.ArgumentParser(
        description="Load USPTO CSV into clean_reactions + reaction_fingerprints.",
    )
    parser.add_argument("--src", type=Path, default=CSV_PATH,
                        help="Path to uspto_raw.csv (default: data/tdc_uspto/uspto_raw.csv)")
    parser.add_argument("--limit", type=int, default=None,
                        help="Stop after N source rows (default: all)")
    parser.add_argument("--chunk", type=int, default=DEFAULT_CHUNK)
    parser.add_argument("--skip-indexes", action="store_true",
                        help="Skip index rebuild after load")
    args = parser.parse_args()

    # Allow --src override
    csv_path = args.src if args.src else CSV_PATH
    if not csv_path.exists():
        log.error("CSV not found: %s", csv_path)
        sys.exit(1)

    done_chunks = load_manifest()
    conn = get_conn()
    log.info("DB connection OK.  Resumable manifest: %d chunks done", len(done_chunks))

    t0 = time.time()
    rows_read    = 0
    rows_loaded  = 0
    rows_skipped = 0
    chunk_idx    = 0

    clean_rows: list[tuple] = []
    fp_rows:    list[tuple] = []

    with open(csv_path, newline="", encoding="utf-8") as f:
        reader = csv.DictReader(f)
        pbar = tqdm(reader, total=1_939_253, unit="rxn", desc="Loading USPTO",
                    dynamic_ncols=True)

        for row in pbar:
            rows_read += 1
            if args.limit and rows_read > args.limit:
                break

            # Determine which chunk this row belongs to
            current_chunk_id = f"chunk_{rows_read // args.chunk:05d}"

            # If this chunk is already done, skip its rows
            if current_chunk_id in done_chunks:
                rows_skipped += 1
                continue

            reactant_raw = (row.get("reactant") or "").strip()
            product_raw  = (row.get("product")  or "").strip()
            if not reactant_raw or not product_raw:
                continue

            # Canonicalize (strip atom maps)
            can_reactant = strip_atom_map(reactant_raw)
            can_product  = strip_atom_map(product_raw)

            if can_reactant is None or can_product is None:
                continue

            # Primary reactant (first fragment) and primary product
            primary_reactant = can_reactant.split(".")[0]
            primary_product  = can_product.split(".")[0]

            rxn_smiles = f"{can_reactant}>>{can_product}"
            rxn_hash   = sha256(rxn_smiles)

            prod_fp = morgan_fp_hex(primary_product)
            reac_fp = morgan_fp_hex(primary_reactant)

            fp_id = sha256(rxn_hash)

            clean_rows.append((
                rxn_hash, SOURCE_NAME, str(rows_read),
                rxn_smiles, can_reactant, None, can_product,
                rxn_smiles, rxn_hash,
                True, PIPELINE_VER,
            ))
            fp_rows.append((
                fp_id, rxn_hash,
                primary_product, primary_reactant,
                prod_fp, reac_fp,
                SOURCE_NAME,
            ))

            # Flush at chunk boundary
            if len(clean_rows) >= args.chunk:
                flush(conn, clean_rows, fp_rows)
                rows_loaded  += len(clean_rows)
                mark_done(current_chunk_id)
                clean_rows = []
                fp_rows    = []
                chunk_idx  += 1
                elapsed = time.time() - t0
                rate = rows_loaded / max(elapsed, 1)
                eta  = (1_939_253 - rows_read) / max(rate, 1)
                log.info(
                    "Chunk %d done | loaded=%d | rate=%.0f rxn/s | ETA %.0f min",
                    chunk_idx, rows_loaded, rate, eta / 60,
                )
                pbar.set_postfix(loaded=rows_loaded, rate=f"{rate:.0f}/s")

        # Final partial flush
        if clean_rows:
            flush(conn, clean_rows, fp_rows)
            rows_loaded += len(clean_rows)
            mark_done(f"chunk_{chunk_idx:05d}_final")

    log.info(
        "Load complete: %d rows read, %d loaded, %d skipped (already done), time=%.1f min",
        rows_read, rows_loaded, rows_skipped, (time.time() - t0) / 60,
    )

    if not args.skip_indexes:
        log.info("Building indexes on clean_reactions + reaction_fingerprints …")
        with conn.cursor() as cur:
            cur.execute("""
                CREATE INDEX IF NOT EXISTS idx_clean_reactions_hash
                    ON clean_reactions(reaction_hash);
                CREATE INDEX IF NOT EXISTS idx_clean_reactions_type
                    ON clean_reactions(reaction_type);
                CREATE INDEX IF NOT EXISTS idx_clean_reactions_source
                    ON clean_reactions(source_name);
                CREATE INDEX IF NOT EXISTS idx_rfp_source
                    ON reaction_fingerprints(source_name);
            """)
        conn.commit()
        log.info("Indexes built.")

    conn.close()
    log.info("Done. Query with POST /api/reactions/precedents")


if __name__ == "__main__":
    main()
