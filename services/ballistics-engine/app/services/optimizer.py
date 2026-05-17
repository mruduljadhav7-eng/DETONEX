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


def _random_simplex_point(
    lo: np.ndarray,
    hi: np.ndarray,
    rng: np.random.Generator,
    max_tries: int = 100,
) -> np.ndarray:
    """
    Draw a uniformly random point on the probability simplex intersected with
    per-component bounds [lo, hi].  Uses Dirichlet sampling with iterative
    clip-and-renormalise as fallback.
    """
    n = len(lo)
    for _ in range(max_tries):
        raw = rng.dirichlet(np.ones(n))
        x = _project_to_simplex_with_bounds(raw, lo, hi)
        if abs(x.sum() - 1.0) < 1e-4:
            return x
    x = np.clip(np.ones(n) / n, lo, hi)
    s = x.sum()
    return x / s if s > 1e-9 else x


def _bayesian_search(
    pool: list[ComponentPoolItem],
    propellant_class: str,
    chamber_pressure_mpa: float,
    objective: str,
    weights: WeightSpec | None,
    constraints: list[ConstraintSpec],
    n_initial_points: int = 50,
    max_evals: int = 300,
    progress_callback: Any = None,
    progress_interval: int = 20,
) -> tuple[list[tuple[float, np.ndarray, dict[str, Any]]], int]:
    """
    Bayesian optimisation over the simplex using a GP surrogate with UCB acquisition.

    Phase 1 — explore: evaluate n_initial_points random compositions.
    Phase 2 — exploit: fit a GP on observed data; repeatedly pick the composition
    that maximises UCB = mean + kappa * std over a random candidate pool.

    Returns (results, total_evals) for feasible candidates, sorted descending.
    """
    try:
        from sklearn.gaussian_process import GaussianProcessRegressor  # type: ignore
        from sklearn.gaussian_process.kernels import Matern  # type: ignore
    except ImportError as exc:
        raise RuntimeError(
            "Bayesian optimisation requires scikit-learn (not installed). "
            "Install it with: pip install scikit-learn"
        ) from exc

    n = len(pool)
    lo = np.array([float(item.get("min_fraction", 0.0)) for item in pool])
    hi = np.array([float(item.get("max_fraction", 1.0)) for item in pool])
    rng = np.random.default_rng(42)

    results: list[tuple[float, np.ndarray, dict[str, Any]]] = []
    X_obs: list[np.ndarray] = []
    y_obs: list[float] = []
    evals = 0

    kappa = 2.0
    GP_REFIT_EVERY = 5
    n_candidates = max(100, n * 30)

    gp = GaussianProcessRegressor(
        kernel=Matern(nu=2.5),
        alpha=1e-4,
        normalize_y=True,
        n_restarts_optimizer=0,
    )
    gp_fitted = False

    def _eval_and_record(x: np.ndarray) -> None:
        nonlocal evals
        metrics = _eval_candidate(x, pool, propellant_class, chamber_pressure_mpa)
        evals += 1
        if metrics is not None and _check_constraints(
            x, pool, constraints, metrics, chamber_pressure_mpa, propellant_class
        ):
            score = _objective_fn(objective, weights, metrics)
            results.append((score, x.copy(), metrics))
            X_obs.append(x.copy())
            y_obs.append(score)
        else:
            X_obs.append(x.copy())
            y_obs.append(0.0)

        if progress_callback is not None and evals % progress_interval == 0:
            top_score = max(r[0] for r in results) if results else None
            progress_callback(evals, len(results), top_score)

    for _ in range(min(n_initial_points, max_evals)):
        x = _random_simplex_point(lo, hi, rng)
        _eval_and_record(x)

    step_since_refit = 0
    while evals < max_evals:
        if len(X_obs) >= 2 and (not gp_fitted or step_since_refit >= GP_REFIT_EVERY):
            try:
                gp.fit(np.array(X_obs), np.array(y_obs))
                gp_fitted = True
                step_since_refit = 0
            except Exception as exc:
                logger.debug("GP fit failed: %s", exc)
                gp_fitted = False

        if gp_fitted:
            try:
                candidates_pool = np.array([
                    _random_simplex_point(lo, hi, rng)
                    for _ in range(n_candidates)
                ])
                mu, sigma = gp.predict(candidates_pool, return_std=True)
                ucb = mu + kappa * sigma
                best_idx = int(np.argmax(ucb))
                x_next = candidates_pool[best_idx]
            except Exception as exc:
                logger.debug("GP predict failed: %s; sampling randomly", exc)
                x_next = _random_simplex_point(lo, hi, rng)
        else:
            x_next = _random_simplex_point(lo, hi, rng)

        _eval_and_record(x_next)
        step_since_refit += 1

    results.sort(key=lambda x: x[0], reverse=True)
    return results, evals


def _genetic_search(
    pool: list[ComponentPoolItem],
    propellant_class: str,
    chamber_pressure_mpa: float,
    objective: str,
    weights: WeightSpec | None,
    constraints: list[ConstraintSpec],
    population_size: int = 60,
    n_generations: int = 40,
    progress_callback: Any = None,
    progress_interval: int = 10,
) -> tuple[list[tuple[float, np.ndarray, dict[str, Any]]], int]:
    """
    Genetic algorithm over the simplex.

    Initialisation: random Dirichlet population.
    Selection:      2-tournament (individual with higher score wins).
    Crossover:      convex interpolation of two parents on the simplex.
    Mutation:       add Dirichlet noise and re-project to simplex bounds.
    Elitism:        top-1 individual is always carried forward.

    Returns (results, total_evals) for feasible candidates, sorted descending.
    """
    n = len(pool)
    lo = np.array([float(item.get("min_fraction", 0.0)) for item in pool])
    hi = np.array([float(item.get("max_fraction", 1.0)) for item in pool])
    rng = np.random.default_rng(0)

    evals = 0
    all_results: list[tuple[float, np.ndarray, dict[str, Any]]] = []
    report_interval = max(1, progress_interval)

    def _score(x: np.ndarray) -> tuple[float, dict[str, Any] | None]:
        metrics = _eval_candidate(x, pool, propellant_class, chamber_pressure_mpa)
        if metrics is None:
            return 0.0, None
        if not _check_constraints(x, pool, constraints, metrics, chamber_pressure_mpa, propellant_class):
            return 0.0, None
        return _objective_fn(objective, weights, metrics), metrics

    pop = np.array([_random_simplex_point(lo, hi, rng) for _ in range(population_size)])
    fitness: list[float] = []
    metrics_cache: list[dict[str, Any] | None] = []
    for ind in pop:
        s, m = _score(ind)
        fitness.append(s)
        metrics_cache.append(m)
        evals += 1
        if m is not None:
            all_results.append((s, ind.copy(), m))

    if progress_callback is not None:
        top_score = max(r[0] for r in all_results) if all_results else None
        progress_callback(evals, len(all_results), top_score)

    for gen in range(n_generations):
        new_pop = []
        new_fitness: list[float] = []
        new_metrics: list[dict[str, Any] | None] = []

        best_idx = int(np.argmax(fitness))
        new_pop.append(pop[best_idx].copy())
        new_fitness.append(fitness[best_idx])
        new_metrics.append(metrics_cache[best_idx])

        while len(new_pop) < population_size:
            i1, i2 = rng.choice(population_size, size=2, replace=False)
            p1 = pop[i1] if fitness[i1] >= fitness[i2] else pop[i2]
            i3, i4 = rng.choice(population_size, size=2, replace=False)
            p2 = pop[i3] if fitness[i3] >= fitness[i4] else pop[i4]

            alpha = rng.uniform(0.3, 0.7)
            child = alpha * p1 + (1 - alpha) * p2

            if rng.random() < 0.2:
                noise = rng.dirichlet(np.ones(n) * 0.5)
                mutation_strength = 0.15 * (1.0 - gen / n_generations)
                child = (1 - mutation_strength) * child + mutation_strength * noise

            child = _project_to_simplex_with_bounds(child, lo, hi)
            s, m = _score(child)
            evals += 1
            new_pop.append(child)
            new_fitness.append(s)
            new_metrics.append(m)
            if m is not None:
                all_results.append((s, child.copy(), m))

        pop = np.array(new_pop)
        fitness = new_fitness
        metrics_cache = new_metrics

        if progress_callback is not None and (gen + 1) % report_interval == 0:
            top_score = max(r[0] for r in all_results) if all_results else None
            progress_callback(evals, len(all_results), top_score)

    all_results.sort(key=lambda x: x[0], reverse=True)
    return all_results, evals


def _pinned_random_search(
    pool: list[ComponentPoolItem],
    propellant_class: str,
    chamber_pressure_mpa: float,
    objective: str,
    weights: WeightSpec | None,
    constraints: list[ConstraintSpec],
    n_samples: int = 500,
    progress_callback: Any = None,
) -> tuple[list[tuple[float, np.ndarray, dict[str, Any]]], int]:
    """
    Dirichlet random search for compositions that contain one or more *pinned*
    components (items with a ``mass_fraction`` value set).  Pinned components
    are held fixed at their declared fractions; the remaining 'free' components
    are sampled with a Dirichlet distribution over the leftover budget.

    Returns ``(results, n_evals)`` in the same format as the other search
    functions.
    """
    n = len(pool)
    pinned_idxs = [i for i in range(n) if pool[i].get("mass_fraction") is not None]
    free_idxs   = [i for i in range(n) if pool[i].get("mass_fraction") is None]

    if not free_idxs:
        return [], 0

    pinned_total = sum(float(pool[i]["mass_fraction"]) for i in pinned_idxs)
    free_budget  = max(0.0, 1.0 - pinned_total)

    lo_free = np.array([float(pool[i].get("min_fraction", 0.0)) for i in free_idxs])
    hi_free = np.array([min(float(pool[i].get("max_fraction", 1.0)), free_budget) for i in free_idxs])
    n_free  = len(free_idxs)

    rng = np.random.default_rng(42)
    results: list[tuple[float, np.ndarray, dict[str, Any]]] = []
    evals = 0
    attempts = 0
    max_attempts = n_samples * 20

    while evals < n_samples and attempts < max_attempts:
        attempts += 1
        raw = rng.dirichlet(np.ones(n_free)) * free_budget
        raw = np.clip(raw, lo_free, hi_free)
        raw_sum = float(raw.sum())
        if raw_sum < 1e-9:
            continue
        raw = raw / raw_sum * free_budget

        full = np.zeros(n)
        for j, i in enumerate(free_idxs):
            full[i] = raw[j]
        for i in pinned_idxs:
            full[i] = float(pool[i]["mass_fraction"])

        metrics = _eval_candidate(full, pool, propellant_class, chamber_pressure_mpa)
        evals += 1
        if metrics is not None and _check_constraints(
            full, pool, constraints, metrics, chamber_pressure_mpa, propellant_class
        ):
            score = _objective_fn(objective, weights, metrics)
            results.append((score, full.copy(), metrics))

        if progress_callback is not None and evals % 50 == 0:
            top_score = max(r[0] for r in results) if results else None
            progress_callback(evals, len(results), top_score)

    results.sort(key=lambda x: x[0], reverse=True)
    return results, evals


def run_optimizer(
    pool: list[ComponentPoolItem],
    objective: str = "maximize_isp",
    weights: WeightSpec | None = None,
    constraints: list[ConstraintSpec] | None = None,
    propellant_class: str = "composite",
    chamber_pressure_mpa: float = 7.0,
    top_n: int = 10,
    method: str = "grid_slsqp",
    n_initial_points: int = 50,
    population_size: int = 60,
    n_generations: int = 40,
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
            "provenance": f"optimizer_{method}",
            "note": "Need at least 2 components in the pool.",
        }

    logger.info(
        "Optimizer start: %d components, objective=%s, constraints=%d, method=%s",
        len(pool), objective, len(constraints), method,
    )

    n_refinement_attempts = 0

    # ── Pin detection: components with a fixed mass_fraction bypass grid/bayesian/genetic ──
    has_pins = any(item.get("mass_fraction") is not None for item in pool)

    if has_pins:
        n_pinned = sum(1 for item in pool if item.get("mass_fraction") is not None)
        search_results, total_evals = _pinned_random_search(
            pool, propellant_class, chamber_pressure_mpa,
            objective, weights, constraints,
            n_samples=500,
            progress_callback=progress_callback,
        )
        n_feasible = len(search_results)
        # SLSQP refinement: clamp pinned bounds tightly so scipy respects the pin
        pinned_pool: list[ComponentPoolItem] = []
        for item in pool:
            d = dict(item)
            if d.get("mass_fraction") is not None:
                pf = float(d["mass_fraction"])
                d["min_fraction"] = pf
                d["max_fraction"] = pf
            pinned_pool.append(d)
        refined: list[tuple[float, np.ndarray, dict[str, Any]]] = []
        for _, seed_fracs, _ in search_results[:5]:
            res = _slsqp_refine(
                seed_fracs, pinned_pool, propellant_class, chamber_pressure_mpa,
                objective, weights, constraints,
            )
            if res is not None:
                refined.append(res)
                n_refinement_attempts += 1
        all_candidates = search_results + refined
        provenance = f"optimizer_{method}_pinned"
        note_method = (
            f"Pin-constrained search ({n_pinned} component(s) fixed, {len(pool) - n_pinned} free). "
            f"Dirichlet random sampling (500 evaluations) over free components "
            f"followed by SLSQP refinement from top-5 seeds."
        )

    elif method == "bayesian":
        max_evals = max(n_initial_points + 200, 300)
        search_results, total_evals = _bayesian_search(
            pool, propellant_class, chamber_pressure_mpa,
            objective, weights, constraints,
            n_initial_points=n_initial_points,
            max_evals=max_evals,
            progress_callback=progress_callback,
        )
        n_feasible = len(search_results)
        refined: list[tuple[float, np.ndarray, dict[str, Any]]] = []
        for _, seed_fracs, _ in search_results[:5]:
            res = _slsqp_refine(
                seed_fracs, pool, propellant_class, chamber_pressure_mpa,
                objective, weights, constraints,
            )
            if res is not None:
                refined.append(res)
                n_refinement_attempts += 1
        all_candidates = search_results + refined
        provenance = "optimizer_bayesian"
        note_method = (
            f"Bayesian GP-UCB optimisation ({n_initial_points} initial random points, "
            f"{max_evals} total evaluations) followed by SLSQP refinement from top-5 seeds."
        )

    elif method == "genetic":
        search_results, total_evals = _genetic_search(
            pool, propellant_class, chamber_pressure_mpa,
            objective, weights, constraints,
            population_size=population_size,
            n_generations=n_generations,
            progress_callback=progress_callback,
        )
        n_feasible = len(search_results)
        refined = []
        for _, seed_fracs, _ in search_results[:5]:
            res = _slsqp_refine(
                seed_fracs, pool, propellant_class, chamber_pressure_mpa,
                objective, weights, constraints,
            )
            if res is not None:
                refined.append(res)
                n_refinement_attempts += 1
        all_candidates = search_results + refined
        provenance = "optimizer_genetic"
        note_method = (
            f"Genetic algorithm ({population_size} individuals × {n_generations} generations, "
            f"tournament selection + simplex crossover + Dirichlet mutation) "
            f"followed by SLSQP refinement from top-5 seeds."
        )

    else:
        grid_results, total_evals = _grid_search(
            pool, propellant_class, chamber_pressure_mpa,
            objective, weights, constraints, max_evals=5000,
            progress_callback=progress_callback,
        )
        n_feasible = len(grid_results)
        refined = []
        for _, seed_fracs, _ in grid_results[:5]:
            res = _slsqp_refine(
                seed_fracs, pool, propellant_class, chamber_pressure_mpa,
                objective, weights, constraints,
            )
            if res is not None:
                refined.append(res)
                n_refinement_attempts += 1
        all_candidates = grid_results + refined
        provenance = "optimizer_grid_slsqp"
        note_method = "Coarse simplex-grid sweep followed by SLSQP local refinement from top-5 seeds."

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
        "Optimizer done: method=%s, %d feasible, %d after refinement, top_n=%d",
        method, n_feasible, len(all_candidates), len(candidates_out),
    )

    # ── before_after comparison: baseline (equal-split / pinned) vs rank-1 ──────
    before_after: list[dict[str, Any]] | None = None
    if all_candidates:
        best_fracs = all_candidates[0][1]
        best_total = float(best_fracs.sum())
        best_normed = best_fracs / best_total if best_total > 1e-6 else best_fracs

        pinned_idxs = [i for i, item in enumerate(pool) if item.get("mass_fraction") is not None]
        free_idxs   = [i for i, item in enumerate(pool) if item.get("mass_fraction") is None]
        pinned_total_ba = sum(float(pool[i]["mass_fraction"]) for i in pinned_idxs) if pinned_idxs else 0.0
        free_budget_ba  = max(0.0, 1.0 - pinned_total_ba)
        n_free_ba = len(free_idxs)

        before_fracs = np.zeros(len(pool))
        for i in pinned_idxs:
            before_fracs[i] = float(pool[i]["mass_fraction"])
        if n_free_ba > 0:
            equal_split = free_budget_ba / n_free_ba
            for i in free_idxs:
                before_fracs[i] = equal_split

        before_after = [
            {
                "component":       pool[i]["component"],
                "role":            pool[i]["role"],
                "before_fraction": round(float(before_fracs[i]), 4),
                "after_fraction":  round(float(best_normed[i]), 4),
            }
            for i in range(len(pool))
        ]

    return {
        "candidates":   candidates_out,
        "n_evaluated":  total_evals + n_refinement_attempts,
        "n_feasible":   n_feasible,
        "objective":    objective,
        "provenance":   provenance,
        "before_after": before_after,
        "note": (
            f"{note_method} "
            f"Burn rate is composition-dependent (oxidiser-loading scaled). "
            f"All candidates re-validated against constraints before acceptance. "
            f"Thermochemistry via RocketCEA or heuristic stub; sensitivity from open-literature data. "
            f"Results are screening estimates — validate with full CEA and laboratory testing."
        ),
    }
