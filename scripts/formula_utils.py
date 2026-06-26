#!/usr/bin/env python3
"""
Molecular formula parsing and oxygen-balance calculation utilities.

Used by build-reactants-json.py and validate-reactants.py to auto-compute
OB% for standard C/H/O/N compounds when the field is absent from the YAML.

Standard OB% formula (C/H/O/N compounds):
    OB% = (1600 / MW) * (nO − 2·nC − nH/2)

The extended oxide-formation convention used for metal fuels and certain
inorganic compounds is NOT handled here — those entries must retain their
hand-entered oxygen_balance_pct values.
"""

from __future__ import annotations

import re

UNICODE_SUBSCRIPT_MAP = str.maketrans("₀₁₂₃₄₅₆₇₈₉", "0123456789")

ATOMIC_WEIGHTS: dict[str, float] = {
    "H": 1.008,
    "He": 4.003,
    "Li": 6.941,
    "Be": 9.012,
    "B": 10.811,
    "C": 12.011,
    "N": 14.007,
    "O": 15.999,
    "F": 18.998,
    "Ne": 20.180,
    "Na": 22.990,
    "Mg": 24.305,
    "Al": 26.982,
    "Si": 28.086,
    "P": 30.974,
    "S": 32.06,
    "Cl": 35.45,
    "Ar": 39.948,
    "K": 39.098,
    "Ca": 40.078,
    "Ti": 47.867,
    "V": 50.942,
    "Cr": 51.996,
    "Mn": 54.938,
    "Fe": 55.845,
    "Co": 58.933,
    "Ni": 58.693,
    "Cu": 63.546,
    "Zn": 65.38,
    "Ga": 69.723,
    "Ge": 72.630,
    "As": 74.922,
    "Se": 78.971,
    "Br": 79.904,
    "Kr": 83.798,
    "Rb": 85.468,
    "Sr": 87.62,
    "Y": 88.906,
    "Zr": 91.224,
    "Nb": 92.906,
    "Mo": 95.96,
    "Ru": 101.07,
    "Rh": 102.906,
    "Pd": 106.42,
    "Ag": 107.868,
    "Cd": 112.411,
    "In": 114.818,
    "Sn": 118.710,
    "Sb": 121.760,
    "Te": 127.60,
    "I": 126.904,
    "Xe": 131.293,
    "Cs": 132.905,
    "Ba": 137.327,
    "La": 138.905,
    "Ce": 140.116,
    "Pr": 140.908,
    "Nd": 144.242,
    "Sm": 150.36,
    "Eu": 151.964,
    "Gd": 157.25,
    "Tb": 158.925,
    "Dy": 162.500,
    "Ho": 164.930,
    "Er": 167.259,
    "Tm": 168.934,
    "Yb": 173.054,
    "Lu": 174.967,
    "Hf": 178.49,
    "Ta": 180.948,
    "W": 183.84,
    "Re": 186.207,
    "Os": 190.23,
    "Ir": 192.217,
    "Pt": 195.084,
    "Au": 196.967,
    "Hg": 200.592,
    "Tl": 204.383,
    "Pb": 207.2,
    "Bi": 208.980,
}


def _read_number(s: str, pos: int) -> tuple[int, int]:
    """Read an optional integer at position pos; returns (value, new_pos)."""
    start = pos
    while pos < len(s) and s[pos].isdigit():
        pos += 1
    return (int(s[start:pos]) if pos > start else 1), pos


def _parse_segment(s: str, pos: int) -> tuple[dict[str, float] | None, int]:
    """
    Recursively parse a formula segment starting at `pos`.
    Stops at ')' or end-of-string.
    Returns (element_counts, new_pos) or (None, pos) on error.
    """
    counts: dict[str, float] = {}
    while pos < len(s):
        ch = s[pos]
        if ch == "(":
            sub, pos = _parse_segment(s, pos + 1)
            if sub is None:
                return None, pos
            if pos >= len(s) or s[pos] != ")":
                return None, pos
            pos += 1
            mult, pos = _read_number(s, pos)
            for el, cnt in sub.items():
                counts[el] = counts.get(el, 0) + cnt * mult
        elif ch == ")":
            return counts, pos
        elif ch.isupper():
            el_end = pos + 1
            while el_end < len(s) and s[el_end].islower():
                el_end += 1
            el = s[pos:el_end]
            pos = el_end
            mult, pos = _read_number(s, pos)
            counts[el] = counts.get(el, 0) + mult
        elif ch == "·" or ch == "•" or ch == "·":
            pos += 1
        else:
            return None, pos
    return counts, pos


def parse_formula(formula: str) -> dict[str, float] | None:
    """
    Parse a molecular formula (supports Unicode subscripts and parentheses).
    Returns a dict mapping element symbol → atom count, or None on failure.

    Examples:
        "C₆H₂N₄O₅"  → {"C": 6, "H": 2, "N": 4, "O": 5}
        "Cu(N₃)₂"   → {"Cu": 1, "N": 6}
    """
    if not formula:
        return None
    normalized = formula.translate(UNICODE_SUBSCRIPT_MAP)
    counts, pos = _parse_segment(normalized, 0)
    if counts is None or pos != len(normalized):
        return None
    return counts


def compute_mw(counts: dict[str, float]) -> float | None:
    """
    Compute molecular weight (g/mol) from element counts.
    Returns None if any element is not in the atomic weight table.
    """
    mw = 0.0
    for el, n in counts.items():
        w = ATOMIC_WEIGHTS.get(el)
        if w is None:
            return None
        mw += w * n
    return mw


def compute_ob_pct(formula: str) -> float | None:
    """
    Compute OB% using the standard C/H/O/N formula:
        OB% = (1600 / MW) * (nO − 2·nC − nH/2)

    Returns None if:
      - the formula cannot be parsed,
      - any element's atomic weight is unknown (MW indeterminate), or
      - MW is zero.

    Does NOT implement the extended oxide-formation convention for metals.
    Only applicable to standard organic/energetic C/H/O/N compounds.
    """
    counts = parse_formula(formula)
    if counts is None:
        return None
    mw = compute_mw(counts)
    if mw is None or mw == 0.0:
        return None
    n_o = counts.get("O", 0.0)
    n_c = counts.get("C", 0.0)
    n_h = counts.get("H", 0.0)
    ob = (1600.0 / mw) * (n_o - 2.0 * n_c - n_h / 2.0)
    return round(ob, 1)


def formula_contains_cho(formula: str | None) -> bool:
    """Return True if the formula contains C, H, or O (as element symbols)."""
    if not formula:
        return False
    normalized = formula.translate(UNICODE_SUBSCRIPT_MAP)
    letters_only = re.sub(r"[0-9]", "", normalized)
    elements = re.findall(r"[A-Z][a-z]?", letters_only)
    return any(el in {"C", "H", "O"} for el in elements)
