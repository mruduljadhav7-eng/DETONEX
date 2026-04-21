#!/usr/bin/env bash
# ──────────────────────────────────────────────────────────────────────────────
# MJ Labs — Reaction Precedent Database Ingestion Pipeline
#
# Stages:
#   1. Download TDC USPTO dataset (1.9M reactions) and normalize with RDKit
#   2. Bulk load clean_reactions + reaction_fingerprints into PostgreSQL
#   3. (Optional) Load ORD data from ORDerly-extracted parquet files
#   4. Classify reaction types using SMARTS rules
#   5. Rebuild condition stats aggregate
#
# Checkpoints are written after each stage so the pipeline can be resumed.
#
# Usage:
#   bash services/chem-engine/etl/run_pipeline.sh [--test] [--skip-download]
#
#   --test          Load only 10,000 rows (smoke test without full download)
#   --skip-download Skip TDC download (use existing data/tdc_uspto/uspto_cleaned.parquet)
#   --ord-dir DIR   Path to ORDerly-cleaned parquet files (skipped if not set)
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
    echo "⚠  TEST MODE: loading 10,000 rows only"
fi

echo "════════════════════════════════════════════════════════"
echo "  MJ Labs Reaction Precedent Pipeline"
echo "  Python: $($PYTHON --version)"
echo "  Data:   $DATA_DIR"
echo "════════════════════════════════════════════════════════"

# ── Stage 1: Download + Normalize ────────────────────────────────────────────
STAGE1_DONE="$TDC_DIR/.stage1_done"

if [[ -f "$STAGE1_DONE" ]]; then
    echo "[SKIP] Stage 1 already done ($STAGE1_DONE)"
elif $SKIP_DOWNLOAD && [[ -f "$TDC_DIR/uspto_cleaned.parquet" ]]; then
    echo "[SKIP] Stage 1 — using existing cleaned parquet"
    touch "$STAGE1_DONE"
else
    echo ""
    echo "── Stage 1: Download TDC USPTO + normalize ──────────────"
    $PYTHON "$SCRIPT_DIR/download_tdc_uspto.py" \
        --out "$TDC_DIR" \
        $( $SKIP_DOWNLOAD && echo "--normalize-only" || true )
    touch "$STAGE1_DONE"
    echo "[OK] Stage 1 complete"
fi

# ── Stage 2: Bulk load into PostgreSQL ───────────────────────────────────────
STAGE2_DONE="$TDC_DIR/.stage2_done"

if [[ -f "$STAGE2_DONE" ]] && ! $TEST_MODE; then
    echo "[SKIP] Stage 2 already done"
else
    echo ""
    echo "── Stage 2: Bulk load → PostgreSQL ──────────────────────"
    $PYTHON "$SCRIPT_DIR/bulk_load.py" \
        --src "$TDC_DIR/uspto_cleaned.parquet" \
        $LIMIT_ARGS
    [[ -z "$LIMIT_ARGS" ]] && touch "$STAGE2_DONE"
    echo "[OK] Stage 2 complete"
fi

# ── Stage 3: ORD (optional) ──────────────────────────────────────────────────
if [[ -n "$ORD_DIR" && -d "$ORD_DIR" ]]; then
    echo ""
    echo "── Stage 3: ORD extraction ───────────────────────────────"
    $PYTHON "$SCRIPT_DIR/extract_ord.py" --orderly-dir "$ORD_DIR"

    # Load normalized ORD parquet files
    for norm in "$ROOT_DIR/data/ord_normalized"/*.parquet; do
        [[ -f "$norm" ]] || continue
        $PYTHON "$SCRIPT_DIR/bulk_load.py" --src "$norm" --skip-stats $LIMIT_ARGS
    done
    echo "[OK] Stage 3 complete"
else
    echo "[SKIP] Stage 3: --ord-dir not set or directory missing"
fi

# ── Stage 4: Classify reaction types ─────────────────────────────────────────
echo ""
echo "── Stage 4: Classify reaction types ─────────────────────"
$PYTHON "$SCRIPT_DIR/classify_reactions.py" $LIMIT_ARGS
echo "[OK] Stage 4 complete"

# ── Stage 5: Rebuild condition stats ─────────────────────────────────────────
echo ""
echo "── Stage 5: Rebuild condition stats ─────────────────────"
$PYTHON "$SCRIPT_DIR/bulk_load.py" --src "$TDC_DIR/uspto_cleaned.parquet" \
    --skip-stats=false --limit 1  # trick: 1-row load, still rebuilds stats
# Better: call the stats builder directly
$PYTHON - << 'PYEOF'
import os, psycopg2
conn = psycopg2.connect(os.environ["DATABASE_URL"])
with conn.cursor() as cur:
    cur.execute("""
        INSERT INTO reaction_condition_stats
            (id, reaction_type, solvent, count, yield_mean, yield_p25, yield_median, yield_p75)
        SELECT
            md5(COALESCE(reaction_type,'') || '|' || COALESCE(solvent,'')) AS id,
            reaction_type, solvent,
            COUNT(*)                                                     AS count,
            AVG(yield_pct),
            PERCENTILE_CONT(0.25) WITHIN GROUP (ORDER BY yield_pct),
            PERCENTILE_CONT(0.50) WITHIN GROUP (ORDER BY yield_pct),
            PERCENTILE_CONT(0.75) WITHIN GROUP (ORDER BY yield_pct)
        FROM clean_reactions
        WHERE yield_pct IS NOT NULL
        GROUP BY reaction_type, solvent
        ON CONFLICT (id) DO UPDATE SET
            count        = EXCLUDED.count,
            yield_mean   = EXCLUDED.yield_mean,
            yield_p25    = EXCLUDED.yield_p25,
            yield_median = EXCLUDED.yield_median,
            yield_p75    = EXCLUDED.yield_p75,
            updated_at   = NOW()
    """)
conn.commit()
conn.close()
print("condition_stats rebuild OK")
PYEOF
echo "[OK] Stage 5 complete"

echo ""
echo "════════════════════════════════════════════════════════"
echo "  Pipeline complete ✓"
echo "  Query the app at POST /api/reactions/precedents"
echo "════════════════════════════════════════════════════════"
