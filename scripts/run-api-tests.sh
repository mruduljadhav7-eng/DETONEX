#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────────────────────
# run-api-tests.sh
#
# Unit and HTTP integration test runner for the Node.js API server layer.
# Invoked by:
#   - scripts/post-merge.sh   (runs after every task merge)
#   - scripts/run-frontend-tests.sh  (part of the stabiliser-kinetics validation)
#
# Covers:
#   - normalise-evaluate.test.ts   — unit tests for normaliseEvaluateResponse
#     (snake_case→camelCase conversion: solver pills, tab availability, Detonation)
#   - ballistics-endpoint.test.ts  — HTTP integration tests that POST to the
#     running Express server at /api/ballistics/evaluate and assert the full
#     normalisation chain is applied (tests skip gracefully if server is down)
#
# No test framework dependencies beyond tsx (already a devDep of api-server).
# ─────────────────────────────────────────────────────────────────────────────
set -euo pipefail

API_DIR="artifacts/api-server"

if [[ ! -f "$API_DIR/tests/normalise-evaluate.test.ts" ]]; then
  echo "[run-api-tests] normalise-evaluate.test.ts not found — skipping." >&2
  exit 0
fi

echo "[run-api-tests] running api-server normalisation unit tests..."
pnpm --filter @workspace/api-server exec tsx tests/normalise-evaluate.test.ts

echo "[run-api-tests] running ballistics endpoint HTTP integration tests..."
exec pnpm --filter @workspace/api-server exec tsx tests/ballistics-endpoint.test.ts
