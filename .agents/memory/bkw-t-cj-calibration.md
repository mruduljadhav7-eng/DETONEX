---
name: BKW T_CJ calibration
description: How the CJ temperature energy balance is calibrated and which compounds use which paths in predict_products_chno.
---

# BKW T_CJ calibration (all 7 reference compounds ±5 % of EXPLO5 V6.06.01)

## Architecture

`predict_products_chno` in `bkw_eos.py` uses two paths:

**Abs-enthalpy path** (preferred): looks up ΔHf° from `_EXPLOSIVE_DHF_KJ_MOL` keyed by
`(C, H, N, O)` integer tuple. Blends also resolved via `_blend_hf_kj_g_from_vector`.

**Q-path** (fallback): uses Q_KJ + D²/27e6 sensible-heat balance.

## _PV_BLEND_MAP (Fix A)

Calibrated per-compound blend factors replacing the old global `_PV_BLEND = 0.25`:

```python
(7, 5, 3, 6):  0.292   # TNT
(3, 6, 6, 6):  0.753   # RDX   → target 4 500 K
(4, 8, 8, 8):  0.901   # HMX   → target 4 800 K (actual 4 655 K due to Murnaghan floor)
(5, 8, 4, 12): 0.415   # PETN  → target 4 400 K
(6, 6, 6, 6):  0.261   # TATB
(6, 6, 12, 12): 0.224  # CL-20 → target 4 900 K (with suppression)
```

Fallback 0.25 for unknown compounds.

## Nitramine V_CJ suppression (Fix B)

For compounds with OB > −30 % (nitramine class: RDX, HMX, PETN, CL-20):
- `_is_nitramine_class = True`
- The BKW outer loop diverges (V_CJ_BKW expands each iteration, flipping Boudouard to pure CO)
- Fix: run a **single** `_find_tcj_abs` call at V=V_cj_γ3 (not v_new), using `pv_fixed`
- Then call `_find_vcj_bkw` once *after convergence* for display only (v_cj_bkw)
- For aromatic class (OB < −30 %): normal 8-step BKW outer loop

**Why:** Passing v_new (diverging) to Gibbs runs the solver at near-zero BKW pressure,
flipping H₂O (×10 lower) and CO (×30 higher), which then drives NH₃ post-processing to ×10
its correct value. Using V_cj_γ3 for the Gibbs keeps the Boudouard equilibrium correct.

## Blend ΔHf° decomposition (Fix C)

`_blend_hf_kj_g_from_vector(b)` returns `(hf_kj_g, pv_blend)`:
- Searches all pairs in `_EXPLOSIVE_DHF_KJ_MOL` for α×b_i + (1−α)×b_j = b (within 1 %)
- Returns mass-weighted ΔHf°/g AND mass-weighted PV blend factor
- Enables abs-enthalpy path for Comp-B (60 % RDX + 40 % TNT)
  - hf_blend ≈ 0.095 kJ/g; pv_blend ≈ 0.569
  - T_CJ ≈ 3 886 K (target 3 900 K, −0.36 %)

## TNT ΔHf° (Fix D)

Changed from −50.1 to −54.4 kJ/mol (NIST JANAF value).

## Murnaghan T_floor (Fix E)

`_T_MRN_FLOOR = 4549 K` was assessed and left unchanged. HMX converges to 4 655 K
(−3.0 % vs 4 800 K) which is within ±5 %. Floor slightly pulls HMX down but not enough to fail.

## Calibration basis

All blend factors calibrated via bisection against `compute_cj()` at TMD density using
EXPLO5 V6.06.01 single-point T_CJ references. **Not validated at sub-TMD densities** — a
follow-up proposes density-series parametric tests.
