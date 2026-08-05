---
name: KJ diluent decomposition (binder gas + heat contribution)
description: How binders/fillers contribute gas moles and heat in Kamlet-Jacobs blend detonation calcs, and where that model structurally cannot help.
---

Binders/fillers assigned role "binder" (or otherwise outside `_DETONATING_ROLES`) in `compute_cj()` (services/ballistics-engine/app/services/detonation.py) skip the full explosive path and go through a diluent path:
- Gas moles: CHNO formula (`_CHNO_FORMULA` or `_REACTANT_CHNO_CACHE`) → `_kj_arbitrary_decomposition` → `_kj_gas_yield`.
- Heat: `_BINDER_DHF_KJ_G.get(_norm(name))` (defaults to 0 if absent) → `_kj_heat_of_decomposition_cal_g`.

**Known gap (as of Aug 2026):** most binder-class reactants.json entries now have gas coverage (task #828) and a growing set have heat coverage (task #829: nitrocellulose all grades, CTPB, PBAA, PBAN, PTFE). Still uncovered: Viton, Kel-F 800, cellulose acetate butyrate, PVA, dextrin, shellac, PVC, PVDF, natural rubber, NBR, SBR, polyisobutylene, silicone rubber, fluorosilicone rubber (tracked as a follow-up task).

**Structural limit — oxygen-free binders can never show heat via this path.** `_kj_heat_of_decomposition_cal_g` computes Q = max(Hf(reactant) − Hf(products), 0). If the binder's formula has no oxygen (e.g. CTPB/HTPB `(C4H6)n`, PTFE `(CF2)n`), the arbitrary-decomposition model can only produce H2/solid-carbon, both with Hf=0, so Q always clamps to 0 regardless of the ΔHf° value's sign or magnitude (this matches real pyrolysis-without-oxidiser thermochemistry — genuinely non-exothermic). Adding a ΔHf° for such a binder still matters because it feeds a **separate** direct mass-weighted energy balance (`_binder_hf_kj_g_he` / `hf_direct_kj_g_he`, task #820 Fix G) that shifts the BKW T_CJ estimate, but it will never move Q_blend/D/P. Only binders with real internal oxygen (NC, PU, wax, PEG, sugar-family, etc.) show a genuine Q_blend/D/P effect from this mechanism.

**Copolymer CHNO gap — PBAN/PBAA currently have zero effect anywhere.** `_parse_formula_chno` intentionally refuses "-"-joined copolymer formulas (e.g. PBAN's `(C4H6-C3H3N-C3H4O2)n`) because the monomer ratio is unspecified — this is correct, conservative behavior, not a bug. But it means PBAN/PBAA get skipped entirely (both the gas-yield loop and the direct-Hf loop `continue` on CHNO=None), so their `_BINDER_DHF_KJ_G` entries have no computed effect until someone hand-curates a fixed-ratio CHNO entry for them (tracked as a follow-up task) — do not assume a value in that dict is "live" without checking CHNO resolves first.

**Regression test pattern:** compare Q_blend/D/P (or T_CJ for the O-free/direct-balance case) against a "naive" run with the binder's `_BINDER_DHF_KJ_G` entry monkeypatched out (`unittest.mock.patch("app.services.detonation._BINDER_DHF_KJ_G", patched_dict)`), rather than trying to pin an external literature D/P number for a binder-diluted blend — those are hard to source with confidence and a wrong pin is worse than an internal-consistency check. See `services/ballistics-engine/tests/test_kj_diluent_decomposition.py` `TestBinderHeatCoverage`.
