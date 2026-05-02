"""
Unit tests for compute_ageing_mission_profile in ageing.py.
"""
import math
import pytest

from app.services.ageing import (
    REGION_PRESETS,
    _k_at_temp,
    _service_life_years,
    compute_ageing_mission_profile,
)

DPA_COMPS = [{"component": "diphenylamine", "role": "stabiliser", "mass_fraction": 0.01}]
NO_STAB_COMPS = [{"component": "nitrocellulose", "role": "oxidiser", "mass_fraction": 1.0}]


def test_returns_none_when_no_stabiliser():
    result = compute_ageing_mission_profile(NO_STAB_COMPS, REGION_PRESETS["Temperate"])
    assert result["service_life_years"] is None
    assert result["effective_temp_c"] is None


def test_raises_for_wrong_length():
    with pytest.raises(ValueError, match="exactly 12"):
        compute_ageing_mission_profile(DPA_COMPS, [25.0] * 11)


def test_constant_profile_matches_service_life_at_temp():
    """
    A flat profile (all 12 months at the same T) must give the same service life
    as _service_life_years(T) computed directly.
    """
    from app.services.ageing import STABILISER_KINETICS
    ea = STABILISER_KINETICS["dpa"]["ea_j_mol"]
    ln_a = STABILISER_KINETICS["dpa"]["ln_a_s"]

    for temp_c in [5.0, 25.0, 50.0]:
        flat_profile = [temp_c] * 12
        expected_sl = _service_life_years(ea, ln_a, temp_c)
        result = compute_ageing_mission_profile(DPA_COMPS, flat_profile)
        assert result["service_life_years"] is not None
        assert abs(result["service_life_years"] - expected_sl) < 0.1, (
            f"Profile at constant {temp_c}°C gave {result['service_life_years']:.2f} yr, "
            f"expected {expected_sl:.2f} yr"
        )


def test_arctic_longer_than_temperate_longer_than_tropical():
    """
    Colder regions must yield longer shelf lives due to lower Arrhenius rates.
    """
    arctic = compute_ageing_mission_profile(DPA_COMPS, REGION_PRESETS["Arctic"])
    temperate = compute_ageing_mission_profile(DPA_COMPS, REGION_PRESETS["Temperate"])
    tropical = compute_ageing_mission_profile(DPA_COMPS, REGION_PRESETS["Tropical"])

    assert arctic["service_life_years"] > temperate["service_life_years"] > tropical["service_life_years"], (
        f"Expected Arctic > Temperate > Tropical: "
        f"{arctic['service_life_years']:.2f} > "
        f"{temperate['service_life_years']:.2f} > "
        f"{tropical['service_life_years']:.2f}"
    )


def test_effective_temp_plausible_range():
    """
    Effective temperature should be within the range of monthly temperatures.
    """
    temps = REGION_PRESETS["Temperate"]
    result = compute_ageing_mission_profile(DPA_COMPS, temps)
    t_eff = result["effective_temp_c"]
    assert t_eff is not None
    assert min(temps) <= t_eff <= max(temps), (
        f"Effective temp {t_eff}°C is outside profile range "
        f"[{min(temps)}, {max(temps)}]"
    )


def test_temperate_service_life_reasonable_magnitude():
    """
    DPA in a Temperate climate should give a service life in the range 20–100 years.
    """
    result = compute_ageing_mission_profile(DPA_COMPS, REGION_PRESETS["Temperate"])
    sl = result["service_life_years"]
    assert sl is not None
    assert 20 < sl < 100, f"Expected 20–100 yr for DPA Temperate, got {sl:.2f} yr"


def test_all_region_presets_work():
    for region, temps in REGION_PRESETS.items():
        result = compute_ageing_mission_profile(DPA_COMPS, temps)
        assert result["service_life_years"] is not None, f"Failed for region {region}"
        assert result["service_life_years"] > 0
