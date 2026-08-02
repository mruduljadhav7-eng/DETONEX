---
name: DGQA component aliases
description: SWAX8 (Special Wax No. 8) and TNC (trinitrocellulose) added for DGQA formulations; fallback density dict uses longest-key-first sort to prevent short-key false matches.
---

# DGQA component aliases

## SWAX8 — Special Wax No. 8
- Code: `SWAX8` in `components_data.py`
- Formula: C28H58, density 0.92 g/cm³, Tm ≈ 76 °C
- Aliases: "swax8", "special wax 8", "wax no. 8", "wax 8", "Ordnance wax No. 8", "special wax no. 8", "special wax no 8", "swax 8"
- **Inert** — no KJ params; contributes only to blend density via `_blend_density` fallback
- Fallback density matched via "swax" key (density 0.92) in the fallback dict

## TNC — Trinitrocellulose
- Indian ordnance designation for NC 13.45 % N (= NC-1345)
- KJ params: N=0.02900, M=26.00, Q=1090.0, rho_tmd=1.670 (same as "nc" entry)
- Keys in `_KJ_PARAMS`: "tnc", "trinitrocellulose", "nc-1345"
- Aliases added to `NC-1345` entry in `components_data.py`: "TNC", "trinitrocellulose", "tri-nitrocellulose", "NC-1345", "nc-1345"
- Use "tnc" as component name in test fixtures

## Fallback density dict fix
`_blend_density` fallback uses `sorted(_fallback_rho.items(), key=lambda x: -len(x[0]))` so longer/more-specific keys match before short accidental substrings like "al" (in "special"), "nc" (in "ordnance"), "mg" (in "magnesium").

Added keys: "wax": 0.92, "swax": 0.92, "paraffin": 0.90, "pu": 1.20, "polyurethane": 1.20, "graphite": 2.20.
