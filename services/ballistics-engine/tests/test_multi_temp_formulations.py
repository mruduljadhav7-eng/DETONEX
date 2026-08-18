"""
DGQA Multi-Formulation Benchmark — D and P_CJ at −30, 25, and 55 °C
====================================================================
Covers 17 formulations on the DGQA qualification list across three
initial temperatures, exercising the temperature-correction path
added in Task #776 (α_vol = 5 × 10⁻⁴ K⁻¹ volumetric expansion).

Test contract:
  — Pure reference compounds (TNT, RDX, HMX, TATB, CL-20, Tetryl):
      D_25   ± 5 %  of Dobratz LASL / EXPLO5 V6 reference
      P_25   ± 12 % of Dobratz LASL / EXPLO5 V6 reference
  — Wax/PU/binder blends and pure TNC:
      Physical range check at 25 °C (D > D_min, P > P_min)
  — All 17 formulations at every temperature:
      D(−30) > D(25) > D(55)   (strict monotonicity)
      P(−30) > P(25) > P(55)
      All outputs finite and positive

References:
  Dobratz B.M. & Crawford P.C. (1985) LASL Explosive Property Data.
    LLNL UCRL-52997, University of California Press.
  Cooper P.W. (1996) Explosives Engineering. Wiley-VCH.
  EXPLO5 V6 — Sućeska M. (2012). CJ parameters at TMD densities
    (same sources as test_cj_accuracy.py).
  Tetryl: Dobratz & Crawford (1985) Table 2-1; ρ = 1.730 g/cm³.
"""
from __future__ import annotations

import math
import sys
import os
from dataclasses import dataclass, field

import pytest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from app.services.detonation import compute_cj


# ---------------------------------------------------------------------------
# Formulation descriptor
# ---------------------------------------------------------------------------

@dataclass
class Formulation:
    """One DGQA formulation entry."""

    id: str                        # short label shown in test IDs
    components: list[dict]         # list passed to compute_cj
    # Literature reference at 25 °C — None means range check only
    D_ref_m_s: float | None = None
    P_ref_GPa: float | None = None
    d_tol: float = 0.05            # D tolerance fraction (default ±5 %)
    p_tol: float = 0.12            # P tolerance fraction (default ±12 %)
    # Physical minimum floor used when no literature reference is available
    D_min_m_s: float = 5500.0
    P_min_GPa: float = 12.0
    # Documentation of the literature source for the reference values
    source: str = ""


# ---------------------------------------------------------------------------
# 17-formulation table
# ---------------------------------------------------------------------------

_TEMPS_C = [-30.0, 25.0, 55.0]
_LABEL_MAP = {-30.0: "m30C", 25.0: "25C", 55.0: "p55C"}


def _he(name: str, frac: float) -> dict:
    return {"component": name, "role": "high_explosive", "mass_fraction": frac}


def _in(name: str, frac: float) -> dict:
    return {"component": name, "role": "binder", "mass_fraction": frac}


_FORMULATIONS: list[Formulation] = [
    # ── 1. HMX/Wax 95/5 ────────────────────────────────────────────────────
    # LX-14 (HMX 95.5 % at ρ₀ = 1.835 g/cm³): D = 8 800 m/s, P = 37.0 GPa
    # (Dobratz & Crawford 1985 Table 2-2).
    # HMX/Wax 95/5 at ρ₀ ≈ 1.80 g/cm³ is slightly softer than LX-14; asserted
    # with a physical floor rather than a strict Dobratz reference.
    Formulation(
        id="HMX_Wax_95_5",
        components=[_he("hmx", 0.95), _in("swax8", 0.05)],
        D_min_m_s=7800.0,
        P_min_GPa=28.0,
        source="Physical range; reference analogue LX-14 Dobratz 1985 Table 2-2",
    ),
    # ── 2. RDX/Wax 95/5 ────────────────────────────────────────────────────
    # C-4 (RDX 91 %, ρ₀ = 1.601 g/cm³): D = 8 050 m/s (Cooper 1996 Table 4.1).
    # RDX/Wax 95/5 at ρ₀ ≈ 1.73 g/cm³ is denser; asserted with a physical floor.
    Formulation(
        id="RDX_Wax_95_5",
        components=[_he("rdx", 0.95), _in("swax8", 0.05)],
        D_min_m_s=7500.0,
        P_min_GPa=24.0,
        source="Physical range; reference analogue C-4 Cooper 1996 Table 4.1",
    ),
    # ── 3. HMX/PU/Wax/Graphite 97.5/1.2/0.8/0.5 ───────────────────────────
    Formulation(
        id="HMX_PU_Wax_Graphite",
        components=[
            _he("hmx",      0.975),
            _in("pu",       0.012),
            _in("swax8",    0.008),
            _in("graphite", 0.005),
        ],
        D_min_m_s=8000.0,
        P_min_GPa=30.0,
        source="Physical range; no direct Dobratz reference for this blend",
    ),
    # ── 4. RDX/Wax 88/12 ───────────────────────────────────────────────────
    Formulation(
        id="RDX_Wax_88_12",
        components=[_he("rdx", 0.88), _in("swax8", 0.12)],
        D_min_m_s=7000.0,
        P_min_GPa=20.0,
        source="Physical range; RDX/wax family Dobratz 1985",
    ),
    # ── 5. RDX/Wax 91/9 ────────────────────────────────────────────────────
    Formulation(
        id="RDX_Wax_91_9",
        components=[_he("rdx", 0.91), _in("swax8", 0.09)],
        D_min_m_s=7200.0,
        P_min_GPa=22.0,
        source="Physical range; RDX/wax family Dobratz 1985",
    ),
    # ── 6. TNC/PU 95/5 ─────────────────────────────────────────────────────
    # TNC = NC 13.45 % N. Computed at TMD ≈ 1.66 g/cm³ diluted by PU at 1.20.
    # NC propellant detonates at D ≈ 6 500–7 200 m/s depending on density and N.
    # (Cooper 1996 p. 181; Akhavan 2011 Table 9.2)
    Formulation(
        id="TNC_PU_95_5",
        components=[_he("tnc", 0.95), _in("pu", 0.05)],
        D_min_m_s=5800.0,
        P_min_GPa=14.0,
        source="Physical range; NC detonation Cooper 1996 p.181, Akhavan 2011",
    ),
    # ── 7. TNC/PU 88/12 ────────────────────────────────────────────────────
    Formulation(
        id="TNC_PU_88_12",
        components=[_he("tnc", 0.88), _in("pu", 0.12)],
        D_min_m_s=5200.0,
        P_min_GPa=12.0,
        source="Physical range; NC detonation Cooper 1996",
    ),
    # ── 8. TNC/Wax 88/12 ───────────────────────────────────────────────────
    Formulation(
        id="TNC_Wax_88_12",
        components=[_he("tnc", 0.88), _in("swax8", 0.12)],
        D_min_m_s=5200.0,
        P_min_GPa=12.0,
        source="Physical range; NC detonation Cooper 1996",
    ),
    # ── 9. CL-20/PU 97.5/2.5 ───────────────────────────────────────────────
    Formulation(
        id="CL20_PU_97p5_2p5",
        components=[_he("cl-20", 0.975), _in("pu", 0.025)],
        D_min_m_s=8500.0,
        P_min_GPa=38.0,
        source="Physical range; CL-20 TMD ref EXPLO5 V6 D=9700 m/s at pure TMD",
    ),
    # ── 10. CL-20/Wax 97.5/2.5 ────────────────────────────────────────────
    Formulation(
        id="CL20_Wax_97p5_2p5",
        components=[_he("cl-20", 0.975), _in("swax8", 0.025)],
        D_min_m_s=8500.0,
        P_min_GPa=38.0,
        source="Physical range; CL-20 family Dobratz 1985 / EXPLO5 V6",
    ),
    # ── 11. Pure TNT ────────────────────────────────────────────────────────
    # EXPLO5 V6.06.01: D = 6 819 m/s, P = 19.38 GPa at ρ₀ = 1.654 g/cm³.
    # Same reference as test_cj_accuracy.py::TNT.
    Formulation(
        id="Pure_TNT",
        components=[_he("tnt", 1.0)],
        D_ref_m_s=6819.0,
        P_ref_GPa=19.38,
        source="EXPLO5 V6.06.01 (same as test_cj_accuracy.py TNT reference)",
    ),
    # ── 12. Tetryl ──────────────────────────────────────────────────────────
    # Dobratz & Crawford (1985) Table 2-1: D = 7 570 m/s, P = 26.5 GPa at
    # ρ₀ = 1.730 g/cm³. Widely reproduced in Cooper (1996) Table 4.1.
    Formulation(
        id="Pure_Tetryl",
        components=[_he("tetryl", 1.0)],
        D_ref_m_s=7570.0,
        P_ref_GPa=26.5,
        d_tol=0.05,
        p_tol=0.12,
        source="Dobratz & Crawford (1985) Table 2-1; Cooper (1996) Table 4.1",
    ),
    # ── 13. Pure RDX ────────────────────────────────────────────────────────
    # EXPLO5 V6: D = 8 750 m/s, P = 33.60 GPa (test_cj_accuracy.py reference).
    Formulation(
        id="Pure_RDX",
        components=[_he("rdx", 1.0)],
        D_ref_m_s=8750.0,
        P_ref_GPa=33.60,
        source="EXPLO5 V6 / LASL Handbook (test_cj_accuracy.py reference)",
    ),
    # ── 14. Pure HMX ────────────────────────────────────────────────────────
    # EXPLO5 V6: D = 9 096 m/s, P = 38.70 GPa (test_cj_accuracy.py reference).
    Formulation(
        id="Pure_HMX",
        components=[_he("hmx", 1.0)],
        D_ref_m_s=9096.0,
        P_ref_GPa=38.70,
        source="EXPLO5 V6 (test_cj_accuracy.py reference)",
    ),
    # ── 15. Pure TATB ───────────────────────────────────────────────────────
    # EXPLO5 V6 / LASL Handbook: D = 7 862 m/s, P = 29.50 GPa at 1.876 g/cm³.
    Formulation(
        id="Pure_TATB",
        components=[_he("tatb", 1.0)],
        D_ref_m_s=7862.0,
        P_ref_GPa=29.50,
        p_tol=0.13,   # TATB BKW correction carries larger P uncertainty
        source="EXPLO5 V6 / LASL Handbook (test_cj_accuracy.py reference)",
    ),
    # ── 16. Pure CL-20 ──────────────────────────────────────────────────────
    # EXPLO5 V6: D = 9 700 m/s, P = 45.00 GPa (test_cj_accuracy.py reference).
    Formulation(
        id="Pure_CL20",
        components=[_he("cl-20", 1.0)],
        D_ref_m_s=9700.0,
        P_ref_GPa=45.00,
        p_tol=0.13,
        source="EXPLO5 V6 / Politzer 2012 (test_cj_accuracy.py reference)",
    ),
    # ── 17. Pure TNC (NC 13.45 % N) ─────────────────────────────────────────
    # No widely published Dobratz/EXPLO5 detonation reference for NC at TMD.
    # Physical range: NC at ρ₀ = 1.66 g/cm³ should give D ≈ 6 800–7 200 m/s
    # (interpolated from Cooper 1996 p. 181 and KJ calculation).
    Formulation(
        id="Pure_TNC",
        components=[_he("tnc", 1.0)],
        D_min_m_s=5800.0,
        P_min_GPa=13.0,
        source="Physical range; KJ estimate from NC 13.45%N params (Cooper 1996 p.181)",
    ),
]

_FORM_IDS = [f.id for f in _FORMULATIONS]


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _run(formulation: Formulation, temp_c: float) -> dict:
    result = compute_cj(formulation.components, initial_temp_c=temp_c)
    assert result is not None, (
        f"{formulation.id} @ {temp_c} °C: compute_cj returned None — "
        f"no detonating component resolved"
    )
    return result


def _pct_err(computed: float, reference: float) -> float:
    return abs(computed - reference) / abs(reference)


# ---------------------------------------------------------------------------
# Section 1 — All fields finite and positive at all three temperatures
# ---------------------------------------------------------------------------

class TestOutputsFinite:
    """compute_cj must return finite, positive D and P at every temperature."""

    @pytest.mark.parametrize("form", _FORMULATIONS, ids=_FORM_IDS)
    @pytest.mark.parametrize("temp_c", _TEMPS_C, ids=[_LABEL_MAP[t] for t in _TEMPS_C])
    def test_d_finite_and_positive(self, form: Formulation, temp_c: float):
        r = _run(form, temp_c)
        D = float(r["D_m_per_s"])
        assert math.isfinite(D) and D > 0, (
            f"{form.id} @ {temp_c} °C: D_m_per_s = {D} (expected finite positive)"
        )

    @pytest.mark.parametrize("form", _FORMULATIONS, ids=_FORM_IDS)
    @pytest.mark.parametrize("temp_c", _TEMPS_C, ids=[_LABEL_MAP[t] for t in _TEMPS_C])
    def test_p_finite_and_positive(self, form: Formulation, temp_c: float):
        r = _run(form, temp_c)
        P = float(r["P_GPa"])
        assert math.isfinite(P) and P > 0, (
            f"{form.id} @ {temp_c} °C: P_GPa = {P} (expected finite positive)"
        )

    @pytest.mark.parametrize("form", _FORMULATIONS, ids=_FORM_IDS)
    @pytest.mark.parametrize("temp_c", _TEMPS_C, ids=[_LABEL_MAP[t] for t in _TEMPS_C])
    def test_temp_echoed(self, form: Formulation, temp_c: float):
        """initial_temp_c must be echoed in the result dict (Task #776 contract)."""
        r = _run(form, temp_c)
        echoed = r.get("initial_temp_c")
        assert echoed is not None, f"{form.id}: initial_temp_c not echoed"
        assert float(echoed) == pytest.approx(temp_c, abs=0.1), (
            f"{form.id}: echoed temp {echoed} ≠ requested {temp_c}"
        )


# ---------------------------------------------------------------------------
# Section 2 — Ambient accuracy for pure reference compounds
# ---------------------------------------------------------------------------

class TestAmbientAccuracy:
    """
    At 25 °C, formulations with Dobratz/EXPLO5 literature references must
    reproduce D within ±5 % and P within ±12 % (or the per-formulation
    tolerance when widened in the dataclass above).
    """

    _LIT_REFS = [f for f in _FORMULATIONS if f.D_ref_m_s is not None]
    _LIT_IDS  = [f.id for f in _LIT_REFS]

    @pytest.mark.parametrize("form", _LIT_REFS, ids=_LIT_IDS)
    def test_D_within_tolerance_at_25c(self, form: Formulation):
        r = _run(form, 25.0)
        D = float(r["D_m_per_s"])
        err = _pct_err(D, form.D_ref_m_s)
        assert err <= form.d_tol, (
            f"{form.id}: D = {D:.0f} m/s vs ref {form.D_ref_m_s:.0f} m/s  "
            f"({err*100:.1f} % > {form.d_tol*100:.0f} %)  [{form.source}]"
        )

    @pytest.mark.parametrize("form", _LIT_REFS, ids=_LIT_IDS)
    def test_P_within_tolerance_at_25c(self, form: Formulation):
        r = _run(form, 25.0)
        P = float(r["P_GPa"])
        err = _pct_err(P, form.P_ref_GPa)
        assert err <= form.p_tol, (
            f"{form.id}: P = {P:.2f} GPa vs ref {form.P_ref_GPa:.2f} GPa  "
            f"({err*100:.1f} % > {form.p_tol*100:.0f} %)  [{form.source}]"
        )


# ---------------------------------------------------------------------------
# Section 3 — Physical range check for blend formulations at 25 °C
# ---------------------------------------------------------------------------

class TestAmbientPhysicalRange:
    """
    Blend formulations and pure TNC have no narrow literature reference;
    assert they fall within a physically credible range at 25 °C.
    """

    _RANGE_FORMS = [f for f in _FORMULATIONS if f.D_ref_m_s is None]
    _RANGE_IDS   = [f.id for f in _RANGE_FORMS]

    @pytest.mark.parametrize("form", _RANGE_FORMS, ids=_RANGE_IDS)
    def test_D_above_minimum_at_25c(self, form: Formulation):
        r = _run(form, 25.0)
        D = float(r["D_m_per_s"])
        assert D >= form.D_min_m_s, (
            f"{form.id}: D = {D:.0f} m/s below minimum {form.D_min_m_s:.0f} m/s"
        )

    @pytest.mark.parametrize("form", _RANGE_FORMS, ids=_RANGE_IDS)
    def test_P_above_minimum_at_25c(self, form: Formulation):
        r = _run(form, 25.0)
        P = float(r["P_GPa"])
        assert P >= form.P_min_GPa, (
            f"{form.id}: P = {P:.2f} GPa below minimum {form.P_min_GPa:.2f} GPa"
        )


# ---------------------------------------------------------------------------
# Section 4 — Monotonicity across temperature
# ---------------------------------------------------------------------------

class TestTemperatureMonotonicity:
    """
    For every formulation, D and P must decrease as initial temperature rises:
      D(−30 °C) > D(25 °C) > D(+55 °C)
      P(−30 °C) > P(25 °C) > P(+55 °C)

    This is a fundamental consequence of the density correction; any regression
    or sign inversion in the temperature model will be caught here.
    """

    @pytest.mark.parametrize("form", _FORMULATIONS, ids=_FORM_IDS)
    def test_D_decreases_with_temperature(self, form: Formulation):
        r_cold   = _run(form, -30.0)
        r_amb    = _run(form,  25.0)
        r_hot    = _run(form,  55.0)
        D_cold   = float(r_cold["D_m_per_s"])
        D_amb    = float(r_amb["D_m_per_s"])
        D_hot    = float(r_hot["D_m_per_s"])
        assert D_cold > D_amb, (
            f"{form.id}: D(−30) = {D_cold:.1f} ≤ D(25) = {D_amb:.1f} m/s  "
            f"(expected cold > ambient)"
        )
        assert D_amb > D_hot, (
            f"{form.id}: D(25) = {D_amb:.1f} ≤ D(55) = {D_hot:.1f} m/s  "
            f"(expected ambient > hot)"
        )

    @pytest.mark.parametrize("form", _FORMULATIONS, ids=_FORM_IDS)
    def test_P_decreases_with_temperature(self, form: Formulation):
        r_cold   = _run(form, -30.0)
        r_amb    = _run(form,  25.0)
        r_hot    = _run(form,  55.0)
        P_cold   = float(r_cold["P_GPa"])
        P_amb    = float(r_amb["P_GPa"])
        P_hot    = float(r_hot["P_GPa"])
        assert P_cold > P_amb, (
            f"{form.id}: P(−30) = {P_cold:.3f} ≤ P(25) = {P_amb:.3f} GPa  "
            f"(expected cold > ambient)"
        )
        assert P_amb > P_hot, (
            f"{form.id}: P(25) = {P_amb:.3f} ≤ P(55) = {P_hot:.3f} GPa  "
            f"(expected ambient > hot)"
        )

    @pytest.mark.parametrize("form", _FORMULATIONS, ids=_FORM_IDS)
    def test_rho_decreases_with_temperature(self, form: Formulation):
        """Loaded density at CJ must also be monotonically lower at higher T."""
        r_cold = _run(form, -30.0)
        r_hot  = _run(form,  55.0)
        rho_c  = float(r_cold["rho_charge_g_cm3"])
        rho_h  = float(r_hot["rho_charge_g_cm3"])
        assert rho_c > rho_h, (
            f"{form.id}: ρ(−30) = {rho_c:.4f} ≤ ρ(55) = {rho_h:.4f} g/cm³"
        )


# ---------------------------------------------------------------------------
# Section 5 — Regression guard: pure compounds match existing benchmarks
# ---------------------------------------------------------------------------

class TestRegressionGuard:
    """
    Pure reference compounds must still match the existing test_cj_accuracy.py
    benchmark values at 25 °C (i.e., the temperature-correction path does not
    perturb the zero-delta-T case).

    This section re-runs TNT / RDX / HMX / TATB / CL-20 with initial_temp_c=25
    and asserts the same tolerances as the main benchmark.
    """

    _REGRESSION: list[tuple[str, list[dict], float, float, float, float]] = [
        # (name, components, D_ref, P_ref, d_tol, p_tol)
        ("TNT",   [_he("tnt",   1.0)], 6819.0, 19.38, 0.03, 0.10),
        ("RDX",   [_he("rdx",   1.0)], 8750.0, 33.60, 0.03, 0.10),
        ("HMX",   [_he("hmx",   1.0)], 9096.0, 38.70, 0.03, 0.10),
        ("TATB",  [_he("tatb",  1.0)], 7862.0, 29.50, 0.03, 0.13),
        ("CL-20", [_he("cl-20", 1.0)], 9700.0, 45.00, 0.03, 0.13),
    ]
    _REG_IDS = [r[0] for r in _REGRESSION]

    @pytest.mark.parametrize("name,comps,D_ref,P_ref,d_tol,p_tol",
                              _REGRESSION, ids=_REG_IDS)
    def test_D_unchanged_at_25c(self, name, comps, D_ref, P_ref, d_tol, p_tol):
        r = compute_cj(comps, initial_temp_c=25.0)
        assert r is not None
        err = _pct_err(float(r["D_m_per_s"]), D_ref)
        assert err <= d_tol, (
            f"{name}: D(25 °C) = {r['D_m_per_s']:.0f} vs ref {D_ref:.0f}  "
            f"({err*100:.1f} % > {d_tol*100:.0f} %)"
        )

    @pytest.mark.parametrize("name,comps,D_ref,P_ref,d_tol,p_tol",
                              _REGRESSION, ids=_REG_IDS)
    def test_P_unchanged_at_25c(self, name, comps, D_ref, P_ref, d_tol, p_tol):
        r = compute_cj(comps, initial_temp_c=25.0)
        assert r is not None
        err = _pct_err(float(r["P_GPa"]), P_ref)
        assert err <= p_tol, (
            f"{name}: P(25 °C) = {r['P_GPa']:.3f} vs ref {P_ref:.3f}  "
            f"({err*100:.1f} % > {p_tol*100:.0f} %)"
        )


# ---------------------------------------------------------------------------
# Section 6 — SWAX8 and TNC alias resolution smoke tests
# ---------------------------------------------------------------------------

class TestAliasResolution:
    """
    Verify that the new component aliases added for this task resolve correctly
    inside compute_cj without returning None.
    """

    def test_swax8_recognised_as_inert_in_blend(self):
        """HMX/swax8 blend must resolve and give a valid detonation result."""
        r = compute_cj([_he("hmx", 0.95), _in("swax8", 0.05)])
        assert r is not None, "swax8 not recognised as inert — blend returned None"
        assert float(r["D_m_per_s"]) > 7000

    def test_trinitrocellulose_resolves_as_detonating_compound(self):
        """Trinitrocellulose must retain its NC 13.45 % KJ parameters."""
        r = compute_cj([_he("trinitrocellulose", 1.0)])
        assert r is not None, "trinitrocellulose not resolved — compute_cj returned None"
        assert float(r["D_m_per_s"]) > 5000

    def test_trinitrocellulose_alias_matches_nc_1345(self):
        """Trinitrocellulose must remain an alias for NC-1345, not TNC."""
        r_nc   = compute_cj([_he("nc-1345",           1.0)])
        r_full = compute_cj([_he("trinitrocellulose", 1.0)])
        assert r_nc   is not None
        assert r_full is not None
        assert abs(float(r_nc["D_m_per_s"]) - float(r_full["D_m_per_s"])) < 1.0, (
            f"'nc-1345' D={r_nc['D_m_per_s']:.1f} ≠ "
            f"'trinitrocellulose' D={r_full['D_m_per_s']:.1f}"
        )

    def test_special_wax_name_variants(self):
        """Multiple name variants for Special Wax No. 8 must all give the same blend result."""
        aliases = ["swax8", "special wax 8", "special wax no. 8", "Ordnance wax No. 8"]
        results_D = []
        for alias in aliases:
            r = compute_cj([_he("hmx", 0.95), _in(alias, 0.05)])
            assert r is not None, f"alias '{alias}' caused None result"
            results_D.append(float(r["D_m_per_s"]))
        for D in results_D[1:]:
            assert abs(D - results_D[0]) < 5.0, (
                f"Wax alias inconsistency: first alias D={results_D[0]:.1f}, "
                f"another D={D:.1f}"
            )


# ---------------------------------------------------------------------------
# Section 7 — Binder detonation-product regression guard
# ---------------------------------------------------------------------------

# (binder_name, binder_role, binder_frac, he_name, he_frac)
# Each row pairs one binder type with a representative HE and checks that the
# Gibbs solver returns a non-trivially-zero product table.  This guards against
# the class of silent failure where _CHNO_FORMULA is missing a binder entry and
# the solver sees only the HE atoms — producing zero product fractions because
# the remaining CHNO vector is under-determined.
_BINDER_CASES: list[tuple[str, str, float, str, float]] = [
    # SWAX8 variants
    ("swax8",                    "binder", 0.05, "hmx", 0.95),
    ("special wax no. 8",        "binder", 0.05, "hmx", 0.95),
    ("wax no. 8",                "binder", 0.05, "rdx", 0.95),
    # Paraffin wax
    ("paraffin wax",             "binder", 0.05, "rdx", 0.95),
    ("paraffin",                 "binder", 0.05, "hmx", 0.95),
    # Microcrystalline wax
    ("microcrystalline wax",     "binder", 0.05, "hmx", 0.95),
    ("microwax",                 "binder", 0.05, "rdx", 0.95),
    # HTPB
    ("htpb",                     "binder", 0.05, "rdx", 0.95),
    # LDPE / polyethylene
    ("ldpe",                     "binder", 0.05, "hmx", 0.95),
    ("polyethylene",             "binder", 0.05, "rdx", 0.95),
    # Polypropylene
    ("polypropylene",            "binder", 0.05, "hmx", 0.95),
    # Polyisobutylene
    ("pib",                      "binder", 0.05, "rdx", 0.95),
    # Higher binder loading — ensures dilution does not collapse product table
    ("swax8",                    "binder", 0.12, "rdx", 0.88),
    ("paraffin wax",             "binder", 0.10, "hmx", 0.90),
]

_BINDER_CASE_IDS = [
    f"{he}_{binder.replace(' ', '_')}_{int(bf*100)}pct"
    for binder, _, bf, he, _ in _BINDER_CASES
]


class TestBinderProductTable:
    """
    For every HE+binder combination, the detonation product table must be
    non-trivially populated: at least one gaseous species must have mol_pct > 0
    and the gas-phase mol% must sum to between 95 % and 105 %.

    This is the regression guard for the class of silent failure where the
    binder's CHNO atoms are missing from _CHNO_FORMULA, causing the Gibbs
    solver to see an under-specified elemental blend and return all-zero product
    fractions without raising any error.
    """

    @pytest.mark.parametrize(
        "binder,role,bf,he,hf",
        _BINDER_CASES,
        ids=_BINDER_CASE_IDS,
    )
    def test_result_not_none(self, binder: str, role: str, bf: float,
                             he: str, hf: float):
        """compute_cj must not return None for an HE+binder formulation."""
        r = compute_cj([
            {"component": he,     "role": "high_explosive", "mass_fraction": hf},
            {"component": binder, "role": role,             "mass_fraction": bf},
        ])
        assert r is not None, (
            f"{he}/{binder}: compute_cj returned None — "
            f"no detonating component resolved"
        )

    @pytest.mark.parametrize(
        "binder,role,bf,he,hf",
        _BINDER_CASES,
        ids=_BINDER_CASE_IDS,
    )
    def test_at_least_one_nonzero_product(self, binder: str, role: str,
                                          bf: float, he: str, hf: float):
        """At least one product species must have mol_pct > 0."""
        r = compute_cj([
            {"component": he,     "role": "high_explosive", "mass_fraction": hf},
            {"component": binder, "role": role,             "mass_fraction": bf},
        ])
        assert r is not None
        prods = r.get("detonation_products") or []
        nonzero = [p for p in prods if float(p.get("mol_pct", 0)) > 0]
        assert len(nonzero) > 0, (
            f"{he}/{binder}: all {len(prods)} product species have mol_pct = 0 "
            f"— binder atoms are probably absent from _CHNO_FORMULA"
        )

    @pytest.mark.parametrize(
        "binder,role,bf,he,hf",
        _BINDER_CASES,
        ids=_BINDER_CASE_IDS,
    )
    def test_gas_mol_pct_sums_to_100(self, binder: str, role: str,
                                     bf: float, he: str, hf: float):
        """Gas-phase mol% must sum to 95–105 % (Gibbs solver must converge)."""
        r = compute_cj([
            {"component": he,     "role": "high_explosive", "mass_fraction": hf},
            {"component": binder, "role": role,             "mass_fraction": bf},
        ])
        assert r is not None
        prods = r.get("detonation_products") or []
        gas_total = sum(
            float(p.get("mol_pct", 0))
            for p in prods
            if p.get("phase") == "gas"
        )
        assert 95.0 <= gas_total <= 105.0, (
            f"{he}/{binder}: gas mol% sum = {gas_total:.2f} % "
            f"(expected 95–105 % for a converged Gibbs solution)"
        )


# ---------------------------------------------------------------------------
# Section 8 — _REACTANT_CHNO_CACHE fallback regression guard
# ---------------------------------------------------------------------------

class TestReactantCHNOFallback:
    """
    The _REACTANT_CHNO_CACHE provides CHNO data for any component in the
    reactants database whose name is not in the hand-curated _CHNO_FORMULA
    dict.  These tests verify:

      (a) the cache is populated from reactants.json at module load,
      (b) a binder named only by its reactants.json entry (not in
          _CHNO_FORMULA) produces a physically correct product distribution,
      (c) a fully unknown component (not in either lookup) emits a specific
          detonation_warnings entry naming the unknown component,
      (d) pure HMX is unaffected (regression guard).
    """

    def test_cache_is_populated(self):
        """_REACTANT_CHNO_CACHE must contain at least 1000 entries after import."""
        from app.services.detonation import _REACTANT_CHNO_CACHE
        assert len(_REACTANT_CHNO_CACHE) >= 1000, (
            f"_REACTANT_CHNO_CACHE has only {len(_REACTANT_CHNO_CACHE)} entries — "
            "reactants.json may not have been found or parsed"
        )

    def test_cache_does_not_overlap_chno_formula(self):
        """No key should appear in both _CHNO_FORMULA and _REACTANT_CHNO_CACHE."""
        from app.services.detonation import _CHNO_FORMULA, _REACTANT_CHNO_CACHE
        overlap = set(_CHNO_FORMULA) & set(_REACTANT_CHNO_CACHE)
        assert len(overlap) == 0, (
            f"Keys appear in both dicts (cache should defer to _CHNO_FORMULA): {overlap}"
        )

    def test_reactants_only_binder_produces_correct_products(self):
        """ATEC (Acetyl triethyl citrate, in reactants.json as 'ATEC') must give
        physically correct products when used as a plasticiser with HMX."""
        from app.services.detonation import _CHNO_FORMULA, _norm
        # Confirm ATEC is NOT in the hand-curated dict
        assert _norm("ATEC") not in _CHNO_FORMULA, (
            "ATEC has been added to _CHNO_FORMULA — update this test to use a "
            "different reactants-only component"
        )
        r = compute_cj([
            {"component": "HMX",  "role": "high_explosive",  "mass_fraction": 0.90},
            {"component": "ATEC", "role": "plasticiser_inert", "mass_fraction": 0.10},
        ])
        assert r is not None, "HMX + ATEC: compute_cj returned None"
        prods = r.get("detonation_products") or []
        gas_total = sum(
            float(p.get("mol_pct", 0)) for p in prods if p.get("phase") == "gas"
        )
        assert 95.0 <= gas_total <= 105.0, (
            f"HMX+ATEC: gas mol% sum = {gas_total:.2f} — CHNO fallback not working"
        )
        # H2O must be a significant gas product (proves solver got correct O atoms)
        h2o_pct = next(
            (float(p["mol_pct"]) for p in prods if p["species"] == "H2O"), 0.0
        )
        assert h2o_pct >= 10.0, (
            f"HMX+ATEC: H2O = {h2o_pct:.1f} mol% — expected ≥10% (got only H₂ → "
            "CHNO oxygen atoms from ATEC are not reaching the solver)"
        )

    def test_unknown_component_triggers_warning(self):
        """A binder with a name absent from both dicts and ≥ 1 % mass fraction
        must produce a detonation_warnings entry naming the unknown component."""
        r = compute_cj([
            {"component": "HMX",              "role": "high_explosive", "mass_fraction": 0.95},
            {"component": "UnknownBinderXYZ", "role": "binder",         "mass_fraction": 0.05},
        ])
        assert r is not None
        warnings = r.get("detonation_warnings") or []
        assert any("UnknownBinderXYZ" in w for w in warnings), (
            "No detonation_warnings entry mentioning 'UnknownBinderXYZ' — "
            "engineers will not be alerted that this component was excluded"
        )

    def test_pure_hmx_no_regression(self):
        """Pure HMX must still produce a fully converged product table."""
        r = compute_cj([{"component": "HMX", "mass_fraction": 1.0}])
        assert r is not None
        prods = r.get("detonation_products") or []
        gas_total = sum(
            float(p.get("mol_pct", 0)) for p in prods if p.get("phase") == "gas"
        )
        assert 95.0 <= gas_total <= 105.0, (
            f"Pure HMX regression: gas mol% = {gas_total:.2f} (expected 95–105)"
        )
        # Must have no unresolved-binder warning
        warnings = r.get("detonation_warnings") or []
        unresolved = [w for w in warnings if "could not be resolved" in w]
        assert len(unresolved) == 0, (
            f"Pure HMX unexpectedly triggered unresolved-binder warning: {unresolved}"
        )


# ---------------------------------------------------------------------------
# Section 9 — Metal-fuel CHNO coverage and Tween 80 formula fill-in
# ---------------------------------------------------------------------------

class TestFormulaFillIn:
    """
    After extending _ATOMIC_MW with metal/heavy elements and filling in the
    Tween 80 molecular formula, the following behaviour is required:

      (a) Common metal fuels (Zr, Ti, B, Ni) must be in _REACTANT_CHNO_CACHE
          with MW > 0 and all CHNO values = 0.
      (b) Adding a metal-fuel component to an HMX formulation must NOT trigger
          an unresolved-binder detonation_warning (the metal is correctly
          characterised as "no CHNO atoms", not "unknown composition").
      (c) Tween 80 (polysorbate 80) must now be in _REACTANT_CHNO_CACHE with
          the correct C64H124O26 formula and produce correct products when used
          as a surfactant/additive in an HMX blend.
      (d) The check_reactants_formulas.py validation script must exit 0 against
          the current reactants.json, confirming no unexcepted organic binder
          entry lacks a parseable formula.
    """

    # ── (a) Metal fuels in cache ────────────────────────────────────────────

    @pytest.mark.parametrize("element_name,expected_mw", [
        ("Zr",                  91.224),
        ("Ti",                  47.867),
        ("B",                   10.811),
        ("Ni",                  58.693),
        ("W",                   183.84),
        ("Zirconium powder",    91.224),
        ("Titanium powder",     47.867),
        ("Boron powder (amorphous)", 10.811),
    ], ids=["Zr","Ti","B","Ni","W","Zirconium-powder","Titanium-powder","Boron-powder"])
    def test_metal_fuel_in_cache_with_zero_chno(self, element_name, expected_mw):
        """Metal/element entries must be in _REACTANT_CHNO_CACHE with C=H=N=O=0."""
        from app.services.detonation import _REACTANT_CHNO_CACHE, _norm
        key = _norm(element_name)
        chno = _REACTANT_CHNO_CACHE.get(key)
        assert chno is not None, (
            f"'{element_name}' not found in _REACTANT_CHNO_CACHE after _ATOMIC_MW "
            "extension — metal fuels should be cached with zero CHNO"
        )
        assert chno["C"] == 0.0 and chno["H"] == 0.0, (
            f"'{element_name}': expected C=H=0, got C={chno['C']}, H={chno['H']}"
        )
        assert chno["MW"] == pytest.approx(expected_mw, rel=1e-3), (
            f"'{element_name}': MW = {chno['MW']} ≠ expected {expected_mw}"
        )

    # ── (b) No spurious warning for metal-fuel component ───────────────────

    @pytest.mark.parametrize("metal", [
        "Zirconium powder",
        "Titanium powder",
        "Boron powder (amorphous)",
    ])
    def test_metal_fuel_does_not_trigger_unresolved_warning(self, metal):
        """Metal-fuel components must not appear in detonation_warnings as
        'could not be resolved' — that message is reserved for truly unknown
        organic binders, not inert metals whose CHNO content is legitimately 0."""
        r = compute_cj([
            {"component": "HMX",  "mass_fraction": 0.95},
            {"component": metal,  "mass_fraction": 0.05},
        ])
        assert r is not None
        warnings = r.get("detonation_warnings") or []
        spurious = [w for w in warnings if "could not be resolved" in w]
        assert len(spurious) == 0, (
            f"HMX + {metal!r}: spurious unresolved-binder warning fired — "
            f"metal fuels should be silently excluded from the CHNO balance, "
            f"not warned about. Warnings: {spurious}"
        )

    # ── (c) Tween 80 formula fill-in ───────────────────────────────────────

    def test_tween80_in_cache_with_correct_formula(self):
        """Tween 80 must resolve to C64H124O26 (MW≈1310) in _REACTANT_CHNO_CACHE."""
        from app.services.detonation import _REACTANT_CHNO_CACHE, _norm
        key = _norm("Tween 80")
        chno = _REACTANT_CHNO_CACHE.get(key)
        assert chno is not None, (
            "Tween 80 not found in _REACTANT_CHNO_CACHE — check that the "
            "formula in reactants.json is set to 'C64H124O26'"
        )
        assert chno["C"] == pytest.approx(64.0), f"C = {chno['C']} ≠ 64"
        assert chno["H"] == pytest.approx(124.0), f"H = {chno['H']} ≠ 124"
        assert chno["O"] == pytest.approx(26.0), f"O = {chno['O']} ≠ 26"
        assert chno["MW"] == pytest.approx(1309.67, rel=1e-3), f"MW = {chno['MW']}"

    def test_tween80_blend_produces_correct_products(self):
        """HMX + Tween 80 (5 %) must yield a physically correct product table with
        H2O ≥ 5 mol%, confirming that Tween 80's oxygen atoms reach the solver."""
        r = compute_cj([
            {"component": "HMX",     "mass_fraction": 0.95},
            {"component": "Tween 80","mass_fraction": 0.05},
        ])
        assert r is not None
        prods = r.get("detonation_products") or []
        gas_total = sum(float(p.get("mol_pct", 0)) for p in prods if p["phase"] == "gas")
        assert 95.0 <= gas_total <= 105.0, (
            f"HMX+Tween80: gas mol% = {gas_total:.2f} — CHNO fallback not working"
        )
        h2o = next((float(p["mol_pct"]) for p in prods if p["species"] == "H2O"), 0.0)
        assert h2o >= 5.0, (
            f"HMX+Tween80: H2O = {h2o:.1f} mol% — expected ≥ 5 % "
            "(Tween 80 oxygen atoms not reaching solver)"
        )
        # No unresolved-binder warning should fire
        warnings = r.get("detonation_warnings") or []
        assert not any("Tween" in w for w in warnings), (
            f"Unexpected warning for Tween 80: {warnings}"
        )

    # ── (d) Validation script gate ─────────────────────────────────────────

    def test_check_reactants_formulas_script_passes(self):
        """scripts/check_reactants_formulas.py must exit 0 with the current
        reactants.json, meaning no unexcepted organic binder lacks a parseable
        formula."""
        import subprocess
        import os
        import sys
        script = os.path.join(
            os.path.dirname(__file__), "..", "scripts", "check_reactants_formulas.py"
        )
        result = subprocess.run(
            [sys.executable, script],
            capture_output=True,
            text=True,
            cwd=os.path.join(os.path.dirname(__file__), ".."),
        )
        assert result.returncode == 0, (
            f"check_reactants_formulas.py exited {result.returncode}:\n"
            f"stdout: {result.stdout}\nstderr: {result.stderr}"
        )
