---
name: BKW CH₂O₂ covolume and K_x0 calibration
description: How CH₂O₂ is equilibrated as a post-processor (not inside Gibbs pool), why K_x0_cal=262.0, and how the activation guard works.
---

# BKW CH₂O₂ Post-Equilibration

## Current configuration (calibrated to EXPLO5 V6.06.01 BKWN)

**Fix E — CH₂O₂ removed from `_EQ_SPECIES` / `_EQ_A_RAW`:**
CH₂O₂ (formic acid) was previously in both the 19-species Gibbs pool AND the post-processor.
Having it in the pool depleted CO inside the NR solve, causing a 4–7× underestimate of raw
Gibbs CO for all compounds and making per-compound K_x0 spread from 120–518 K/GPa (impossible
to satisfy with a single constant). After Fix E, `_compute_ch2o2_equilibrium` is the sole
CH₂O₂ path. 18 species now in Gibbs pool.

**`_CH2O2_K_X0_CAL = 262.0 K/GPa`** (module-level constant in `bkw_eos.py`):
Weighted mean from Phase-2 bisection across:

| Compound | K_x0 (K/GPa) |
|---|---|
| TNT   | 120.2 |
| RDX   | 144.4 |
| HMX   | 187.9 |
| PETN  | 353.3 |
| CompB | 518.1 |

Weights = EXPLO5 CH₂O₂ target (mol/mol). TATB excluded (raw Gibbs CO < CH₂O₂ target — K_x0 undefined).

**Why the old 1475.0 / 592.0 values were wrong:**
- 1475.0: calibrated against incorrect T_CJ=2890 K assumption (pre-abs-enthalpy path).
- 592.0: calibration script erroneously used post-NH₃/HCN cascade CO (≈0.829 mol/mol for TNT) instead of the raw Gibbs CO (≈2.76 mol/mol) that `_compute_ch2o2_equilibrium` actually receives. This inflated K_x0 by ~10×. Fix: monkey-patch interceptor captures the true inputs inside `_compute_ch2o2_equilibrium` before NH₃/HCN run.

**Activation guard changed from `n_C_cond < 1e-9` → `n_CO < 5e-4 mol/g`:**
- Old guard blocked PETN (no condensed C, yet EXPLO5 gives CH₂O₂=1.382 mol/mol).
- New guard allows PETN-class compounds (low OB, significant CO, no C(d)) while excluding trace residuals.

## covolume note
`_EQ_COVOLUMES["CH2O2"]` stays at **530 cm³/mol** (not 380). k=380 causes NR divergence for O-positive explosives (PETN, CL-20) — silent clip to exp(100) for all species.

## Element balance test fix
`test_bkw_equilibrium.py::_element_balance_error` must account for CH₂O₂ atoms (C:1, H:2, O:2) 
outside the `_EQ_A_RAW` matrix because CH₂O₂ is no longer in `_EQ_SPECIES`. 
The helper now accumulates CH₂O₂ atoms in a separate `ch2o2_atoms` array added to `atoms_out`.

## How to apply
- K_x0_cal must remain 262.0 (not 592.0 — that was derived from post-cascade CO, not raw Gibbs CO).
- CH₂O₂ must NOT be re-added to `_EQ_SPECIES` — doing so re-introduces the CO depletion artifact.
- Guard threshold 5e-4 mol/g: covers PETN (n_CO≈0.6 mol/g); stops trace residuals in fully-oxidised compounds.
- If re-calibrating K_x0, always intercept the inputs to `_compute_ch2o2_equilibrium` directly (before NH₃/HCN cascade), not the final post-processed CO.
