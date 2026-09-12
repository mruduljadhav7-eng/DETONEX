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

SCRIPT_PATH="${BASH_SOURCE[0]}"
[[ "$SCRIPT_PATH" == */* ]] || SCRIPT_PATH="./$SCRIPT_PATH"
SCRIPT_DIR="$(cd -- "${SCRIPT_PATH%/*}" && pwd)"
cd -- "$SCRIPT_DIR/.."
CHEM_LAB_DIR="$PWD/artifacts/chem-lab"

for tool in node pnpm; do
  command -v "$tool" >/dev/null 2>&1 || {
    echo "[run-frontend-tests] required tool not found: $tool" >&2
    exit 127
  }
done
for file in package.json playwright.config.ts vitest.config.ts src/test-setup.ts \
  tests/stabiliser-kinetics.spec.ts src/__tests__/ShelfLifePanel.test.tsx \
  src/__tests__/reportExport.detonation.test.ts src/__tests__/PVDiagramChart.cjLabel.test.tsx; do
  [[ -f "$CHEM_LAB_DIR/$file" && -r "$CHEM_LAB_DIR/$file" && -s "$CHEM_LAB_DIR/$file" ]] || {
    echo "[run-frontend-tests] required file missing, unreadable or empty: $CHEM_LAB_DIR/$file" >&2
    exit 1
  }
done
if [[ ! -f "$SCRIPT_DIR/run-api-tests.sh" || ! -r "$SCRIPT_DIR/run-api-tests.sh" ||
  ! -s "$SCRIPT_DIR/run-api-tests.sh" ]]; then
  echo "[run-frontend-tests] required API runner missing, unreadable or empty" >&2
  exit 1
fi

echo "[run-frontend-tests] running stabiliser-kinetics Playwright tests..."
pnpm --dir "$CHEM_LAB_DIR" exec playwright test tests/stabiliser-kinetics.spec.ts

echo "[run-frontend-tests] running ShelfLifePanel vitest unit tests..."
pnpm --dir "$CHEM_LAB_DIR" run test:unit --passWithNoTests=false

exec "$BASH" "$SCRIPT_DIR/run-api-tests.sh"
