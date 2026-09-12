#!/usr/bin/env bash
# Exercise copied runners with fake tools only: no dependencies or services.
set -euo pipefail
SCRIPT_PATH="${BASH_SOURCE[0]}"
[[ "$SCRIPT_PATH" == */* ]] || SCRIPT_PATH="./$SCRIPT_PATH"
SCRIPT_DIR="$(cd -- "${SCRIPT_PATH%/*}" && pwd)"
SOURCE_DIR="$(cd -- "$SCRIPT_DIR/.." && pwd)"
for tool in mktemp mkdir cp chmod cat rm; do
  command -v "$tool" >/dev/null || { echo "Required harness tool missing: $tool" >&2; exit 127; }
done
TEMP_PARENT="$(cd -- "${TMPDIR:-/tmp}" && pwd -P)"
SANDBOX="$(mktemp -d "$TEMP_PARENT/detonex-runners.XXXXXXXX")"
cleanup() {
  # Delete only the absolute temporary directory allocated by this harness.
  case "$SANDBOX" in
    "$TEMP_PARENT"/detonex-runners.*) rm -rf -- "$SANDBOX" ;;
    *) echo "Refusing unexpected cleanup path: $SANDBOX" >&2 ;;
  esac
}
trap cleanup EXIT
CASE_NUMBER=0
PASSED=0

API_FILES=(package.json vitest.config.ts src/lib/normalise.test.ts
  src/design-response-contract.test.ts tests/normalise-evaluate.test.ts tests/ballistics-endpoint.test.ts)
FRONTEND_FILES=(package.json playwright.config.ts vitest.config.ts src/test-setup.ts
  tests/stabiliser-kinetics.spec.ts src/__tests__/ShelfLifePanel.test.tsx
  src/__tests__/reportExport.detonation.test.ts src/__tests__/PVDiagramChart.cjLabel.test.tsx)
ENGINE_FILES=(scripts/validate-reactants.py scripts/formula_utils.py
  services/ballistics-engine/scripts/audit_detonation_registration.py
  services/ballistics-engine/data/reactants.yaml services/ballistics-engine/data/reactants.json)
ENGINE_SUITES=(thermochem_validation thermochem_advanced ageing_mission_profile
  reference_laws golden_cases evaluate_response_schema ob_pct_verification gibbs_solver_e2e)

placeholder() {
  [[ -d "${1%/*}" ]] || mkdir -p -- "${1%/*}"
  printf 'isolated harness placeholder\n' > "$1"
}
prepare() {
  local runner tool file suite
  CASE_NUMBER=$((CASE_NUMBER + 1))
  ROOT="$SANDBOX/case $CASE_NUMBER/repository with spaces"
  BIN="$SANDBOX/case $CASE_NUMBER/tools"
  mkdir -p -- "$ROOT/scripts" "$ROOT/elsewhere" "$BIN"
  for runner in api engine frontend; do
    cp -- "$SOURCE_DIR/run-$runner-tests.sh" "$ROOT/scripts/"
  done
  for file in "${API_FILES[@]}"; do placeholder "$ROOT/artifacts/api-server/$file"; done
  for file in "${FRONTEND_FILES[@]}"; do placeholder "$ROOT/artifacts/chem-lab/$file"; done
  for file in "${ENGINE_FILES[@]}"; do placeholder "$ROOT/$file"; done
  for suite in "${ENGINE_SUITES[@]}"; do placeholder "$ROOT/services/ballistics-engine/tests/test_$suite.py"; done
  printf '#!%s\n' "$BASH" > "$BIN/shim"
  cat >> "$BIN/shim" <<'SHIM'
set -euo pipefail
case "${0##*/}" in
  pnpm)
    [[ "$1" == --dir ]] || exit 90
    package="$2"
    shift 2
    case "$package|$*" in
      "$CASE_ROOT/artifacts/api-server|run test --passWithNoTests=false") stage=api-vitest ;;
      "$CASE_ROOT/artifacts/api-server|exec tsx tests/normalise-evaluate.test.ts") stage=api-edge ;;
      "$CASE_ROOT/artifacts/api-server|exec tsx tests/ballistics-endpoint.test.ts") stage=api-http ;;
      "$CASE_ROOT/artifacts/chem-lab|exec playwright test tests/stabiliser-kinetics.spec.ts") stage=frontend-playwright ;;
      "$CASE_ROOT/artifacts/chem-lab|run test:unit --passWithNoTests=false") stage=frontend-vitest ;;
      *) echo "Unexpected pnpm invocation: $package $*" >&2; exit 90 ;;
    esac
    [[ "$PWD" == "$CASE_ROOT" ]] || exit 91
    ;;
  node) exit 0 ;;
  *)
    case "$*" in
      '-c import sys; assert sys.version_info.major == 3, "Python 3 is required"; import pytest') stage=python-check ;;
      'scripts/validate-reactants.py') stage=engine-validate ;;
      'scripts/audit_detonation_registration.py') stage=engine-audit ;;
      '-m pytest tests/ -q --tb=short') stage=engine-pytest ;;
      *) echo "Unexpected Python invocation: $*" >&2; exit 90 ;;
    esac
    case "$stage" in
      engine-audit|engine-pytest) [[ "$PWD" == "$CASE_ROOT/services/ballistics-engine" ]] || exit 91 ;;
      *) [[ "$PWD" == "$CASE_ROOT" ]] || exit 91 ;;
    esac
    ;;
esac
printf '%s\n' "$stage" >> "$STAGE_LOG"
[[ "$stage" != "${FAIL_STAGE:-}" ]] || exit "${FAIL_CODE:-37}"
case "$stage" in
  api-edge) printf '%s\n' "${EDGE_REPORT-5 passed, 0 failed}" ;;
  api-http) printf '%s\n' "${HTTP_REPORT-9 passed, 0 failed (9 ran)}" ;;
esac
SHIM
  chmod +x "$BIN/shim"
  for tool in node pnpm python3 python; do cp -- "$BIN/shim" "$BIN/$tool"; done
  unset PYTHON_BIN VIRTUAL_ENV FAIL_STAGE FAIL_CODE EDGE_REPORT HTTP_REPORT
  STAGE_LOG="$SANDBOX/case $CASE_NUMBER/stages"
  : > "$STAGE_LOG"
  export STAGE_LOG
}

run_case() {
  local runner="$1" expected="$2" stages="$3" label="$4" status=0 actual
  local directory="$ROOT/elsewhere" script="$ROOT/scripts/run-$runner-tests.sh"
  if [[ "${5:-}" == basename ]]; then
    directory="$ROOT/scripts"
    script="run-$runner-tests.sh"
  fi
  # PATH contains only shims: accidental real node/pnpm/python calls cannot run.
  (cd -- "$directory"; PATH="$BIN" CASE_ROOT="$ROOT" "$BASH" "$script") \
    > "$SANDBOX/output" 2>&1 || status=$?
  actual="$(cat "$STAGE_LOG")"
  if [[ "$status" != "$expected" || "$actual" != "$stages" ]]; then
    printf 'FAIL: %s (exit %s, expected %s)\nExpected stages:\n%s\nActual stages:\n%s\n' \
      "$label" "$status" "$expected" "$stages" "$actual" >&2
    cat "$SANDBOX/output" >&2
    exit 1
  fi
  PASSED=$((PASSED + 1))
  printf 'PASS: %s (exit %s)\n' "$label" "$status"
}
API_STAGES=$'api-vitest\napi-edge\napi-http'
FRONTEND_STAGES=$'frontend-playwright\nfrontend-vitest\napi-vitest\napi-edge\napi-http'
ENGINE_STAGES=$'python-check\nengine-validate\nengine-audit\nengine-pytest'

for runner in api frontend engine; do
  case "$runner" in
    api) stages="$API_STAGES" ;;
    frontend) stages="$FRONTEND_STAGES" ;;
    engine) stages="$ENGINE_STAGES" ;;
  esac
  prepare
  run_case "$runner" 0 "$stages" "$runner: all stages succeed from another directory"
  prepare
  run_case "$runner" 0 "$stages" "$runner: bare filename invocation" basename
  prefix=""
  while IFS= read -r stage; do
    prefix="${prefix:+$prefix$'\n'}$stage"
    prepare
    export FAIL_STAGE="$stage" FAIL_CODE=37
    run_case "$runner" 37 "$prefix" "$runner: $stage failure propagates and stops later stages"
  done <<< "$stages"
done

prepare
export FAIL_STAGE=api-vitest FAIL_CODE=127
run_case api 127 api-vitest 'api: missing child Vitest tool'
prepare
export FAIL_STAGE=frontend-playwright FAIL_CODE=127
run_case frontend 127 frontend-playwright 'frontend: missing child Playwright tool'
prepare
export FAIL_STAGE=python-check FAIL_CODE=1
run_case engine 1 python-check 'engine: missing pytest prerequisite'
prepare
export FAIL_STAGE=engine-pytest FAIL_CODE=5
run_case engine 5 "$ENGINE_STAGES" 'engine: pytest no-tests-collected code propagates'

for runner in api frontend; do
  for tool in node pnpm; do
    prepare
    rm -- "$BIN/$tool"
    run_case "$runner" 127 "" "$runner: missing $tool"
  done
done
prepare
rm -- "$BIN/python3" "$BIN/python"
run_case engine 127 "" 'engine: no Python on PATH'
prepare
export PYTHON_BIN="$ROOT/missing-python"
run_case engine 127 "" 'engine: invalid explicit interpreter does not fall back'
prepare
export VIRTUAL_ENV="$ROOT/missing environment"
run_case engine 127 "" 'engine: invalid active environment does not fall back'

for location in explicit active .venv .pythonlibs windows-venv python; do
  prepare
  case "$location" in
    explicit) export PYTHON_BIN="$BIN/python" ;;
    active) export VIRTUAL_ENV="$ROOT/active environment"; mkdir -p "$VIRTUAL_ENV/bin"; cp "$BIN/shim" "$VIRTUAL_ENV/bin/python3" ;;
    .venv|.pythonlibs) mkdir -p "$ROOT/$location/bin"; cp "$BIN/shim" "$ROOT/$location/bin/python3" ;;
    windows-venv) mkdir -p "$ROOT/.venv/Scripts"; cp "$BIN/shim" "$ROOT/.venv/Scripts/python.exe" ;;
    python) rm -- "$BIN/python3" ;;
  esac
  # A failing PATH python3 proves environment selection precedes PATH fallback.
  if [[ "$location" != python ]]; then printf '#!%s\nexit 89\n' "$BASH" > "$BIN/python3"; fi
  run_case engine 0 "$ENGINE_STAGES" "engine: $location interpreter selection"
done

for file in "${API_FILES[@]}"; do
  prepare
  rm -- "$ROOT/artifacts/api-server/$file"
  run_case api 1 "" "api: missing $file"
done
for file in "${FRONTEND_FILES[@]}"; do
  prepare
  rm -- "$ROOT/artifacts/chem-lab/$file"
  run_case frontend 1 "" "frontend: missing $file"
done
for file in "${ENGINE_FILES[@]}"; do
  prepare
  rm -- "$ROOT/$file"
  run_case engine 1 "" "engine: missing $file"
done
for suite in "${ENGINE_SUITES[@]}"; do
  prepare
  rm -- "$ROOT/services/ballistics-engine/tests/test_$suite.py"
  run_case engine 1 "" "engine: missing $suite suite"
done
for runner in api frontend engine; do
  prepare
  case "$runner" in
    api) directory="$ROOT/artifacts/api-server/tests" ;;
    frontend) directory="$ROOT/artifacts/chem-lab/tests" ;;
    engine) directory="$ROOT/services/ballistics-engine/tests" ;;
  esac
  # Each path is a literal descendant of this case's isolated repository.
  [[ "$directory" == "$ROOT/"* ]] || exit 1
  rm -rf -- "$directory"
  run_case "$runner" 1 "" "$runner: missing tests directory"
done
for runner in api frontend engine; do
  prepare
  case "$runner" in
    api) file="$ROOT/artifacts/api-server/src/lib/normalise.test.ts" ;;
    frontend) file="$ROOT/artifacts/chem-lab/tests/stabiliser-kinetics.spec.ts" ;;
    engine) file="$ROOT/services/ballistics-engine/tests/test_golden_cases.py" ;;
  esac
  : > "$file"
  run_case "$runner" 1 "" "$runner: empty required suite file"
done
prepare
rm -- "$ROOT/scripts/run-api-tests.sh"
run_case frontend 1 "" 'frontend: missing API runner'
prepare
: > "$ROOT/scripts/run-api-tests.sh"
run_case frontend 1 "" 'frontend: empty API runner'
prepare
chmod -x "$ROOT/scripts/run-api-tests.sh"
run_case frontend 0 "$FRONTEND_STAGES" 'frontend: API runner needs no executable bit'

for report in '' 'malformed' '0 passed, 0 failed' '1 passed, 1 failed'; do
  prepare
  export EDGE_REPORT="$report"
  run_case api 1 $'api-vitest\napi-edge' "api: rejects edge summary [$report]"
done
for report in '' 'malformed' '0 passed, 0 failed, 9 skipped (0 ran)' \
  '1 passed, 0 failed, 8 skipped (1 ran)' '9 passed, 1 failed (10 ran)' \
  '9 passed, 0 failed' '9 passed, 0 failed (8 ran)'; do
  prepare
  export HTTP_REPORT="$report"
  run_case api 1 "$API_STAGES" "api: rejects HTTP summary [$report]"
done
prepare
export EDGE_REPORT=$'5 passed, 0 failed\r' HTTP_REPORT=$'9 passed, 0 failed (9 ran)\r'
run_case api 0 "$API_STAGES" 'api: accepts CRLF summaries'
printf '\n%d runner checks passed; no real test tools, services or databases invoked.\n' "$PASSED"
