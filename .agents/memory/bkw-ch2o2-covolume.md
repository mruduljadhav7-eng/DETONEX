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

    K_x = 238.9 [K/GPa] × P_BKW / T_CJ

Calibration point: TNT CJ (T≈2890 K, P_BKW≈24.43 GPa) → K_x=2.02 → ξ=0.692 mol/mol ≈ EXPLO5 0.682 ✓. The function is wired in `predict_products_chno` after the primary Gibbs solve (post-processing only — does not affect NR stability).

**Why:** BKW pressure enters as (P/P°)^Δn with Δn=−1; temperature enters inversely via equilibrium anti-correlation. Atom balance is conserved by quadratic construction.

**How to apply:** k_CH2O2 must stay 530 (not 380 — 380 overflows NR). The calibrated K_x is the only viable path to match EXPLO5 CH₂O₂ fractions from this codebase's architecture.
