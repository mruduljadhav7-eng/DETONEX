#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────────────────────
# install-hooks.sh
#
# Copies tracked hook sources from scripts/hooks/ into .git/hooks/ and makes
# them executable.  Run once after cloning or pulling to activate local hooks:
#
#   bash scripts/install-hooks.sh
#
# Idempotent — safe to re-run after updating hook sources.
# ─────────────────────────────────────────────────────────────────────────────
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(git -C "$SCRIPT_DIR" rev-parse --show-toplevel)"
HOOKS_DIR="$REPO_ROOT/.git/hooks"
SRC_DIR="$REPO_ROOT/scripts/hooks"

install_hook() {
  local name="$1"
  local src="$SRC_DIR/$name"
  local dst="$HOOKS_DIR/$name"

  if [[ ! -f "$src" ]]; then
    echo "[install-hooks] warning: $src not found — skipping $name"
    return
  fi

  cp "$src" "$dst"
  chmod +x "$dst"
  echo "[install-hooks] installed $name → .git/hooks/$name"
}

install_hook pre-commit

echo "[install-hooks] done."
