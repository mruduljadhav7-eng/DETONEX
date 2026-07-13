---
name: BKW Gibbs equilibrium solver
description: Design decisions and known limitations in the bkw_eos.py Gibbs product solver
---

# BKW Gibbs Equilibrium Solver

## Key design decisions

**Separate covolume path for Gibbs solver:**  
`_eq_covolume()` is distinct from `_k_water()` / `effective_covolume()`. Changing the Gibbs covolumes does NOT affect `bkw_x` / `bkw_pressure_gpa`. Intentional — the existing BKW P_CJ calibration must not be disturbed.

**Calibrated covolumes for `_eq_covolume()` (as of final calibration):**
- k_H₂O = **270 cm³/mol constant** (no T-correction). The T-corrected formula 1000×(890/(T+890))² collapses to ~14 cm³/mol at CJ T, making H₂O nearly ideal-gas; this over-suppresses CO₂ and drives TNT CO₂ below 0.8 mol/mol. Constant 270 (BKWN Wilson-Cowan reference) gives the right Boudouard balance for TNT.
- k_NH₃ = **380 cm³/mol constant** (no T-correction). T-correction gives ~20 cm³/mol at CJ T — near-zero BKW penalty that causes spurious NH₃ at high x values (RDX/HMX cases). Constant 380 eliminates the artefact.
- k_CO₂ = 600, k_CO = 390, k_N₂ = 380, k_NO = 800 (unchanged).

**Condensed-C suppression via oxygen balance:**  
`_solve_gibbs_chno` only allows C(d) condensation when `O_eff < C_total - 1e-9`, where `O_eff = b[3] - b[1]/2` (oxygen remaining after all H → H₂O). When O_eff ≥ C_total, the solver uses gas-only (`fixed_pots=None`), which forces the element balance to uniquely determine CO/CO₂ — matching EXPLO5 stoichiometric products for RDX (CO=3), HMX (CO=4), PETN (CO=2, CO₂=3). TNT is O-deficient (O_eff=3.5 < C=7) so Boudouard equilibrium runs normally.

**Why:** Without this check, the BKW Gibbs solver finds CO₂+C(d) as the Gibbs minimum for O-balanced explosives (because k_CO₂=600 < 2×k_CO=780 makes Boudouard correction favour CO₂). This gives 90%+ error on CO for RDX/HMX vs EXPLO5. Adding the check is thermodynamically principled: condensed C cannot form if all C can be fully oxidised to CO by available O.

**PV-work correction — two separate fractions:**  
- **Absolute-enthalpy path** (known ΔHf°): `pv_abs = D²/300e6` kJ/g (≈10.7% of Hugoniot). Calibrated against EXPLO5 BKWN — brings TNT, RDX, HMX, PETN all within 200 K of EXPLO5 T_CJ. Full D²/32e6 overcorrects by 400–1100 K for balanced explosives.
- **Sensible-heat fallback path** (blends, no ΔHf° table entry): `pv_sens = D²/32e6` kJ/g (unchanged). This path uses Q_KJ as the energy baseline so the full Hugoniot fraction is correct there.

**BKWN parameters used:**  
α=0.5, β=0.16, κ=11.83, θ=400 (Wilson-Cowan BKWN set; NOT the BKWN-2 set with β=0.38, κ=9.41, θ=4250).

**(1+βx) fugacity factor:**  
`_bkw_ln_phi(ki, K_bar, x) = x(1+βx)exp(βx)kᵢ/K̄` — correct thermodynamic derivative of BKW free energy. Earlier versions used `x·exp(βx)·kᵢ/K̄` (missing 1+βx).

**Overflow guard:**  
Cap `x ≤ 8.0` in `_solve_gibbs_chno` and `bx = βx ≤ 700` in `_bkw_ln_phi`. Without these guards, unconverged NR steps inflate n_gas_tot → tiny V_molar → x >> 1800 → `math.exp()` overflow. Physically x ≈ 2–4 at CJ; cap at 8 is safe.

## Final calibration results (EXPLO5 BKWN reference)
| Explosive | T_CJ | EXPLO5 | err | CO err | CO₂ err | C(d) err |
|-----------|------|--------|-----|--------|---------|---------|
| TNT  | 2893 K | 3070 K | −177 K ✓ | 3.7% ✓ | 4.8% ✓ | 0.8% ✓ |
| RDX  | 3612 K | 3700 K | −88 K ✓  | 0.2% ✓ | — | — |
| HMX  | 3642 K | 3820 K | −178 K ✓ | 0.1% ✓ | — | — |
| PETN | 3950 K | 4100 K | −150 K ✓ | 0.7% ✓ | 0.4% ✓ | — |

All 16 existing tests pass after calibration.
