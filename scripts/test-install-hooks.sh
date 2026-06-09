#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────────────────────
# test-install-hooks.sh
#
# Tests for the preservation logic in scripts/install-hooks.sh.
# Uses temporary directories and the _TEST_HOOKS_DIR / _TEST_SRC_DIR overrides
# so the real .git directory is never touched.
#
# Usage:  bash scripts/test-install-hooks.sh
# ─────────────────────────────────────────────────────────────────────────────
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
INSTALLER="$SCRIPT_DIR/install-hooks.sh"
SRC_HOOK="$SCRIPT_DIR/hooks/pre-commit"
SENTINEL="MANAGED-BY: mj-labs-contract-guard"

pass=0
fail=0

check() {
  local desc="$1"; shift
  if "$@" 2>/dev/null; then
    echo "  PASS: $desc"
    ((pass++)) || true
  else
    echo "  FAIL: $desc"
    ((fail++)) || true
  fi
}

# ── helpers ───────────────────────────────────────────────────────────────────

make_env() {
  local tmp="$1"
  local hooks_dir="$tmp/hooks"
  local src_dir="$tmp/src"
  mkdir -p "$hooks_dir" "$src_dir"
  cp "$SRC_HOOK" "$src_dir/pre-commit"
  echo "$hooks_dir"
}

run_installer() {
  local hooks_dir="$1"
  local src_dir
  src_dir="$(dirname "$hooks_dir")/src"
  _TEST_HOOKS_DIR="$hooks_dir" _TEST_SRC_DIR="$src_dir" bash "$INSTALLER" > /dev/null
}

echo ""
echo "=== install-hooks.sh — preservation tests ==="
echo ""

# ── Test 1: fresh install ─────────────────────────────────────────────────────
tmp1=$(mktemp -d); trap 'rm -rf "$tmp1"' EXIT
hooks1=$(make_env "$tmp1")
run_installer "$hooks1"

check "fresh install: hook written" test -f "$hooks1/pre-commit"
check "fresh install: sentinel present" grep -qF "$SENTINEL" "$hooks1/pre-commit"
check "fresh install: no .prev backup created" test ! -f "$hooks1/pre-commit.prev"

# ── Test 2: idempotent re-install (our hook already there) ────────────────────
tmp2=$(mktemp -d); trap 'rm -rf "$tmp2"' EXIT
hooks2=$(make_env "$tmp2")
run_installer "$hooks2"
run_installer "$hooks2"  # second run

check "idempotent: hook still present after re-install" test -f "$hooks2/pre-commit"
check "idempotent: sentinel still present" grep -qF "$SENTINEL" "$hooks2/pre-commit"
check "idempotent: no .prev created on re-install" test ! -f "$hooks2/pre-commit.prev"
check "idempotent: contract guard content present" grep -q "TestStaticPydanticContract" "$hooks2/pre-commit"

# ── Test 3: custom hook present — backup + wrapper written ────────────────────
tmp3=$(mktemp -d); trap 'rm -rf "$tmp3"' EXIT
hooks3=$(make_env "$tmp3")
printf '#!/usr/bin/env bash\necho "my custom hook"\nexit 0\n' > "$hooks3/pre-commit"
chmod +x "$hooks3/pre-commit"
run_installer "$hooks3"

check "custom hook: .prev backup created" test -f "$hooks3/pre-commit.prev"
check "custom hook: .prev contains original content" grep -qF "my custom hook" "$hooks3/pre-commit.prev"
check "custom hook: sentinel in new wrapper" grep -qF "$SENTINEL" "$hooks3/pre-commit"
check "custom hook: wrapper delegates to .prev" grep -q "pre-commit.prev" "$hooks3/pre-commit"

# ── Test 4: re-install after chaining (idempotent from wrapper state) ─────────
tmp4=$(mktemp -d); trap 'rm -rf "$tmp4"' EXIT
hooks4=$(make_env "$tmp4")
printf '#!/usr/bin/env bash\necho "another custom hook"\nexit 0\n' > "$hooks4/pre-commit"
chmod +x "$hooks4/pre-commit"
run_installer "$hooks4"   # first: creates wrapper + .prev
run_installer "$hooks4"   # second: should overwrite wrapper, NOT add a second .prev

check "chain re-install: .prev still has original content" grep -qF "another custom hook" "$hooks4/pre-commit.prev"
check "chain re-install: wrapper overwritten, sentinel still there" grep -qF "$SENTINEL" "$hooks4/pre-commit"
check "chain re-install: no .prev.prev created" test ! -f "$hooks4/pre-commit.prev.prev"

echo ""
echo "=== Results: $pass passed, $fail failed ==="
echo ""

[[ $fail -eq 0 ]]
