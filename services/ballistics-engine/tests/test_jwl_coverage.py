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

from app.services.detonation import (  # noqa: E402
    _resolve_jwl,
    _resolve_kj,
    _AP_GRADE_ALIAS_NORMALIZED,
    _AP_CANONICAL_NORMALIZED,
    _RDX_GRADE_ALIAS_NORMALIZED,
    _RDX_CANONICAL_NORMALIZED,
    _HMX_GRADE_ALIAS_NORMALIZED,
    _HMX_CANONICAL_NORMALIZED,
    compute_cj,
)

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
    # --- AP particle-size / grade-name aliases (task-174) ---
    ("ap-2", "AP grade AP-2 (task-174 required)"),
    ("ap-200", "AP grade AP-200 (task-174 required)"),
    ("ap-400", "AP grade AP-400 (task-174 required)"),
    ("coarse ap", "AP coarse grade (task-174 required)"),
    ("fine ap", "AP fine grade (task-174 required)"),
    ("ultrafine ap", "AP ultrafine grade (task-174 required)"),
    ("ap class i", "AP Class I (task-174 required)"),
    ("ap class ii", "AP Class II (task-174 required)"),
    # --- RDX supplier trade names and MIL-spec (task-237) ---
    ("eurenco rdx", "Eurenco RDX generic trade name (task-237 required)"),
    ("eurenco rdx type i", "Eurenco RDX Type I coarse grade (task-237 required)"),
    ("eurenco rdx type ii", "Eurenco RDX Type II fine grade (task-237 required)"),
    ("dyno nobel rdx", "Dyno Nobel RDX generic trade name (task-237 required)"),
    ("dyno nobel rdx grade a", "Dyno Nobel RDX Grade A (task-237 required)"),
    ("general dynamics rdx", "General Dynamics RDX (task-237 required)"),
    ("mil-r-398", "MIL-R-398 US DoD RDX specification (task-237 required)"),
    ("class 1 rdx", "MIL-R-398 Class 1 RDX (task-237 required)"),
    ("class 2 rdx", "MIL-R-398 Class 2 RDX (task-237 required)"),
    ("class 5 rdx", "MIL-R-398 Class 5 RDX (task-237 required)"),
    # --- HMX supplier trade names and MIL-spec (task-237) ---
    ("eurenco hmx", "Eurenco HMX generic trade name (task-237 required)"),
    ("eurenco hmx type i", "Eurenco HMX Type I grade (task-237 required)"),
    ("eurenco hmx type ii", "Eurenco HMX Type II grade (task-237 required)"),
    ("dyno nobel hmx", "Dyno Nobel HMX generic trade name (task-237 required)"),
    ("general dynamics hmx", "General Dynamics HMX (task-237 required)"),
    ("mil-h-45444", "MIL-H-45444 US DoD HMX specification (task-237 required)"),
    # --- AP supplier trade names and MIL-spec (task-198) ---
    ("chemring ap", "Chemring AP generic trade name (task-198 required)"),
    ("chemring ap 2", "Chemring AP 2 µm grade (task-198 required)"),
    ("chemring ap 20", "Chemring AP 20 µm grade (task-198 required)"),
    ("chemring ap 90", "Chemring AP 90 µm grade (task-198 required)"),
    ("chemring ap 200", "Chemring AP 200 µm grade (task-198 required)"),
    ("chemring ap 400", "Chemring AP 400 µm grade (task-198 required)"),
    ("daicel ap", "Daicel AP generic trade name (task-198 required)"),
    ("daicel ap-s", "Daicel AP-S superfine grade (task-198 required)"),
    ("daicel fine ap", "Daicel Fine AP grade (task-198 required)"),
    ("kerox ap", "Kerox AP generic trade name (task-198 required)"),
    ("kerox 90", "Kerox 90 µm grade (task-198 required)"),
    ("kerox 200", "Kerox 200 µm grade (task-198 required)"),
    ("mil-p-13942", "MIL-P-13942 US DoD AP specification (task-198 required)"),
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


class TestAPGradeAliases:
    """JWL and KJ coverage for AP particle-size grade names (task-174)."""

    _GRADE_ALIASES = [
        "ap-2", "ap-200", "ap-400",
        "coarse ap", "fine ap", "ultrafine ap",
        "ap class i", "ap class ii",
    ]

    @pytest.mark.parametrize("grade", _GRADE_ALIASES)
    def test_grade_jwl_resolves(self, grade: str) -> None:
        assert _resolve_jwl(grade) is not None, (
            f"_resolve_jwl({grade!r}) returned None — grade alias missing from _JWL_PARAMS"
        )

    @pytest.mark.parametrize("grade", _GRADE_ALIASES)
    def test_grade_kj_resolves(self, grade: str) -> None:
        assert _resolve_kj(grade) is not None, (
            f"_resolve_kj({grade!r}) returned None — grade alias missing from _KJ_PARAMS"
        )

    @pytest.mark.parametrize("grade", _GRADE_ALIASES)
    def test_grade_jwl_rho0_matches_ap(self, grade: str) -> None:
        result = _resolve_jwl(grade)
        assert result is not None
        assert result["rho0"] == pytest.approx(1.950), (
            f"{grade!r}: rho0 should be 1.95 g/cm³ (all AP grades share the same crystal density)"
        )

    @pytest.mark.parametrize("grade", _GRADE_ALIASES)
    def test_grade_kj_rho_tmd_matches_ap(self, grade: str) -> None:
        result = _resolve_kj(grade)
        assert result is not None
        assert result["rho_tmd"] == pytest.approx(1.950), (
            f"{grade!r}: rho_tmd should be 1.95 g/cm³"
        )

    @pytest.mark.parametrize("grade", _GRADE_ALIASES)
    def test_grade_case_insensitive(self, grade: str) -> None:
        assert _resolve_jwl(grade.upper()) is not None, (
            f"_resolve_jwl({grade.upper()!r}) should resolve case-insensitively"
        )


class TestAPTradeNameAliases:
    """JWL and KJ coverage for AP supplier trade names and MIL-spec (task-198)."""

    _TRADE_ALIASES = [
        # Chemring grades
        "chemring ap",
        "chemring ap 2",
        "chemring ap 20",
        "chemring ap 90",
        "chemring ap 200",
        "chemring ap 400",
        # Daicel grades
        "daicel ap",
        "daicel ap-s",
        "daicel fine ap",
        # Kerox grades
        "kerox ap",
        "kerox 90",
        "kerox 200",
        # MIL-spec
        "mil-p-13942",
    ]

    @pytest.mark.parametrize("alias", _TRADE_ALIASES)
    def test_trade_name_jwl_resolves(self, alias: str) -> None:
        assert _resolve_jwl(alias) is not None, (
            f"_resolve_jwl({alias!r}) returned None — trade-name alias missing from _JWL_PARAMS"
        )

    @pytest.mark.parametrize("alias", _TRADE_ALIASES)
    def test_trade_name_kj_resolves(self, alias: str) -> None:
        assert _resolve_kj(alias) is not None, (
            f"_resolve_kj({alias!r}) returned None — trade-name alias missing from _KJ_PARAMS"
        )

    @pytest.mark.parametrize("alias", _TRADE_ALIASES)
    def test_trade_name_jwl_rho0_matches_ap(self, alias: str) -> None:
        result = _resolve_jwl(alias)
        assert result is not None
        assert result["rho0"] == pytest.approx(1.950), (
            f"{alias!r}: rho0 should be 1.95 g/cm³ (all AP grades share the same crystal density)"
        )

    @pytest.mark.parametrize("alias", _TRADE_ALIASES)
    def test_trade_name_kj_rho_tmd_matches_ap(self, alias: str) -> None:
        result = _resolve_kj(alias)
        assert result is not None
        assert result["rho_tmd"] == pytest.approx(1.950), (
            f"{alias!r}: rho_tmd should be 1.95 g/cm³"
        )

    @pytest.mark.parametrize("alias", _TRADE_ALIASES)
    def test_trade_name_case_insensitive(self, alias: str) -> None:
        assert _resolve_jwl(alias.upper()) is not None, (
            f"_resolve_jwl({alias.upper()!r}) should resolve case-insensitively"
        )


class TestRDXTradeNameAliases:
    """JWL and KJ coverage for RDX supplier trade names and MIL-spec (task-237)."""

    _RDX_ALIASES = [
        "eurenco rdx",
        "eurenco rdx type i",
        "eurenco rdx type ii",
        "dyno nobel rdx",
        "dyno nobel rdx grade a",
        "general dynamics rdx",
        "mil-r-398",
        "class 1 rdx",
        "class 2 rdx",
        "class 5 rdx",
    ]

    @pytest.mark.parametrize("alias", _RDX_ALIASES)
    def test_rdx_trade_name_jwl_resolves(self, alias: str) -> None:
        assert _resolve_jwl(alias) is not None, (
            f"_resolve_jwl({alias!r}) returned None — RDX trade-name alias missing from _JWL_PARAMS"
        )

    @pytest.mark.parametrize("alias", _RDX_ALIASES)
    def test_rdx_trade_name_kj_resolves(self, alias: str) -> None:
        assert _resolve_kj(alias) is not None, (
            f"_resolve_kj({alias!r}) returned None — RDX trade-name alias missing from _KJ_PARAMS"
        )

    @pytest.mark.parametrize("alias", _RDX_ALIASES)
    def test_rdx_trade_name_jwl_rho0_matches_rdx(self, alias: str) -> None:
        result = _resolve_jwl(alias)
        assert result is not None
        assert result["rho0"] == pytest.approx(1.770), (
            f"{alias!r}: rho0 should be 1.770 g/cm³ (all RDX grades share the same crystal density)"
        )

    @pytest.mark.parametrize("alias", _RDX_ALIASES)
    def test_rdx_trade_name_kj_rho_tmd_matches_rdx(self, alias: str) -> None:
        result = _resolve_kj(alias)
        assert result is not None
        assert result["rho_tmd"] == pytest.approx(1.806), (
            f"{alias!r}: rho_tmd should be 1.806 g/cm³"
        )

    @pytest.mark.parametrize("alias", _RDX_ALIASES)
    def test_rdx_trade_name_case_insensitive(self, alias: str) -> None:
        assert _resolve_jwl(alias.upper()) is not None, (
            f"_resolve_jwl({alias.upper()!r}) should resolve case-insensitively"
        )


class TestHMXTradeNameAliases:
    """JWL and KJ coverage for HMX supplier trade names and MIL-spec (task-237)."""

    _HMX_ALIASES = [
        "eurenco hmx",
        "eurenco hmx type i",
        "eurenco hmx type ii",
        "dyno nobel hmx",
        "general dynamics hmx",
        "mil-h-45444",
    ]

    @pytest.mark.parametrize("alias", _HMX_ALIASES)
    def test_hmx_trade_name_jwl_resolves(self, alias: str) -> None:
        assert _resolve_jwl(alias) is not None, (
            f"_resolve_jwl({alias!r}) returned None — HMX trade-name alias missing from _JWL_PARAMS"
        )

    @pytest.mark.parametrize("alias", _HMX_ALIASES)
    def test_hmx_trade_name_kj_resolves(self, alias: str) -> None:
        assert _resolve_kj(alias) is not None, (
            f"_resolve_kj({alias!r}) returned None — HMX trade-name alias missing from _KJ_PARAMS"
        )

    @pytest.mark.parametrize("alias", _HMX_ALIASES)
    def test_hmx_trade_name_jwl_rho0_matches_hmx(self, alias: str) -> None:
        result = _resolve_jwl(alias)
        assert result is not None
        assert result["rho0"] == pytest.approx(1.891), (
            f"{alias!r}: rho0 should be 1.891 g/cm³ (all HMX grades share the same crystal density)"
        )

    @pytest.mark.parametrize("alias", _HMX_ALIASES)
    def test_hmx_trade_name_kj_rho_tmd_matches_hmx(self, alias: str) -> None:
        result = _resolve_kj(alias)
        assert result is not None
        assert result["rho_tmd"] == pytest.approx(1.891), (
            f"{alias!r}: rho_tmd should be 1.891 g/cm³"
        )

    @pytest.mark.parametrize("alias", _HMX_ALIASES)
    def test_hmx_trade_name_case_insensitive(self, alias: str) -> None:
        assert _resolve_jwl(alias.upper()) is not None, (
            f"_resolve_jwl({alias.upper()!r}) should resolve case-insensitively"
        )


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


class TestKJCoverageGreenOxidisers:
    """KJ parameter coverage for ADN, HNF, and AN (task-195)."""

    _KJ_REQUIRED = {"N", "M", "Q", "rho_tmd"}

    # (lookup_name, full_description, expected_rho_tmd)
    _CASES = [
        ("ammonium dinitramide", "ADN full name",        1.812),
        ("adn",                  "ADN short alias",      1.812),
        ("hydrazinium nitroformate", "HNF full name",    1.860),
        ("hnf",                  "HNF short alias",      1.860),
        ("ammonium nitrate",     "AN full name",         1.725),
        ("an",                   "AN short alias",       1.725),
    ]

    @pytest.mark.parametrize("name,description,rho_tmd", _CASES)
    def test_resolves_not_none(self, name: str, description: str, rho_tmd: float) -> None:
        assert _resolve_kj(name) is not None, (
            f"_resolve_kj({name!r}) returned None — {description} missing from _KJ_PARAMS"
        )

    @pytest.mark.parametrize("name,description,rho_tmd", _CASES)
    def test_has_required_keys(self, name: str, description: str, rho_tmd: float) -> None:
        result = _resolve_kj(name)
        assert result is not None
        missing = self._KJ_REQUIRED - result.keys()
        assert not missing, f"_resolve_kj({name!r}) missing keys: {missing}"

    @pytest.mark.parametrize("name,description,rho_tmd", _CASES)
    def test_rho_tmd(self, name: str, description: str, rho_tmd: float) -> None:
        result = _resolve_kj(name)
        assert result is not None
        assert result["rho_tmd"] == pytest.approx(rho_tmd, rel=1e-3), (
            f"_resolve_kj({name!r}): rho_tmd expected ~{rho_tmd}"
        )

    @pytest.mark.parametrize("name,description,rho_tmd", _CASES)
    def test_case_insensitive(self, name: str, description: str, rho_tmd: float) -> None:
        assert _resolve_kj(name.upper()) is not None, (
            f"_resolve_kj({name.upper()!r}) should resolve case-insensitively"
        )

    def test_adn_kj_physical_bounds(self) -> None:
        r = _resolve_kj("adn")
        assert r is not None
        assert 0.030 <= r["N"] <= 0.040, "ADN N (mol/g) should be ~0.0345"
        assert 18.0 <= r["M"] <= 26.0,   "ADN M (g/mol) should be ~21.5"
        assert 600.0 <= r["Q"] <= 1200.0, "ADN Q (cal/g) should be ~900"
        assert 1.70 <= r["rho_tmd"] <= 1.95, "ADN crystal density should be ~1.812 g/cm³"

    def test_hnf_kj_physical_bounds(self) -> None:
        r = _resolve_kj("hnf")
        assert r is not None
        assert 0.030 <= r["N"] <= 0.045, "HNF N (mol/g) should be ~0.0360"
        assert 18.0 <= r["M"] <= 26.0,   "HNF M (g/mol) should be ~22.0"
        assert 800.0 <= r["Q"] <= 1600.0, "HNF Q (cal/g) should be ~1200"
        assert 1.75 <= r["rho_tmd"] <= 2.00, "HNF crystal density should be ~1.860 g/cm³"

    def test_an_kj_physical_bounds(self) -> None:
        r = _resolve_kj("an")
        assert r is not None
        assert 0.015 <= r["N"] <= 0.035, "AN N (mol/g) should be ~0.025"
        assert 18.0 <= r["M"] <= 28.0,   "AN M (g/mol) should be ~22.4"
        assert 100.0 <= r["Q"] <= 600.0, "AN Q (cal/g) should be ~350"
        assert 1.60 <= r["rho_tmd"] <= 1.85, "AN crystal density should be ~1.725 g/cm³"


class TestKJCoverageBinders:
    """KJ parameter coverage for energetic and fuel binders (task-233).

    GAP is an energetic binder with literature-backed K-J values.
    PBAN and HTPB are fuel/inert binders with conservative baseline values.
    """

    _KJ_REQUIRED = {"N", "M", "Q", "rho_tmd"}

    # (lookup_name, full_description, expected_rho_tmd)
    _CASES = [
        ("glycidyl azide polymer", "GAP full name",         1.300),
        ("gap",                    "GAP short alias",       1.300),
        ("polybutadiene acrylic acid acrylonitrile", "PBAN full name", 0.930),
        ("pban",                   "PBAN short alias",      0.930),
        ("hydroxy-terminated polybutadiene", "HTPB full name", 0.920),
        ("htpb",                   "HTPB short alias",      0.920),
    ]

    @pytest.mark.parametrize("name,description,rho_tmd", _CASES)
    def test_resolves_not_none(self, name: str, description: str, rho_tmd: float) -> None:
        assert _resolve_kj(name) is not None, (
            f"_resolve_kj({name!r}) returned None — {description} missing from _KJ_PARAMS"
        )

    @pytest.mark.parametrize("name,description,rho_tmd", _CASES)
    def test_has_required_keys(self, name: str, description: str, rho_tmd: float) -> None:
        result = _resolve_kj(name)
        assert result is not None
        missing = self._KJ_REQUIRED - result.keys()
        assert not missing, f"_resolve_kj({name!r}) missing keys: {missing}"

    @pytest.mark.parametrize("name,description,rho_tmd", _CASES)
    def test_rho_tmd(self, name: str, description: str, rho_tmd: float) -> None:
        result = _resolve_kj(name)
        assert result is not None
        assert result["rho_tmd"] == pytest.approx(rho_tmd, rel=1e-3), (
            f"_resolve_kj({name!r}): rho_tmd expected ~{rho_tmd}"
        )

    @pytest.mark.parametrize("name,description,rho_tmd", _CASES)
    def test_case_insensitive(self, name: str, description: str, rho_tmd: float) -> None:
        assert _resolve_kj(name.upper()) is not None, (
            f"_resolve_kj({name.upper()!r}) should resolve case-insensitively"
        )

    def test_gap_kj_physical_bounds(self) -> None:
        r = _resolve_kj("gap")
        assert r is not None
        assert 0.030 <= r["N"] <= 0.050, "GAP N (mol/g) should be ~0.0388 (azide gas yield)"
        assert 18.0 <= r["M"] <= 24.0,   "GAP M (g/mol) should be ~20.5 (N2-rich products)"
        assert 300.0 <= r["Q"] <= 700.0, "GAP Q (cal/g) should be ~490 (azide decomp)"
        assert 1.15 <= r["rho_tmd"] <= 1.50, "GAP density should be ~1.30 g/cm³"

    def test_pban_kj_physical_bounds(self) -> None:
        r = _resolve_kj("pban")
        assert r is not None
        assert 0.008 <= r["N"] <= 0.020, "PBAN N (mol/g) should be low (~0.012)"
        assert 22.0 <= r["M"] <= 30.0,   "PBAN M (g/mol) should be ~26.5"
        assert 50.0  <= r["Q"] <= 400.0, "PBAN Q (cal/g) should be low (~220)"
        assert 0.85  <= r["rho_tmd"] <= 1.00, "PBAN density should be ~0.93 g/cm³"

    def test_htpb_kj_physical_bounds(self) -> None:
        r = _resolve_kj("htpb")
        assert r is not None
        assert 0.005 <= r["N"] <= 0.018, "HTPB N (mol/g) should be low (~0.010)"
        assert 22.0 <= r["M"] <= 30.0,   "HTPB M (g/mol) should be ~27.0"
        assert 50.0  <= r["Q"] <= 300.0, "HTPB Q (cal/g) inert baseline should be low (~150)"
        assert 0.85  <= r["rho_tmd"] <= 1.00, "HTPB density should be ~0.92 g/cm³"

    def test_gap_higher_q_than_htpb(self) -> None:
        """GAP must have higher Q than inert HTPB — energetic vs inert binder."""
        gap = _resolve_kj("gap")
        htpb = _resolve_kj("htpb")
        assert gap is not None and htpb is not None
        assert gap["Q"] > htpb["Q"], (
            f"GAP Q ({gap['Q']}) must exceed HTPB Q ({htpb['Q']}) — energetic vs inert binder"
        )

    def test_gap_higher_n_than_htpb(self) -> None:
        """GAP azide groups produce more moles of gas per gram than hydrocarbon HTPB."""
        gap = _resolve_kj("gap")
        htpb = _resolve_kj("htpb")
        assert gap is not None and htpb is not None
        assert gap["N"] > htpb["N"], (
            f"GAP N ({gap['N']}) must exceed HTPB N ({htpb['N']}) — azide vs hydrocarbon"
        )


# ---------------------------------------------------------------------------
# AP grade-alias detection tests (task-199)
# ---------------------------------------------------------------------------

class TestAPGradeAliasDetection:
    """Tests for _AP_GRADE_ALIAS_NORMALIZED and compute_cj grade-alias notes."""

    # Grade aliases that must appear in the set
    _ALIAS_CASES = [
        "ap2",         # "ap-2" normalised
        "ap200",       # "ap-200" normalised
        "ap400",       # "ap-400" normalised
        "coarseap",    # "coarse ap" normalised
        "fineap",      # "fine ap" normalised
        "ultrafineap", # "ultrafine ap" normalised
        "apclassi",    # "ap class i" normalised
        "apclassii",   # "ap class ii" normalised
    ]

    # Canonical keys must NOT appear in the alias set
    _CANONICAL_CASES = [
        "ap",
        "ammoniumperchlorate",
        "nh4clo4",
    ]

    @pytest.mark.parametrize("norm_key", _ALIAS_CASES)
    def test_grade_alias_in_set(self, norm_key: str) -> None:
        assert norm_key in _AP_GRADE_ALIAS_NORMALIZED, (
            f"Expected '{norm_key}' to be in _AP_GRADE_ALIAS_NORMALIZED"
        )

    @pytest.mark.parametrize("norm_key", _CANONICAL_CASES)
    def test_canonical_not_in_alias_set(self, norm_key: str) -> None:
        assert norm_key not in _AP_GRADE_ALIAS_NORMALIZED, (
            f"Canonical key '{norm_key}' must not appear in _AP_GRADE_ALIAS_NORMALIZED"
        )

    @pytest.mark.parametrize("norm_key", _CANONICAL_CASES)
    def test_canonical_in_canonical_set(self, norm_key: str) -> None:
        assert norm_key in _AP_CANONICAL_NORMALIZED, (
            f"'{norm_key}' must be in _AP_CANONICAL_NORMALIZED"
        )

    # -------------------------------------------------------------------------
    # compute_cj note generation
    # -------------------------------------------------------------------------

    def _make_blend(self, ap_name: str) -> list[dict]:
        """Minimal RDX/AP blend using the given AP ingredient name."""
        return [
            {"component": "rdx",    "role": "high_energy_filler", "mass_fraction": 0.70},
            {"component": ap_name,  "role": "oxidiser",           "mass_fraction": 0.30},
        ]

    @pytest.mark.parametrize("alias_name", [
        "AP-200", "AP-400", "coarse AP", "fine AP", "ultrafine AP",
        "AP class I", "AP class II", "AP-2",
    ])
    def test_grade_alias_triggers_note(self, alias_name: str) -> None:
        result = compute_cj(self._make_blend(alias_name))
        assert result is not None, "compute_cj should return a result for RDX blend"
        notes = result.get("notes") or ""
        assert "AP grade alias detected" in notes, (
            f"Expected 'AP grade alias detected' note for ingredient '{alias_name}'; "
            f"got notes: {notes!r}"
        )
        assert alias_name in notes, (
            f"Note should include the alias name '{alias_name}'; got: {notes!r}"
        )

    def test_canonical_ap_no_grade_note(self) -> None:
        """Canonical 'ap' key must not trigger the grade-alias warning."""
        result = compute_cj(self._make_blend("ap"))
        assert result is not None
        notes = result.get("notes") or ""
        assert "AP grade alias" not in notes, (
            f"Canonical 'ap' must not trigger grade-alias note; got: {notes!r}"
        )

    def test_ammonium_perchlorate_no_grade_note(self) -> None:
        """Full name 'ammonium perchlorate' must not trigger the grade-alias warning."""
        result = compute_cj(self._make_blend("ammonium perchlorate"))
        assert result is not None
        notes = result.get("notes") or ""
        assert "AP grade alias" not in notes, (
            f"Canonical full name must not trigger grade-alias note; got: {notes!r}"
        )


# ---------------------------------------------------------------------------
# RDX grade-alias detection tests (task-239)
# ---------------------------------------------------------------------------

class TestRDXGradeAliasDetection:
    """Tests for _RDX_GRADE_ALIAS_NORMALIZED and compute_cj grade-alias notes."""

    # Normalised grade alias keys that must appear in the set
    _ALIAS_CASES = [
        "rdxclassi",    # "rdx class i"
        "rdxclassii",   # "rdx class ii"
        "rdxclassiii",  # "rdx class iii"
        "rdxclassiv",   # "rdx class iv"
        "rdxclassv",    # "rdx class v"
        "coarserdx",    # "coarse rdx"
        "finerdx",      # "fine rdx"
    ]

    # Canonical keys must NOT appear in the alias set
    _CANONICAL_CASES = [
        "rdx",
    ]

    @pytest.mark.parametrize("norm_key", _ALIAS_CASES)
    def test_grade_alias_in_set(self, norm_key: str) -> None:
        assert norm_key in _RDX_GRADE_ALIAS_NORMALIZED, (
            f"Expected '{norm_key}' to be in _RDX_GRADE_ALIAS_NORMALIZED"
        )

    @pytest.mark.parametrize("norm_key", _CANONICAL_CASES)
    def test_canonical_not_in_alias_set(self, norm_key: str) -> None:
        assert norm_key not in _RDX_GRADE_ALIAS_NORMALIZED, (
            f"Canonical key '{norm_key}' must not appear in _RDX_GRADE_ALIAS_NORMALIZED"
        )

    @pytest.mark.parametrize("norm_key", _CANONICAL_CASES)
    def test_canonical_in_canonical_set(self, norm_key: str) -> None:
        assert norm_key in _RDX_CANONICAL_NORMALIZED, (
            f"'{norm_key}' must be in _RDX_CANONICAL_NORMALIZED"
        )

    def _make_blend(self, rdx_name: str) -> list[dict]:
        """Minimal HMX/RDX blend using the given RDX ingredient name."""
        return [
            {"component": "hmx",     "role": "high_energy_filler", "mass_fraction": 0.70},
            {"component": rdx_name,  "role": "high_energy_filler", "mass_fraction": 0.30},
        ]

    @pytest.mark.parametrize("alias_name", [
        "RDX class I", "RDX class II", "RDX class III", "RDX class IV", "RDX class V",
        "coarse RDX", "fine RDX",
    ])
    def test_grade_alias_triggers_note(self, alias_name: str) -> None:
        result = compute_cj(self._make_blend(alias_name))
        assert result is not None, "compute_cj should return a result for HMX/RDX blend"
        notes = result.get("notes") or ""
        assert "RDX grade alias detected" in notes, (
            f"Expected 'RDX grade alias detected' note for ingredient '{alias_name}'; "
            f"got notes: {notes!r}"
        )
        assert alias_name in notes, (
            f"Note should include the alias name '{alias_name}'; got: {notes!r}"
        )

    def test_canonical_rdx_no_grade_note(self) -> None:
        """Canonical 'rdx' key must not trigger the grade-alias warning."""
        result = compute_cj(self._make_blend("rdx"))
        assert result is not None
        notes = result.get("notes") or ""
        assert "RDX grade alias" not in notes, (
            f"Canonical 'rdx' must not trigger grade-alias note; got: {notes!r}"
        )


# ---------------------------------------------------------------------------
# HMX grade-alias detection tests (task-239)
# ---------------------------------------------------------------------------

class TestHMXGradeAliasDetection:
    """Tests for _HMX_GRADE_ALIAS_NORMALIZED and compute_cj grade-alias notes."""

    # Normalised grade alias keys that must appear in the set
    _ALIAS_CASES = [
        "hmxclassa",    # "hmx class a"
        "hmxclassb",    # "hmx class b"
        "hmxclassc",    # "hmx class c"
        "hmxclassd",    # "hmx class d"
        "coarsehmx",    # "coarse hmx"
        "finehmx",      # "fine hmx"
    ]

    # Canonical keys must NOT appear in the alias set
    _CANONICAL_CASES = [
        "hmx",
    ]

    @pytest.mark.parametrize("norm_key", _ALIAS_CASES)
    def test_grade_alias_in_set(self, norm_key: str) -> None:
        assert norm_key in _HMX_GRADE_ALIAS_NORMALIZED, (
            f"Expected '{norm_key}' to be in _HMX_GRADE_ALIAS_NORMALIZED"
        )

    @pytest.mark.parametrize("norm_key", _CANONICAL_CASES)
    def test_canonical_not_in_alias_set(self, norm_key: str) -> None:
        assert norm_key not in _HMX_GRADE_ALIAS_NORMALIZED, (
            f"Canonical key '{norm_key}' must not appear in _HMX_GRADE_ALIAS_NORMALIZED"
        )

    @pytest.mark.parametrize("norm_key", _CANONICAL_CASES)
    def test_canonical_in_canonical_set(self, norm_key: str) -> None:
        assert norm_key in _HMX_CANONICAL_NORMALIZED, (
            f"'{norm_key}' must be in _HMX_CANONICAL_NORMALIZED"
        )

    def _make_blend(self, hmx_name: str) -> list[dict]:
        """Minimal RDX/HMX blend using the given HMX ingredient name."""
        return [
            {"component": "rdx",     "role": "high_energy_filler", "mass_fraction": 0.70},
            {"component": hmx_name,  "role": "high_energy_filler", "mass_fraction": 0.30},
        ]

    @pytest.mark.parametrize("alias_name", [
        "HMX class A", "HMX class B", "HMX class C", "HMX class D",
        "coarse HMX", "fine HMX",
    ])
    def test_grade_alias_triggers_note(self, alias_name: str) -> None:
        result = compute_cj(self._make_blend(alias_name))
        assert result is not None, "compute_cj should return a result for RDX/HMX blend"
        notes = result.get("notes") or ""
        assert "HMX grade alias detected" in notes, (
            f"Expected 'HMX grade alias detected' note for ingredient '{alias_name}'; "
            f"got notes: {notes!r}"
        )
        assert alias_name in notes, (
            f"Note should include the alias name '{alias_name}'; got: {notes!r}"
        )

    def test_canonical_hmx_no_grade_note(self) -> None:
        """Canonical 'hmx' key must not trigger the grade-alias warning."""
        result = compute_cj(self._make_blend("hmx"))
        assert result is not None
        notes = result.get("notes") or ""
        assert "HMX grade alias" not in notes, (
            f"Canonical 'hmx' must not trigger grade-alias note; got: {notes!r}"
        )
