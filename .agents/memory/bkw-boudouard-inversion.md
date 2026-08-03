---
name: BKW Boudouard CO/CO₂ inversion — stoich-path bias fix
description: TNT/TATB Boudouard over-produces CO vs EXPLO5; fixed with a per-path 6% CO covolume bias in the O-deficient C-condensation branch.
---

# BKW Boudouard CO/CO₂ Inversion — Stoich-Path Bias Fix

## The rule
For significantly O-deficient explosives (TNT, TATB: O_eff/b_C ≈ 0.50), the BKW Gibbs
solver over-produces CO and under-produces CO₂ vs EXPLO5 V6.06.01 BKWN.  The fix is a
6 % increase to the effective CO covolume inside the BKW loop, activated only in the
stoichiometric C-condensation path (`_allow_C_cond_stoich=True`) when `O_eff < b_C × 2/3`.

**Why:** At TNT's self-consistent V_CJ ≈ 0.453 cm³/g (γ=3 bootstrap), the Boudouard
reaction CO₂ + C ⇌ 2CO has a BKW free-energy driving force that produces ~39% too much CO.
A global k_CO/k_CO₂ change cannot fix this without breaking RDX/HMX product distributions
(C(d) jumps discontinuously due to the Murnaghan correction coupling).  A path-specific
bias avoids all other compounds.

**Module-level constants (bkw_eos.py):**
- `_BOUDOUARD_CO_BIAS_STOICH = 1.06`  (6% effective k_CO increase)
- `_CO_SPECIES_IDX = _EQ_SPECIES.index("CO")`  (cached index for BKW loop)
- Bias applied in BKW k-vector: `k_vec[_CO_SPECIES_IDX] *= _BOUDOUARD_CO_BIAS_STOICH`
  when `_apply_boudouard_bias` is True

**Threshold logic:**
- `_allow_C_cond_stoich`: True when `O_eff < b[0] - 1e-9` (stoichiometric C-condensation path)
- `_apply_boudouard_bias`: `_allow_C_cond_stoich AND b[0] > 1e-15 AND O_eff < b[0] * (2/3)`
- Threshold 2/3 excludes Comp B (O_eff/b_C ≈ 0.70) whose T_CJ would regress +5.1%

**How to apply:**
- Compounds affected: TNT (O_eff/b_C=0.50), TATB (O_eff/b_C=0.50), and any pure
  explosive with OB ≤ −50% relative-C
- NOT affected: RDX, HMX (near-stoich, Murnaghan path), PETN (O-rich), Comp B (≥2/3 threshold)
- Global covolumes remain: k_CO=400, k_CO₂=650 (unchanged)

**EXPLO5 V6.06.01 BKWN results for TNT at ρ=1.654 g/cm³ after bias:**
| Species | Engine | EXPLO5 | Error |
|---------|--------|--------|-------|
| CO      | 1.003  | 0.918  | +9.3% |
| CO₂     | 0.923  | 1.030  | −10.3% |
| C(d)    | 4.345  | 4.091  | +6.2% |
| H₂O     | 1.755  | 1.658  | +5.9% |
| CH₂O₂   | 0.697  | 0.682  | +2.3% |
| T_CJ    | 3365 K | 3216 K | +4.6% (within 5% test tolerance) |

**Test changes:** `test_species_table.py::test_tnt_major_species_mol_mol_ranges` now asserts
all five major TNT species within ±15% of EXPLO5; CO range tightened from [0.1, 6.0] → [0.78, 1.06].
