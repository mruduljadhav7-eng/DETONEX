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
        # Task #891: PBX/blend entries with inherently-indeterminate formula
        # registered via method C (parent-HE alias). Formula "N/A" or
        # range-notation is correct for these materials — their charge
        # performance is adequately predicted by the parent-HE K-J entry.
        "BDNPA/F (50/50 blend)",                 # formula range C7-8H12-14N4O10
        "DATB/TNT formulation",                  # blend, no nominal ratio
        "FLSC (flexible linear shaped charge)",  # PETN/Pb — non-CHNO Pb portion
        "GUDN/NTO formulation",                  # blend NTO+GUDN, no published nominal ratio
        "Ednatol (EDNA/TNT)",                    # EDNA+TNT blend, no published nominal ratio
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
        # ── Non-CHNO / metal-bearing primaries ──────────────────────────────
        # These are in detonating classes but contain heavy metals or non-CHNO
        # elements; no meaningful ΔHf° can be assigned via the CHNO Gibbs path.
        "Lead styphnate (basic)",          # C6H3N3O8Pb·Pb(OH)2 — Pb bearing
        "Lead styphnate (basic, wet)",     # Pb bearing; water content unspecified
        "Antimony(III) oxide (Sb2O3)",     # Sb2O3 — non-CHNO metal oxide
        "Germanium powder",                # Ge — non-CHNO element
        "Selenium powder",                 # Se — non-CHNO element
        "Uranium metal (reference)",       # U — non-CHNO element
        # ── Formula / composition indeterminate ──────────────────────────────
        "Ammonium 5-nitrotetrazolate",     # no verifiable crystalline ΔHf° found
        "DINA (diisopropanolamine dinitrate)",  # obscure isomer, no literature data
        "Cellulose nitrate (12.0% N, gas gen grade)",  # formula ↔ %N ratio mismatch
        "Guncotton (12.5% N NC)",          # formula ↔ %N ratio mismatch
        # ── Blend / indeterminate composition (CHNO resolves via alias) ───────
        # These entries have a CHNO formula reachable via alias lookup, but the
        # blend has no published nominal ratio so no definitive ΔHf° is possible.
        "Ednatol (EDNA/TNT)",              # EDNA+TNT, no published nominal ratio
        # Task #898: newly KJ-registered (see detonation._KJ_PARAMS) but
        # Cu-bearing — no reliable ΔHf° could be verified for the CHNO Gibbs
        # energy balance (the measured heat-of-explosion used to derive its
        # KJ Q parameter is a distinct, separately-sourced quantity).
        "Copper(II) 5-nitrotetrazolate (DBX-1)",
        # NOTE: 4,6-Dinitroresorcinol (DDNP), DDNP (diazodinitrophenol), and
        # Nitro-1,2,3-triazolone (ANTA) were here previously but now have
        # curated ΔHf° entries in _HF_KJ_MOL under their primary-name _norm keys.
    ]
)

# KJ-UNREGISTERED detonating-class entries (task #898) — triaged so every
# "no KJ params, silently treated as diluent" gap has a documented
# disposition instead of an undifferentiated warning list. Each is tagged
# with the specific reason no K-J parameters are registered:
#
#   no_defined_composition   — a named blend/mixture/formulation with no
#                               single molecular formula to derive N/M/Q
#                               from (reactants.json formula is blend
#                               notation, e.g. "AN/water/fuel", or "N/A" on
#                               an entry whose name itself names a mixture).
#   formula_undefined_in_db  — reactants.json records formula="N/A" for a
#                               single named compound/material (not a named
#                               blend) — nothing to derive N/M/Q from until
#                               the DB record gets a definite formula.
#   kj_model_incompatible    — a definite molecular formula exists, but the
#                               known decomposition produces ~zero gaseous
#                               product (e.g. metal acetylides -> metal +
#                               solid carbon), which the Kamlet-Jacobs D/P
#                               correlation cannot represent (it requires
#                               N > 0 mol gas/g) — registering "parameters"
#                               here would be more misleading than the
#                               existing diluent-with-warning behaviour.
#   unreliable_source_data    — a definite molecular formula exists, but
#                               reactants.json has no ΔHf° / measured
#                               heat-of-explosion from a non-"(est.)",
#                               attributably-sourced entry to derive Q from
#                               (or the one value present is internally
#                               inconsistent / independently implausible).
#
# Registering real parameters for any of these later should REMOVE it from
# this dict (not add a duplicate) — see the "Task #898" block in
# detonation._KJ_PARAMS for the four entries already promoted out.
KJ_GAP_ACCEPTED: dict[str, str] = {
    _norm(n): reason
    for n, reason in [
        # ── Named blends / mixtures — no single molecular formula ──────────
        ("Black powder", "no_defined_composition"),
        ("Cordite", "no_defined_composition"),
        ("PAX-2A (HMX/DNAN/Al)", "no_defined_composition"),
        ("Reactive material (Al/PTFE)", "no_defined_composition"),
        ("Reactive material (Al/PVDF)", "no_defined_composition"),
        ("Reactive material (W/Al/PTFE)", "no_defined_composition"),
        ("Blasting gelatine (NG/NC)", "no_defined_composition"),
        ("Dynamite (1 Straight)", "no_defined_composition"),
        ("Emulsion explosive matrix", "no_defined_composition"),
        ("Watergel explosive", "no_defined_composition"),
        ("Slurry explosive (watergel)", "no_defined_composition"),
        ("Heavy ANFO (HANFO)", "no_defined_composition"),
        # ── formula="N/A" on a named single compound/material ──────────────
        ("NONA (hexanitrostilbene derivative)", "formula_undefined_in_db"),
        ("Tetrazolium-5-diazonium chloride", "formula_undefined_in_db"),
        ("Bis(5-nitrotetrazolato)tetramine cobalt(III) perchlorate",
         "formula_undefined_in_db"),
        ("Energetic ionic liquid (1-methyl-4-amino-1,2,4-triazolium nitrate)",
         "formula_undefined_in_db"),
        ("Dinitramide-based energetic material", "formula_undefined_in_db"),
        # ── Real formula, ~zero gaseous decomposition product ──────────────
        # 2 M2C2 -> 4 M(s) + 4 C(s, graphite): no gas phase at all, so the
        # KJ D^2 = A*rho^2*N*sqrt(M)*sqrt(Q) correlation is not applicable.
        ("Silver acetylide", "kj_model_incompatible"),
        ("Cuprous acetylide", "kj_model_incompatible"),
        ("Copper acetylide (Cu2C2)", "kj_model_incompatible"),  # dup of Cuprous acetylide
        # ── Real formula, but no verifiable/consistent ΔHf° or Q source ────
        ("Barium azide", "unreliable_source_data"),  # reactants.json ΔHf°=-1046 kJ/mol
                                                       # is not physically plausible for
                                                       # an azide (should be strongly
                                                       # positive/endothermic like the
                                                       # other registered azides) —
                                                       # looks like a transcription
                                                       # error, not safe to derive from.
        ("Silver styphnate", "unreliable_source_data"),
        ("Lead dipicrate", "unreliable_source_data"),
        ("DBX-1 (KDNBF)", "unreliable_source_data"),  # name/formula mismatch: this DB
                                                        # row's formula matches KDNBF
                                                        # (potassium dinitrobenzofuroxonate),
                                                        # not the real DBX-1 (copper
                                                        # 5-nitrotetrazolate, separately
                                                        # registered) — needs a DB name/
                                                        # formula correction before KJ
                                                        # registration, not new params.
        ("Potassium 4,6-dinitraminobenzofuroxanate", "unreliable_source_data"),
        ("Cupric hydrazine nitrate", "unreliable_source_data"),
        ("Hexamminecobalt(III) perchlorate", "unreliable_source_data"),
        ("Lead 2,4,6-trinitroresorcinate", "unreliable_source_data"),  # formula
                                                        # C6H3N3O8Pb keeps all 3 acid
                                                        # H's (no H replaced by Pb) —
                                                        # internally inconsistent with
                                                        # a neutral Pb(II) salt; likely
                                                        # a near-duplicate of the
                                                        # already-registered "lead
                                                        # styphnate" entry with a
                                                        # different density.
        ("Lead azotetrazolate", "unreliable_source_data"),
        ("Diazidodimethylsilane", "unreliable_source_data"),
        ("Potassium picrate", "unreliable_source_data"),
        ("KDNBF (potassium 4,6-dinitrobenzofuroxan)", "unreliable_source_data"),
        ("Barium styphnate", "unreliable_source_data"),
        ("Silver fulminate", "unreliable_source_data"),
        ("Lead thiocyanate", "unreliable_source_data"),  # also no established
                                                           # detonation-decomposition
                                                           # convention for thiocyanates
        ("Lead picrate", "unreliable_source_data"),
        ("Nickel hydrazine nitrate (NHN)", "unreliable_source_data"),  # reactants.json
                                                        # has a measured heat-of-explosion
                                                        # (Doherty 2008) but no ΔHf°, and
                                                        # its decomposition path (hydrazine
                                                        # + nitrate groups) is not a simple
                                                        # single-step stoichiometry like the
                                                        # registered azides/DBX-1, so N/M
                                                        # cannot be derived with confidence.
    ]
}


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
    """Runtime-faithful ΔHf° source check.

    The runtime resolver _resolve_he_dhf_kj_mol() is called with
    _norm(primary_db_name) — it does NOT do an alias walk.  This function
    mirrors that exact lookup so the audit reflects true runtime behaviour.

    Resolution order (matches the runtime):
      1. _HF_KJ_MOL keyed by _norm(primary_name)        → "name_table"
      2. _EXPLOSIVE_DHF_KJ_MOL keyed by CHNO int tuple  → "bkw_tuple"
      3. _REACTANT_HF_CACHE keyed by _norm(primary_name) → "reactants_json"
    """
    primary = entry.get("name") or ""
    nn = _norm(primary)
    src: list[str] = []
    # 1. Curated name table — primary key ONLY (matches runtime resolver)
    if nn in _HF_KJ_MOL:
        src.append("name_table")
    # 2. BKW CHNO tuple table
    if chno is not None:
        fk = (
            int(round(chno.get("C", 0))), int(round(chno.get("H", 0))),
            int(round(chno.get("N", 0))), int(round(chno.get("O", 0))),
        )
        if fk in _EXPLOSIVE_DHF_KJ_MOL:
            src.append("bkw_tuple")
    # 3. reactants.json cache — primary key ONLY
    if nn in _REACTANT_HF_CACHE:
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
    # No KJ params at all: never enters the detonating path (silently
    # treated as a diluent even when the user assigns a detonating role).
    # Task #898: promoted to CRITICAL unless explicitly triaged in
    # KJ_GAP_ACCEPTED — every entry must have a documented disposition
    # (registered, or accepted-with-reason) rather than accumulating in an
    # undifferentiated warning list.
    no_kj_all = [r for r in rows if not r["kj_registered"]]
    warn_no_kj = [r for r in no_kj_all if _norm(r["name"] or "") in KJ_GAP_ACCEPTED]
    crit_no_kj = [r for r in no_kj_all if _norm(r["name"] or "") not in KJ_GAP_ACCEPTED]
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
    print(f"  CRITICAL — no KJ params, untriaged   : {len(crit_no_kj)}")
    print(f"  WARN — no KJ params (triaged/accepted): {len(warn_no_kj)}")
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
    if crit_no_kj:
        print(f"\n❌ CRITICAL — {len(crit_no_kj)} detonating-class entries have no KJ "
              "parameters and are NOT in KJ_GAP_ACCEPTED (untriaged gap):")
        for r in crit_no_kj:
            print(f"  [{r['class']:22s}] {r['name']!r:55s} formula={r['formula']!r}")
    _dump("⚠ WARN — ΔHf° available only from reactants.json literature value",
          warn_hf_json_only)
    if warn_no_kj:
        print(f"\n⚠ WARN — {len(warn_no_kj)} detonating-class entries have no KJ "
              "parameters but are triaged in KJ_GAP_ACCEPTED (treated as diluents "
              "by design):")
        for r in warn_no_kj:
            reason = KJ_GAP_ACCEPTED.get(_norm(r["name"] or ""), "?")
            print(f"  [{r['class']:22s}] {r['name']!r:55s} reason={reason}")

    if json_out:
        Path(json_out).write_text(json.dumps(rows, indent=1))
        print(f"\nFull row dump written to {json_out}")

    n_crit = len(crit_no_chno) + len(crit_no_hf) + len(crit_placeholder) + len(crit_no_kj)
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
