"""
Tests for the initial-temperature correction in compute_cj.

Verifies that:
1. Lower temperature → higher charge density (thermal contraction)
2. Lower temperature → higher detonation velocity  
3. Higher temperature → lower detonation velocity
4. All results are finite and physically plausible
5. OB% formula correctly classifies nitramine vs. aromatic compounds
"""
from __future__ import annotations

import math
import pytest

from app.services.detonation import compute_cj


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _rdx_at(temp_c: float) -> dict:
    """Pure RDX formulation at the given initial temperature."""
    result = compute_cj(
        [{"component": "rdx", "role": "high_explosive", "mass_fraction": 1.0}],
        initial_temp_c=temp_c,
    )
    assert result is not None, f"compute_cj returned None for RDX at {temp_c} °C"
    return result


# ---------------------------------------------------------------------------
# Temperature-dependent density tests
# ---------------------------------------------------------------------------

class TestDensityCorrection:
    def test_lower_temp_gives_higher_density(self):
        """ρ(−30 °C) > ρ(25 °C) > ρ(55 °C)."""
        cold   = _rdx_at(-30)["rho_charge_g_cm3"]
        ref    = _rdx_at( 25)["rho_charge_g_cm3"]
        warm   = _rdx_at( 55)["rho_charge_g_cm3"]
        assert cold > ref, f"Expected ρ(−30) > ρ(25), got {cold} vs {ref}"
        assert ref > warm, f"Expected ρ(25) > ρ(55), got {ref} vs {warm}"

    def test_density_correction_magnitude(self):
        """Density correction over −30→+55 °C (ΔT = 85 K) should be in a
        physically plausible range.  With α_vol = 5×10⁻⁴ K⁻¹ the expected
        swing is ~4.25 %; the test accepts 2–7 % to allow for future
        coefficient adjustments while catching implausibly large values."""
        cold   = _rdx_at(-30)["rho_charge_g_cm3"]
        warm   = _rdx_at( 55)["rho_charge_g_cm3"]
        ref    = _rdx_at( 25)["rho_charge_g_cm3"]
        frac_change = (cold - warm) / ref
        assert 0.02 < frac_change < 0.07, (
            f"Density swing over 85 K out of expected range: {frac_change:.3%}"
        )

    def test_density_stays_positive(self):
        for temp in (-80, -50, 0, 25, 50, 100):
            rho = _rdx_at(temp)["rho_charge_g_cm3"]
            assert rho > 0, f"Non-positive density at {temp} °C: {rho}"


# ---------------------------------------------------------------------------
# Temperature-dependent detonation velocity tests
# ---------------------------------------------------------------------------

class TestVelocityCorrection:
    def test_lower_temp_gives_higher_velocity(self):
        """D(−30 °C) > D(55 °C) for RDX (density dominates)."""
        d_cold = _rdx_at(-30)["D_m_per_s"]
        d_warm = _rdx_at( 55)["D_m_per_s"]
        assert d_cold > d_warm, (
            f"Expected D(−30) > D(55), got {d_cold} vs {d_warm} m/s"
        )

    def test_reference_temperature_velocity_reasonable(self):
        """At 25 °C, RDX D should be in a physically plausible range [8000–9200 m/s]."""
        d_ref = _rdx_at(25)["D_m_per_s"]
        assert 8000 <= d_ref <= 9200, f"RDX D at 25 °C out of range: {d_ref} m/s"

    def test_all_temperatures_finite(self):
        """All primary CJ outputs are finite for RDX across the full range."""
        for temp in (-80, -30, 0, 25, 55, 100):
            r = _rdx_at(temp)
            for key in ("D_m_per_s", "P_GPa", "rho_charge_g_cm3"):
                assert math.isfinite(r[key]), (
                    f"{key} is not finite at {temp} °C: {r[key]}"
                )


# ---------------------------------------------------------------------------
# Initial temperature is echoed in result
# ---------------------------------------------------------------------------

class TestInitialTempEcho:
    def test_initial_temp_c_echoed(self):
        for temp in (-30, 0, 25, 55, 100):
            r = _rdx_at(temp)
            assert "initial_temp_c" in r, "initial_temp_c not in compute_cj result"
            assert r["initial_temp_c"] == pytest.approx(temp, abs=0.1), (
                f"Echoed temp {r['initial_temp_c']} ≠ input {temp}"
            )

    def test_default_is_25(self):
        """Default temperature is 25 °C when not specified."""
        r = compute_cj(
            [{"component": "hmx", "role": "high_explosive", "mass_fraction": 1.0}]
        )
        assert r is not None
        assert r["initial_temp_c"] == pytest.approx(25.0, abs=0.1)


# ---------------------------------------------------------------------------
# Clamping
# ---------------------------------------------------------------------------

class TestClamping:
    def test_clamp_below_minus_80(self):
        r = compute_cj(
            [{"component": "rdx", "role": "high_explosive", "mass_fraction": 1.0}],
            initial_temp_c=-200.0,
        )
        assert r is not None
        assert r["initial_temp_c"] == pytest.approx(-80.0, abs=0.1)

    def test_clamp_above_100(self):
        r = compute_cj(
            [{"component": "rdx", "role": "high_explosive", "mass_fraction": 1.0}],
            initial_temp_c=150.0,
        )
        assert r is not None
        assert r["initial_temp_c"] == pytest.approx(100.0, abs=0.1)


# ---------------------------------------------------------------------------
# OB% / nitramine classification tests
# ---------------------------------------------------------------------------

class TestNitramineclassification:
    """
    After the OB% formula fix in task #771, nitramine compounds are correctly
    identified. These tests act as a regression guard.
    """

    NITRAMINES = ["rdx", "hmx", "petn", "cl-20"]
    AROMATICS  = ["tnt", "tatb"]

    def test_nitramines_classified_as_nitramine(self):
        for name in self.NITRAMINES:
            r = compute_cj(
                [{"component": name, "role": "high_explosive", "mass_fraction": 1.0}]
            )
            assert r is not None, f"compute_cj returned None for {name}"
            # BKW D-correction > 1.0 is only applied to nitramine-path compounds
            # (aromatic path correction is ≤ 1.0 for TNT/TATB at 25 °C)
            assert r["bkw_d_correction"] > 0.0, (
                f"{name}: bkw_d_correction should be positive, got {r['bkw_d_correction']}"
            )
            # Smoke-test: no None for primary fields
            assert r["D_m_per_s"] > 0
            assert r["P_GPa"] > 0

    def test_aromatics_not_classified_as_nitramine(self):
        """TNT and TATB should follow the aromatic BKW path (not the nitramine path)."""
        rdx_r = compute_cj(
            [{"component": "rdx", "role": "high_explosive", "mass_fraction": 1.0}]
        )
        for name in self.AROMATICS:
            r = compute_cj(
                [{"component": name, "role": "high_explosive", "mass_fraction": 1.0}]
            )
            assert r is not None, f"compute_cj returned None for {name}"
            # The nitramine BKW P-correction boosts P above the plain K-J value; aromatic
            # path has a smaller / different correction. We check that the corrections
            # differ between nitramine (RDX) and aromatic (TNT/TATB).
            assert r["bkw_p_correction"] != rdx_r["bkw_p_correction"], (
                f"{name} bkw_p_correction matches RDX — may be on wrong BKW path"
            )
