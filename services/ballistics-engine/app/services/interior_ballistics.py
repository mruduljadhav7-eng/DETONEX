"""
0-D Interior Ballistics solver using Noble-Abel equation of state.

Implements a lumped-parameter ODE time-stepper for gun-type systems:
    - Vieille burn law for propellant surface regression
    - Noble-Abel EOS: P*(V - eta*m_gas) = m_gas*R*T_flame
    - Projectile equation of motion: F = P*A_bore - friction

References:
- Carlucci, D.E. & Jacobson, S.S. (2018). Ballistics: Theory and Design of
  Guns and Ammunition, 3rd ed. CRC Press. Chapters 2-4.
- Corner, J. (1950). Theory of the Interior Ballistics of Guns.
  Wiley. (Classic Noble-Abel treatment.)
- STANAG 4367 (2000). Thermodynamic Interior Ballistics Model with
  Global Parameters. NATO Standardization Office.
"""

from __future__ import annotations

import logging
import math
from typing import Any

import numpy as np

logger = logging.getLogger(__name__)

GAS_CONSTANT = 8.314  # J/(mol·K)


def _smooth(arr: list[float], window: int = 11) -> list[float]:
    """Apply an edge-preserving rolling mean to a display time-series.

    Pads with edge values before convolving so the curve endpoints are not
    attenuated.  Call this *after* computing all scalar statistics (peak
    pressure, total impulse, etc.) from the raw array — smoothing is only
    for visual output.
    """
    n = len(arr)
    if n < window:
        return arr
    a = np.array(arr, dtype=float)
    pad = window // 2
    padded = np.pad(a, pad, mode="edge")
    kernel = np.ones(window, dtype=float) / window
    smoothed = np.convolve(padded, kernel, mode="valid")
    return smoothed[:n].tolist()


def _adaptive_subsample(
    primary: list[float],
    *companions: list[float],
    threshold: float,
    max_points: int = 600,
    secondary: list[float] | None = None,
    secondary_threshold: float | None = None,
) -> tuple[list[float], ...]:
    """Retain indices where *primary* (or optional *secondary*) changes >= threshold.

    The steep rising edge is naturally denser (many threshold crossings) while
    the flat plateau is thinned, giving faithful representation of both phases
    without exceeding the display budget.

    Uses ceiling-based thinning so output is always <= max_points.

    Returns a tuple of (primary_sub, *companions_sub) all at the same indices.
    """
    import math as _math
    n = len(primary)
    if n == 0:
        return (primary, *companions)

    keep: list[int] = [0]
    last_primary = primary[0]
    last_secondary = secondary[0] if secondary is not None else None

    for i in range(1, n):
        primary_cross = abs(primary[i] - last_primary) >= threshold
        secondary_cross = (
            secondary is not None
            and secondary_threshold is not None
            and abs(secondary[i] - last_secondary) >= secondary_threshold
        )
        if primary_cross or secondary_cross:
            keep.append(i)
            last_primary = primary[i]
            if secondary is not None:
                last_secondary = secondary[i]
    if keep[-1] != n - 1:
        keep.append(n - 1)

    if len(keep) > max_points:
        # Ceiling-based stride ensures len(output) <= max_points always.
        # Reserve one slot for the mandatory last point, then thin the rest.
        stride = _math.ceil(len(keep) / max_points)
        thinned = keep[::stride]
        last = keep[-1]
        if thinned[-1] != last:
            if len(thinned) >= max_points:
                thinned[-1] = last
            else:
                thinned.append(last)
        keep = thinned

    result: list[list[float]] = [[primary[i] for i in keep]]
    for comp in companions:
        result.append([comp[i] for i in keep])
    return tuple(result)


def simulate_gun_charge(
    propellant_params: dict[str, Any],
    gun_params: dict[str, Any],
    dt: float = 2e-6,
) -> dict[str, Any]:
    """
    Simulate interior ballistics for a gun/artillery charge.

    Uses a classical 4th-order Runge-Kutta (RK4) integrator with dt=2e-6 s
    (default), which gives peak-pressure accuracy within ~2 % of the analytic
    Noble-Abel solution and eliminates the micro-oscillation artefact seen at
    coarser step sizes.

    Args:
        propellant_params:
            - burn_rate_a: Vieille coefficient a (mm/s at MPa^n)
            - burn_rate_n: Vieille exponent n
            - T_flame_K: adiabatic flame temperature (K)
            - density_g_cm3: propellant density (g/cm³)
            - charge_mass_g: propellant charge mass (g)
            - covolume_m3_kg: Noble-Abel covolume eta (m³/kg), default 0.001
            - molar_mass_g_mol: mean molar mass of combustion gases, default 25

        gun_params:
            - bore_diameter_mm: bore diameter (mm)
            - barrel_length_mm: barrel length (mm)
            - projectile_mass_g: projectile mass (g)
            - initial_volume_cm3: initial chamber volume (cm³)
            - friction_coeff: propellant gas friction factor (0.0-0.05), default 0.02

    Returns:
        dict with:
            - peak_pressure_mpa: float
            - muzzle_velocity_m_s: float
            - burn_time_s: float
            - time_s: list (time-series)
            - pressure_mpa: list (time-series)
            - velocity_m_s: list (time-series)
            - position_m: list (time-series)
            - provenance: "0d_ib_noble_abel"
            - assumptions: list of key assumptions
    """
    try:
        a_mm = float(propellant_params.get("burn_rate_a", 5.0))
        n_exp = float(propellant_params.get("burn_rate_n", 0.35))
        T_flame = float(propellant_params.get("T_flame_K", 3000.0))
        rho_g_cm3 = float(propellant_params.get("density_g_cm3", 1.70))
        m_prop_g = float(propellant_params.get("charge_mass_g", 5.0))
        eta = float(propellant_params.get("covolume_m3_kg", 0.001))
        M_mol = float(propellant_params.get("molar_mass_g_mol", 25.0))

        d_mm = float(gun_params.get("bore_diameter_mm", 9.0))
        L_barrel_mm = float(gun_params.get("barrel_length_mm", 450.0))
        m_proj_g = float(gun_params.get("projectile_mass_g", 8.0))
        V0_cm3 = float(gun_params.get("initial_volume_cm3", 5.0))
        fric = float(gun_params.get("friction_coeff", 0.02))

        a_si = a_mm * 1e-3
        rho_si = rho_g_cm3 * 1e3
        m_prop = m_prop_g * 1e-3
        m_proj = m_proj_g * 1e-3
        V0 = V0_cm3 * 1e-6
        A_bore = math.pi * (d_mm * 1e-3 / 2.0) ** 2
        L_barrel = L_barrel_mm * 1e-3

        R_specific = (GAS_CONSTANT / (M_mol * 1e-3))

        def _noble_abel_pressure(m_b: float, x_: float) -> float:
            """Noble-Abel EOS: P = m_b * R * T / (V - eta*m_b), floored at 0.1 MPa."""
            if m_b <= 1e-9:
                return 0.1e6
            V_chamber = V0 + A_bore * x_
            V_eff = max(V_chamber - m_b * eta, 1e-12)
            return max((m_b * R_specific * T_flame) / V_eff, 0.1e6)

        def _derivs(m_b: float, v_: float, x_: float) -> tuple[float, float, float, float]:
            """Return (dm_b/dt, dv/dt, dx/dt, P) for the current state."""
            P_ = _noble_abel_pressure(m_b, x_)
            z_ = m_b / m_prop
            if z_ < 1.0:
                burn_rate = a_si * (P_ / 1e6) ** n_exp
                dm_dt_ = rho_si * A_bore * burn_rate * (1.0 - z_) ** (2.0 / 3.0) * 3.0
            else:
                dm_dt_ = 0.0
            F_net = P_ * A_bore * (1.0 - fric) - m_proj * 9.81
            return dm_dt_, F_net / m_proj, v_, P_

        t = 0.0
        m_burned = 0.0
        v = 0.0
        x = 0.0

        times: list[float] = []
        pressures: list[float] = []
        velocities: list[float] = []
        positions: list[float] = []

        t_burn_end = 0.0
        burned_last = False
        max_steps = int(0.05 / dt) + 1

        for _ in range(max_steps):
            if x >= L_barrel:
                break

            k1_m, k1_v, k1_x, P = _derivs(m_burned, v, x)

            times.append(t)
            pressures.append(P)
            velocities.append(v)
            positions.append(x)

            k2_m, k2_v, k2_x, _ = _derivs(
                m_burned + 0.5 * dt * k1_m,
                v + 0.5 * dt * k1_v,
                x + 0.5 * dt * k1_x,
            )
            k3_m, k3_v, k3_x, _ = _derivs(
                m_burned + 0.5 * dt * k2_m,
                v + 0.5 * dt * k2_v,
                x + 0.5 * dt * k2_x,
            )
            k4_m, k4_v, k4_x, _ = _derivs(
                m_burned + dt * k3_m,
                v + dt * k3_v,
                x + dt * k3_x,
            )

            m_burned = min(
                m_burned + (dt / 6.0) * (k1_m + 2.0 * k2_m + 2.0 * k3_m + k4_m),
                m_prop,
            )
            v = v + (dt / 6.0) * (k1_v + 2.0 * k2_v + 2.0 * k3_v + k4_v)
            x = x + (dt / 6.0) * (k1_x + 2.0 * k2_x + 2.0 * k3_x + k4_x)
            t = t + dt

            z = m_burned / m_prop
            if z >= 1.0 and not burned_last:
                t_burn_end = t
                burned_last = True

            if t > 0.05:
                break

        muzzle_v = float(v) if x >= L_barrel else float(velocities[-1]) if velocities else 0.0
        peak_p = float(max(pressures)) / 1e6 if pressures else 0.0
        burn_t = t_burn_end if t_burn_end > 0 else t

        pressures_mpa = [p / 1e6 for p in pressures]

        # Smooth the raw uniform-grid series FIRST so the rolling mean operates
        # on equally-spaced samples (correct behaviour for a rectangular kernel).
        # Adaptive subsampling then picks representative points from the already-
        # clean curve.  Smoothing after non-uniform subsampling created the
        # staircase: the window averaged different amounts of real time at each
        # step, producing near-flat plateaus punctuated by sudden jumps.
        pre_window = max(11, 2 * max(1, len(times) // 600) + 1)
        pressures_mpa_smooth = _smooth(pressures_mpa, window=pre_window)

        p_sub, t_sub, v_sub, x_sub = _adaptive_subsample(
            pressures_mpa_smooth,
            times,
            velocities,
            positions,
            threshold=0.001,
            max_points=600,
            secondary=velocities,
            secondary_threshold=0.5,
        )

        return {
            "peak_pressure_mpa": round(peak_p, 2),
            "muzzle_velocity_m_s": round(muzzle_v, 1),
            "burn_time_s": round(burn_t, 6),
            "time_s":        t_sub,
            "pressure_mpa":  p_sub,
            "velocity_m_s":  v_sub,
            "position_m":    x_sub,
            "provenance": "0d_ib_noble_abel",
            "assumptions": [
                "0-D lumped parameter model (spatial gradients neglected)",
                "Noble-Abel EOS with constant covolume",
                "Constant flame temperature (no heat loss)",
                "Spherical propellant grain geometry (geometric burning)",
                "Vieille burn law r=a*P^n (pressure-dependent only)",
                f"Bore diameter: {d_mm} mm, Barrel: {L_barrel_mm} mm",
                f"Projectile mass: {m_proj_g} g, Charge: {m_prop_g} g",
            ],
        }

    except Exception as exc:
        logger.error("IB solver failed: %s", exc)
        return {
            "peak_pressure_mpa": None,
            "muzzle_velocity_m_s": None,
            "burn_time_s": None,
            "time_s": [],
            "pressure_mpa": [],
            "velocity_m_s": [],
            "position_m": [],
            "provenance": "0d_ib_noble_abel_error",
            "error": str(exc),
            "assumptions": [],
        }


def rocket_motor_metrics(thermochem: dict[str, Any]) -> dict[str, Any]:
    """
    For rocket/motor platforms, return CEA Isp metrics directly.
    No interior ballistics ODE needed.
    """
    return {
        "specific_impulse_s": thermochem.get("Isp_s"),
        "c_star_m_s": thermochem.get("c_star_m_s"),
        "T_flame_K": thermochem.get("T_flame_K"),
        "platform_note": "Rocket/motor platform: IB ODE not applicable. CEA Isp reported.",
        "provenance": thermochem.get("provenance", "stub_heuristic"),
    }


def rocket_motor_time_series(
    propellant_params: dict[str, Any],
    motor_params: dict[str, Any],
    dt: float = 5e-3,
    ab_profile: list[tuple[float, float]] | None = None,
) -> dict[str, Any]:
    """
    Quasi-steady 0-D solid rocket motor time integration.

    Burn model:
      - Quasi-steady chamber pressure from Vieille law + nozzle mass balance:
          Pc = (rho * a_si * c_star * Kn / 1e6)^(1/(1-n))
          where Kn = Ab/At (Klemmung number, dimensionless)
      - Thrust: F = Isp * g0 * (Pc_Pa * At / c_star)   [vacuum, N]
      - Grain geometry: either user-supplied Ab(web) profile or default BATES sizing

    Args:
        propellant_params:
            - burn_rate_a: Vieille a (mm/s at MPa^n)
            - burn_rate_n: Vieille n
            - Isp_s: vacuum specific impulse (s)
            - c_star_m_s: characteristic velocity (m/s)
            - density_g_cm3: propellant grain density (g/cm³)
        motor_params:
            - propellant_mass_kg: total propellant mass (kg), default 1.0
            - chamber_pressure_mpa: target operating pressure (MPa), default 7.0
            - n_segments: number of BATES segments, default 4 (used only when
              ab_profile is None)
        ab_profile : list of (web_fraction, Ab_m2) tuples (optional).
            When supplied the integrator interpolates Ab from this curve instead
            of using the internal BATES formula.  Ab values should be in m²
            (not cm²) to match SI units used in the integrator.
        dt: time step (s)

    Returns:
        dict with t_ms, pc_mpa, thrust_n arrays plus scalar summary fields,
        formatted to be unpacked into IBResult.
    """
    try:
        a_mm = float(propellant_params.get("burn_rate_a", 5.0))
        n_exp = float(propellant_params.get("burn_rate_n", 0.35))
        Isp_s = float(propellant_params.get("Isp_s") or 250.0)
        c_star = float(propellant_params.get("c_star_m_s") or 1500.0)
        rho = float(propellant_params.get("density_g_cm3", 1.70)) * 1e3  # kg/m³

        m_prop = float(motor_params.get("propellant_mass_kg", 1.0))
        Pc_target = float(motor_params.get("chamber_pressure_mpa", 7.0))
        N_seg = max(1, int(motor_params.get("n_segments", 4)))

        G0 = 9.80665  # m/s²
        a_si = a_mm * 1e-3       # burn rate coeff in m/s at MPa^n
        n_exp = min(n_exp, 0.98) # clamp to avoid singularity at n=1

        # ── Choose burn-area model ────────────────────────────────────────────
        if ab_profile is not None and len(ab_profile) >= 2:
            # User-supplied Ab(web_fraction) profile — linear interpolation
            wf_arr = np.array([p[0] for p in ab_profile], dtype=float)
            Ab_arr = np.array([p[1] for p in ab_profile], dtype=float)  # m²
            Ab_init = float(Ab_arr[0])
            max_web = 1.0   # web_fraction goes 0 → 1

            def compute_ab_from_profile(wf: float) -> float:
                """Interpolate Ab (m²) from the grain-geometry burn-back profile."""
                return float(np.interp(wf, wf_arr, Ab_arr))

            # Size nozzle from profile initial area + target Kn
            At_kn = rho * a_si * c_star * Ab_init / (Pc_target ** (1.0 - n_exp) * 1e6)
            At = max(At_kn, 1e-9)

            _geom_type = motor_params.get("geometry_type", "")
            _od = motor_params.get("outer_diameter_mm")
            _port = motor_params.get("port_diameter_mm")
            _seg_l = motor_params.get("segment_length_mm")
            _n_seg = motor_params.get("n_segments")
            if _geom_type and _od is not None:
                _label = {
                    "bates": "BATES", "cylindrical_core": "Cyl. Core",
                    "finocyl": "Finocyl", "star": "Star", "end_burning": "End-Burning",
                }.get(str(_geom_type).lower(), str(_geom_type).upper())
                _dims: list[str] = [f"OD {float(_od):.0f} mm"]
                if _port is not None and str(_geom_type).lower() != "end_burning":
                    _dims.append(f"port {float(_port):.0f} mm")
                if _seg_l is not None:
                    _dims.append(f"L {float(_seg_l):.0f} mm")
                if _n_seg is not None:
                    _dims.append(f"×{int(_n_seg)}")
                grain_note = f"{_label} grain — {', '.join(_dims)}"
            else:
                grain_note = "User grain geometry (burn-back profile supplied)"

            # Web thickness (m) supplied by the router from grain_geometry output.
            # Falls back to 50 mm if absent; used to convert r (m/s) → dwf (1/s).
            web_m = max(float(motor_params.get("web_thickness_m", 0.05)), 1e-4)

            # ── Profile time march: web_fraction + mass budget as state ───────
            # Burn stops when either the entire web is consumed (wf ≥ 1) or the
            # propellant mass budget is exhausted (m_burned ≥ m_prop).  Both
            # conditions must be honoured to keep thrust-time curves consistent
            # with the specified charge mass.
            t = 0.0
            max_t = 300.0
            t_list: list[float] = []
            pc_list: list[float] = []
            thrust_list: list[float] = []
            wf = 0.0
            m_burned = 0.0

            while wf < 1.0 and m_burned < m_prop and t < max_t:
                Ab = compute_ab_from_profile(wf)
                if Ab <= 0:
                    break
                Kn = Ab / At
                Pc = (rho * a_si * c_star * Kn / 1e6) ** (1.0 / (1.0 - n_exp))
                Pc = max(Pc, 0.001)
                mdot_out = Pc * 1e6 * At / c_star
                F = Isp_s * G0 * mdot_out

                t_list.append(t * 1000.0)
                pc_list.append(Pc)
                thrust_list.append(F)

                r_ms = a_si * (Pc ** n_exp)
                # Advance web_fraction proportionally to radial regression
                dwf = (r_ms * dt) / web_m
                wf = min(wf + dwf, 1.0)
                # Track mass consumed this step (ρ · Ab · r · dt)
                m_burned = min(m_burned + rho * Ab * r_ms * dt, m_prop)
                t += dt

            if not t_list:
                raise ValueError("Time integration (profile mode) produced no steps")

            peak_thrust = float(max(thrust_list))
            burn_time_s = t_list[-1] / 1000.0
            total_impulse = float(np.trapz(thrust_list, dx=dt))
            peak_pc = float(max(pc_list))

            # Smooth uniform lists first, then subsample the clean result.
            rm_pre_window = max(11, 2 * max(1, len(pc_list) // 400) + 1)
            pc_smooth_pre     = _smooth(pc_list,     window=rm_pre_window)
            thrust_smooth_pre = _smooth(thrust_list, window=rm_pre_window)

            pc_sub, t_sub, thrust_sub = _adaptive_subsample(
                pc_smooth_pre,
                t_list,
                thrust_smooth_pre,
                threshold=0.001,
                max_points=400,
            )

            return {
                "t_ms": t_sub,
                "pressure_mpa": pc_sub,
                "thrust_n": thrust_sub,
                "peak_thrust_n": round(peak_thrust, 1),
                "total_impulse_ns": round(total_impulse, 1),
                "burn_time_s": round(burn_time_s, 4),
                "peak_pressure_mpa": round(peak_pc, 2),
                "muzzle_velocity_m_s": None,
                "time_s": [],
                "velocity_m_s": [],
                "position_m": [],
                "provenance": "0d_qss_rocket_motor_geometry",
                "assumptions": [
                    "Quasi-steady 0-D model (spatial gradients neglected)",
                    grain_note,
                    f"Nozzle throat area: {At * 1e4:.3f} cm²  (Kn_init = {Ab_init / At:.0f})",
                    "Vieille burn law r = a·P^n (literature / calibration coefficients)",
                    "Vacuum Isp — no ambient back-pressure correction",
                    "Constant c* and flame temperature (no erosion model)",
                ],
            }

        # ── Default: internal BATES sizing ────────────────────────────────────
        V_prop = m_prop / rho  # m³
        OD = (4.0 * V_prop / (3.0 * math.pi * N_seg)) ** (1.0 / 3.0)
        ID = OD / 2.0
        L_seg = 4.0 * OD
        max_web = (OD - ID) / 2.0  # radial web thickness

        def compute_ab(id_cur: float) -> float:
            """Burning surface for N_seg segments at current port diameter."""
            l_rem = max(L_seg - 2.0 * (id_cur - ID) / 2.0, 0.0)  # end faces recede
            ab_bore = math.pi * id_cur * l_rem * N_seg
            ab_ends = 2.0 * (math.pi / 4.0) * max(OD ** 2 - id_cur ** 2, 0.0) * N_seg
            return max(ab_bore + ab_ends, 0.0)

        Ab_init = compute_ab(ID)
        if Ab_init <= 0:
            raise ValueError("Zero initial burn area; check grain sizing inputs")

        At = rho * a_si * c_star * Ab_init / (Pc_target ** (1.0 - n_exp) * 1e6)
        At = max(At, 1e-9)

        web_burned = 0.0
        id_cur = ID
        t = 0.0
        max_t = 300.0

        t_list = []
        pc_list = []
        thrust_list = []

        while web_burned < max_web and t < max_t:
            Ab = compute_ab(id_cur)
            if Ab <= 0:
                break

            Kn = Ab / At
            Pc = (rho * a_si * c_star * Kn / 1e6) ** (1.0 / (1.0 - n_exp))
            Pc = max(Pc, 0.001)

            mdot_out = Pc * 1e6 * At / c_star
            F = Isp_s * G0 * mdot_out

            t_list.append(t * 1000.0)
            pc_list.append(Pc)
            thrust_list.append(F)

            r_ms = a_si * (Pc ** n_exp)
            dw = r_ms * dt
            web_burned += dw
            id_cur = ID + 2.0 * web_burned
            t += dt

        if not t_list:
            raise ValueError("Time integration produced no steps")

        peak_thrust = float(max(thrust_list))
        burn_time_s = t_list[-1] / 1000.0
        total_impulse = float(np.trapz(thrust_list, dx=dt))
        peak_pc = float(max(pc_list))

        # Smooth uniform lists first, then subsample the clean result.
        rm_pre_window = max(11, 2 * max(1, len(pc_list) // 400) + 1)
        pc_smooth_pre     = _smooth(pc_list,     window=rm_pre_window)
        thrust_smooth_pre = _smooth(thrust_list, window=rm_pre_window)

        pc_sub, t_sub, thrust_sub = _adaptive_subsample(
            pc_smooth_pre,
            t_list,
            thrust_smooth_pre,
            threshold=0.001,
            max_points=400,
        )

        return {
            "t_ms": t_sub,
            "pressure_mpa": pc_sub,
            "thrust_n": thrust_sub,
            "peak_thrust_n": round(peak_thrust, 1),
            "total_impulse_ns": round(total_impulse, 1),
            "burn_time_s": round(burn_time_s, 4),
            "peak_pressure_mpa": round(peak_pc, 2),
            "muzzle_velocity_m_s": None,
            "time_s": [],
            "velocity_m_s": [],
            "position_m": [],
            "provenance": "0d_qss_rocket_motor",
            "assumptions": [
                "Quasi-steady 0-D model (spatial gradients neglected)",
                "BATES grain geometry: L/D = 4, OD:ID = 2:1",
                f"Grain: {N_seg}× BATES segments, OD = {OD * 1000:.1f} mm",
                f"Nozzle throat area: {At * 1e4:.3f} cm²  (Kn_init = {Ab_init / At:.0f})",
                "Vieille burn law r = a·P^n (literature / calibration coefficients)",
                "Vacuum Isp — no ambient back-pressure correction",
                "Constant c* and flame temperature (no erosion model)",
            ],
        }

    except Exception as exc:
        logger.error("Rocket motor time series failed: %s", exc)
        return {
            "t_ms": [], "thrust_n": [],
            "peak_thrust_n": None, "total_impulse_ns": None,
            "burn_time_s": None, "peak_pressure_mpa": None,
            "muzzle_velocity_m_s": None,
            "time_s": [], "pressure_mpa": [], "velocity_m_s": [], "position_m": [],
            "provenance": "0d_qss_rocket_motor_error",
            "error": str(exc),
            "assumptions": [],
        }
