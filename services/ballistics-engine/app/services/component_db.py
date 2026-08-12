"""
Component library DB service — search, detail, and startup seed.

All sensitivity numbers are open-literature screening values (Cooper 1996;
Akhavan 2011; Agrawal 2010; NATO AOP-7 2003).  Thermochemical data from
NIST WebBook, Kubota 2015, and the RocketCEA reference species set.
These are SCREENING ESTIMATES only.
"""

from __future__ import annotations

import json
import logging
import re
from typing import Any

from sqlalchemy.orm import Session

logger = logging.getLogger(__name__)


# ── Canonical sensitivity classification helpers ──────────────────────────────

def _to_float(v: object) -> float | None:
    if v is None:
        return None
    try:
        return float(v)  # type: ignore[arg-type]
    except (TypeError, ValueError):
        return None


def _impact_class(j: object) -> str:
    v = _to_float(j)
    if v is None:
        return "unknown"
    if v >= 20:
        return "insensitive"
    if v >= 5:
        return "moderate"
    return "sensitive"


def _friction_class(n: object) -> str:
    v = _to_float(n)
    if v is None:
        return "unknown"
    if v >= 360:
        return "insensitive"
    if v >= 80:
        return "moderate"
    return "sensitive"


def _esd_class(mj: object) -> str:
    v = _to_float(mj)
    if v is None:
        return "unknown"
    if v >= 500:
        return "insensitive"
    if v >= 100:
        return "moderate"
    return "sensitive"


def _thermal_class(c: object) -> str:
    v = _to_float(c)
    if v is None:
        return "unknown"
    if v >= 250:
        return "stable"
    if v >= 170:
        return "moderate"
    return "sensitive"


# ── Seed data ─────────────────────────────────────────────────────────────────
# Each entry:
#   name_common, name_short, cas, formula, role_primary, role_secondary,
#   phase_25c, family, category, aliases (list), notes_short,
#   density_g_cm3, molecular_weight, oxygen_balance_co2_pct,
#   thermochem (dict | None): delta_hf_kj_mol, delta_hf_cal_mol,
#       q_explosion_kj_kg, density_crystal_20c, melting_point_c,
#       decomposition_onset_c, cea_species_name, cea_formula_str, gas_products_hint
#   sensitivity (dict | None): bam_impact_j, bam_friction_n, esd_mj, dsc_onset_c,
#       sensitivity_family, source_refs
#   ageing (dict | None): ea_kj_mol, a_preexp_s_inv, lifetime_25c_years_est,
#       weakest_mechanism
#   mech (dict | None): e_modulus_mpa, tg_c, notes

_SEED: list[dict[str, Any]] = [

    # ── Oxidisers ─────────────────────────────────────────────────────────────
    {
        "name_common": "Ammonium perchlorate", "name_short": "AP",
        "cas": "7790-98-9", "formula": "NH4ClO4",
        "role_primary": "oxidiser", "phase_25c": "solid",
        "family": "perchlorate_salt", "category": "Oxidiser",
        "aliases": ["AP", "ammonium perchlorate", "ap", "nh4clo4"],
        "notes_short": "Workhorse oxidiser for composite solid propellants. Two crystal forms (orthorhombic below 240 °C, cubic above). Strongly absorbs moisture.",
        "density_g_cm3": 1.95, "molecular_weight": 117.5, "oxygen_balance_co2_pct": 34.0,
        "thermochem": {
            "delta_hf_kj_mol": -295.0, "delta_hf_cal_mol": None,
            "q_explosion_kj_kg": 1850.0, "density_crystal_20c": 1.95,
            "decomposition_onset_c": 240.0,
            "cea_species_name": "NH4CLO4(I)", "cea_formula_str": None,
            "gas_products_hint": "HCl/Cl2 rich, N2, H2O",
        },
        "sensitivity": {
            "bam_impact_j": 30.0, "bam_friction_n": 360.0, "esd_mj": 500.0, "dsc_onset_c": 240.0,
            "sensitivity_family": "oxidiser_salt",
            "source_refs": "Cooper 1996; Akhavan 2011; NATO AOP-7",
        },
        "ageing": {
            "ea_kj_mol": 130.0, "a_preexp_s_inv": 1e13,
            "lifetime_25c_years_est": 25.0,
            "weakest_mechanism": "Crystal transition / ammonium perchlorate decomposition",
        },
        "mech": None,
    },
    {
        "name_common": "Ammonium nitrate", "name_short": "AN",
        "cas": "6484-52-2", "formula": "NH4NO3",
        "role_primary": "oxidiser", "phase_25c": "solid",
        "family": "nitrate_salt", "category": "Oxidiser",
        "aliases": ["AN", "ammonium nitrate", "an"],
        "notes_short": "Low-cost oxidiser, highly hygroscopic. Five crystal phase transitions between −18 and +169 °C cause dimensional instability. Used in ANFO, LOVA propellants.",
        "density_g_cm3": 1.725, "molecular_weight": 80.0, "oxygen_balance_co2_pct": 20.0,
        "thermochem": {
            "delta_hf_kj_mol": -365.6, "delta_hf_cal_mol": None,
            "q_explosion_kj_kg": 1595.0, "density_crystal_20c": 1.725,
            "melting_point_c": 169.6, "decomposition_onset_c": 200.0,
            "gas_products_hint": "N2O / N2, H2O; deflagration can transition to detonation",
        },
        "sensitivity": {
            "bam_impact_j": 50.0, "bam_friction_n": 360.0, "esd_mj": 2000.0, "dsc_onset_c": 200.0,
            "sensitivity_family": "oxidiser_salt",
            "source_refs": "Cooper 1996; Agrawal 2010",
        },
        "ageing": None,
        "mech": None,
    },
    {
        "name_common": "Potassium nitrate", "name_short": "KNO3",
        "cas": "7757-79-1", "formula": "KNO3",
        "role_primary": "oxidiser", "role_secondary": "pyrotechnic",
        "phase_25c": "solid", "family": "nitrate_salt", "category": "Oxidiser",
        "aliases": ["KNO3", "KNO₃", "potassium nitrate", "KN", "kno3", "saltpeter", "niter"],
        "notes_short": "Classical pyrotechnic and black-powder oxidiser. Very low sensitivity. Provides oxygen for sulphur / carbon fuels.",
        "density_g_cm3": 2.11, "molecular_weight": 101.1, "oxygen_balance_co2_pct": 39.6,
        "thermochem": {
            "delta_hf_kj_mol": -494.6, "delta_hf_cal_mol": None,
            "q_explosion_kj_kg": 580.0, "density_crystal_20c": 2.11,
            "melting_point_c": 334.0, "decomposition_onset_c": 400.0,
            "cea_species_name": "KNO3(a)", "cea_formula_str": None,
            "gas_products_hint": "K2O/KOH, N2, O2",
        },
        "sensitivity": {
            "bam_impact_j": 50.0, "bam_friction_n": 360.0, "esd_mj": 2000.0, "dsc_onset_c": 400.0,
            "sensitivity_family": "oxidiser_salt",
            "source_refs": "Cooper 1996",
        },
        "ageing": None,
        "mech": None,
    },
    {
        "name_common": "Potassium perchlorate", "name_short": "KP",
        "cas": "7778-74-7", "formula": "KClO4",
        "role_primary": "oxidiser", "phase_25c": "solid",
        "family": "perchlorate_salt", "category": "Oxidiser",
        "aliases": ["KP", "KClO4", "potassium perchlorate", "kclo4"],
        "notes_short": "Stable, high-density pyrotechnic oxidiser. Less hygroscopic than AP. Used in fireworks, illuminants, and flares.",
        "density_g_cm3": 2.524, "molecular_weight": 138.6, "oxygen_balance_co2_pct": 46.2,
        "thermochem": {
            "delta_hf_kj_mol": -432.8, "decomposition_onset_c": 610.0,
            "gas_products_hint": "KCl, O2",
        },
        "sensitivity": {
            "bam_impact_j": 40.0, "bam_friction_n": 360.0, "esd_mj": 1000.0, "dsc_onset_c": 610.0,
            "sensitivity_family": "oxidiser_salt",
            "source_refs": "Cooper 1996; Akhavan 2011",
        },
        "ageing": None, "mech": None,
    },
    {
        "name_common": "Sodium nitrate", "name_short": "NaNO3",
        "cas": "7631-99-4", "formula": "NaNO3",
        "role_primary": "oxidiser", "role_secondary": "pyrotechnic",
        "phase_25c": "solid", "family": "nitrate_salt", "category": "Oxidiser",
        "aliases": ["NaNO3", "sodium nitrate", "nano3", "Chile saltpeter"],
        "notes_short": "Pyrotechnic and smoke-composition oxidiser. High oxygen content. Used in yellow smoke and white-light illuminants.",
        "density_g_cm3": 2.261, "molecular_weight": 85.0, "oxygen_balance_co2_pct": 47.0,
        "thermochem": {"delta_hf_kj_mol": -467.0, "melting_point_c": 308.0, "decomposition_onset_c": 380.0},
        "sensitivity": {
            "bam_impact_j": 50.0, "bam_friction_n": 360.0, "esd_mj": 2000.0, "dsc_onset_c": 380.0,
            "sensitivity_family": "oxidiser_salt", "source_refs": "Cooper 1996",
        },
        "ageing": None, "mech": None,
    },
    {
        "name_common": "Strontium nitrate", "name_short": "SrN",
        "cas": "10042-76-9", "formula": "Sr(NO3)2",
        "role_primary": "oxidiser", "role_secondary": "pyrotechnic",
        "phase_25c": "solid", "family": "nitrate_salt", "category": "Oxidiser",
        "aliases": ["SrN", "Sr(NO3)2", "strontium nitrate"],
        "notes_short": "Red-signal pyrotechnic oxidiser. Produces characteristic Sr emission lines at 605/636 nm.",
        "density_g_cm3": 2.986, "molecular_weight": 211.6,
        "thermochem": {"delta_hf_kj_mol": -978.2, "melting_point_c": 570.0, "decomposition_onset_c": 600.0},
        "sensitivity": {
            "bam_impact_j": 50.0, "bam_friction_n": 360.0, "esd_mj": 2000.0, "dsc_onset_c": 600.0,
            "sensitivity_family": "oxidiser_salt", "source_refs": "Conkling 1985",
        },
        "ageing": None, "mech": None,
    },
    {
        "name_common": "Barium nitrate", "name_short": "BaN",
        "cas": "10022-31-8", "formula": "Ba(NO3)2",
        "role_primary": "oxidiser", "role_secondary": "pyrotechnic",
        "phase_25c": "solid", "family": "nitrate_salt", "category": "Oxidiser",
        "aliases": ["BaN", "Ba(NO3)2", "barium nitrate"],
        "notes_short": "Green-signal pyrotechnic oxidiser and delay-composition ingredient. Very toxic (barium compound).",
        "density_g_cm3": 3.24, "molecular_weight": 261.3,
        "thermochem": {"delta_hf_kj_mol": -988.0, "melting_point_c": 592.0, "decomposition_onset_c": 600.0},
        "sensitivity": {
            "bam_impact_j": 50.0, "bam_friction_n": 360.0, "esd_mj": 2000.0, "dsc_onset_c": 600.0,
            "sensitivity_family": "oxidiser_salt", "source_refs": "Conkling 1985",
        },
        "ageing": None, "mech": None,
    },
    {
        "name_common": "ADN", "name_short": "ADN",
        "cas": "140456-78-6", "formula": "H4N4O4",
        "role_primary": "oxidiser", "phase_25c": "solid",
        "family": "nitramide", "category": "Oxidiser",
        "aliases": ["ADN", "ammonium dinitramide", "ADNDN", "adn"],
        "notes_short": "Halogen-free, high-energy oxidiser. Produces no HCl — attractive for low-signature and green propellants. Hygroscopic; requires phase-stabilisation.",
        "density_g_cm3": 1.82, "molecular_weight": 124.1, "oxygen_balance_co2_pct": 25.8,
        "thermochem": {
            "delta_hf_kj_mol": -148.0, "delta_hf_cal_mol": -6670.0,
            "q_explosion_kj_kg": 3800.0, "density_crystal_20c": 1.82,
            "melting_point_c": 91.0, "decomposition_onset_c": 135.0,
            "cea_species_name": "ADN", "cea_formula_str": "H 4 N 4 O 4",
            "gas_products_hint": "N2, H2O, O2 (halogen-free)",
        },
        "sensitivity": {
            "bam_impact_j": 15.0, "bam_friction_n": 64.0, "esd_mj": 200.0, "dsc_onset_c": 135.0,
            "sensitivity_family": "oxidiser_salt",
            "source_refs": "Larsson & Wingborg 2011; Wingborg et al. 2019 PEP 44",
        },
        "ageing": {
            "ea_kj_mol": 125.0, "a_preexp_s_inv": 5e12,
            "lifetime_25c_years_est": 8.0,
            "weakest_mechanism": "ADN autocatalytic decomposition; hygroscopic recrystallisation",
        },
        "mech": None,
    },
    {
        "name_common": "HAN", "name_short": "HAN",
        "cas": "13465-08-2", "formula": "NH3OHNO3",
        "role_primary": "oxidiser", "phase_25c": "solid",
        "family": "hydroxylamine_salt", "category": "Oxidiser",
        "aliases": ["HAN", "hydroxylammonium nitrate", "hydroxylamine nitrate"],
        "notes_short": "Liquid oxidiser component for gun-propellant liquid propellants (e.g. LP1846). Also used in ionic-liquid green monopropellants.",
        "density_g_cm3": 1.84, "molecular_weight": 96.1,
        "thermochem": {"delta_hf_kj_mol": -361.0, "decomposition_onset_c": 120.0},
        "sensitivity": {
            "bam_impact_j": 5.0, "bam_friction_n": 30.0, "esd_mj": 50.0, "dsc_onset_c": 120.0,
            "sensitivity_family": "hydroxylamine_salt", "source_refs": "Hawkins et al. 1992",
        },
        "ageing": None, "mech": None,
    },
    {
        "name_common": "TAGN", "name_short": "TAGN",
        "cas": "4000-16-2", "formula": "CH9N7O3",
        "role_primary": "oxidiser", "phase_25c": "solid",
        "family": "guanidine_nitrate", "category": "Oxidiser",
        "aliases": ["TAGN", "triaminoguanidine nitrate", "triaminoguanidinium nitrate", "tagn"],
        "notes_short": "High-nitrogen, halogen-free oxidiser salt. Used in gas-generator and green-propellant research. Low flame temperature.",
        "density_g_cm3": 1.565, "molecular_weight": 167.1, "oxygen_balance_co2_pct": -47.0,
        "thermochem": {
            "delta_hf_kj_mol": -220.0, "delta_hf_cal_mol": -52580.0,
            "density_crystal_20c": 1.565, "decomposition_onset_c": 215.0,
            "cea_species_name": "TAGN", "cea_formula_str": "C 1 H 9 N 7 O 3",
            "gas_products_hint": "N2, H2O, CO2 (very nitrogen-rich)",
        },
        "sensitivity": {
            "bam_impact_j": 20.0, "bam_friction_n": 200.0, "esd_mj": 500.0, "dsc_onset_c": 215.0,
            "sensitivity_family": "oxidiser_salt",
            "source_refs": "Sikder & Sikder 2004 J.Hazard.Mater. 112:1–15",
        },
        "ageing": None, "mech": None,
    },
    {
        "name_common": "BNCP", "name_short": "BNCP",
        "cas": "117412-28-9", "formula": "C2H12CoClN14O6",
        "role_primary": "oxidiser", "phase_25c": "solid",
        "family": "metal_complex_perchlorate", "category": "Oxidiser",
        "aliases": ["BNCP", "bis(5-nitrotetrazolato)tetraammine cobalt perchlorate", "cobalt perchlorate complex"],
        "notes_short": "Green, halogen-containing oxidiser complex. Low gas-phase toxicity products. Used in air-bag inflator and green-propellant research.",
        "density_g_cm3": 1.97, "molecular_weight": 422.6,
        "thermochem": {
            "delta_hf_kj_mol": -503.0, "delta_hf_cal_mol": -120150.0,
            "density_crystal_20c": 1.97, "decomposition_onset_c": 185.0,
            "cea_species_name": "BNCP", "cea_formula_str": "C 2 H 12 Co 1 Cl 1 N 14 O 6",
        },
        "sensitivity": {
            "bam_impact_j": 6.0, "bam_friction_n": 60.0, "esd_mj": 50.0, "dsc_onset_c": 185.0,
            "sensitivity_family": "metal_complex",
            "source_refs": "Bottaro et al. 1997 PEP 22:183–194",
        },
        "ageing": None, "mech": None,
    },
    {
        "name_common": "Hydrazinium nitroformate", "name_short": "HNF",
        "cas": "20773-28-8", "formula": "N5H5(NO2)3",
        "role_primary": "oxidiser", "phase_25c": "solid",
        "family": "nitroformate_salt", "category": "Oxidiser",
        "aliases": ["HNF", "hydrazinium nitroformate", "hnf"],
        "notes_short": "Halogen-free, very high-energy oxidiser. Very sensitive — primary candidate for high-performance green propellants but difficult to handle.",
        "density_g_cm3": 1.87, "molecular_weight": 183.1, "oxygen_balance_co2_pct": 13.1,
        "thermochem": {"delta_hf_kj_mol": -71.0, "decomposition_onset_c": 123.0,
                       "gas_products_hint": "N2, H2O, CO2 (no halogens)"},
        "sensitivity": {
            "bam_impact_j": 4.0, "bam_friction_n": 40.0, "esd_mj": 50.0, "dsc_onset_c": 123.0,
            "sensitivity_family": "oxidiser_salt",
            "source_refs": "de Klerk 2009; Wingborg 2006",
        },
        "ageing": None, "mech": None,
    },

    # ── Primary Explosives ────────────────────────────────────────────────────
    {
        "name_common": "Lead azide", "name_short": "PbN6",
        "cas": "13424-46-9", "formula": "PbN6",
        "role_primary": "primary_explosive", "phase_25c": "solid",
        "family": "metal_azide", "category": "Primary Explosive",
        "aliases": ["PbN6", "lead azide"],
        "notes_short": "Standard primary explosive for detonators. Extremely sensitive to shock, friction, and spark. Very toxic (lead). Dense, allows compact initiation trains.",
        "density_g_cm3": 4.71, "molecular_weight": 291.2,
        "thermochem": {"delta_hf_kj_mol": 450.0, "decomposition_onset_c": 315.0,
                       "gas_products_hint": "Pb, N2"},
        "sensitivity": {
            "bam_impact_j": 2.5, "bam_friction_n": 0.1, "esd_mj": 1.0, "dsc_onset_c": 315.0,
            "sensitivity_family": "primary_explosive",
            "source_refs": "Cooper 1996; NATO AOP-7",
        },
        "ageing": None, "mech": None,
    },
    {
        "name_common": "Lead styphnate", "name_short": "LSt",
        "cas": "15245-44-0", "formula": "C6HN3O8Pb",
        "role_primary": "primary_explosive", "phase_25c": "solid",
        "family": "metal_styphnate", "category": "Primary Explosive",
        "aliases": ["lead trinitroresorcinate", "lead 2,4,6-trinitroresorcinate"],
        "notes_short": "Initiating explosive used in primers. Less sensitive to pure impact than lead azide but very responsive to spark / ESD. Highly toxic.",
        "density_g_cm3": 3.1, "molecular_weight": 468.3,
        "thermochem": {"delta_hf_kj_mol": -670.0, "decomposition_onset_c": 282.0},
        "sensitivity": {
            "bam_impact_j": 2.5, "bam_friction_n": 0.1, "esd_mj": 0.5, "dsc_onset_c": 282.0,
            "sensitivity_family": "primary_explosive", "source_refs": "Cooper 1996",
        },
        "ageing": None, "mech": None,
    },
    {
        "name_common": "Mercury fulminate", "name_short": None,
        "cas": "628-86-4", "formula": "Hg(CNO)2",
        "role_primary": "primary_explosive", "phase_25c": "solid",
        "family": "metal_fulminate", "category": "Primary Explosive",
        "aliases": ["Hg(CNO)2", "fulminate of mercury", "mercury fulminate"],
        "notes_short": "Historical primary explosive (Nobel's blasting cap). Superseded by lead azide due to high sensitivity and mercury toxicity.",
        "density_g_cm3": 4.43, "molecular_weight": 284.6,
        "thermochem": {"delta_hf_kj_mol": 264.0, "decomposition_onset_c": 165.0},
        "sensitivity": {
            "bam_impact_j": 1.5, "bam_friction_n": 0.1, "esd_mj": 0.2, "dsc_onset_c": 165.0,
            "sensitivity_family": "primary_explosive", "source_refs": "Akhavan 2011",
        },
        "ageing": None, "mech": None,
    },
    {
        "name_common": "DDNP", "name_short": "DDNP",
        "cas": "4682-03-5", "formula": "C6H2N4O5",
        "role_primary": "primary_explosive", "phase_25c": "solid",
        "family": "diazo_nitrophenol", "category": "Primary Explosive",
        "aliases": ["DDNP", "diazodinitrophenol", "dinitroso phenol", "ddnp"],
        "notes_short": "Lead-free primary explosive candidate. Used as a sensitiser in some primers. More stable than lead azide.",
        "density_g_cm3": 1.63, "molecular_weight": 210.1,
        "thermochem": {"delta_hf_kj_mol": -18.0, "decomposition_onset_c": 157.0},
        "sensitivity": {
            "bam_impact_j": 1.5, "bam_friction_n": 0.1, "esd_mj": 0.1, "dsc_onset_c": 157.0,
            "sensitivity_family": "primary_explosive", "source_refs": "Cooper 1996",
        },
        "ageing": None, "mech": None,
    },
    {
        "name_common": "Tetrazene", "name_short": None,
        "cas": "31330-63-9", "formula": "C2H8N10O",
        "role_primary": "primary_explosive", "role_secondary": "sensitiser",
        "phase_25c": "solid", "family": "tetrazole", "category": "Primary Explosive",
        "aliases": ["tetrazene", "guanyl nitrosamino guanyl tetrazene"],
        "notes_short": "Sensitiser for percussion and stab primers. Too sensitive and unstable for use alone. Provides reliable initiation at low stimulus levels.",
        "density_g_cm3": 1.65, "molecular_weight": 188.1,
        "thermochem": {"decomposition_onset_c": 140.0},
        "sensitivity": {
            "bam_impact_j": 1.0, "bam_friction_n": 5.0, "esd_mj": 5.0, "dsc_onset_c": 140.0,
            "sensitivity_family": "primary_explosive", "source_refs": "Cooper 1996",
        },
        "ageing": None, "mech": None,
    },
    {
        "name_common": "Silver azide", "name_short": None,
        "cas": "13863-88-2", "formula": "AgN3",
        "role_primary": "primary_explosive", "phase_25c": "solid",
        "family": "metal_azide", "category": "Primary Explosive",
        "aliases": ["AgN3", "silver azide"],
        "notes_short": "Research primary explosive; more sensitive and less thermally stable than lead azide. Not used in service weapons.",
        "density_g_cm3": 5.1, "molecular_weight": 149.9,
        "thermochem": {"delta_hf_kj_mol": 308.0, "decomposition_onset_c": 250.0},
        "sensitivity": {
            "bam_impact_j": 0.5, "bam_friction_n": 0.1, "esd_mj": 0.1, "dsc_onset_c": 250.0,
            "sensitivity_family": "primary_explosive", "source_refs": "Cooper 1996",
        },
        "ageing": None, "mech": None,
    },

    # ── Secondary HE — Nitramines ─────────────────────────────────────────────
    {
        "name_common": "RDX", "name_short": "RDX",
        "cas": "121-82-4", "formula": "C3H6N6O6",
        "role_primary": "energetic_filler", "phase_25c": "solid",
        "family": "nitramine", "category": "High-energy Filler",
        "aliases": ["RDX", "cyclonite", "cyclotrimethylenetrinitramine", "hexogen", "rdx"],
        "notes_short": "Workhorse secondary explosive. High detonation velocity and brisance. Primary ingredient in PBX, Comp B, PETN/RDX mixtures. Sensitive class.",
        "density_g_cm3": 1.806, "molecular_weight": 222.1, "oxygen_balance_co2_pct": -21.6,
        "thermochem": {
            # ΔHf° reconciled to the real NASA CEA2 reference card's h,cal=16000
            # for the true molecular formula C3H6N6O6 (was 86.3 kJ/mol / 6610 cal,
            # which corresponded to the old 100g-normalized pseudo-formula, not
            # this true-mole-basis formula — see cea_formula_str below).
            "delta_hf_kj_mol": 66.94, "delta_hf_cal_mol": 16000.0,
            "q_explosion_kj_kg": 5360.0, "density_crystal_20c": 1.806,
            "melting_point_c": 203.0, "decomposition_onset_c": 204.0,
            "cea_species_name": "RDX", "cea_formula_str": "C 3 H 6 N 6 O 6",
            "gas_products_hint": "CO2, H2O, N2 (stoich. deficient O2)",
        },
        "sensitivity": {
            "bam_impact_j": 7.5, "bam_friction_n": 120.0, "esd_mj": 200.0, "dsc_onset_c": 204.0,
            "sensitivity_family": "nitroamine",
            "source_refs": "Cooper 1996; Akhavan 2011; NATO AOP-7",
        },
        "ageing": {
            "ea_kj_mol": 197.0, "a_preexp_s_inv": 2e17,
            "lifetime_25c_years_est": 50.0,
            "weakest_mechanism": "Thermal decomposition via N–NO2 bond homolysis",
        },
        "mech": None,
    },
    {
        "name_common": "HMX", "name_short": "HMX",
        "cas": "2691-41-0", "formula": "C4H8N8O8",
        "role_primary": "energetic_filler", "phase_25c": "solid",
        "family": "nitramine", "category": "High-energy Filler",
        "aliases": ["HMX", "octogen", "cyclotetramethylenetetranitramine", "hmx"],
        "notes_short": "Higher-performance nitramine than RDX. Dense β-polymorph used in PBX formulations (LX-14, PBXN-5). Higher melting point than RDX.",
        "density_g_cm3": 1.905, "molecular_weight": 296.2, "oxygen_balance_co2_pct": -21.6,
        "thermochem": {
            "delta_hf_kj_mol": 74.9, "delta_hf_cal_mol": 17190.0,
            "q_explosion_kj_kg": 5680.0, "density_crystal_20c": 1.905,
            "melting_point_c": 280.0, "decomposition_onset_c": 280.0,
            "cea_species_name": "HMX", "cea_formula_str": "C 1 H 2 N 2 O 2",
            "gas_products_hint": "CO2, H2O, N2",
        },
        "sensitivity": {
            "bam_impact_j": 7.0, "bam_friction_n": 120.0, "esd_mj": 200.0, "dsc_onset_c": 280.0,
            "sensitivity_family": "nitroamine",
            "source_refs": "Cooper 1996; Akhavan 2011; NATO AOP-7",
        },
        "ageing": {
            "ea_kj_mol": 220.0, "a_preexp_s_inv": 5e18,
            "lifetime_25c_years_est": 80.0,
            "weakest_mechanism": "β→δ crystal phase transition accelerates above 167 °C",
        },
        "mech": None,
    },
    {
        "name_common": "CL-20", "name_short": "CL-20",
        "cas": "135285-90-4", "formula": "C6H6N12O12",
        "role_primary": "energetic_filler", "phase_25c": "solid",
        "family": "nitramine", "category": "High-energy Filler",
        "aliases": ["CL-20", "CL20", "HNIW", "hexanitrohexaazaisowurtzitane", "epsilon-CL-20", "cl-20", "cl20", "hniw"],
        "notes_short": "Highest-energy-density propellant-grade nitramine. ε-polymorph is most thermally stable. Brisance exceeds HMX. Expensive to synthesise.",
        "density_g_cm3": 2.044, "molecular_weight": 438.2, "oxygen_balance_co2_pct": -10.95,
        "thermochem": {
            "delta_hf_kj_mol": 365.0, "delta_hf_cal_mol": 87240.0,
            "q_explosion_kj_kg": 6200.0, "density_crystal_20c": 2.044,
            "melting_point_c": 254.0, "decomposition_onset_c": 228.0,
            "cea_species_name": "CL-20", "cea_formula_str": "C 6 H 6 N 12 O 12",
            "gas_products_hint": "CO2, H2O, N2 (near-stoich. O)",
        },
        "sensitivity": {
            "bam_impact_j": 4.0, "bam_friction_n": 54.0, "esd_mj": 100.0, "dsc_onset_c": 228.0,
            "sensitivity_family": "nitroamine",
            "source_refs": "Nielsen 1997 Chem.Mater. 9:761; Nair et al. 2010 Def.Sci.J.",
        },
        "ageing": None, "mech": None,
    },
    {
        "name_common": "TATB", "name_short": "TATB",
        "cas": "3058-38-6", "formula": "C6H6N6O6",
        "role_primary": "energetic_filler", "phase_25c": "solid",
        "family": "nitroaromatic", "category": "High-energy Filler",
        "aliases": ["TATB", "triaminotrinitrobenzene", "1,3,5-triamino-2,4,6-trinitrobenzene", "tatb"],
        "notes_short": "Insensitive high explosive (IHE) benchmark. Extremely resistant to accidental initiation — used in nuclear weapon primaries and insensitive munition (IM) formulations.",
        "density_g_cm3": 1.938, "molecular_weight": 258.1, "oxygen_balance_co2_pct": -55.8,
        "thermochem": {
            "delta_hf_kj_mol": -154.0, "q_explosion_kj_kg": 4200.0,
            "density_crystal_20c": 1.938, "melting_point_c": 350.0, "decomposition_onset_c": 360.0,
            "gas_products_hint": "CO2, H2O, N2, CO (fuel-rich)",
        },
        "sensitivity": {
            "bam_impact_j": 50.0, "bam_friction_n": 360.0, "esd_mj": 5000.0, "dsc_onset_c": 360.0,
            "sensitivity_family": "nitroaromatic_insensitive",
            "source_refs": "Cooper 1996; LLNL Explosives Handbook",
        },
        "ageing": {
            "ea_kj_mol": 185.0, "a_preexp_s_inv": 1e15,
            "lifetime_25c_years_est": 100.0,
            "weakest_mechanism": "Slow thermal oxidation; very long shelf life",
        },
        "mech": None,
    },
    {
        "name_common": "TNT", "name_short": "TNT",
        "cas": "118-96-7", "formula": "C7H5N3O6",
        "role_primary": "energetic_filler", "role_secondary": "melt_cast_matrix",
        "phase_25c": "solid", "family": "nitroaromatic", "category": "High-energy Filler",
        "aliases": ["TNT", "trinitrotoluene", "2,4,6-trinitrotoluene", "tnt"],
        "notes_short": "Reference melt-castable explosive. Low melting point (80.9 °C) enables melt-pour manufacturing. Brisance reference material. Carcinogenic; environmental persistence.",
        "density_g_cm3": 1.654, "molecular_weight": 227.1, "oxygen_balance_co2_pct": -74.0,
        "thermochem": {
            "delta_hf_kj_mol": -67.0, "q_explosion_kj_kg": 4520.0,
            "density_crystal_20c": 1.654, "melting_point_c": 80.9, "decomposition_onset_c": 295.0,
            "gas_products_hint": "CO2, H2O, N2, CO, C(soot) — oxygen deficient",
        },
        "sensitivity": {
            "bam_impact_j": 15.0, "bam_friction_n": 360.0, "esd_mj": 300.0, "dsc_onset_c": 295.0,
            "sensitivity_family": "nitroaromatic",
            "source_refs": "Cooper 1996; Akhavan 2011",
        },
        "ageing": None, "mech": None,
    },
    {
        "name_common": "PETN", "name_short": "PETN",
        "cas": "78-11-5", "formula": "C5H8N4O12",
        "role_primary": "energetic_filler", "phase_25c": "solid",
        "family": "nitrate_ester", "category": "High-energy Filler",
        "aliases": ["PETN", "pentaerythritol tetranitrate", "penthrite", "petn"],
        "notes_short": "High-performance nitrate ester explosive. High detonation velocity and pressure. Used in detonating cord, booster charges, medical explosives (Pentaerythritol tetranitrate vasodilator).",
        "density_g_cm3": 1.778, "molecular_weight": 316.1, "oxygen_balance_co2_pct": -10.1,
        "thermochem": {
            "delta_hf_kj_mol": -538.5, "q_explosion_kj_kg": 5810.0,
            "density_crystal_20c": 1.778, "melting_point_c": 141.3, "decomposition_onset_c": 170.0,
            "gas_products_hint": "CO2, H2O, N2 (near-stoich. O)",
        },
        "sensitivity": {
            "bam_impact_j": 3.0, "bam_friction_n": 60.0, "esd_mj": 30.0, "dsc_onset_c": 170.0,
            "sensitivity_family": "nitrate_ester",
            "source_refs": "Cooper 1996; Akhavan 2011",
        },
        "ageing": None, "mech": None,
    },
    {
        "name_common": "NTO", "name_short": "NTO",
        "cas": "932-64-9", "formula": "C2H2N4O3",
        "role_primary": "energetic_filler", "phase_25c": "solid",
        "family": "triazolone", "category": "High-energy Filler",
        "aliases": ["NTO", "3-nitro-1,2,4-triazol-5-one", "3-nitrotriazolone", "nto"],
        "notes_short": "Insensitive high explosive (IHE). Key ingredient in IMX-101 and other IM formulations as Comp B replacement. Slightly acidic; may corrode aluminium over time.",
        "density_g_cm3": 1.928, "molecular_weight": 130.1, "oxygen_balance_co2_pct": -16.7,
        "thermochem": {
            "delta_hf_kj_mol": -130.0, "q_explosion_kj_kg": 4350.0,
            "density_crystal_20c": 1.928, "decomposition_onset_c": 270.0,
            "gas_products_hint": "CO2, H2O, N2",
        },
        "sensitivity": {
            "bam_impact_j": 40.0, "bam_friction_n": 360.0, "esd_mj": 4000.0, "dsc_onset_c": 270.0,
            "sensitivity_family": "nitroaromatic_insensitive",
            "source_refs": "Agrawal 2010; NATO AOP-7",
        },
        "ageing": None, "mech": None,
    },
    {
        "name_common": "FOX-7", "name_short": "FOX-7",
        "cas": "145250-81-3", "formula": "C2H4N4O4",
        "role_primary": "energetic_filler", "phase_25c": "solid",
        "family": "nitroalkene", "category": "High-energy Filler",
        "aliases": ["FOX-7", "DADNE", "1,1-diamino-2,2-dinitroethylene", "diaminodinitroethylene", "fox-7", "dadne"],
        "notes_short": "Ultra-insensitive, high-energy filler. Similar performance to RDX but far less sensitive. Candidate for next-generation IM propellants and explosives.",
        "density_g_cm3": 1.885, "molecular_weight": 148.1, "oxygen_balance_co2_pct": -21.6,
        "thermochem": {
            "delta_hf_kj_mol": -134.0, "q_explosion_kj_kg": 5100.0,
            "density_crystal_20c": 1.885, "decomposition_onset_c": 230.0,
        },
        "sensitivity": {
            "bam_impact_j": 17.0, "bam_friction_n": 360.0, "esd_mj": 3000.0, "dsc_onset_c": 230.0,
            "sensitivity_family": "nitroaromatic_insensitive",
            "source_refs": "Anniyappan et al. 2006; NATO AOP-7",
        },
        "ageing": None, "mech": None,
    },
    {
        "name_common": "Nitroguanidine", "name_short": "NQ",
        "cas": "556-88-7", "formula": "CH4N4O2",
        "role_primary": "energetic_filler", "role_secondary": "flash_suppressant",
        "phase_25c": "solid", "family": "nitroguanidine", "category": "High-energy Filler",
        "aliases": ["NQ", "nitroguanidine", "picrite", "nq"],
        "notes_short": "High-nitrogen, insensitive filler. Used in triple-base gun propellants (with NC/NG) for flash suppression and LOVA formulations.",
        "density_g_cm3": 1.715, "molecular_weight": 104.1, "oxygen_balance_co2_pct": -30.8,
        "thermochem": {
            "delta_hf_kj_mol": -92.9, "q_explosion_kj_kg": 3200.0,
            "density_crystal_20c": 1.715, "melting_point_c": 239.0, "decomposition_onset_c": 239.0,
            "gas_products_hint": "N2, H2O, CO2, CO — low temperature",
        },
        "sensitivity": {
            "bam_impact_j": 25.0, "bam_friction_n": 360.0, "esd_mj": 1000.0, "dsc_onset_c": 239.0,
            "sensitivity_family": "nitroamine_insensitive",
            "source_refs": "Kubota 2015; Cooper 1996",
        },
        "ageing": None, "mech": None,
    },
    {
        "name_common": "DNAN", "name_short": "DNAN",
        "cas": "119-27-7", "formula": "C7H6N2O5",
        "role_primary": "energetic_filler", "role_secondary": "melt_cast_matrix",
        "phase_25c": "solid", "family": "nitroaromatic", "category": "High-energy Filler",
        "aliases": ["DNAN", "dinitroanisole", "2,4-dinitroanisole", "dnan"],
        "notes_short": "IM-compliant melt-cast matrix for DNAN-based explosives (IMX-101, IMX-104). Lower melting point than TNT (94 °C). Far less toxic. Low sensitivity.",
        "density_g_cm3": 1.341, "molecular_weight": 198.1, "oxygen_balance_co2_pct": -103.9,
        "thermochem": {
            "delta_hf_kj_mol": -291.0, "melting_point_c": 94.0, "decomposition_onset_c": 290.0,
        },
        "sensitivity": {
            "bam_impact_j": 50.0, "bam_friction_n": 360.0, "esd_mj": 2000.0, "dsc_onset_c": 290.0,
            "sensitivity_family": "nitroaromatic",
            "source_refs": "Agrawal 2010; ARDEC IMX-101 datasheet",
        },
        "ageing": None, "mech": None,
    },
    {
        "name_common": "HNS", "name_short": "HNS",
        "cas": "20062-22-0", "formula": "C14H6N6O12",
        "role_primary": "energetic_filler", "phase_25c": "solid",
        "family": "nitroaromatic", "category": "High-energy Filler",
        "aliases": ["HNS", "hexanitrostilbene", "2,2',4,4',6,6'-hexanitrostilbene", "hns"],
        "notes_short": "High-temperature-stable explosive. Retains explosive properties up to 260 °C. Used in space and weapon systems requiring thermal resistance.",
        "density_g_cm3": 1.745, "molecular_weight": 450.2, "oxygen_balance_co2_pct": -67.6,
        "thermochem": {"delta_hf_kj_mol": -15.0, "decomposition_onset_c": 318.0},
        "sensitivity": {
            "bam_impact_j": 5.0, "bam_friction_n": 240.0, "esd_mj": 200.0, "dsc_onset_c": 318.0,
            "sensitivity_family": "nitroaromatic", "source_refs": "Cooper 1996",
        },
        "ageing": None, "mech": None,
    },
    {
        "name_common": "Tetryl", "name_short": "Tetryl",
        "cas": "479-45-8", "formula": "C7H5N5O8",
        "role_primary": "energetic_filler", "phase_25c": "solid",
        "family": "nitroaromatic", "category": "High-energy Filler",
        "aliases": ["tetryl", "2,4,6-trinitrophenylmethylnitramine"],
        "notes_short": "Legacy booster explosive. High sensitivity; skin sensitiser. Largely replaced by RDX and PETN in modern systems.",
        "density_g_cm3": 1.73, "molecular_weight": 287.1, "oxygen_balance_co2_pct": -47.4,
        "thermochem": {"delta_hf_kj_mol": 22.0, "melting_point_c": 128.5, "decomposition_onset_c": 187.0},
        "sensitivity": {
            "bam_impact_j": 3.0, "bam_friction_n": 60.0, "esd_mj": 100.0, "dsc_onset_c": 187.0,
            "sensitivity_family": "nitroaromatic", "source_refs": "Cooper 1996",
        },
        "ageing": None, "mech": None,
    },

    # ── Nitrate ester plasticisers ────────────────────────────────────────────
    {
        "name_common": "Nitroglycerin", "name_short": "NG",
        "cas": "55-63-0", "formula": "C3H5N3O9",
        "role_primary": "energetic_plasticiser", "phase_25c": "liquid",
        "family": "nitrate_ester", "category": "Plasticiser (energetic)",
        "aliases": ["NG", "nitroglycerine", "glyceryl trinitrate", "nitroglycerin", "ng"],
        "notes_short": "Classic energetic plasticiser for double-base propellants. High energy content; extreme sensitivity as pure liquid. Migrates at elevated temperature — requires stabilisers.",
        "density_g_cm3": 1.593, "molecular_weight": 227.1, "oxygen_balance_co2_pct": 3.5,
        "thermochem": {
            "delta_hf_kj_mol": -370.0, "delta_hf_cal_mol": -88290.0,
            "q_explosion_kj_kg": 6200.0, "density_crystal_20c": 1.593,
            "melting_point_c": 13.0, "decomposition_onset_c": 160.0,
            "cea_species_name": "NITRGL", "cea_formula_str": "C 3 H 5 N 3 O 9",
            "gas_products_hint": "CO2, H2O, N2, O2 (slight oxygen excess)",
        },
        "sensitivity": {
            "bam_impact_j": 0.2, "bam_friction_n": 0.1, "esd_mj": 0.1, "dsc_onset_c": 160.0,
            "sensitivity_family": "nitrate_ester_liquid",
            "source_refs": "Cooper 1996; Akhavan 2011",
        },
        "ageing": {
            "ea_kj_mol": 142.0, "a_preexp_s_inv": 1e12,
            "lifetime_25c_years_est": 5.0,
            "weakest_mechanism": "NG migration / evaporation; NC autocatalytic decomposition in matrix",
        },
        "mech": None,
    },
    {
        "name_common": "Nitrocellulose", "name_short": "NC",
        "cas": "9004-70-0", "formula": "C6H7N3O11",
        "role_primary": "binder", "role_secondary": "energetic_matrix",
        "phase_25c": "solid", "family": "nitrate_ester", "category": "Binder",
        "aliases": ["NC", "nitrocellulose", "NC 13.4%N", "nc", "guncotton"],
        "notes_short": "Energetic polymer binder for single- and double-base propellants. Nitrogen content (12–13.5 %) determines energy. Autocatalytic decomposition releases NO2 — requires stabilisers (DPA, EC, 2-NDPA).",
        "density_g_cm3": 1.67, "molecular_weight": 297.1, "oxygen_balance_co2_pct": -28.7,
        "thermochem": {
            "delta_hf_kj_mol": -681.0, "delta_hf_cal_mol": -163000.0,
            "q_explosion_kj_kg": 4000.0, "density_crystal_20c": 1.67,
            "decomposition_onset_c": 185.0,
            "cea_species_name": "NC1250", "cea_formula_str": "C 6 H 7 N 3 O 11",
            "gas_products_hint": "CO2, H2O, N2, CO",
        },
        "sensitivity": {
            "bam_impact_j": 3.0, "bam_friction_n": 120.0, "esd_mj": 200.0, "dsc_onset_c": 185.0,
            "sensitivity_family": "nitrate_ester",
            "source_refs": "Kubota 2015; Cooper 1996",
        },
        "ageing": {
            "ea_kj_mol": 155.0, "a_preexp_s_inv": 5e13,
            "lifetime_25c_years_est": 15.0,
            "weakest_mechanism": "Autocatalytic NO2 release; stabiliser depletion",
        },
        "mech": {"tg_c": 55.0, "notes": "Tg varies with nitrogen content and plasticiser"},
    },
    {
        "name_common": "TMETN", "name_short": "TMETN",
        "cas": "3032-55-1", "formula": "C5H9N3O9",
        "role_primary": "energetic_plasticiser", "phase_25c": "liquid",
        "family": "nitrate_ester", "category": "Plasticiser (energetic)",
        "aliases": ["TMETN", "trimethylolethane trinitrate", "trimethylol ethane trinitrate", "tmetn"],
        "notes_short": "Higher-freezing-point alternative to NG; less migration. Used in triple-base and LOVA propellants.",
        "density_g_cm3": 1.47, "molecular_weight": 255.1, "oxygen_balance_co2_pct": -37.0,
        "thermochem": {
            "delta_hf_kj_mol": -768.0, "delta_hf_cal_mol": -183560.0,
            "density_crystal_20c": 1.47, "melting_point_c": -14.0, "decomposition_onset_c": 165.0,
            "cea_species_name": "TMETN", "cea_formula_str": "C 5 H 9 N 3 O 9",
        },
        "sensitivity": {
            "bam_impact_j": 4.0, "bam_friction_n": 100.0, "esd_mj": 100.0, "dsc_onset_c": 165.0,
            "sensitivity_family": "nitrate_ester",
            "source_refs": "Akhavan 2011; NIST WebBook",
        },
        "ageing": None, "mech": None,
    },
    {
        "name_common": "BTTN", "name_short": "BTTN",
        "cas": "6659-60-5", "formula": "C4H7N3O9",
        "role_primary": "energetic_plasticiser", "phase_25c": "liquid",
        "family": "nitrate_ester", "category": "Plasticiser (energetic)",
        "aliases": ["BTTN", "1,2,4-butanetriol trinitrate", "butanetriol trinitrate", "bttn"],
        "notes_short": "Energetic plasticiser with good low-temperature properties. Used as NG replacement in cold-climate propellants.",
        "density_g_cm3": 1.52, "molecular_weight": 241.1, "oxygen_balance_co2_pct": -26.5,
        "thermochem": {
            "delta_hf_kj_mol": -790.0, "delta_hf_cal_mol": -188800.0,
            "density_crystal_20c": 1.52, "decomposition_onset_c": 165.0,
            "cea_species_name": "BTTN", "cea_formula_str": "C 4 H 7 N 3 O 9",
        },
        "sensitivity": {
            "bam_impact_j": 4.0, "bam_friction_n": 100.0, "esd_mj": 100.0, "dsc_onset_c": 165.0,
            "sensitivity_family": "nitrate_ester",
            "source_refs": "Cooper 1996; NIST WebBook",
        },
        "ageing": None, "mech": None,
    },
    {
        "name_common": "DEGDN", "name_short": "DEGDN",
        "cas": "693-21-0", "formula": "C4H8N2O7",
        "role_primary": "energetic_plasticiser", "phase_25c": "liquid",
        "family": "nitrate_ester", "category": "Plasticiser (energetic)",
        "aliases": ["DEGDN", "diethylene glycol dinitrate", "diethyleneglycol dinitrate", "degdn"],
        "notes_short": "Energetic plasticiser used in gun propellant compositions. Moderate sensitivity, low pour point.",
        "density_g_cm3": 1.38, "molecular_weight": 196.1,
        "thermochem": {
            "delta_hf_kj_mol": -520.0, "delta_hf_cal_mol": -124200.0,
            "density_crystal_20c": 1.38, "melting_point_c": -11.5, "decomposition_onset_c": 155.0,
            "cea_species_name": "DEGDN", "cea_formula_str": "C 4 H 8 N 2 O 7",
        },
        "sensitivity": {
            "bam_impact_j": 4.0, "bam_friction_n": 80.0, "esd_mj": 100.0, "dsc_onset_c": 155.0,
            "sensitivity_family": "energetic_plasticiser",
            "source_refs": "Korobeinichev et al. 2007",
        },
        "ageing": None, "mech": None,
    },
    {
        "name_common": "TEGDN", "name_short": "TEGDN",
        "cas": "111-22-8", "formula": "C6H12N2O8",
        "role_primary": "energetic_plasticiser", "phase_25c": "liquid",
        "family": "nitrate_ester", "category": "Plasticiser (energetic)",
        "aliases": ["TEGDN", "triethyleneglycol dinitrate", "triethylene glycol dinitrate", "tegdn"],
        "notes_short": "Energetic plasticiser with good solvating power for NC. Lower sensitivity than NG.",
        "density_g_cm3": 1.33, "molecular_weight": 240.2,
        "thermochem": {"delta_hf_kj_mol": -690.0, "melting_point_c": -20.0, "decomposition_onset_c": 160.0},
        "sensitivity": {
            "bam_impact_j": 6.0, "bam_friction_n": 120.0, "esd_mj": 150.0, "dsc_onset_c": 160.0,
            "sensitivity_family": "nitrate_ester", "source_refs": "Akhavan 2011",
        },
        "ageing": None, "mech": None,
    },
    {
        "name_common": "EGDN", "name_short": "EGDN",
        "cas": "628-96-6", "formula": "C2H4N2O6",
        "role_primary": "energetic_plasticiser", "phase_25c": "liquid",
        "family": "nitrate_ester", "category": "Plasticiser (energetic)",
        "aliases": ["EGDN", "nitroglycol", "ethylene glycol dinitrate", "egdn"],
        "notes_short": "Freezing-point depressant for NG in cold-weather propellants. More volatile than NG; more vapour pressure. Very sensitive.",
        "density_g_cm3": 1.491, "molecular_weight": 152.1, "oxygen_balance_co2_pct": 10.5,
        "thermochem": {"delta_hf_kj_mol": -369.0, "melting_point_c": -22.0, "decomposition_onset_c": 155.0},
        "sensitivity": {
            "bam_impact_j": 0.5, "bam_friction_n": 10.0, "esd_mj": 10.0, "dsc_onset_c": 155.0,
            "sensitivity_family": "nitrate_ester_liquid", "source_refs": "Cooper 1996",
        },
        "ageing": None, "mech": None,
    },
    {
        "name_common": "DINA", "name_short": "DINA",
        "cas": "4447-68-1", "formula": "C4H8N4O8",
        "role_primary": "energetic_plasticiser", "phase_25c": "solid",
        "family": "nitroamine_ester", "category": "Plasticiser (energetic)",
        "aliases": ["DINA", "diethylnitramine dinitrate", "DMNA", "DNDA", "dina"],
        "notes_short": "Energetic plasticiser combining nitramine and nitrate ester groups. Good solvating power for NC. Used in advanced gun and rocket propellant research.",
        "density_g_cm3": 1.49, "molecular_weight": 240.1,
        "thermochem": {
            "delta_hf_kj_mol": -250.8, "delta_hf_cal_mol": -60000.0,
            "density_crystal_20c": 1.49, "decomposition_onset_c": 175.0,
            "cea_species_name": "DINA", "cea_formula_str": "C 4 H 8 N 4 O 8",
        },
        "sensitivity": {
            "bam_impact_j": 10.0, "bam_friction_n": 100.0, "esd_mj": 150.0, "dsc_onset_c": 175.0,
            "sensitivity_family": "energetic_plasticiser",
            "source_refs": "Akhavan 2011 §6; Urbanski Vol.2",
        },
        "ageing": None, "mech": None,
    },
    {
        "name_common": "Bu-NENA", "name_short": "Bu-NENA",
        "cas": "82496-12-6", "formula": "C6H13N3O5",
        "role_primary": "energetic_plasticiser", "phase_25c": "liquid",
        "family": "nitroamine_ester", "category": "Plasticiser (energetic)",
        "aliases": ["Bu-NENA", "n-butyl-NENA", "butyl NENA", "bunena", "bu-nena", "butyl nena"],
        "notes_short": "Low-migration energetic plasticiser for advanced propellants. Very low volatility; used with GAP binders in reduced-signature formulations.",
        "density_g_cm3": 1.22, "molecular_weight": 195.2,
        "thermochem": {
            "delta_hf_kj_mol": -314.0, "delta_hf_cal_mol": -75000.0,
            "density_crystal_20c": 1.22, "melting_point_c": -15.0, "decomposition_onset_c": 175.0,
            "cea_species_name": "BUNENA", "cea_formula_str": "C 6 H 13 N 3 O 5",
        },
        "sensitivity": {
            "bam_impact_j": 8.0, "bam_friction_n": 120.0, "esd_mj": 200.0, "dsc_onset_c": 175.0,
            "sensitivity_family": "energetic_plasticiser",
            "source_refs": "Lochert DSTO-TR-1350 2003; Wingborg et al. 2006",
        },
        "ageing": None, "mech": None,
    },
    {
        "name_common": "BDNPA/F", "name_short": "BDNPA/F",
        "cas": None, "formula": "C7H12N4O10",
        "role_primary": "energetic_plasticiser", "phase_25c": "liquid",
        "family": "nitroaliphatic", "category": "Plasticiser (energetic)",
        "aliases": ["BDNPA/F", "bis(2,2-dinitropropyl) acetal/formal", "BDNPA", "BDNPF"],
        "notes_short": "Binary energetic plasticiser used in PBXN-6 and other naval PBX. Very low sensitivity.",
        "density_g_cm3": 1.39, "molecular_weight": 328.2,
        "thermochem": {"decomposition_onset_c": 175.0},
        "sensitivity": {
            "bam_impact_j": 12.0, "bam_friction_n": 140.0, "esd_mj": 300.0, "dsc_onset_c": 175.0,
            "sensitivity_family": "energetic_plasticiser", "source_refs": "LLNL Explosives Handbook",
        },
        "ageing": None, "mech": None,
    },

    # ── Inert plasticisers ────────────────────────────────────────────────────
    {
        "name_common": "DBP", "name_short": "DBP",
        "cas": "84-74-2", "formula": "C16H22O4",
        "role_primary": "inert_plasticiser", "phase_25c": "liquid",
        "family": "phthalate_ester", "category": "Plasticiser (inert)",
        "aliases": ["DBP", "dibutyl phthalate", "dbp"],
        "notes_short": "Inert plasticiser for NC-based propellants and PBX binders. Good solvating power. Classified as reproductive toxin (SVHC under REACH).",
        "density_g_cm3": 1.047, "molecular_weight": 278.3,
        "thermochem": {
            "delta_hf_kj_mol": -820.0, "delta_hf_cal_mol": -196200.0,
            "density_crystal_20c": 1.047, "decomposition_onset_c": 350.0,
            "cea_species_name": "DiButylPhthalate", "cea_formula_str": "C 16 H 22 O 4",
        },
        "sensitivity": {
            "bam_impact_j": 100.0, "bam_friction_n": 360.0, "esd_mj": 1000.0, "dsc_onset_c": 350.0,
            "sensitivity_family": "inert_plasticiser",
            "source_refs": "Cooper 1996",
        },
        "ageing": None, "mech": None,
    },
    {
        "name_common": "DOA", "name_short": "DOA",
        "cas": "103-23-1", "formula": "C22H42O4",
        "role_primary": "inert_plasticiser", "phase_25c": "liquid",
        "family": "adipate_ester", "category": "Plasticiser (inert)",
        "aliases": ["DOA", "dioctyl adipate", "doa"],
        "notes_short": "Low-temperature inert plasticiser for HTPB and PBX binders. Improves cold-temperature mechanical properties. Non-toxic.",
        "density_g_cm3": 0.924, "molecular_weight": 370.6,
        "thermochem": {
            "delta_hf_kj_mol": -1215.03, "delta_hf_cal_mol": -290400.0,
            "density_crystal_20c": 0.924, "decomposition_onset_c": 400.0,
            "cea_species_name": "DOA(L)", "cea_formula_str": "C 22 H 42 O 4",
        },
        "sensitivity": {
            "bam_impact_j": 100.0, "bam_friction_n": 360.0, "esd_mj": 1000.0, "dsc_onset_c": 400.0,
            "sensitivity_family": "inert_plasticiser", "source_refs": "Cooper 1996",
        },
        "ageing": None, "mech": None,
    },
    {
        "name_common": "DOP", "name_short": "DOP",
        "cas": "117-81-7", "formula": "C24H38O4",
        "role_primary": "inert_plasticiser", "phase_25c": "liquid",
        "family": "phthalate_ester", "category": "Plasticiser (inert)",
        "aliases": ["DOP", "dioctyl phthalate", "bis(2-ethylhexyl) phthalate", "DEHP"],
        "notes_short": "Legacy inert plasticiser. Classified as SVHC reproductive toxin under REACH. Being phased out in favour of DOA and DOTP.",
        "density_g_cm3": 0.986, "molecular_weight": 390.6,
        "thermochem": {"delta_hf_kj_mol": -960.0, "decomposition_onset_c": 380.0},
        "sensitivity": {
            "bam_impact_j": 100.0, "bam_friction_n": 360.0, "esd_mj": 1000.0, "dsc_onset_c": 380.0,
            "sensitivity_family": "inert_plasticiser", "source_refs": "Cooper 1996",
        },
        "ageing": None, "mech": None,
    },

    # ── Inert binders ─────────────────────────────────────────────────────────
    {
        "name_common": "HTPB", "name_short": "HTPB",
        "cas": "69102-90-5", "formula": "(C4H6)n·diol",
        "role_primary": "binder", "phase_25c": "liquid",
        "family": "polymer", "category": "Binder",
        "aliases": ["HTPB", "hydroxyl-terminated polybutadiene", "HTPB R-45M", "binder", "htpb"],
        "notes_short": "Industry-standard elastomeric binder for composite solid propellants. Excellent mechanical properties across wide temperature range. Cured with isocyanate (IPDI, MDI).",
        "density_g_cm3": 0.905, "molecular_weight": None,
        "thermochem": {
            "delta_hf_kj_mol": -51.88, "delta_hf_cal_mol": -12400.0,
            "density_crystal_20c": 0.905, "decomposition_onset_c": 350.0,
            "cea_species_name": "HTPB-Binder", "cea_formula_str": "C 10 H 15.4 O 0.07",
        },
        "sensitivity": {
            "bam_impact_j": 100.0, "bam_friction_n": 360.0, "esd_mj": 1000.0, "dsc_onset_c": 350.0,
            "sensitivity_family": "inert_binder",
            "source_refs": "Kubota 2015; Sutton & Biblarz 2016",
        },
        "ageing": {
            "ea_kj_mol": 80.0, "a_preexp_s_inv": 1e7,
            "lifetime_25c_years_est": 20.0,
            "weakest_mechanism": "HTPB chain scission and oxidation; urethane bond hydrolysis",
        },
        "mech": {"e_modulus_mpa": 1.5, "tg_c": -80.0, "notes": "Typical cured Tg; modulus highly cure-ratio dependent"},
    },
    {
        "name_common": "GAP", "name_short": "GAP",
        "cas": "68892-29-5", "formula": "(C3H5N3O)n",
        "role_primary": "binder", "role_secondary": "energetic_binder",
        "phase_25c": "liquid", "family": "azide_polymer", "category": "Binder",
        "aliases": ["GAP", "glycidyl azide polymer", "poly(glycidyl azide)", "poly glycidyl azide", "gap"],
        "notes_short": "Energetic binder with azide pendant groups. Exothermic decomposition contributes to propellant performance. Compatible with CL-20, HMX, and ADN.",
        "density_g_cm3": 1.30, "molecular_weight": 99.09,
        "thermochem": {
            "delta_hf_kj_mol": 117.0, "delta_hf_cal_mol": 27950.0,
            "density_crystal_20c": 1.30, "decomposition_onset_c": 220.0,
            "cea_species_name": "GlycidylAzidePolymer", "cea_formula_str": "C 3 H 5 N 3 O 1",
        },
        "sensitivity": {
            "bam_impact_j": 20.0, "bam_friction_n": 120.0, "esd_mj": 500.0, "dsc_onset_c": 220.0,
            "sensitivity_family": "energetic_binder",
            "source_refs": "Kubota 2015 §4.5; Frankel et al. 1992",
        },
        "ageing": None,
        "mech": {"e_modulus_mpa": 0.5, "tg_c": -45.0, "notes": "Tg depends on M_n and cure agent"},
    },
    {
        "name_common": "PBAN", "name_short": "PBAN",
        "cas": None, "formula": "—",
        "role_primary": "binder", "phase_25c": "solid",
        "family": "polymer", "category": "Binder",
        "aliases": ["PBAN", "polybutadiene acrylonitrile", "polybutadiene acrylic acid acrylonitrile"],
        "notes_short": "Binder used in Space Shuttle SRM (Thiokol/ATK TP-H1148 formulation with AP/Al). Provides good mechanical properties and fuel contribution.",
        "density_g_cm3": 0.98,
        "thermochem": {"decomposition_onset_c": 340.0},
        "sensitivity": {
            "bam_impact_j": 100.0, "bam_friction_n": 360.0, "esd_mj": 1000.0, "dsc_onset_c": 340.0,
            "sensitivity_family": "inert_binder", "source_refs": "Sutton & Biblarz 2016",
        },
        "ageing": None, "mech": None,
    },
    {
        "name_common": "CTPB", "name_short": "CTPB",
        "cas": None, "formula": "(C4H6)n·diacid",
        "role_primary": "binder", "phase_25c": "liquid",
        "family": "polymer", "category": "Binder",
        "aliases": ["CTPB", "carboxyl-terminated polybutadiene"],
        "notes_short": "Legacy composite binder; predecessor to HTPB. Cured with epoxy. Lower mechanical performance than HTPB.",
        "density_g_cm3": 0.91,
        "thermochem": {"decomposition_onset_c": 345.0},
        "sensitivity": {
            "bam_impact_j": 100.0, "bam_friction_n": 360.0, "esd_mj": 1000.0, "dsc_onset_c": 345.0,
            "sensitivity_family": "inert_binder", "source_refs": "Kubota 2015",
        },
        "ageing": None, "mech": {"tg_c": -70.0},
    },
    {
        "name_common": "HTPE", "name_short": "HTPE",
        "cas": None, "formula": "(C4H8O)n·triol",
        "role_primary": "binder", "phase_25c": "liquid",
        "family": "polymer", "category": "Binder",
        "aliases": ["HTPE", "hydroxyl-terminated polyether", "HTPE binder"],
        "notes_short": "Low-signature HTPB replacement. Combustion products are largely CO2/H2O with minimal soot. Used in clean-burning space propellants.",
        "density_g_cm3": 0.95,
        "thermochem": {"decomposition_onset_c": 340.0},
        "sensitivity": {
            "bam_impact_j": 100.0, "bam_friction_n": 360.0, "esd_mj": 1000.0, "dsc_onset_c": 340.0,
            "sensitivity_family": "inert_binder", "source_refs": "Doriath et al. 2002",
        },
        "ageing": None, "mech": {"tg_c": -78.0},
    },
    {
        "name_common": "polyNIMMO", "name_short": "polyNIMMO",
        "cas": None, "formula": "(C5H9NO4)n",
        "role_primary": "binder", "role_secondary": "energetic_binder",
        "phase_25c": "solid", "family": "nitrate_ester_polymer", "category": "Binder",
        "aliases": ["polyNIMMO", "poly(3-nitratomethyl-3-methyloxetane)", "poly NIMMO"],
        "notes_short": "Energetic binder with pendant nitrate ester groups. Good mechanical properties. Used in high-performance IM formulations.",
        "density_g_cm3": 1.26,
        "thermochem": {"delta_hf_kj_mol": -400.0, "decomposition_onset_c": 200.0},
        "sensitivity": {
            "bam_impact_j": 15.0, "bam_friction_n": 80.0, "esd_mj": 300.0, "dsc_onset_c": 200.0,
            "sensitivity_family": "energetic_binder", "source_refs": "Golding et al. 2002",
        },
        "ageing": None, "mech": {"tg_c": -25.0},
    },
    {
        "name_common": "BAMO", "name_short": "BAMO",
        "cas": None, "formula": "(C5H8N6O)n",
        "role_primary": "binder", "role_secondary": "energetic_binder",
        "phase_25c": "solid", "family": "azide_polymer", "category": "Binder",
        "aliases": ["BAMO", "bis-azidomethyl oxetane", "poly-BAMO"],
        "notes_short": "Energetic binder with bis-azide pendant groups. High nitrogen content; used in BAMO/AMMO copolymer formulations for IHE propellants.",
        "density_g_cm3": 1.30,
        "thermochem": {"delta_hf_kj_mol": 210.0, "decomposition_onset_c": 200.0},
        "sensitivity": {
            "bam_impact_j": 15.0, "bam_friction_n": 80.0, "esd_mj": 300.0, "dsc_onset_c": 200.0,
            "sensitivity_family": "energetic_binder", "source_refs": "Ampleman et al. 1996",
        },
        "ageing": None, "mech": {"tg_c": -39.0},
    },

    # ── Metal fuels ───────────────────────────────────────────────────────────
    {
        "name_common": "Aluminum", "name_short": "Al",
        "cas": "7429-90-5", "formula": "Al",
        "role_primary": "fuel", "phase_25c": "solid",
        "family": "metal_fuel", "category": "Metal Fuel",
        "aliases": ["Al", "Aluminum", "Aluminium", "aluminum", "aluminium", "al"],
        "notes_short": "Standard metal fuel for composite solid propellants. Increases Isp and flame temperature. Combustion forms Al2O3 condensed phase — contributes to two-phase loss in nozzle.",
        "density_g_cm3": 2.70, "molecular_weight": 26.98,
        "thermochem": {
            "delta_hf_kj_mol": 0.0, "delta_hf_cal_mol": 0.0,
            "density_crystal_20c": 2.70, "melting_point_c": 660.0,
            "cea_species_name": "Aluminum", "cea_formula_str": "AL 1",
            "gas_products_hint": "Al2O3 condensed (two-phase loss; IR-opaque plume)",
        },
        "sensitivity": {
            "bam_impact_j": 100.0, "bam_friction_n": 360.0, "esd_mj": 200.0, "dsc_onset_c": 660.0,
            "sensitivity_family": "metal_fuel",
            "source_refs": "Kubota 2015; Sutton & Biblarz 2016",
        },
        "ageing": None,
        "mech": None,
    },
    {
        "name_common": "Magnesium", "name_short": "Mg",
        "cas": "7439-95-4", "formula": "Mg",
        "role_primary": "fuel", "phase_25c": "solid",
        "family": "metal_fuel", "category": "Metal Fuel",
        "aliases": ["Mg", "Magnesium", "magnesium", "mg"],
        "notes_short": "Pyrotechnic metal fuel. Burns brilliantly white (spectral peak 470 nm). Used in flares, illuminants, and some incendiary compositions.",
        "density_g_cm3": 1.738, "molecular_weight": 24.31,
        "thermochem": {
            "delta_hf_kj_mol": 0.0, "delta_hf_cal_mol": 0.0,
            "density_crystal_20c": 1.738, "melting_point_c": 650.0,
            "cea_species_name": "Magnesium", "cea_formula_str": "MG 1",
            "gas_products_hint": "MgO (bright white; hygroscopic)",
        },
        "sensitivity": {
            "bam_impact_j": 80.0, "bam_friction_n": 240.0, "esd_mj": 100.0, "dsc_onset_c": 500.0,
            "sensitivity_family": "metal_fuel", "source_refs": "Conkling 1985",
        },
        "ageing": None, "mech": None,
    },
    {
        "name_common": "Boron", "name_short": "B",
        "cas": "7440-42-8", "formula": "B",
        "role_primary": "fuel", "phase_25c": "solid",
        "family": "metal_fuel", "category": "Metal Fuel",
        "aliases": ["B", "Boron", "boron"],
        "notes_short": "Highest gravimetric heat of combustion of any solid fuel element. Used in BKNO3, ducted rockets. Ignition difficult — oxide passivation layer must be overcome.",
        "density_g_cm3": 2.34, "molecular_weight": 10.81,
        "thermochem": {
            "delta_hf_kj_mol": 0.0, "delta_hf_cal_mol": 0.0,
            "density_crystal_20c": 2.34, "melting_point_c": 2076.0,
            "cea_species_name": "Boron", "cea_formula_str": "B 1",
            "gas_products_hint": "B2O3 (liquid/solid condensed; passivating)",
        },
        "sensitivity": {
            "bam_impact_j": 100.0, "bam_friction_n": 360.0, "esd_mj": 500.0, "dsc_onset_c": 700.0,
            "sensitivity_family": "metal_fuel", "source_refs": "Conkling 1985; Kubota 2015",
        },
        "ageing": None, "mech": None,
    },
    {
        "name_common": "Iron oxide", "name_short": "Fe2O3",
        "cas": "1309-37-1", "formula": "Fe2O3",
        "role_primary": "burn_rate_modifier", "phase_25c": "solid",
        "family": "metal_oxide", "category": "Burn-rate Modifier",
        "aliases": ["Fe2O3", "iron oxide", "ferric oxide", "hematite", "fe2o3"],
        "notes_short": "Burn rate catalyst for AP-composite and double-base propellants. Promotes AP decomposition at the burning surface. Used at 0.2–1.5 wt%.",
        "density_g_cm3": 5.24, "molecular_weight": 159.7,
        "thermochem": {
            "delta_hf_kj_mol": -824.2, "delta_hf_cal_mol": -197700.0,
            "density_crystal_20c": 5.24, "melting_point_c": 1565.0,
            "cea_species_name": "Fe2O3", "cea_formula_str": "FE 2 O 3",
        },
        "sensitivity": {
            "bam_impact_j": 100.0, "bam_friction_n": 360.0, "esd_mj": 2000.0, "dsc_onset_c": 600.0,
            "sensitivity_family": "metal_oxide", "source_refs": "Kubota 2015",
        },
        "ageing": None, "mech": None,
    },
    {
        "name_common": "Copper chromite", "name_short": "CuCr2O4",
        "cas": "12053-18-8", "formula": "CuCr2O4",
        "role_primary": "burn_rate_modifier", "phase_25c": "solid",
        "family": "metal_oxide", "category": "Burn-rate Modifier",
        "aliases": ["copper chromite", "CuCr2O4", "copper(II) chromite"],
        "notes_short": "Burn rate modifier/catalyst for double-base and composite propellants. More active than Fe2O3 for burn rate plateau formation.",
        "density_g_cm3": 5.4, "molecular_weight": 231.5,
        "thermochem": None,
        "sensitivity": {
            "bam_impact_j": 100.0, "bam_friction_n": 360.0, "esd_mj": 2000.0, "dsc_onset_c": 700.0,
            "sensitivity_family": "metal_oxide", "source_refs": "Kubota 2015",
        },
        "ageing": None, "mech": None,
    },
    {
        "name_common": "Zirconium", "name_short": "Zr",
        "cas": "7440-67-7", "formula": "Zr",
        "role_primary": "fuel", "phase_25c": "solid",
        "family": "metal_fuel", "category": "Metal Fuel",
        "aliases": ["Zr", "Zirconium", "zirconium"],
        "notes_short": "Pyrotechnic metal fuel. Rapid ignition. Used in delay compositions, spark igniters, and BKNO3-type primers. Fine powder is spontaneously flammable in air.",
        "density_g_cm3": 6.51, "molecular_weight": 91.22,
        "thermochem": {"delta_hf_kj_mol": 0.0, "melting_point_c": 1855.0},
        "sensitivity": {
            "bam_impact_j": 20.0, "bam_friction_n": 40.0, "esd_mj": 20.0, "dsc_onset_c": 400.0,
            "sensitivity_family": "metal_fuel", "source_refs": "Conkling 1985",
        },
        "ageing": None, "mech": None,
    },
    {
        "name_common": "Titanium", "name_short": "Ti",
        "cas": "7440-32-6", "formula": "Ti",
        "role_primary": "fuel", "phase_25c": "solid",
        "family": "metal_fuel", "category": "Metal Fuel",
        "aliases": ["Ti", "Titanium", "titanium"],
        "notes_short": "Pyrotechnic metal fuel. Brilliant white flash. Used in photoflash cartridges and some pyrotechnic delay compositions.",
        "density_g_cm3": 4.51, "molecular_weight": 47.87,
        "thermochem": {"delta_hf_kj_mol": 0.0, "melting_point_c": 1668.0},
        "sensitivity": {
            "bam_impact_j": 30.0, "bam_friction_n": 100.0, "esd_mj": 50.0, "dsc_onset_c": 500.0,
            "sensitivity_family": "metal_fuel", "source_refs": "Conkling 1985",
        },
        "ageing": None, "mech": None,
    },
    {
        "name_common": "Boron carbide", "name_short": "B4C",
        "cas": "12069-32-8", "formula": "B4C",
        "role_primary": "fuel", "phase_25c": "solid",
        "family": "metal_fuel", "category": "Metal Fuel",
        "aliases": ["B4C", "boron carbide", "b4c"],
        "notes_short": "Fuel for ducted rockets. Better oxidation kinetics than pure boron. Very hard ceramic — also used as armour.",
        "density_g_cm3": 2.52, "molecular_weight": 55.25,
        "thermochem": {
            "delta_hf_kj_mol": -71.0, "delta_hf_cal_mol": -3301.0,
            "density_crystal_20c": 2.52, "melting_point_c": 2350.0,
            "cea_species_name": "BoronCarbide", "cea_formula_str": "B 4 C 1",
        },
        "sensitivity": {
            "bam_impact_j": 100.0, "bam_friction_n": 360.0, "esd_mj": 1000.0, "dsc_onset_c": 700.0,
            "sensitivity_family": "metal_fuel", "source_refs": "Kubota 2015",
        },
        "ageing": None, "mech": None,
    },

    # ── Stabilisers ────────────────────────────────────────────────────────────
    {
        "name_common": "DPA", "name_short": "DPA",
        "cas": "122-39-4", "formula": "C12H11N",
        "role_primary": "stabiliser", "phase_25c": "solid",
        "family": "aniline_derivative", "category": "Stabiliser",
        "aliases": ["DPA", "diphenylamine", "dpa"],
        "notes_short": "Classical stabiliser for NC-based single- and double-base propellants. Scavenges NO2 auto-oxidation products. Reaction products (NDPAs) are monitored for remaining stabiliser capacity.",
        "density_g_cm3": 1.158, "molecular_weight": 169.2,
        "thermochem": {
            "delta_hf_kj_mol": 91.2, "delta_hf_cal_mol": 21800.0,
            "density_crystal_20c": 1.158, "melting_point_c": 53.0, "decomposition_onset_c": 300.0,
            "cea_species_name": "Diphenylamine", "cea_formula_str": "C 12 H 11 N 1",
        },
        "sensitivity": {
            "bam_impact_j": 100.0, "bam_friction_n": 360.0, "esd_mj": 1000.0, "dsc_onset_c": 300.0,
            "sensitivity_family": "stabiliser",
            "source_refs": "Nair et al. 2010; NATO AOP-48",
        },
        "ageing": {
            "ea_kj_mol": 100.0, "a_preexp_s_inv": 1e9,
            "lifetime_25c_years_est": 20.0,
            "weakest_mechanism": "DPA consumption by NO2; 4-NDPA/2-NDPA accumulation signals end of stabiliser capacity",
        },
        "mech": None,
    },
    {
        "name_common": "Ethyl centralite", "name_short": "EC",
        "cas": "85-98-3", "formula": "C17H20N2O",
        "role_primary": "stabiliser", "phase_25c": "solid",
        "family": "carbamate", "category": "Stabiliser",
        "aliases": ["EC", "ethyl centralite", "1,3-diethyl-1,3-diphenylurea"],
        "notes_short": "Stabiliser for NG-containing double-base propellants. Also acts as co-plasticiser. Less effective than DPA but reduces migration.",
        "density_g_cm3": 1.14, "molecular_weight": 268.4,
        "thermochem": {"delta_hf_kj_mol": -200.0, "melting_point_c": 78.0, "decomposition_onset_c": 290.0},
        "sensitivity": {
            "bam_impact_j": 100.0, "bam_friction_n": 360.0, "esd_mj": 1000.0, "dsc_onset_c": 290.0,
            "sensitivity_family": "stabiliser", "source_refs": "Kubota 2015",
        },
        "ageing": None, "mech": None,
    },
    {
        "name_common": "2-NDPA", "name_short": "2-NDPA",
        "cas": "836-30-6", "formula": "C12H10N2O2",
        "role_primary": "stabiliser", "phase_25c": "solid",
        "family": "nitrodiphenylamine", "category": "Stabiliser",
        "aliases": ["2-NDPA", "2-nitrodiphenylamine", "o-nitrodiphenylamine"],
        "notes_short": "Stabiliser and DPA derivative. Also formed as reaction product of DPA stabilisation. Used directly in some propellant formulations.",
        "density_g_cm3": 1.20, "molecular_weight": 214.2,
        "thermochem": {"melting_point_c": 74.0, "decomposition_onset_c": 295.0},
        "sensitivity": {
            "bam_impact_j": 100.0, "bam_friction_n": 360.0, "esd_mj": 1000.0, "dsc_onset_c": 295.0,
            "sensitivity_family": "stabiliser", "source_refs": "Nair et al. 2010",
        },
        "ageing": None, "mech": None,
    },
    {
        "name_common": "4-NDPA", "name_short": "4-NDPA",
        "cas": "836-30-6", "formula": "C12H10N2O2",
        "role_primary": "stabiliser", "phase_25c": "solid",
        "family": "nitrodiphenylamine", "category": "Stabiliser",
        "aliases": ["4-NDPA", "4-nitrodiphenylamine", "para-nitrodiphenylamine", "4ndpa", "4-ndpa"],
        "notes_short": "Stabiliser formed as primary reaction product of DPA with NO2. Used as direct stabiliser in advanced propellant formulations.",
        "density_g_cm3": 1.38, "molecular_weight": 214.2,
        "thermochem": {
            "delta_hf_kj_mol": -24.3, "delta_hf_cal_mol": -5800.0,
            "density_crystal_20c": 1.38, "melting_point_c": 133.0, "decomposition_onset_c": 295.0,
            "cea_species_name": "4-NitroDiphenylamine", "cea_formula_str": "C 12 H 10 N 2 O 2",
        },
        "sensitivity": {
            "bam_impact_j": 100.0, "bam_friction_n": 360.0, "esd_mj": 1000.0, "dsc_onset_c": 295.0,
            "sensitivity_family": "stabiliser", "source_refs": "NATO AOP-48",
        },
        "ageing": None, "mech": None,
    },
    {
        "name_common": "Methyl centralite", "name_short": "MC",
        "cas": "10457-90-6", "formula": "C15H16N2O",
        "role_primary": "stabiliser", "phase_25c": "solid",
        "family": "carbamate", "category": "Stabiliser",
        "aliases": ["MC", "methyl centralite", "1,3-dimethyl-1,3-diphenylurea", "mc"],
        "notes_short": "Stabiliser and plasticiser for double-base propellants. Similar to EC but methyl-substituted. Widely used in military gun propellants.",
        "density_g_cm3": 1.18, "molecular_weight": 240.3,
        "thermochem": {
            "delta_hf_kj_mol": -104.6, "delta_hf_cal_mol": -25000.0,
            "density_crystal_20c": 1.18, "melting_point_c": 121.0, "decomposition_onset_c": 290.0,
            "cea_species_name": "MethylCentralite", "cea_formula_str": "C 15 H 16 N 2 O 1",
        },
        "sensitivity": {
            "bam_impact_j": 100.0, "bam_friction_n": 360.0, "esd_mj": 1000.0, "dsc_onset_c": 290.0,
            "sensitivity_family": "stabiliser", "source_refs": "Kubota 2015",
        },
        "ageing": None, "mech": None,
    },
    {
        "name_common": "MNA", "name_short": "MNA",
        "cas": "100-15-2", "formula": "C7H8N2O2",
        "role_primary": "stabiliser", "phase_25c": "solid",
        "family": "nitroaniline", "category": "Stabiliser",
        "aliases": ["MNA", "N-methyl-p-nitroaniline", "N-methyl-4-nitroaniline", "mna"],
        "notes_short": "Stabiliser for nitrate ester and nitramine-based propellants. Good compatibility with HTPB. Lower melting point than DPA.",
        "density_g_cm3": 1.21, "molecular_weight": 152.2,
        "thermochem": {
            "delta_hf_kj_mol": -113.0, "delta_hf_cal_mol": -27000.0,
            "density_crystal_20c": 1.21, "melting_point_c": 151.0, "decomposition_onset_c": 270.0,
            "cea_species_name": "MethylNitroaniline", "cea_formula_str": "C 7 H 8 N 2 O 2",
        },
        "sensitivity": {
            "bam_impact_j": 100.0, "bam_friction_n": 360.0, "esd_mj": 1000.0, "dsc_onset_c": 270.0,
            "sensitivity_family": "stabiliser", "source_refs": "Dorofeeva et al. 2012",
        },
        "ageing": None, "mech": None,
    },

    # ── Bonding agents / crosslinkers ─────────────────────────────────────────
    {
        "name_common": "IPDI", "name_short": "IPDI",
        "cas": "4098-71-9", "formula": "C12H18N2O2",
        "role_primary": "bonding_agent", "role_secondary": "crosslinker",
        "phase_25c": "liquid", "family": "isocyanate", "category": "Bonding Agent",
        "aliases": ["IPDI", "isophorone diisocyanate"],
        "notes_short": "Preferred cure agent (crosslinker) for HTPB binder. Reacts with OH end groups. Controls mechanical properties via NCO/OH ratio.",
        "density_g_cm3": 1.06, "molecular_weight": 222.3,
        "thermochem": {"decomposition_onset_c": 300.0},
        "sensitivity": {
            "bam_impact_j": 100.0, "bam_friction_n": 360.0, "esd_mj": 1000.0, "dsc_onset_c": 300.0,
            "sensitivity_family": "inert_additive", "source_refs": "Sutton & Biblarz 2016",
        },
        "ageing": None, "mech": None,
    },
    {
        "name_common": "HX-752", "name_short": "HX-752",
        "cas": None, "formula": None,
        "role_primary": "bonding_agent", "phase_25c": "liquid",
        "family": "aziridine", "category": "Bonding Agent",
        "aliases": ["HX-752", "bifunctional aziridine", "aziridine bonding agent"],
        "notes_short": "Bifunctional aziridine bonding agent for HTPB/AP composites. Improves AP–binder interface adhesion; reduces dewetting under strain.",
        "density_g_cm3": 1.02, "molecular_weight": None,
        "thermochem": {"decomposition_onset_c": 250.0},
        "sensitivity": {
            "bam_impact_j": 100.0, "bam_friction_n": 360.0, "esd_mj": 1000.0, "dsc_onset_c": 250.0,
            "sensitivity_family": "inert_additive", "source_refs": "Sutton & Biblarz 2016",
        },
        "ageing": None, "mech": None,
    },

    # ── Pyrotechnic compositions ───────────────────────────────────────────────
    {
        "name_common": "Black powder", "name_short": "BP",
        "cas": None, "formula": "KNO3/C/S",
        "role_primary": "pyrotechnic", "phase_25c": "solid",
        "family": "pyrotechnic_mixture", "category": "Pyrotechnic",
        "aliases": ["BP", "gunpowder", "KNO3/C/S", "black powder"],
        "notes_short": "Classic 75/15/10 KNO3/charcoal/sulfur mixture. Low Isp but reliable ignition. Used as igniter, propellant for low-velocity applications, and delay compositions.",
        "density_g_cm3": 1.70,
        "thermochem": {"q_explosion_kj_kg": 3000.0, "decomposition_onset_c": 280.0},
        "sensitivity": {
            "bam_impact_j": 5.0, "bam_friction_n": 30.0, "esd_mj": 20.0, "dsc_onset_c": 280.0,
            "sensitivity_family": "pyrotechnic_mixture", "source_refs": "Conkling 1985",
        },
        "ageing": None, "mech": None,
    },
    {
        "name_common": "BKNO3", "name_short": "BKNO3",
        "cas": None, "formula": "B/KNO3",
        "role_primary": "pyrotechnic", "phase_25c": "solid",
        "family": "pyrotechnic_mixture", "category": "Pyrotechnic",
        "aliases": ["BKN", "BKNO3", "boron potassium nitrate"],
        "notes_short": "24/71 B/KNO3 igniter composition. High energy density. Used as EED igniter and propellant igniter. Very reliable first-fire ignition.",
        "density_g_cm3": 1.95,
        "thermochem": {"q_explosion_kj_kg": 5000.0, "decomposition_onset_c": 300.0},
        "sensitivity": {
            "bam_impact_j": 8.0, "bam_friction_n": 60.0, "esd_mj": 50.0, "dsc_onset_c": 300.0,
            "sensitivity_family": "pyrotechnic_mixture", "source_refs": "Conkling 1985; Kubota 2015",
        },
        "ageing": None, "mech": None,
    },
    {
        "name_common": "Thermite", "name_short": "TH",
        "cas": None, "formula": "Al/Fe2O3",
        "role_primary": "pyrotechnic", "phase_25c": "solid",
        "family": "pyrotechnic_mixture", "category": "Pyrotechnic",
        "aliases": ["Thermite", "thermite", "Al/Fe2O3"],
        "notes_short": "Classic incendiary composition. Produces molten iron above 2500 °C. Used in incendiaries, welding (thermite welding), and some fuze heat cartridges.",
        "density_g_cm3": 3.9,
        "thermochem": {"q_explosion_kj_kg": 3980.0, "decomposition_onset_c": 1000.0},
        "sensitivity": {
            "bam_impact_j": 50.0, "bam_friction_n": 200.0, "esd_mj": 100.0, "dsc_onset_c": 1000.0,
            "sensitivity_family": "pyrotechnic_mixture", "source_refs": "Conkling 1985",
        },
        "ageing": None, "mech": None,
    },
    {
        "name_common": "PTFE", "name_short": "PTFE",
        "cas": "9002-84-0", "formula": "C2F4",
        "role_primary": "binder", "role_secondary": "oxidiser_agent",
        "phase_25c": "solid", "family": "fluoropolymer", "category": "Binder",
        "aliases": ["PTFE", "polytetrafluoroethylene", "Teflon", "ptfe"],
        "notes_short": "Fluoropolymer binder used in MTV (Mg/PTFE/Viton) igniter compositions. Acts as fluorine oxidiser for Mg combustion. Very inert to most chemicals.",
        "density_g_cm3": 2.20, "molecular_weight": 100.02,
        "thermochem": {
            "delta_hf_kj_mol": -680.0, "delta_hf_cal_mol": -162520.0,
            "density_crystal_20c": 2.20, "melting_point_c": 327.0, "decomposition_onset_c": 400.0,
            "cea_species_name": "PTFE", "cea_formula_str": "C 2 F 4",
            "gas_products_hint": "MgF2, CO2 (with Mg fuel); no HCl",
        },
        "sensitivity": {
            "bam_impact_j": 100.0, "bam_friction_n": 360.0, "esd_mj": 2000.0, "dsc_onset_c": 400.0,
            "sensitivity_family": "inert_binder", "source_refs": "Koch 2002 PEP 27:262",
        },
        "ageing": None, "mech": None,
    },
    {
        "name_common": "Viton", "name_short": "Viton",
        "cas": None, "formula": "C5H3.4F7.4",
        "role_primary": "binder", "phase_25c": "solid",
        "family": "fluoropolymer", "category": "Binder",
        "aliases": ["Viton", "VITON", "FKM", "fluoroelastomer", "viton"],
        "notes_short": "Fluoroelastomer binder in MTV igniters and Mg-based pyrotechnic compositions. Provides flexibility and acts as fluorine source for high-temperature reactions.",
        "density_g_cm3": 1.82,
        "thermochem": {
            "delta_hf_kj_mol": -1060.0, "delta_hf_cal_mol": -253210.0,
            "density_crystal_20c": 1.82, "decomposition_onset_c": 400.0,
            "cea_species_name": "VITON", "cea_formula_str": "C 5 H 3.4 F 7.4",
        },
        "sensitivity": {
            "bam_impact_j": 100.0, "bam_friction_n": 360.0, "esd_mj": 1000.0, "dsc_onset_c": 400.0,
            "sensitivity_family": "inert_binder",
            "source_refs": "Koch 2002 PEP 27:262; Sabatini & Morales 2017 PEP 42:818",
        },
        "ageing": None, "mech": None,
    },

    # ── Nanomaterials ─────────────────────────────────────────────────────────
    {
        "name_common": "Nano-aluminium", "name_short": "nAl",
        "cas": "7429-90-5", "formula": "Al",
        "role_primary": "fuel", "phase_25c": "solid",
        "family": "nanomaterial", "category": "Nanomaterial",
        "aliases": ["nano-Al", "nAl", "nano aluminium", "Alex", "activated Al"],
        "notes_short": "Sub-100 nm aluminium particles with higher surface area and faster burn rate than standard ≥20 µm Al. Higher surface oxide fraction. Used in high-regression-rate hybrid propellants.",
        "density_g_cm3": 2.50, "molecular_weight": 26.98,
        "thermochem": {"delta_hf_kj_mol": 0.0, "decomposition_onset_c": 660.0},
        "sensitivity": {
            "bam_impact_j": 80.0, "bam_friction_n": 300.0, "esd_mj": 100.0, "dsc_onset_c": 500.0,
            "sensitivity_family": "metal_fuel", "source_refs": "Dreizin 2009 Prog.Energy Combust.Sci.",
        },
        "ageing": None, "mech": None,
    },
    {
        "name_common": "Carbon nanotubes", "name_short": "CNT",
        "cas": "308068-56-6", "formula": "C",
        "role_primary": "inert_additive", "phase_25c": "solid",
        "family": "nanomaterial", "category": "Nanomaterial",
        "aliases": ["CNT", "carbon nanotubes", "MWCNT", "SWCNT"],
        "notes_short": "Nano-additive used to improve burn rate and mechanical properties at very low loadings (0.1–1 wt%). High thermal and electrical conductivity.",
        "density_g_cm3": 1.3,
        "thermochem": {"decomposition_onset_c": 600.0},
        "sensitivity": {
            "bam_impact_j": 100.0, "bam_friction_n": 360.0, "esd_mj": 500.0, "dsc_onset_c": 600.0,
            "sensitivity_family": "inert_additive", "source_refs": "Jain et al. 2014",
        },
        "ageing": None, "mech": None,
    },
    {
        "name_common": "Nano-boron", "name_short": "nB",
        "cas": "7440-42-8", "formula": "B",
        "role_primary": "fuel", "phase_25c": "solid",
        "family": "nanomaterial", "category": "Nanomaterial",
        "aliases": ["nano-boron", "nB", "nano boron"],
        "notes_short": "Sub-micron boron particles with improved ignition characteristics versus standard micron boron. Used in ramjet and ducted-rocket research.",
        "density_g_cm3": 2.20,
        "thermochem": {"delta_hf_kj_mol": 0.0, "decomposition_onset_c": 700.0},
        "sensitivity": {
            "bam_impact_j": 100.0, "bam_friction_n": 360.0, "esd_mj": 500.0, "dsc_onset_c": 700.0,
            "sensitivity_family": "metal_fuel", "source_refs": "Li et al. 2017",
        },
        "ageing": None, "mech": None,
    },
]


# ── DB helpers ────────────────────────────────────────────────────────────────

def _to_dict(row: Any) -> dict[str, Any]:
    from app.models.component_library import Component, ComponentThermochem, ComponentSensitivity, ComponentAgeing, ComponentMech
    d: dict[str, Any] = {
        "id": row.id,
        "name_common": row.name_common,
        "name_short": row.name_short,
        "cas": row.cas,
        "formula": row.formula,
        "role_primary": row.role_primary,
        "role_secondary": row.role_secondary,
        "phase_25c": row.phase_25c,
        "family": row.family,
        "category": row.category,
        "aliases": json.loads(row.aliases) if row.aliases else [],
        "notes_short": row.notes_short,
        "density_g_cm3": row.density_g_cm3,
        "molecular_weight": row.molecular_weight,
        "oxygen_balance_co2_pct": row.oxygen_balance_co2_pct,
    }
    if row.thermochem:
        tc = row.thermochem
        d["hf_kj_mol"] = tc.delta_hf_kj_mol  # flattened alias for reactant-db consistency
        d["thermochem"] = {
            "delta_hf_kj_mol": tc.delta_hf_kj_mol,
            "delta_hf_cal_mol": tc.delta_hf_cal_mol,
            "q_explosion_kj_kg": tc.q_explosion_kj_kg,
            "density_crystal_20c": tc.density_crystal_20c,
            "melting_point_c": tc.melting_point_c,
            "decomposition_onset_c": tc.decomposition_onset_c,
            "cea_species_name": tc.cea_species_name,
            "cea_formula_str": tc.cea_formula_str,
            "gas_products_hint": tc.gas_products_hint,
        }
    else:
        d["hf_kj_mol"] = None
        d["thermochem"] = None
    # Flattened sources list (split from sensitivity.source_refs or empty)
    if row.sensitivity and row.sensitivity.source_refs:
        raw_refs = row.sensitivity.source_refs
        d["sources"] = [s.strip() for s in re.split(r"[;,]", raw_refs) if s.strip()] if isinstance(raw_refs, str) else list(raw_refs)
    else:
        d["sources"] = []
    if row.sensitivity:
        s = row.sensitivity
        d["sensitivity"] = {
            "bam_impact_j": s.bam_impact_j,
            "bam_friction_n": s.bam_friction_n,
            "esd_mj": s.esd_mj,
            "dsc_onset_c": s.dsc_onset_c,
            "impact_class": s.impact_class,
            "friction_class": s.friction_class,
            "esd_class": s.esd_class,
            "thermal_class": s.thermal_class,
            "sensitivity_family": s.sensitivity_family,
            "source_refs": s.source_refs,
        }
    else:
        d["sensitivity"] = None
    if row.ageing:
        ag = row.ageing
        d["ageing"] = {
            "ea_kj_mol": ag.ea_kj_mol,
            "a_preexp_s_inv": ag.a_preexp_s_inv,
            "lifetime_25c_years_est": ag.lifetime_25c_years_est,
            "weakest_mechanism": ag.weakest_mechanism,
        }
    else:
        d["ageing"] = None
    if row.mech:
        m = row.mech
        d["mech"] = {
            "e_modulus_mpa": m.e_modulus_mpa,
            "tg_c": m.tg_c,
            "notes": m.notes,
        }
    else:
        d["mech"] = None
    return d


def count_components(
    db: Session,
    query: str = "",
    role: str | None = None,
    category: str | None = None,
) -> int:
    """Return total count of components matching the given filters."""
    from app.models.component_library import Component
    from sqlalchemy import func, or_
    q = db.query(func.count(Component.id)).filter(Component.is_active == True)  # noqa: E712
    if role:
        q = q.filter(Component.role_primary == role)
    if category:
        q = q.filter(Component.category.ilike(f"%{category}%"))
    if query and query.strip():
        pat = f"%{query.strip().lower()}%"
        q = q.filter(
            or_(
                func.lower(Component.name_common).like(pat),
                func.lower(Component.name_short).like(pat),
                func.lower(Component.aliases).like(pat),
                func.lower(Component.formula).like(pat),
            )
        )
    return q.scalar() or 0


def search_components(
    db: Session,
    query: str = "",
    role: str | None = None,
    category: str | None = None,
    limit: int = 20,
) -> list[dict[str, Any]]:
    from app.models.component_library import Component
    from sqlalchemy import or_, func

    q = db.query(Component).filter(Component.is_active == True)
    if role:
        q = q.filter(Component.role_primary == role)
    if category:
        q = q.filter(Component.category.ilike(f"%{category}%"))
    if query.strip():
        pat = f"%{query.strip().lower()}%"
        q = q.filter(
            or_(
                func.lower(Component.name_common).like(pat),
                func.lower(Component.name_short).like(pat),
                func.lower(Component.aliases).like(pat),
                func.lower(Component.formula).like(pat),
            )
        )
    rows = q.order_by(Component.name_common).limit(limit).all()
    return [_to_dict(r) for r in rows]


def get_component(db: Session, component_id: int) -> dict[str, Any] | None:
    from app.models.component_library import Component
    row = db.query(Component).filter(Component.id == component_id).first()
    if row is None:
        return None
    return _to_dict(row)


def get_component_by_name(db: Session, name: str) -> dict[str, Any] | None:
    from app.models.component_library import Component
    from sqlalchemy import func
    row = (
        db.query(Component)
        .filter(func.lower(Component.name_common) == name.lower())
        .first()
    )
    if row is None:
        return None
    return _to_dict(row)


def seed_if_empty(db: Session) -> int:
    """Insert seed data when the components table is empty or below expected count. Returns count inserted."""
    from app.models.component_library import (
        Component, ComponentThermochem, ComponentSensitivity,
        ComponentAgeing, ComponentMech,
    )
    from data.components_data import get_all_components, EXPECTED_COMPONENT_COUNT

    count = db.query(Component).count()
    if count >= EXPECTED_COMPONENT_COUNT:
        logger.info("Component library already seeded (%d rows) — skipping.", count)
        return 0

    if count > 0:
        logger.info(
            "Component library has %d rows but expected %d — clearing and reseeding…",
            count, EXPECTED_COMPONENT_COUNT,
        )
        db.query(ComponentMech).delete()
        db.query(ComponentAgeing).delete()
        db.query(ComponentSensitivity).delete()
        db.query(ComponentThermochem).delete()
        db.query(Component).delete()
        db.flush()

    all_entries = get_all_components()
    logger.info("Seeding component library with %d entries…", len(all_entries))
    inserted = 0
    for entry in all_entries:
        comp = Component(
            name_common=entry["name_common"],
            name_short=entry.get("name_short"),
            cas=entry.get("cas"),
            formula=entry.get("formula"),
            role_primary=entry["role_primary"],
            role_secondary=entry.get("role_secondary"),
            phase_25c=entry.get("phase_25c"),
            family=entry.get("family"),
            category=entry.get("category"),
            aliases=json.dumps(entry.get("aliases", [])),
            notes_short=entry.get("notes_short"),
            density_g_cm3=entry.get("density_g_cm3"),
            molecular_weight=entry.get("molecular_weight"),
            oxygen_balance_co2_pct=entry.get("oxygen_balance_co2_pct"),
            is_active=True,
        )
        db.add(comp)
        db.flush()

        tc_data = entry.get("thermochem")
        if tc_data:
            db.add(ComponentThermochem(
                component_id=comp.id,
                delta_hf_kj_mol=tc_data.get("delta_hf_kj_mol"),
                delta_hf_cal_mol=tc_data.get("delta_hf_cal_mol"),
                q_explosion_kj_kg=tc_data.get("q_explosion_kj_kg"),
                density_crystal_20c=tc_data.get("density_crystal_20c"),
                melting_point_c=tc_data.get("melting_point_c"),
                decomposition_onset_c=tc_data.get("decomposition_onset_c"),
                cea_species_name=tc_data.get("cea_species_name"),
                cea_formula_str=tc_data.get("cea_formula_str"),
                gas_products_hint=tc_data.get("gas_products_hint"),
            ))

        s_data = entry.get("sensitivity")
        if s_data:
            impact_j = _to_float(s_data.get("bam_impact_j"))
            friction_n = _to_float(s_data.get("bam_friction_n"))
            esd_mj = _to_float(s_data.get("esd_mj"))
            dsc_c = _to_float(s_data.get("dsc_onset_c"))
            db.add(ComponentSensitivity(
                component_id=comp.id,
                bam_impact_j=impact_j,
                bam_friction_n=friction_n,
                esd_mj=esd_mj,
                dsc_onset_c=dsc_c,
                impact_class=_impact_class(impact_j),
                friction_class=_friction_class(friction_n),
                esd_class=_esd_class(esd_mj),
                thermal_class=_thermal_class(dsc_c),
                sensitivity_family=s_data.get("sensitivity_family"),
                source_refs=s_data.get("source_refs"),
            ))

        ag_data = entry.get("ageing")
        if ag_data:
            db.add(ComponentAgeing(
                component_id=comp.id,
                ea_kj_mol=ag_data.get("ea_kj_mol"),
                a_preexp_s_inv=ag_data.get("a_preexp_s_inv"),
                lifetime_25c_years_est=ag_data.get("lifetime_25c_years_est"),
                weakest_mechanism=ag_data.get("weakest_mechanism"),
            ))

        m_data = entry.get("mech")
        if m_data:
            db.add(ComponentMech(
                component_id=comp.id,
                e_modulus_mpa=m_data.get("e_modulus_mpa"),
                tg_c=m_data.get("tg_c"),
                notes=m_data.get("notes"),
            ))

        inserted += 1

    db.commit()
    logger.info("Component library seeded: %d components inserted.", inserted)
    return inserted
