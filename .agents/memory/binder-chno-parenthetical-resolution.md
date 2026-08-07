---
name: Binder/filler CHNO parenthetical-qualifier resolution
description: How compute_cj()'s non-detonating-component CHNO lookup tolerates name variants without risking false matches, and where the same leniency was deliberately NOT extended.
---

`_resolve_binder_chno()` in `detonation.py` lets a binder/filler name with a
trailing `"(...)"` qualifier resolve against `_CHNO_FORMULA`/`_REACTANT_CHNO_CACHE`
even when the *exact* string isn't a literal DB name/alias — e.g. "HTPB
(hydroxyl-terminated polybutadiene)" and "Aluminium powder (micron)" now
resolve by retrying the lookup on the text before/inside the parens.

**Why not just reuse `_resolve_kj()`'s open-ended prefix matching here?**
The binder CHNO lookup pool spans ~2000 reactants.json entries and their
aliases, many short (2-3 letters). Building an `_AMBIGUOUS_ALIAS_NORMS` set
(entries whose normalised name/alias maps to >1 *distinct* CHNO formula
across reactants.json) surfaced ~80 such collisions — e.g. "CA" aliases both
Calcium metal and Cyanuric acid; "BITA" aliases two unrelated compounds.
Prefix matching over that pool would silently substitute the wrong compound
far more often than in `_resolve_kj()`'s smaller, more curated `_KJ_PARAMS`
table. The fallback here only tries the paren-derived candidate as an exact
key, and refuses it outright if the key is in `_AMBIGUOUS_ALIAS_NORMS`.

**Known incompleteness:** the parallel `_BINDER_DHF_KJ_G` ΔHf° lookup (used
for the direct multi-component enthalpy estimate) still does exact-only
matching keyed on the *raw* component name, not the resolved candidate — so
a binder resolved via the parenthetical fallback contributes 0 to that
enthalpy term (silently treated as "no ΔHf° on file") even when its
canonical short name has a real entry. Not fixed yet (see follow-up).

**Also fixed alongside this:** `_parse_formula_chno("Na")` (sodium metal)
was being swallowed by the case-insensitive "N/A" placeholder-formula check
— a bare, correctly-cased element symbol must be checked against `_ATOMIC_MW`
before the placeholder list, or any single/double-letter element whose
symbol collides with a placeholder token (case-insensitively) silently
loses its whole formula.
