"""
Non-equilibrium nozzle loss corrections applied on top of CEA equilibrium Isp.

Four correction factors are applied sequentially to convert the theoretical
vacuum Isp (from CEA chemical equilibrium) to a delivered Isp that better
represents real-world nozzle performance:

  1. Combustion efficiency   — fraction of propellant heat actually released
  2. Two-phase particle drag — momentum loss from condensed-phase Al₂O₃ particles
  3. Divergence correction   — non-axial exit momentum in a finite-angle nozzle
  4. Heat loss               — conductive/convective transfer to chamber and nozzle walls

Additionally, a sea-level (or arbitrary-altitude) Isp correction is provided:
  Isp(h) = Isp_vac_delivered - P_a(h) × ε × c* / (P_c × g0)
where P_a(h) is the ISA ambient pressure at altitude h, ε is the nozzle
expansion ratio (Ae/At), c* is the characteristic velocity, P_c is chamber
pressure, and g0 = 9.80665 m/s².  Reference: Sutton RPE §3-3, eq. 3-30.

References
----------
- Sutton, G.P. & Biblarz, O. (2016). Rocket Propulsion Elements (9th ed.).
  John Wiley & Sons. [§3-1, §3-3, §3-4, eq. 3-30, Table 3-4]
- Hermsen, R.W. (1981). Aluminum oxide particle size for solid rocket motor
  performance prediction. J. Spacecraft 18(6), 483-490.
- NASA SP-8064 (1975). Solid Propellant Multiple Use Nozzle Investigations.
- Kubota, N. (2015). Propellants and Explosives (3rd ed.). Wiley-VCH. [§2-5]
- ICAO (1993). Manual of the ICAO Standard Atmosphere (3rd ed.). Doc 7488.
"""
from __future__ import annotations

import math
from typing import Any


# ── Two-phase condensed-phase particle drag ────────────────────────────────────
# Aluminium combustion produces condensed-phase Al₂O₃ droplets/particles that
# lag behind the expanding gas flow.  The resulting velocity / temperature
# disequilibrium reduces effective exhaust velocity.
#
# Loss coefficient from Hermsen (1981) Table I: ~1 % Isp penalty per 10 wt-%
# aluminium loading for a representative 2–5 µm particle size distribution.
# We cap the correction at 5 % (physically, very high Al loadings >40 % are
# never used; the cap prevents runaway on pathological inputs).

_TWO_PHASE_LOSS_COEFF = 0.10   # fractional Isp loss per unit Al mass-fraction
_TWO_PHASE_MAX_LOSS   = 0.05   # absolute cap: 5 %

_AL_ALIASES = frozenset({"aluminum", "aluminium", "al", "aluminum powder",
                          "aluminium powder", "al powder"})


def _two_phase_loss_pct(components: list[dict[str, Any]]) -> float:
    """Return estimated two-phase Isp loss (%) from condensed Al₂O₃ drag."""
    total = sum(float(c.get("mass_fraction", 0.0)) for c in components)
    if total <= 0.0:
        return 0.0
    al_frac = sum(
        float(c.get("mass_fraction", 0.0)) / total
        for c in components
        if c.get("component", "").lower().strip() in _AL_ALIASES
    )
    loss = min(al_frac * _TWO_PHASE_LOSS_COEFF, _TWO_PHASE_MAX_LOSS)
    return round(loss * 100.0, 2)


# ── Divergence correction ──────────────────────────────────────────────────────
# For a bell nozzle the effective divergence half-angle α decreases as the
# expansion ratio ε = Ae/At grows (longer, more gradual expansion).
# Sutton Table 3-4 gives representative values; we linearly interpolate:
#   ε =  8  →  α ≈ 15°
#   ε = 40  →  α ≈  8°
# The divergence efficiency factor is (Sutton eq. 3-30):
#   λ = (1 + cos α) / 2
# For ε < 8 we clamp α ≤ 17°; for ε > 40 we clamp α ≥ 6°.

_EPS_LO = (8.0,  15.0)   # (expansion_ratio, half_angle_deg) low end
_EPS_HI = (40.0,  8.0)   # (expansion_ratio, half_angle_deg) high end


def _divergence_loss_pct(expansion_ratio: float) -> float:
    """Return divergence Isp loss (%) for a bell nozzle at given ε = Ae/At."""
    eps = max(1.0, float(expansion_ratio))
    # Linear interpolation of half-angle between table endpoints
    slope = (_EPS_HI[1] - _EPS_LO[1]) / (_EPS_HI[0] - _EPS_LO[0])
    alpha_deg = _EPS_LO[1] + (eps - _EPS_LO[0]) * slope
    alpha_deg = max(6.0, min(17.0, alpha_deg))          # clamp to physical range
    alpha_rad = math.radians(alpha_deg)
    lam = (1.0 + math.cos(alpha_rad)) / 2.0
    return round((1.0 - lam) * 100.0, 2)


# ── Heat loss ──────────────────────────────────────────────────────────────────
# Conductive and convective heat transfer to chamber walls and nozzle walls
# reduces the available enthalpy.  Representative values from Sutton RPE §4-6
# and NASA SP-8064 §5.  Double-base propellants run at slightly lower flame
# temperatures, leading to lower absolute heat-loss fractions.

_HEAT_LOSS_BY_CLASS: dict[str, float] = {
    "composite":   2.0,   # AP/HTPB, PBAN, etc.  (typical: 1.5–3 %)
    "double_base": 1.5,   # NC/NG                 (typical: 1.0–2.5 %)
    # ── Composition Optimiser Pro: additional classes ──
    "advanced_energetic": 2.2,  # GAP/CL-20 nitramine, higher flame temp -> more loss
    "pbx_type":    2.0,
    "lova":        1.8,
    "triple_base": 1.6,   # NQ dilution lowers flame temp similarly to double-base
    "black_powder": 3.5,  # low-pressure, inefficient combustion, high relative loss
    "an_based":    2.5,   # lower flame temp but poorer combustion efficiency
    "tatb_based":  2.0,
    "melt_cast":   2.0,
    "adn_based":   1.8,
}
_DEFAULT_HEAT_LOSS = 2.0
# Note: black_powder/melt_cast are non-gas-generating propellant classes — the
# Isp/c* "not applicable" short-circuit for them lives upstream in
# thermochem.compute_thermochemistry(), which skips nozzle correction (and CEA)
# entirely for those classes. No additional gating is needed here.


def _heat_loss_pct(propellant_class: str) -> float:
    cls = (propellant_class or "").lower().replace("-", "_").replace(" ", "_")
    tokens = set(cls.split("_"))
    if "advanced" in tokens:
        return _HEAT_LOSS_BY_CLASS["advanced_energetic"]
    if "pbx" in tokens:
        return _HEAT_LOSS_BY_CLASS["pbx_type"]
    if "lova" in tokens:
        return _HEAT_LOSS_BY_CLASS["lova"]
    if "triple" in tokens or "nq" in tokens:
        return _HEAT_LOSS_BY_CLASS["triple_base"]
    if "black" in tokens and "powder" in tokens:
        return _HEAT_LOSS_BY_CLASS["black_powder"]
    if "meltcast" in tokens or ("melt" in tokens and "cast" in tokens) or "compb" in tokens or "octol" in tokens:
        return _HEAT_LOSS_BY_CLASS["melt_cast"]
    if "tatb" in tokens:
        return _HEAT_LOSS_BY_CLASS["tatb_based"]
    if "adn" in tokens:
        return _HEAT_LOSS_BY_CLASS["adn_based"]
    if "an" in tokens:
        return _HEAT_LOSS_BY_CLASS["an_based"]
    if "double" in cls or "nc" in cls or "ng" in cls:
        return _HEAT_LOSS_BY_CLASS["double_base"]
    return _HEAT_LOSS_BY_CLASS.get("composite", _DEFAULT_HEAT_LOSS)


# ── Combustion efficiency ──────────────────────────────────────────────────────
# Fraction of the theoretical heat release that is actually realised in the
# chamber (accounts for incomplete mixing, quench zones, and finite reaction
# rates).  From Sutton RPE §3-1 and Kubota (2015) §2-5.

_COMB_EFF_BY_CLASS: dict[str, float] = {
    "composite":   0.95,  # AP/HTPB: 0.94–0.96 (Sutton Table 3-1)
    "double_base": 0.97,  # NC/NG:   0.96–0.98 (Kubota §2-5)
    # ── Composition Optimiser Pro: additional classes ──
    "advanced_energetic": 0.96,
    "pbx_type":    0.95,
    "lova":        0.94,
    "triple_base": 0.96,
    "black_powder": 0.80,  # low-pressure open-air combustion, substantial incomplete reaction
    "an_based":    0.90,   # AN-based propellants historically show lower c* efficiency
    "tatb_based":  0.93,
    "melt_cast":   0.95,
    "adn_based":   0.95,
}
_DEFAULT_COMB_EFF = 0.95


def _combustion_efficiency(propellant_class: str) -> float:
    cls = (propellant_class or "").lower().replace("-", "_").replace(" ", "_")
    tokens = set(cls.split("_"))
    if "advanced" in tokens:
        return _COMB_EFF_BY_CLASS["advanced_energetic"]
    if "pbx" in tokens:
        return _COMB_EFF_BY_CLASS["pbx_type"]
    if "lova" in tokens:
        return _COMB_EFF_BY_CLASS["lova"]
    if "triple" in tokens or "nq" in tokens:
        return _COMB_EFF_BY_CLASS["triple_base"]
    if "black" in tokens and "powder" in tokens:
        return _COMB_EFF_BY_CLASS["black_powder"]
    if "meltcast" in tokens or ("melt" in tokens and "cast" in tokens) or "compb" in tokens or "octol" in tokens:
        return _COMB_EFF_BY_CLASS["melt_cast"]
    if "tatb" in tokens:
        return _COMB_EFF_BY_CLASS["tatb_based"]
    if "adn" in tokens:
        return _COMB_EFF_BY_CLASS["adn_based"]
    if "an" in tokens:
        return _COMB_EFF_BY_CLASS["an_based"]
    if "double" in cls or "nc" in cls or "ng" in cls:
        return _COMB_EFF_BY_CLASS["double_base"]
    return _COMB_EFF_BY_CLASS.get("composite", _DEFAULT_COMB_EFF)


# ── ISA atmosphere & altitude Isp correction ──────────────────────────────────
# International Standard Atmosphere (ICAO Doc 7488 / ISA 1976).
# Valid troposphere: 0–11 km  (lapse rate 6.5 K/km)
# Valid stratosphere: 11–20 km (isothermal at 216.65 K)
# Above 20 km we apply exponential decay; above 80 km we return 0 (vacuum).

_G0         = 9.80665          # m/s²  — standard gravity
_P0         = 101_325.0        # Pa    — sea-level pressure ISA
_T0         = 288.15           # K     — sea-level temperature ISA
_LAPSE_RATE = 0.0065           # K/m   — tropospheric lapse rate
_T_TROPO    = 216.65           # K     — tropopause temperature (11 km)
_P_TROPO    = 22_632.1         # Pa    — pressure at 11 km tropopause
_T_STRATO   = 216.65           # K     — stratosphere temperature (isothermal)
_SCALE_H    = 6_341.62         # m     — scale height above tropopause (~R·T/Mg)


def isa_pressure_pa(altitude_km: float) -> float:
    """
    Return ISA ambient static pressure (Pa) at the given geometric altitude.

    Parameters
    ----------
    altitude_km : float
        Altitude above mean sea level (km).  Negative values are clamped to 0.
        Values above 80 km return 0 Pa (effectively vacuum).

    Returns
    -------
    float
        Ambient pressure in Pa.
    """
    h_m = max(0.0, float(altitude_km) * 1_000.0)
    if h_m >= 80_000.0:
        return 0.0

    if h_m <= 11_000.0:
        # Troposphere: adiabatic lapse
        return _P0 * (_T0 - _LAPSE_RATE * h_m) ** 5.2561 / (_T0 ** 5.2561)
    else:
        # Stratosphere (11–80 km): isothermal exponential decay
        return _P_TROPO * math.exp(-(h_m - 11_000.0) / _SCALE_H)


def compute_altitude_isp(
    isp_delivered_s: float | None,
    altitude_km: float,
    expansion_ratio: float,
    c_star_m_s: float | None,
    chamber_pressure_mpa: float,
    platform: str = "",
) -> dict[str, Any]:
    """
    Compute Isp at a given altitude (or sea level) using the thrust-equation
    ambient back-pressure correction (Sutton RPE §3-3, eq. 3-30):

        Isp(h) = Isp_vac_delivered − P_a(h) × ε × c* / (P_c × g0)

    The correction is physically meaningful only for convergent-divergent
    nozzles (rocket / missile platforms).  For other platforms or when required
    inputs are unavailable, the result returns None with a note.

    Parameters
    ----------
    isp_delivered_s : float | None
        Delivered vacuum Isp (s) — after non-equilibrium corrections.
    altitude_km : float
        Altitude (km) at which to evaluate ambient Isp.  0 = sea level.
    expansion_ratio : float
        Nozzle area expansion ratio Ae/At.
    c_star_m_s : float | None
        Characteristic velocity c* (m/s).  Falls back to 1_500 m/s if None.
    chamber_pressure_mpa : float
        Chamber pressure (MPa).
    platform : str
        Platform identifier.  Correction applied only to rocket / missile.

    Returns
    -------
    dict with keys:
        isp_sl_s           : float | None — Isp at the requested altitude (s)
        altitude_km        : float
        ambient_pressure_pa: float | None
        provenance         : str
    """
    is_nozzle_platform = (platform or "").lower().strip() in _NOZZLE_PLATFORMS

    if not is_nozzle_platform or isp_delivered_s is None or isp_delivered_s <= 0.0:
        return {
            "isp_sl_s":            None,
            "altitude_km":         float(altitude_km),
            "ambient_pressure_pa": None,
            "provenance":          "altitude_isp_skipped",
        }

    p_amb_pa = isa_pressure_pa(altitude_km)
    p_c_pa   = float(chamber_pressure_mpa) * 1_000_000.0
    eps      = max(1.0, float(expansion_ratio))
    cstar    = float(c_star_m_s) if c_star_m_s and c_star_m_s > 0 else 1_500.0

    # Isp correction from ambient back-pressure (Sutton RPE §3-3)
    correction_s = p_amb_pa * eps * cstar / (p_c_pa * _G0)
    isp_at_alt   = round(max(0.0, isp_delivered_s - correction_s), 1)

    return {
        "isp_sl_s":            isp_at_alt,
        "altitude_km":         float(altitude_km),
        "ambient_pressure_pa": round(p_amb_pa, 1),
        "provenance":          "sutton_rpe_3_3",
    }


# ── Public API ─────────────────────────────────────────────────────────────────

def isp_eps_sweep(
    isp_theoretical_s: float | None,
    components: list[dict],
    propellant_class: str = "composite",
    eps_current: float = 10.0,
    eps_min: float = 2.0,
    eps_max: float = 60.0,
    n_points: int = 30,
    platform: str = "",
) -> dict:
    """
    Sweep nozzle expansion ratio ε from eps_min to eps_max and return delivered
    Isp at each point.  Useful for trade studies: find optimal ε for a given
    propellant formulation.

    Parameters
    ----------
    isp_theoretical_s : float | None
        CEA vacuum Isp (s).
    components : list[dict]
        Propellant components (same format as EvaluateRequest).
    propellant_class : str
        Propellant class string.
    eps_current : float
        The user's chosen ε — marked in the response as ``current``.
    eps_min, eps_max : float
        Sweep range.
    n_points : int
        Number of sample points across the range.
    platform : str
        Platform identifier forwarded to ``apply_nozzle_corrections`` so that
        divergence / two-phase losses are correctly gated by platform type.

    Returns
    -------
    dict with keys:
        curve         : list of {eps, isp_delivered_s}
        current_eps   : float
        current_isp_s : float | None
        provenance    : str
    """
    if isp_theoretical_s is None or isp_theoretical_s <= 0.0:
        return {
            "curve": [],
            "current_eps": eps_current,
            "current_isp_s": None,
            "provenance": "nozzle_corrections_skipped",
        }

    step = (eps_max - eps_min) / (n_points - 1)
    curve = []
    for i in range(n_points):
        eps = round(eps_min + i * step, 3)
        result = apply_nozzle_corrections(
            isp_theoretical_s=isp_theoretical_s,
            components=components,
            propellant_class=propellant_class,
            expansion_ratio=eps,
            platform=platform,
        )
        isp_del = result.get("isp_delivered_s")
        if isp_del is not None:
            curve.append({"eps": eps, "isp_delivered_s": isp_del})

    # Current point (may not land exactly on a grid point)
    current_result = apply_nozzle_corrections(
        isp_theoretical_s=isp_theoretical_s,
        components=components,
        propellant_class=propellant_class,
        expansion_ratio=eps_current,
        platform=platform,
    )
    current_isp_s = current_result.get("isp_delivered_s")

    return {
        "curve": curve,
        "current_eps": float(eps_current),
        "current_isp_s": current_isp_s,
        "provenance": "correction_factors_literature",
    }


# ── Platform gating ────────────────────────────────────────────────────────────
# Divergence loss, two-phase condensed-phase drag, and nozzle expansion ratio
# are physically meaningful only for convergent-divergent nozzles on rocket and
# missile platforms.  All other platforms (gun propellants, gas generators,
# pyrotechnics, etc.) use fundamentally different hardware; these nozzle-specific
# corrections are not applicable and are zeroed to avoid physically incorrect results.

# Only rocket and missile use convergent-divergent nozzles where divergence loss
# and expansion ratio are physically meaningful.  gas_generator is intentionally
# excluded: although it has a nozzle, it drives turbopumps and is not optimised
# for thrust Isp the way a rocket motor is; keep conservative (no nozzle corrections).
_NOZZLE_PLATFORMS = frozenset({"rocket", "missile"})


def apply_nozzle_corrections(
    isp_theoretical_s: float | None,
    components: list[dict[str, Any]],
    propellant_class: str = "composite",
    expansion_ratio: float = 10.0,
    platform: str = "",
) -> dict[str, Any]:
    """
    Apply four non-equilibrium loss corrections to CEA equilibrium Isp.

    The corrections are applied sequentially (each factor operates on the
    running cumulative efficiency):

      η_total = η_c × (1 − f_tp) × λ_div × (1 − f_ht)

    where:
      η_c    = combustion efficiency (0.95–0.97)
      f_tp   = two-phase condensed-phase drag fraction
      λ_div  = divergence efficiency factor = (1 + cos α) / 2  [rocket/missile only]
      f_ht   = heat-loss fraction (0.015–0.020)

    Parameters
    ----------
    isp_theoretical_s : float | None
        CEA vacuum Isp (s).  Returns a null result when None or ≤ 0.
    components : list[dict]
        Propellant components; each dict must have ``mass_fraction`` and
        ``component`` keys (same format as EvaluateRequest).
    propellant_class : str
        ``"composite"`` (default) or ``"double_base"`` / ``"nc_ng_*"`` etc.
    expansion_ratio : float
        Nozzle area expansion ratio Ae/At.  Default 10 (typical rocket motor).
        Ignored for gun platforms.
    platform : str
        Platform identifier (e.g. ``"rocket"``, ``"missile"``, ``"small_arms"``).
        Divergence loss and nozzle expansion ratio are zeroed for gun platforms
        (``"small_arms"``, ``"artillery"``, ``"mortar"``).

    Returns
    -------
    dict with keys:
        isp_delivered_s       : float | None — corrected delivered vacuum Isp
        total_efficiency      : float | None — overall η (0–1)
        correction_breakdown  : dict | None  — per-mechanism percentages
        provenance            : str
    """
    if isp_theoretical_s is None or isp_theoretical_s <= 0.0:
        return {
            "isp_delivered_s":      None,
            "total_efficiency":     None,
            "correction_breakdown": None,
            "provenance":           "nozzle_corrections_skipped",
        }

    is_nozzle_platform = (platform or "").lower().strip() in _NOZZLE_PLATFORMS

    comb_eff  = _combustion_efficiency(propellant_class)
    heat_loss = _heat_loss_pct(propellant_class)

    # Two-phase Al₂O₃ drag and divergence loss are only physically meaningful
    # for convergent-divergent nozzles on rocket and missile platforms.
    # All other platforms (gun barrels, gas generators, pyrotechnics, etc.)
    # receive zero for these corrections to avoid physically incorrect results.
    if is_nozzle_platform:
        tp_loss           = _two_phase_loss_pct(components)
        div_loss          = _divergence_loss_pct(expansion_ratio)
        reported_eps      = float(expansion_ratio)
    else:
        tp_loss           = 0.0
        div_loss          = 0.0
        reported_eps      = 0.0

    comb_loss = round((1.0 - comb_eff) * 100.0, 2)

    # Sequential multiplicative efficiency
    eta = (
        comb_eff
        * (1.0 - tp_loss   / 100.0)
        * (1.0 - div_loss  / 100.0)
        * (1.0 - heat_loss / 100.0)
    )
    eta = max(0.50, min(1.0, eta))    # physics sanity clamp

    isp_delivered = round(isp_theoretical_s * eta, 1)
    delta_isp     = round(isp_delivered - isp_theoretical_s, 1)
    total_loss    = round((1.0 - eta) * 100.0, 2)

    return {
        "isp_delivered_s": isp_delivered,
        "total_efficiency": round(eta, 4),
        "correction_breakdown": {
            "combustion_efficiency_loss_pct": comb_loss,
            "two_phase_drag_loss_pct":        tp_loss,
            "divergence_loss_pct":            div_loss,
            "heat_loss_pct":                  heat_loss,
            "combustion_efficiency":          comb_eff,
            "nozzle_expansion_ratio":         reported_eps,
            "total_loss_pct":                 total_loss,
            "delta_isp_s":                    delta_isp,
        },
        "provenance": "correction_factors_literature",
    }
