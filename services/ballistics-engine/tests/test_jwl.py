"""
Dedicated unit tests for _blend_jwl and jwl_coverage_frac.

Exercises edge cases:
  - Single-component pure HE (RDX)             → coverage = 1.0
  - RDX + HTPB (HTPB has no JWL data)          → coverage = 0.95
  - Two-HE Comp-B style blend (RDX 60% + TNT 40%) → linear mixing, coverage = 1.0
  - All components lack JWL data               → returns None
  - 100% inert dilution (no detonating fracs)  → returns None (empty list)
  - Rounding to 4 decimal places               → round(value, 4) applied
  - Schema round-trip: DetonationResult(**raw)  → validated by Pydantic
"""

from __future__ import annotations

import os
import sys

import pytest

_SERVICE_ROOT = os.path.join(os.path.dirname(__file__), "..")
if _SERVICE_ROOT not in sys.path:
    sys.path.insert(0, _SERVICE_ROOT)

from app.services.detonation import _JWL_PARAMS, _blend_jwl  # noqa: E402
from app.schemas.ballistics import DetonationResult, JWLResult  # noqa: E402


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

_RDX = _JWL_PARAMS["rdx"]
_TNT = _JWL_PARAMS["tnt"]
_BLEND_KEYS = {"A", "B", "R1", "R2", "omega", "E0", "rho0", "jwl_coverage_frac", "source", "ingredient_coverage"}


# ---------------------------------------------------------------------------
# Pure single-component formulation: RDX at 100 % of the blend
# ---------------------------------------------------------------------------

class TestPureRDX:
    """Pure RDX — every HE gram is covered by the JWL DB."""

    def setup_method(self) -> None:
        self.result = _blend_jwl([(1.0, "RDX")])

    def test_returns_dict(self) -> None:
        assert isinstance(self.result, dict)

    def test_coverage_is_unity(self) -> None:
        assert self.result["jwl_coverage_frac"] == 1.0

    def test_parameters_match_database(self) -> None:
        for key in ("A", "B", "R1", "R2", "omega", "E0", "rho0"):
            assert self.result[key] == pytest.approx(_RDX[key], rel=1e-6), (
                f"Mismatch on parameter {key!r}"
            )

    def test_result_has_all_keys(self) -> None:
        assert set(self.result.keys()) == _BLEND_KEYS


# ---------------------------------------------------------------------------
# RDX + HTPB: HTPB is detonating-adjacent but absent from the JWL DB
# Fractions passed to _blend_jwl sum to 1.0:
#   RDX  0.95, HTPB 0.05  →  w_jwl_total=0.95, coverage = 0.95/1.0 = 0.95
# ---------------------------------------------------------------------------

class TestRDXHTBPBlend:
    """5 % HTPB binder has no JWL data; coverage fraction must reflect that."""

    _FRACS = [(0.95, "RDX"), (0.05, "htpb")]

    def setup_method(self) -> None:
        self.result = _blend_jwl(self._FRACS)

    def test_returns_dict_not_none(self) -> None:
        assert self.result is not None

    def test_coverage_is_0_95(self) -> None:
        assert self.result["jwl_coverage_frac"] == pytest.approx(0.95, rel=1e-6)

    def test_rdx_params_renormalised(self) -> None:
        """After renormalisation by w_jwl_total=0.95 only RDX contributes."""
        for key in ("A", "B", "R1", "R2", "omega", "E0", "rho0"):
            expected = round(_RDX[key], 4)
            assert self.result[key] == pytest.approx(expected, rel=1e-5), (
                f"Renormalised {key!r} differs from pure-RDX value"
            )


# ---------------------------------------------------------------------------
# Two-HE blend: Comp-B style (RDX 60 % + TNT 40 %)
# Both compounds are in the JWL DB → coverage = 1.0, linear mixing applies.
# ---------------------------------------------------------------------------

def _comp_b_expected() -> dict[str, float]:
    """Pre-compute expected blend values for the 60/40 RDX:TNT case."""
    w_rdx, w_tnt = 0.60, 0.40
    keys = ("A", "B", "R1", "R2", "omega", "E0", "rho0")
    out = {k: round(w_rdx * _RDX[k] + w_tnt * _TNT[k], 4) for k in keys}
    out["jwl_coverage_frac"] = 1.0
    return out


class TestCompBStyleBlend:
    """Comp-B-style two-HE blend; verifies linear mixing and full coverage."""

    _FRACS = [(0.60, "RDX"), (0.40, "TNT")]
    _EXPECTED = _comp_b_expected()

    def setup_method(self) -> None:
        self.result = _blend_jwl(self._FRACS)

    def test_returns_dict(self) -> None:
        assert isinstance(self.result, dict)

    def test_coverage_is_unity(self) -> None:
        assert self.result["jwl_coverage_frac"] == 1.0

    @pytest.mark.parametrize("key", ["A", "B", "R1", "R2", "omega", "E0", "rho0"])
    def test_linear_mixing(self, key: str) -> None:
        assert self.result[key] == pytest.approx(self._EXPECTED[key], rel=1e-5), (
            f"Linear mixing failed for parameter {key!r}: "
            f"got {self.result[key]}, expected {self._EXPECTED[key]}"
        )

    def test_all_seven_eos_keys_present(self) -> None:
        eos_keys = {"A", "B", "R1", "R2", "omega", "E0", "rho0"}
        assert eos_keys.issubset(self.result.keys())


# ---------------------------------------------------------------------------
# No-JWL-data compound → _blend_jwl must return None
# ---------------------------------------------------------------------------

class TestNoJwlDataReturnsNone:
    """A component not in _JWL_PARAMS causes the function to return None."""

    def test_single_unknown_returns_none(self) -> None:
        result = _blend_jwl([(1.0, "unobtainium_9000")])
        assert result is None

    def test_multiple_unknowns_return_none(self) -> None:
        result = _blend_jwl([(0.6, "mystery_ox"), (0.4, "phantom_binder")])
        assert result is None


# ---------------------------------------------------------------------------
# 100 % inert dilution: empty detonating-fraction list → None
# ---------------------------------------------------------------------------

class TestInertDilutionReturnsNone:
    """An entirely inert formulation has no detonating fractions to blend."""

    def test_empty_fractions_list(self) -> None:
        result = _blend_jwl([])
        assert result is None


# ---------------------------------------------------------------------------
# Rounding: output values are rounded to 4 decimal places
# ---------------------------------------------------------------------------

class TestRounding:
    """_blend_jwl rounds all output values to 4 decimal places."""

    def test_coverage_rounded(self) -> None:
        result = _blend_jwl([(0.95, "RDX"), (0.05, "htpb")])
        assert result is not None
        raw = round(result["jwl_coverage_frac"], 4)
        assert result["jwl_coverage_frac"] == raw

    def test_eos_params_rounded(self) -> None:
        result = _blend_jwl([(0.60, "RDX"), (0.40, "TNT")])
        assert result is not None
        for key in ("A", "B", "R1", "R2", "omega", "E0", "rho0"):
            assert result[key] == round(result[key], 4), (
                f"Parameter {key!r} is not rounded to 4 decimal places"
            )


# ---------------------------------------------------------------------------
# Schema round-trip: DetonationResult(**raw) must pass Pydantic validation
# ---------------------------------------------------------------------------

class TestSchemaRoundTrip:
    """Verify that _blend_jwl output can be fed into JWLResult / DetonationResult."""

    def _make_det_result_raw(self, jwl_dict: dict) -> dict:
        return {
            "D_m_per_s": 8750.0,
            "P_GPa": 34.0,
            "rho_charge_g_cm3": 1.77,
            "tnt_equiv_pct": 155.0,
            "explosive_mass_frac": 1.0,
            "jwl": jwl_dict,
        }

    def test_jwl_result_validates(self) -> None:
        jwl_dict = _blend_jwl([(1.0, "RDX")])
        assert jwl_dict is not None
        model = JWLResult(**jwl_dict)
        assert model.jwl_coverage_frac == pytest.approx(1.0)

    def test_detonation_result_round_trip_with_jwl(self) -> None:
        jwl_dict = _blend_jwl([(0.60, "RDX"), (0.40, "TNT")])
        assert jwl_dict is not None
        raw = self._make_det_result_raw(jwl_dict)
        det = DetonationResult(**raw)
        assert det.jwl is not None
        assert det.jwl.jwl_coverage_frac == pytest.approx(1.0)
        assert det.jwl.A == pytest.approx(jwl_dict["A"], rel=1e-6)

    def test_detonation_result_round_trip_without_jwl(self) -> None:
        raw = {
            "D_m_per_s": 7000.0,
            "P_GPa": 20.0,
            "rho_charge_g_cm3": 1.60,
            "tnt_equiv_pct": 95.0,
            "explosive_mass_frac": 0.85,
            "jwl": None,
        }
        det = DetonationResult(**raw)
        assert det.jwl is None

    def test_partial_coverage_schema(self) -> None:
        """0.95 coverage round-trips through Pydantic without coercion errors."""
        jwl_dict = _blend_jwl([(0.95, "RDX"), (0.05, "htpb")])
        assert jwl_dict is not None
        model = JWLResult(**jwl_dict)
        assert model.jwl_coverage_frac == pytest.approx(0.95, rel=1e-6)
