#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────────────────────
# run-api-tests.sh
#
# Unit-test runner for the Node.js API server layer. Invoked by:
#   - scripts/post-merge.sh   (runs after every task merge)
#   - scripts/run-frontend-tests.sh  (part of the stabiliser-kinetics validation)
#
# Covers:
#   - normalise-evaluate.test.ts  — regression suite for normaliseEvaluateResponse
#     (the snake_case→camelCase conversion that populates solver pills, tab
#     availability, and Detonation tab content in the Ballistics results modal)
#
# No running server is required — tests import the module directly via tsx.
# ─────────────────────────────────────────────────────────────────────────────
set -euo pipefail

API_DIR="artifacts/api-server"

if [[ ! -f "$API_DIR/tests/normalise-evaluate.test.ts" ]]; then
  echo "[run-api-tests] normalise-evaluate.test.ts not found — skipping." >&2
  exit 0
fi

echo "[run-api-tests] running api-server normalisation unit tests..."
exec pnpm --filter @workspace/api-server exec tsx tests/normalise-evaluate.test.ts
