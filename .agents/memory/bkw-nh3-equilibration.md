---
name: BKW NH3 equilibration
description: Post-processing step that adds NH3 to detonation products for balanced explosives matching EXPLO5.
---

# BKW NH3 Equilibration

## Rule
`_compute_nh3_equilibrium` is a display-only post-processing step (does NOT feed back into T_CJ/P_CJ/E_int).
Applied unconditionally after `_compute_ch2o2_equilibrium` in `predict_products_chno`.

## Reaction
0.5 N2 + 1.5 CO + 1.5 H2O -> NH3 + 1.5 CO2

## Calibration
K_mol0 = 354 K*g/(mol*GPa), calibrated against EXPLO5 V6.06.01 RDX at rho=1.80 g/cm3.
With T_CJ ~3945 K, P_CJ ~34.5 GPa: xi ~ 0.044 mol/mol NH3 (EXPLO5: 0.048).

## Guards
- Requires n_C_cond > 1e-9 (active Boudouard chemistry, same guard as CH2O2)
- Requires T_CJ > 1200 K and P_CJ > 0
- Requires non-zero CO, H2O, N2, CO2

## Why (BKW direction)
Higher pressure enhances NH3 formation (reaction reduces mole count: 3 mol gas -> 2.5 mol).
At P_CJ ~34 GPa, BKW-enhanced equilibrium gives ~10x more NH3 than ideal gas Kp predicts.

## How to apply
Call `_compute_nh3_equilibrium(gas_mol_g, n_C_cond, T_cj, P_cj_gpa)` after CH2O2 step.
P_cj_gpa comes from `P_cj_kj_gpa` (already defined unconditionally in predict_products_chno).
