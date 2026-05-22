"""
Parametrised unit tests for JWL EOS database coverage.

Verifies that _resolve_jwl() returns a non-None result for every compound
added in task-152 (NQ/picrite, ADN, TMETN, BTTN, EGDN, HNS, DINA,
nitrocellulose, tetryzene) and task-158 (AP, HNF) as well as the full
set of name aliases, and that the returned dict contains all seven
required JWL keys.
"""

import os
import sys
import pytest

_SERVICE_ROOT = os.path.join(os.path.dirname(__file__), "..")
if _SERVICE_ROOT not in sys.path:
    sys.path.insert(0, _SERVICE_ROOT)

from app.services.detonation import _resolve_jwl, _resolve_kj  # noqa: E402

_REQUIRED_KEYS = {"A", "B", "R1", "R2", "omega", "E0", "rho0"}

# ---------------------------------------------------------------------------
# (lookup_name, human_description) pairs – every entry must resolve non-None
# ---------------------------------------------------------------------------
_LOOKUP_CASES = [
    # --- Already-present compounds (regression guard) ---
    ("rdx", "RDX canonical"),
    ("hmx", "HMX canonical"),
    ("tnt", "TNT canonical"),
    ("petn", "PETN canonical"),
    ("tatb", "TATB canonical"),
    ("cl-20", "CL-20 hyphen form"),
    ("cl20", "CL-20 no-hyphen form"),
    ("hniw", "CL-20 HNIW alias"),
    ("fox-7", "FOX-7 hyphen form"),
    ("fox7", "FOX-7 no-hyphen form"),
    ("dadne", "FOX-7 DADNE alias"),
    ("nto", "NTO canonical"),
    ("3-nitro-1,2,4-triazol-5-one", "NTO full IUPAC name"),
    ("composition b", "Composition B"),
    ("c4", "C4"),
    ("anfo", "ANFO"),
    ("ammonium nitrate", "Ammonium Nitrate full name"),
    ("an", "Ammonium Nitrate short alias"),
    ("lx-14", "LX-14"),
    ("pbx 9501", "PBX 9501"),
    ("pbx 9502", "PBX 9502"),
    ("octol", "Octol"),
    ("tetryl", "Tetryl"),
    ("dnan", "DNAN canonical"),
    ("dinitroanisole", "DNAN full name"),
    # --- NQ / nitroguanidine / picrite (task-152) ---
    ("nitroguanidine", "NQ full name (task-152 required)"),
    ("nq", "NQ short alias (task-152 required)"),
    ("picrite", "NQ picrite alias (task-152 required)"),
    # --- Nitroglycerin variants ---
    ("nitroglycerin", "NG full name"),
    ("nitroglycerine", "NG British spelling"),
    ("ng", "NG short alias"),
    # --- ADN (task-152) ---
    ("adn", "ADN short alias (task-152 required)"),
    ("ammonium dinitramide", "ADN full name (task-152 required)"),
    # --- Nitrate esters (task-152) ---
    ("egdn", "EGDN short alias (task-152 required)"),
    ("ethylene glycol dinitrate", "EGDN full name (task-152 required)"),
    ("tmetn", "TMETN short alias (task-152 required)"),
    ("metriol trinitrate", "TMETN metriol trinitrate alias (task-152 required)"),
    ("trimethylolethane trinitrate", "TMETN full name (task-152 required)"),
    ("bttn", "BTTN short alias (task-152 required)"),
    ("butanetriol trinitrate", "BTTN full name (task-152 required)"),
    ("dina", "DINA (task-152 required)"),
    # --- HNS (task-152) ---
    ("hns", "HNS short alias (task-152 required)"),
    ("hexanitrostilbene", "HNS full name (task-152 required)"),
    # --- Nitrocellulose (task-152) ---
    ("nitrocellulose", "NC full name (task-152 required)"),
    ("nc", "NC short alias (task-152 required)"),
    # --- Tetryzene (task-152) ---
    ("tetryzene", "Tetryzene (task-152 required)"),
    # --- AP / ammonium perchlorate (task-158) ---
    ("ammonium perchlorate", "AP full name (task-158 required)"),
    ("ap", "AP short alias (task-158 required)"),
    ("nh4clo4", "AP molecular formula alias (task-158 required)"),
    # --- HNF / hydrazinium nitroformate (task-158) ---
    ("hydrazinium nitroformate", "HNF full name (task-158 required)"),
    ("hnf", "HNF short alias (task-158 required)"),
    ("hydrazine nitroformate", "HNF alternate spelling (task-158 required)"),
]


@pytest.mark.parametrize("name,description", _LOOKUP_CASES)
def test_resolve_jwl_not_none(name: str, description: str) -> None:
    """_resolve_jwl() must return a non-None dict for every listed compound."""
    result = _resolve_jwl(name)
    assert result is not None, (
        f"_resolve_jwl({name!r}) returned None — {description} is missing "
        f"from _JWL_PARAMS"
    )


@pytest.mark.parametrize("name,description", _LOOKUP_CASES)
def test_resolve_jwl_has_required_keys(name: str, description: str) -> None:
    """Every returned JWL dict must contain all seven EOS parameters."""
    result = _resolve_jwl(name)
    if result is None:
        pytest.skip(f"{name!r} not in JWL DB — covered by test_resolve_jwl_not_none")
    missing = _REQUIRED_KEYS - result.keys()
    assert not missing, (
        f"_resolve_jwl({name!r}) is missing keys: {missing} — {description}"
    )


@pytest.mark.parametrize("name,description", _LOOKUP_CASES)
def test_resolve_jwl_physical_bounds(name: str, description: str) -> None:
    """Basic physical sanity checks on JWL parameter values."""
    result = _resolve_jwl(name)
    if result is None:
        pytest.skip(f"{name!r} not in JWL DB")
    assert result["A"] > 0, f"A must be positive for {name!r}"
    assert result["B"] > 0, f"B must be positive for {name!r}"
    assert 3.0 <= result["R1"] <= 7.0, f"R1 out of expected range for {name!r}"
    assert 0.5 <= result["R2"] <= 3.0, f"R2 out of expected range for {name!r}"
    assert 0.1 <= result["omega"] <= 0.8, f"omega out of expected range for {name!r}"
    assert result["E0"] > 0, f"E0 must be positive for {name!r}"
    assert 0.8 <= result["rho0"] <= 2.2, f"rho0 out of expected range for {name!r}"


class TestJwlCoverageSpecific:
    """Explicit non-parametrised tests as called out in task-152 spec."""

    def test_nitroguanidine_resolves(self) -> None:
        assert _resolve_jwl("nitroguanidine") is not None

    def test_adn_resolves(self) -> None:
        assert _resolve_jwl("adn") is not None

    def test_picrite_resolves(self) -> None:
        assert _resolve_jwl("picrite") is not None

    def test_egdn_resolves(self) -> None:
        assert _resolve_jwl("egdn") is not None

    def test_tmetn_resolves(self) -> None:
        assert _resolve_jwl("tmetn") is not None

    def test_bttn_resolves(self) -> None:
        assert _resolve_jwl("bttn") is not None

    def test_hns_resolves(self) -> None:
        assert _resolve_jwl("hns") is not None

    def test_dina_resolves(self) -> None:
        assert _resolve_jwl("dina") is not None

    def test_nitrocellulose_resolves(self) -> None:
        assert _resolve_jwl("nitrocellulose") is not None

    def test_nc_resolves(self) -> None:
        assert _resolve_jwl("nc") is not None

    def test_tetryzene_resolves(self) -> None:
        assert _resolve_jwl("tetryzene") is not None

    # --- AP / ammonium perchlorate (task-158) ---
    def test_ap_short_alias_resolves(self) -> None:
        assert _resolve_jwl("ap") is not None

    def test_ammonium_perchlorate_resolves(self) -> None:
        assert _resolve_jwl("ammonium perchlorate") is not None

    def test_ap_formula_alias_resolves(self) -> None:
        assert _resolve_jwl("nh4clo4") is not None

    def test_ap_physical_bounds(self) -> None:
        r = _resolve_jwl("ap")
        assert r is not None
        assert 1.8 <= r["rho0"] <= 2.1, "AP crystal density should be ~1.95 g/cm³"
        assert r["E0"] < 6.0, "AP E0 should be lower than typical secondary HE"

    # --- HNF / hydrazinium nitroformate (task-158) ---
    def test_hnf_short_alias_resolves(self) -> None:
        assert _resolve_jwl("hnf") is not None

    def test_hydrazinium_nitroformate_resolves(self) -> None:
        assert _resolve_jwl("hydrazinium nitroformate") is not None

    def test_hnf_alternate_spelling_resolves(self) -> None:
        assert _resolve_jwl("hydrazine nitroformate") is not None

    def test_hnf_physical_bounds(self) -> None:
        r = _resolve_jwl("hnf")
        assert r is not None
        assert 1.7 <= r["rho0"] <= 2.0, "HNF crystal density should be ~1.86 g/cm³"
        assert r["E0"] > 8.0, "HNF E0 should reflect high-performance oxidiser"

    def test_unknown_returns_none(self) -> None:
        assert _resolve_jwl("unobtainium") is None

    def test_case_insensitive_lookup(self) -> None:
        assert _resolve_jwl("ADN") is not None
        assert _resolve_jwl("NitrOcElluLose") is not None
        assert _resolve_jwl("EGDN") is not None
        assert _resolve_jwl("AP") is not None
        assert _resolve_jwl("HNF") is not None


class TestKJCoverageAP:
    """KJ parameter coverage tests for AP (task-173)."""

    _KJ_REQUIRED = {"N", "M", "Q", "rho_tmd"}

    def test_ap_canonical_resolves(self) -> None:
        assert _resolve_kj("ammonium perchlorate") is not None

    def test_ap_short_alias_resolves(self) -> None:
        assert _resolve_kj("ap") is not None

    def test_ap_formula_alias_resolves(self) -> None:
        assert _resolve_kj("nh4clo4") is not None

    def test_ap_kj_has_required_keys(self) -> None:
        result = _resolve_kj("ap")
        assert result is not None
        missing = self._KJ_REQUIRED - result.keys()
        assert not missing, f"AP KJ entry is missing keys: {missing}"

    def test_ap_kj_physical_bounds(self) -> None:
        r = _resolve_kj("ap")
        assert r is not None
        assert 0.020 <= r["N"] <= 0.040, "AP N (mol/g) should be ~0.0267"
        assert 18.0 <= r["M"] <= 28.0, "AP M (g/mol) should be ~22.6"
        assert 200.0 <= r["Q"] <= 600.0, "AP Q (cal/g) should be ~370"
        assert 1.80 <= r["rho_tmd"] <= 2.10, "AP crystal density should be ~1.95 g/cm³"

    def test_ap_kj_case_insensitive(self) -> None:
        assert _resolve_kj("AP") is not None
        assert _resolve_kj("Ammonium Perchlorate") is not None
        assert _resolve_kj("NH4CLO4") is not None
