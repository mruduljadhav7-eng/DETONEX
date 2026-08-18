---
name: BKW correction factors follow KJ identity
description: D/P/Q_det correction tables must resolve grade/polymorph names via the canonical KJ identity, not bare _norm() lookup
---

# BKW correction factors follow KJ identity

**Rule:** Any per-compound calibration table in detonation.py must be looked up through `_bkw_correction_factor(name, table)` — never a raw `table.get(_norm(name), 1.0)`. It resolves in three tiers: direct `_norm()` key → restricted KJ identity (exact + variant-suffix + alias BFS only; the short-prefix pass is deliberately excluded so fragments like "cl" can't inherit RDX calibration) → parameter-fingerprint canonicalisation (grade/supplier entries with their own exact KJ keys but numerically identical parameters, e.g. "Eurenco RDX", inherit the canonical compound's factors).

**Why:** Database primary names carry polymorph/grade qualifiers ("HMX (β-form)", "CL-20 (ε-form)", "RDX (D50 5.0 μm)" — 163 such entries). A bare `_norm()` lookup misses them, silently defaults the factor to 1.0, and produces P = ρD²/4 exactly — which pins γ_CJ at exactly 3.0000 (γ = ρ₀D²/P − 1 algebraically). That exact-3.0 signature is the diagnostic: it means a correction table lookup failed, not that γ was computed.

**How to apply:** If a formulation reports γ_CJ ≡ 3.000, check which correction table missed the component name. The correction identity should follow whatever KJ identity the component already resolves to (calibration is only consistent with the KJ parameters actually used).

## Q_det display correction

`heat_of_detonation_kJ_kg` applies `_Q_DET_CORRECTION` (RDX 0.9193, HMX 0.9054) to the detonating components' KJ Q contribution **for display only** — `Q_blend` feeding φ, D, and the BKW Gibbs solver stays uncorrected, because D and T_CJ calibrations depend on the raw KJ Q. EXPLO5 blend data showed the effective per-gram-of-HE heat is constant across wax loadings (RDX 5739±12, HMX 5686±5 kJ/kg), proving a pure-compound display bias, not a dilution-model error.

CL-20 deliberately has NO Q factor: CL-20/PU is +4.5 % but CL-20/Wax is −8.6 % (opposite sign — near-O-balanced CL-20 partially oxidises hydrocarbon wax in EXPLO5's full equilibrium; the per-component O-balance diluent model gives O-free binders q = 0). A single factor cannot satisfy both; the wax case is a documented architecture limit (wider test tolerance, not a correction).

n_gas comparison vs EXPLO5 sheets: their "mol/mol EM" uses a relative molar mass that includes binder; ours uses HE-fraction MW ÷ w_det. Always convert both to mol per gram of charge before comparing — apparent +15–30 % "errors" vanish (real agreement is +0.2–7 %).
