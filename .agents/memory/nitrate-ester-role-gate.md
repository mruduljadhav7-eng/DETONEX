---
name: Nitrate-ester role-gate exception
description: NC/NG/NQ family counts as detonating regardless of role (binder/plasticiser/filler); curated set semantics and matcher rules in detonation.py.
---

# Nitrate-ester role-gate exception

**Rule:** In double/triple-base propellants the structural components ARE
the energetic phase: NC serves as "binder", NG as "plasticiser" — roles in
`_ENERGETIC_NON_DET_ROLES` that normally demote a component to inert
diluent. `_DETONABLE_REGARDLESS_OF_ROLE` (nitrate esters + NQ, checked via
`_is_detonable_regardless_of_role`) overrides the role gate at both
`compute_cj` and `has_detonating_components`.

**Why:** Without it, a triple-base NC/NG/NQ formulation classified only
55 % as HE: D/P understated and the Gibbs element vector inflated past the
solver's feasible range (see detonation-basis-convention.md).

**How to apply:**
- Keep the set NARROW. HTPB, AP, PBAN, GAP, AN carry KJ screening entries
  but must remain role-excluded — `tests/test_gurney.py::
  TestDilutedHEBlendGurney` and composite-propellant semantics depend on it.
- Matcher: exact match, or prefix + non-LETTER next char ("nc12.0",
  "nitrocellulose(13.15%n)"), or a known viscosity-grade suffix
  ("nitrocellulosehighviscosity"). Arbitrary word continuations rejected
  ("dinitroanisole" vs "dina", "nitrocellulose-compatible …").
- DB naming uses short numeric aliases ("nc12.0", "nc1345") AND long
  suffixed forms — cover both when touching the matcher.
- Tests that need NC to behave as a diluent (binder ΔHf° heat path in
  test_kj_diluent_decomposition) mock `_is_detonable_regardless_of_role`
  to False.
