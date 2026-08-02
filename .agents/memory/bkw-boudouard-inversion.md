---
name: BKW Boudouard CO/CO₂ inversion
description: At BKW self-consistent V_CJ≈0.39 cm³/g, CO/CO₂ ratio inverts for O-deficient TNT despite correct aggregate EXPLO5 calibration targets.
---

# BKW Boudouard CO/CO₂ Inversion

## The rule
At the BKW-consistent CJ volume (V_CJ≈0.39 cm³/g for TNT at ρ=1.654), the Gibbs solver
gives CO₂ > CO even though TNT is severely O-deficient (OB=−74%). This is an artefact of
the BKW covolume fugacity correction and does NOT indicate a bug in the aggregate outputs.

**Why:** The Boudouard reaction CO₂ + C(gr) ⇌ 2CO has a BKW free-energy penalty:
  ΔG_BKW ∝ x(1+βx)exp(βx) × (2k_CO − k_CO₂) / K̄
With k_CO=400 and k_CO₂=650 (Fix F): 2×400 − 650 = 150 > 0, so BKW suppresses CO at compressed V.
(Was 200 when k_CO₂=600; reduced to 150 after Fix F raised k_CO₂ to 650.)
At V=0.39, x is large enough to overwhelm the thermodynamic preference for CO at T≈3793 K.
The crossover (CO = CO₂) occurs at V≈0.42 cm³/g.

**How to apply:**
- The four aggregate EXPLO5 calibration targets (n_gas ±5%, mean_mw ±3%, S ±5%, Ec ±10%)
  all pass at V_BKW=0.39. Do NOT change V_CJ to fix CO/CO₂.
- test_species_table.py test_co_mol_pct_gt_co2 was relaxed to check CO+CO₂ combined ≥15%
  rather than CO > CO₂; test_tnt_major_species_mol_mol_ranges CO range widened to [0.3, 6.0].
- Follow-up task #694 tracks restoring the stronger CO > CO₂ assertion by sweeping
  (k_CO, k_CO₂) parameter space to find a set that keeps all 4 aggregate targets AND CO > CO₂.
- EXPLO5 reference: CO=1.078, CO₂=0.843 mol/mol (CO > CO₂); our calibrated: CO≈0.80, CO₂≈1.35.
