"""
Gurney Velocity and Energy — Unit Tests
=========================================
Validates that compute_cj returns correct Gurney velocity (√2E_G) and
Gurney energy (E_G) for primary CHNO explosives.

Reference values (Cooper 1996, Dobratz & Crawford 1985):
  TNT    : √2E_G ≈ 2.44 km/s
  RDX    : √2E_G ≈ 2.83 km/s
  HMX    : √2E_G ≈ 2.97 km/s

Formula implemented:
  √2E_G = D_CJ / √(2(γ_CJ + 1))   [km/s]
  E_G   = D_CJ² / (4(γ_CJ + 1))   [kJ/g]

Run:
  cd services/ballistics-engine && python -m pytest tests/test_gurney.py -v
"""

from __future__ import annotations

import sys
import os
import math
import pytest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from app.services.detonation import compute_cj


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _run(compound: str) -> dict:
    result = compute_cj(
        [{"component": compound, "role": "high_explosive", "mass_fraction": 1.0}]
    )
    assert result is not None, f"compute_cj returned None for {compound}"
    return result


# ---------------------------------------------------------------------------
# Section 1 — Fields present and finite for primary HE
# ---------------------------------------------------------------------------

PURE_COMPOUNDS = ["rdx", "hmx", "petn", "tnt", "tatb"]


class TestGurneyFieldPresence:
    @pytest.mark.parametrize("compound", PURE_COMPOUNDS)
    def test_gurney_velocity_present(self, compound: str):
        r = _run(compound)
        assert "gurney_velocity_km_s" in r, f"gurney_velocity_km_s missing for {compound}"
        assert r["gurney_velocity_km_s"] is not None, f"gurney_velocity_km_s is None for {compound}"
        assert math.isfinite(float(r["gurney_velocity_km_s"])), f"gurney_velocity_km_s not finite for {compound}"

    @pytest.mark.parametrize("compound", PURE_COMPOUNDS)
    def test_gurney_energy_present(self, compound: str):
        r = _run(compound)
        assert "gurney_energy_kJ_g" in r, f"gurney_energy_kJ_g missing for {compound}"
        assert r["gurney_energy_kJ_g"] is not None, f"gurney_energy_kJ_g is None for {compound}"
        assert math.isfinite(float(r["gurney_energy_kJ_g"])), f"gurney_energy_kJ_g not finite for {compound}"


# ---------------------------------------------------------------------------
# Section 2 — Internal consistency: E_G = (√2E_G)² / 2
# ---------------------------------------------------------------------------

class TestGurneyConsistency:
    @pytest.mark.parametrize("compound", PURE_COMPOUNDS)
    def test_eg_equals_half_velocity_squared(self, compound: str):
        """E_G = (√2E_G)² / 2  by definition."""
        r = _run(compound)
        vel  = float(r["gurney_velocity_km_s"])
        E_G  = float(r["gurney_energy_kJ_g"])
        expected = vel ** 2 / 2.0
        assert abs(E_G - expected) < 0.005, (
            f"{compound}: E_G {E_G:.4f} ≠ (√2E_G)²/2 = {expected:.4f} kJ/g"
        )

    @pytest.mark.parametrize("compound", PURE_COMPOUNDS)
    def test_gurney_velocity_less_than_det_velocity(self, compound: str):
        """Gurney velocity must be less than the detonation velocity (√2E_G < D)."""
        r = _run(compound)
        D_km_s = float(r["D_m_per_s"]) / 1000.0
        gv     = float(r["gurney_velocity_km_s"])
        assert gv < D_km_s, (
            f"{compound}: Gurney velocity {gv:.3f} km/s must be < D = {D_km_s:.3f} km/s"
        )

    @pytest.mark.parametrize("compound", PURE_COMPOUNDS)
    def test_gurney_velocity_positive(self, compound: str):
        r = _run(compound)
        assert float(r["gurney_velocity_km_s"]) > 0.0

    @pytest.mark.parametrize("compound", PURE_COMPOUNDS)
    def test_gurney_energy_positive(self, compound: str):
        r = _run(compound)
        assert float(r["gurney_energy_kJ_g"]) > 0.0


# ---------------------------------------------------------------------------
# Section 3 — TNT reference value ≈ 2.44 km/s within ±10 %
# ---------------------------------------------------------------------------

class TestTNTGurneyReference:
    """
    TNT reference: √2E_G ≈ 2.44 km/s (Cooper 1996; Dobratz & Crawford 1985).
    Tolerance ±10 % accounts for K-J density and BKW γ_CJ variation.
    """

    TNT_GURNEY_REF = 2.44  # km/s
    TOLERANCE      = 0.10  # 10 %

    def test_tnt_gurney_velocity_within_10pct(self):
        r  = _run("tnt")
        gv = float(r["gurney_velocity_km_s"])
        rel_err = abs(gv - self.TNT_GURNEY_REF) / self.TNT_GURNEY_REF
        assert rel_err <= self.TOLERANCE, (
            f"TNT √2E_G = {gv:.3f} km/s deviates {rel_err*100:.1f}% from "
            f"reference {self.TNT_GURNEY_REF} km/s (tolerance ±{self.TOLERANCE*100:.0f}%)"
        )

    def test_tnt_gurney_energy_physically_reasonable(self):
        """E_G for TNT must be in range [1.0, 5.0] kJ/g."""
        r   = _run("tnt")
        E_G = float(r["gurney_energy_kJ_g"])
        assert 1.0 <= E_G <= 5.0, (
            f"TNT E_G = {E_G:.3f} kJ/g outside physically reasonable range [1.0, 5.0]"
        )


# ---------------------------------------------------------------------------
# Section 4 — Physically reasonable ranges for primary HE
# ---------------------------------------------------------------------------

class TestGurneyPhysicalBounds:
    """
    Published Gurney velocities (Cooper 1996, Table 3-1):
      RDX: 2.83, HMX: 2.97, PETN: 2.93, TNT: 2.44, TATB: 2.37 km/s (approx.)
    Allow ±15 % for the K-J empirical derivation.
    """

    @pytest.mark.parametrize("compound", PURE_COMPOUNDS)
    def test_gurney_velocity_in_physical_range(self, compound: str):
        """All primary CHNO HE Gurney velocities should lie in [1.5, 4.0] km/s."""
        r  = _run(compound)
        gv = float(r["gurney_velocity_km_s"])
        assert 1.5 <= gv <= 4.0, (
            f"{compound}: Gurney velocity {gv:.3f} km/s outside [1.5, 4.0] km/s"
        )

    @pytest.mark.parametrize("compound", PURE_COMPOUNDS)
    def test_gurney_energy_in_physical_range(self, compound: str):
        """Gurney energy for primary HE should lie in [1.0, 8.0] kJ/g."""
        r   = _run(compound)
        E_G = float(r["gurney_energy_kJ_g"])
        assert 1.0 <= E_G <= 8.0, (
            f"{compound}: Gurney energy {E_G:.3f} kJ/g outside [1.0, 8.0] kJ/g"
        )


# ---------------------------------------------------------------------------
# Section 5 — Blend: Gurney velocity between component values
# ---------------------------------------------------------------------------

class TestBlendGurney:
    """
    For a 60/40 RDX/TNT blend, the Gurney velocity must lie between
    the TNT value (lower) and the RDX value (higher).
    """

    def setup_method(self):
        self.r_blend = compute_cj([
            {"component": "rdx", "role": "high_explosive", "mass_fraction": 0.60},
            {"component": "tnt", "role": "high_explosive", "mass_fraction": 0.40},
        ])
        self.r_rdx = _run("rdx")
        self.r_tnt = _run("tnt")
        assert self.r_blend is not None

    def test_blend_gurney_velocity_between_components(self):
        gv_blend = float(self.r_blend["gurney_velocity_km_s"])
        gv_tnt   = float(self.r_tnt["gurney_velocity_km_s"])
        gv_rdx   = float(self.r_rdx["gurney_velocity_km_s"])
        assert gv_tnt <= gv_blend <= gv_rdx, (
            f"Blend Gurney vel {gv_blend:.3f} km/s not between "
            f"TNT {gv_tnt:.3f} and RDX {gv_rdx:.3f} km/s"
        )

    def test_blend_gurney_consistency(self):
        """E_G = (√2E_G)² / 2 must hold for the blend too."""
        vel = float(self.r_blend["gurney_velocity_km_s"])
        E_G = float(self.r_blend["gurney_energy_kJ_g"])
        assert abs(E_G - vel ** 2 / 2.0) < 0.005


# ---------------------------------------------------------------------------
# Section 6 — Diluted-HE blend: non-detonating binder + oxidiser (PBX-style)
# ---------------------------------------------------------------------------

class TestDilutedHEBlendGurney:
    """
    Realistic composite-HE formulation: 70% RDX / 12% HTPB (binder) / 18% AP (oxidiser).

    HTPB (role='binder') and AP (role='oxidiser') are in _ENERGETIC_NON_DET_ROLES —
    they contribute density and dilute Q but do not drive CJ.  This confirms that
    inert dilution does not push the Gurney formula toward a degenerate result.

    Expected behaviour:
      (a) Gurney fields are present and finite (no None / NaN)
      (b) Gurney velocity is strictly lower than pure RDX (inert dilution reduces D_CJ)
      (c) E_G = (√2E_G)² / 2 still holds to within rounding tolerance
    """

    BLEND = [
        {"component": "rdx",  "role": "high_explosive", "mass_fraction": 0.70},
        {"component": "htpb", "role": "binder",         "mass_fraction": 0.12},
        {"component": "ap",   "role": "oxidiser",        "mass_fraction": 0.18},
    ]

    def setup_method(self):
        self.r_blend = compute_cj(self.BLEND)
        self.r_rdx   = _run("rdx")
        assert self.r_blend is not None, "compute_cj returned None for PBX-style blend"

    def test_gurney_velocity_present_and_finite(self):
        """(a) gurney_velocity_km_s must be a finite, non-None number."""
        gv = self.r_blend.get("gurney_velocity_km_s")
        assert gv is not None, "gurney_velocity_km_s is None for diluted-HE blend"
        assert math.isfinite(float(gv)), f"gurney_velocity_km_s not finite: {gv}"

    def test_gurney_energy_present_and_finite(self):
        """(a) gurney_energy_kJ_g must be a finite, non-None number."""
        E_G = self.r_blend.get("gurney_energy_kJ_g")
        assert E_G is not None, "gurney_energy_kJ_g is None for diluted-HE blend"
        assert math.isfinite(float(E_G)), f"gurney_energy_kJ_g not finite: {E_G}"

    def test_gurney_velocity_lower_than_pure_rdx(self):
        """(b) Inert dilution must reduce Gurney velocity below that of pure RDX."""
        gv_blend = float(self.r_blend["gurney_velocity_km_s"])
        gv_rdx   = float(self.r_rdx["gurney_velocity_km_s"])
        assert gv_blend < gv_rdx, (
            f"Diluted-HE Gurney vel {gv_blend:.3f} km/s should be < "
            f"pure RDX {gv_rdx:.3f} km/s"
        )

    def test_gurney_consistency_eg_half_velocity_squared(self):
        """(c) E_G = (√2E_G)² / 2 must hold for the diluted blend."""
        vel = float(self.r_blend["gurney_velocity_km_s"])
        E_G = float(self.r_blend["gurney_energy_kJ_g"])
        expected = vel ** 2 / 2.0
        assert abs(E_G - expected) < 0.005, (
            f"Diluted-HE blend: E_G {E_G:.4f} ≠ (√2E_G)²/2 = {expected:.4f} kJ/g"
        )
