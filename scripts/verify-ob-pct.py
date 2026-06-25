#!/usr/bin/env python3
"""
Task #529 — OB% verification script
Parses reactants.yaml, computes OB% from formula+MW, compares to stored value.
OB% = (1600 / MW) * (nO - 2*nC - nH/2)
"""
import sys, re

try:
    import yaml
except ImportError:
    sys.exit("pyyaml not installed — run: pip install pyyaml")

# ── Atomic weights (IUPAC 2021 standard) ──────────────────────────────────────
AW = {
    "H": 1.008, "He": 4.003, "Li": 6.941, "Be": 9.012, "B": 10.811,
    "C": 12.011, "N": 14.007, "O": 15.999, "F": 18.998, "Ne": 20.180,
    "Na": 22.990, "Mg": 24.305, "Al": 26.982, "Si": 28.086, "P": 30.974,
    "S": 32.065, "Cl": 35.453, "Ar": 39.948, "K": 39.098, "Ca": 40.078,
    "Sc": 44.956, "Ti": 47.867, "V": 50.942, "Cr": 51.996, "Mn": 54.938,
    "Fe": 55.845, "Co": 58.933, "Ni": 58.693, "Cu": 63.546, "Zn": 65.38,
    "Ga": 69.723, "Ge": 72.630, "As": 74.922, "Se": 78.971, "Br": 79.904,
    "Kr": 83.798, "Rb": 85.468, "Sr": 87.62, "Y": 88.906, "Zr": 91.224,
    "Nb": 92.906, "Mo": 95.96, "Tc": 98.0, "Ru": 101.07, "Rh": 102.906,
    "Pd": 106.42, "Ag": 107.868, "Cd": 112.414, "In": 114.818,
    "Sn": 118.710, "Sb": 121.760, "Te": 127.6, "I": 126.904, "Xe": 131.293,
    "Cs": 132.905, "Ba": 137.327, "La": 138.905, "Ce": 140.116,
    "Pr": 140.908, "Nd": 144.242, "Sm": 150.36, "Eu": 151.964,
    "Gd": 157.25, "Tb": 158.925, "Dy": 162.500, "Ho": 164.930,
    "Er": 167.259, "Tm": 168.934, "Yb": 173.054, "Lu": 174.967,
    "Hf": 178.49, "Ta": 180.948, "W": 183.84, "Re": 186.207, "Os": 190.23,
    "Ir": 192.217, "Pt": 195.084, "Au": 196.967, "Hg": 200.592,
    "Tl": 204.383, "Pb": 207.2, "Bi": 208.980, "Po": 209.0, "At": 210.0,
    "Rn": 222.0, "Fr": 223.0, "Ra": 226.0, "Ac": 227.0, "Th": 232.038,
    "Pa": 231.036, "U": 238.029, "Np": 237.0, "Pu": 244.0, "Am": 243.0,
    "Cm": 247.0,
}

SUB_MAP = str.maketrans("₀₁₂₃₄₅₆₇₈₉", "0123456789")


def norm_formula(f: str) -> str:
    return f.translate(SUB_MAP)


def parse_formula(formula: str) -> dict:
    f = norm_formula(formula)
    tokens = re.findall(r'([A-Z][a-z]?)(\d*)|([(\[])|([)\]])(\d*)', f)
    stack = [{}]
    for elem, cnt, op, cp, rep in tokens:
        if op:
            stack.append({})
        elif cp:
            top = stack.pop()
            n = int(rep) if rep else 1
            for e, c in top.items():
                stack[-1][e] = stack[-1].get(e, 0) + c * n
        elif elem:
            n = int(cnt) if cnt else 1
            stack[-1][elem] = stack[-1].get(elem, 0) + n
    return stack[0]


def mw_from_counts(counts: dict) -> float:
    mw = 0.0
    for elem, n in counts.items():
        if elem not in AW:
            raise KeyError(f"Unknown element: {elem}")
        mw += AW[elem] * n
    return mw


def compute_ob(formula: str):
    """Return (computed_ob_pct, mw). Raises on bad formula."""
    counts = parse_formula(formula)
    mw = mw_from_counts(counts)
    nO = counts.get("O", 0)
    nC = counts.get("C", 0)
    nH = counts.get("H", 0)
    ob = (1600 / mw) * (nO - 2 * nC - nH / 2)
    return ob, mw


with open("services/ballistics-engine/data/reactants.yaml", encoding="utf-8") as fh:
    data = yaml.safe_load(fh)

results = []
errors = []
no_data = []

for entry in data:
    name = entry.get("name", "??")
    formula = entry.get("formula")
    ob_lit = entry.get("oxygen_balance_pct")
    sources = entry.get("sources", [])

    if not formula or str(formula).strip() in ("", "—", "-", "null"):
        no_data.append(name)
        continue
    if ob_lit is None:
        no_data.append(name)
        continue

    try:
        ob_calc, mw = compute_ob(str(formula))
    except Exception as e:
        errors.append((name, formula, str(e)))
        continue

    diff = ob_lit - ob_calc
    results.append({
        "name": name,
        "formula": formula,
        "ob_lit": ob_lit,
        "ob_calc": round(ob_calc, 1),
        "diff": round(diff, 1),
        "abs_diff": round(abs(diff), 1),
        "mw": round(mw, 3),
        "sources": sources,
    })

results.sort(key=lambda x: x["abs_diff"], reverse=True)

print(f"=== OB% Verification: {len(results)} entries analysed | "
      f"{len(errors)} parse errors | {len(no_data)} skipped (no formula/OB%) ===\n")
print(f"{'Name':<42} {'Formula':<22} {'Lit':>7} {'Calc':>7} {'Δ':>7}  MW")
print("-" * 100)
for r in results[:40]:
    flag = " *** >5%" if r["abs_diff"] > 5 else ("  >2%" if r["abs_diff"] > 2 else "")
    print(
        f"{r['name']:<42} {str(r['formula']):<22} "
        f"{r['ob_lit']:>7.1f} {r['ob_calc']:>7.1f} {r['diff']:>+7.1f}{flag}"
    )

print(f"\n=== Parse errors ({len(errors)}) ===")
for name, formula, err in errors:
    print(f"  {name}: {formula!r}  ->  {err}")

over5 = [r for r in results if r["abs_diff"] > 5]
print(f"\n=== Entries with |Δ| > 5% ({len(over5)}) ===")
for r in over5:
    print(
        f"  {r['name']:<44} lit={r['ob_lit']:>7.1f}  calc={r['ob_calc']:>7.1f}"
        f"  Δ={r['diff']:>+7.1f}  MW={r['mw']}  formula={r['formula']}"
        f"  src={r['sources']}"
    )

over2 = [r for r in results if 2 < r["abs_diff"] <= 5]
print(f"\n=== Entries with 2% < |Δ| ≤ 5% ({len(over2)}) ===")
for r in over2:
    print(
        f"  {r['name']:<44} lit={r['ob_lit']:>7.1f}  calc={r['ob_calc']:>7.1f}"
        f"  Δ={r['diff']:>+7.1f}  MW={r['mw']}  formula={r['formula']}"
    )
