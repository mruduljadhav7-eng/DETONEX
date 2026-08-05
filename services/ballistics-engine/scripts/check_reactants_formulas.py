#!/usr/bin/env python3
"""
check_reactants_formulas.py — Validate CHNO formula coverage in reactants.json
================================================================================
This script is used as a CI / pre-commit quality gate.  It parses every entry
in data/reactants.json and reports which entries cannot be resolved to a CHNO
formula by the Gibbs-solver fallback chain (_CHNO_FORMULA → _REACTANT_CHNO_CACHE).

Exit codes:
  0 — all entries of interest are resolvable (or are expected non-CHNO inerts)
  1 — one or more ORGANIC binder/plasticiser/wax/fuel class entries are
      unresolvable AND are not on the known-exceptions list

Usage:
  python3 scripts/check_reactants_formulas.py            # report + gate
  python3 scripts/check_reactants_formulas.py --report   # report only, always exit 0
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

# Allow running from the repo root or from this file's parent directory.
_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(_ROOT))

from app.services.detonation import (
    _CHNO_FORMULA,
    _REACTANT_CHNO_CACHE,
    _norm,
    _parse_formula_chno,
)

# ---------------------------------------------------------------------------
# Configuration
# ---------------------------------------------------------------------------

DATA_FILE = _ROOT / "data" / "reactants.json"

# Classes that contribute CHNO atoms to a propellant formulation.  Entries in
# these classes that are unresolvable will trigger a non-zero exit code.
ORGANIC_CLASSES = {
    "binder",
    "plasticiser",
    "plasticizer",
    "wax",
    "polymer",
    "fuel",
    "fuel_additive",
    "solvent",
    "surfactant",
    "additive",
    "sensitiser",
    "sensitizer",
}

# Classes that are legitimately CHNO-free.  Unresolvable entries here are
# informational only and do not affect the exit code.
INERT_CLASSES = {
    "metal_fuel",
    "nanomaterial",
    "inorganic_oxidiser",
    "inorganic",
    "inert",
    "coolant",
    "ballistic_modifier",
}

# Known entries whose formulas are intentionally generic/proprietary and cannot
# be reduced to a single molecular formula.  These are accepted exceptions and
# do NOT trigger a non-zero exit.  Add entries here when a new component is
# introduced whose composition is genuinely unknown or variable.
KNOWN_EXCEPTIONS: frozenset[str] = frozenset(
    _norm(n)
    for n in [
        # Generic / trade-name polymers with variable composition
        "Polyurethane (generic)",
        "Polyurethane binder (generic)",
        "Polyurethane (HTPB+MDI)",
        "Polyurethane (HTPB+IPDI)",
        "Polyurethane (HTPB/TDI)",
        "Polyurethane (HTPB/MDI/BDO)",
        "Polyester binder (generic)",
        "Epoxy novolac resin",
        "Phenolic resin (resole)",
        "Laminac polyester",
        "Laminac 4116 (polyester)",
        "Loctite 9340 (epoxy)",
        "HTPB-based polyol (Acclaim 4200)",
        "Cellulose acetate butyrate (CAB)",
        "Cellulose acetate (CA)",
        "Cyanoethylcellulose",
        # Complex natural / biological mixtures
        "Shellac",
        "Shellac (bleached)",
        "Red gum (Xanthorrhoea resin)",
        "Gum arabic",
        "Lecithin",
        "Lecithin (bonding agent)",
        "Lecithin (soya)",
        # Proprietary bonding agents / additives (trade names, no public formula)
        "Tepanol HX-880",
        "Tepanol (HX-878)",
        "Polybond HX-752",
        "HX-880 bonding agent",
        "BITA (butylated triphenylamine)",
        "HTPB/AN adhesion promoter package",
        "HTPB/Paraffin wax fuel (hybrid)",
        "EL-836 (energetic propellant formulation)",
        "Yellow dye (Sudan Yellow 146)",
        # Other generics / mixtures
        "Turpentine",
        "BITA (bisaziridinyl)",
        # Multi-monomer copolymers whose composition is a variable mole
        # ratio set by the manufacturing grade, not a fixed molecular
        # formula. _parse_formula_chno deliberately refuses to guess a
        # ratio for "(A-B-C)n"/"(A\u00b7B\u00b7C)n"-style catalog formulas
        # (task #823) rather than silently mis-parsing them the way the
        # old regex parser did, so these fall through to this exception
        # list and are excluded from the Gibbs solver with a warning
        # instead of contributing wrong atom counts.
        "PBAN (Thiokol TP-H-1898)",
        "PBAN (polybutadiene acrylic acid acrylonitrile)",
        "PBAA (polybutadiene acrylic acid)",
        "PBAA/CTPB blend",
        "CTPB (carboxyl-terminated polybutadiene)",
        "ATPB (amine-terminated polybutadiene)",
        "Nitrile butadiene rubber",
        "Styrene-butadiene rubber",
        "SEBS (styrene-ethylene-butylene-styrene)",
        "SBS (styrene-butadiene-styrene)",
        "Kraton G1650 (SEBS)",
        "Kraton D1101 (SBS)",
        "Hydrogenated polyisoprene (SEPS)",
        "Viton A (fluoroelastomer)",
        "Viton A (FKM)",
        "Viton A (FKM fluoroelastomer)",
        "Viton B (fluoroelastomer)",
        "Kel-F 800 (CTFE/VDF copolymer)",
        "Kel-F 800 (PCTFE/VF2 copolymer)",
        "Estane 5703 (TPU)",
        "Estane 5702-F1 (TPU)",
        "Cellulose acetate butyrate",
        "Ethyl cellulose",
        "Chlorosulfonated polyethylene",
        # Energetic (azide/nitrato-ether) copolymer binders — proprietary
        # or lot-variable co-monomer ratios, no single published formula.
        "BAMO-THF copolymer (50:50)",
        "BAMO-THF copolymer (75:25)",
        "BAMO-AMMO copolymer (50:50)",
        "BAMO/THF copolymer",
        "BAMO/AMMO copolymer",
        "GLYN-GAP copolymer",
        "GAP-THF copolymer",
        "PDADN (polyDian-diamine nitrate)",
        "Energetic thermoplastic elastomer (ETPE)",
        "Nitrated HTPB (NHTPB)",
        "PolyGLYN-co-NiMMO",
        "Polyazidopropanol (PAMP)",
        "Azidomethylazide polyether",
    ]
)

# ---------------------------------------------------------------------------
# Main logic
# ---------------------------------------------------------------------------


def _is_resolvable(name: str, formula: str | None) -> bool:
    """Return True if the engine can resolve this compound to a CHNO dict."""
    key = _norm(name)
    if key in _CHNO_FORMULA:
        return True
    if key in _REACTANT_CHNO_CACHE:
        return True
    # Direct formula parse (catches entries whose name alias wasn't indexed)
    if formula and _parse_formula_chno(formula) is not None:
        return True
    return False


def run(report_only: bool = False) -> int:
    with open(DATA_FILE, encoding="utf-8") as fh:
        payload = json.load(fh)

    reactants: list[dict] = payload.get("reactants", [])

    total = len(reactants)
    resolvable = 0
    unresolvable_organic: list[dict] = []
    unresolvable_inert: list[dict] = []
    unresolvable_other: list[dict] = []

    for entry in reactants:
        name = entry.get("name", "")
        formula = entry.get("formula") or ""
        cls = (entry.get("class") or "").lower()

        if _is_resolvable(name, formula):
            resolvable += 1
            continue

        # Not resolvable — categorise
        if cls in ORGANIC_CLASSES:
            if _norm(name) in KNOWN_EXCEPTIONS:
                unresolvable_other.append(entry)  # accepted exception
            else:
                unresolvable_organic.append(entry)  # ← CI gate triggers here
        elif cls in INERT_CLASSES:
            unresolvable_inert.append(entry)
        else:
            if _norm(name) in KNOWN_EXCEPTIONS:
                unresolvable_other.append(entry)
            else:
                unresolvable_other.append(entry)

    # ── Report ───────────────────────────────────────────────────────────────
    print(f"reactants.json formula coverage report")
    print(f"  Total entries          : {total}")
    print(f"  Resolvable to CHNO     : {resolvable}")
    print(f"  Unresolvable (metals/inerts — expected)  : {len(unresolvable_inert)}")
    print(f"  Unresolvable (known exceptions — accepted): {len(unresolvable_other)}")
    print(f"  Unresolvable (organic, FAILING)           : {len(unresolvable_organic)}")

    if unresolvable_inert:
        print("\nInert / metal-fuel entries without CHNO (informational):")
        for e in unresolvable_inert:
            print(f"  [{e.get('class','?'):20s}]  {e['name']!r:50s}  formula={e.get('formula')!r}")

    if unresolvable_other:
        print("\nAccepted exceptions (known-placeholder or unknown-class entries):")
        for e in unresolvable_other:
            print(f"  [{e.get('class','?'):20s}]  {e['name']!r:50s}  formula={e.get('formula')!r}")

    if unresolvable_organic:
        print("\n❌ ORGANIC BINDER/PLASTICISER ENTRIES WITHOUT A PARSEABLE FORMULA:")
        print("   These will silently contribute no atoms to the Gibbs solver.")
        print("   Add an explicit molecular formula to reactants.json, or add the")
        print("   entry to KNOWN_EXCEPTIONS in this script if the composition is")
        print("   genuinely unknown.\n")
        for e in unresolvable_organic:
            print(
                f"  [{e.get('class','?'):20s}]  {e['name']!r:50s}"
                f"  formula={e.get('formula')!r}"
                f"  cas={e.get('cas')!r}"
            )
        if not report_only:
            return 1

    print("\n✓ Formula coverage gate passed.")
    return 0


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--report",
        action="store_true",
        help="Print report only; always exit 0 (no CI gate).",
    )
    args = parser.parse_args()
    sys.exit(run(report_only=args.report))
