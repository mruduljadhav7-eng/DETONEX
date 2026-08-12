---
name: Rocket CEA card accuracy (thermochem.py)
description: Why RocketCEA can converge cleanly yet give a wrong answer for rocket-performance formulations.
---

## RocketCEA converging is not proof the card is correct

`provenance == "rocketcea"` only proves the solver ran and converged — it
says nothing about whether the ingredient card data (formula stoichiometry,
molar enthalpy) or the card-builder's line formatting is correct. A wrong
formula, a wrong enthalpy sign/magnitude, or a subtle reactant-card
formatting mistake does not raise an error or fall back to a stub; it
silently converges to a *different, wrong* equilibrium (seen: 10–18% high
T_flame/C*/Isp from bad card data alone). Never treat "no exception" or a
`rocketcea` provenance tag as sufficient validation for a propellant card
change — always cross-check against an independent reference computation.

## How to validate a card fix

Build a hand-written single-line reactant card that matches a real,
independently-obtained NASA CEA output (chamber T, c*, MW) for the exact
same composition and pressure, and compare bit-for-bit. If the numbers
don't match even though the composition and stated enthalpies match,
suspect the card *serialization* (how the wrapper turns component data into
CEA card text), not the solver — a small formatting deviation from a known
working reference card can throw off the whole mixture's energetics, not
just the field that changed.

## Golden/regression test ranges need periodic revalidation

A propellant-family golden-test range sourced from general literature (e.g.
"AP/HTPB/Al composites run 3300–3600 K") can be wrong for a *specific*
formulation whose oxidizer/binder/metal ratios differ from what that
literature range was drawn from. When a card-accuracy bug is fixed and a
previously-passing golden case starts failing, don't assume the fix is
wrong by default — recompute the golden reference for that exact
composition and reconcile the assertion range against it before assuming
the newly-failing test is evidence of a regression.
