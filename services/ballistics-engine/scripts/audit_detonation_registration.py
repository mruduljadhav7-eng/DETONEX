#!/usr/bin/env python3
"""
audit_detonation_registration.py — Detonation database completeness audit
===========================================================================
Task #888.  Extends the CHNO-only coverage gate (check_reactants_formulas.py)
to the full registration chain a *detonating-relevant* component needs for a
fully-converged, unbiased Gibbs/T_CJ solve:

  1. KJ        — resolvable in detonation._KJ_PARAMS (via _resolve_kj).
                 Without this the component NEVER enters the detonating path,
                 regardless of its role (silent skip).
  2. CHNO      — resolvable to a definite CHNO formula
                 (_CHNO_FORMULA → _REACTANT_CHNO_CACHE → direct parse).
                 Without this its atoms are excluded from the Gibbs element
                 balance.
  3. ΔHf°      — a heat of formation available from ANY of:
                   a. detonation._HF_KJ_MOL          (curated, by name)
                   b. bkw_eos._EXPLOSIVE_DHF_KJ_MOL  (calibrated, by CHNO tuple)
                   c. reactants.json  hf_kj_mol      (literature, by entry)
                 Without this the T_CJ absolute-enthalpy energy balance falls
                 through to fingerprint/empirical tiers that can bias T_CJ by
                 hundreds of kelvin.
  4. formula   — placeholder detection: a formula string that is a known
                 placeholder token ("N/A", "unknown", …) or otherwise fails
                 _parse_formula_chno on an entry whose class implies it should
                 have a definite composition.

Detonating-relevant = reactants.json class in {he_primary, he_secondary,
plasticiser_energetic}, or any entry whose name/alias is force-detonable
(_is_detonable_regardless_of_role).

Exit codes:
  0 — no CRITICAL gaps
  1 — one or more CRITICAL gaps (KJ-registered detonating entry that is
      missing CHNO or has NO ΔHf° source at all, or a detonating-class
      entry whose formula is a placeholder while a CAS number exists —
      i.e. a real, single compound recorded with a placeholder formula)

Usage:
  python3 scripts/audit_detonation_registration.py             # report + gate
  python3 scripts/audit_detonation_registration.py --report    # report only
  python3 scripts/audit_detonation_registration.py --json out.json
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(_ROOT))

from app.services.detonation import (          # noqa: E402
    _CHNO_FORMULA,
    _HF_KJ_MOL,
    _PLACEHOLDER_FORMULAS,
    _REACTANT_CHNO_CACHE,
    _REACTANT_HF_CACHE,
    _REACTANT_HF_CONFLICTS,
    _is_detonable_regardless_of_role,
    _norm,
    _parse_formula_chno,
    _resolve_kj,
)
from app.services.bkw_eos import _EXPLOSIVE_DHF_KJ_MOL  # noqa: E402

DATA_FILE = _ROOT / "data" / "reactants.json"

DETONATING_CLASSES = {"he_primary", "he_secondary", "plasticiser_energetic"}

# Entries whose composition is genuinely variable / proprietary — a
# placeholder formula is ACCEPTED for these (mirrors KNOWN_EXCEPTIONS in
# check_reactants_formulas.py; kept separate because the detonating-class
# list is much shorter).
PLACEHOLDER_ACCEPTED: frozenset[str] = frozenset(
    _norm(n)
    for n in [
        # Formulated/proprietary mixtures sold under a trade name — no single
        # molecular formula exists.
        "NONA (hexanitrostilbene derivative)",
        "Tetrazolium-5-diazonium chloride",
        "Bis(5-nitrotetrazolato)tetramine cobalt(III) perchlorate",
    ]
)

# KJ-registered detonating entries with NO resolvable CHNO — accepted because
# the composition is genuinely indeterminate (no defined nominal ratio exists
# to derive a blend formula from). At runtime compute_cj now emits a warning
# NAMING these components whenever they are used (task #888), so the gap is
# loud, not silent. Everything else KJ-registered must resolve CHNO.
CHNO_GAP_ACCEPTED: frozenset[str] = frozenset(
    _norm(n)
    for n in [
        "Triaminotrinitrobenzene analogue",       # "analogue" — unspecified
        "GAPA (glycidyl azide polymer adipate)",  # variable adipate content
        "Heavy ANFO (ANFO/emulsion blend)",       # site-mixed, variable ratio
        "DNAN/RDX/NTO (MSSX)",                    # no published nominal ratio
    ]
)

# KJ+CHNO entries with NO ΔHf° source — accepted because no reliable
# literature value could be verified (or the stored formula is internally
# inconsistent, so attaching a ΔHf° would silently mismatch the parsed MW).
# At runtime these produce the named "no ΔHf°" diagnostic in the
# non-convergence warning path rather than a silent fallback.
HF_GAP_ACCEPTED: frozenset[str] = frozenset(
    _norm(n)
    for n in [
        "Lead styphnate (basic)",          # basic salt — no verified ΔHf°
        "Lead styphnate (basic, wet)",     # water content unspecified
        "4,6-Dinitroresorcinol (DDNP)",    # formula/name mismatch in entry
        "DDNP (diazodinitrophenol)",       # no verifiable literature ΔHf°
        "Ammonium 5-nitrotetrazolate",     # no verifiable literature ΔHf°
        "DINA (diisopropanolamine dinitrate)",  # obscure isomer, no data
        "Nitro-1,2,3-triazolone (ANTA)",   # stored formula inconsistent w/ ANTA
        "Cellulose nitrate (12.0% N, gas gen grade)",  # formula ↔ %N mismatch
        "Guncotton (12.5% N NC)",          # formula ↔ %N mismatch
    ]
)


def _entry_names(entry: dict) -> list[str]:
    names = [entry.get("name", "")]
    names += list(entry.get("aliases") or [])
    return [n for n in names if n]


def _resolve_chno(entry: dict) -> dict | None:
    for n in _entry_names(entry):
        key = _norm(n)
        hit = _CHNO_FORMULA.get(key) or _REACTANT_CHNO_CACHE.get(key)
        if hit is not None:
            return hit
    formula = entry.get("formula") or ""
    return _parse_formula_chno(formula)


def _has_kj(entry: dict) -> bool:
    """Runtime-faithful KJ check: the UI sends the PRIMARY database name,
    so only primary-name resolution counts. (_resolve_kj itself now falls
    back to the entry's reactants.json aliases — task #888 review fix — so
    alias-only registrations still pass, exactly as they do at runtime.)"""
    return _resolve_kj(entry.get("name") or "") is not None


def _hf_sources(entry: dict, chno: dict | None) -> list[str]:
    src: list[str] = []
    if any(_norm(n) in _HF_KJ_MOL for n in _entry_names(entry)):
        src.append("name_table")
    if chno is not None:
        fk = (
            int(round(chno.get("C", 0))), int(round(chno.get("H", 0))),
            int(round(chno.get("N", 0))), int(round(chno.get("O", 0))),
        )
        if fk in _EXPLOSIVE_DHF_KJ_MOL:
            src.append("bkw_tuple")
    # Runtime-faithful (task #888 review fix): the engine reads ΔHf° from
    # _REACTANT_HF_CACHE, not from the row itself. Keys whose duplicate rows
    # carry CONFLICTING values are dropped from the cache at build time, so a
    # row's own hf_kj_mol may not actually be servable at runtime.
    if any(_norm(n) in _REACTANT_HF_CACHE for n in _entry_names(entry)):
        src.append("reactants_json")
    return src


def _formula_is_placeholder(entry: dict) -> bool:
    formula = (entry.get("formula") or "").strip()
    if not formula:
        return True
    if formula.lower() in _PLACEHOLDER_FORMULAS:
        return True
    return False


def run(report_only: bool = False, json_out: str | None = None) -> int:
    with open(DATA_FILE, encoding="utf-8") as fh:
        payload = json.load(fh)
    reactants: list[dict] = payload.get("reactants", [])

    det_entries = [
        e for e in reactants
        if (e.get("class") or "").lower() in DETONATING_CLASSES
        or any(_is_detonable_regardless_of_role(n) for n in _entry_names(e))
    ]

    rows: list[dict] = []
    for e in det_entries:
        chno = _resolve_chno(e)
        kj = _has_kj(e)
        hf = _hf_sources(e, chno)
        placeholder = _formula_is_placeholder(e)
        rows.append({
            "name": e.get("name"),
            "class": (e.get("class") or "").lower(),
            "cas": e.get("cas"),
            "formula": e.get("formula"),
            "kj_registered": kj,
            "chno_resolvable": chno is not None,
            "hf_sources": hf,
            "placeholder_formula": placeholder,
            "placeholder_accepted": _norm(e.get("name", "")) in PLACEHOLDER_ACCEPTED,
        })

    # ── Categorise ──────────────────────────────────────────────────────────
    # CRITICAL: enters the detonating Gibbs path (KJ-registered) but chemistry
    # is incomplete — atoms or energy would be wrong/missing.
    crit_no_chno = [r for r in rows if r["kj_registered"] and not r["chno_resolvable"]
                    and _norm(r["name"] or "") not in CHNO_GAP_ACCEPTED]
    crit_no_hf   = [r for r in rows if r["kj_registered"] and r["chno_resolvable"]
                    and not r["hf_sources"]
                    and _norm(r["name"] or "") not in HF_GAP_ACCEPTED]
    # A placeholder formula string is only CRITICAL when the entry does not
    # resolve CHNO any other way (curated _CHNO_FORMULA blend entry, alias)
    # AND a real CAS number says it is a concrete single compound.
    def _real_cas(c) -> bool:
        return bool(c) and str(c).strip().lower() not in {"n/a", "na", "none", "-"}
    crit_placeholder = [
        r for r in rows
        if r["placeholder_formula"] and not r["placeholder_accepted"]
        and not r["chno_resolvable"]
        and _real_cas(r.get("cas"))
        and _norm(r["name"] or "") not in CHNO_GAP_ACCEPTED
    ]
    # WARN: never enters the detonating path at all (silently treated as a
    # diluent even when the user assigns a detonating role).
    warn_no_kj = [r for r in rows if not r["kj_registered"]]
    # WARN: KJ + CHNO fine, but T_CJ energy balance relies on the
    # reactants.json literature value (no curated/calibrated entry).
    warn_hf_json_only = [
        r for r in rows
        if r["kj_registered"] and r["chno_resolvable"]
        and r["hf_sources"] == ["reactants_json"]
    ]

    print("Detonation registration audit (task #888)")
    print(f"  Detonating-relevant entries          : {len(rows)}")
    print(f"  KJ-registered (enter detonating path): {sum(1 for r in rows if r['kj_registered'])}")
    print(f"  CRITICAL — KJ but no CHNO            : {len(crit_no_chno)}")
    print(f"  CRITICAL — KJ+CHNO but NO ΔHf° source: {len(crit_no_hf)}")
    print(f"  CRITICAL — placeholder formula       : {len(crit_placeholder)}")
    print(f"  WARN — no KJ params (silent skip)    : {len(warn_no_kj)}")
    print(f"  WARN — ΔHf° from reactants.json only : {len(warn_hf_json_only)}")

    def _dump(title: str, rs: list[dict]) -> None:
        if not rs:
            return
        print(f"\n{title}:")
        for r in rs:
            print(f"  [{r['class']:22s}] {r['name']!r:55s} formula={r['formula']!r} "
                  f"hf={r['hf_sources']}")

    _dump("❌ CRITICAL — KJ-registered but CHNO-unresolvable", crit_no_chno)
    _dump("❌ CRITICAL — KJ-registered, CHNO ok, but no ΔHf° from any source", crit_no_hf)
    _dump("❌ CRITICAL — placeholder formula on a concrete compound", crit_placeholder)
    _dump("⚠ WARN — ΔHf° available only from reactants.json literature value",
          warn_hf_json_only)
    if warn_no_kj:
        print(f"\n⚠ WARN — {len(warn_no_kj)} detonating-class entries have no "
              "KJ parameters and will be treated as diluents (first 40 shown):")
        for r in warn_no_kj[:40]:
            print(f"  [{r['class']:22s}] {r['name']!r:55s} formula={r['formula']!r}")

    if json_out:
        Path(json_out).write_text(json.dumps(rows, indent=1))
        print(f"\nFull row dump written to {json_out}")

    n_crit = len(crit_no_chno) + len(crit_no_hf) + len(crit_placeholder)
    if n_crit and not report_only:
        print(f"\n❌ Registration gate FAILED — {n_crit} critical gap(s).")
        return 1
    print("\n✓ Detonation registration gate passed (no critical gaps).")
    return 0


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--report", action="store_true", help="report only, exit 0")
    p.add_argument("--json", dest="json_out", default=None,
                   help="write full per-entry JSON rows to this path")
    a = p.parse_args()
    sys.exit(run(report_only=a.report, json_out=a.json_out))
