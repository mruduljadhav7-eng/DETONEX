---
name: BKW Gibbs equilibrium solver
description: Design decisions and known limitations in the bkw_eos.py Gibbs product solver
---

# BKW Gibbs Equilibrium Solver

## Key design decisions

**Separate covolume path for Gibbs solver:**  
`_eq_covolume()` is distinct from `_k_water()` / `effective_covolume()`. Changing the Gibbs covolumes does NOT affect `bkw_x` / `bkw_pressure_gpa`. Intentional — the existing BKW P_CJ calibration must not be disturbed.

**BKWN constants, BKWN-2 H₂O covolume:**  
Solver uses BKWN constants (α=0.5, β=0.38, κ=9.41, θ=4250) but with H₂O covolume constant 1000 (not 280 from BKWN-1). CO=390, CO₂=600, N₂=380 remain BKWN calibrated. Using the "EXPLO5 Wilson-Cowan" CO value of 630 causes spurious O₂ production for oxygen-balanced explosives (RDX/HMX) — do NOT use 630 for CO.

**PV-work correction (Rankine-Hugoniot):**  
`Q_eff = Q_kJ_g − D²/(32×10⁶)` kJ/g.  This accounts for the Hugoniot shock work (γ=3 KJ approximation). Without it, T_CJ is ~400 K too high and the CO₂↔CO equilibrium over-favors CO. `D_m_s` is an optional parameter; omitting it disables the correction.

**Why:** Code review rejected solver when this was missing; CO/CO₂ split was wrong direction.

**(1+βx) fugacity factor:**  
`_bkw_ln_phi(ki, K_bar, x) = x(1+βx)exp(βx)kᵢ/K̄` — correct thermodynamic derivative of BKW free energy. Earlier versions used `x·exp(βx)·kᵢ/K̄` (missing 1+βx).

**Overflow guard:**  
Cap `x ≤ 8.0` in `_solve_gibbs_chno` and `bx = βx ≤ 700` in `_bkw_ln_phi`. Without these guards, unconverged NR steps inflate n_gas_tot → tiny V_molar → x >> 1800 → `math.exp()` overflow. Physically x ≈ 2–4 at CJ; cap at 8 is safe.

## Known limitations (see task #648 for calibration)

- RDX/HMX produce small amounts of O₂ (0.1–0.9 mol) — unphysical for O-balanced explosives. Root cause: BKWN CO₂=600 > CO=390 penalises CO₂, but combined with BKW outer loop the solver sometimes finds local minima with O₂+C(cond) instead of CO₂. Full fix requires covolume re-calibration against EXPLO5 reference cases.
- HCOOH production is near zero at T_CJ ≈ 1500–2000 K — thermodynamically correct with NASA-7 data at those temperatures. EXPLO5's HCOOH=0.68 mol/mol for TNT likely uses different thermochemical data.
- H₂O is not suppressed below its maximum (all H→H₂O) because BKW correction for H₂O is only ~3 RT at CJ conditions with BKWN constants; would need BKWC constants (β=0.16, θ=400) for stronger suppression.
