"""
Database registration completeness & partial-result diagnostics (task #888)
============================================================================

Guards the fixes for the "Partial result / Gibbs solver did not converge"
class of defects:

1. The registration audit gate (scripts/audit_detonation_registration.py)
   passes — every KJ-registered detonating entry resolves CHNO and has a
   ΔHf° source, except the explicitly documented accepted-gap lists.
2. Reference compounds stay bit-for-bit unchanged and warning-free
   (EXPLO5-calibrated accuracy must not regress).
3. Previously-broken named blends / co-crystals / paren-qualified primary
   names now run cleanly through the Gibbs path.
4. Silent-degradation paths now WARN and NAME the responsible component:
   - detonating-role component with no KJ registration,
   - detonating component with unresolvable CHNO,
   - sub-1 % unresolved non-detonating component (previously silently
     dropped with zero indication),
   - metal/non-CHNO primaries whose Gibbs solve cannot apply.

Run:
  cd services/ballistics-engine && python -m pytest tests/test_registration_completeness.py -v
"""

from __future__ import annotations

import os
import subprocess
import sys

import pytest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from app.services.detonation import _resolve_kj, compute_cj  # noqa: E402

_ENGINE_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
_PY = sys.executable


def _one(name: str, role: str = "high_explosive") -> list[dict]:
    return [{"component": name, "role": role, "mass_fraction": 1.0}]


def _warnings(result: dict | None) -> list[str]:
    assert result is not None, "compute_cj returned None"
    return result.get("detonation_warnings") or []


# ---------------------------------------------------------------------------
# Section 1 — audit gate
# ---------------------------------------------------------------------------

class TestAuditGate:
    def test_registration_audit_passes(self):
        """The completeness audit must report zero critical gaps."""
        proc = subprocess.run(
            [_PY, os.path.join(_ENGINE_DIR, "scripts",
                               "audit_detonation_registration.py")],
            capture_output=True, text=True, timeout=300,
        )
        assert proc.returncode == 0, (
            f"registration audit gate FAILED:\n{proc.stdout}\n{proc.stderr}"
        )
        assert "gate passed" in proc.stdout


# ---------------------------------------------------------------------------
# Section 2 — calibrated references unchanged and warning-free
# ---------------------------------------------------------------------------

class TestReferencesUnchanged:
    @pytest.mark.parametrize("name,t_cj_ref", [
        ("rdx", 3813.6),
        ("tnt", 3347.8),
        ("hmx", 3813.6),
        ("petn", 3958.6),
    ])
    def test_reference_t_cj_pinned(self, name, t_cj_ref):
        r = compute_cj(_one(name))
        assert r is not None
        assert r["t_cj_k"] == t_cj_ref, (
            f"{name}: T_CJ drifted from calibrated {t_cj_ref} to {r['t_cj_k']}"
        )
        assert not r.get("detonation_warnings"), (
            f"{name} must stay warning-free: {r['detonation_warnings']}"
        )


# ---------------------------------------------------------------------------
# Section 3 — previously-broken entries now run cleanly
# ---------------------------------------------------------------------------

class TestFixedEntriesRunClean:
    """Named blends stored with formula "N/A" and paren-qualified primary
    names used to be silently excluded from (or crash out of) the Gibbs
    path. All of these must now produce a T_CJ with zero warnings."""

    @pytest.mark.parametrize("name", [
        "AMATOL (50/50)",
        "ANFO (pre-mixed)",
        "Ballistite",
        "CL-20 / HMX co-crystal",
        "TNT/CL-20 co-crystal",
        "PBX-9501 (HMX/HTPB/BDNPA/F)",
        "Lyddite (picric acid based)",
        "Smokeless powder (single-base)",
        "Picric acid",
        "1,2,4-Butanetriol trinitrate",
        "Trimethylolethane trinitrate",
        "Metriol trinitrate",
        "Nitrocellulose (12.6% N)",
        "Cellulose nitrate (microcrystalline)",
    ])
    def test_runs_clean(self, name):
        r = compute_cj(_one(name))
        assert r is not None, f"{name}: compute_cj returned None"
        assert not _warnings(r), f"{name}: {r['detonation_warnings']}"
        assert r.get("t_cj_k") and r["t_cj_k"] > 1000.0, (
            f"{name}: T_CJ missing/implausible: {r.get('t_cj_k')}"
        )

    @pytest.mark.parametrize("name", [
        "1,2,4-Butanetriol trinitrate",
        "Trimethylolethane trinitrate",
        "Copper(I) azide",
        "Cupric azide",
        "Mercury(II) fulminate",
        "Cellulose nitrate (microcrystalline)",
        "Nitrated cotton (guncotton)",
    ])
    def test_primary_name_resolves_kj(self, name):
        """Paren/locant-qualified DB primary names must resolve KJ params
        directly (not only via aliases the UI never sends)."""
        assert _resolve_kj(name) is not None, f"{name}: no KJ params"


# ---------------------------------------------------------------------------
# Section 4 — silent-degradation paths now warn, naming the component
# ---------------------------------------------------------------------------

class TestNamedDiagnostics:
    def test_det_role_without_kj_warns(self):
        r = compute_cj([
            {"component": "rdx", "role": "high_explosive", "mass_fraction": 0.90},
            {"component": "Unobtainium nitrate", "role": "high_explosive",
             "mass_fraction": 0.10},
        ])
        joined = "\n".join(_warnings(r))
        assert "Unobtainium nitrate" in joined, (
            f"detonating-role component with no KJ registration must be "
            f"named in a warning; got: {joined!r}"
        )

    def test_sub_one_percent_unresolved_component_warns(self):
        """Previously anything under 1 % was silently dropped from the
        element balance with zero indication anywhere in the result."""
        r = compute_cj([
            {"component": "rdx", "role": "high_explosive", "mass_fraction": 0.995},
            {"component": "Zylonite stabiliser X9", "role": "binder",
             "mass_fraction": 0.005},
        ])
        joined = "\n".join(_warnings(r))
        assert "Zylonite stabiliser X9" in joined, (
            f"sub-1% unresolved component must be named; got: {joined!r}"
        )

    def test_metal_primary_names_non_chno_cause(self):
        """Azide/fulminate primaries carry mass invisible to the CHNO
        equilibrium; the non-convergence warning must say so by name
        instead of only dumping solver internals."""
        r = compute_cj(_one("Silver azide (AgN3)"))
        joined = "\n".join(_warnings(r))
        assert "Silver azide (AgN3)" in joined and "non-CHNO" in joined, (
            f"metal primary must be named as the cause; got: {joined!r}"
        )

    def test_clean_run_has_no_warnings(self):
        """The diagnostics must not leak into clean formulations."""
        r = compute_cj([
            {"component": "rdx", "role": "high_explosive", "mass_fraction": 0.95},
            {"component": "wax", "role": "binder", "mass_fraction": 0.05},
        ])
        assert not _warnings(r), r["detonation_warnings"]


# ---------------------------------------------------------------------------
# Section 5 — code-review fixes (task #888 review round)
# ---------------------------------------------------------------------------

class TestPrimaryNameResolutionParity:
    """The UI sends the PRIMARY reactants.json name. Any detonating-relevant
    entry that is KJ-resolvable under one of its aliases must also resolve
    under its primary name (via the alias-fallback BFS in _resolve_kj) —
    otherwise the audit sees it as registered while runtime drops it."""

    # Entries whose aliases are ambiguous across chemically DIFFERENT
    # compounds (data errors in reactants.json naming). Registering them
    # through those aliases could attach the wrong explosive's parameters,
    # so they stay unregistered; runtime names them via the gate warning.
    KNOWN_UNRESOLVABLE = {
        "4,6-Dinitroresorcinol (DDNP)",     # dinitroresorcinol ≠ DDNP (diazodinitrophenol)
        "Nitro-1,2,3-triazolone (ANTA)",    # ANTA is amino-nitro-1,2,4-triazole, not a triazolone
    }

    def test_every_alias_resolvable_entry_resolves_by_primary_name(self):
        import json as _json
        data = _json.load(open(os.path.join(_ENGINE_DIR, "data", "reactants.json"), encoding="utf-8"))
        det_classes = {"he_primary", "he_secondary", "plasticiser_energetic"}
        offenders = []
        for e in data["reactants"]:
            if (e.get("class") or "").lower() not in det_classes:
                continue
            primary = e.get("name") or ""
            if primary in self.KNOWN_UNRESOLVABLE:
                continue
            names = [primary] + list(e.get("aliases") or [])
            if any(_resolve_kj(n) is not None for n in names) and _resolve_kj(primary) is None:
                offenders.append(primary)
        assert not offenders, (
            "detonating entries KJ-resolvable by alias but NOT by primary "
            f"name (runtime would silently drop them): {offenders}"
        )

    @pytest.mark.parametrize("primary", [
        "Lead(II) azide",
        "C-4",
        "ANTA",
        "Nano-RDX (ultra-fine)",     # resolves via alias chain nano RDX → RDX
        "Nano-HMX (ultra-fine)",
        "Nano-PETN (ultra-fine)",
        "Ammonium picrate (Explosive D)",
        "Dunnite (Ammonium picrate)",
    ])
    def test_reviewer_flagged_primaries_resolve(self, primary):
        assert _resolve_kj(primary) is not None, primary


class TestGateDiagnostics:
    """compute_cj returns None when NO detonating component is registered —
    detonation_gate_diagnostics must name the dropped components so the
    evaluate endpoint can surface the warning (previously fully silent)."""

    def test_unregistered_only_formulation_warns_by_name(self):
        from app.services.detonation import detonation_gate_diagnostics
        w = detonation_gate_diagnostics(_one("Unobtainium nitrate"))
        assert w and "Unobtainium nitrate" in w[0] and "SKIPPED" in w[0], w
        # compute_cj still returns None (contract unchanged for callers)
        assert compute_cj(_one("Unobtainium nitrate")) is None

    def test_registered_he_present_no_duplicate_warning(self):
        """When a registered HE exists, compute_cj itself warns — the gate
        helper must return [] to avoid duplicating it."""
        from app.services.detonation import detonation_gate_diagnostics
        comps = [
            {"component": "RDX", "role": "high_explosive", "mass_fraction": 0.9},
            {"component": "Unobtainium nitrate", "role": "high_explosive", "mass_fraction": 0.1},
        ]
        assert detonation_gate_diagnostics(comps) == []
        r = compute_cj(comps)
        assert any("Unobtainium nitrate" in w for w in _warnings(r))

    def test_no_detonating_roles_at_all_is_quiet(self):
        from app.services.detonation import detonation_gate_diagnostics
        assert detonation_gate_diagnostics([
            {"component": "wax", "role": "binder", "mass_fraction": 1.0},
        ]) == []

    def test_evaluate_endpoint_surfaces_gate_warning(self):
        """End-to-end: the warning must reach the response payload through
        the thermochem validation-warnings channel."""
        from fastapi.testclient import TestClient
        from app.main import app
        client = TestClient(app)
        resp = client.post("/api/ballistics/evaluate", json={
            "name": "gate-test", "objective": "test",
            "platform": "artillery", "propellant_class": "single_base",
            "components": [{"component": "Unobtainium nitrate",
                            "role": "high_explosive", "mass_fraction": 1.0}],
        })
        assert resp.status_code == 200, resp.text
        body = resp.json()
        assert body.get("detonation") is None
        joined = " ".join(
            (body.get("thermochem") or {}).get("validation_warnings") or []
        )
        assert "Unobtainium nitrate" in joined and "SKIPPED" in joined, (
            f"gate warning missing from validation_warnings: {joined!r}"
        )


class TestHfConflictHandling:
    """Duplicate reactants.json rows with CONFLICTING hf_kj_mol values must
    not be silently first-win selected — conflicted keys are dropped from
    the runtime cache and the audit sees exactly what runtime sees."""

    def test_no_conflicted_key_remains_in_cache(self):
        from app.services.detonation import _REACTANT_HF_CACHE, _REACTANT_HF_CONFLICTS
        leaked = _REACTANT_HF_CONFLICTS & set(_REACTANT_HF_CACHE)
        assert not leaked, f"conflicted keys still servable: {sorted(leaked)}"

    @pytest.mark.parametrize("key,expected", [
        ("silver azide", 308.8),          # NBS/CRC ΔfH°(AgN3, cr)
        ("hexanitrostilbene (hns)", 78.2),  # Dobratz & Crawford 1985, +18.7 kcal/mol
    ])
    def test_harmonised_duplicates_serve_literature_value(self, key, expected):
        from app.services.detonation import _REACTANT_HF_CACHE, _REACTANT_HF_CONFLICTS, _norm
        k = _norm(key)
        assert k not in _REACTANT_HF_CONFLICTS, f"{key} still conflicted"
        assert _REACTANT_HF_CACHE.get(k) == pytest.approx(expected), (
            f"{key}: cache serves {_REACTANT_HF_CACHE.get(k)}, want {expected}"
        )

    def test_no_detonating_entry_lost_its_only_hf_source_to_a_conflict(self):
        """Audit-level invariant, asserted directly: every KJ-registered,
        CHNO-resolvable detonating entry still has at least one ΔHf° source
        after conflict-dropping (the audit gate enforces the same thing)."""
        proc = subprocess.run(
            [_PY, os.path.join(_ENGINE_DIR, "scripts", "audit_detonation_registration.py")],
            capture_output=True, text=True, cwd=_ENGINE_DIR, timeout=300,
        )
        assert proc.returncode == 0, proc.stdout + proc.stderr
