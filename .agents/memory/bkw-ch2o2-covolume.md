---
name: BKW CH₂O₂ covolume and K_p stability
description: Why k_CH2O2 must stay at 530 and why the NASA-7 K_p approach fails for CH₂O₂ equilibration
---

## Rule
`_EQ_COVOLUMES["CH2O2"]` must remain at **530** cm³/mol. Do NOT change it to 380.

**Why:** Setting k=380 destabilises the Gibbs NR for O-positive explosives (PETN, CL-20). The NR clips `log_n` to 100, returning n_i = exp(100) = 2.688×10^43 for ALL species — the solver diverges silently. PETN and CL-20 element balance errors become 10^46%. k=530 gives stable convergence for all tested CHNO compounds.

## K_p approach for CH₂O₂ equilibration does not work
The `_compute_ch2o2_equilibrium` post-processor (defined but unwired) cannot reproduce EXPLO5's CH₂O₂ output. At 2900–4400 K:
- NASA-7 dg_ideal for CO+H₂O→CH₂O₂ = +17.2 (reaction very unfavorable)
- K_p = 3.5×10⁻⁸ at standard pressure
- Even with BKW pressure ratio P/P° ≈ 190,000 and fugacity correction, K_x ≈ 1.45×10⁻³ ≪ 1
- EXPLO5 gives K_x ≈ 1.40 for TNT — a factor of ~1000 larger

EXPLO5 must use different thermochemical data or a different formulation for CH₂O₂. The NASA-7 approach cannot bridge this gap.

**How to apply:** If future work tries to reproduce EXPLO5 CH₂O₂ fractions (0.682 mol/mol for TNT), do NOT use NASA-7 K_p from `_gibbs_mu_ideal`. Investigate EXPLO5's internal thermochemical database or fit an empirical correction directly to the Gibbs chemical potential for CH₂O₂.
