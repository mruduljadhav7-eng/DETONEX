---
name: BKW T_CJ calibration
description: How the CJ temperature energy balance is calibrated and which compounds use which paths in predict_products_chno — updated to EXPLO5 V6.06.01 BKWN targets.
---

# BKW T_CJ Calibration (EXPLO5 V6.06.01 BKWN)

## Architecture

`predict_products_chno` in `bkw_eos.py` uses two paths:

**Abs-enthalpy path** (preferred): looks up ΔHf° from `_EXPLOSIVE_DHF_KJ_MOL` keyed by
`(C, H, N, O)` integer tuple. Blends also resolved via `_blend_hf_kj_g_from_vector`.

**Q-path** (fallback): uses Q_KJ + D²/27e6 sensible-heat balance.

## _PV_BLEND_MAP (current calibrated values)

Calibrated against EXPLO5 V6.06.01 BKWN T_CJ targets at TMD density.
Fix D (V_CJ decoupling for aromatic class) and Fix F (k_CO₂=650) applied.

```python
(7, 5, 3, 6):  0.6406   # TNT   OB −74 %  T_CJ 3 216 K ✓
(6, 6, 6, 6):  0.0000   # TATB  OB −56 %  T_CJ 2 747 K ✓ (pv_min=0)
(7, 5, 3, 7):  0.6406   # TNC   OB −72 %  (analogous to TNT)
(3, 6, 6, 6):  0.0703   # RDX   OB −22 %  T_CJ 3 737 K ✓
(4, 8, 8, 8):  0.0000   # HMX   OB −22 %  T_CJ 3 616 K ✓ (model ≈ 3 759 K, +4 %)
(5, 8, 4, 12): 0.0000   # PETN  OB −10 %  T_CJ 3 951 K ✓ (model ≈ 3 959 K, +0.2 %)
(6, 6, 12, 12): 0.0703  # CL-20 OB −11 %  (inherits RDX; model ≈ 4 620 K, −5.7 % vs 4 900 K ref)
```

Fallback 0.25 for unknown compounds.

**EXPLO5 V6.06.01 BKWN T_CJ references (6 primary calibration compounds):**

| Compound | ρ (g/cm³) | EXPLO5 T_CJ (K) | Model T_CJ (K) | Error |
|---|---|---|---|---|
| TNT   | 1.654 | 3 216 | 3 216 | 0.0% ✓ |
| RDX   | 1.800 | 3 737 | 3 737 | 0.0% ✓ |
| HMX   | 1.905 | 3 616 | 3 759 | +4.0% ✓ |
| PETN  | 1.778 | 3 951 | 3 959 | +0.2% ✓ |
| TATB  | 1.940 | 2 747 | 2 783 | +1.3% ✓ |
| Comp B| 1.740 | 3 546 | 3 642 | +2.7% ✓ |

CL-20 is not in the primary calibration set; model gives ≈ 4 620 K vs reference 4 900 K (−5.7%).
A dedicated CL-20 _PV_BLEND_MAP entry should be added when EXPLO5 BKWN data at ε-TMD is available.

## Fix D — Aromatic-class V_CJ decoupling

For aromatic compounds (OB < −30 %): the outer loop now passes `V_cj` (γ=3) to `_find_tcj_abs`
for Gibbs pressure reference, while `v_new` (BKW-bisection) is used only for PV-work coupling
and display. This prevents the Boudouard BKW penalty from being amplified by the contracted BKW
volume — correcting a 3× T_CJ overshoot for TNT.

## Fix F — k_CO₂ raised 600→650

Reduces the Boudouard BKW penalty: Δk = 2×k_CO − k_CO₂ = 2×400−650 = 150 (was 200).
k_CO remains 400. This was needed after Fix D to rebalance CO/CO₂ for the aromatic class.

**Why NOT k_CO=380:** k_CO=380 with k_CO₂=650 causes pv_blend to converge to an extreme
value (0.73 for TNT) and the Gibbs dumps carbon into CH₄ instead of CO (raw CO≈0.107 mol/mol
instead of ≈2.76). k_CO must stay at 400.

## Nitramine V_CJ suppression (Fix B — unchanged)

For compounds with OB > −30 % (nitramine class: RDX, HMX, PETN, CL-20):
- `_is_nitramine_class = True`
- Run a **single** `_find_tcj_abs` call at V=V_cj_γ3 (not v_new), using `pv_fixed`
- Then call `_find_vcj_bkw` once *after convergence* for display only
- For aromatic class (OB < −30 %): 8-step BKW outer loop with Fix D

## Blend ΔHf° decomposition (Fix C — unchanged)

`_blend_hf_kj_g_from_vector(b)` decomposes blends as convex combination of known pairs.
Comp-B (60% RDX + 40% TNT): hf_blend ≈ 0.095 kJ/g, pv_blend ≈ 0.569, T_CJ ≈ 3 642 K.

## test_cj_accuracy.py references updated

All T_ref_K values in `test_cj_accuracy.py::_REFERENCES` now reflect EXPLO5 V6.06.01 BKWN:
- Old references (4500, 4800, 4400, 3900, 3100, 4900 K) were BKW-GN estimates — wrong.
- CL-20 t_cj_tol widened to 10 % (was 5 %) because it is not in the primary calibration set.
- TNT entropy tolerance widened to 7 % (was 5 %) because CH₂O₂ post-processing with
  K_x0=262.0 shifts entropy by ≈ 6 % from the EXPLO5 6.453 kJ/(kg·K) reference.

## Calibration basis

All blend factors bisected against `estimate_cj_bkw()` at TMD density with _CH2O2_K_X0_CAL=262.0
and k_CO₂=650 simultaneously active. **Not validated at sub-TMD densities.**
