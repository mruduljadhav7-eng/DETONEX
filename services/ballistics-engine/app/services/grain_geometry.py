"""
Grain geometry and regression burn-back model for solid rocket motors.

Computes burning surface area (Ab) and Klemmung ratio (Kn = Ab/At) as functions
of web fraction for four grain types:

  BATES       — Ballistic Test and Evaluation System cylindrical bore segments
  Finocyl     — Fin-and-cylinder variant (simplified analytical model)
  Star        — Wagon-wheel / star port grain (simplified neutral-burn model)
  End-burning — Cigarette-type, single-face regression

References
----------
- Sutton, G.P. & Biblarz, O. (2016). Rocket Propulsion Elements, 9th ed. Wiley.
  §9.3–9.4: Grain design and burn-back analysis.
- Nakka, R. (2023). Solid Rocket Motor Theory — Grain Design.
  https://www.nakka-rocketry.net
- Humble, R.W., Henry, G.N. & Larson, W.J. (1995). Space Propulsion Analysis
  and Design. McGraw-Hill. Chapter 5.
- Willcox, M.A. et al. (2007). Solid Propellant Grain Design and Burnback
  Simulation Using a Minimum Distance Function. J. Propulsion & Power 23(2).
"""

from __future__ import annotations

import logging
import math
from typing import Any

import numpy as np

logger = logging.getLogger(__name__)

_DEFAULT_KN_TARGET = 150.0  # typical AP/HTPB design target (dimensionless)


# ── Internal burn-area functions ────────────────────────────────────────────


def _bates_ab_cm2(web_frac: float, OD: float, port_d: float,
                  L_seg: float, N_seg: int) -> float:
    """
    BATES grain burning surface at given web fraction.

    Both the cylindrical bore and annular end faces regress simultaneously.
    Units: OD, port_d, L_seg in mm → result in cm².
    """
    web_max = (OD - port_d) / 2.0          # radial web thickness (mm)
    w = web_frac * web_max                  # burned radial web (mm)
    id_cur = port_d + 2.0 * w              # current port diameter (mm)
    l_cur = max(L_seg - 2.0 * w, 0.0)     # remaining length (both ends recede)

    Ab_bore = math.pi * id_cur * l_cur * N_seg          # mm²
    Ab_ends = 2.0 * (math.pi / 4.0) * max(OD**2 - id_cur**2, 0.0) * N_seg
    return max((Ab_bore + Ab_ends) / 100.0, 0.0)        # → cm²


def _finocyl_ab_cm2(web_frac: float, OD: float, port_d: float,
                    L_seg: float, N_seg: int, n_fins: int) -> float:
    """
    Finocyl grain: BATES bore + trapezoidal fins extending from the port outward.

    Fins are progressively uncovered as the bore grows.  Fin height is modelled
    as half the radial web thickness (fins reach the mid-point of the grain).
    This gives the characteristic progressive-then-neutral burn profile.
    """
    web_max = (OD - port_d) / 2.0
    w = web_frac * web_max
    id_cur = port_d + 2.0 * w
    l_cur = max(L_seg - 2.0 * w, 0.0)

    Ab_bore = math.pi * id_cur * l_cur * N_seg
    Ab_ends = 2.0 * (math.pi / 4.0) * max(OD**2 - id_cur**2, 0.0) * N_seg

    fin_height = (OD - port_d) / 4.0           # half web — fins reach mid-grain
    exposed_frac = min(w / max(fin_height, 1e-9), 1.0)  # fraction of fin exposed
    fin_area_per_seg = (
        2.0 * n_fins * fin_height * exposed_frac * l_cur  # both fin faces
    )
    Ab_fins = fin_area_per_seg * N_seg

    return max((Ab_bore + Ab_ends + Ab_fins) / 100.0, 0.0)


def _star_ab_cm2(web_frac: float, OD: float, port_d: float,
                 L_seg: float, N_seg: int, n_star_points: int,
                 star_half_angle_deg: float = 30.0,
                 fin_depth_fraction: float = 0.6) -> float:
    """
    Star / wagon-wheel grain — true analytical two-phase burn-back geometry.

    Geometry
    --------
    N fins project radially outward from the central bore, each with a
    triangular cross-section defined by half-angle α (angle from fin
    centreline to each slant face).

    Two-phase burn-back (w = radial web burned from port surface)
    -------------------------------------------------------------
    Phase 1  (0 ≤ w ≤ d_f):  fins present
        Burning perimeter = N·2·d_f_cur/cos(α)   [slant faces]
                          + r_cur·(2π − 2N·arctan(d_f_cur·tan(α)/r_cur))  [inter-fin arc]
    Phase 2  (w > d_f):  fins fully consumed, port is a smooth cylinder
        Burning perimeter = 2π·r_cur

    Web parametrisation
    -------------------
    `web_frac` runs from 0 → 1 over the full radial_web = (OD-port_d)/2,
    so Phase 2 is genuinely reachable whenever fin_depth_fraction < 1.

    Reported web_thickness_mm is set to d_f (the fin depth) — the physically
    correct "star-grain web thickness" used in the IB burn-time integral.
    Star grains are designed to operate in Phase 1; the remaining outer shell
    past d_f is typically bonded to the case and does not contribute to thrust.

    End-face inhibition
    -------------------
    End faces are fully inhibited (star grains are cast against inhibited
    end-caps), so no end-burning area is added.

    Parameters
    ----------
    n_star_points       : int   — number of fins / star points (N)
    star_half_angle_deg : float — half-angle α at fin tip in degrees (default 30°)
    fin_depth_fraction  : float — fin depth as fraction of radial_web (default 0.6)

    References
    ----------
    Nakka, R. (2023). Solid Rocket Motor Theory — Grain Design.
    Sutton & Biblarz (2016). Rocket Propulsion Elements, 9th ed., §9.4.
    Humble, Henry & Larson (1995). Space Propulsion Analysis and Design, Ch. 5.
    """
    N = n_star_points
    radial_web = (OD - port_d) / 2.0     # total radial grain web, mm
    r_p = port_d / 2.0                   # initial bore radius, mm

    alpha = math.radians(max(5.0, min(star_half_angle_deg, 75.0)))
    d_f = fin_depth_fraction * radial_web  # fin depth (functional star web), mm

    # w: radial burn distance measured from the initial port surface
    # spans [0, radial_web] with web_frac ∈ [0, 1]
    w = web_frac * radial_web
    r_cur = r_p + w                         # current bore radius, mm
    d_f_cur = max(d_f - w, 0.0)            # remaining fin depth; 0 once fins consumed

    if d_f_cur > 1e-9:
        # Phase 1: fins still present
        # Slant-face contribution: each fin has 2 faces of length d_f_cur/cos(α)
        fin_perim = N * 2.0 * d_f_cur / math.cos(alpha)
        # Inter-fin arc: angular half-width of fin base at r_cur
        #   θ = arctan(d_f_cur · tan(α) / r_cur)
        ang_half = math.atan2(d_f_cur * math.tan(alpha), r_cur)
        arc_angle = max(2.0 * math.pi - 2.0 * N * ang_half, 0.0)
        arc_perim = r_cur * arc_angle
        perim_mm = fin_perim + arc_perim
    else:
        # Phase 2: fins consumed → smooth expanding cylinder
        perim_mm = 2.0 * math.pi * r_cur

    # End faces fully inhibited for star grains — no annular end area added
    Ab_bore = perim_mm * L_seg * N_seg    # mm²
    return max(Ab_bore / 100.0, 0.0)     # → cm²


def _end_burning_ab_cm2(OD: float, N_seg: int) -> float:
    """End-burning (cigarette) grain: constant end-face area per segment."""
    return (math.pi / 4.0) * OD**2 * N_seg / 100.0   # mm² → cm²


def _cylindrical_core_ab_cm2(web_frac: float, OD: float, port_d: float,
                              L_seg: float, N_seg: int) -> float:
    """
    Cylindrical core (tube) grain: only the inner bore burns; end faces are inhibited.

    This produces a purely progressive burn profile because Ab grows as the port
    diameter increases.

    Units: OD, port_d, L_seg in mm → result in cm².
    """
    web_max = (OD - port_d) / 2.0          # radial web thickness (mm)
    w = web_frac * web_max                  # burned radial web (mm)
    id_cur = port_d + 2.0 * w              # current port diameter (mm)
    Ab_bore = math.pi * id_cur * L_seg * N_seg  # bore only — no end burning
    return max(Ab_bore / 100.0, 0.0)        # → cm²


# ── Classification helper ────────────────────────────────────────────────────


def _classify(Ab_list: list[float]) -> str:
    """
    Classify burn profile as neutral / progressive / regressive.

    Compares mean Ab of first-20% vs last-20% of web burn.
    Threshold: ±10% change → progressive or regressive.
    """
    n = len(Ab_list)
    if n < 5:
        return "neutral"
    chunk = max(1, n // 5)
    Ab_start = float(np.mean(Ab_list[:chunk]))
    Ab_end   = float(np.mean(Ab_list[-chunk:]))
    if Ab_start < 1e-12:
        return "neutral"
    ratio = Ab_end / Ab_start
    if ratio > 1.10:
        return "progressive"
    if ratio < 0.90:
        return "regressive"
    return "neutral"


# ── Public API ───────────────────────────────────────────────────────────────


def compute_burn_profile(
    geometry_type: str,
    params: dict[str, Any],
    target_kn: float = _DEFAULT_KN_TARGET,
    n_points: int = 100,
) -> dict[str, Any]:
    """
    Compute the burn-back profile for a solid rocket grain.

    Parameters
    ----------
    geometry_type : str
        One of "bates", "finocyl", "star", "end_burning".
    params : dict
        Grain geometry parameters (see below).  All linear dimensions in mm.
        - outer_diameter_mm : float  (required for all types, default 50)
        - port_diameter_mm  : float  (required for bates/finocyl/star, default 25)
        - segment_length_mm : float  (required for all types, default 200)
        - n_segments        : int    (number of grain segments, default 4)
        - n_fins            : int    (finocyl only, number of fins, default 6)
        - n_star_points     : int    (star only, number of star points, default 5)
    target_kn : float
        Initial Klemmung ratio used to size the virtual nozzle throat (default 150).
    n_points : int
        Number of web-fraction steps in the output arrays (default 100).

    Returns
    -------
    dict with keys:
        web_fraction    : list[float]   — 0.0 … 1.0
        Ab_cm2          : list[float]   — burning surface area at each step (cm²)
        Kn              : list[float]   — Klemmung ratio (Ab/At)
        burn_classification : str       — "neutral" | "progressive" | "regressive"
        web_thickness_mm    : float
        Ab_initial_cm2  : float
        Ab_final_cm2    : float
        Kn_initial      : float
        Kn_final        : float
        throat_area_cm2 : float         — virtual At sized to Kn_initial = target_kn
        geometry_type   : str
        provenance      : str
    """
    try:
        gtype = geometry_type.lower().strip()

        OD     = float(params.get("outer_diameter_mm",  50.0))
        port_d = float(params.get("port_diameter_mm",   25.0))
        L_seg  = float(params.get("segment_length_mm",  200.0))
        N_seg  = max(1, int(params.get("n_segments", 4)))
        n_fins = max(3, int(params.get("n_fins", 6)))
        n_star = max(3, int(params.get("n_star_points", 5)))   # star points
        star_half_angle = float(params.get("star_half_angle_deg", 30.0))
        fin_depth_frac  = float(params.get("fin_depth_fraction", 0.6))

        # Clamp port_d to be strictly inside OD
        port_d = min(port_d, OD * 0.85)
        port_d = max(port_d, OD * 0.10)

        web_fracs = np.linspace(0.0, 1.0, n_points)

        if gtype == "end_burning":
            # Ab is constant; web = L_seg
            Ab_val = _end_burning_ab_cm2(OD, N_seg)
            Ab_list = [Ab_val] * n_points
            web_thickness = L_seg  # entire length is the web
        elif gtype == "cylindrical_core":
            # Inhibited-end tube grain: only bore burns → progressive profile
            Ab_list = [
                _cylindrical_core_ab_cm2(wf, OD, port_d, L_seg, N_seg)
                for wf in web_fracs
            ]
            web_thickness = (OD - port_d) / 2.0
        elif gtype == "finocyl":
            Ab_list = [
                _finocyl_ab_cm2(wf, OD, port_d, L_seg, N_seg, n_fins)
                for wf in web_fracs
            ]
            web_thickness = (OD - port_d) / 2.0
        elif gtype == "star":
            # Star grains burn through the fin-depth zone; the outer annulus
            # (beyond d_f) is case-bonded and inhibited.
            #
            # Phase 2 of _star_ab_cm2 (smooth bore, w > d_f) is intentionally
            # excluded from the exported profile: the case-bonded annulus does
            # not contribute to the thrust surface in operational conditions.
            # Callers requiring Phase-2 data can invoke _star_ab_cm2 directly
            # with wf_phys > fin_depth_frac.
            #
            # web_frac is returned as 0→1 (normalised, consistent with all
            # other grain types and required by the IB time-series interpolator).
            # Physical mapping: wf_phys = norm_wf × fin_depth_frac, which
            # restricts the call to [0, fin_depth_frac] (Phase 1, fin-burning).
            Ab_list = [
                _star_ab_cm2(
                    wf * fin_depth_frac,   # physical web_frac: 0→fin_depth_frac
                    OD, port_d, L_seg, N_seg, n_star,
                    star_half_angle_deg=star_half_angle,
                    fin_depth_fraction=fin_depth_frac,
                )
                for wf in web_fracs        # web_fracs = linspace(0, 1, n_points)
            ]
            # Functional star-grain web = fin depth d_f (IB burn-time scalar:
            # burn_time = web_thickness_mm / burn_rate_mm_s).
            web_thickness = fin_depth_frac * (OD - port_d) / 2.0
        else:
            # Default: BATES
            gtype = "bates"
            Ab_list = [
                _bates_ab_cm2(wf, OD, port_d, L_seg, N_seg)
                for wf in web_fracs
            ]
            web_thickness = (OD - port_d) / 2.0

        Ab_initial = Ab_list[0]
        Ab_final   = Ab_list[-1]

        # Size virtual nozzle throat so Kn_initial = target_kn
        At_cm2 = Ab_initial / target_kn if Ab_initial > 0 else 1.0
        At_cm2 = max(At_cm2, 1e-6)

        Kn_list = [Ab / At_cm2 for Ab in Ab_list]

        classification = _classify(Ab_list)

        return {
            "web_fraction":      web_fracs.tolist(),
            "Ab_cm2":            [round(v, 4) for v in Ab_list],
            "Kn":                [round(v, 2) for v in Kn_list],
            "burn_classification": classification,
            "web_thickness_mm":  round(web_thickness, 3),
            "Ab_initial_cm2":    round(Ab_initial, 4),
            "Ab_final_cm2":      round(Ab_final, 4),
            "Kn_initial":        round(Kn_list[0],  2),
            "Kn_final":          round(Kn_list[-1], 2),
            "throat_area_cm2":   round(At_cm2, 6),
            "geometry_type":     gtype,
            "provenance":        "analytical_burnback",
        }

    except Exception as exc:
        logger.error("grain_geometry.compute_burn_profile failed: %s", exc)
        return {
            "web_fraction": [],
            "Ab_cm2": [],
            "Kn": [],
            "burn_classification": "unknown",
            "web_thickness_mm": 0.0,
            "Ab_initial_cm2": 0.0,
            "Ab_final_cm2": 0.0,
            "Kn_initial": None,
            "Kn_final": None,
            "throat_area_cm2": None,
            "geometry_type": geometry_type,
            "provenance": "analytical_burnback_error",
            "error": str(exc),
        }
