"""
Step 3 (optional) — Extract and normalize ORD (Open Reaction Database) parquet files.

ORDerly converts ORD proto files → parquet → clean benchmark CSVs.
This script reads the orderly-extracted parquet files and normalizes them
into the same schema used by bulk_load.py so they can be merged with the
TDC USPTO dataset.

Prerequisites (run once before this script):
    # Install ORDerly (requires Python ≥ 3.10)
    pip install orderly

    # Clone ORD repository with Git LFS
    git lfs install
    git clone https://github.com/Open-Reaction-Database/ord-data.git data/ord
    git -C data/ord lfs pull

    # Extract ORD files to parquet
    python -m orderly.extract \
        --input_path="data/ord/" \
        --output_path="data/orderly/"

    # Clean for retrosynthesis
    python -m orderly.clean \
        --output_path="data/orderly_benchmarks/orderly_retro.parquet" \
        --ord_extraction_path="data/orderly/uspto/extracted_ords" \
        --molecules_to_remove_path="data/orderly/uspto/all_molecule_names.csv" \
        --min_frequency_of_occurrence=0 \
        --map_rare_molecules_to_other=False \
        --num_product=1 --num_reactant=2 --num_solv=-1 --num_agent=-1 \
        --num_cat=0 --num_reag=0 \
        --consistent_yield=False --scramble=True \
        --train_size=0.9 \
        --remove_reactions_with_no_reactants=True \
        --remove_reactions_with_no_products=True

Usage:
    python services/chem-engine/etl/extract_ord.py [--orderly-dir data/orderly_benchmarks]
"""
import argparse
import hashlib
import logging
import os
import sys
from pathlib import Path

import pandas as pd

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger(__name__)

PIPELINE_VERSION = "1.0"


def sha256(s: str) -> str:
    return hashlib.sha256(s.encode("utf-8")).hexdigest()


def canonicalize(rxn_smiles: str):
    try:
        from rdkit.Chem import rdChemReactions
        rxn = rdChemReactions.ReactionFromSmarts(rxn_smiles, useSmiles=True)
        if rxn is None:
            return None, None
        can = rdChemReactions.ReactionToSmiles(rxn)
        return can, sha256(can)
    except Exception:
        return None, None


def split_rxn(rxn_smiles: str):
    parts = str(rxn_smiles).split(">")
    if len(parts) != 3:
        return None, None, None
    return parts[0] or None, parts[1] or None, parts[2] or None


def process_orderly_parquet(parquet_path: Path, out_dir: Path) -> Path:
    """
    Read an ORDerly-cleaned parquet and normalize it into the MJ Labs clean_reactions schema.
    ORDerly columns vary by clean profile; this function handles orderly_retro layout.
    """
    out_path = out_dir / f"ord_{parquet_path.stem}_normalized.parquet"
    if out_path.exists():
        log.info("Normalized parquet already exists: %s", out_path)
        return out_path

    df = pd.read_parquet(parquet_path)
    log.info("Read %d rows from %s  cols=%s", len(df), parquet_path.name, list(df.columns)[:8])

    # ORDerly column names vary between profiles; detect what's available
    rxn_col     = next((c for c in ["rxn", "reaction_smiles", "rxn_smiles"] if c in df.columns), None)
    prod_col    = next((c for c in ["products", "product_0", "products_0"] if c in df.columns), None)
    reac_cols   = [c for c in df.columns if c.startswith("reactant_")]
    solv_cols   = [c for c in df.columns if c.startswith("solvent_")]
    yield_col   = next((c for c in ["yield", "yield_0"] if c in df.columns), None)
    temp_col    = next((c for c in ["temperature", "temp_c"] if c in df.columns), None)

    rows = []
    for idx, row in df.iterrows():
        if rxn_col:
            rxn_smiles = str(row[rxn_col] or "").strip()
        else:
            reactants = ".".join(str(row[c]) for c in reac_cols if pd.notna(row.get(c)))
            products  = str(row[prod_col] or "") if prod_col else ""
            rxn_smiles = f"{reactants}>>{products}" if reactants and products else ""

        if not rxn_smiles:
            continue

        reactants, agents, products = split_rxn(rxn_smiles)
        can, rxn_hash = canonicalize(rxn_smiles)
        if not can:
            continue

        solvent = ".".join(
            str(row[c]) for c in solv_cols if pd.notna(row.get(c)) and row.get(c)
        ) or None
        yield_pct = float(row[yield_col]) * 100 if yield_col and pd.notna(row.get(yield_col)) else None
        temperature = float(row[temp_col]) if temp_col and pd.notna(row.get(temp_col)) else None

        rows.append({
            "reaction_id":              rxn_hash,
            "source_name":              "ord",
            "source_record_id":         str(idx),
            "reaction_smiles":          rxn_smiles,
            "reactants_smiles":         reactants,
            "agents_smiles":            agents,
            "products_smiles":          products,
            "canonical_reaction_smiles": can,
            "reaction_hash":            rxn_hash,
            "reaction_type":            None,
            "parsed_ok":                True,
            "yield_pct":                yield_pct,
            "temperature":              temperature,
            "solvent":                  solvent,
            "pipeline_version":         PIPELINE_VERSION,
        })

    out_df = pd.DataFrame(rows)
    out_dir.mkdir(parents=True, exist_ok=True)
    out_df.to_parquet(out_path, index=False)
    log.info("Normalized %d rows → %s", len(out_df), out_path)
    return out_path


def register_ord_manifest(parquet_path: Path, normalized_rows: int):
    """Insert/update ord file provenance into raw_ord_parquet_manifest."""
    import psycopg2
    db_url = os.environ.get("DATABASE_URL")
    if not db_url:
        log.warning("DATABASE_URL not set — skipping manifest registration")
        return
    file_hash = sha256(str(parquet_path) + str(parquet_path.stat().st_mtime))
    try:
        conn = psycopg2.connect(db_url)
        with conn.cursor() as cur:
            cur.execute("""
                INSERT INTO raw_ord_parquet_manifest
                    (id, file_path, file_name, row_count, extracted_rows, status, extracted_at)
                VALUES (%s, %s, %s, %s, %s, 'extracted', NOW())
                ON CONFLICT (id) DO UPDATE SET
                    extracted_rows = EXCLUDED.extracted_rows,
                    status = 'extracted',
                    extracted_at = NOW()
            """, (file_hash, str(parquet_path), parquet_path.name, normalized_rows, normalized_rows))
        conn.commit()
        conn.close()
        log.info("Manifest updated for %s", parquet_path.name)
    except Exception as e:
        log.warning("Manifest registration failed: %s", e)


def main():
    parser = argparse.ArgumentParser(description="Extract and normalize ORDerly parquet files")
    parser.add_argument("--orderly-dir", default="data/orderly_benchmarks",
                        help="Directory containing ORDerly-cleaned parquet files")
    parser.add_argument("--out", default="data/ord_normalized",
                        help="Output directory for normalized parquet")
    args = parser.parse_args()

    orderly_dir = Path(args.orderly_dir)
    out_dir     = Path(args.out)

    if not orderly_dir.exists():
        log.error(
            "ORDerly directory not found: %s\n"
            "Follow the setup instructions at the top of this file to download and extract ORD data.",
            orderly_dir,
        )
        sys.exit(1)

    parquet_files = list(orderly_dir.glob("*.parquet"))
    if not parquet_files:
        log.error("No parquet files found in %s", orderly_dir)
        sys.exit(1)

    log.info("Found %d parquet files to process", len(parquet_files))
    for pf in parquet_files:
        norm = process_orderly_parquet(pf, out_dir)
        df   = pd.read_parquet(norm)
        register_ord_manifest(pf, len(df))

    log.info(
        "ORD extraction done.  Next: run bulk_load.py pointing at %s/*.parquet",
        out_dir,
    )


if __name__ == "__main__":
    main()
