---
name: BKW N2O suppression
description: How to suppress N2O in the BKW Gibbs solver to match EXPLO5 near-zero values for balanced explosives.
---

# BKW N2O Suppression

## Rule
To suppress N2O formation in _EQ_COVOLUMES, **raise** k_N2O (currently 600), **not lower** it.

## Why
Higher k_N2O → higher BKW fugacity cost for N2O → N2O is disfavoured at equilibrium.

The Gibbs reaction CO2+N2→CO+N2O has delta_k = k_CO + k_N2O - k_CO2 - k_N2.
For delta_k > 0 (suppression): k_N2O > k_CO2 + k_N2 - k_CO = 600+380-400 = 580.
k_N2O = 600 gives delta_k = +20 → strong N2O suppression (N2O drops from 2.7e-3 to ~1e-5 mol/mol).

## How to apply
- The session analysis from the pre-748 summary had the direction backwards (said "lower k suppresses").
- Only change _EQ_COVOLUMES["N2O"], never COVOLUMES["N2O"] (the old Springall-Roberts dict).
- Setting k_N2O < 530 destabilises the NR solver (lower fugacity cost → solver pushes toward high N2O in early iterations → divergence).
- The safe range for stable convergence is k_N2O >= 530. Values in [600, 2000] all give negligible N2O.
