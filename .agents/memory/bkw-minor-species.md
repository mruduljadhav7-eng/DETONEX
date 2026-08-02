---
name: BKW minor species equilibration
description: How HCN, CH4, C2H4, C2H6, NO are computed as post-processing steps in bkw_eos.py; why H2 cannot be used as H source; calibration K_mol0 values.
---

# BKW Minor Species Equilibration (Task #754)

## Rule
Avoid using n_H2 as a reactant in any post-processing equilibration. H2 is ~43× below EXPLO5 reference for RDX due to the sequential CH2O2 equilibration over-consuming CO+H2O. Use NH3 as the H source instead.

**Why:** Our sequential Gibbs→CH2O2→NH3→minor-species approach cannot replicate EXPLO5's simultaneous Gibbs solve. H2 is architecture-limited. NH3 is correctly produced by `_compute_nh3_equilibrium` and is available as an H source for hydrocarbons.

## How to apply
When adding a new hydrocarbon or N-H species equilibration in `bkw_eos.py`:
- Write the reaction using C(d), NH3, CO, CO2, N2, H2O as reactants — NOT H2
- Use the K_mol = K_mol0 × P_CJ / T_CJ scaling pattern established for NH3
- Guard: require n_C_cond > 1e-9 (Boudouard regime = CO abundant)

## Calibrated reactions and K_mol0 values (RDX, ρ=1.80 g/cm³)

| Function | Reaction | K_mol0 | EXPLO5 target |
|---|---|---|---|
| `_compute_hcn_equilibrium` | CO + NH3 → HCN + H2O | 82.0 | 0.008171 mol/mol |
| `_compute_ch4_c2hx_equilibrium` | C(d)+4/3NH3→CH4+2/3N2 | 3750.0 | CH4=0.00259 |
| | 2C(d)+4/3NH3→C2H4+2/3N2 (ratio 0.1513×CH4) | — | C2H4=0.000392 |
| | 2C(d)+2NH3→C2H6+N2 (ratio 0.0996×CH4) | — | C2H6=0.000258 |
| `_compute_no_equilibrium` | N2+CO2→2NO+C(d) | 1.25e-6 | 0.000143 mol/mol |

## Ordering matters
Call in this order after NH3 equilibration (each consumes NH3):
1. `_compute_hcn_equilibrium` — uses CO+NH3
2. `_compute_ch4_c2hx_equilibrium` — uses C(d)+remaining NH3
3. `_compute_no_equilibrium` — uses N2+CO2 (independent)

## NH2 is architecture-limited
NH2 is ~60× too large vs EXPLO5 because H2 is near-zero (low denominator in NH3→NH2+0.5H2 Kp). The existing test only checks NH2 < NH3 — this pre-existing limitation is not fixed by Task #754.
