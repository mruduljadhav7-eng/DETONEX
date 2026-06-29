"""
Regression tests for chart smoothing and series assembly in interior_ballistics.py.

The staircase/zigzag pressure bug went undetected because only scalar outputs
(peak pressure, muzzle velocity) were checked.  These tests assert structural
properties of the returned time-series so that regressions in _adaptive_subsample,
_smooth, and the series assembly code are caught before they reach the user.

Assertions per series
─────────────────────
1. Point budget  — output length respects the display-point cap.
2. No staircase  — no consecutive pair has |Δp| < 1e-5 MPa while p > 0.15 MPa.
   A flat plateau at low pressure is fine; a flat step in the middle of the
   burning phase is the signature of the old staircase regression.
3. Clean rise    — pressure_mpa is monotonically non-decreasing from the first
   point up to (and including) the peak index.
"""

from __future__ import annotations

import sys
import os

import pytest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from app.services.interior_ballistics import (
    simulate_gun_charge,
    rocket_motor_time_series,
)


# ── Representative gun inputs ────────────────────────────────────────────────

GUN_PROPELLANT = {
    "burn_rate_a": 5.0,
    "burn_rate_n": 0.35,
    "T_flame_K": 3200.0,
    "density_g_cm3": 1.65,
    "charge_mass_g": 10.0,
    "covolume_m3_kg": 0.001,
    "molar_mass_g_mol": 25.0,
}

GUN_PARAMS = {
    "bore_diameter_mm": 30.0,
    "barrel_length_mm": 600.0,
    "projectile_mass_g": 200.0,
    "initial_volume_cm3": 25.0,
    "friction_coeff": 0.02,
}


# ── Representative rocket inputs ─────────────────────────────────────────────

ROCKET_PROPELLANT = {
    "burn_rate_a": 6.0,
    "burn_rate_n": 0.35,
    "Isp_s": 250.0,
    "c_star_m_s": 1500.0,
    "density_g_cm3": 1.75,
}

ROCKET_MOTOR = {
    "propellant_mass_kg": 2.0,
    "chamber_pressure_mpa": 7.0,
    "n_segments": 4,
}


# ── Helpers ───────────────────────────────────────────────────────────────────


def _check_no_staircase(pressure: list[float], label: str) -> None:
    """Assert no consecutive pair has |Δp| < 1e-5 MPa while p > 0.15 MPa.

    The threshold 0.15 MPa guards against flagging the near-zero tail that
    follows burnout — those near-zero steps are expected and harmless.
    The 1e-5 MPa resolution gate catches identical-value repeats that indicate
    the old staircase regression (adaptive_subsample emitting duplicate rows).
    """
    for i in range(1, len(pressure)):
        p_prev = pressure[i - 1]
        p_cur = pressure[i]
        if p_cur > 0.15 and abs(p_cur - p_prev) < 1e-5:
            pytest.fail(
                f"{label}: staircase signature at index {i}: "
                f"p[{i-1}]={p_prev:.6f} MPa, p[{i}]={p_cur:.6f} MPa "
                f"(|Δp|={abs(p_cur - p_prev):.2e} < 1e-5 while p > 0.15 MPa)"
            )


def _check_monotone_rise(pressure: list[float], label: str) -> None:
    """Assert pressure is non-decreasing from the first point up to the peak."""
    if not pressure:
        return
    peak_idx = pressure.index(max(pressure))
    for i in range(1, peak_idx + 1):
        if pressure[i] < pressure[i - 1] - 1e-9:
            pytest.fail(
                f"{label}: rising edge not monotone at index {i}: "
                f"p[{i-1}]={pressure[i-1]:.6f} MPa > p[{i}]={pressure[i]:.6f} MPa"
            )


# ── Gun charge tests ──────────────────────────────────────────────────────────


@pytest.fixture(scope="module")
def gun_result():
    return simulate_gun_charge(GUN_PROPELLANT, GUN_PARAMS)


class TestGunChargeSeries:
    """Structural checks on the pressure_mpa time-series from simulate_gun_charge."""

    def test_returns_non_empty_pressure(self, gun_result):
        assert len(gun_result["pressure_mpa"]) > 0, (
            "simulate_gun_charge returned an empty pressure_mpa series"
        )

    def test_point_budget(self, gun_result):
        n = len(gun_result["pressure_mpa"])
        assert n <= 600, (
            f"pressure_mpa has {n} points — exceeds the 600-point display cap "
            "(regression in _adaptive_subsample max_points)"
        )

    def test_no_staircase(self, gun_result):
        _check_no_staircase(gun_result["pressure_mpa"], "simulate_gun_charge")

    def test_monotone_rise(self, gun_result):
        _check_monotone_rise(gun_result["pressure_mpa"], "simulate_gun_charge")

    def test_peak_pressure_positive(self, gun_result):
        assert gun_result["peak_pressure_mpa"] > 0, (
            "simulate_gun_charge returned non-positive peak_pressure_mpa"
        )

    def test_series_length_matches_time(self, gun_result):
        assert len(gun_result["pressure_mpa"]) == len(gun_result["time_s"]), (
            "pressure_mpa and time_s have different lengths"
        )


# ── Rocket motor tests ────────────────────────────────────────────────────────


@pytest.fixture(scope="module")
def rocket_result():
    return rocket_motor_time_series(ROCKET_PROPELLANT, ROCKET_MOTOR)


class TestRocketMotorSeries:
    """Structural checks on the pressure_mpa time-series from rocket_motor_time_series."""

    def test_returns_non_empty_pressure(self, rocket_result):
        assert len(rocket_result["pressure_mpa"]) > 0, (
            "rocket_motor_time_series returned an empty pressure_mpa series"
        )

    def test_point_budget(self, rocket_result):
        n = len(rocket_result["pressure_mpa"])
        assert n <= 400, (
            f"pressure_mpa has {n} points — exceeds the 400-point display cap "
            "(regression in _adaptive_subsample max_points)"
        )

    def test_no_staircase(self, rocket_result):
        _check_no_staircase(rocket_result["pressure_mpa"], "rocket_motor_time_series")

    def test_monotone_rise(self, rocket_result):
        _check_monotone_rise(rocket_result["pressure_mpa"], "rocket_motor_time_series")

    def test_peak_pressure_positive(self, rocket_result):
        assert rocket_result["peak_pressure_mpa"] > 0, (
            "rocket_motor_time_series returned non-positive peak_pressure_mpa"
        )

    def test_series_length_matches_time(self, rocket_result):
        assert len(rocket_result["pressure_mpa"]) == len(rocket_result["t_ms"]), (
            "pressure_mpa and t_ms have different lengths"
        )


# ── Rocket motor ab_profile tests ─────────────────────────────────────────────

# Representative 5-point burn-back profile: slightly progressive then regressive,
# matching a finocyl-style grain.  Ab values are in m² (SI).
AB_PROFILE = [
    (0.00, 0.0080),
    (0.25, 0.0090),
    (0.50, 0.0100),
    (0.75, 0.0090),
    (1.00, 0.0010),
]

ROCKET_MOTOR_WITH_PROFILE = {
    "propellant_mass_kg": 2.0,
    "chamber_pressure_mpa": 7.0,
    "web_thickness_m": 0.040,
}


@pytest.fixture(scope="module")
def rocket_profile_result():
    return rocket_motor_time_series(
        ROCKET_PROPELLANT,
        ROCKET_MOTOR_WITH_PROFILE,
        ab_profile=AB_PROFILE,
    )


class TestRocketMotorAbProfileSeries:
    """Structural checks on the pressure_mpa series produced via the ab_profile path."""

    def test_returns_non_empty_pressure(self, rocket_profile_result):
        assert len(rocket_profile_result["pressure_mpa"]) > 0, (
            "rocket_motor_time_series (ab_profile) returned an empty pressure_mpa series"
        )

    def test_point_budget(self, rocket_profile_result):
        n = len(rocket_profile_result["pressure_mpa"])
        assert n <= 400, (
            f"pressure_mpa has {n} points — exceeds the 400-point display cap "
            "(regression in _adaptive_subsample max_points, ab_profile path)"
        )

    def test_no_staircase(self, rocket_profile_result):
        _check_no_staircase(
            rocket_profile_result["pressure_mpa"],
            "rocket_motor_time_series (ab_profile)",
        )

    def test_monotone_rise(self, rocket_profile_result):
        _check_monotone_rise(
            rocket_profile_result["pressure_mpa"],
            "rocket_motor_time_series (ab_profile)",
        )

    def test_series_length_matches_time(self, rocket_profile_result):
        assert len(rocket_profile_result["pressure_mpa"]) == len(
            rocket_profile_result["t_ms"]
        ), "pressure_mpa and t_ms have different lengths (ab_profile path)"
