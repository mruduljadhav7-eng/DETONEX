# MJ Labs — Reaction Precedent Database Ingestion Pipeline

## Overview

This directory contains the end-to-end ETL pipeline for ingesting large-scale
open reaction datasets (TDC USPTO, ORD) into the MJ Labs PostgreSQL database,
enabling production-quality condition suggestions, route support scoring, and
similarity search across millions of precedent reactions.

## Database Architecture

```
raw_uspto_reactions          Raw reaction strings, no processing
raw_ord_parquet_manifest     ORD file provenance + extraction status
        │
        ▼
clean_reactions              Canonical, deduplicated records
reaction_components          Per-role explosion (reactant/product/agent/solvent)
reaction_templates           Extracted SMARTS transformation hashes
        │
        ▼
reaction_condition_stats     Per-(type, solvent) condition priors
reaction_fingerprints        Morgan FP index for fast similarity search
        │
        ▼
reaction_precedents          88 curated fallback records (always present)
```

The app queries `reaction_fingerprints` + `reaction_precedents` together so it
works at any dataset scale — with 88 curated rows before ETL, or 1.9M rows after.

## Quick Start

### Smoke test (10k rows, ~5 minutes)

```bash
bash services/chem-engine/etl/run_pipeline.sh --test
```

### Full TDC USPTO ingestion (1.9M rows, ~2–4 hours)

```bash
bash services/chem-engine/etl/run_pipeline.sh
```

### With ORD data (optional, requires additional setup — see below)

```bash
bash services/chem-engine/etl/run_pipeline.sh --ord-dir data/orderly_benchmarks
```

## Script Reference

| Script | Purpose |
|--------|---------|
| `run_pipeline.sh` | Master orchestrator — runs all stages with checkpoints |
| `download_tdc_uspto.py` | Stage 1: Download TDC USPTO → raw parquet; normalize with RDKit |
| `bulk_load.py` | Stage 2: COPY cleaned parquet into PostgreSQL in 100k-row chunks |
| `extract_ord.py` | Stage 3 (optional): Normalize ORDerly parquet → MJ Labs schema |
| `classify_reactions.py` | Stage 4: Assign reaction_type using SMARTS rules |

## ORD Setup (Optional)

ORDerly converts ORD protocol buffer files to parquet. It requires Python ≥ 3.10
and a Git LFS clone of the ORD repository (~50 GB).

```bash
# 1. Install ORDerly
pip install orderly

# 2. Clone ORD with Git LFS (~50 GB — only do this if you have storage)
git lfs install
git clone https://github.com/Open-Reaction-Database/ord-data.git data/ord
git -C data/ord lfs pull

# 3. Extract ORD files → parquet (one file per ORD proto)
python -m orderly.extract \
    --input_path="data/ord/" \
    --output_path="data/orderly/"

# 4. Clean for retrosynthesis
python -m orderly.clean \
    --output_path="data/orderly_benchmarks/orderly_retro.parquet" \
    --ord_extraction_path="data/orderly/uspto/extracted_ords" \
    --molecules_to_remove_path="data/orderly/uspto/all_molecule_names.csv" \
    --min_frequency_of_occurrence=0 --map_rare_molecules_to_other=False \
    --num_product=1 --num_reactant=2 --num_solv=-1 --num_agent=-1 \
    --num_cat=0 --num_reag=0 --consistent_yield=False --scramble=True \
    --train_size=0.9 \
    --remove_reactions_with_no_reactants=True \
    --remove_reactions_with_no_products=True

# 5. Normalize into MJ Labs schema
python services/chem-engine/etl/extract_ord.py \
    --orderly-dir data/orderly_benchmarks \
    --out data/ord_normalized

# 6. Load into PostgreSQL
python services/chem-engine/etl/bulk_load.py \
    --src data/ord_normalized/ord_orderly_retro_normalized.parquet
```

## Memory and Performance Notes

- Bulk loader reads in 100k-row chunks (safe for 16 GB RAM).
- COPY is 20–50× faster than row-wise inserts for large tables.
- A manifest file (`data/tdc_uspto/load_manifest.txt`) tracks loaded chunks
  so the pipeline is resumable after interruption.
- Fingerprint computation (RDKit Morgan FP) adds ~2 ms/row; expect ~1 hour for 1.9M rows.
- After ingestion, `reaction_fingerprints` similarity search queries load up to
  50,000 rows into memory at query time (the `max_production_rows` parameter in
  `precedents.py`). Increase or decrease this based on available RAM.

## Extending the Reaction Type Classifier

Edit the `RULES` list in `classify_reactions.py` to add new reaction types.
Each rule is a tuple of `(reaction_type, product_smarts, [reactant_smarts])`.

## Data Provenance

| Source | Rows | License | Reference |
|--------|------|---------|-----------|
| TDC USPTO | ~1.9M | CC BY 4.0 | https://tdcommons.ai/generation_tasks/reaction/ |
| ORD | ~1M | CC BY 4.0 | https://github.com/Open-Reaction-Database/ord-data |
| Curated | 88 | Internal | `seed_precedents.py` |
