#!/bin/bash
set -e
pnpm install --frozen-lockfile
pnpm --filter @workspace/db run push-force

# ─────────────────────────────────────────────────────────────────────────────
# Ballistics-engine test gate (task-110)
#
# Runs the full Python test suite — including the thermochem validation
# tests and the V&V golden-case harness — after every task merge so that
# any change touching the engine immediately surfaces regressions.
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
# API-server normalisation test gate (task-461)
#
# Runs the Node.js unit tests for the ballistics normalisation layer.
# Catches regressions where snake_case→camelCase conversion breaks solver
# pills, tab availability, or Detonation tab content in the results modal.
# No running server required — tests import the module directly via tsx.
# ─────────────────────────────────────────────────────────────────────────────
if [[ -x "$SCRIPT_DIR/run-api-tests.sh" ]]; then
  "$SCRIPT_DIR/run-api-tests.sh"
else
  echo "[post-merge] run-api-tests.sh not found or not executable — skipping api tests" >&2
fi
