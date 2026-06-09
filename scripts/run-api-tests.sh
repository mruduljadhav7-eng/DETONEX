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
#   - src/lib/normalise.test.ts    — Vitest field-drift guard: verifies every
#     output field of NormalisedPhysicsResult is populated from the correct
#     Python snake_case key; fails when normalise.ts reads a renamed key
#   - tests/normalise-evaluate.test.ts — tsx unit tests for edge cases
#     (null/undefined input, idempotency, missing optional sections)
#   - tests/ballistics-endpoint.test.ts — HTTP integration tests that POST to
#     the running Express server at /api/ballistics/evaluate and assert the
#     full normalisation chain is applied; skips gracefully if server is down
#
# No test framework dependencies beyond vitest + tsx (both devDeps of api-server).
# ─────────────────────────────────────────────────────────────────────────────
set -euo pipefail

API_DIR="artifacts/api-server"

if [[ ! -f "$API_DIR/src/lib/normalise.test.ts" ]]; then
  echo "[run-api-tests] normalise.test.ts not found — skipping." >&2
  exit 0
fi

echo "[run-api-tests] running normalise field-drift guard (Vitest)..."
pnpm --filter @workspace/api-server run test

echo "[run-api-tests] running normalise-evaluate edge-case tests (tsx)..."
pnpm --filter @workspace/api-server exec tsx tests/normalise-evaluate.test.ts

echo "[run-api-tests] running ballistics endpoint HTTP integration tests..."
exec pnpm --filter @workspace/api-server exec tsx tests/ballistics-endpoint.test.ts
