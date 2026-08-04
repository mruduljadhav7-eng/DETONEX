"""Regression coverage for 1,3,6,8-tetranitrocarbazole (TNC).

TNC is deliberately kept distinct from trinitrocellulose and trinitrocresol.
Only its published identity, density, ΔHf° and melting point are treated as
material-specific data; calculation results without a direct reference dataset
must remain labelled as screening output.
"""

from __future__ import annotations

import json
from pathlib import Path

import pytest

from app.services.detonation import _CHNO_FORMULA, _resolve_kj, compute_cj
from app.services.interior_ballistics import simulate_gun_charge
from app.services.kinetics import _resolve_key, estimate_blend_kinetics
from app.services.sensitivity import estimate_sensitivity
from app.services.thermochem import compute_thermochemistry


ENGINE_ROOT = Path(__file__).resolve().parent.parent
REACTANTS_PATH = ENGINE_ROOT / "data" / "reactants.json"


def _component(name: str, fraction: float = 1.0) -> dict:
    return {
        "component": name,
        "role": "high_energy_filler",
        "mass_fraction": fraction,
    }


def _tnc_record() -> dict:
    payload = json.loads(REACTANTS_PATH.read_text(encoding="utf-8"))
    records = [
        record for record in payload["reactants"]
        if record["name"] == "1,3,6,8-Tetranitrocarbazole"
    ]
    assert len(records) == 1
    return records[0]


class TestTNCReactantDatabase:
    def test_identity_and_directly_sourced_properties(self) -> None:
        record = _tnc_record()
        assert record["cas"] == "4543-33-3"
        assert record["formula"] == "C12H5N5O8"
        assert record["density_g_cm3"] == pytest.approx(1.73)
        assert record["hf_kj_mol"] == pytest.approx(-18.9)
        assert record["oxygen_balance_pct"] == pytest.approx(-85.3)
        assert record["melting_point_c"] == pytest.approx(296.0)
        assert {"NIST WebBook", "CEJEM2025"} <= set(record["sources"])

    def test_unknown_properties_remain_unset(self) -> None:
        record = _tnc_record()
        for field in (
            "impact_sensitivity_h50_cm",
            "friction_sensitivity_n",
            "esd_mj",
            "decomp_onset_c",
            "heat_of_explosion_kj_g",
            "cea_species",
        ):
            assert record[field] is None, field

    def test_tnc_alias_is_unique_and_not_nitrocellulose(self) -> None:
        payload = json.loads(REACTANTS_PATH.read_text(encoding="utf-8"))
        matches = [
            record["name"] for record in payload["reactants"]
            if any(alias.casefold() == "tnc" for alias in record.get("aliases", []))
        ]
        assert matches == ["1,3,6,8-Tetranitrocarbazole"]

        nc = next(
            record for record in payload["reactants"]
            if record["name"] == "Nitrocellulose (13.45% N)"
        )
        assert "trinitrocellulose" in nc["aliases"]
        assert all(alias.casefold() != "tnc" for alias in nc["aliases"])


class TestTNCResolutionAndScreeningPaths:
    def test_formula_and_kj_resolution_do_not_collide(self) -> None:
        assert _CHNO_FORMULA["tnc"]["C"] == 12
        assert _CHNO_FORMULA["tnc"]["O"] == 8
        assert _resolve_kj("tnc")["rho_tmd"] == pytest.approx(1.73)
        assert _resolve_kj("trinitrocellulose")["rho_tmd"] == pytest.approx(1.67)
        assert _resolve_kj("tnc") != _resolve_kj("trinitrocellulose")

    def test_pure_and_low_fraction_detonation_results_are_screening_outputs(self) -> None:
        pure = compute_cj([_component("TNC")])
        blend = compute_cj([
            {"component": "HMX", "role": "high_explosive", "mass_fraction": 0.95},
            _component("TNC", 0.05),
        ])
        for result in (pure, blend):
            assert result is not None
            assert result["D_m_per_s"] > 0
            assert result["P_GPa"] > 0
            assert result["provenance"] == "kamlet_jacobs_bkwn_screening_derived"
            assert "not a measured" in (result["notes"] or "")

    def test_thermochemistry_falls_back_without_reusing_nc(self) -> None:
        result = compute_thermochemistry([_component("TNC")], "tnc_screening")
        assert result["provenance"] == "stub_heuristic"
        assert result["Isp_s"] > 0
        assert "estimate" in result["note"].lower()

    def test_sensitivity_discloses_missing_material_specific_data(self) -> None:
        result = estimate_sensitivity([_component("TNC")])
        assert result["material_specific_data_available"] is False
        assert result["source_matched_components"] == []
        assert result["role_fallback_components"] == ["TNC"]
        assert "No material-specific sensitivity data" in result["note"]

    def test_kinetics_remain_unavailable_without_arrhenius_source(self) -> None:
        result = estimate_blend_kinetics([_component("TNC")])
        assert _resolve_key("tnc") is None
        assert result["n_components_matched"] == 0
        assert result["n_components_total"] == 1
        assert result["ea_kj_mol"] is None

    def test_interior_ballistics_solver_handles_explicit_screening_inputs(self) -> None:
        result = simulate_gun_charge(
            {"density_g_cm3": 1.73, "charge_mass_g": 5.0},
            {
                "bore_diameter_mm": 9.0,
                "barrel_length_mm": 450.0,
                "projectile_mass_g": 8.0,
                "initial_volume_cm3": 5.0,
            },
        )
        assert result["provenance"] == "0d_ib_noble_abel"
        assert result["peak_pressure_mpa"] is not None
        assert result["peak_pressure_mpa"] > 0