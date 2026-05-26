#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────────────────────
# run-frontend-tests.sh
#
# CI-style runner for frontend unit tests executed via Playwright node mode.
# Invoked by:
#   - scripts/post-merge.sh   (runs after every task merge)
#   - the registered "stabiliser-kinetics" validation command
#     (runs on mark_task_complete)
#
# Covers:
#   - stabiliser-kinetics.spec.ts  (validates every CLIENT_STAB_KINETICS entry
#     has valid ea, lnA, and confidence values)
#
# Exit status is propagated so the calling script can fail-fast on regressions.
# ─────────────────────────────────────────────────────────────────────────────
set -euo pipefail

CHEM_LAB_DIR="artifacts/chem-lab"

if [[ ! -f "$CHEM_LAB_DIR/tests/stabiliser-kinetics.spec.ts" ]]; then
  echo "[run-frontend-tests] stabiliser-kinetics.spec.ts not found — skipping." >&2
  exit 0
fi

echo "[run-frontend-tests] running stabiliser-kinetics Playwright tests..."
exec pnpm --filter @workspace/chem-lab exec playwright test tests/stabiliser-kinetics.spec.ts
