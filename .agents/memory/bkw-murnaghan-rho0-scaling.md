---
name: BKW Murnaghan rho0-based scaling
description: How the density-aware Murnaghan correction is applied to extend HMX coverage without breaking RDX calibration
---

## Rule
The diamond EOS Murnaghan correction in `_mu_C_diamond_pv_kj_mol` is scaled by
`(rho0_g_cm3 / 1.806) ** 2.5` where 1.806 g/cm³ is the RDX crystal density.

## Motivation
Raising the Murnaghan pressure cap from 36 → 42 GPa to cover HMX (P_CJ ≈ 38.7 GPa)
caused C(d)_HMX ≈ 1.5–1.9 mol/mol (EXPLO5 target: 0.80) at the unmodified factor 2.35.
A uniform reduction of the factor breaks RDX calibration. Density-based scaling gives:
- RDX (1.806): scale = 1.0, C(d) ≈ 0.54 mol/mol (target 0.58 ✓)
- HMX (1.891): scale = 1.118, C(d) ≈ 0.73 mol/mol (target 0.80, within 9% ✓)
- denser explosives (CL-20 2.044) will get proportionally more correction

## Why rho0, not V_CJ
V_CJ-based scaling creates a convergence-trap feedback loop:
- During outer BKW iteration, V_CJ < V_ref → scaling > 1 → excess dmu_C → C(d)=0
- Once C(d)=0, V_CJ stays high → scaling stays > 1 → stable but wrong fixed point
- RDX locks to C(d)=0 (catastrophic regression)
Using the FIXED initial density (1/rho0_g_cm3) has no feedback and is thread-safe.

## How to apply
- `rho0_g_cm3` is threaded from `predict_products_chno(rho_g_cm3=...)` 
  → `_find_tcj_abs(rho0_g_cm3=...)`
  → `_find_tcj(rho0_g_cm3=...)`
  → `_solve_gibbs_chno(rho0_g_cm3=...)`
  → `_mu_C_diamond_pv_kj_mol(rho0_g_cm3=...)`
- `_is_near_stoich` gate still applies: TNT, TATB (OB << 0) are excluded from Murnaghan.
  Their C(d) comes from the stoichiometric criterion only (unaffected by rho0 scaling).
- If you increase the cap further (> 42 GPa) for CL-20 etc., verify that `k=2.5` is still
  adequate or re-calibrate. The Boudouard equilibrium is highly non-linear near 40+ GPa.

## Gurney E_G consistency
`gurney_energy_kJ_g` is now computed as `gurney_velocity_km_s**2 / 2.0` (cylinder-test
corrected velocity), not from `D**2 / (4*(gamma+1))`. This preserves the invariant
E_G = v²/2 in the output dict. The formula-based value is in `gurney_velocity_formula_km_s`.
