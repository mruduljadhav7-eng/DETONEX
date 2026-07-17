"""
Detonation Warnings Field Test Suite
======================================
Verifies that:

1. ``compute_cj`` returns ``detonation_warnings`` as ``None`` for a clean run
   (primary HE compounds where both BKW and Hugoniot blocks succeed).
2. ``detonation_warnings`` is a list of non-empty strings when the secondary
   blocks fail (patched via ``unittest.mock``).
3. Primary CJ fields (D_m_per_s, P_GPa) are always present regardless of
   whether the secondary blocks succeed or fail.
4. WARNING-level log records are emitted when an exception is caught.

Run:
  cd services/ballistics-engine && python -m pytest tests/test_detonation_warnings.py -v
"""

from __future__ import annotations

import logging
import sys
import os
from unittest.mock import patch

import pytest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from app.services.detonation import compute_cj


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _rdx_input() -> list[dict]:
    return [{"component": "rdx", "role": "high_explosive", "mass_fraction": 1.0}]


def _run(inp=None) -> dict:
    result = compute_cj(inp or _rdx_input())
    assert result is not None, "compute_cj returned None"
    return result


# ---------------------------------------------------------------------------
# Section 1 — Clean run: detonation_warnings is None
# ---------------------------------------------------------------------------

class TestWarningsAbsentOnCleanRun:
    """For a well-known compound the field must be absent / None."""

    @pytest.mark.parametrize("compound", ["rdx", "hmx", "petn", "tnt"])
    def test_warnings_none_for_primary_he(self, compound):
        result = compute_cj(
            [{"component": compound, "role": "high_explosive", "mass_fraction": 1.0}]
        )
        assert result is not None
        # Field must exist in the dict (as None or absent); must not be a non-empty list
        warnings = result.get("detonation_warnings")
        assert warnings is None or warnings == [], (
            f"Expected no warnings for {compound}, got: {warnings}"
        )

    def test_warnings_key_always_present_in_return(self):
        """The key must always be present in the returned dict (even when None)."""
        result = _run()
        assert "detonation_warnings" in result


# ---------------------------------------------------------------------------
# Section 2 — Patched BKW failure: warnings are emitted and logged
# ---------------------------------------------------------------------------

class TestBkwBlockFailureProducesWarning:
    """
    Patch _bkw_predict_products to raise so the first try-block fails.
    Verify that detonation_warnings contains a message and WARNING is logged.
    """

    def test_warning_emitted_on_bkw_failure(self, caplog):
        with patch(
            "app.services.detonation._bkw_predict_products",
            side_effect=RuntimeError("injected BKW failure"),
        ), caplog.at_level(logging.WARNING, logger="app.services.detonation"):
            result = compute_cj(_rdx_input())

        assert result is not None, "compute_cj must not raise even when BKW fails"
        warnings = result.get("detonation_warnings")
        assert isinstance(warnings, list) and len(warnings) > 0, (
            "detonation_warnings must be a non-empty list after BKW failure"
        )
        assert any("BKW product-distribution" in w for w in warnings), (
            f"Expected BKW message in warnings, got: {warnings}"
        )

    def test_warning_log_record_on_bkw_failure(self, caplog):
        with patch(
            "app.services.detonation._bkw_predict_products",
            side_effect=ValueError("bad formula"),
        ), caplog.at_level(logging.WARNING, logger="app.services.detonation"):
            compute_cj(_rdx_input())

        warning_records = [r for r in caplog.records if r.levelno == logging.WARNING]
        assert warning_records, "At least one WARNING log record expected"
        assert any("BKW product-distribution" in r.message for r in warning_records)

    def test_primary_fields_intact_after_bkw_failure(self):
        """D_m_per_s and P_GPa must be valid even if BKW fails."""
        with patch(
            "app.services.detonation._bkw_predict_products",
            side_effect=RuntimeError("injected"),
        ):
            result = compute_cj(_rdx_input())

        assert result is not None
        assert isinstance(result["D_m_per_s"], (int, float)) and result["D_m_per_s"] > 0
        assert isinstance(result["P_GPa"], float) and result["P_GPa"] > 0


# ---------------------------------------------------------------------------
# Section 3 — Patched Hugoniot failure: warnings are emitted and logged
# ---------------------------------------------------------------------------

class TestHugoniotBlockFailureProducesWarning:
    """
    Patch _compute_hugoniot_table to raise so the second try-block fails.
    """

    def test_warning_emitted_on_hugoniot_failure(self, caplog):
        with patch(
            "app.services.detonation._compute_hugoniot_table",
            side_effect=RuntimeError("injected Hugoniot failure"),
        ), caplog.at_level(logging.WARNING, logger="app.services.detonation"):
            result = compute_cj(_rdx_input())

        assert result is not None
        warnings = result.get("detonation_warnings")
        assert isinstance(warnings, list) and len(warnings) > 0
        assert any("Hugoniot" in w for w in warnings), (
            f"Expected Hugoniot message in warnings, got: {warnings}"
        )

    def test_warning_log_record_on_hugoniot_failure(self, caplog):
        with patch(
            "app.services.detonation._compute_hugoniot_table",
            side_effect=ZeroDivisionError("div zero"),
        ), caplog.at_level(logging.WARNING, logger="app.services.detonation"):
            compute_cj(_rdx_input())

        warning_records = [r for r in caplog.records if r.levelno == logging.WARNING]
        assert warning_records
        assert any("Hugoniot" in r.message for r in warning_records)

    def test_primary_fields_intact_after_hugoniot_failure(self):
        with patch(
            "app.services.detonation._compute_hugoniot_table",
            side_effect=RuntimeError("injected"),
        ):
            result = compute_cj(_rdx_input())

        assert result is not None
        assert isinstance(result["D_m_per_s"], (int, float)) and result["D_m_per_s"] > 0
        assert isinstance(result["P_GPa"], float) and result["P_GPa"] > 0

    def test_hugoniot_table_none_after_failure(self):
        """hugoniot_table must be None when the table block raises."""
        with patch(
            "app.services.detonation._compute_hugoniot_table",
            side_effect=RuntimeError("injected"),
        ):
            result = compute_cj(_rdx_input())

        assert result["hugoniot_table"] is None


# ---------------------------------------------------------------------------
# Section 4 — Both blocks fail: two warnings accumulated
# ---------------------------------------------------------------------------

class TestBothBlocksFailAccumulateTwoWarnings:
    """Both secondary blocks raise → two distinct warning messages."""

    def test_two_warnings_when_both_blocks_fail(self, caplog):
        with patch(
            "app.services.detonation._bkw_predict_products",
            side_effect=RuntimeError("bkw down"),
        ), patch(
            "app.services.detonation._compute_hugoniot_table",
            side_effect=RuntimeError("hug down"),
        ), caplog.at_level(logging.WARNING, logger="app.services.detonation"):
            result = compute_cj(_rdx_input())

        assert result is not None
        warnings = result.get("detonation_warnings")
        assert isinstance(warnings, list)
        assert len(warnings) == 2, f"Expected 2 warnings, got {len(warnings)}: {warnings}"
        assert any("BKW" in w for w in warnings)
        assert any("Hugoniot" in w for w in warnings)

    def test_two_warning_log_records_when_both_fail(self, caplog):
        with patch(
            "app.services.detonation._bkw_predict_products",
            side_effect=ValueError("bad"),
        ), patch(
            "app.services.detonation._compute_hugoniot_table",
            side_effect=ValueError("bad"),
        ), caplog.at_level(logging.WARNING, logger="app.services.detonation"):
            compute_cj(_rdx_input())

        warning_records = [r for r in caplog.records if r.levelno == logging.WARNING]
        assert len(warning_records) >= 2


# ---------------------------------------------------------------------------
# Section 5 — Schema integrity: warning strings are non-empty
# ---------------------------------------------------------------------------

class TestWarningStringContent:
    """Each warning string must contain the exception type name."""

    @pytest.mark.parametrize("exc_type,exc_msg", [
        (RuntimeError, "runtime problem"),
        (ValueError, "bad value"),
        (KeyError, "missing key"),
    ])
    def test_warning_contains_exception_type(self, exc_type, exc_msg):
        with patch(
            "app.services.detonation._bkw_predict_products",
            side_effect=exc_type(exc_msg),
        ):
            result = compute_cj(_rdx_input())

        warnings = result.get("detonation_warnings") or []
        assert warnings, "Expected at least one warning"
        assert any(exc_type.__name__ in w for w in warnings), (
            f"Exception type name '{exc_type.__name__}' not found in warnings: {warnings}"
        )
