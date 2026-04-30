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


def simulate_gun_charge(
    propellant_params: dict[str, Any],
    gun_params: dict[str, Any],
    dt: float = 1e-5,
) -> dict[str, Any]:
    """
    Simulate interior ballistics for a gun/artillery charge.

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

        grain_vol = m_prop / rho_si
        grain_radius = (3 * grain_vol / (4 * math.pi)) ** (1.0 / 3.0)

        t = 0.0
        z = 0.0
        m_burned = 0.0
        v = 0.0
        x = 0.0
        P = 0.1

        times: list[float] = []
        pressures: list[float] = []
        velocities: list[float] = []
        positions: list[float] = []

        t_burn_end = 0.0
        max_steps = int(0.05 / dt)

        for _ in range(max_steps):
            if x >= L_barrel:
                break

            times.append(t)
            pressures.append(P)
            velocities.append(v)
            positions.append(x)

            if z < 1.0:
                burn_rate_si = a_si * (max(P, 0.1e6) / 1e6) ** n_exp

                dm_dt = rho_si * A_bore * burn_rate_si * (1.0 - z) ** (2.0 / 3.0) * 3.0
                dz_dt = dm_dt / m_prop

                m_burned = min(m_burned + dm_dt * dt, m_prop)
                z = m_burned / m_prop
                if z >= 1.0:
                    t_burn_end = t
            else:
                dm_dt = 0.0
                dz_dt = 0.0

            V_chamber = V0 + A_bore * x
            m_gas = m_burned

            if m_gas > 1e-9:
                vol_excl = m_gas * eta
                V_eff = max(V_chamber - vol_excl, 1e-12)
                P = (m_gas * R_specific * T_flame) / V_eff
            else:
                P = 0.1e6

            P = max(P, 0.1e6)

            F_net = P * A_bore * (1.0 - fric) - m_proj * 9.81
            a_proj = F_net / m_proj

            v = v + a_proj * dt
            x = x + v * dt
            t = t + dt

            if t > 0.05:
                break

        muzzle_v = float(v) if x >= L_barrel else float(velocities[-1]) if velocities else 0.0
        peak_p = float(max(pressures)) / 1e6 if pressures else 0.0
        burn_t = t_burn_end if t_burn_end > 0 else t

        series_step = max(1, len(times) // 200)
        return {
            "peak_pressure_mpa": round(peak_p, 2),
            "muzzle_velocity_m_s": round(muzzle_v, 1),
            "burn_time_s": round(burn_t, 6),
            "time_s": [round(times[i], 6) for i in range(0, len(times), series_step)],
            "pressure_mpa": [round(pressures[i] / 1e6, 3) for i in range(0, len(pressures), series_step)],
            "velocity_m_s": [round(velocities[i], 2) for i in range(0, len(velocities), series_step)],
            "position_m": [round(positions[i], 4) for i in range(0, len(positions), series_step)],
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
