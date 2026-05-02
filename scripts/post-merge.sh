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
