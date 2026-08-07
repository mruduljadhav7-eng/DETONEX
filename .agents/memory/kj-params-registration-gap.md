---
name: KJ-params registration gap for new explosive compounds
description: A compound existing in components_data.py with a detonating role is NOT enough for the detonation solver to recognize it — read before adding any new explosive/filler compound.
---

Adding a compound to `components_data.py` with a role in `_DETONATING_ROLES` (e.g.
"filler", "explosive") does not make the CJ detonation solver recognize it. The
solver's entry point (`has_detonating_components`, `compute_cj`) in
`services/ballistics-engine/app/services/detonation.py` requires the compound's
*name* to independently resolve via `_resolve_kj()` against `_KJ_PARAMS`. There
is no cross-validation between the reactant database and this table, so a
compound can have a perfectly valid role and still be silently skipped —
producing "No high-energy filler detected" even though the ingredient is
clearly an explosive.

**Why:** Found via Octanitrocubane (ONC): present in `components_data.py` under
three inconsistent duplicate entries with role "filler", but entirely absent
from `_KJ_PARAMS`, so `compute_cj()` skipped it with no error or warning.

**How to apply:** When adding any new energetic compound, register it in *all*
of these locations (all keyed by every name variant used in components_data.py,
normalized via `_norm()`):
- `_KJ_PARAMS` (detonation.py) — N (mol gas/g), M (avg. gas MW), Q (cal/g), rho_tmd
- `_CHNO_FORMULA` (detonation.py) — exact atom counts + MW, for oxygen-balance calc
- `_HF_KJ_MOL` (detonation.py) — ΔHf° (kJ/mol), solid/crystalline convention
- `_EXPLOSIVE_DHF_KJ_MOL` and `_PV_BLEND_MAP` (bkw_eos.py) — keyed by (C,H,N,O)
  formula tuple, feeds the BKW EOS T_CJ energy balance

If no EXPLO5/experimental calibration target exists for the compound (common
for research-only/never-bulk-synthesized explosives), it's fine to use the
same ΔHf° estimate across detonation.py and bkw_eos.py rather than the
dual-convention split used for HMX/CL-20/TATB (that split only exists to
reconcile a literature Hf value against an independently bisected T_CJ
calibration target — see `entropy-pref-calibration.md` and
`bkw-t-cj-calibration.md`). Also note: the BKW Gibbs NR solver can diverge
catastrophically for zero-hydrogen CHNO formulas (element-balance error many
orders of magnitude) and silently falls back to Springall-Roberts rules; the
fallback output was still numerically correct for ONC, but this is a latent
robustness gap worth retesting if adding more H=0 compounds.
