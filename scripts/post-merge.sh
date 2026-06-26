#!/bin/bash
set -e
pnpm install --frozen-lockfile
pnpm --filter @workspace/db run push-force

# ─────────────────────────────────────────────────────────────────────────────
# Ballistics-engine test gate
#
# Runs the full Python test suite — including the thermochem validation
# tests, the V&V golden-case harness, and the schema-contract tests
# (test_evaluate_response_schema.py) — after every task merge so that
# any change touching the engine immediately surfaces regressions.
#
# The schema-contract tests specifically guard against silent field drift
# between the Python EvaluateResponse and the TypeScript
# NormalisedPhysicsResult interface: a new or renamed field in the Python
# engine will fail the merge before it reaches production.
#
# Failures here will fail post-merge setup, which is the desired behaviour:
# a merged change must not break the engine contract tests.
# ─────────────────────────────────────────────────────────────────────────────
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
if [[ -x "$SCRIPT_DIR/run-engine-tests.sh" ]]; then
  "$SCRIPT_DIR/run-engine-tests.sh"
else
  echo "[post-merge] run-engine-tests.sh not found or not executable — skipping engine tests" >&2
fi

# ─────────────────────────────────────────────────────────────────────────────
# API-server normalisation unit test gate
#
# Runs the two pure-unit-test stages of the API normalisation layer
# (Vitest field-drift guard + tsx edge-case tests).  Both stages require
# no running server and catch regressions in the snake_case→camelCase
# conversion layer.
#
# The third stage (ballistics-endpoint.test.ts, HTTP integration tests)
# is intentionally NOT run here: it requires the full engine stack
# (api-server + ballistics-engine on 8001) to be running, which is not
# guaranteed during post-merge setup.  That test is covered by the
# stabiliser-kinetics validation workflow instead.
# ─────────────────────────────────────────────────────────────────────────────
API_DIR="artifacts/api-server"
if [[ -f "$API_DIR/src/lib/normalise.test.ts" ]]; then
  echo "[post-merge] running normalise field-drift guard (Vitest)..."
  pnpm --filter @workspace/api-server run test

  echo "[post-merge] running normalise-evaluate edge-case tests (tsx)..."
  pnpm --filter @workspace/api-server exec tsx tests/normalise-evaluate.test.ts
else
  echo "[post-merge] normalise.test.ts not found — skipping api unit tests" >&2
fi

# ─────────────────────────────────────────────────────────────────────────────
# Hook installer
#
# Keeps .git/hooks/pre-commit in sync with its tracked source in
# scripts/hooks/pre-commit after every merge, so contributors always have
# the latest contract guard without needing to re-run install-hooks.sh
# manually.  Safe to run repeatedly (idempotent copy + chmod +x).
# ─────────────────────────────────────────────────────────────────────────────
if [[ -x "$SCRIPT_DIR/install-hooks.sh" ]]; then
  "$SCRIPT_DIR/install-hooks.sh"
else
  echo "[post-merge] install-hooks.sh not found or not executable — skipping hook install" >&2
fi
