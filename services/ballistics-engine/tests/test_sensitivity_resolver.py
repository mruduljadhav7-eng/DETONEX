"""
Regression tests for the exact-match-first lookup fix in estimate_sensitivity()
(app/services/sensitivity.py).

The old fallback used a word-in-DB-key substring scan:
    any(part in k for part in key_parts if len(part) > 3)

This allowed a DB key to match a lookup name where the key appeared as a
non-prefix interior substring (e.g. "htpb" inside "nonhtpb").  The fix
replaces that pass with ordered prefix passes (mirrors _resolve_kj /
_resolve_jwl in detonation.py):
  Pass 2a — lookup-key-norm is a prefix of a DB-key-norm
  Pass 2b — DB-key-norm is a prefix of lookup-key-norm

These tests confirm:
  a) Canonical short aliases resolve to their own data (not a longer entry).
  b) Interior-substring matches no longer fire (non-prefix position → role
     fallback, not the interior key's data).
  c) Grade/variant suffixes appended to known names still resolve via the
     prefix pass.
  d) Role-based fallback is reached when no name match exists.

NOTE on sentinel initialisation: estimate_sensitivity initialises min_esd to
1000.0 so compounds with esd_mj > 1000 produce 1000 rather than their DB
value.  Tests therefore use impact_j (all tested compounds have impact_j < 100)
or compare canonical-alias results against long-form-alias results instead of
raw DB values.
"""

from __future__ import annotations

import pytest

from app.services.sensitivity import COMPONENT_SENSITIVITY, estimate_sensitivity


def _comp(name: str, role: str = "oxidiser", frac: float = 1.0) -> dict:
    return {"component": name, "role": role, "mass_fraction": frac}


def _run(name: str, role: str = "oxidiser") -> dict:
    return estimate_sensitivity([_comp(name, role)])


# ── 1. Short canonical aliases resolve to their own entry ────────────────────


class TestExactAliasResolution:
    """Each short canonical alias must match its own COMPONENT_SENSITIVITY entry.

    Comparison uses impact_j (which is always below the 100.0 sentinel so the
    min-aggregation reflects the actual DB value rather than the sentinel).
    """

    @pytest.mark.parametrize("short,long", [
        ("adn",  "ammonium dinitramide"),
        ("ap",   "ammonium perchlorate"),
        ("an",   "ammonium nitrate"),
        ("nc",   "nitrocellulose"),
        ("ng",   "nitroglycerin"),
        ("nq",   "nitroguanidine"),
        ("rdx",  "rdx"),          # rdx has no long-form alias test needed
        ("hmx",  "hmx"),
        ("tnt",  "tnt"),
        ("petn", "petn"),
        ("hns",  "hexanitrostilbene"),
        ("hnf",  "hydrazinium nitroformate"),
    ])
    def test_short_alias_equals_canonical_impact(self, short: str, long: str) -> None:
        """Short alias must produce the same impact_j as the full compound name."""
        r_short = _run(short)
        r_long  = _run(long)
        assert r_short["impact_j"] == pytest.approx(r_long["impact_j"], rel=1e-6), (
            f"'{short}' impact_j {r_short['impact_j']} "
            f"!= '{long}' impact_j {r_long['impact_j']}"
        )

    @pytest.mark.parametrize("short,long", [
        ("adn",  "ammonium dinitramide"),
        ("ap",   "ammonium perchlorate"),
        ("nc",   "nitrocellulose"),
        ("ng",   "nitroglycerin"),
        ("nq",   "nitroguanidine"),
    ])
    def test_short_alias_equals_canonical_dsc(self, short: str, long: str) -> None:
        """Short alias must produce the same dsc_onset_c as the full compound name."""
        r_short = _run(short)
        r_long  = _run(long)
        assert r_short["dsc_onset_c"] == pytest.approx(r_long["dsc_onset_c"], rel=1e-6), (
            f"'{short}' dsc_onset_c {r_short['dsc_onset_c']} "
            f"!= '{long}' dsc_onset_c {r_long['dsc_onset_c']}"
        )


# ── 2. Interior-substring matches no longer fire ─────────────────────────────


class TestInteriorSubstringNotMatched:
    """A name where a DB key appears as a non-prefix interior substring must
    NOT match that DB key; the lookup must fall through to the role fallback.

    We use "testrdx" to test this: "rdx" appears at position 4, not as a
    prefix.  RDX has impact_j=7.5 while the 'oxidiser' role default is 30.0.
    If the interior match fires the result would be 7.5; if it correctly
    falls through to the role default the result is 30.0.

    Old code: any(part in k …) → 'testrdx' contains no 4+-char word that
    appears in any DB key as a substring that would match (the old code split
    by spaces, so "testrdx" is a single token).  However, the general
    substring scan *was* the latent risk; the prefix-only replacement removes
    the entire class of non-prefix interior substring matches.
    """

    def test_rdx_interior_does_not_match_rdx_entry(self) -> None:
        """'testrdx' must not resolve to RDX's sensitivity data.

        'rdx' sits at position 4 in 'testrdx', so 'testrdx' does NOT start
        with 'rdx'.  Pass 2b (DB key is prefix of lookup) must not fire.
        Correct behaviour: falls through to oxidiser role default (impact=30),
        not RDX-specific data (impact=7.5).
        """
        rdx_impact = COMPONENT_SENSITIVITY["rdx"]["impact_j"]   # 7.5
        oxidiser_default_impact = 30.0  # from _ROLE_SENSITIVITY_DEFAULTS["oxidiser"]
        result = _run("testrdx", role="oxidiser")
        assert result["impact_j"] == pytest.approx(oxidiser_default_impact, rel=1e-4), (
            f"'testrdx' impact_j={result['impact_j']} expected role-default "
            f"{oxidiser_default_impact}, not rdx-specific {rdx_impact}"
        )

    def test_ng_interior_does_not_match_ng_entry(self) -> None:
        """'longng' — 'ng' at position 4 — must not fire the NG match.

        NG impact_j=0.2; oxidiser role default=30.0.  Interior match would
        give 0.2; correct role fallback gives 30.0.
        """
        ng_impact = COMPONENT_SENSITIVITY["ng"]["impact_j"]     # 0.2
        result = _run("longng", role="oxidiser")
        assert result["impact_j"] != pytest.approx(ng_impact, abs=0.01), (
            f"Interior-substring match fired: 'longng' resolved to ng impact {ng_impact}"
        )


# ── 3. Grade/variant suffixes still resolve via prefix pass ──────────────────


class TestGradeSuffixResolution:
    """A known compound name with a grade or supplier suffix appended should
    still resolve to the base compound's data via Pass 2b (DB key is a prefix
    of the lookup key)."""

    @pytest.mark.parametrize("name,canonical", [
        ("rdx grade i",        "rdx"),
        ("hmx grade a",        "hmx"),
        ("adn grade 2",        "adn"),
        ("ap coarse",          "ap"),
        ("nc type a",          "nc"),
        ("petn micronised",    "petn"),
    ])
    def test_grade_suffix_matches_base_entry(self, name: str, canonical: str) -> None:
        """Grade-suffixed lookup must produce the same impact_j as the canonical key."""
        expected_impact = COMPONENT_SENSITIVITY[canonical]["impact_j"]
        result = _run(name)
        assert result["impact_j"] == pytest.approx(expected_impact, rel=1e-6), (
            f"'{name}' impact_j {result['impact_j']} "
            f"!= canonical '{canonical}' impact_j {expected_impact}"
        )


# ── 4. Completely unknown names fall through to role fallback ────────────────


class TestRoleFallback:
    """An entirely unrecognised compound name must not return data from any
    DB entry — it must fall through to the role-based default."""

    def test_unknown_oxidiser_uses_role_default(self) -> None:
        """Nonsense name with oxidiser role gets role-based defaults."""
        result = _run("unobtainium_oxide", role="oxidiser")
        assert result.get("provenance") == "open_literature_heuristic"
        assert result["impact_j"] == pytest.approx(30.0, rel=1e-4)

    def test_unknown_name_no_role_still_returns_dict(self) -> None:
        """Even with an unknown name and no role, the function must return a dict."""
        result = estimate_sensitivity([_comp("xyzzy", role="")])
        assert isinstance(result, dict)
        assert "impact_j" in result
