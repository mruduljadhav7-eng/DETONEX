# MJ Labs — Reaction Precedent Database Ingestion Pipeline

## Overview

This directory contains the end-to-end ETL pipeline for ingesting large-scale
open reaction datasets (TDC USPTO, ORD) into the MJ Labs PostgreSQL database,
enabling production-quality condition suggestions, route support scoring, and
similarity search across millions of precedent reactions.

## Database Architecture

```
Raw data (759 MB CSV)
       │
       ▼
clean_reactions          Canonical, deduplicated records (1.9M rows)
reaction_components      Per-role explosion (reactant/product/agent/solvent)
reaction_templates       Extracted SMARTS transformation hashes
       │
       ▼
reaction_condition_stats Per-(type, solvent) condition priors
reaction_fingerprints    Morgan FP 2048-bit index for Tanimoto search (1.9M rows)
       │
       ▼ (post-classify + post-build-search-tables)
precedent_by_product     Unique product SMILES → reaction type + condition summary
condition_ranges_by_type IQR temperature, yield, time per reaction type
common_reagents_by_type  Top solvents/reagents per reaction type
       │
       ▼
reaction_precedents      88 curated fallback records (always present)
```

The app queries `reaction_fingerprints` + `reaction_precedents` together so it
works at any dataset scale — with 88 curated rows before ETL, or 1.9M rows after.

## Quick Start

### Via the Chemistry Engine admin API (recommended — runs in-process)

The Chemistry Engine exposes admin endpoints that run the full pipeline as
background threads without needing a separate shell session:

```bash
# Start the full 3-step pipeline (load → classify → build-search-tables)
curl -X POST http://localhost:8090/admin/load-uspto \
  -H 'Content-Type: application/json' \
  -d '{"chunk_size":10000,"auto_classify":true,"auto_build_search":true}'

# Monitor progress
curl http://localhost:8090/admin/load-status
```

The app UI also shows a live progress banner (bottom-right corner) that polls
`GET /api/reactions/ingest/status` every 10 seconds.

### Via the pipeline shell script (full stand-alone)

```bash
# Smoke test (10,000 rows, ~3 minutes)
bash services/chem-engine/etl/run_pipeline.sh --test

# Full TDC USPTO ingestion (1.9M rows, ~90 minutes total)
bash services/chem-engine/etl/run_pipeline.sh

# With ORD data (optional)
bash services/chem-engine/etl/run_pipeline.sh --ord-dir data/orderly_benchmarks
```

## Three-Step Pipeline

### Step 1 — Bulk load (`load_uspto_csv.py`)

- Reads `data/tdc_uspto/uspto_raw.csv` (759 MB, 1.9M reactions)
- Strips atom-map numbers with RDKit (`atom.SetAtomMapNum(0)`)
- Canonicalizes SMILES, computes sha256 hash for dedup
- Computes Morgan FP (radius=2, 2048-bit) for each product
- Inserts into `clean_reactions` and `reaction_fingerprints`
- Writes chunk manifest for resumability (`data/tdc_uspto/load_manifest.txt`)
- Rebuilds indexes and `reaction_condition_stats` on completion
- Runtime: ~60–90 minutes at 500–550 rows/sec

### Step 2 — Classify (`classify_reactions.py`)

- Reads `clean_reactions` rows with `reaction_type IS NULL`
- Applies 25 SMARTS rules (amide coupling, Suzuki, esterification, etc.)
- Updates `clean_reactions.reaction_type` in 5000-row batches
- Runtime: ~15–20 minutes for 1.9M rows

### Step 3 — Build search tables (`build_search_tables.py`)

- Builds `precedent_by_product` — unique product → reaction type + stats
- Builds `condition_ranges_by_type` — IQR percentile ranges per type
- Builds `common_reagents_by_type` — top solvents/reagents per type
- Runtime: ~5–10 minutes (aggregation queries over 1.9M rows)

## Script Reference

| Script | Purpose |
|--------|---------|
| `run_pipeline.sh` | Master orchestrator — runs all stages with checkpoints |
| `load_uspto_csv.py` | Step 1: Download + normalize + load 1.9M USPTO reactions |
| `classify_reactions.py` | Step 2: Assign reaction_type using 25 SMARTS rules |
| `build_search_tables.py` | Step 3: Build derivative search tables from classified data |
| `extract_ord.py` | Optional: Normalize ORDerly parquet → MJ Labs schema |
| `wait_for_load_and_finalize.sh` | Automation helper: wait for load completion + trigger post-steps |
| `bulk_load.py` | Legacy: parquet-based loader (use load_uspto_csv.py for USPTO) |

## Admin API Endpoints

These endpoints are available on the running Chemistry Engine (port 8090) and
are proxied via the API server at `/api/reactions/ingest/*`:

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/admin/load-uspto` | POST | Start USPTO bulk load (auto_classify, auto_build_search flags) |
| `/admin/load-status` | GET | Full pipeline status incl. classify + build-search substeps |
| `/admin/classify` | POST | Start reaction-type classification independently |
| `/admin/classify-status` | GET | Classification job progress |
| `/admin/build-search-tables` | POST | Build derivative search tables |
| `/admin/build-search-tables-status` | GET | Build job progress |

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

# 6. Load into PostgreSQL via admin API
curl -X POST http://localhost:8090/admin/load-uspto \
  -H 'Content-Type: application/json' \
  -d '{"auto_classify":true,"auto_build_search":true}'
```

## Memory and Performance Notes

- Loader reads in 10,000-row chunks (safe for 2 GB RAM containers).
- `executemany` + `ON CONFLICT DO NOTHING` handles dedup safely.
- A chunk manifest (`data/tdc_uspto/load_manifest.txt`) makes the load resumable.
- Fingerprint computation (RDKit Morgan FP) adds ~2 ms/row; expect ~60–90 min for 1.9M rows.
- After ingestion, `reaction_fingerprints` similarity search loads up to 50,000 rows
  into memory at query time (`max_production_rows` in `precedents.py`). Adjust based on RAM.

## Dataset Notes

The TDC USPTO dataset contains only reactant and product SMILES — no experimental
conditions (temperature, time, yield, solvent). This means:

- `reaction_condition_stats` will have limited data from USPTO alone
- `condition_ranges_by_type` temperature/yield stats rely on ORD data
- The main value of the USPTO load is **fingerprint-based similarity search**
  and **reaction type classification** across 1.9M reactions

Loading the ORD dataset (optional) adds experimental condition data.

## Extending the Reaction Type Classifier

Edit the `RULES` list in `classify_reactions.py` to add new reaction types.
Each rule is a tuple of `(reaction_type, product_smarts, [reactant_smarts])`.
The first matching rule wins (ordered by priority).

## Data Provenance

| Source | Rows | License | Reference |
|--------|------|---------|-----------|
| TDC USPTO | ~1.9M | CC BY 4.0 | https://tdcommons.ai/generation_tasks/reaction/ |
| ORD | ~1M | CC BY 4.0 | https://github.com/Open-Reaction-Database/ord-data |
| Curated | 88 | Internal | `seed_precedents.py` |
