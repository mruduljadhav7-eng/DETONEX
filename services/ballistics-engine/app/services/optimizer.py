"""
Design-of-Experiments composition optimizer for MJ Labs Ballistics Engine.

Strategy:
  1. Coarse simplex grid sweep over composition space (≤5000 evaluations).
  2. Local refinement with scipy.optimize.minimize(method='SLSQP') from the
     top-5 grid seeds; performance constraints enforced via penalty in the
     objective so SLSQP respects them during search.
  3. All refined candidates re-validated through _check_constraints() before
     acceptance — no infeasible result is ever returned.
  4. Return top-10 unique candidates ranked by the objective score.

Supported objectives
--------------------
  maximize_isp          — highest specific impulse (s)
  minimize_sensitivity  — highest impact sensitivity threshold (J) → safest
  maximize_burn_rate    — highest burn rate at reference pressure
  maximize_burn_time    — longest burn duration proxy (ρ / r): denser + slower
  maximize_density      — highest propellant density (g/cm³)
  maximize_c_star       — highest characteristic velocity (m/s)
  weighted_multi        — user-supplied weights across Isp, sensitivity, density

Burn-rate composition dependence
---------------------------------
  Burn rate is approximated as composition-dependent by scaling the reference
  pre-exponential factor (a) with oxidiser mass fraction relative to the 68%
  baseline.  Each 10 percentage-point deviation from baseline shifts the rate
  by ~20%.  This is consistent with the Beckstead-Derr-Price model's sensitivity
  to oxidiser loading and provides meaningful differentiation between blends.

Supported constraint types
--------------------------
  max_fraction   — component mass fraction ≤ value (0-1)
  min_fraction   — component mass fraction ≥ value (0-1)
  min_isp        — Isp ≥ value (s)
  min_impact_j   — impact sensitivity ≥ value (J)
  min_burn_rate  — burn rate at constraint.pressure_mpa ≥ value (mm/s)
  max_burn_rate  — burn rate at constraint.pressure_mpa ≤ value (mm/s)

References
----------
- Gordon, S. & McBride, B.J. (1994). NASA RP-1311.
- Sutton, G.P. & Biblarz, O. (2016). RPE 9th ed. Chapter 6.
- Beckstead, M.W., Derr, R.L. & Price, C.F. (1970). AIAA Journal 8(12).
"""

from __future__ import annotations

import itertools
import logging
from typing import Any, Generator, Iterator

import numpy as np

from app.services.regression import get_reference_law, predict_burn_rate
from app.services.sensitivity import estimate_sensitivity
from app.services.thermochem import compute_thermochemistry

logger = logging.getLogger(__name__)

# ── Types ──────────────────────────────────────────────────────────────────────

ComponentPoolItem = dict[str, Any]   # {component, role, min_fraction, max_fraction}
ConstraintSpec = dict[str, Any]      # {type, component?, value, pressure_mpa?}
WeightSpec = dict[str, float]        # {isp, sensitivity, density, burn_rate}

# Roles considered "oxidiser" for burn-rate scaling
_OXIDISER_ROLES = frozenset({"oxidiser", "oxidizer"})


def _oxidiser_fraction(fractions: np.ndarray, pool: list[ComponentPoolItem]) -> float:
    """Return total oxidiser mass fraction from the normalised fractions array."""
    total = fractions.sum()
    if total < 1e-9:
        return 0.0
    normed = fractions / total
    return float(sum(
        normed[i]
        for i, item in enumerate(pool)
        if item.get("role", "").lower().strip() in _OXIDISER_ROLES
    ))


def _composition_burn_rate(
    fractions: np.ndarray,
    pool: list[ComponentPoolItem],
    propellant_class: str,
    pressure_mpa: float,
) -> float:
    """
    Compute a composition-dependent burn rate (mm/s) at the given pressure.

    The pre-exponential coefficient (a) of the reference Vieille law is scaled
    by the oxidiser fraction relative to the 68% baseline used to fit most
    composite-propellant regression data.  Each ±10 percentage-point departure
    from 68% changes the rate by ±20% (linear approximation).

    r(P) = a_eff · P^n
    a_eff = a_ref · clip(1 + 2·(ox - 0.68), 0.1, 3.0)
    """
    ref_law = get_reference_law(propellant_class) or {"a": 5.0, "n": 0.35}
    ox = _oxidiser_fraction(fractions, pool)
    scale = float(np.clip(1.0 + 2.0 * (ox - 0.68), 0.1, 3.0))
    a_eff = float(ref_law["a"]) * scale
    return predict_burn_rate(pressure_mpa, a_eff, ref_law["n"])


def _eval_candidate(
    fractions: np.ndarray,
    pool: list[ComponentPoolItem],
    propellant_class: str,
    chamber_pressure_mpa: float,
) -> dict[str, Any] | None:
    """
    Evaluate a composition given as an ndarray of mass fractions.

    Returns a dict with Isp_s, c_star_m_s, density_g_cm3, impact_j,
    burn_rate_mm_s (composition-dependent, at chamber_pressure_mpa),
    and ref_law for burn-rate constraint evaluation at other pressures.
    Returns None on failure.
    """
    total = float(fractions.sum())
    if total < 1e-6:
        return None
    normed = fractions / total

    comps = []
    for i, item in enumerate(pool):
        frac = float(normed[i])
        if frac < 1e-4:
            continue
        comps.append({
            "component": item["component"],
            "role":      item["role"],
            "mass_fraction": frac,
        })
    if len(comps) < 2:
        return None

    try:
        tc = compute_thermochemistry(comps, propellant_class, chamber_pressure_mpa)
        sens = estimate_sensitivity(comps, propellant_class)

        ref_law = get_reference_law(propellant_class) or {"a": 5.0, "n": 0.35}
        # Composition-dependent burn rate: scale 'a' by oxidiser loading
        burn_rate = _composition_burn_rate(
            fractions, pool, propellant_class, chamber_pressure_mpa
        )

        return {
            "Isp_s":          tc.get("Isp_s") or 0.0,
            "c_star_m_s":     tc.get("c_star_m_s") or 0.0,
            "T_flame_K":      tc.get("T_flame_K") or 0.0,
            "density_g_cm3":  tc.get("density_g_cm3") or 1.6,
            "impact_j":       sens.get("impact_j") or 0.0,
            "friction_n":     sens.get("friction_n") or 0.0,
            "esd_mj":         sens.get("esd_mj") or 0.0,
            "burn_rate_mm_s": burn_rate,
            "ref_law":        ref_law,
            "provenance_tc":  tc.get("provenance", "stub_heuristic"),
        }
    except Exception as exc:
        logger.debug("Candidate eval failed: %s", exc)
        return None


def _burn_rate_at(
    fractions: np.ndarray,
    pool: list[ComponentPoolItem],
    propellant_class: str,
    pressure_mpa: float,
) -> float:
    """Evaluate composition-dependent burn rate (mm/s) at an arbitrary pressure."""
    return _composition_burn_rate(fractions, pool, propellant_class, pressure_mpa)


def _check_constraints(
    fractions: np.ndarray,
    pool: list[ComponentPoolItem],
    constraints: list[ConstraintSpec],
    metrics: dict[str, Any],
    chamber_pressure_mpa: float,
    propellant_class: str = "composite",
) -> bool:
    """Return True if all constraints are satisfied."""
    names = [item["component"].lower().strip() for item in pool]

    for c in constraints:
        ctype = c.get("type", "")
        val   = float(c.get("value", 0.0))

        if ctype == "max_fraction":
            comp_name = (c.get("component") or "").lower().strip()
            for i, n in enumerate(names):
                if comp_name in n or n in comp_name:
                    if fractions[i] > val + 1e-6:
                        return False

        elif ctype == "min_fraction":
            comp_name = (c.get("component") or "").lower().strip()
            for i, n in enumerate(names):
                if comp_name in n or n in comp_name:
                    if fractions[i] < val - 1e-6:
                        return False

        elif ctype == "min_isp":
            if (metrics.get("Isp_s") or 0.0) < val:
                return False

        elif ctype == "min_impact_j":
            if (metrics.get("impact_j") or 0.0) < val:
                return False

        elif ctype == "min_burn_rate":
            # Evaluate burn rate at the constraint-specific pressure if provided,
            # else fall back to chamber pressure.
            pressure = float(c.get("pressure_mpa") or chamber_pressure_mpa)
            br = _burn_rate_at(fractions, pool, propellant_class, pressure)
            if br < val:
                return False

        elif ctype == "max_burn_rate":
            pressure = float(c.get("pressure_mpa") or chamber_pressure_mpa)
            br = _burn_rate_at(fractions, pool, propellant_class, pressure)
            if br > val:
                return False

    return True


def _objective_fn(
    objective: str,
    weights: WeightSpec | None,
    metrics: dict[str, Any],
) -> float:
    """Return a scalar score (higher = better)."""
    isp    = metrics.get("Isp_s", 0.0) or 0.0
    sens   = metrics.get("impact_j", 0.0) or 0.0
    dens   = metrics.get("density_g_cm3", 1.6) or 1.6
    br     = metrics.get("burn_rate_mm_s", 0.0) or 0.0
    cstar  = metrics.get("c_star_m_s", 0.0) or 0.0

    if objective == "maximize_isp":
        return isp
    if objective == "minimize_sensitivity":
        return sens
    if objective == "maximize_burn_rate":
        return br
    if objective == "maximize_burn_time":
        # Proxy for burn duration: denser propellant with slower burn rate
        # burns longer for the same mass/grain geometry.
        # burn_time ∝ ρ / r  (units: g·s / cm³·mm)
        if br < 1e-6:
            return 0.0
        return dens / br
    if objective == "maximize_density":
        return dens
    if objective == "maximize_c_star":
        return cstar
    if objective == "weighted_multi" and weights:
        w_isp  = weights.get("isp", 0.5)
        w_sens = weights.get("sensitivity", 0.25)
        w_dens = weights.get("density", 0.15)
        w_br   = weights.get("burn_rate", 0.10)
        isp_n  = isp / 300.0
        sens_n = min(sens / 100.0, 1.0)
        dens_n = dens / 2.0
        br_n   = min(br / 20.0, 1.0)
        return w_isp * isp_n + w_sens * sens_n + w_dens * dens_n + w_br * br_n
    return isp


def _unique_perms(combo: tuple[int, ...]) -> Iterator[tuple[int, ...]]:
    """
    Lazily yield all unique permutations of *combo* using backtracking.

    Unlike ``set(itertools.permutations(combo))``, this never materialises all
    n! permutations in memory and terminates early via generator exhaustion,
    so the caller can break after reaching max_evals without paying the full
    combinatorial cost.
    """
    arr = sorted(combo)
    n = len(arr)
    used = [False] * n
    buf = [0] * n

    def _bt(pos: int) -> Generator[tuple[int, ...], None, None]:
        if pos == n:
            yield tuple(buf)
            return
        prev = -1
        for i in range(n):
            if used[i] or arr[i] == prev:
                continue
            prev = arr[i]
            used[i] = True
            buf[pos] = arr[i]
            yield from _bt(pos + 1)
            used[i] = False

    yield from _bt(0)


def _project_to_simplex_with_bounds(
    x: np.ndarray,
    lo: np.ndarray,
    hi: np.ndarray,
    max_iter: int = 20,
) -> np.ndarray:
    """
    Project x onto the intersection of the probability simplex (sum=1) and
    the per-component bounds [lo, hi] via iterative clip-and-renormalise.

    After convergence, all components lie within [lo, hi] and sum ≈ 1.
    A final hard clip ensures strict bound satisfaction.
    """
    x = np.clip(x, lo, hi)
    for _ in range(max_iter):
        s = x.sum()
        if s < 1e-9:
            break
        x = x / s
        x_clipped = np.clip(x, lo, hi)
        if np.allclose(x, x_clipped, atol=1e-9):
            break
        x = x_clipped
    return np.clip(x, lo, hi)


def _grid_search(
    pool: list[ComponentPoolItem],
    propellant_class: str,
    chamber_pressure_mpa: float,
    objective: str,
    weights: WeightSpec | None,
    constraints: list[ConstraintSpec],
    max_evals: int = 5000,
    progress_callback: Any = None,
    progress_interval: int = 100,
) -> tuple[list[tuple[float, np.ndarray, dict[str, Any]]], int]:
    """
    Coarse simplex-grid sweep.

    Returns ``(results, total_evals_attempted)`` where results is a list of
    ``(score, fractions, metrics)`` for feasible candidates sorted descending,
    and ``total_evals_attempted`` is the actual count of physics evaluations
    performed (including infeasible compositions), bounded by ``max_evals``.

    Unique permutations are generated lazily via ``_unique_perms`` so that the
    caller's ``max_evals`` budget is respected without materialising all n!
    arrangements for each multiset in memory.
    """
    n = len(pool)
    if n < 2:
        return [], 0

    lo = np.array([float(item.get("min_fraction", 0.0)) for item in pool])
    hi = np.array([float(item.get("max_fraction", 1.0)) for item in pool])

    step = 0.05 if n <= 4 else 0.10
    ticks_per_dim = int(round(1.0 / step)) + 1
    target_ticks = int(round(1.0 / step))

    results: list[tuple[float, np.ndarray, dict[str, Any]]] = []
    evals = 0

    for combo in itertools.combinations_with_replacement(range(ticks_per_dim), n):
        if evals >= max_evals:
            break
        if sum(combo) != target_ticks:
            continue
        for perm in _unique_perms(combo):
            if evals >= max_evals:
                break
            fracs = np.array(perm, dtype=float) * step
            if np.any(fracs < lo - 1e-6) or np.any(fracs > hi + 1e-6):
                continue
            metrics = _eval_candidate(fracs, pool, propellant_class, chamber_pressure_mpa)
            evals += 1
            if metrics is not None and _check_constraints(
                fracs, pool, constraints, metrics, chamber_pressure_mpa, propellant_class
            ):
                score = _objective_fn(objective, weights, metrics)
                results.append((score, fracs.copy(), metrics))
            if progress_callback is not None and evals % progress_interval == 0:
                top_score = max(r[0] for r in results) if results else None
                progress_callback(evals, len(results), top_score)

    results.sort(key=lambda x: x[0], reverse=True)
    return results, evals


def _slsqp_refine(
    seed_fracs: np.ndarray,
    pool: list[ComponentPoolItem],
    propellant_class: str,
    chamber_pressure_mpa: float,
    objective: str,
    weights: WeightSpec | None,
    constraints: list[ConstraintSpec],
) -> tuple[float, np.ndarray, dict[str, Any]] | None:
    """
    Local SLSQP refinement from a seed composition.

    Fraction constraints are encoded as scipy inequality constraints so SLSQP
    can satisfy them geometrically. Performance constraints (min_isp,
    min_impact_j, min/max_burn_rate) are enforced via a large penalty term in
    the objective. The refined result is always re-validated through
    _check_constraints() before being returned; infeasible candidates are
    discarded.
    """
    try:
        from scipy.optimize import minimize  # type: ignore
    except ImportError:
        logger.warning("scipy not available; skipping SLSQP refinement")
        return None

    n = len(pool)
    lo = np.array([float(item.get("min_fraction", 0.0)) for item in pool])
    hi = np.array([float(item.get("max_fraction", 1.0)) for item in pool])
    names = [item["component"].lower().strip() for item in pool]

    PENALTY = 1e4

    def neg_obj(x: np.ndarray) -> float:
        metrics = _eval_candidate(x, pool, propellant_class, chamber_pressure_mpa)
        if metrics is None:
            return PENALTY

        base = -_objective_fn(objective, weights, metrics)
        penalty = 0.0

        for c in constraints:
            ctype = c.get("type", "")
            val   = float(c.get("value", 0.0))

            if ctype == "min_isp":
                isp = float(metrics.get("Isp_s") or 0.0)
                if isp < val:
                    penalty += PENALTY * (val - isp) / max(val, 1.0)

            elif ctype == "min_impact_j":
                imp = float(metrics.get("impact_j") or 0.0)
                if imp < val:
                    penalty += PENALTY * (val - imp) / max(val, 1.0)

            elif ctype == "min_burn_rate":
                pressure = float(c.get("pressure_mpa") or chamber_pressure_mpa)
                br = _burn_rate_at(x, pool, propellant_class, pressure)
                if br < val:
                    penalty += PENALTY * (val - br) / max(val, 1.0)

            elif ctype == "max_burn_rate":
                pressure = float(c.get("pressure_mpa") or chamber_pressure_mpa)
                br = _burn_rate_at(x, pool, propellant_class, pressure)
                if br > val:
                    penalty += PENALTY * (br - val) / max(val, 1.0)

        return base + penalty

    scipy_constraints: list[dict[str, Any]] = [
        {"type": "eq", "fun": lambda x: float(x.sum()) - 1.0},
    ]

    for c in constraints:
        ctype = c.get("type", "")
        val   = float(c.get("value", 0.0))

        if ctype == "max_fraction":
            comp_name = (c.get("component") or "").lower().strip()
            idxs = [i for i, nm in enumerate(names) if comp_name in nm or nm in comp_name]
            for idx in idxs:
                def _max_frac_fn(x, _idx=idx, _val=val):
                    return _val - x[_idx]
                scipy_constraints.append({"type": "ineq", "fun": _max_frac_fn})

        elif ctype == "min_fraction":
            comp_name = (c.get("component") or "").lower().strip()
            idxs = [i for i, nm in enumerate(names) if comp_name in nm or nm in comp_name]
            for idx in idxs:
                def _min_frac_fn(x, _idx=idx, _val=val):
                    return x[_idx] - _val
                scipy_constraints.append({"type": "ineq", "fun": _min_frac_fn})

    bounds = [(float(lo[i]), float(hi[i])) for i in range(n)]

    try:
        result = minimize(
            neg_obj,
            seed_fracs,
            method="SLSQP",
            bounds=bounds,
            constraints=scipy_constraints,
            options={"maxiter": 200, "ftol": 1e-6},
        )
        if not result.success:
            logger.debug("SLSQP did not converge: %s", result.message)

        x = _project_to_simplex_with_bounds(result.x, lo, hi)

        metrics = _eval_candidate(x, pool, propellant_class, chamber_pressure_mpa)
        if metrics is None:
            return None

        if not _check_constraints(
            x, pool, constraints, metrics, chamber_pressure_mpa, propellant_class
        ):
            logger.debug("SLSQP refined candidate failed constraint check; discarding")
            return None

        score = _objective_fn(objective, weights, metrics)
        return score, x, metrics

    except Exception as exc:
        logger.debug("SLSQP refinement failed: %s", exc)
        return None


def _dedupe(
    candidates: list[tuple[float, np.ndarray, dict[str, Any]]],
    tol: float = 0.05,
) -> list[tuple[float, np.ndarray, dict[str, Any]]]:
    """Remove near-duplicate compositions (L∞ distance < tol)."""
    kept: list[tuple[float, np.ndarray, dict[str, Any]]] = []
    for score, fracs, metrics in candidates:
        is_dup = any(np.max(np.abs(fracs - k[1])) < tol for k in kept)
        if not is_dup:
            kept.append((score, fracs, metrics))
    return kept


def run_optimizer(
    pool: list[ComponentPoolItem],
    objective: str = "maximize_isp",
    weights: WeightSpec | None = None,
    constraints: list[ConstraintSpec] | None = None,
    propellant_class: str = "composite",
    chamber_pressure_mpa: float = 7.0,
    top_n: int = 10,
    progress_callback: Any = None,
) -> dict[str, Any]:
    """
    Main entry point for the composition optimizer.

    Args:
        pool:                 List of component descriptors with optional fraction bounds.
        objective:            Optimization objective identifier.
        weights:              Weights for weighted_multi objective {isp, sensitivity, …}.
        constraints:          List of constraint specifications.
        propellant_class:     Propellant class string passed to thermochem/sensitivity.
        chamber_pressure_mpa: Reference chamber pressure for evaluation (MPa).
        top_n:                Number of top candidates to return.

    Returns:
        dict with candidates list (top_n, ranked), n_evaluated, n_feasible,
        objective, provenance, note, and burn_time_s for maximize_burn_time candidates.
    """
    constraints = constraints or []

    if len(pool) < 2:
        return {
            "candidates": [],
            "n_evaluated": 0,
            "n_feasible": 0,
            "objective": objective,
            "provenance": "optimizer_grid_slsqp",
            "note": "Need at least 2 components in the pool.",
        }

    logger.info(
        "Optimizer start: %d components, objective=%s, constraints=%d",
        len(pool), objective, len(constraints),
    )

    grid_results, grid_evals = _grid_search(
        pool, propellant_class, chamber_pressure_mpa,
        objective, weights, constraints, max_evals=5000,
        progress_callback=progress_callback,
    )
    n_feasible = len(grid_results)

    n_refinement_attempts = min(5, len(grid_results))
    refined: list[tuple[float, np.ndarray, dict[str, Any]]] = []
    for _, seed_fracs, _ in grid_results[:5]:
        res = _slsqp_refine(
            seed_fracs, pool, propellant_class, chamber_pressure_mpa,
            objective, weights, constraints,
        )
        if res is not None:
            refined.append(res)

    all_candidates = grid_results + refined
    all_candidates.sort(key=lambda x: x[0], reverse=True)
    all_candidates = _dedupe(all_candidates)[:top_n]

    candidates_out: list[dict[str, Any]] = []
    for rank, (score, fracs, metrics) in enumerate(all_candidates, start=1):
        total = float(fracs.sum())
        normed = fracs / total if total > 1e-6 else fracs
        composition = [
            {
                "component":     pool[i]["component"],
                "role":          pool[i]["role"],
                "mass_fraction": round(float(normed[i]), 4),
            }
            for i in range(len(pool))
            if float(normed[i]) > 1e-4
        ]
        br = float(metrics.get("burn_rate_mm_s", 0.0) or 0.0)
        dens = float(metrics.get("density_g_cm3", 0.0) or 0.0)
        burn_time_proxy = round(dens / br, 4) if br > 1e-6 else None

        candidates_out.append({
            "rank":            rank,
            "score":           round(float(score), 4),
            "composition":     composition,
            "isp_s":           round(float(metrics.get("Isp_s", 0.0) or 0.0), 1),
            "c_star_m_s":      round(float(metrics.get("c_star_m_s", 0.0) or 0.0), 1),
            "t_flame_k":       round(float(metrics.get("T_flame_K", 0.0) or 0.0), 0),
            "density_g_cm3":   round(float(metrics.get("density_g_cm3", 0.0) or 0.0), 3),
            "impact_j":        round(float(metrics.get("impact_j", 0.0) or 0.0), 1),
            "friction_n":      round(float(metrics.get("friction_n", 0.0) or 0.0), 1),
            "burn_rate_mm_s":  round(br, 2),
            "burn_time_proxy": burn_time_proxy,
            "provenance_tc":   metrics.get("provenance_tc", "stub_heuristic"),
        })

    logger.info(
        "Optimizer done: %d feasible from grid, %d after refinement, top_n=%d",
        n_feasible, len(all_candidates), len(candidates_out),
    )

    return {
        "candidates":  candidates_out,
        "n_evaluated": grid_evals + n_refinement_attempts,
        "n_feasible":  n_feasible,
        "objective":   objective,
        "provenance":  "optimizer_grid_slsqp",
        "note": (
            f"Coarse simplex-grid sweep ({n_feasible} feasible candidates) "
            f"followed by SLSQP local refinement from top-5 seeds. "
            f"Burn rate is composition-dependent (oxidiser-loading scaled). "
            f"All candidates re-validated against constraints before acceptance. "
            f"Thermochemistry via RocketCEA or heuristic stub; sensitivity from open-literature data. "
            f"Results are screening estimates — validate with full CEA and laboratory testing."
        ),
    }
