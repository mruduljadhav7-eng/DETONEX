"""
Step 1 — Download the TDC USPTO reaction dataset and save raw parquet.

Usage:
    python services/chem-engine/etl/download_tdc_uspto.py [--out data/tdc_uspto]

Requires: PyTDC, pandas, pyarrow
"""
import argparse
import hashlib
import logging
import sys
from pathlib import Path

import pandas as pd

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger(__name__)

PIPELINE_VERSION = "1.0"


def sha256(s: str) -> str:
    return hashlib.sha256(s.encode("utf-8")).hexdigest()


def download_tdc_uspto(out_dir: Path) -> Path:
    """Download USPTO from TDC and save raw parquet. Returns path to saved file."""
    out_dir.mkdir(parents=True, exist_ok=True)
    raw_path = out_dir / "uspto_raw.parquet"

    if raw_path.exists():
        log.info("Raw parquet already exists at %s — skipping download", raw_path)
        return raw_path

    log.info("Importing TDC Reaction loader …")
    try:
        from tdc.generation import Reaction
    except ImportError:
        log.error("PyTDC not installed.  Run: pip install PyTDC")
        sys.exit(1)

    log.info("Downloading USPTO dataset from TDC (1.9M reactions, may take a few minutes) …")
    data = Reaction(name="USPTO")
    df = data.get_data()

    log.info("Downloaded %d rows.  Columns: %s", len(df), list(df.columns))
    df.to_parquet(raw_path, index=False)
    log.info("Saved raw parquet → %s  (%s rows)", raw_path, len(df))
    return raw_path


def normalize_reactions(raw_path: Path, out_dir: Path, chunk_size: int = 50_000) -> Path:
    """
    Canonicalize reaction SMILES with RDKit, compute sha256 hashes, split into
    reactants / agents / products, and save a cleaned parquet.

    Runs in chunks to keep memory bounded.  Malformed reactions are recorded in
    a separate reject parquet for inspection.
    """
    cleaned_path = out_dir / "uspto_cleaned.parquet"
    reject_path  = out_dir / "uspto_rejects.parquet"

    if cleaned_path.exists():
        log.info("Cleaned parquet already exists at %s — skipping normalize", cleaned_path)
        return cleaned_path

    from rdkit.Chem import rdChemReactions

    def canonicalize(rxn_smiles: str):
        try:
            rxn = rdChemReactions.ReactionFromSmarts(rxn_smiles, useSmiles=True)
            if rxn is None:
                return None, None
            can = rdChemReactions.ReactionToSmiles(rxn)
            h   = sha256(can)
            return can, h
        except Exception:
            return None, None

    def split_rxn(rxn_smiles: str):
        parts = str(rxn_smiles).split(">")
        if len(parts) != 3:
            return None, None, None
        return parts[0] or None, parts[1] or None, parts[2] or None

    log.info("Reading raw parquet …")
    df_raw = pd.read_parquet(raw_path)

    rxn_col = next(
        (c for c in ["reaction", "reaction_smiles", "rxn_smiles"] if c in df_raw.columns),
        df_raw.columns[0],
    )
    log.info("Using reaction column: %s", rxn_col)

    good_rows, reject_rows = [], []
    total = len(df_raw)

    for start in range(0, total, chunk_size):
        chunk = df_raw.iloc[start : start + chunk_size]
        log.info("  Normalizing rows %d–%d / %d …", start, min(start + chunk_size, total), total)
        for idx, row in chunk.iterrows():
            rxn_smiles = str(getattr(row, rxn_col, "") or "").strip()
            if not rxn_smiles:
                reject_rows.append({"source_record_id": str(idx), "reason": "empty_smiles"})
                continue

            reactants, agents, products = split_rxn(rxn_smiles)
            can, rxn_hash = canonicalize(rxn_smiles)

            record = {
                "source_name":               "tdc_uspto",
                "source_record_id":          str(idx),
                "reaction_smiles":           rxn_smiles,
                "reactants_smiles":          reactants,
                "agents_smiles":             agents,
                "products_smiles":           products,
                "canonical_reaction_smiles": can,
                "reaction_hash":             rxn_hash,
                "reaction_type":             None,
                "parsed_ok":                 can is not None,
                "pipeline_version":          PIPELINE_VERSION,
            }
            if can is None:
                reject_rows.append({**record, "reason": "rdkit_parse_fail"})
            else:
                record["reaction_id"] = rxn_hash
                good_rows.append(record)

    clean_df  = pd.DataFrame(good_rows)
    reject_df = pd.DataFrame(reject_rows)

    clean_df.to_parquet(cleaned_path, index=False)
    reject_df.to_parquet(reject_path,  index=False)

    log.info(
        "Normalize complete: %d clean, %d rejects (%.1f%% parse rate)",
        len(clean_df), len(reject_df),
        100 * len(clean_df) / max(1, total),
    )
    return cleaned_path


def main():
    parser = argparse.ArgumentParser(description="Download and normalize TDC USPTO dataset")
    parser.add_argument("--out", default="data/tdc_uspto", help="Output directory")
    parser.add_argument("--chunk-size", type=int, default=50_000, help="Rows per processing chunk")
    parser.add_argument("--normalize-only", action="store_true",
                        help="Skip download, only normalize existing raw parquet")
    args = parser.parse_args()

    out_dir = Path(args.out)

    if args.normalize_only:
        raw_path = out_dir / "uspto_raw.parquet"
        if not raw_path.exists():
            log.error("Raw parquet not found at %s", raw_path)
            sys.exit(1)
    else:
        raw_path = download_tdc_uspto(out_dir)

    normalize_reactions(raw_path, out_dir, chunk_size=args.chunk_size)
    log.info("Done.  Next step: python services/chem-engine/etl/bulk_load.py")


if __name__ == "__main__":
    main()
