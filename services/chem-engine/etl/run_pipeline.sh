#!/usr/bin/env bash
# ──────────────────────────────────────────────────────────────────────────────
# MJ Labs — Reaction Precedent Database Ingestion Pipeline
#
# Stages:
#   1. Download TDC USPTO CSV (1.9M reactions) from Harvard Dataverse
#   2. Bulk load clean_reactions + reaction_fingerprints into PostgreSQL
#   3. (Optional) Load ORD data from ORDerly-extracted parquet files
#   4. Classify reaction types using SMARTS rules
#   5. Rebuild reaction_condition_stats aggregate
#   6. Build search tables (precedent_by_product, condition_ranges_by_type, etc.)
#
# Checkpoints are written after each stage so the pipeline can be resumed.
#
# Usage:
#   bash services/chem-engine/etl/run_pipeline.sh [--test] [--skip-download]
#
#   --test          Load only 10,000 rows (smoke test without full download)
#   --skip-download Skip TDC download (use existing data/tdc_uspto/uspto_raw.csv)
#   --ord-dir DIR   Path to ORDerly-cleaned parquet files (skipped if not set)
#
# Note: In normal operation the load is triggered via POST /admin/load-uspto
# on the running Chemistry Engine and monitored via GET /admin/load-status.
# This script provides a full stand-alone pipeline for fresh environments.
# ──────────────────────────────────────────────────────────────────────────────
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "$SCRIPT_DIR/../../.." && pwd)"
PYTHON="${PYTHON:-python3}"
DATA_DIR="${DATA_DIR:-$ROOT_DIR/data}"
TDC_DIR="$DATA_DIR/tdc_uspto"
ORD_DIR=""
TEST_MODE=false
SKIP_DOWNLOAD=false
LIMIT_ARGS=""

for arg in "$@"; do
    case "$arg" in
        --test)           TEST_MODE=true ;;
        --skip-download)  SKIP_DOWNLOAD=true ;;
        --ord-dir=*)      ORD_DIR="${arg#*=}" ;;
    esac
done

if $TEST_MODE; then
    LIMIT_ARGS="--limit 10000"
    echo "WARNING  TEST MODE: loading 10,000 rows only"
fi

echo "========================================================"
echo "  MJ Labs Reaction Precedent Pipeline"
echo "  Python: $($PYTHON --version)"
echo "  Data:   $DATA_DIR"
echo "========================================================"

# ── Stage 1: Download ─────────────────────────────────────────────────────────
STAGE1_DONE="$TDC_DIR/.stage1_done"
CSV_PATH="$TDC_DIR/uspto_raw.csv"

if [[ -f "$STAGE1_DONE" ]]; then
    echo "[SKIP] Stage 1 already done ($CSV_PATH)"
elif $SKIP_DOWNLOAD && [[ -f "$CSV_PATH" ]]; then
    echo "[SKIP] Stage 1 — using existing $CSV_PATH"
    touch "$STAGE1_DONE"
else
    echo ""
    echo "-- Stage 1: Download TDC USPTO CSV -------------------"
    mkdir -p "$TDC_DIR"
    # Download from Harvard Dataverse (file ID 4171642)
    DATAVERSE_URL="https://dataverse.harvard.edu/api/access/datafile/4171642"
    echo "  Downloading from: $DATAVERSE_URL"
    curl -L --progress-bar -o "$CSV_PATH" "$DATAVERSE_URL"
    touch "$STAGE1_DONE"
    echo "[OK] Stage 1 complete  ($(du -sh "$CSV_PATH" | cut -f1))"
fi

# ── Stage 2: Bulk load into PostgreSQL ───────────────────────────────────────
STAGE2_DONE="$TDC_DIR/.stage2_done"

if [[ -f "$STAGE2_DONE" ]] && ! $TEST_MODE; then
    echo "[SKIP] Stage 2 already done"
else
    echo ""
    echo "-- Stage 2: Bulk load -> PostgreSQL ------------------"
    $PYTHON "$SCRIPT_DIR/load_uspto_csv.py" \
        --src "$CSV_PATH" \
        $LIMIT_ARGS
    [[ -z "$LIMIT_ARGS" ]] && touch "$STAGE2_DONE"
    echo "[OK] Stage 2 complete"
fi

# ── Stage 3: ORD (optional) ──────────────────────────────────────────────────
if [[ -n "$ORD_DIR" && -d "$ORD_DIR" ]]; then
    echo ""
    echo "-- Stage 3: ORD extraction ---------------------------"
    $PYTHON "$SCRIPT_DIR/extract_ord.py" --orderly-dir "$ORD_DIR"
    echo "[OK] Stage 3 complete"
else
    echo "[SKIP] Stage 3: --ord-dir not set or directory missing"
fi

# ── Stage 4: Classify reaction types ─────────────────────────────────────────
echo ""
echo "-- Stage 4: Classify reaction types ------------------"
$PYTHON "$SCRIPT_DIR/classify_reactions.py" $LIMIT_ARGS
echo "[OK] Stage 4 complete"

# ── Stage 5: Rebuild condition stats ─────────────────────────────────────────
echo ""
echo "-- Stage 5: Rebuild condition stats ------------------"
$PYTHON - << 'PYEOF'
import os, psycopg2
conn = psycopg2.connect(os.environ["DATABASE_URL"])
with conn.cursor() as cur:
    cur.execute("""
        INSERT INTO reaction_condition_stats
            (id, reaction_type, solvent, count)
        SELECT
            md5(COALESCE(reaction_type,'') || '|' || COALESCE(solvent,'')) AS id,
            reaction_type, solvent,
            COUNT(*) AS count
        FROM clean_reactions
        GROUP BY reaction_type, solvent
        ON CONFLICT (id) DO UPDATE SET
            count      = EXCLUDED.count,
            updated_at = NOW()
    """)
conn.commit()
conn.close()
print("condition_stats rebuild OK")
PYEOF
echo "[OK] Stage 5 complete"

# ── Stage 6: Build derivative search tables ───────────────────────────────────
echo ""
echo "-- Stage 6: Build search tables ----------------------"
$PYTHON "$SCRIPT_DIR/build_search_tables.py"
echo "[OK] Stage 6 complete"

echo ""
echo "========================================================"
echo "  Pipeline complete"
echo "  Query the app at POST /api/reactions/precedents"
echo "  Condition stats at  POST /api/reactions/conditions"
echo "========================================================"
