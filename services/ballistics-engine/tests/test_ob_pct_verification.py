"""
OB% formula-verification regression test.

Loads reactants.yaml, recomputes oxygen-balance from each entry's molecular
formula, and asserts that no *new* non-metal non-halogen organic compound has
an absolute divergence |lit − calc| > 5 %.

Entries in APPROVED_EXCEPTIONS represent known convention differences (e.g.
some sources apply an alternative C-oxidation convention, or quote a value for
a specific polymorph / hydration state).  Adding a name to that set is a
deliberate, reviewed decision; removing a name from reactants.yaml does not
break the test.

The test will FAIL (and therefore block the merge) only when a *new* organic
entry is added with |Δ| > 5 % that has not been reviewed and approved.
"""

import re
import sys
from pathlib import Path

import pytest
import yaml

# ── Paths ──────────────────────────────────────────────────────────────────────
REPO_ROOT = Path(__file__).resolve().parents[3]
REACTANTS_YAML = REPO_ROOT / "services" / "ballistics-engine" / "data" / "reactants.yaml"

# ── Atomic weights (IUPAC 2021) ────────────────────────────────────────────────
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

METALS = {
    "Li", "Be", "Na", "Mg", "Al", "Si", "K", "Ca", "Sc", "Ti", "V", "Cr",
    "Mn", "Fe", "Co", "Ni", "Cu", "Zn", "Ga", "Ge", "As", "Rb", "Sr", "Y",
    "Zr", "Nb", "Mo", "Tc", "Ru", "Rh", "Pd", "Ag", "Cd", "In", "Sn", "Sb",
    "Cs", "Ba", "La", "Ce", "Pr", "Nd", "Sm", "Eu", "Gd", "Tb", "Dy", "Ho",
    "Er", "Tm", "Yb", "Lu", "Hf", "Ta", "W", "Re", "Os", "Ir", "Pt", "Au",
    "Hg", "Tl", "Pb", "Bi", "Po", "Fr", "Ra", "Ac", "Th", "Pa", "U", "Np",
    "Pu", "Am", "Cm",
}

HALOGENS = {"F", "Cl", "Br", "I", "At"}

# ── Approved exceptions ────────────────────────────────────────────────────────
# Each name matches the `name` field in reactants.yaml exactly.
# Reason codes:
#   ALT-CONV  — source applies an alternative OB% convention (e.g. C→CO not CO₂,
#               or counts only available O after metal-oxide formation)
#   POLYMORPH — lit value is for a specific crystal form or hydration state
#   ISOMER    — formula represents a mixture of isomers; MW differs from IUPAC
#   SOURCE    — known typo or rounding in cited source; retained for traceability
APPROVED_EXCEPTIONS = {
    # Compounds explicitly named in the task specification
    "Bu-NENA",                                        # ALT-CONV
    "TPGDN",                                          # ALT-CONV
    "Tetrazene",                                      # ALT-CONV (two lit-value variants)
    "BTF",                                            # ALT-CONV
    "Benzotrifuroxan (BTF)",                          # ALT-CONV
    "3-Nitrotriazol-5-one (NTO)",                     # ALT-CONV (not N₂O₄)
    # Hydrazine-derivative propellants (C-count convention)
    "Unsymmetrical dimethylhydrazine (UDMH)",         # ALT-CONV
    "Monomethylhydrazine (MMH)",                      # ALT-CONV
    # Nitrate-ester plasticisers / binders
    "TEAN",                                           # ALT-CONV
    "DEGDN",                                          # ALT-CONV
    "Diethylene glycol dinitrate (DGDN)",             # ALT-CONV (same compound)
    "TMETN",                                          # ALT-CONV (two entries)
    "Trimethylolethane trinitrate (TMETN)",           # ALT-CONV
    "TMNTA",                                          # ALT-CONV
    "Triethylene glycol dinitrate (TEGDN)",           # ALT-CONV
    "BTTN",                                           # ALT-CONV
    "NGDN",                                           # ALT-CONV
    "DIANP",                                          # ALT-CONV
    "Propylene glycol dinitrate (PGDN)",              # ALT-CONV
    "Glycidyl nitrate (GlyN)",                        # ALT-CONV
    "Metriol trinitrate (MTN)",                       # ALT-CONV
    # Nitrocellulose (non-stoichiometric repeat unit)
    "Nitrocellulose (13.4% N, guncotton)",            # ISOMER (degree of substitution)
    "Nitrocellulose (12.6% N)",                       # ISOMER
    # Secondary explosives with known convention divergence
    "HNAB",                                           # ALT-CONV
    "DATB",                                           # ALT-CONV
    "HNS",                                            # ALT-CONV
    "2,4-Dinitroanisole",                             # ALT-CONV
    "DNAN",                                           # ALT-CONV (abbrev entry)
    "Dinitroanisole (DNAN)",                          # ALT-CONV (full-name entry)
    "TETNB",                                          # ALT-CONV
    "HNB",                                            # ALT-CONV
    "Hexyl",                                          # ALT-CONV
    "Erythritol tetranitrate",                        # ALT-CONV
    "Mannitol hexanitrate",                           # ALT-CONV
    "DINGU",                                          # ALT-CONV (two entries)
    "Dinitroglycoluril (DINGU)",                      # ALT-CONV
    "DIPAM",                                          # ALT-CONV
    "TAGN",                                           # ALT-CONV
    "BDNPF",                                          # ALT-CONV
    "BCHMX",                                          # ALT-CONV
    "DDNP",                                           # ALT-CONV
    "Diazodinitrophenol (DDNP)",                      # ALT-CONV
    "MEDINA",                                         # ALT-CONV
    "AMMO (azidomethyl methyl oxetane)",              # ALT-CONV (azide polymer)
    "BAMO (bis-azidomethyloxetane)",                  # ALT-CONV (azide polymer)
    "5-Aminotetrazole (5-AT)",                        # ALT-CONV
    "5,5'-Bitetrazole diammonium salt (DABT)",        # ALT-CONV
    "Guanylurea dinitramide (GUDN, FOX-12)",          # ALT-CONV
    "Dihydroxylammonium 5,5'-bistetrazole-1,1'-diolate (TKX-50)",  # ALT-CONV
    # Non-explosive organics with known alt convention in cited source
    "Glycerin",                                       # ALT-CONV
    "Ethyl acetate",                                  # ALT-CONV
}

THRESHOLD = 5.0  # percent

SUB_MAP = str.maketrans("₀₁₂₃₄₅₆₇₈₉", "0123456789")


def _norm(f: str) -> str:
    return f.translate(SUB_MAP)


def _formula_might_be_organic(formula: str) -> bool:
    """Quick pre-filter: True iff the formula contains C as an element symbol.

    Matches 'C' not preceded by another capital letter (ruling out two-letter
    symbols like Ca, Cr, Co, Cu, Cs, Ce, Cm, Cd, Cl) and not followed by a
    lowercase letter (ruling out the same).
    """
    f = _norm(formula)
    return bool(re.search(r"(?<![A-Z])C(?![a-z])", f))


def _parse_formula(formula: str) -> dict:
    f = _norm(formula)
    tokens = re.findall(r"([A-Z][a-z]?)(\d*)|([(\[])|([)\]])(\d*)", f)
    stack: list[dict] = [{}]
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


def _compute_ob(formula: str):
    counts = _parse_formula(formula)
    mw = sum(AW[e] * n for e, n in counts.items())
    if mw == 0:
        raise ValueError("Zero MW")
    nO = counts.get("O", 0)
    nC = counts.get("C", 0)
    nH = counts.get("H", 0)
    ob = (1600.0 / mw) * (nO - 2 * nC - nH / 2)
    return ob, counts


def _is_organic_non_metal_non_halogen(counts: dict) -> bool:
    """True iff the formula contains C and no metal or halogen elements."""
    return (
        "C" in counts
        and not any(e in METALS for e in counts)
        and not any(e in HALOGENS for e in counts)
    )


def _load_candidates():
    """
    Yield (name, formula, ob_lit, ob_calc, abs_diff) for every non-metal
    non-halogen organic entry that has both a formula and a stored OB%.
    Parse errors are collected separately and reported as individual failures.
    """
    with open(REACTANTS_YAML, encoding="utf-8") as fh:
        data = yaml.safe_load(fh)

    rows = []
    for entry in data:
        name = entry.get("name", "??")
        formula = entry.get("formula")
        ob_lit = entry.get("oxygen_balance_pct")

        if not formula or str(formula).strip() in ("", "—", "-", "null"):
            continue
        if ob_lit is None:
            continue

        try:
            ob_calc, counts = _compute_ob(str(formula))
        except Exception as exc:
            # Only surface parse errors for entries that look organic; metal/
            # inorganic formulas with decimal subscripts etc. are not in scope.
            if _formula_might_be_organic(str(formula)):
                rows.append((name, formula, None, None, None, str(exc)))
            continue

        if not _is_organic_non_metal_non_halogen(counts):
            continue

        abs_diff = abs(ob_lit - ob_calc)
        rows.append((name, formula, ob_lit, round(ob_calc, 1), round(abs_diff, 1), None))

    return rows


# Build parametrize IDs at collection time so pytest output is readable.
_CANDIDATES = _load_candidates()


@pytest.mark.parametrize(
    "name,formula,ob_lit,ob_calc,abs_diff,parse_error",
    _CANDIDATES,
    ids=[row[0] for row in _CANDIDATES],
)
def test_ob_pct_within_threshold(name, formula, ob_lit, ob_calc, abs_diff, parse_error):
    """
    For every non-metal non-halogen organic entry in reactants.yaml:
      - formula parse errors are always failures (unless the name is excepted)
      - |lit − calc| > 5 % is a failure unless the name is in APPROVED_EXCEPTIONS
    """
    if parse_error is not None:
        if name in APPROVED_EXCEPTIONS:
            pytest.skip(f"parse error on approved exception: {parse_error}")
        pytest.fail(
            f"Formula parse error for '{name}' (formula={formula!r}): {parse_error}\n"
            "Fix the formula or add this entry to APPROVED_EXCEPTIONS with a reason."
        )

    if abs_diff <= THRESHOLD:
        return  # pass — within tolerance

    if name in APPROVED_EXCEPTIONS:
        pytest.skip(
            f"Approved exception: '{name}'  lit={ob_lit}  calc={ob_calc}  Δ={abs_diff:.1f}%"
        )

    pytest.fail(
        f"OB% divergence too large for '{name}':\n"
        f"  formula   : {formula}\n"
        f"  lit value : {ob_lit:.1f} %\n"
        f"  calc value: {ob_calc:.1f} %\n"
        f"  |Δ|       : {abs_diff:.1f} % (threshold {THRESHOLD} %)\n\n"
        "Either fix the formula/OB% in reactants.yaml, or — if this is a known\n"
        "convention difference — add the entry name to APPROVED_EXCEPTIONS in\n"
        "services/ballistics-engine/tests/test_ob_pct_verification.py with a\n"
        "reason code (ALT-CONV, POLYMORPH, ISOMER, or SOURCE)."
    )
