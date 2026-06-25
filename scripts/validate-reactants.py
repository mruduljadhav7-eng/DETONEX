#!/usr/bin/env python3
"""
Validate services/ballistics-engine/data/reactants.yaml for required fields.

Checks:
  1. Every entry has a non-null `cas` field.
  2. Every entry whose formula contains C, H, or O has a non-null
     `oxygen_balance_pct` field.

Exits non-zero and prints a clear list of offending entries on failure.

Run from workspace root:
  python3 scripts/validate-reactants.py
"""

from __future__ import annotations

import re
import sys
from pathlib import Path

try:
    import yaml
except ImportError:
    print("ERROR: PyYAML not installed — run: pip install pyyaml", file=sys.stderr)
    sys.exit(1)

ROOT = Path(__file__).resolve().parent.parent
YAML_SRC = ROOT / "services" / "ballistics-engine" / "data" / "reactants.yaml"

UNICODE_SUBSCRIPT_MAP = str.maketrans(
    "₀₁₂₃₄₅₆₇₈₉", "0123456789"
)


def formula_contains_cho(formula: str | None) -> bool:
    """Return True if the formula contains C, H, or O (as element symbols)."""
    if not formula:
        return False
    normalized = formula.translate(UNICODE_SUBSCRIPT_MAP)
    # Strip numeric digits so we only look at element letters
    letters_only = re.sub(r"[0-9]", "", normalized)
    # Match standalone C, H, O (not part of longer element names like Cl, Co, Os, etc.)
    # Strategy: tokenize as element symbols (uppercase letter followed by optional lowercase)
    elements = re.findall(r"[A-Z][a-z]?", letters_only)
    return any(el in {"C", "H", "O"} for el in elements)


def main() -> None:
    if not YAML_SRC.exists():
        print(f"ERROR: Source not found: {YAML_SRC}", file=sys.stderr)
        sys.exit(1)

    with YAML_SRC.open(encoding="utf-8") as fh:
        data = yaml.safe_load(fh)

    if not isinstance(data, list):
        print("ERROR: YAML root must be a list of reactant entries", file=sys.stderr)
        sys.exit(1)

    missing_cas: list[str] = []
    missing_ob: list[str] = []

    for i, entry in enumerate(data):
        if not isinstance(entry, dict):
            continue
        name = entry.get("name") or f"<entry {i}>"

        if not entry.get("cas"):
            missing_cas.append(name)

        if formula_contains_cho(entry.get("formula")) and entry.get("oxygen_balance_pct") is None:
            missing_ob.append(name)

    errors: list[str] = []

    if missing_cas:
        errors.append(
            f"Missing `cas` ({len(missing_cas)} entries):\n"
            + "\n".join(f"  - {n}" for n in missing_cas)
        )

    if missing_ob:
        errors.append(
            f"Missing `oxygen_balance_pct` for C/H/O-containing compounds "
            f"({len(missing_ob)} entries):\n"
            + "\n".join(f"  - {n}" for n in missing_ob)
        )

    if errors:
        print("validate-reactants: FAILED\n", file=sys.stderr)
        for block in errors:
            print(block, file=sys.stderr)
        sys.exit(1)

    print(f"validate-reactants: OK — {len(data)} entries, all required fields present.")


if __name__ == "__main__":
    main()
