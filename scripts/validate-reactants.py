#!/usr/bin/env python3
"""
Validate services/ballistics-engine/data/reactants.yaml for required fields.

Checks:
  1. Every entry has a non-null `cas` field.
  2. Every entry whose formula contains C, H, or O has a non-null
     `oxygen_balance_pct` field OR an OB% that can be auto-computed from the
     formula using the standard C/H/O/N formula.

     Entries with ob_convention: "extended" or class: "metal_fuel" must have
     their OB% hand-entered in the YAML (auto-computation does not apply to
     the extended oxide-formation convention).

Exits non-zero and prints a clear list of offending entries on failure.

Run from workspace root:
  python3 scripts/validate-reactants.py
"""

from __future__ import annotations

import sys
from pathlib import Path

try:
    import yaml
except ImportError:
    print("ERROR: PyYAML not installed — run: pip install pyyaml", file=sys.stderr)
    sys.exit(1)

ROOT = Path(__file__).resolve().parent.parent
YAML_SRC = ROOT / "services" / "ballistics-engine" / "data" / "reactants.yaml"

# Import shared formula utilities from the same scripts/ directory.
sys.path.insert(0, str(Path(__file__).resolve().parent))
from formula_utils import compute_ob_pct, formula_contains_cho


def _uses_extended_convention(entry: dict) -> bool:
    """Return True when the entry uses the oxide-formation OB% convention."""
    return entry.get("ob_convention") == "extended" or entry.get("class") == "metal_fuel"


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
    auto_computed: list[str] = []

    for i, entry in enumerate(data):
        if not isinstance(entry, dict):
            continue
        name = entry.get("name") or f"<entry {i}>"

        if not entry.get("cas"):
            missing_cas.append(name)

        formula = entry.get("formula")
        if formula_contains_cho(formula):
            ob_present = entry.get("oxygen_balance_pct") is not None
            if not ob_present:
                if _uses_extended_convention(entry):
                    # Extended-convention entries must have hand-entered OB%.
                    missing_ob.append(name)
                else:
                    # Try auto-computing from the formula.
                    ob = compute_ob_pct(formula)
                    if ob is not None:
                        auto_computed.append(name)
                    else:
                        missing_ob.append(name)

    if auto_computed:
        print(
            f"NOTE: OB% absent but auto-computable for "
            f"{len(auto_computed)} entr"
            f"{'y' if len(auto_computed) == 1 else 'ies'} "
            f"(build-reactants-json.py will fill these at build time):"
        )
        for n in auto_computed:
            print(f"  ~ {n}")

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
            + "\n  (OB% must be hand-entered when MW is indeterminate or the "
            "extended oxide-formation convention applies)"
        )

    if errors:
        print("validate-reactants: FAILED\n", file=sys.stderr)
        for block in errors:
            print(block, file=sys.stderr)
        sys.exit(1)

    total = len(data)
    print(
        f"validate-reactants: OK — {total} entries, all required fields present"
        + (f" ({len(auto_computed)} OB% values will be auto-computed at build time)" if auto_computed else "")
        + "."
    )


if __name__ == "__main__":
    main()
