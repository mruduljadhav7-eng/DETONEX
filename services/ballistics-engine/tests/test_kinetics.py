"""
Dedicated unit tests for the kinetics module (app/services/kinetics.py).

Covers:
  1. COMPONENT_KINETICS database integrity — all entries have valid numeric
     fields within physically plausible ranges.
  2. KINETICS_NAME_MAP completeness — every alias resolves to a key that
     exists in COMPONENT_KINETICS.
  3. _resolve_key() helper — canonical names, aliases, and dash/underscore
     variants all resolve correctly.
  4. critical_temp_c() pure function — known values, edge cases, and
     monotonicity.
  5. estimate_blend_kinetics() — n_components_matched vs n_components_total
     for canonical LOVA, LP-DB (double-base), composite, and mixed-inert
     formulations; field presence and plausibility checks.
"""

from __future__ import annotations

import math
import pytest

from app.services.kinetics import (
    COMPONENT_KINETICS,
    KINETICS_NAME_MAP,
    critical_temp_c,
    estimate_blend_kinetics,
    _resolve_key,
)

# ── 1. COMPONENT_KINETICS database integrity ────────────────────────────────


class TestComponentKineticsIntegrity:
    """Every entry in COMPONENT_KINETICS must have valid, physically
    plausible numeric fields."""

    @pytest.mark.parametrize("key", list(COMPONENT_KINETICS.keys()))
    def test_ea_kj_mol_positive(self, key: str) -> None:
        """Activation energy must be strictly positive (no spontaneous reaction)."""
        ea = COMPONENT_KINETICS[key]["Ea_kJ_mol"]
        assert isinstance(ea, (int, float)), f"{key}: Ea_kJ_mol is not numeric"
        assert ea > 0, f"{key}: Ea_kJ_mol={ea} is not > 0"

    @pytest.mark.parametrize("key", list(COMPONENT_KINETICS.keys()))
    def test_ea_kj_mol_plausible_range(self, key: str) -> None:
        """Energetic-material Ea values in literature span ~100–500 kJ/mol."""
        ea = COMPONENT_KINETICS[key]["Ea_kJ_mol"]
        assert 80 <= ea <= 600, f"{key}: Ea_kJ_mol={ea} is outside plausible 80–600 kJ/mol range"

    @pytest.mark.parametrize("key", list(COMPONENT_KINETICS.keys()))
    def test_ln_a_s_finite(self, key: str) -> None:
        """ln(A) must be a finite float."""
        ln_a = COMPONENT_KINETICS[key]["ln_A_s"]
        assert isinstance(ln_a, (int, float)), f"{key}: ln_A_s is not numeric"
        assert math.isfinite(ln_a), f"{key}: ln_A_s={ln_a} is not finite"

    @pytest.mark.parametrize("key", list(COMPONENT_KINETICS.keys()))
    def test_ln_a_s_positive(self, key: str) -> None:
        """A > 1 s⁻¹ for all entries, so ln(A) must be positive."""
        ln_a = COMPONENT_KINETICS[key]["ln_A_s"]
        assert ln_a > 0, f"{key}: ln_A_s={ln_a} implies A < 1 s⁻¹ (physically implausible)"

    @pytest.mark.parametrize("key", list(COMPONENT_KINETICS.keys()))
    def test_dsc_onset_c_plausible(self, key: str) -> None:
        """DSC onset should be between 50 °C and 700 °C for energetic materials."""
        dsc = COMPONENT_KINETICS[key]["dsc_onset_c"]
        assert isinstance(dsc, (int, float)), f"{key}: dsc_onset_c is not numeric"
        assert 50 <= dsc <= 700, f"{key}: dsc_onset_c={dsc} is outside plausible 50–700 °C range"

    @pytest.mark.parametrize("key", list(COMPONENT_KINETICS.keys()))
    def test_dh_decomp_j_g_finite(self, key: str) -> None:
        """Heat of decomposition must be finite (can be zero for inert-like fillers)."""
        dh = COMPONENT_KINETICS[key]["dH_decomp_J_g"]
        assert isinstance(dh, (int, float)), f"{key}: dH_decomp_J_g is not numeric"
        assert math.isfinite(dh), f"{key}: dH_decomp_J_g={dh} is not finite"

    @pytest.mark.parametrize("key", list(COMPONENT_KINETICS.keys()))
    def test_label_present(self, key: str) -> None:
        """Each entry must have a non-empty label string."""
        label = COMPONENT_KINETICS[key].get("label", "")
        assert isinstance(label, str) and len(label) > 0, f"{key}: label is missing or empty"

    def test_minimum_entry_count(self) -> None:
        """Database must have at least 22 entries (task spec requirement)."""
        assert len(COMPONENT_KINETICS) >= 22, (
            f"COMPONENT_KINETICS has only {len(COMPONENT_KINETICS)} entries; expected >= 22"
        )

    def test_known_entries_present(self) -> None:
        """Spot-check that all publicly documented components are present."""
        required = {
            "rdx", "hmx", "nc", "ng", "ap", "htpb", "tnt", "petn",
            "adn", "dpa", "tatb", "cl20", "dina", "al", "kno3", "gap",
            "nq", "tmetn", "bttn", "tegdn", "ec", "mc",
            "degdn", "bu_nena",
        }
        missing = required - set(COMPONENT_KINETICS.keys())
        assert not missing, f"Missing COMPONENT_KINETICS entries: {missing}"


# ── 2. KINETICS_NAME_MAP completeness ───────────────────────────────────────


class TestKineticsNameMapCompleteness:
    """Every alias in KINETICS_NAME_MAP must resolve to a valid
    COMPONENT_KINETICS key."""

    @pytest.mark.parametrize("alias", list(KINETICS_NAME_MAP.keys()))
    def test_alias_resolves_to_valid_key(self, alias: str) -> None:
        mapped = KINETICS_NAME_MAP[alias]
        assert mapped in COMPONENT_KINETICS, (
            f"Alias '{alias}' → '{mapped}' but '{mapped}' is not in COMPONENT_KINETICS"
        )

    def test_canonical_keys_are_self_mapped(self) -> None:
        """Each COMPONENT_KINETICS key must map to itself in KINETICS_NAME_MAP."""
        for key in COMPONENT_KINETICS:
            if key in KINETICS_NAME_MAP:
                assert KINETICS_NAME_MAP[key] == key, (
                    f"KINETICS_NAME_MAP['{key}'] = '{KINETICS_NAME_MAP[key]}' (expected '{key}')"
                )


# ── 3. _resolve_key() helper ─────────────────────────────────────────────────


class TestResolveKey:
    """_resolve_key() should handle canonical names, aliases, dash/underscore
    variants, and unknown names gracefully."""

    @pytest.mark.parametrize("name,expected_key", [
        ("rdx",                      "rdx"),
        ("RDX",                      "rdx"),
        ("cyclonite",                "rdx"),
        ("hmx",                      "hmx"),
        ("HMX",                      "hmx"),
        ("octogen",                  "hmx"),
        ("nc",                       "nc"),
        ("nitrocellulose",           "nc"),
        ("ng",                       "ng"),
        ("nitroglycerin",            "ng"),
        ("nitroglycerine",           "ng"),
        ("ap",                       "ap"),
        ("ammonium perchlorate",     "ap"),
        ("htpb",                     "htpb"),
        ("tnt",                      "tnt"),
        ("2,4,6-trinitrotoluene",    "tnt"),
        ("petn",                     "petn"),
        ("adn",                      "adn"),
        ("ammonium dinitramide",     "adn"),
        ("dpa",                      "dpa"),
        ("diphenylamine",            "dpa"),
        ("tatb",                     "tatb"),
        ("cl-20",                    "cl20"),
        ("cl20",                     "cl20"),
        ("hniw",                     "cl20"),
        ("dina",                     "dina"),
        ("al",                       "al"),
        ("aluminium",                "al"),
        ("aluminum",                 "al"),
        ("kno3",                     "kno3"),
        ("potassium nitrate",        "kno3"),
        ("gap",                      "gap"),
        ("nq",                       "nq"),
        ("nitroguanidine",           "nq"),
        ("tmetn",                    "tmetn"),
        ("bttn",                     "bttn"),
        ("tegdn",                    "tegdn"),
        ("ec",                       "ec"),
        ("ethyl centralite",         "ec"),
        ("mc",                       "mc"),
        ("methyl centralite",        "mc"),
        # DEGDN
        ("degdn",                                  "degdn"),
        ("diethyleneglycol dinitrate",             "degdn"),
        ("diethylene glycol dinitrate",            "degdn"),
        # Bu-NENA
        ("bu_nena",                                "bu_nena"),
        ("bu-nena",                                "bu_nena"),
        ("bunena",                                 "bu_nena"),
        ("butyl-nena",                             "bu_nena"),
        ("butyl nena",                             "bu_nena"),
        ("butyl nitratoethylnitramine",            "bu_nena"),
    ])
    def test_known_aliases(self, name: str, expected_key: str) -> None:
        result = _resolve_key(name)
        assert result == expected_key, (
            f"_resolve_key('{name}') = '{result}', expected '{expected_key}'"
        )

    def test_unknown_name_returns_none(self) -> None:
        assert _resolve_key("unobtainium") is None

    def test_empty_string_returns_none(self) -> None:
        assert _resolve_key("") is None

    def test_dash_normalisation(self) -> None:
        """'cl-20' should resolve identically to 'cl20'."""
        assert _resolve_key("cl-20") == _resolve_key("cl20") == "cl20"


# ── 4. critical_temp_c() pure function ──────────────────────────────────────


_R = 8.314472  # J/(mol·K) — same as kinetics.py


class TestCriticalTempC:
    """Verify the analytical inversion of the Arrhenius equation."""

    def test_returns_float_for_valid_inputs(self) -> None:
        result = critical_temp_c(180.0, 34.5, 30 * 86400)
        assert isinstance(result, float)
        assert math.isfinite(result)

    def test_known_value_rdx_30_days(self) -> None:
        """RDX at 30-day threshold: T_c = Ea_J / (R * (ln_A + ln(threshold_s))) - 273.15."""
        ea_kj = COMPONENT_KINETICS["rdx"]["Ea_kJ_mol"]   # 197.0
        ln_a  = COMPONENT_KINETICS["rdx"]["ln_A_s"]       # 42.6
        threshold_s = 30 * 86400
        expected = (ea_kj * 1000.0) / (_R * (ln_a + math.log(threshold_s))) - 273.15
        result = critical_temp_c(ea_kj, ln_a, threshold_s)
        assert result is not None
        assert abs(result - expected) < 1e-6, f"Expected {expected:.4f}, got {result:.4f}"

    def test_longer_threshold_gives_lower_critical_temp(self) -> None:
        """A stricter (longer) threshold should yield a lower critical temperature."""
        ea_kj = COMPONENT_KINETICS["nc"]["Ea_kJ_mol"]
        ln_a  = COMPONENT_KINETICS["nc"]["ln_A_s"]
        t30  = critical_temp_c(ea_kj, ln_a, 30 * 86400)
        t180 = critical_temp_c(ea_kj, ln_a, 180 * 86400)
        assert t30 is not None and t180 is not None
        assert t30 > t180, (
            f"Expected 30-day threshold ({t30:.1f}°C) > 180-day threshold ({t180:.1f}°C)"
        )

    def test_returns_none_for_zero_threshold(self) -> None:
        assert critical_temp_c(180.0, 34.5, 0.0) is None

    def test_returns_none_for_negative_threshold(self) -> None:
        assert critical_temp_c(180.0, 34.5, -1.0) is None

    def test_temperature_in_realistic_range(self) -> None:
        """For typical energetic materials at 30-day threshold,
        the critical temperature should fall between −100 °C and 500 °C.
        The upper bound is 500 °C to accommodate refractory/metallic fillers
        (e.g. Al, Ea = 460 kJ/mol) whose oxide-shell kinetics produce a much
        higher critical temperature than organic energetics."""
        for key, data in COMPONENT_KINETICS.items():
            tc = critical_temp_c(data["Ea_kJ_mol"], data["ln_A_s"], 30 * 86400)
            if tc is not None:
                assert -100 <= tc <= 500, (
                    f"{key}: critical_temp_c (30 days) = {tc:.1f} °C, outside −100…500 °C"
                )

    def test_monotonically_decreasing_with_threshold(self) -> None:
        """Critical temperature must decrease strictly as threshold grows."""
        ea_kj = COMPONENT_KINETICS["ng"]["Ea_kJ_mol"]
        ln_a  = COMPONENT_KINETICS["ng"]["ln_A_s"]
        thresholds_days = [7, 14, 30, 60, 90, 180]
        temps = [critical_temp_c(ea_kj, ln_a, d * 86400) for d in thresholds_days]
        assert all(t is not None for t in temps)
        for i in range(len(temps) - 1):
            assert temps[i] > temps[i + 1], (  # type: ignore[operator]
                f"Non-monotonic: T({thresholds_days[i]}d)={temps[i]:.2f} "
                f"<= T({thresholds_days[i+1]}d)={temps[i+1]:.2f}"
            )


# ── 5. estimate_blend_kinetics() — canonical formulations ───────────────────


def _make_comp(name: str, frac: float) -> dict:
    return {"component": name, "role": "oxidiser", "mass_fraction": frac}


class TestEstimateBlendKineticsCoverage:
    """For well-known formulation families every component should be matched."""

    def test_lova_all_matched(self) -> None:
        """LOVA (Low Vulnerability Ammunition): NQ/RDX/NC binder."""
        comps = [
            _make_comp("nitroguanidine",   0.55),
            _make_comp("rdx",              0.25),
            _make_comp("nitrocellulose",   0.20),
        ]
        result = estimate_blend_kinetics(comps)
        assert result["n_components_matched"] == result["n_components_total"] == 3, (
            f"LOVA: {result['n_components_matched']}/{result['n_components_total']} matched"
        )

    def test_lp_double_base_all_matched(self) -> None:
        """LP-DB (double-base propellant): NC + NG."""
        comps = [
            _make_comp("nitrocellulose", 0.60),
            _make_comp("nitroglycerin",  0.40),
        ]
        result = estimate_blend_kinetics(comps)
        assert result["n_components_matched"] == result["n_components_total"] == 2, (
            f"LP-DB: {result['n_components_matched']}/{result['n_components_total']} matched"
        )

    def test_composite_propellant_all_matched(self) -> None:
        """Standard composite: AP oxidiser + HTPB binder + Al fuel."""
        comps = [
            _make_comp("ammonium perchlorate",             0.68),
            _make_comp("hydroxyl-terminated polybutadiene", 0.18),
            _make_comp("aluminium",                        0.14),
        ]
        result = estimate_blend_kinetics(comps)
        assert result["n_components_matched"] == result["n_components_total"] == 3, (
            f"Composite: {result['n_components_matched']}/{result['n_components_total']} matched"
        )

    def test_rdx_ap_htpb_all_matched(self) -> None:
        """RDX-based composite: RDX + AP + HTPB."""
        comps = [
            _make_comp("rdx",  0.30),
            _make_comp("ap",   0.50),
            _make_comp("htpb", 0.20),
        ]
        result = estimate_blend_kinetics(comps)
        assert result["n_components_matched"] == result["n_components_total"] == 3

    def test_triple_base_all_matched(self) -> None:
        """Triple-base (NC + NG + NQ)."""
        comps = [
            _make_comp("nitrocellulose", 0.50),
            _make_comp("nitroglycerin",  0.25),
            _make_comp("nitroguanidine", 0.25),
        ]
        result = estimate_blend_kinetics(comps)
        assert result["n_components_matched"] == result["n_components_total"] == 3


class TestEstimateBlendKineticsOutputFields:
    """Verify that output fields are present and physically plausible for
    a canonical composite formulation."""

    @pytest.fixture(scope="class")
    def composite_result(self):
        comps = [
            _make_comp("ap",   0.70),
            _make_comp("htpb", 0.15),
            _make_comp("al",   0.15),
        ]
        return estimate_blend_kinetics(comps)

    def test_ea_kj_mol_present_and_positive(self, composite_result) -> None:
        assert composite_result["ea_kj_mol"] is not None
        assert composite_result["ea_kj_mol"] > 0

    def test_ln_a_s_present_and_positive(self, composite_result) -> None:
        assert composite_result["ln_a_s"] is not None
        assert composite_result["ln_a_s"] > 0

    def test_dsc_onset_c_present(self, composite_result) -> None:
        assert composite_result["dsc_onset_c"] is not None
        assert 50 <= composite_result["dsc_onset_c"] <= 700

    def test_critical_storage_temp_c_present(self, composite_result) -> None:
        assert composite_result["critical_storage_temp_c"] is not None

    def test_time_to_onset_has_three_rows(self, composite_result) -> None:
        assert len(composite_result["time_to_onset"]) == 3

    def test_time_to_onset_temps_ascending(self, composite_result) -> None:
        temps = [r["temp_c"] for r in composite_result["time_to_onset"]]
        assert temps == sorted(temps)

    def test_time_to_onset_duration_s_decreasing(self, composite_result) -> None:
        """Higher temperature → shorter time constant."""
        durations = [r["duration_s"] for r in composite_result["time_to_onset"]]
        assert all(
            durations[i] >= durations[i + 1] for i in range(len(durations) - 1)
        ), f"Time constants not decreasing: {durations}"

    def test_controlling_component_present(self, composite_result) -> None:
        assert composite_result["controlling_component"] is not None
        assert len(composite_result["controlling_component"]) > 0

    def test_n_components_matched_equals_total(self, composite_result) -> None:
        assert composite_result["n_components_matched"] == composite_result["n_components_total"]

    def test_references_list_not_empty(self, composite_result) -> None:
        assert len(composite_result["references"]) > 0

    def test_provenance_field(self, composite_result) -> None:
        assert composite_result["provenance"] == "arrhenius_open_literature"


class TestEstimateBlendKineticsEdgeCases:
    """Edge cases: empty input, unknown components, single component."""

    def test_empty_components_returns_null_fields(self) -> None:
        result = estimate_blend_kinetics([])
        assert result["ea_kj_mol"] is None
        assert result["n_components_matched"] == 0
        assert result["n_components_total"] == 0

    def test_all_unknown_components(self) -> None:
        comps = [
            _make_comp("unobtainium",    0.50),
            _make_comp("handwavium",     0.50),
        ]
        result = estimate_blend_kinetics(comps)
        assert result["n_components_matched"] == 0
        assert result["n_components_total"] == 2
        assert result["ea_kj_mol"] is None

    def test_mixed_known_unknown(self) -> None:
        comps = [
            _make_comp("rdx",         0.60),
            _make_comp("magic_filler", 0.40),
        ]
        result = estimate_blend_kinetics(comps)
        assert result["n_components_matched"] == 1
        assert result["n_components_total"] == 2
        assert result["ea_kj_mol"] is not None

    def test_single_component_rdx(self) -> None:
        comps = [_make_comp("rdx", 1.0)]
        result = estimate_blend_kinetics(comps)
        assert result["n_components_matched"] == 1
        assert result["n_components_total"] == 1
        ea_expected = COMPONENT_KINETICS["rdx"]["Ea_kJ_mol"]
        assert abs(result["ea_kj_mol"] - ea_expected) < 0.1, (
            f"Single-component EA mismatch: {result['ea_kj_mol']} vs {ea_expected}"
        )

    def test_alias_variants_matched(self) -> None:
        """Synonym aliases should resolve the same as the canonical key."""
        comps_canonical = [_make_comp("hmx",    0.5), _make_comp("rdx",      0.5)]
        comps_aliases   = [_make_comp("octogen", 0.5), _make_comp("cyclonite", 0.5)]
        r1 = estimate_blend_kinetics(comps_canonical)
        r2 = estimate_blend_kinetics(comps_aliases)
        assert r1["n_components_matched"] == r2["n_components_matched"] == 2
        assert abs(r1["ea_kj_mol"] - r2["ea_kj_mol"]) < 1e-6
        assert abs(r1["ln_a_s"]    - r2["ln_a_s"])    < 1e-6


# ── 6. _resolve_key() exact-match-first regression ───────────────────────────


class TestResolveKeyExactMatchFirst:
    """Regression tests confirming that exact-match-first resolution prevents
    short aliases from colliding with longer compound names (mirrors the fix
    already applied to _resolve_kj / _resolve_jwl in detonation.py).

    The old substring-match pass (`if alias in key`) would return the first
    alias found as an interior substring of the lookup key, which could silently
    map an unrelated compound to the wrong kinetics entry.  The new code uses
    ordered passes: exact → dash-normalised exact → prefix → suffix.
    """

    def test_adn_resolves_to_adn_not_adndn(self) -> None:
        """'adn' must resolve to the 'adn' kinetics key, not trip over 'adndn'."""
        assert _resolve_key("adn") == "adn"

    def test_adndn_alias_resolves_to_adn(self) -> None:
        """'adndn' is an explicit alias → 'adn'; exact match must win."""
        assert _resolve_key("adndn") == "adn"

    def test_ng_resolves_to_ng(self) -> None:
        """Short alias 'ng' must resolve to 'ng', not any longer entry."""
        assert _resolve_key("ng") == "ng"

    def test_nc_resolves_to_nc(self) -> None:
        """Short alias 'nc' must resolve to 'nc' (nitrocellulose)."""
        assert _resolve_key("nc") == "nc"

    def test_nq_resolves_to_nq(self) -> None:
        """Short alias 'nq' must resolve to 'nq' (nitroguanidine)."""
        assert _resolve_key("nq") == "nq"

    def test_ec_resolves_to_ec(self) -> None:
        """Short alias 'ec' (ethyl centralite) must resolve to 'ec'."""
        assert _resolve_key("ec") == "ec"

    def test_mc_resolves_to_mc(self) -> None:
        """Short alias 'mc' (methyl centralite) must resolve to 'mc'."""
        assert _resolve_key("mc") == "mc"

    def test_interior_substring_ng_not_matched(self) -> None:
        """'ng' appearing as a non-prefix interior substring must not resolve.

        Old code: 'alias in key' → 'ng' in 'testing' is True → returned 'ng'.
        New code: prefix-only pass → 'testing' does not start with 'ng' → None.
        """
        assert _resolve_key("testing") is None

    def test_interior_substring_al_not_matched(self) -> None:
        """'al' appearing at a non-prefix position must not resolve to aluminium.

        Old code: 'al' in 'analog' is True (position 2) → returned 'al'.
        New code: 'analog' does not start with 'al' → None.
        """
        assert _resolve_key("analog") is None

    def test_grade_suffix_still_resolves_via_prefix(self) -> None:
        """A grade/variant suffix appended to a known alias must still resolve.

        e.g. 'rdx-grade-i' normalises to 'rdxgradei'; the DB alias 'rdx' is
        a prefix of 'rdxgradei' → should return 'rdx'.
        """
        assert _resolve_key("rdx-grade-i") == "rdx"

    def test_adn_grade_suffix_resolves_to_adn(self) -> None:
        """'adn grade i' should resolve via 'adn' prefix, not be rejected."""
        assert _resolve_key("adn grade i") == "adn"

    def test_ap_grade_suffix_resolves_to_ap(self) -> None:
        """'ap grade ii' should resolve to 'ap' via prefix pass."""
        assert _resolve_key("ap grade ii") == "ap"

    def test_completely_unknown_compound_returns_none(self) -> None:
        """A name with no alias match at all must return None cleanly."""
        assert _resolve_key("unobtainium-x42") is None
