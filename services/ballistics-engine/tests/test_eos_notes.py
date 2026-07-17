"""
EOS Notes Sentinel Test Suite
==============================
Asserts that every compute_cj result carries an ``eos_notes`` block whose
BKW constants and numerical tolerances exactly match the module-level
definitions in ``bkw_eos.py``.

Purpose: catch silent constant drift before it reaches a citable report.
If any BKWN constant (α, β, κ, θ) or solver tolerance is edited without
updating the canonical values, these tests fail immediately.

Compounds under test: TNT, RDX, HMX, PETN, and a 60/40 RDX/TNT blend.

Run:
    cd services/ballistics-engine && python -m pytest tests/test_eos_notes.py -v
"""

from __future__ import annotations

import sys
import os

import pytest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from app.services.detonation import compute_cj
from app.services.bkw_eos import (
    BKWN_ALPHA,
    BKWN_BETA,
    BKWN_KAPPA,
    BKWN_THETA,
    CONC_THRESHOLD,
    NEGLIGIBLE_SUM,
    CONDENSED_CORR,
    CONV_TOLERANCE,
)


# ---------------------------------------------------------------------------
# Test cases: (name, components list)
# ---------------------------------------------------------------------------
_CASES: list[tuple[str, list[dict]]] = [
    (
        "TNT",
        [{"component": "tnt", "role": "high_explosive", "mass_fraction": 1.0}],
    ),
    (
        "RDX",
        [{"component": "rdx", "role": "high_explosive", "mass_fraction": 1.0}],
    ),
    (
        "HMX",
        [{"component": "hmx", "role": "high_explosive", "mass_fraction": 1.0}],
    ),
    (
        "PETN",
        [{"component": "petn", "role": "high_explosive", "mass_fraction": 1.0}],
    ),
    (
        "Comp B (60/40 RDX/TNT)",
        [
            {"component": "rdx", "role": "high_explosive", "mass_fraction": 0.60},
            {"component": "tnt", "role": "high_explosive", "mass_fraction": 0.40},
        ],
    ),
]


@pytest.fixture(scope="module", params=_CASES, ids=[c[0] for c in _CASES])
def cj_result(request):
    name, components = request.param
    result = compute_cj(components)
    assert result is not None, f"compute_cj returned None for {name}"
    return result


# ---------------------------------------------------------------------------
# Structural presence
# ---------------------------------------------------------------------------

class TestEosNotesPresence:
    def test_eos_notes_key_exists(self, cj_result):
        assert "eos_notes" in cj_result, "eos_notes block is missing from compute_cj result"

    def test_eos_notes_is_dict(self, cj_result):
        assert isinstance(cj_result["eos_notes"], dict), "eos_notes must be a dict"


# ---------------------------------------------------------------------------
# Metadata fields
# ---------------------------------------------------------------------------

class TestEosNotesMetadata:
    def test_equation_of_state(self, cj_result):
        assert cj_result["eos_notes"]["equation_of_state"] == "BKW EOS"

    def test_constant_set(self, cj_result):
        assert cj_result["eos_notes"]["constant_set"] == "BKWN"

    def test_temperature_corrections_contains_h2o(self, cj_result):
        tc = cj_result["eos_notes"]["temperature_corrections"]
        assert "H2O" in tc, f"temperature_corrections missing H2O: {tc}"

    def test_temperature_corrections_contains_nh3(self, cj_result):
        tc = cj_result["eos_notes"]["temperature_corrections"]
        assert "NH3" in tc, f"temperature_corrections missing NH3: {tc}"


# ---------------------------------------------------------------------------
# BKW constants — must match module values exactly (no drift allowed)
# ---------------------------------------------------------------------------

class TestBkwnConstants:
    def test_alpha_exact(self, cj_result):
        assert cj_result["eos_notes"]["alpha"] == BKWN_ALPHA, (
            f"alpha mismatch: result={cj_result['eos_notes']['alpha']!r}, "
            f"module={BKWN_ALPHA!r}"
        )

    def test_beta_exact(self, cj_result):
        assert cj_result["eos_notes"]["beta"] == BKWN_BETA, (
            f"beta mismatch: result={cj_result['eos_notes']['beta']!r}, "
            f"module={BKWN_BETA!r}"
        )

    def test_kappa_exact(self, cj_result):
        assert cj_result["eos_notes"]["kappa"] == BKWN_KAPPA, (
            f"kappa mismatch: result={cj_result['eos_notes']['kappa']!r}, "
            f"module={BKWN_KAPPA!r}"
        )

    def test_theta_exact(self, cj_result):
        assert cj_result["eos_notes"]["theta"] == BKWN_THETA, (
            f"theta mismatch: result={cj_result['eos_notes']['theta']!r}, "
            f"module={BKWN_THETA!r}"
        )

    def test_alpha_canonical_value(self, cj_result):
        """Secondary guard: assert the canonical EXPLO5 value, independent of module import."""
        assert cj_result["eos_notes"]["alpha"] == 0.5

    def test_beta_canonical_value(self, cj_result):
        assert cj_result["eos_notes"]["beta"] == pytest.approx(0.38, abs=0.0)

    def test_kappa_canonical_value(self, cj_result):
        assert cj_result["eos_notes"]["kappa"] == pytest.approx(9.41, abs=0.0)

    def test_theta_canonical_value(self, cj_result):
        assert cj_result["eos_notes"]["theta"] == pytest.approx(4250.0, abs=0.0)


# ---------------------------------------------------------------------------
# Numerical tolerances — must match module values exactly
# ---------------------------------------------------------------------------

class TestSolverTolerances:
    def test_conc_threshold_exact(self, cj_result):
        assert cj_result["eos_notes"]["conc_threshold"] == CONC_THRESHOLD, (
            f"conc_threshold mismatch: result={cj_result['eos_notes']['conc_threshold']!r}, "
            f"module={CONC_THRESHOLD!r}"
        )

    def test_negligible_sum_exact(self, cj_result):
        assert cj_result["eos_notes"]["negligible_sum"] == NEGLIGIBLE_SUM, (
            f"negligible_sum mismatch: result={cj_result['eos_notes']['negligible_sum']!r}, "
            f"module={NEGLIGIBLE_SUM!r}"
        )

    def test_condensed_correction_exact(self, cj_result):
        assert cj_result["eos_notes"]["condensed_correction"] == CONDENSED_CORR, (
            f"condensed_correction mismatch: "
            f"result={cj_result['eos_notes']['condensed_correction']!r}, "
            f"module={CONDENSED_CORR!r}"
        )

    def test_conv_tolerance_exact(self, cj_result):
        assert cj_result["eos_notes"]["conv_tolerance"] == CONV_TOLERANCE, (
            f"conv_tolerance mismatch: result={cj_result['eos_notes']['conv_tolerance']!r}, "
            f"module={CONV_TOLERANCE!r}"
        )

    def test_conc_threshold_canonical_value(self, cj_result):
        """Secondary guard against the module itself being silently edited."""
        assert cj_result["eos_notes"]["conc_threshold"] == pytest.approx(1e-25, rel=1e-9)

    def test_negligible_sum_canonical_value(self, cj_result):
        assert cj_result["eos_notes"]["negligible_sum"] == pytest.approx(1e-25, rel=1e-9)

    def test_condensed_correction_canonical_value(self, cj_result):
        assert cj_result["eos_notes"]["condensed_correction"] == pytest.approx(1e-20, rel=1e-9)

    def test_conv_tolerance_canonical_value(self, cj_result):
        assert cj_result["eos_notes"]["conv_tolerance"] == pytest.approx(1e-5, rel=1e-9)
