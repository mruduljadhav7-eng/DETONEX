---
name: BKW CH₂O₂ covolume and K_p stability
description: Why k_CH2O2 must stay at 530 and why the NASA-7 K_p approach fails for CH₂O₂ equilibration
---

## Rule
`_EQ_COVOLUMES["CH2O2"]` must remain at **530** cm³/mol. Do NOT change it to 380.

**Why:** Setting k=380 destabilises the Gibbs NR for O-positive explosives (PETN, CL-20). The NR clips `log_n` to 100, returning n_i = exp(100) = 2.688×10^43 for ALL species — the solver diverges silently. PETN and CL-20 element balance errors become 10^46%. k=530 gives stable convergence for all tested CHNO compounds.

## K_p approach for CH₂O₂ equilibration does not work — use calibrated K_x instead

The NASA-7 ideal-gas K_p for CO+H₂O→CH₂O₂ at CJ temperatures is ~3.5×10⁻⁸ — 10,000× too small to reproduce EXPLO5's 0.682 mol/mol CH₂O₂ for TNT, even after BKW pressure and fugacity corrections. EXPLO5 uses different thermochemical data for formic acid.

**Working solution**: empirical calibrated K_x in `_compute_ch2o2_equilibrium`:

    K_x = 1475.0 [K/GPa] × P_BKW / T_CJ

Calibration point: TNT CJ at actual BKW-Gibbs solver conditions (T=3765 K, P_BKW=38.52 GPa, n_CO=0.818 mol/mol pre-eq) → K_x=15.09 → ξ=0.622 mol/mol ≈ EXPLO5 0.682 ±10% ✓.

The function is wired in `predict_products_chno` after the primary Gibbs solve (post-processing only — does not affect NR stability). Only active when n_C_cond > 0 (O-deficient compounds only).

**Why K_x0_cal = 1475.0, not 238.9:** Earlier calibration assumed T_CJ ≈ 2890 K (incorrect), but the BKW-Gibbs absolute-enthalpy path gives T_CJ = 3765 K for TNT at ρ=1.654 g/cm³. At higher T, a proportionally larger K_x0_cal is needed to achieve the same K_x at the actual operating conditions. K_x0_cal = K_x_target × T_CJ / P_BKW = 15.09 × 3765 / 38.52 = 1475.0.

**O-deficiency guard:** CH₂O₂ equilibration only runs when n_C_cond > 0 (i.e., condensed C is present, indicating an O-deficient compound). For O-balanced/O-positive explosives (RDX, HMX, PETN, CL-20) the Gibbs solver drives all C to CO₂; applying K_x there over-converts ppm-level residual CO and produces unrealistic CH₂O₂ fractions (e.g. 2.28 mol/mol for RDX with K_x≈15).

**Atom balance:** Conserved by quadratic construction — each ξ removes one CO (1C,1O) and one H₂O (2H,1O) and adds one CH₂O₂ (1C,2H,2O). H balance error stays < 0.002%.

**How to apply:** k_CH2O2 must stay 530 (not 380 — 380 overflows NR). K_x0_cal must stay 1475.0 (not 238.9 — that was calibrated at the wrong T). The n_C_cond guard must remain — without it, O-balanced explosives get spurious multi-mol/mol CH₂O₂.
