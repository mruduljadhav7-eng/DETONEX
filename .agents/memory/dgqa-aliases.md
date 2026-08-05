---
name: DGQA component aliases
description: SWAX8 (Special Wax No. 8) and TNC (1,3,6,8-tetranitrocarbazole) added for DGQA formulations; fallback density dict uses longest-key-first sort to prevent short-key false matches.
---

# DGQA component aliases

## SWAX8 — Special Wax No. 8
- Code: `SWAX8` in `components_data.py`
- Formula: C28H58, density 0.92 g/cm³, Tm ≈ 76 °C
- Aliases: "swax8", "special wax 8", "wax no. 8", "wax 8", "Ordnance wax No. 8", "special wax no. 8", "special wax no 8", "swax 8"
- **Inert** — no KJ params; contributes only to blend density via `_blend_density` fallback
- Fallback density matched via "swax" key (density 0.92) in the fallback dict

## TNC — 1,3,6,8-tetranitrocarbazole (NOT trinitrocellulose / trinitrocresol)
- TNC must never resolve to trinitrocellulose (NC-1345) or 2,4,6-trinitrocresol — those are
  unrelated compounds and an earlier version of this note conflated them incorrectly.
- Formula C12H5N5O8 (MW 347.20), ΔHf° −18.9 kJ/mol (Šarlauskas et al. 2025, CEJEM 22(4)),
  ρ₀ 1.73 g/cm³
- Keys/aliases: "tnc", "1,3,6,8-tetranitrocarbazole", "1,3,6,8-tetranitro-9H-carbazole", "nirosan"
- Present in `_CHNO_FORMULA`, `_HF_KJ_MOL`, and `_EXPLOSIVE_DHF_KJ_MOL` (formula key
  `(12, 5, 5, 8)`) — keep all three tables in sync if TNC's ΔHf° is ever revised
- Use "tnc" as component name in test fixtures

## Fallback density dict fix
`_blend_density` fallback uses `sorted(_fallback_rho.items(), key=lambda x: -len(x[0]))` so longer/more-specific keys match before short accidental substrings like "al" (in "special"), "nc" (in "ordnance"), "mg" (in "magnesium").

Added keys: "wax": 0.92, "swax": 0.92, "paraffin": 0.90, "pu": 1.20, "polyurethane": 1.20, "graphite": 2.20.

## PU (polyurethane binder) CHNO resolution
`_CHNO_FORMULA` (detonation.py) previously had no entry for "pu"/"polyurethane" — this silently
excluded PU-bearing blends (e.g. HMX/PU/Wax/Graphite) from the Gibbs solver's elemental balance,
pinning T_CJ at the solver's upper bracket bound instead of converging. Fixed by adding
representative CHNO formulas (documented 90:10 HTPB:isocyanate mass-ratio assumption) for all PU
variants. `_CHNO_FORMULA` entries always win over the `reactants.json`-derived fallback cache —
that's the correct place to add CHNO data for any component reported as unresolvable.

## Two ΔHf° tables must stay reconciled
`detonation.py::_HF_KJ_MOL` (name-keyed, feeds Hf/Ef display + Q_det_calorimetric) and
`bkw_eos.py::_EXPLOSIVE_DHF_KJ_MOL` (formula-tuple-keyed, drives the actual T_CJ absolute-enthalpy
solve) are independent dicts that can silently drift apart (found HMX +74.9 vs +104.8 kJ/mol,
TATB −154.7 vs −139.0 kJ/mol — ~30–40% disagreement). Whichever value is NOT in
`_EXPLOSIVE_DHF_KJ_MOL` never influences the physics, so `_HF_KJ_MOL`-only edits give a
self-consistent-looking but physically wrong Hf/Ef report. Always update both tables together
(or intentionally document a divergence, e.g. CL-20 keeps a literature ΔHf° in `_HF_KJ_MOL` for
display while `_EXPLOSIVE_DHF_KJ_MOL` uses the EXPLO5-DB value that best fits P/T/D calibration).
Restart the Ballistics Engine workflow after editing either table (lru_cache on the reactants
router).

## Tetryl ΔHf° sign bug (fixed)
Both `_HF_KJ_MOL`/`_EXPLOSIVE_DHF_KJ_MOL` had Tetryl at −37.7 kJ/mol (wrong sign/magnitude vs
EXPLO5 V6 DB's +33.7 kJ/mol / +117.3 kJ/kg). `data/components_data.py` also has TWO separate
Tetryl entries (short names "Tetryl" and "TETRYL") with their own wrong hf values (−95.0, −38.9)
— all three locations must be corrected together. See [T_CJ dilution retry](tcj-dilution-retry.md)
for the diluted-blend ΔHf° attribution issue this is related to but distinct from.
