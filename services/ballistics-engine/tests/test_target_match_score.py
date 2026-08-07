"""
Unit tests for TARGET_PARAMS and _target_match_score in
app/services/optimizer.py — the scoring/feasibility core of Composition
Optimiser Pro's inverse target-matching mode (``objective: "match_targets"``).

Coverage:
  - TARGET_PARAMS registry completeness: all 10 target-parameter ids resolve
    to a well-formed spec (key, unit, label, category, default_tol_pct)
  - _target_match_score residual computation: exact match, within-tolerance,
    and out-of-tolerance cases
  - Priority weighting (primary=3.0 / secondary=2.0 / tertiary=1.0) scales
    the residual contribution proportionally
  - The large-penalty path fires when a target metric is unavailable
    (achieved is None) or the parameter id is unknown, and always reports
    within_tolerance=False / available=False — this is the mechanism that
    prevents a false "feasible" result
  - Multi-target residuals sum across targets
"""

import sys
import os
import unittest

_SERVICE_ROOT = os.path.join(os.path.dirname(__file__), "..")
if _SERVICE_ROOT not in sys.path:
    sys.path.insert(0, _SERVICE_ROOT)

from app.services.optimizer import (  # noqa: E402
    TARGET_PARAMS,
    _target_match_score,
    _TARGET_PRIORITY_WEIGHT,
    _TARGET_LARGE_PENALTY,
    needs_detonation_eval,
)


# ---------------------------------------------------------------------------
# 1. TARGET_PARAMS registry completeness
# ---------------------------------------------------------------------------

class TestTargetParamsRegistryCompleteness(unittest.TestCase):
    """Every target-parameter id the frontend can send must resolve to a
    well-formed spec; a missing/malformed entry would silently break either
    the results table (wrong unit/label) or feasibility scoring (wrong
    category / tolerance)."""

    EXPECTED_IDS = {
        "cj_velocity", "cj_pressure", "cj_temperature", "particle_velocity",
        "cj_sound_velocity", "charge_density", "heat_of_detonation",
        "c_star", "isp", "flame_temperature",
    }

    REQUIRED_FIELDS = {"key", "unit", "label", "category", "default_tol_pct"}

    def test_exactly_ten_entries(self):
        self.assertEqual(len(TARGET_PARAMS), 10)

    def test_all_expected_ids_present(self):
        self.assertEqual(set(TARGET_PARAMS.keys()), self.EXPECTED_IDS)

    def test_every_entry_has_required_fields(self):
        for pid, spec in TARGET_PARAMS.items():
            with self.subTest(pid=pid):
                self.assertTrue(
                    self.REQUIRED_FIELDS.issubset(spec.keys()),
                    f"{pid} missing fields: {self.REQUIRED_FIELDS - spec.keys()}",
                )

    def test_every_category_is_detonation_or_propulsion(self):
        for pid, spec in TARGET_PARAMS.items():
            with self.subTest(pid=pid):
                self.assertIn(spec["category"], {"detonation", "propulsion"})

    def test_every_default_tol_pct_is_positive(self):
        for pid, spec in TARGET_PARAMS.items():
            with self.subTest(pid=pid):
                self.assertGreater(spec["default_tol_pct"], 0.0)

    def test_detonation_ids_match_expected_set(self):
        detonation_ids = {
            pid for pid, spec in TARGET_PARAMS.items() if spec["category"] == "detonation"
        }
        self.assertEqual(
            detonation_ids,
            {
                "cj_velocity", "cj_pressure", "cj_temperature",
                "particle_velocity", "cj_sound_velocity", "charge_density",
                "heat_of_detonation",
            },
        )

    def test_propulsion_ids_match_expected_set(self):
        propulsion_ids = {
            pid for pid, spec in TARGET_PARAMS.items() if spec["category"] == "propulsion"
        }
        self.assertEqual(propulsion_ids, {"c_star", "isp", "flame_temperature"})

    def test_needs_detonation_eval_true_for_any_detonation_target(self):
        self.assertTrue(needs_detonation_eval([{"parameter": "cj_pressure", "target_value": 30.0}]))

    def test_needs_detonation_eval_false_for_propulsion_only(self):
        self.assertFalse(needs_detonation_eval([{"parameter": "isp", "target_value": 250.0}]))

    def test_needs_detonation_eval_false_for_empty_or_none(self):
        self.assertFalse(needs_detonation_eval([]))
        self.assertFalse(needs_detonation_eval(None))

    def test_needs_detonation_eval_true_when_mixed_with_propulsion(self):
        self.assertTrue(needs_detonation_eval([
            {"parameter": "isp", "target_value": 250.0},
            {"parameter": "cj_velocity", "target_value": 8000.0},
        ]))


# ---------------------------------------------------------------------------
# 2. _target_match_score: exact / within-tolerance / out-of-tolerance
# ---------------------------------------------------------------------------

class TestTargetMatchScoreResidualComputation(unittest.TestCase):

    def test_exact_match_gives_zero_residual_and_zero_score(self):
        targets = [{"parameter": "isp", "target_value": 250.0, "tolerance_pct": 5.0, "priority": "primary"}]
        metrics = {"Isp_s": 250.0}
        score, details = _target_match_score(targets, metrics)
        self.assertAlmostEqual(score, 0.0)
        self.assertTrue(details[0]["within_tolerance"])
        self.assertTrue(details[0]["available"])
        self.assertAlmostEqual(details[0]["achieved_value"], 250.0)

    def test_within_tolerance_but_not_exact(self):
        # 5% tolerance on 250 = 12.5; 255 is within tolerance.
        targets = [{"parameter": "isp", "target_value": 250.0, "tolerance_pct": 5.0, "priority": "primary"}]
        metrics = {"Isp_s": 255.0}
        score, details = _target_match_score(targets, metrics)
        self.assertTrue(details[0]["within_tolerance"])
        self.assertLess(score, 0.0)  # non-zero deviation still costs some residual
        self.assertGreater(score, -1.0)  # but small relative to an out-of-tolerance miss

    def test_out_of_tolerance_reports_within_tolerance_false(self):
        # 5% tolerance on 250 = 12.5; 400 is far outside.
        targets = [{"parameter": "isp", "target_value": 250.0, "tolerance_pct": 5.0, "priority": "primary"}]
        metrics = {"Isp_s": 400.0}
        score, details = _target_match_score(targets, metrics)
        self.assertFalse(details[0]["within_tolerance"])
        self.assertTrue(details[0]["available"])
        self.assertLess(score, -1.0)  # large residual for a big miss

    def test_default_tolerance_used_when_not_specified(self):
        """tolerance_pct omitted (falsy) falls back to spec['default_tol_pct']."""
        targets = [{"parameter": "isp", "target_value": 250.0, "priority": "primary"}]
        metrics = {"Isp_s": 250.0 * 1.04}  # within isp's 5.0% default tolerance
        _, details = _target_match_score(targets, metrics)
        self.assertEqual(details[0]["tolerance_pct"], TARGET_PARAMS["isp"]["default_tol_pct"])
        self.assertTrue(details[0]["within_tolerance"])

    def test_multi_target_residuals_sum(self):
        """Two independent out-of-tolerance targets should produce a more
        negative score than either alone (residuals accumulate)."""
        single = [{"parameter": "isp", "target_value": 250.0, "tolerance_pct": 5.0, "priority": "primary"}]
        double = single + [{"parameter": "c_star", "target_value": 1500.0, "tolerance_pct": 5.0, "priority": "primary"}]
        metrics = {"Isp_s": 400.0, "c_star_m_s": 2500.0}

        score_single, _ = _target_match_score(single, metrics)
        score_double, _ = _target_match_score(double, metrics)
        self.assertLess(score_double, score_single)


# ---------------------------------------------------------------------------
# 3. Priority weighting
# ---------------------------------------------------------------------------

class TestTargetMatchScorePriorityWeighting(unittest.TestCase):

    def test_priority_weights_are_3_2_1(self):
        self.assertEqual(_TARGET_PRIORITY_WEIGHT["primary"], 3.0)
        self.assertEqual(_TARGET_PRIORITY_WEIGHT["secondary"], 2.0)
        self.assertEqual(_TARGET_PRIORITY_WEIGHT["tertiary"], 1.0)

    def test_same_deviation_scales_with_priority(self):
        """Identical target/achieved/tolerance but different priority should
        scale |score| exactly by the priority weight ratio."""
        metrics = {"Isp_s": 400.0}  # same out-of-tolerance achieved value throughout

        def _score_for(priority: str) -> float:
            targets = [{
                "parameter": "isp", "target_value": 250.0,
                "tolerance_pct": 5.0, "priority": priority,
            }]
            score, _ = _target_match_score(targets, metrics)
            return score

        primary_score = _score_for("primary")
        secondary_score = _score_for("secondary")
        tertiary_score = _score_for("tertiary")

        # score = -weight * resid, so ratios between scores equal ratios
        # between weights (resid is identical across all three calls).
        self.assertAlmostEqual(primary_score / tertiary_score, 3.0, places=6)
        self.assertAlmostEqual(secondary_score / tertiary_score, 2.0, places=6)

    def test_unknown_priority_defaults_to_primary_weight(self):
        targets = [{
            "parameter": "isp", "target_value": 250.0,
            "tolerance_pct": 5.0, "priority": "not_a_real_priority",
        }]
        score_unknown, _ = _target_match_score(targets, {"Isp_s": 400.0})

        targets_primary = [{
            "parameter": "isp", "target_value": 250.0,
            "tolerance_pct": 5.0, "priority": "primary",
        }]
        score_primary, _ = _target_match_score(targets_primary, {"Isp_s": 400.0})

        self.assertAlmostEqual(score_unknown, score_primary)


# ---------------------------------------------------------------------------
# 4. Large-penalty path: unavailable metric / unknown parameter id
#    — this is the guarantee that "never a false success" depends on.
# ---------------------------------------------------------------------------

class TestTargetMatchScoreUnavailableMetricPenalty(unittest.TestCase):

    def test_achieved_none_triggers_large_penalty(self):
        """A propulsion target against a non-gas-generating class produces
        metrics[key] = None (see optimizer._eval_candidate). This must never
        be silently treated as achieved=0.0 — it must hit the large-penalty
        unavailable path."""
        targets = [{"parameter": "isp", "target_value": 250.0, "tolerance_pct": 5.0, "priority": "primary"}]
        metrics = {"Isp_s": None}
        score, details = _target_match_score(targets, metrics)

        self.assertFalse(details[0]["within_tolerance"])
        self.assertFalse(details[0]["available"])
        self.assertIsNone(details[0]["achieved_value"])
        self.assertAlmostEqual(score, -(_TARGET_PRIORITY_WEIGHT["primary"] * _TARGET_LARGE_PENALTY))

    def test_missing_metric_key_also_triggers_large_penalty(self):
        """metrics.get(key) returns None when the key is entirely absent,
        not just when explicitly set to None — same unavailable path."""
        targets = [{"parameter": "isp", "target_value": 250.0, "tolerance_pct": 5.0, "priority": "primary"}]
        score, details = _target_match_score(targets, {})
        self.assertFalse(details[0]["available"])
        self.assertAlmostEqual(score, -(_TARGET_PRIORITY_WEIGHT["primary"] * _TARGET_LARGE_PENALTY))

    def test_unknown_parameter_id_triggers_large_penalty(self):
        targets = [{"parameter": "not_a_real_parameter", "target_value": 100.0, "priority": "primary"}]
        score, details = _target_match_score(targets, {"Isp_s": 250.0})
        self.assertFalse(details[0]["within_tolerance"])
        self.assertFalse(details[0]["available"])
        self.assertAlmostEqual(score, -(_TARGET_PRIORITY_WEIGHT["primary"] * _TARGET_LARGE_PENALTY))

    def test_unavailable_penalty_dwarfs_a_realistic_miss(self):
        """The large penalty must be large enough that the search always
        prefers an available candidate that merely missed its tolerance by a
        few multiples over an unavailable one — otherwise it wouldn't
        reliably steer the search away from infeasible classes. (A candidate
        wildly outside physical plausibility, e.g. 10x off, produces a
        residual that itself dwarfs the fixed penalty, which is expected —
        so this test uses a modest, realistic miss of 3x the tolerance band.)"""
        targets = [{"parameter": "isp", "target_value": 250.0, "tolerance_pct": 5.0, "priority": "primary"}]
        score_unavailable, _ = _target_match_score(targets, {"Isp_s": None})
        realistic_miss = 250.0 * (1 + 3 * 0.05)  # 3x the 5% tolerance band
        score_realistic_miss, _ = _target_match_score(targets, {"Isp_s": realistic_miss})
        self.assertLess(score_unavailable, score_realistic_miss)

    def test_unavailable_target_never_reports_within_tolerance(self):
        """Regression guard: no combination of target_value/tolerance can
        make an unavailable metric look 'within_tolerance' — that flag must
        be hardcoded False on the unavailable path, not derived from a
        residual computation that could be zero by coincidence."""
        for target_value in (0.0, 100.0, -50.0):
            with self.subTest(target_value=target_value):
                targets = [{
                    "parameter": "isp", "target_value": target_value,
                    "tolerance_pct": 5.0, "priority": "primary",
                }]
                _, details = _target_match_score(targets, {"Isp_s": None})
                self.assertFalse(details[0]["within_tolerance"])


if __name__ == "__main__":
    unittest.main()
