---
name: CHNO formula parser (reactants.json) rules and coverage gate
description: How _parse_formula_chno resolves/rejects reactants.json formula strings, and how the check_reactants_formulas.py CI gate + KNOWN_EXCEPTIONS enforce coverage.
---

## Parser design (`_parse_formula_chno` / `_parse_formula_segment` in `services/ballistics-engine/app/services/detonation.py`)
- Placeholder strings ("N/A", "none", "unknown", "-", "mixture", etc.) are rejected up front by exact case-insensitive match — never handed to the tokenizer.
- A single bracketed group with an integer/decimal multiplier, or a bare trailing `n`/`m`/`x` polymer-repeat marker, resolves fine: `(C4H6)n` is treated as ×1 because per-gram atom ratio is invariant to chain length. This is how single-monomer polymers (HTPB, LDPE, etc.) get real formulas.
- Multi-monomer copolymer notation — `(A-B-C)n` or `(A·B·C)n` where A/B/C are different monomers — is **deliberately rejected** (returns unresolved). The molar ratio between monomers is a manufacturing-grade choice, not derivable from the formula string; guessing a ratio would silently inject wrong chemistry. Do not "fix" this by adding hyphen/dot splitting — it is correct as designed.
- `·` at the *top level* of a formula string is parsed as a hydrate/adduct separator (e.g. `CuSO4·5H2O`), not a copolymer separator — this only works correctly when the `·`-joined parts are each independently balanced (own brackets close). A `·` embedded inside one unclosed bracket group (i.e. actually copolymer notation) will correctly fail to parse.
- Variable-subscript templates (`CnH2n+2`, `CnHmNpOq`) always fail — `n`/`m`/`p`/`q` are not resolvable without a concrete formula. Fix by replacing the template with either a real representative formula (see below) or excepting it.

## Getting real formulas instead of exceptions, where derivable
- For natural-product/refined-fuel entries with a single reasonable literature representative (Beeswax → myricyl palmitate C46H92O2, Carnauba wax → C51H100O2, Kerosene/RP-1 → C12H24, Petrolatum → C30H62): add a curated `_CHNO_FORMULA` entry keyed by `_norm(name)`, don't just except them.
- For PEG-graded plasticisers (PEG-400/600/.../8000), the grade number in the name **is** the calibration data: n = (grade_MW − 18.02) / 44.05, C=2n, H=4n+2, O=n+1. This is not a guess — add curated fractional-count entries like the existing PU-blend pattern.
- `_norm()` strips spaces and hyphens but **keeps parentheses**, so a reactants.json name like `"Kerosene (RP-1)"` normalizes to `"kerosene(rp1)"` — curated dict keys must match that exactly, not a hand-simplified alias, or the lookup silently misses.

## Coverage CI gate (`services/ballistics-engine/scripts/check_reactants_formulas.py`)
- Enforces that every reactant in `binder`/`plasticiser`/`wax`/`polymer`/`fuel`/`solvent`/`surfactant`/`additive`/`sensitiser` classes resolves via `_CHNO_FORMULA`, `_REACTANT_CHNO_CACHE`, or direct `_parse_formula_chno`. Classes like `HE_primary`/`HE_secondary`/`curing_agent`/`bonding_agent`/`pyrotechnic`/`burn_rate_modifier` are informational-only and don't fail the gate.
- Genuinely ambiguous/proprietary compositions (trade-name copolymers, blends of two named HE compounds like "Composition B", multi-monomer copolymers with unpublished ratios) belong in `KNOWN_EXCEPTIONS` — this is the sanctioned outcome, not a workaround. Run `python3 scripts/check_reactants_formulas.py` (no args) to see the current failing set; add to `KNOWN_EXCEPTIONS` or fix the source formula.
- Tightening `_parse_formula_chno` (e.g. rejecting more ambiguous notation) will surface previously-silently-"passing" entries as new gate failures — this is expected and desirable, not a regression to work around.

## Scoping trap: Kamlet-Jacobs D/P is a separate code path from the Gibbs/BKW brutto-formula path
- Fixing a binder's CHNO formula changes: `brutto_formula`, BKW product speciation (`detonation_products`), `t_cj_k`, `moles_condensed_mol_mol_em`.
- It does **NOT** change: `D_m_per_s`, `P_GPa`, `heat_of_detonation_kJ_kg`, `gas_volume_STP_dm3_kg`. Those come from the Kamlet-Jacobs empirical correlation (`N_blend`/`Q_blend`/`M_blend`, `provenance: "kamlet_jacobs_bkwn_calibrated"`), which only sums KJ parameters over components that have them (i.e. the explosive itself) — inert binders contribute zero N/Q there regardless of their CHNO formula. If a user reports D/P off vs EXPLO5 for a diluted blend, that is very likely this separate, still-open gap (tracked as a follow-up), not a CHNO-parsing issue.
