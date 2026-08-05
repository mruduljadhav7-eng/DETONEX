---
name: KJ diluent decomposition
description: How Kamlet-Jacobs D/P mixing accounts for binder/filler dilution in the ballistics engine's detonation.py.
---

## Problem
The Kamlet-Jacobs correlation (`compute_cj` in `services/ballistics-engine/app/services/detonation.py`) mixes `N_blend`/`Q_blend`/`M_blend` only over components that resolve to a `_KJ_PARAMS` entry (tabulated literature explosives). Any component that doesn't resolve there (binders, waxes, fillers) contributed **zero** gas moles and **zero** heat — treated as pure inert dead weight. This over-penalized dilution: for RDX/Beeswax 95/5, D and P came out 3.6%/7.0% below the EXPLO5 V6 reference.

## Fix
Any component NOT in `_KJ_PARAMS` but with a resolvable CHNO formula (via `_CHNO_FORMULA`/`_REACTANT_CHNO_CACHE`) now gets its own gas-yield and (if its heat of formation is known via `_BINDER_DHF_KJ_G`) heat contribution, computed independently via the classical Kamlet & Jacobs (1968) "arbitrary" O-balance decomposition rule: N→N2 first, remaining O→H2O then→CO2, leftover O→O2, leftover H→H2, leftover C→solid graphite (excluded from gas count). These per-diluent contributions are added additively into the existing mass-weighted `N_blend`/`M_blend`/`Q_blend` sums.

**Why per-component (not joint whole-blend) decomposition:** a joint decomposition of the combined explosive+diluent elemental formula would be more physically correct (it would let the explosive's spare oxygen oxidize the diluent's carbon/hydrogen more fully), but restructuring `compute_cj` to do that requires moving the already-existing whole-blend elemental composition computation (built later in the function for the BKW/Gibbs solver) much earlier, which risks destabilizing well-calibrated neat-explosive paths. The simpler additive approach was verified numerically to close most of the RDX/Beeswax gap (D −3.6%→−0.7%, P −7.0%→−1.5%) without touching neat-explosive behavior at all (diluent term is exactly zero when every component resolves to `_KJ_PARAMS`).

**Known gap:** most binders in `reactants.json` (nitrocellulose, CTPB, PBAN, PTFE, Viton, PVA, etc.) have no `_BINDER_DHF_KJ_G` entry, so their gas-mole contribution now works but their heat contribution still silently defaults to 0 — same class of understatement as beeswax before this fix, just for the heat term instead of the gas term. See task #829 (proposed follow-up) before assuming a diluted-blend Q value is complete.

## How to apply
When touching `compute_cj`'s N/Q/M mixing logic or `_BINDER_DHF_KJ_G`, preserve the invariant that the diluent-contribution loop only fires for components absent from `det_name_fracs` (i.e. never changes neat/multi-explosive-only blends). Regression tests live in `services/ballistics-engine/tests/test_kj_diluent_decomposition.py`.
