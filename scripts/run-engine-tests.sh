#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────────────────────
# run-engine-tests.sh
#
# CI-style runner for the ballistics-engine Python test suite. Invoked by:
#   - scripts/post-merge.sh   (runs after every task merge)
#   - the registered "engine-tests" validation command
#     (runs on mark_task_complete)
#
# Covers:
#   - test_thermochem_validation.py       (CEA output bounds + class detection)
#   - test_thermochem_advanced.py         (ingredient/aliasing coverage)
#   - test_ageing_mission_profile.py      (Arrhenius mission-profile integration)
#   - test_reference_laws.py              (regression reference-law lookup)
#   - test_golden_cases.py                (V&V golden-case harness, 12 fixtures)
#   - test_evaluate_response_schema.py    (schema-contract: Python EvaluateResponse
#                                          vs TypeScript NormalisedPhysicsResult —
#                                          guards against silent field drift on merge)
#   - test_ob_pct_verification.py         (OB% formula-vs-stored check for all
#                                          non-metal non-halogen organic entries;
#                                          fails on new entries with |Δ| > 5 %)
#   - test_gibbs_solver_e2e.py            (Gibbs solver end-to-end: TNT, RDX, HMX,
#                                          PETN, CL-20; asserts t_cj_k > 1000 K,
#                                          element balance < 0.1 %, n_gas > 0,
#                                          no silent SR-fallback)
#
# Exit status is propagated so the calling script can fail-fast on regressions.
# ─────────────────────────────────────────────────────────────────────────────
set -euo pipefail

SCRIPT_PATH="${BASH_SOURCE[0]}"
[[ "$SCRIPT_PATH" == */* ]] || SCRIPT_PATH="./$SCRIPT_PATH"
SCRIPT_DIR="$(cd -- "${SCRIPT_PATH%/*}" && pwd)"
cd -- "$SCRIPT_DIR/.."
ENGINE_DIR="$PWD/services/ballistics-engine"

# PYTHON_BIN is one executable, not a command plus flags. Explicit overrides
# and active environments must work; never silently fall back from either.
if [[ -z "${PYTHON_BIN:-}" ]]; then
  environments=()
  if [[ -n "${VIRTUAL_ENV:-}" ]]; then
    environments=("$VIRTUAL_ENV")
  else
    environments=("$PWD/.venv" "$PWD/.pythonlibs")
  fi
  for environment in "${environments[@]}"; do
    for candidate in "$environment/bin/python3" "$environment/bin/python" \
      "$environment/Scripts/python.exe"; do
      if [[ -x "$candidate" ]]; then
        PYTHON_BIN="$candidate"
        break 2
      fi
    done
  done
  if [[ -z "${PYTHON_BIN:-}" && -n "${VIRTUAL_ENV:-}" ]]; then
    echo "[run-engine-tests] no Python interpreter in VIRTUAL_ENV: $VIRTUAL_ENV" >&2
    exit 127
  fi
  if [[ -z "${PYTHON_BIN:-}" ]]; then
    PYTHON_BIN="$(command -v python3 || command -v python || true)"
  fi
fi
if [[ -z "$PYTHON_BIN" ]] || ! command -v "$PYTHON_BIN" >/dev/null 2>&1; then
  echo "[run-engine-tests] required Python interpreter not found: ${PYTHON_BIN:-python3/python}" >&2
  exit 127
fi
for file in scripts/validate-reactants.py scripts/formula_utils.py \
  services/ballistics-engine/scripts/audit_detonation_registration.py \
  services/ballistics-engine/data/reactants.yaml services/ballistics-engine/data/reactants.json; do
  [[ -f "$file" && -r "$file" && -s "$file" ]] || {
    echo "[run-engine-tests] required file missing, unreadable or empty: $file" >&2
    exit 1
  }
done
for suite in thermochem_validation thermochem_advanced ageing_mission_profile \
  reference_laws golden_cases evaluate_response_schema ob_pct_verification gibbs_solver_e2e; do
  file="$ENGINE_DIR/tests/test_$suite.py"
  [[ -f "$file" && -r "$file" && -s "$file" ]] || {
    echo "[run-engine-tests] required suite missing, unreadable or empty: $file" >&2
    exit 1
  }
done
"$PYTHON_BIN" -c 'import sys; assert sys.version_info.major == 3, "Python 3 is required"; import pytest'

echo "[run-engine-tests] validating reactants.yaml (CAS + OB%)..."
"$PYTHON_BIN" scripts/validate-reactants.py

echo "[run-engine-tests] detonation registration completeness gate (task #888)..."
(cd "$ENGINE_DIR" && "$PYTHON_BIN" scripts/audit_detonation_registration.py)

echo "[run-engine-tests] running ballistics-engine pytest suite..."
cd "$ENGINE_DIR"
exec "$PYTHON_BIN" -m pytest tests/ -q --tb=short
