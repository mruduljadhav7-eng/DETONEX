---
name: BKW Gibbs equilibrium solver
description: Design decisions and known limitations in the bkw_eos.py Gibbs product solver
---

# BKW Gibbs Equilibrium Solver

## Key design decisions

**Separate covolume path for Gibbs solver:**  
`_eq_covolume()` is distinct from `_k_water()` / `effective_covolume()`. Changing the Gibbs covolumes does NOT affect `bkw_x` / `bkw_pressure_gpa`. Intentional — the existing BKW P_CJ calibration must not be disturbed.

**Calibrated covolumes for `_eq_covolume()` (as of EXPLO5 V6 calibration):**
- k_H₂O = **270 cm³/mol constant** (no T-correction). The T-corrected formula 1000×(890/(T+890))² collapses to ~14 cm³/mol at CJ T, making H₂O nearly ideal-gas; this over-suppresses CO₂ and drives TNT CO₂ below 0.8 mol/mol. Constant 270 (BKWN Wilson-Cowan reference) gives the right Boudouard balance for TNT.
- k_NH₃ = **380 cm³/mol constant** (no T-correction). T-correction gives ~20 cm³/mol at CJ T — near-zero BKW penalty that causes spurious NH₃ at high x values (RDX/HMX cases). Constant 380 eliminates the artefact.
- k_CO₂ = **650** (raised 600→650 as Fix F — reduces Boudouard BKW penalty Δk from 200→150), **k_CO = 400**, k_N₂ = 380, k_NO = 800.

**Boudouard CO bias for O-deficient explosives (TNT, TATB):**  
`_BOUDOUARD_CO_BIAS_STOICH = 1.06` — applied to `k_vec[_CO_SPECIES_IDX]` inside the BKW
loop when `_apply_boudouard_bias` is True (O_eff < b_C × 2/3 AND stoich C-condensation path
is active). Corrects TNT/TATB CO/CO₂ split to within ±15% of EXPLO5 BKWN without touching
global covolumes or the Murnaghan path used by RDX/HMX.  See bkw-boudouard-inversion.md.

**EXPLO5 V6 calibration results — TNT at ρ=1.654 g/cm³ (after Boudouard bias):**
| Metric    | EXPLO5 ref | Achieved | Error | Tolerance |
|-----------|-----------|---------|-------|----------|
| n_gas     | 5.881 mol/mol | ~5.8 | ~−1% | ±5% ✓ |
| T_CJ      | 3216 K    | 3365 K  | +4.6% | ±5% ✓ |
| CO        | 0.918     | 1.003   | +9.3% | ±15% ✓ |
| CO₂       | 1.030     | 0.923   | −10.3% | ±15% ✓ |
| CH₂O₂     | 0.682     | 0.697   | +2.3% | ±15% ✓ |

**Condensed-C suppression via oxygen balance:**  
`_solve_gibbs_chno` only allows C(d) condensation when `O_eff < C_total - 1e-9`, where `O_eff = b[3] - b[1]/2` (oxygen remaining after all H → H₂O). When O_eff ≥ C_total, the solver uses gas-only (`fixed_pots=None`), which forces the element balance to uniquely determine CO/CO₂ — matching EXPLO5 stoichiometric products for RDX (CO=3), HMX (CO=4), PETN (CO=2, CO₂=3). TNT is O-deficient (O_eff=3.5 < C=7) so Boudouard equilibrium runs normally.

**Why:** Without this check, the BKW Gibbs solver finds CO₂+C(d) as the Gibbs minimum for O-balanced explosives (because k_CO₂=600 < 2×k_CO=780 makes Boudouard correction favour CO₂). This gives 90%+ error on CO for RDX/HMX vs EXPLO5. Adding the check is thermodynamically principled: condensed C cannot form if all C can be fully oxidised to CO by available O.

**BKW self-consistent V_CJ iteration (added for EXPLO5 calibration):**  
Only runs when compound has known ΔHf° in `_EXPLOSIVE_DHF_KJ_MOL` AND D_m_s + rho_g_cm3 are provided. 4 outer steps bisect V_CJ where P_BKW(gas_mol_g, T_CJ, V_CJ) = P_KJ. Result stored in `DetonationProducts.v_cj_cm3_g`. Used by detonation.py for Ec instead of γ=3 approximation.

**V_CJ for TNT at ρ=1.654 g/cm³:** 0.4534 cm³/g — matches EXPLO5 0.452 cm³/g via γ=3
bootstrap (V_CJ = 3/(4×ρ)). No BKW bisection mismatch exists in the current engine state.

**n_gas counting convention (EXPLO5-compatible):**  
`n_gas` and `mean_mw_gas` computed BEFORE trace radicals (OH, H, O, N) are added. Trace radicals are still present in `gaseous` dict for entropy and product table. EXPLO5 BKWN tables count only primary equilibrium species.

**NASA-7 S°(T) entropy:**  
`detonation.py._compute_entropy_kJ_kg_K` uses full NASA-7 absolute entropy formula. Substantially higher than constant-Cp at T≈3800 K (key to hitting S=6.453 kJ/(kg·K) target).

**PV-work correction — two separate fractions:**  
- **Absolute-enthalpy path** (known ΔHf°): `pv_abs = D²/300e6` kJ/g (≈10.7% of Hugoniot). Calibrated against EXPLO5 BKWN — brings TNT, RDX, HMX, PETN all within 200 K of EXPLO5 T_CJ. Full D²/32e6 overcorrects by 400–1100 K for balanced explosives.
- **Sensible-heat fallback path** (blends, no ΔHf° table entry): `pv_sens = D²/32e6` kJ/g (unchanged). This path uses Q_KJ as the energy baseline so the full Hugoniot fraction is correct there.

**BKWN parameters used:**  
α=0.5, β=0.16, κ=11.83, θ=400 (Wilson-Cowan BKWN set; NOT the BKWN-2 set with β=0.38, κ=9.41, θ=4250).

**(1+βx) fugacity factor:**  
`_bkw_ln_phi(ki, K_bar, x) = x(1+βx)exp(βx)kᵢ/K̄` — correct thermodynamic derivative of BKW free energy.

**Overflow guard:**  
Cap `x ≤ 8.0` in `_solve_gibbs_chno` and `bx = βx ≤ 700` in `_bkw_ln_phi`. Without these guards, unconverged NR steps inflate n_gas_tot → tiny V_molar → x >> 1800 → `math.exp()` overflow. Physically x ≈ 2–4 at CJ; cap at 8 is safe.

**Ec computation fix in detonation.py:**  
`_compression_energy` initialized with γ=3 R-H approximation BEFORE the BKW try-block to avoid `UnboundLocalError` (Python treats `_bkw_prods` as a local due to later assignment). Overridden inside try-block when `v_cj_cm3_g > 0`.
