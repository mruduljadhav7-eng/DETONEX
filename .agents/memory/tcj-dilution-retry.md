---
name: T_CJ ΔHf° attribution for diluted single-HE blends
description: Why a single HE diluted by inert binder/filler can drive the T_CJ solver's ΔHf° attribution wrong, what was tried, and what still doesn't work.
---

# T_CJ ΔHf° attribution for diluted single-HE blends

## The problem
`predict_products_chno` (bkw_eos.py) resolves ΔHf° from the diluted elemental vector `b`
(primary HE + inert binder/filler atoms, both on a "per gram of HE" basis). For some
diluted single-HE blends this resolution silently produces a badly wrong T_CJ:
- HMX/PU/Wax/Graphite (97.5/1.2/0.8/0.5): T_CJ overshoots target by +29.8%
- CL-20/PU 97.5/2.5, CL-20/Wax 97.5/2.5: T_CJ overshoots by +22–25%, sometimes pinned
  exactly at the solver's T_hi bracket bound (5000K)

But naively "fixing" this by re-resolving ΔHf°/MW from the *undiluted* HE-only formula
(`hf_match_formula` param, passed by detonation.py as the pre-dilution element vector)
broke previously-correct results for lightly diluted blends:
- RDX/Wax 95/5, HMX/Wax 95/5: regressed from ~(-4.9%, -0.1%) to (-20.2%, -17.6%)

## What was tried and ruled out
1. **Blanket override** (always use hf_match_formula when provided): fixes the
   HMX/PU/Wax/Graphite + CL-20 blends but regresses RDX/Wax and HMX/Wax badly.
2. **Fallback tier gated on "primary resolution failed"** (hf_known is None after both
   direct-fingerprint and blend-decomposition attempts on the diluted vector): does NOT
   discriminate — instrumentation showed `_blend_hf_kj_g_from_vector(b)` fails (hf_known
   stays None) for BOTH the broken cases AND the fine cases equally. All of them fall
   through to the empirical Q_KJ sensible-heat path on the primary attempt; the tables
   don't discriminate at that resolution.
3. **Gated on T_CJ bracket saturation** (`T_cj >= T_hi_bound - 2`): correctly rescues
   CL-20/PU (which does saturate) without regressing RDX/Wax or HMX/Wax, but does NOT
   catch HMX/PU/Wax/Graphite (result is 4585K, not exactly saturated) or CL-20/Wax
   (4801.8K, also not exactly saturated) — this is the fix currently in place (see
   `predict_products_chno`'s `_run_tcj_solve` + retry block). Net improvement, no
   regression, but leaves those two cases still ~20-30% high.

## Why this is hard
The `hf_match_formula` retry systematically *under*-predicts T_CJ for small dilutions
(ignoring the diluent's own ΔHf° treats it as a bigger inert heat sink than physically
correct), while the primary Q_KJ empirical path is calibrated to run mildly hot for
some blends. There's no single cheap signal that reliably separates "primary Q_KJ result
is fine" from "primary result is badly broken" — bracket-saturation catches only the most
extreme cases. A real fix likely needs the actual ΔHf° of each binder/filler component
(not an assumed 0) mass-weighted into the reactant-side energy balance, rather than a
fingerprint-match retry trick.

**Why:** multiple regression-inducing attempts this session; documenting so a future
session doesn't re-try the same two ruled-out heuristics from scratch.

**How to apply:** if asked to fix HMX/PU/Wax/Graphite or CL-20/Wax T_CJ accuracy, don't
retry blanket-override or hf_known-is-None gating — go straight to giving binder/filler
components (PU, Wax, Graphite) real ΔHf° values in a lookup table and mass-weighting them
properly into the reactant-side enthalpy, instead of resolving ΔHf° purely from element-
vector fingerprint matching.
