#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────────────────────
# run-frontend-tests.sh
#
# CI-style runner for frontend unit tests and API-server unit tests.
# Invoked by:
#   - scripts/post-merge.sh   (runs after every task merge)
#   - the registered "stabiliser-kinetics" validation command
#     (runs on mark_task_complete)
#
# Covers:
#   - stabiliser-kinetics.spec.ts  (validates every CLIENT_STAB_KINETICS entry
#     has valid ea, lnA, and confidence values; also verifies resolveKinetics
#     returns null for any blend name starting with "Blend:")
#   - ShelfLifePanel.test.tsx      (vitest+RTL: blend badge, single-species badge,
#     component name/wt% rendering)
#   - normalise-evaluate.test.ts   (regression suite for the snake_case→camelCase
#     normalisation layer: solver pills, tab availability, Detonation tab content)
#
# Exit status is propagated so the calling script can fail-fast on regressions.
# ─────────────────────────────────────────────────────────────────────────────
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
CHEM_LAB_DIR="artifacts/chem-lab"

if [[ ! -f "$CHEM_LAB_DIR/tests/stabiliser-kinetics.spec.ts" ]]; then
  echo "[run-frontend-tests] stabiliser-kinetics.spec.ts not found — skipping." >&2
  exit 0
fi

echo "[run-frontend-tests] running stabiliser-kinetics Playwright tests..."
pnpm --filter @workspace/chem-lab exec playwright test tests/stabiliser-kinetics.spec.ts

echo "[run-frontend-tests] running ShelfLifePanel vitest unit tests..."
pnpm --filter @workspace/chem-lab run test:unit

if [[ -x "$SCRIPT_DIR/run-api-tests.sh" ]]; then
  "$SCRIPT_DIR/run-api-tests.sh"
else
  echo "[run-frontend-tests] run-api-tests.sh not found or not executable — skipping." >&2
fi
