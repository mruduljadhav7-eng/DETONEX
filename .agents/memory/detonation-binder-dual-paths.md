---
name: detonation.py binder/diluent dual code paths
description: Two independent code paths resolve binder/filler CHNO+ΔHf° in compute_cj; a new ingredient source must be wired into both.
---

## The two paths
`compute_cj()` in `services/ballistics-engine/app/services/detonation.py` has
two separate places that resolve a binder/filler/diluent ingredient's CHNO
formula and ΔHf°, and they do NOT share a lookup step:

1. The Kamlet-Jacobs `_dil_terms` construction loop — feeds the K-J D/P
   diluent-decomposition estimate.
2. The `_resolve_binder_chno`-based binder-CHNO-accumulation loop further
   down — feeds `_blend_C/H/N/O` and `_binder_hf_kj_g_he`, which the
   BKW/Gibbs-solver product-distribution path actually consumes.

**Why this matters:** a component can be fully resolved for K-J purposes
(no warning, plausible D/P) while still being invisible to the Gibbs solver
(silently excluded from element balance, dropped from
`detonation_warnings` only becomes non-null there) — or vice versa. Testing
just one path's absence-of-warning is not sufficient evidence the whole
feature works end-to-end.

**How to apply:** whenever adding a new source of binder/filler chemistry
(custom ingredients, a new alias table, a new database-backed lookup), patch
the fallback into *both* call sites, then confirm via a live
`/api/ballistics/evaluate` request that `detonation_warnings` is null/absent
for that ingredient — that's the only observable proof both paths picked it
up.
