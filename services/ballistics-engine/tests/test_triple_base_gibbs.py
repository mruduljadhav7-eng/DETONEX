"""
Regression tests for task #880 — triple-base propellant Gibbs solver divergence.

A classic triple-base propellant (NC/NG/NQ + carbamite) used to return a
PARTIAL result: the Gibbs solver diverged at every temperature in the T_CJ
bisection bracket, so t_cj_k / entropy were null and a convergence warning
was emitted. Two root causes, both covered here:

1. Role gating: NC (role "binder") and NG (role "plasticiser") resolve valid
   K-J parameters but were demoted to inert diluents because those roles are
   in _ENERGETIC_NON_DET_ROLES. In double/triple-base propellants the
   structural components ARE the energetic phase — they must count as
   detonating regardless of role (explosive_mass_frac ≈ 1, not 0.55).

2. Basis mismatch: the blend element vector passed to the Gibbs solver was
   built per gram of HE (all atoms ÷ explosive_mass_frac) while V_CJ, Q, D,
   and ρ are per gram of total charge. Heavy dilution inflated the vector
   ~1.8×, drove the BKW x to its cap, and made the Newton-Raphson element
   balance diverge (GibbsDivergenceError → Springall-Roberts fallback with
   solver_converged=False).

These tests assert full convergence end-to-end through compute_cj, and that
the composite-propellant role semantics (HTPB/AP stay non-detonating) are
unchanged.
"""

import math

import pytest

from app.services.detonation import (
    compute_cj,
    has_detonating_components,
    _is_detonable_regardless_of_role,
)


TRIPLE_BASE = [
    {"component": "Nitrocellulose (13.15% N)", "role": "binder",      "mass_fraction": 0.208},
    {"component": "Nitroglycerin",             "role": "plasticiser", "mass_fraction": 0.206},
    {"component": "Nitroguanidine",            "role": "filler",      "mass_fraction": 0.55},
    {"component": "Carbamite (diphenylurea)",  "role": "stabiliser",  "mass_fraction": 0.036},
]

DOUBLE_BASE = [
    {"component": "Nitrocellulose (13.15% N)", "role": "binder",      "mass_fraction": 0.58},
    {"component": "Nitroglycerin",             "role": "plasticiser", "mass_fraction": 0.40},
    {"component": "Carbamite (diphenylurea)",  "role": "stabiliser",  "mass_fraction": 0.02},
]


class TestTripleBaseConvergence:
    """Triple-base NC/NG/NQ must return a FULL result (no partial banner)."""

    @classmethod
    def setup_class(cls):
        cls.r = compute_cj(TRIPLE_BASE)
        assert cls.r is not None, "compute_cj returned None for triple-base"

    def test_gibbs_solver_converged(self):
        assert self.r["gibbs_solver_converged"] is True

    def test_no_convergence_warning(self):
        warnings = self.r.get("detonation_warnings") or []
        assert not any("convergence" in w.lower() for w in warnings), warnings

    def test_t_cj_present_and_plausible(self):
        t_cj = self.r["t_cj_k"]
        assert t_cj is not None
        # Triple-base flame/CJ temperatures sit well inside this bracket;
        # also guards against silent bracket-bound saturation (1000 / 5500 K).
        assert 1500.0 < t_cj < 5400.0, t_cj

    def test_entropy_present(self):
        s = self.r["entropy_kJ_kg_K"]
        assert s is not None and math.isfinite(float(s)) and s > 0.0

    def test_product_moles_present(self):
        assert (self.r["moles_gas_mol_mol_em"] or 0) > 0.0

    def test_nc_ng_counted_as_detonating(self):
        # NC + NG + NQ = 3 detonating components; only carbamite is diluent.
        assert self.r["n_det_components"] == 3
        assert self.r["explosive_mass_frac"] == pytest.approx(0.964, abs=1e-3)


class TestDoubleBaseConvergence:
    """Double-base NC/NG must also evaluate without convergence warnings."""

    @classmethod
    def setup_class(cls):
        cls.r = compute_cj(DOUBLE_BASE)
        assert cls.r is not None, "compute_cj returned None for double-base"

    def test_gibbs_solver_converged(self):
        assert self.r["gibbs_solver_converged"] is True

    def test_no_convergence_warning(self):
        warnings = self.r.get("detonation_warnings") or []
        assert not any("convergence" in w.lower() for w in warnings), warnings

    def test_t_cj_present(self):
        t_cj = self.r["t_cj_k"]
        assert t_cj is not None and 1500.0 < t_cj < 5400.0, t_cj

    def test_both_components_detonating(self):
        assert self.r["n_det_components"] == 2
        assert self.r["explosive_mass_frac"] == pytest.approx(0.98, abs=1e-3)


class TestRoleGateSemantics:
    """The nitrate-ester exception must stay narrow."""

    def test_nitrate_esters_detonable_regardless_of_role(self):
        for name in (
            "Nitrocellulose (13.15% N)", "Nitrocellulose (12.6% N)",
            "nitroglycerin", "NG", "NC", "Nitroguanidine", "EGDN", "BTTN",
            # Short grade aliases with numeric qualifiers (database naming)
            "NC 12.0", "nc13.15", "NC 1345",
            # Viscosity-grade suffixes
            "Nitrocellulose high viscosity", "Nitrocellulose low viscosity",
        ):
            assert _is_detonable_regardless_of_role(name), name

    def test_composite_propellant_components_not_affected(self):
        # HTPB/AP/PBAN/GAP carry KJ screening entries but must remain
        # excluded by role (composite propellant semantics, test_gurney.py).
        for name in ("htpb", "ap", "pban", "GAP", "ammonium perchlorate"):
            assert not _is_detonable_regardless_of_role(name), name

    def test_no_accidental_prefix_match(self):
        # "dinitroanisole" must not match the "dina" alias.
        assert not _is_detonable_regardless_of_role("dinitroanisole")
        assert not _is_detonable_regardless_of_role("DNAN")

    def test_no_arbitrary_long_prefix_continuation(self):
        # Distinct materials that merely start with a curated long alias
        # must not be promoted to the base explosive.
        for name in (
            "Nitrocellulose-compatible binder",
            "nitrocellulose substitute",
            "Nitroglycerin solution stabiliser",
            "nitroguanidine derivative resin",
        ):
            assert not _is_detonable_regardless_of_role(name), name

    def test_composite_blend_explosive_fraction_unchanged(self):
        # 70% RDX / 12% HTPB / 18% AP — HTPB and AP stay non-detonating.
        blend = [
            {"component": "rdx",  "role": "high_explosive", "mass_fraction": 0.70},
            {"component": "htpb", "role": "binder",         "mass_fraction": 0.12},
            {"component": "ap",   "role": "oxidiser",       "mass_fraction": 0.18},
        ]
        r = compute_cj(blend)
        assert r is not None
        assert r["n_det_components"] == 1
        assert r["explosive_mass_frac"] == pytest.approx(0.70, abs=1e-3)

    def test_has_detonating_components_double_base(self):
        assert has_detonating_components(DOUBLE_BASE) is True


class TestDilutedBlendStillConverges:
    """Basis fix: a heavily diluted HE/binder blend (60/40) must not diverge.

    Before the per-gram-of-charge basis fix, dilution below ~70% HE inflated
    the element vector enough to blow up the Newton-Raphson solve exactly
    like the triple-base case (wax is not a nitrate ester, so this exercises
    the basis fix independently of the role-gate fix).
    """

    def test_rdx_wax_60_40(self):
        blend = [
            {"component": "rdx", "role": "high_explosive", "mass_fraction": 0.60},
            {"component": "wax", "role": "binder",         "mass_fraction": 0.40},
        ]
        r = compute_cj(blend)
        assert r is not None
        assert r["explosive_mass_frac"] == pytest.approx(0.60, abs=1e-3)
        warnings = r.get("detonation_warnings") or []
        assert not any("convergence" in w.lower() for w in warnings), warnings
        assert r["gibbs_solver_converged"] is True
        assert r["t_cj_k"] is not None and r["t_cj_k"] > 1000.0

    def test_rdx_wax_60_40_hf_is_charge_basis(self):
        """hf_kJ_kg must be per kg of CHARGE: for a 60/40 RDX/wax blend with
        zero tabulated wax Hf it equals 0.60 × pure-RDX hf_kJ_kg."""
        r_pure = compute_cj([
            {"component": "rdx", "role": "high_explosive", "mass_fraction": 1.0},
        ])
        r_dil = compute_cj([
            {"component": "rdx", "role": "high_explosive", "mass_fraction": 0.60},
            {"component": "wax", "role": "binder",         "mass_fraction": 0.40},
        ])
        assert r_pure["hf_kJ_kg"] is not None and r_dil["hf_kJ_kg"] is not None
        assert float(r_dil["hf_kJ_kg"]) == pytest.approx(
            0.60 * float(r_pure["hf_kJ_kg"]), rel=1e-3
        )
        # Ef shares the basis (Hf + gas-consumption correction, both charge-basis)
        assert r_dil["ef_kJ_kg"] is not None


def _species_atoms(species: str) -> dict[str, int]:
    """Parse a CHNO product species label ("CO2", "HCNO", "C(d)") into an
    element→count map. Phase qualifiers like "(d)" are stripped."""
    import re
    formula = re.sub(r"\(.*?\)", "", species)
    atoms: dict[str, int] = {}
    for elem, count in re.findall(r"([A-Z][a-z]?)(\d*)", formula):
        if not elem:
            continue
        atoms[elem] = atoms.get(elem, 0) + (int(count) if count else 1)
    return atoms


class TestElementalConservation:
    """Charge-basis invariant: elemental totals recovered from the product
    table (mol/kg of charge) must equal the elemental composition of the
    whole charge — the direct observable of the per-gram-of-charge basis fix.
    """

    def test_rdx_wax_60_40_element_balance(self):
        from app.services.detonation import _CHNO_FORMULA, _norm

        blend = [
            {"component": "rdx", "role": "high_explosive", "mass_fraction": 0.60},
            {"component": "wax", "role": "binder",         "mass_fraction": 0.40},
        ]
        r = compute_cj(blend)
        assert r is not None and r["gibbs_solver_converged"] is True

        # Expected mol of each element per gram of CHARGE from the same CHNO
        # tables the engine uses.
        _AW = {"C": 12.011, "H": 1.008, "N": 14.007, "O": 15.999}
        expected = {e: 0.0 for e in _AW}
        for comp in blend:
            chno = _CHNO_FORMULA.get(_norm(comp["component"]))
            assert chno is not None, comp["component"]
            mw = sum(chno.get(e, 0.0) * _AW[e] for e in _AW)
            for e in _AW:
                expected[e] += comp["mass_fraction"] * chno.get(e, 0.0) / mw

        # Recovered element totals from the published product table.
        recovered = {e: 0.0 for e in _AW}
        for entry in r["detonation_products"]:
            atoms = _species_atoms(entry["species"])
            assert atoms, f"unparseable species {entry['species']}"
            assert set(atoms) <= set(_AW), f"non-CHNO species {entry['species']}"
            n_mol_g = entry["mol_per_kg"] / 1000.0
            for e, cnt in atoms.items():
                recovered[e] += n_mol_g * cnt

        # Tolerance: the Gibbs solve itself conserves elements to <0.1 %, but
        # the sequential minor-species post-equilibrations (NH3, HCN, CH4, …)
        # add ~1-3 % element drift (pre-existing engine characteristic). The
        # failure mode this test guards against — the element vector reverting
        # to the per-gram-of-HE basis — would show up as +1/w_det − 1 = +67 %
        # here, far outside this band.
        for e in ("C", "H", "N", "O"):
            if expected[e] < 1e-9:
                assert recovered[e] < 1e-6, e
                continue
            assert recovered[e] == pytest.approx(expected[e], rel=0.05), (
                f"{e}: recovered {recovered[e]:.6f} vs charge total "
                f"{expected[e]:.6f} mol/g — product table is not on the "
                f"per-gram-of-charge basis"
            )
