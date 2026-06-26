#!/usr/bin/env python3
"""
Convert services/ballistics-engine/data/reactants.yaml
→ artifacts/chem-lab/public/reactants.json

Run from workspace root:
  python3 scripts/build-reactants-json.py

The output JSON is the offline-fallback bundle consumed by the BallisticsPage
component picker when the ballistics engine is unreachable or
VITE_OFFLINE_MODE=true is set.

OB% auto-computation
---------------------
When oxygen_balance_pct is null in the YAML *and* the compound does not use the
extended oxide-formation convention (ob_convention != "extended" and
class != "metal_fuel"), the script derives OB% from the molecular formula using
the standard formula:

    OB% = (1600 / MW) * (nO − 2·nC − nH/2)

Auto-computed values are rounded to one decimal place and flagged with
ob_auto_computed: true in the JSON so consumers can distinguish them from
hand-entered literature values.  If MW cannot be determined (unknown elements
or unparsable formula) the field stays null and a warning is printed.
"""

from __future__ import annotations

import json
import os
import sys
from pathlib import Path

try:
    import yaml
except ImportError:
    print("ERROR: PyYAML not installed — run: pip install pyyaml", file=sys.stderr)
    sys.exit(1)

ROOT = Path(__file__).resolve().parent.parent
YAML_SRC = ROOT / "services" / "ballistics-engine" / "data" / "reactants.yaml"
# Frontend offline bundle (served by Vite)
JSON_DST = ROOT / "artifacts" / "chem-lab" / "public" / "reactants.json"
# Backend sidecar (read by the ballistics-engine API router as fast-path)
JSON_BACKEND = ROOT / "services" / "ballistics-engine" / "data" / "reactants.json"

# Add scripts/ to path so formula_utils can be imported from either CWD.
sys.path.insert(0, str(Path(__file__).resolve().parent))
from formula_utils import compute_ob_pct, formula_contains_cho


def _should_auto_compute(entry: dict) -> bool:
    """Return True when OB% auto-computation via the standard formula is appropriate."""
    if entry.get("ob_convention") == "extended":
        return False
    if entry.get("class") == "metal_fuel":
        return False
    return True


def main() -> None:
    if not YAML_SRC.exists():
        print(f"ERROR: Source not found: {YAML_SRC}", file=sys.stderr)
        sys.exit(1)

    with YAML_SRC.open(encoding="utf-8") as fh:
        data = yaml.safe_load(fh)

    if not isinstance(data, list):
        print("ERROR: YAML root must be a list of reactant entries", file=sys.stderr)
        sys.exit(1)

    # Normalise each entry: fill missing keys with None so the JSON schema is stable
    FIELDS = [
        "name", "cas", "formula", "hf_kj_mol", "density_g_cm3",
        "oxygen_balance_pct", "class", "sources",
        # Extended properties (null when not available in literature)
        "impact_sensitivity_h50_cm", "friction_sensitivity_n", "esd_mj",
        "melting_point_c", "decomp_onset_c", "heat_of_explosion_kj_g",
        "cea_species",
        # OB% convention metadata.
        # ob_convention: "extended" when the literature OB% was computed with
        #   the oxide-formation formula rather than the standard C-H-O-N
        #   expression.  Set on all metal_fuel entries and specific inorganic
        #   compounds (NTO, Barium nitrate, Sodium perchlorate).
        # ob_note: free-text explanation for entries where the derivation needs
        #   a source-specific note (e.g. conflicting values across references).
        "ob_convention",
        "ob_note",
    ]

    auto_computed: list[str] = []
    skipped_no_mw: list[str] = []

    normalised = []
    for i, entry in enumerate(data):
        if not isinstance(entry, dict) or not entry.get("name"):
            print(f"WARNING: skipping entry {i} — missing 'name'", file=sys.stderr)
            continue

        row: dict = {f: entry.get(f) for f in FIELDS}
        row["ob_auto_computed"] = False

        # Ensure sources is always a list
        if not isinstance(row["sources"], list):
            row["sources"] = [row["sources"]] if row["sources"] else []

        # Auto-compute OB% when the YAML omits it and the standard formula applies
        if row["oxygen_balance_pct"] is None and formula_contains_cho(row["formula"]):
            if _should_auto_compute(entry):
                ob = compute_ob_pct(row["formula"])
                if ob is not None:
                    row["oxygen_balance_pct"] = ob
                    row["ob_auto_computed"] = True
                    auto_computed.append(row["name"])
                else:
                    skipped_no_mw.append(row["name"])

        normalised.append(row)

    if auto_computed:
        print(
            f"Auto-computed OB% for {len(auto_computed)} entr"
            f"{'y' if len(auto_computed) == 1 else 'ies'}:",
            file=sys.stderr,
        )
        for n in auto_computed:
            print(f"  + {n}", file=sys.stderr)

    if skipped_no_mw:
        print(
            f"WARNING: Could not compute OB% (MW indeterminate) for "
            f"{len(skipped_no_mw)} entr"
            f"{'y' if len(skipped_no_mw) == 1 else 'ies'}:",
            file=sys.stderr,
        )
        for n in skipped_no_mw:
            print(f"  ? {n}", file=sys.stderr)

    payload = {"version": 1, "count": len(normalised), "reactants": normalised}

    JSON_DST.parent.mkdir(parents=True, exist_ok=True)
    with JSON_DST.open("w", encoding="utf-8") as fh:
        json.dump(payload, fh, ensure_ascii=False, indent=2)
    print(f"Written {len(normalised)} entries → {JSON_DST.relative_to(ROOT)}")

    JSON_BACKEND.parent.mkdir(parents=True, exist_ok=True)
    with JSON_BACKEND.open("w", encoding="utf-8") as fh:
        json.dump(payload, fh, ensure_ascii=False, indent=2)
    print(f"Written {len(normalised)} entries → {JSON_BACKEND.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
