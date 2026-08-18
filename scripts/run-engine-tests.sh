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

ENGINE_DIR="services/ballistics-engine"

# Use the explicit .pythonlibs interpreter rather than bare `python`/`python3`.
# Depending on which Nix packages are installed, a generic `python3` module
# can shadow it on PATH with an ABI-incompatible interpreter (e.g. Python
# 3.12 when the installed native extensions — pydantic_core, rdkit, numpy —
# were compiled for the project's pinned Python 3.11), causing
# "ModuleNotFoundError" / "No module named pytest" failures that have nothing
# to do with the test suite itself.
PYTHON_BIN="/home/runner/workspace/.pythonlibs/bin/python3"

if [[ ! -d "$ENGINE_DIR/tests" ]]; then
  echo "[run-engine-tests] $ENGINE_DIR/tests not found — skipping." >&2
  exit 0
fi

echo "[run-engine-tests] validating reactants.yaml (CAS + OB%)..."
"$PYTHON_BIN" scripts/validate-reactants.py

echo "[run-engine-tests] detonation registration completeness gate (task #888)..."
(cd "$ENGINE_DIR" && "$PYTHON_BIN" scripts/audit_detonation_registration.py)

echo "[run-engine-tests] running ballistics-engine pytest suite..."
cd "$ENGINE_DIR"
exec "$PYTHON_BIN" -m pytest tests/ -q --tb=short
