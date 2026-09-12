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
#     full normalisation chain is applied; unavailable services fail this runner
#
# No test framework dependencies beyond vitest + tsx (both devDeps of api-server).
# ─────────────────────────────────────────────────────────────────────────────
set -euo pipefail

SCRIPT_PATH="${BASH_SOURCE[0]}"
[[ "$SCRIPT_PATH" == */* ]] || SCRIPT_PATH="./$SCRIPT_PATH"
SCRIPT_DIR="$(cd -- "${SCRIPT_PATH%/*}" && pwd)"
cd -- "$SCRIPT_DIR/.."
API_DIR="$PWD/artifacts/api-server"

for tool in node pnpm; do
  command -v "$tool" >/dev/null 2>&1 || {
    echo "[run-api-tests] required tool not found: $tool" >&2
    exit 127
  }
done
for file in package.json vitest.config.ts src/lib/normalise.test.ts \
  src/design-response-contract.test.ts tests/normalise-evaluate.test.ts \
  tests/ballistics-endpoint.test.ts; do
  [[ -f "$API_DIR/$file" && -r "$API_DIR/$file" && -s "$API_DIR/$file" ]] || {
    echo "[run-api-tests] required file missing, unreadable or empty: $API_DIR/$file" >&2
    exit 1
  }
done

# These tsx suites print summaries but can exit zero without executing tests.
# Check their existing output without changing the tests or probing services.
run_tsx_suite() {
  local suite="$1" output status line summary="" passed failed skipped ran
  if output=$(pnpm --dir "$API_DIR" exec tsx "$suite" 2>&1); then
    printf '%s\n' "$output"
  else
    status=$?
    printf '%s\n' "$output" >&2
    return "$status"
  fi
  local pattern='^([0-9]+) passed, ([0-9]+) failed(, ([0-9]+) skipped)?( \(([0-9]+) ran\))?$'
  while IFS= read -r line; do
    line="${line%$'\r'}"
    if [[ "$line" =~ $pattern ]]; then
      summary="$line"
      passed="${BASH_REMATCH[1]}"
      failed="${BASH_REMATCH[2]}"
      skipped="${BASH_REMATCH[4]:-0}"
      ran="${BASH_REMATCH[6]:-}"
    fi
  done <<< "$output"
  if [[ -z "$summary" ]] || (( passed == 0 || failed != 0 || skipped != 0 )); then
    echo "[run-api-tests] $suite did not report executed tests with zero failures/skips" >&2
    return 1
  fi
  if [[ "$suite" == tests/ballistics-endpoint.test.ts ]] &&
    { [[ -z "$ran" ]] || (( ran != passed )); }; then
    echo "[run-api-tests] $suite reported an incomplete execution count" >&2
    return 1
  fi
}

echo "[run-api-tests] running normalise field-drift guard (Vitest)..."
pnpm --dir "$API_DIR" run test --passWithNoTests=false

echo "[run-api-tests] running normalise-evaluate edge-case tests (tsx)..."
run_tsx_suite tests/normalise-evaluate.test.ts

echo "[run-api-tests] running ballistics endpoint HTTP integration tests..."
run_tsx_suite tests/ballistics-endpoint.test.ts
