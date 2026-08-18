---
name: Detonation per-gram-of-charge basis convention
description: Basis rules for the Gibbs/BKW pipeline in compute_cj — solver inputs and all extensive per-mass outputs are per gram of CHARGE, not per gram of HE.
---

# Detonation basis convention (per gram of charge)

**Rule:** Everything fed into `_bkw_predict_products` and every extensive
per-mass output published by `compute_cj` is on the **per-gram-of-CHARGE**
basis: the blend element vector, direct ΔHf°, product amounts (mol/g,
mol/kg), thermodynamic Q, calorimetric Q, entropy, internal energy,
`hf_kJ_kg`/`ef_kJ_kg`. The compression energy and V_CJ were always
charge-basis (V₀ = 1/ρ₀ of the charge), so no mixed-basis sums remain.
Only the mol-per-mol-of-EM display columns convert back, via the effective
MW `_charge_g_per_mol_em = _he_formula_mw / w_det_total`.

**Why:** The element vector used to be per gram of HE (all atoms ÷
w_det_total) while V, Q, D, ρ were per gram of charge. For heavy dilution
(triple-base classified 55 % HE) the vector inflated ~1.8×, drove BKW x to
its cap, and the Newton-Raphson element balance diverged at every T in the
bisection bracket → "Partial result" (null T_CJ/entropy). The magnitude of
b alone can break the solver — rescaling ×w converged cleanly at the same
V/P/ρ.

**How to apply:** When adding any new per-mass output or solver input in
the Gibbs block of `compute_cj`, keep it charge-basis. Reactant Hf from
`_HF_KJ_MOL` lookups accumulates per gram of HE — multiply by
`_gibbs_basis` (= w_det_total) before pairing with product sums.
Exception: `hf_match_formula` (`_he_only_formula`) must STAY per-gram-of-HE
— the rescue tier in bkw_eos fingerprint-matches it against pure-compound
per-gram vectors.

Related: element totals recovered from the published product table run
~1–3 % high vs charge composition because the sequential minor-species
post-equilibrations (NH₃, HCN, CH₄…) don't strictly conserve elements —
pre-existing; a basis regression would show +1/w−1 (e.g. +67 % at 60/40).
