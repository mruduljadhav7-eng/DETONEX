"""
Edge-case tests for Hugoniot and isentrope table computation.

Three scenarios that the try/except guard in compute_cj must handle cleanly:

1. Unknown explosive — no KJ parameters exist for the compound.
   Expected: compute_cj returns None (so both tables are None by implication).

2. Extreme negative oxygen-balance formulation (TNT, OB ≈ −74 %).
   The Hugoniot/isentrope loop must not raise, and the returned tables must be
   structurally valid and physically ordered even under adverse OB.

3. Non-JWL compound (Cyclotol) — KJ parameters exist but no JWL EOS entry.
   The isentrope must be produced via the γ-law polytropic fallback, and
   pressure must decrease monotonically on expansion.

Run:
  cd services/ballistics-engine && python -m pytest tests/test_hugoniot_edge_cases.py -v
"""

from __future__ import annotations

import math
import os
import sys

import pytest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from app.services.detonation import compute_cj


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

_HUGONIOT_KEYS  = {"v_rel", "V_cm3_g", "P_GPa", "U_s_m_s", "U_p_m_s", "E_kJ_kg", "T_K", "is_cj"}
_ISENTROPE_KEYS = {"v_rel", "V_cm3_g", "P_GPa", "T_K", "is_cj"}


def _assert_hugoniot_well_formed(tbl: list[dict]) -> None:
    """Assert structural and physical validity of a Hugoniot table."""
    assert len(tbl) >= 20, f"hugoniot_table has only {len(tbl)} rows (need ≥ 20)"
    for i, row in enumerate(tbl):
        assert _HUGONIOT_KEYS.issubset(row.keys()), \
            f"Row {i} missing keys: {_HUGONIOT_KEYS - set(row.keys())}"
        for key in ("v_rel", "V_cm3_g", "P_GPa", "U_s_m_s", "U_p_m_s", "T_K"):
            assert math.isfinite(row[key]), f"Row {i} {key} = {row[key]} is not finite"
            assert row[key] >= 0.0, f"Row {i} {key} = {row[key]} unexpectedly negative"
        assert math.isfinite(row["E_kJ_kg"]), f"Row {i} E_kJ_kg not finite"
    cj_rows = [r for r in tbl if r["is_cj"]]
    assert len(cj_rows) == 1, f"Expected exactly 1 CJ row, got {len(cj_rows)}"
    assert tbl[-1]["is_cj"], "CJ row must be last in the Hugoniot table"


def _assert_isentrope_well_formed(tbl: list[dict]) -> None:
    """Assert structural and physical validity of an isentrope table."""
    assert len(tbl) >= 20, f"isentrope_table has only {len(tbl)} rows (need ≥ 20)"
    for i, row in enumerate(tbl):
        assert _ISENTROPE_KEYS.issubset(row.keys()), \
            f"Row {i} missing keys: {_ISENTROPE_KEYS - set(row.keys())}"
        for key in ("v_rel", "V_cm3_g", "P_GPa", "T_K"):
            assert math.isfinite(row[key]), f"Row {i} {key} = {row[key]} is not finite"
            assert row[key] >= 0.0, f"Row {i} {key} = {row[key]} unexpectedly negative"
    cj_rows = [r for r in tbl if r["is_cj"]]
    assert len(cj_rows) == 1, f"Expected exactly 1 CJ row, got {len(cj_rows)}"
    assert tbl[0]["is_cj"], "CJ row must be first in the isentrope table"


# ---------------------------------------------------------------------------
# Scenario 1 — Unknown explosive (no KJ params) → compute_cj returns None
# ---------------------------------------------------------------------------

class TestUnknownExplosive:
    """A completely unknown compound has no KJ params; compute_cj must return None."""

    def test_returns_none(self):
        result = compute_cj([
            {
                "component": "COMPLETELY_UNKNOWN_XYZ_12345",
                "role": "high_explosive",
                "mass_fraction": 1.0,
            }
        ])
        assert result is None, \
            f"Expected None for unknown explosive, got {type(result)}"

    def test_blend_with_only_unknown_compounds_returns_none(self):
        """Multiple unknown compounds in a blend must still return None."""
        result = compute_cj([
            {"component": "NoSuchCompoundA", "role": "high_explosive", "mass_fraction": 0.5},
            {"component": "NoSuchCompoundB", "role": "high_explosive", "mass_fraction": 0.5},
        ])
        assert result is None, \
            f"Expected None for all-unknown blend, got {type(result)}"

    def test_hugoniot_table_is_none_when_result_is_none(self):
        """hugoniot_table must be absent (None) when the run produces no result."""
        result = compute_cj([
            {"component": "NotAnExplosive", "role": "high_explosive", "mass_fraction": 1.0}
        ])
        if result is None:
            hugoniot = None
        else:
            hugoniot = result.get("hugoniot_table")
        assert hugoniot is None, "hugoniot_table should be None for an unknown compound"

    def test_isentrope_table_is_none_when_result_is_none(self):
        """isentrope_table must be absent (None) when the run produces no result."""
        result = compute_cj([
            {"component": "NotAnExplosive", "role": "high_explosive", "mass_fraction": 1.0}
        ])
        if result is None:
            isentrope = None
        else:
            isentrope = result.get("isentrope_table")
        assert isentrope is None, "isentrope_table should be None for an unknown compound"


# ---------------------------------------------------------------------------
# Scenario 2 — Extreme negative OB (TNT, OB ≈ −74 %)
# ---------------------------------------------------------------------------

class TestExtremeNegativeOB:
    """
    TNT has one of the most negative oxygen balances of common CHNO explosives
    (OB ≈ −73.97 %).  The Hugoniot/isentrope computation must not raise and
    must return structurally valid, physically ordered tables.
    """

    def setup_method(self):
        self.r = compute_cj([
            {"component": "TNT", "role": "high_explosive", "mass_fraction": 1.0}
        ])

    def test_result_is_not_none(self):
        assert self.r is not None, "compute_cj must not return None for TNT"

    def test_oxygen_balance_is_extreme_negative(self):
        ob = self.r.get("oxygen_balance_pct")
        assert ob is not None, "oxygen_balance_pct must be present"
        assert ob < -60.0, f"TNT OB = {ob:.2f} %, expected < −60 %"

    def test_hugoniot_table_present(self):
        tbl = self.r.get("hugoniot_table")
        assert tbl is not None, "hugoniot_table must not be None for extreme-OB TNT"

    def test_hugoniot_table_well_formed(self):
        tbl = self.r["hugoniot_table"]
        _assert_hugoniot_well_formed(tbl)

    def test_hugoniot_pressure_monotonically_increasing(self):
        pressures = [r["P_GPa"] for r in self.r["hugoniot_table"]]
        for i in range(1, len(pressures)):
            assert pressures[i] >= pressures[i - 1] - 1e-6, \
                f"Hugoniot pressure decreased at row {i}: " \
                f"{pressures[i-1]:.3f} → {pressures[i]:.3f} GPa"

    def test_isentrope_table_present(self):
        tbl = self.r.get("isentrope_table")
        assert tbl is not None, "isentrope_table must not be None for extreme-OB TNT"

    def test_isentrope_table_well_formed(self):
        tbl = self.r["isentrope_table"]
        _assert_isentrope_well_formed(tbl)

    def test_isentrope_pressure_decreases_on_expansion(self):
        pressures = [r["P_GPa"] for r in self.r["isentrope_table"]]
        for i in range(1, len(pressures)):
            assert pressures[i] <= pressures[i - 1] + 1e-6, \
                f"Isentrope pressure increased at row {i}: " \
                f"{pressures[i-1]:.4f} → {pressures[i]:.4f} GPa"

    def test_no_nan_or_inf_in_hugoniot(self):
        for i, row in enumerate(self.r["hugoniot_table"]):
            for key in ("v_rel", "V_cm3_g", "P_GPa", "U_s_m_s", "U_p_m_s", "T_K"):
                assert math.isfinite(row[key]), \
                    f"Hugoniot row {i} {key} = {row[key]} is not finite (extreme OB)"

    def test_no_nan_or_inf_in_isentrope(self):
        for i, row in enumerate(self.r["isentrope_table"]):
            for key in ("v_rel", "V_cm3_g", "P_GPa", "T_K"):
                assert math.isfinite(row[key]), \
                    f"Isentrope row {i} {key} = {row[key]} is not finite (extreme OB)"


# ---------------------------------------------------------------------------
# Scenario 3 — JWL fallback (Cyclotol: KJ params present, no JWL entry)
# ---------------------------------------------------------------------------

class TestJWLFallbackGammaLaw:
    """
    Cyclotol (RDX/TNT 77/23 blend) has Kamlet-Jacobs parameters but no JWL
    EOS entry in the built-in database.  The isentrope must therefore be
    computed via the polytropic γ-law fallback:

        P_s(V) = P_CJ · (V_CJ / V)^γ_CJ

    Verify:
    - jwl field in the result is None (no JWL data available)
    - isentrope table is present and pressure decreases monotonically
    - All numeric fields are finite and non-negative
    """

    def setup_method(self):
        self.r = compute_cj([
            {"component": "Cyclotol", "role": "high_explosive", "mass_fraction": 1.0}
        ])

    def test_result_is_not_none(self):
        assert self.r is not None, "compute_cj must not return None for Cyclotol"

    def test_jwl_is_none(self):
        """Cyclotol has no JWL entry — the jwl field must be None."""
        assert self.r.get("jwl") is None, \
            f"Expected jwl=None for Cyclotol (no JWL params), got {self.r.get('jwl')}"

    def test_isentrope_table_present(self):
        tbl = self.r.get("isentrope_table")
        assert tbl is not None, \
            "isentrope_table must not be None even when JWL is unavailable (γ-law fallback)"

    def test_isentrope_well_formed(self):
        _assert_isentrope_well_formed(self.r["isentrope_table"])

    def test_isentrope_pressure_decreases_monotonically(self):
        """Core γ-law property: pressure must decrease on isentropic expansion."""
        pressures = [r["P_GPa"] for r in self.r["isentrope_table"]]
        for i in range(1, len(pressures)):
            assert pressures[i] <= pressures[i - 1] + 1e-6, \
                f"γ-law isentrope pressure increased at row {i}: " \
                f"{pressures[i-1]:.4f} → {pressures[i]:.4f} GPa"

    def test_isentrope_starts_at_cj_state(self):
        first = self.r["isentrope_table"][0]
        assert first["is_cj"], "First isentrope row must be the CJ state"

    def test_isentrope_cj_pressure_close_to_p_cj(self):
        p_cj = self.r["P_GPa"]
        iso_p0 = self.r["isentrope_table"][0]["P_GPa"]
        assert abs(iso_p0 - p_cj) / max(p_cj, 1e-3) < 0.05, \
            f"γ-law isentrope start P {iso_p0:.3f} GPa != P_CJ {p_cj:.3f} GPa (>5 % diff)"

    def test_isentrope_terminal_pressure_near_zero(self):
        last_p = self.r["isentrope_table"][-1]["P_GPa"]
        assert last_p < 1.0, \
            f"γ-law isentrope terminal pressure {last_p:.4f} GPa, expected < 1.0 GPa"

    def test_isentrope_expands_to_large_volume(self):
        v_rels = [r["v_rel"] for r in self.r["isentrope_table"]]
        assert v_rels[-1] >= 4.5, \
            f"Isentrope must expand to v_rel ≥ 4.5, got {v_rels[-1]:.2f}"

    def test_hugoniot_table_present(self):
        tbl = self.r.get("hugoniot_table")
        assert tbl is not None, "hugoniot_table must not be None for Cyclotol"

    def test_hugoniot_well_formed(self):
        _assert_hugoniot_well_formed(self.r["hugoniot_table"])

    def test_no_nan_or_inf_in_isentrope(self):
        for i, row in enumerate(self.r["isentrope_table"]):
            for key in ("v_rel", "V_cm3_g", "P_GPa", "T_K"):
                assert math.isfinite(row[key]), \
                    f"Isentrope row {i} {key} = {row[key]} is not finite (γ-law fallback)"
