#!/usr/bin/env bash
# ──────────────────────────────────────────────────────────────────────────────
# Wait for the USPTO bulk load to complete, then:
#   1. Trigger reaction classification via POST /api/reactions/ingest/classify
#   2. Wait for classification to finish
#   3. Trigger build-search-tables via POST /api/reactions/ingest/build-search-tables
#   4. Wait for that to finish
#   5. Print a final summary
#
# Usage:
#   bash services/chem-engine/etl/wait_for_load_and_finalize.sh [API_BASE]
#
# Default API_BASE: http://localhost:8090/admin
# ──────────────────────────────────────────────────────────────────────────────
set -euo pipefail

ENGINE="${1:-http://localhost:8090/admin}"
POLL=30   # seconds between polls

status() {
    curl -sf "${ENGINE}/load-status" 2>/dev/null | python3 -c "
import sys, json
d=json.load(sys.stdin)
pct=round(100*d.get('rows_loaded',0)/1939253,1)
print(f\"{d['status']} | {d.get('rows_loaded',0):,} rows | {pct}% | ETA {d.get('eta_min','?')}m\")
" 2>/dev/null || echo "engine unavailable"
}

echo "Waiting for USPTO load to complete (polling every ${POLL}s) …"
while true; do
    STAT=$(curl -sf "${ENGINE}/load-status" 2>/dev/null | python3 -c "
import sys, json
print(json.load(sys.stdin).get('status','unknown'))
" 2>/dev/null || echo "error")

    echo "  [$(date +%H:%M:%S)] $(status)"

    if [[ "$STAT" == "done" ]]; then
        echo "[OK] Load complete. Triggering classify …"
        break
    elif [[ "$STAT" == "error" ]]; then
        echo "[ERROR] Load reported an error. Check /admin/load-status for details."
        exit 1
    fi
    sleep "$POLL"
done

# ── Trigger classify ──────────────────────────────────────────────────────────
curl -sf -X POST "${ENGINE}/classify?batch=5000" | python3 -c "
import sys, json
d=json.load(sys.stdin)
print('Classify started:', d.get('status'))
" 2>/dev/null || echo "classify start: check engine"

echo "Waiting for classification to complete …"
while true; do
    CSTAT=$(curl -sf "${ENGINE}/classify-status" 2>/dev/null | python3 -c "
import sys, json
d=json.load(sys.stdin)
print(d.get('status','unknown'), '|', d.get('rows_processed',0), 'rows processed |', d.get('rows_classified',0), 'typed')
" 2>/dev/null || echo "unavailable")
    echo "  [$(date +%H:%M:%S)] classify: $CSTAT"

    CSTATUS=$(curl -sf "${ENGINE}/classify-status" 2>/dev/null | python3 -c "
import sys, json
print(json.load(sys.stdin).get('status','unknown'))
" 2>/dev/null || echo "error")

    if [[ "$CSTATUS" == "done" ]]; then
        echo "[OK] Classification complete. Triggering build-search-tables …"
        break
    elif [[ "$CSTATUS" == "error" ]]; then
        echo "[ERROR] Classification failed. Check /admin/classify-status."
        exit 1
    fi
    sleep "$POLL"
done

# ── Trigger build-search-tables ───────────────────────────────────────────────
curl -sf -X POST "${ENGINE}/build-search-tables" | python3 -c "
import sys, json
d=json.load(sys.stdin)
print('Build search tables started:', d.get('status'))
" 2>/dev/null || echo "build-search-tables start: check engine"

echo "Waiting for search table build to complete …"
while true; do
    BSTAT=$(curl -sf "${ENGINE}/build-search-tables-status" 2>/dev/null | python3 -c "
import sys, json
d=json.load(sys.stdin)
print(d.get('status','unknown'), '| step:', d.get('step','?'))
" 2>/dev/null || echo "unavailable")
    echo "  [$(date +%H:%M:%S)] build: $BSTAT"

    BSTATUS=$(curl -sf "${ENGINE}/build-search-tables-status" 2>/dev/null | python3 -c "
import sys, json
print(json.load(sys.stdin).get('status','unknown'))
" 2>/dev/null || echo "error")

    if [[ "$BSTATUS" == "done" ]]; then
        echo "[OK] Search tables built."
        break
    elif [[ "$BSTATUS" == "error" ]]; then
        echo "[ERROR] Build-search-tables failed."
        exit 1
    fi
    sleep "$POLL"
done

# ── Final summary ─────────────────────────────────────────────────────────────
echo ""
echo "========================================================"
echo "  Post-load pipeline complete"
python3 - << 'PYEOF'
import os, psycopg2
conn = psycopg2.connect(os.environ["DATABASE_URL"])
for t in ["clean_reactions","reaction_fingerprints","reaction_condition_stats",
          "precedent_by_product","condition_ranges_by_type","common_reagents_by_type"]:
    with conn.cursor() as c:
        c.execute(f"SELECT COUNT(*) FROM {t}")
        n = c.fetchone()[0]
    print(f"  {t}: {n:,}")
conn.close()
PYEOF
echo "========================================================"
