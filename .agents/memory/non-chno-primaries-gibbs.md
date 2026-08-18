---
name: Metal/non-CHNO primaries diverge the Gibbs solver
description: Azide/fulminate primaries parse a CHNO vector but carry invisible metal mass; solver divergence is expected, must be named not "fixed"
---

# Metal / non-CHNO primaries and the Gibbs solver

**Rule:** Compounds like AgN3, CuN3, Pb(N3)2, Hg(CNO)2 parse "successfully" through `_parse_formula_chno` (metal atoms are dropped but their mass stays in MW), producing an element vector with ~0 C/H/O per gram. The CHNO Gibbs equilibrium then diverges with astronomically large element-balance errors and falls back to Springall-Roberts (T_CJ=None). This is architectural, not a bug to converge away.

**Why:** The product basis is CHNO-only; 60–72 % of these compounds' mass is invisible to it. Task #888 chose to detect and NAME the condition rather than attempt a metal-species product basis.

**How to apply:** Detection lives in compute_cj's HE accumulation loop: CHNO mass sum < 90 % of stored MW → component listed in the `_non_chno_he` diagnostics that prefix the non-convergence warning. Don't try to make these converge; if adding metal product species ever becomes a goal, it's a solver-basis redesign, not a data fix.
