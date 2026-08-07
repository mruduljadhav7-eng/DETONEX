"""
Sensitivity and stability heuristics for energetic material formulations.

Estimates are based on published open-literature screening data:
- BAM drop-hammer impact sensitivity (J)
- BAM friction sensitivity (N)
- ESD sensitivity (mJ)
- DSC onset temperature (°C) — thermal stability
- Shelf life estimate (years)

All outputs carry provenance = "open_literature_heuristic" and must be
treated as SCREENING ESTIMATES ONLY, not validated test results.

References:
- Cooper, P.W. (1996). Explosives Engineering. Wiley-VCH. Chapters 3, 13.
- Akhavan, J. (2011). The Chemistry of Explosives, 3rd ed. RSC. Chapter 5.
- Agrawal, J.P. (2010). High Energy Materials. Wiley-VCH. Table 1.2.
- NATO AOP-7 (2003). Manual of Data Requirements and Tests for the
  Qualification of Explosive Materials for Military Use.
- MIL-STD-1751A (2001). Safety and Performance Tests for the Qualification
  of Explosives (High Explosives, Propellants, and Pyrotechnics).
- Keshavarz, M.H. (2010). Simple method for prediction of impact sensitivity
  of nitroaromatic energetic compounds. Propellants Explos. Pyrotech. 35:175.
"""

from __future__ import annotations

from typing import Any


# ---------------------------------------------------------------------------
# Per-compound sensitivity data
# ---------------------------------------------------------------------------
COMPONENT_SENSITIVITY: dict[str, dict[str, Any]] = {
    # ── Oxidiser salts ───────────────────────────────────────────────────────
    "ammonium perchlorate": {
        "impact_j": 30.0, "friction_n": 360.0, "esd_mj": 500.0, "dsc_onset_c": 240.0,
        "class": "oxidiser_salt",
    },
    "ap": {
        "impact_j": 30.0, "friction_n": 360.0, "esd_mj": 500.0, "dsc_onset_c": 240.0,
        "class": "oxidiser_salt",
    },
    "nh4clo4": {
        "impact_j": 30.0, "friction_n": 360.0, "esd_mj": 500.0, "dsc_onset_c": 240.0,
        "class": "oxidiser_salt",
    },
    "potassium nitrate": {
        "impact_j": 50.0, "friction_n": 360.0, "esd_mj": 2000.0, "dsc_onset_c": 400.0,
        "class": "oxidiser_salt",
    },
    "kno3": {
        "impact_j": 50.0, "friction_n": 360.0, "esd_mj": 2000.0, "dsc_onset_c": 400.0,
        "class": "oxidiser_salt",
    },
    "ammonium nitrate": {
        "impact_j": 50.0, "friction_n": 360.0, "esd_mj": 2000.0, "dsc_onset_c": 200.0,
        "class": "oxidiser_salt",
    },
    "an": {
        "impact_j": 50.0, "friction_n": 360.0, "esd_mj": 2000.0, "dsc_onset_c": 200.0,
        "class": "oxidiser_salt",
    },
    "sodium nitrate": {
        "impact_j": 50.0, "friction_n": 360.0, "esd_mj": 2000.0, "dsc_onset_c": 380.0,
        "class": "oxidiser_salt",
    },
    "nano3": {
        "impact_j": 50.0, "friction_n": 360.0, "esd_mj": 2000.0, "dsc_onset_c": 380.0,
        "class": "oxidiser_salt",
    },
    "potassium perchlorate": {
        "impact_j": 40.0, "friction_n": 360.0, "esd_mj": 1000.0, "dsc_onset_c": 610.0,
        "class": "oxidiser_salt",
    },
    "kclo4": {
        "impact_j": 40.0, "friction_n": 360.0, "esd_mj": 1000.0, "dsc_onset_c": 610.0,
        "class": "oxidiser_salt",
    },
    "ammonium dinitramide": {
        "impact_j": 15.0, "friction_n": 64.0, "esd_mj": 200.0, "dsc_onset_c": 135.0,
        "class": "oxidiser_salt",
    },
    "adn": {
        "impact_j": 15.0, "friction_n": 64.0, "esd_mj": 200.0, "dsc_onset_c": 135.0,
        "class": "oxidiser_salt",
    },
    "hydrazinium nitroformate": {
        "impact_j": 4.0, "friction_n": 40.0, "esd_mj": 50.0, "dsc_onset_c": 123.0,
        "class": "oxidiser_salt",
    },
    "hnf": {
        "impact_j": 4.0, "friction_n": 40.0, "esd_mj": 50.0, "dsc_onset_c": 123.0,
        "class": "oxidiser_salt",
    },

    # ── Nitrate esters ───────────────────────────────────────────────────────
    "nitrocellulose": {
        "impact_j": 3.0, "friction_n": 120.0, "esd_mj": 200.0, "dsc_onset_c": 185.0,
        "class": "nitrate_ester",
    },
    "nc": {
        "impact_j": 3.0, "friction_n": 120.0, "esd_mj": 200.0, "dsc_onset_c": 185.0,
        "class": "nitrate_ester",
    },
    "nitroglycerin": {
        "impact_j": 0.2, "friction_n": 0.1, "esd_mj": 0.1, "dsc_onset_c": 160.0,
        "class": "nitrate_ester_liquid",
    },
    "nitroglycerine": {
        "impact_j": 0.2, "friction_n": 0.1, "esd_mj": 0.1, "dsc_onset_c": 160.0,
        "class": "nitrate_ester_liquid",
    },
    "ng": {
        "impact_j": 0.2, "friction_n": 0.1, "esd_mj": 0.1, "dsc_onset_c": 160.0,
        "class": "nitrate_ester_liquid",
    },
    "petn": {
        "impact_j": 3.0, "friction_n": 60.0, "esd_mj": 30.0, "dsc_onset_c": 170.0,
        "class": "nitrate_ester",
    },
    "butanetriol trinitrate": {
        "impact_j": 4.0, "friction_n": 100.0, "esd_mj": 100.0, "dsc_onset_c": 165.0,
        "class": "nitrate_ester",
    },
    "bttn": {
        "impact_j": 4.0, "friction_n": 100.0, "esd_mj": 100.0, "dsc_onset_c": 165.0,
        "class": "nitrate_ester",
    },
    "metriol trinitrate": {
        "impact_j": 4.0, "friction_n": 100.0, "esd_mj": 100.0, "dsc_onset_c": 165.0,
        "class": "nitrate_ester",
    },
    "tmetn": {
        "impact_j": 4.0, "friction_n": 100.0, "esd_mj": 100.0, "dsc_onset_c": 165.0,
        "class": "nitrate_ester",
    },
    "egdn": {
        "impact_j": 0.5, "friction_n": 10.0, "esd_mj": 10.0, "dsc_onset_c": 155.0,
        "class": "nitrate_ester_liquid",
    },
    "ethylene glycol dinitrate": {
        "impact_j": 0.5, "friction_n": 10.0, "esd_mj": 10.0, "dsc_onset_c": 155.0,
        "class": "nitrate_ester_liquid",
    },

    # ── Nitramine secondaries ────────────────────────────────────────────────
    "rdx": {
        "impact_j": 7.5, "friction_n": 120.0, "esd_mj": 200.0, "dsc_onset_c": 204.0,
        "class": "nitroamine",
    },
    "hmx": {
        "impact_j": 7.0, "friction_n": 120.0, "esd_mj": 200.0, "dsc_onset_c": 280.0,
        "class": "nitroamine",
    },
    "cl-20": {
        "impact_j": 4.0, "friction_n": 54.0, "esd_mj": 100.0, "dsc_onset_c": 228.0,
        "class": "nitroamine",
    },
    "cl20": {
        "impact_j": 4.0, "friction_n": 54.0, "esd_mj": 100.0, "dsc_onset_c": 228.0,
        "class": "nitroamine",
    },
    "hniw": {
        "impact_j": 4.0, "friction_n": 54.0, "esd_mj": 100.0, "dsc_onset_c": 228.0,
        "class": "nitroamine",
    },
    "tatb": {
        "impact_j": 50.0, "friction_n": 360.0, "esd_mj": 5000.0, "dsc_onset_c": 360.0,
        "class": "nitroamine_insensitive",
    },
    "nto": {
        "impact_j": 40.0, "friction_n": 360.0, "esd_mj": 4000.0, "dsc_onset_c": 270.0,
        "class": "nitroamine_insensitive",
    },
    "3-nitro-1,2,4-triazol-5-one": {
        "impact_j": 40.0, "friction_n": 360.0, "esd_mj": 4000.0, "dsc_onset_c": 270.0,
        "class": "nitroamine_insensitive",
    },
    "fox-7": {
        "impact_j": 17.0, "friction_n": 360.0, "esd_mj": 3000.0, "dsc_onset_c": 230.0,
        "class": "nitroamine_insensitive",
    },
    "dadne": {
        "impact_j": 17.0, "friction_n": 360.0, "esd_mj": 3000.0, "dsc_onset_c": 230.0,
        "class": "nitroamine_insensitive",
    },
    "fox7": {
        "impact_j": 17.0, "friction_n": 360.0, "esd_mj": 3000.0, "dsc_onset_c": 230.0,
        "class": "nitroamine_insensitive",
    },
    "nitroguanidine": {
        "impact_j": 25.0, "friction_n": 360.0, "esd_mj": 1000.0, "dsc_onset_c": 239.0,
        "class": "nitroamine_insensitive",
    },
    "nq": {
        "impact_j": 25.0, "friction_n": 360.0, "esd_mj": 1000.0, "dsc_onset_c": 239.0,
        "class": "nitroamine_insensitive",
    },
    "picrite": {
        "impact_j": 25.0, "friction_n": 360.0, "esd_mj": 1000.0, "dsc_onset_c": 239.0,
        "class": "nitroamine_insensitive",
    },

    # ── Nitroaromatics ───────────────────────────────────────────────────────
    "tnt": {
        "impact_j": 15.0, "friction_n": 360.0, "esd_mj": 300.0, "dsc_onset_c": 295.0,
        "class": "nitroaromatic",
    },
    "tetryl": {
        "impact_j": 3.0, "friction_n": 60.0, "esd_mj": 100.0, "dsc_onset_c": 187.0,
        "class": "nitroaromatic",
    },
    "dnan": {
        "impact_j": 50.0, "friction_n": 360.0, "esd_mj": 2000.0, "dsc_onset_c": 290.0,
        "class": "nitroaromatic",
    },
    "dinitroanisole": {
        "impact_j": 50.0, "friction_n": 360.0, "esd_mj": 2000.0, "dsc_onset_c": 290.0,
        "class": "nitroaromatic",
    },
    "hexanitrostilbene": {
        "impact_j": 5.0, "friction_n": 240.0, "esd_mj": 200.0, "dsc_onset_c": 318.0,
        "class": "nitroaromatic",
    },
    "hns": {
        "impact_j": 5.0, "friction_n": 240.0, "esd_mj": 200.0, "dsc_onset_c": 318.0,
        "class": "nitroaromatic",
    },

    # ── Primary explosives ───────────────────────────────────────────────────
    "lead azide": {
        "impact_j": 2.5, "friction_n": 0.1, "esd_mj": 1.0, "dsc_onset_c": 315.0,
        "class": "primary_explosive",
    },
    "lead styphnate": {
        "impact_j": 2.5, "friction_n": 0.1, "esd_mj": 0.5, "dsc_onset_c": 282.0,
        "class": "primary_explosive",
    },
    "mercury fulminate": {
        "impact_j": 1.5, "friction_n": 0.1, "esd_mj": 0.2, "dsc_onset_c": 165.0,
        "class": "primary_explosive",
    },
    "diazodinitrophenol": {
        "impact_j": 1.5, "friction_n": 0.1, "esd_mj": 0.1, "dsc_onset_c": 157.0,
        "class": "primary_explosive",
    },
    "ddnp": {
        "impact_j": 1.5, "friction_n": 0.1, "esd_mj": 0.1, "dsc_onset_c": 157.0,
        "class": "primary_explosive",
    },
    "silver azide": {
        "impact_j": 0.5, "friction_n": 0.1, "esd_mj": 0.1, "dsc_onset_c": 250.0,
        "class": "primary_explosive",
    },
    "copper azide": {
        "impact_j": 0.5, "friction_n": 0.1, "esd_mj": 0.1, "dsc_onset_c": 225.0,
        "class": "primary_explosive",
    },
    "tetryzene": {
        "impact_j": 1.0, "friction_n": 5.0, "esd_mj": 5.0, "dsc_onset_c": 140.0,
        "class": "primary_explosive",
    },

    # ── Inert binders ────────────────────────────────────────────────────────
    "htpb": {
        "impact_j": 100.0, "friction_n": 360.0, "esd_mj": 1000.0, "dsc_onset_c": 350.0,
        "class": "inert_binder",
    },
    "hydroxyl-terminated polybutadiene": {
        "impact_j": 100.0, "friction_n": 360.0, "esd_mj": 1000.0, "dsc_onset_c": 350.0,
        "class": "inert_binder",
    },
    "polyvinyl alcohol": {
        "impact_j": 100.0, "friction_n": 360.0, "esd_mj": 1000.0, "dsc_onset_c": 350.0,
        "class": "inert_binder",
    },
    "pva": {
        "impact_j": 100.0, "friction_n": 360.0, "esd_mj": 1000.0, "dsc_onset_c": 350.0,
        "class": "inert_binder",
    },
    "pban": {
        "impact_j": 100.0, "friction_n": 360.0, "esd_mj": 1000.0, "dsc_onset_c": 340.0,
        "class": "inert_binder",
    },
    "polybutadiene acrylic acid": {
        "impact_j": 100.0, "friction_n": 360.0, "esd_mj": 1000.0, "dsc_onset_c": 340.0,
        "class": "inert_binder",
    },
    "ctpb": {
        "impact_j": 100.0, "friction_n": 360.0, "esd_mj": 1000.0, "dsc_onset_c": 345.0,
        "class": "inert_binder",
    },
    "cellulose acetate butyrate": {
        "impact_j": 100.0, "friction_n": 360.0, "esd_mj": 1000.0, "dsc_onset_c": 300.0,
        "class": "inert_binder",
    },
    "cab": {
        "impact_j": 100.0, "friction_n": 360.0, "esd_mj": 1000.0, "dsc_onset_c": 300.0,
        "class": "inert_binder",
    },
    "viton": {
        "impact_j": 100.0, "friction_n": 360.0, "esd_mj": 1000.0, "dsc_onset_c": 400.0,
        "class": "inert_binder",
    },
    "fluoropolymer": {
        "impact_j": 100.0, "friction_n": 360.0, "esd_mj": 1000.0, "dsc_onset_c": 400.0,
        "class": "inert_binder",
    },
    "kel-f": {
        "impact_j": 100.0, "friction_n": 360.0, "esd_mj": 1000.0, "dsc_onset_c": 380.0,
        "class": "inert_binder",
    },
    "estane": {
        "impact_j": 100.0, "friction_n": 360.0, "esd_mj": 1000.0, "dsc_onset_c": 310.0,
        "class": "inert_binder",
    },
    "polyurethane": {
        "impact_j": 100.0, "friction_n": 360.0, "esd_mj": 1000.0, "dsc_onset_c": 310.0,
        "class": "inert_binder",
    },

    # ── Energetic binders ────────────────────────────────────────────────────
    "gap": {
        "impact_j": 20.0, "friction_n": 120.0, "esd_mj": 500.0, "dsc_onset_c": 220.0,
        "class": "energetic_binder",
    },
    "glycidyl azide polymer": {
        "impact_j": 20.0, "friction_n": 120.0, "esd_mj": 500.0, "dsc_onset_c": 220.0,
        "class": "energetic_binder",
    },
    "poly-glyn": {
        "impact_j": 15.0, "friction_n": 80.0, "esd_mj": 300.0, "dsc_onset_c": 200.0,
        "class": "energetic_binder",
    },
    "pglyn": {
        "impact_j": 15.0, "friction_n": 80.0, "esd_mj": 300.0, "dsc_onset_c": 200.0,
        "class": "energetic_binder",
    },
    "bamo": {
        "impact_j": 15.0, "friction_n": 80.0, "esd_mj": 300.0, "dsc_onset_c": 200.0,
        "class": "energetic_binder",
    },
    "ammo": {
        "impact_j": 15.0, "friction_n": 80.0, "esd_mj": 300.0, "dsc_onset_c": 200.0,
        "class": "energetic_binder",
    },
    "pbx binder": {
        "impact_j": 30.0, "friction_n": 120.0, "esd_mj": 400.0, "dsc_onset_c": 250.0,
        "class": "energetic_binder",
    },

    # ── Metal fuels ──────────────────────────────────────────────────────────
    "aluminum": {
        "impact_j": 100.0, "friction_n": 360.0, "esd_mj": 200.0, "dsc_onset_c": 660.0,
        "class": "metal_fuel",
    },
    "aluminium": {
        "impact_j": 100.0, "friction_n": 360.0, "esd_mj": 200.0, "dsc_onset_c": 660.0,
        "class": "metal_fuel",
    },
    "al": {
        "impact_j": 100.0, "friction_n": 360.0, "esd_mj": 200.0, "dsc_onset_c": 660.0,
        "class": "metal_fuel",
    },
    "magnesium": {
        "impact_j": 80.0, "friction_n": 240.0, "esd_mj": 100.0, "dsc_onset_c": 500.0,
        "class": "metal_fuel",
    },
    "mg": {
        "impact_j": 80.0, "friction_n": 240.0, "esd_mj": 100.0, "dsc_onset_c": 500.0,
        "class": "metal_fuel",
    },
    "boron": {
        "impact_j": 100.0, "friction_n": 360.0, "esd_mj": 500.0, "dsc_onset_c": 700.0,
        "class": "metal_fuel",
    },
    "zirconium": {
        "impact_j": 20.0, "friction_n": 40.0, "esd_mj": 20.0, "dsc_onset_c": 400.0,
        "class": "metal_fuel",
    },
    "titanium": {
        "impact_j": 30.0, "friction_n": 100.0, "esd_mj": 50.0, "dsc_onset_c": 500.0,
        "class": "metal_fuel",
    },
    "iron oxide": {
        "impact_j": 100.0, "friction_n": 360.0, "esd_mj": 2000.0, "dsc_onset_c": 600.0,
        "class": "metal_oxide",
    },
    "fe2o3": {
        "impact_j": 100.0, "friction_n": 360.0, "esd_mj": 2000.0, "dsc_onset_c": 600.0,
        "class": "metal_oxide",
    },
    "copper chromite": {
        "impact_j": 100.0, "friction_n": 360.0, "esd_mj": 2000.0, "dsc_onset_c": 700.0,
        "class": "metal_oxide",
    },

    # ── Inert plasticisers ───────────────────────────────────────────────────
    "doa": {
        "impact_j": 100.0, "friction_n": 360.0, "esd_mj": 1000.0, "dsc_onset_c": 400.0,
        "class": "inert_plasticiser",
    },
    "dioctyl adipate": {
        "impact_j": 100.0, "friction_n": 360.0, "esd_mj": 1000.0, "dsc_onset_c": 400.0,
        "class": "inert_plasticiser",
    },
    "dbp": {
        "impact_j": 100.0, "friction_n": 360.0, "esd_mj": 1000.0, "dsc_onset_c": 350.0,
        "class": "inert_plasticiser",
    },
    "dibutyl phthalate": {
        "impact_j": 100.0, "friction_n": 360.0, "esd_mj": 1000.0, "dsc_onset_c": 350.0,
        "class": "inert_plasticiser",
    },
    "dop": {
        "impact_j": 100.0, "friction_n": 360.0, "esd_mj": 1000.0, "dsc_onset_c": 380.0,
        "class": "inert_plasticiser",
    },
    "dioctyl phthalate": {
        "impact_j": 100.0, "friction_n": 360.0, "esd_mj": 1000.0, "dsc_onset_c": 380.0,
        "class": "inert_plasticiser",
    },
    "isodecyl pelargonate": {
        "impact_j": 100.0, "friction_n": 360.0, "esd_mj": 1000.0, "dsc_onset_c": 380.0,
        "class": "inert_plasticiser",
    },
    "tidp": {
        "impact_j": 100.0, "friction_n": 360.0, "esd_mj": 1000.0, "dsc_onset_c": 380.0,
        "class": "inert_plasticiser",
    },

    # ── Energetic plasticisers ───────────────────────────────────────────────
    "degdn": {
        "impact_j": 4.0, "friction_n": 80.0, "esd_mj": 100.0, "dsc_onset_c": 155.0,
        "class": "energetic_plasticiser",
    },
    "diethylene glycol dinitrate": {
        "impact_j": 4.0, "friction_n": 80.0, "esd_mj": 100.0, "dsc_onset_c": 155.0,
        "class": "energetic_plasticiser",
    },
    "bu-nena": {
        "impact_j": 8.0, "friction_n": 120.0, "esd_mj": 200.0, "dsc_onset_c": 175.0,
        "class": "energetic_plasticiser",
    },
    "dina": {
        "impact_j": 10.0, "friction_n": 100.0, "esd_mj": 150.0, "dsc_onset_c": 175.0,
        "class": "energetic_plasticiser",
    },
    "k10": {
        "impact_j": 12.0, "friction_n": 120.0, "esd_mj": 200.0, "dsc_onset_c": 180.0,
        "class": "energetic_plasticiser",
    },
    "metriol trinitrate plasticiser": {
        "impact_j": 5.0, "friction_n": 100.0, "esd_mj": 100.0, "dsc_onset_c": 165.0,
        "class": "energetic_plasticiser",
    },

    # ── Stabilisers ──────────────────────────────────────────────────────────
    "diphenylamine": {
        "impact_j": 100.0, "friction_n": 360.0, "esd_mj": 1000.0, "dsc_onset_c": 300.0,
        "class": "stabiliser",
    },
    "dpa": {
        "impact_j": 100.0, "friction_n": 360.0, "esd_mj": 1000.0, "dsc_onset_c": 300.0,
        "class": "stabiliser",
    },
    "ethyl centralite": {
        "impact_j": 100.0, "friction_n": 360.0, "esd_mj": 1000.0, "dsc_onset_c": 290.0,
        "class": "stabiliser",
    },
    "methyl centralite": {
        "impact_j": 100.0, "friction_n": 360.0, "esd_mj": 1000.0, "dsc_onset_c": 290.0,
        "class": "stabiliser",
    },
    "akardite ii": {
        "impact_j": 100.0, "friction_n": 360.0, "esd_mj": 1000.0, "dsc_onset_c": 295.0,
        "class": "stabiliser",
    },
    "resorcinol": {
        "impact_j": 100.0, "friction_n": 360.0, "esd_mj": 1000.0, "dsc_onset_c": 280.0,
        "class": "stabiliser",
    },
    "2-nitrodiphenylamine": {
        "impact_j": 100.0, "friction_n": 360.0, "esd_mj": 1000.0, "dsc_onset_c": 295.0,
        "class": "stabiliser",
    },
    # ── Extended stabiliser database ──────────────────────────────────────────
    "4-nitrodiphenylamine": {
        "impact_j": 100.0, "friction_n": 360.0, "esd_mj": 1000.0, "dsc_onset_c": 295.0,
        "class": "stabiliser",
    },
    "4-ndpa": {
        "impact_j": 100.0, "friction_n": 360.0, "esd_mj": 1000.0, "dsc_onset_c": 295.0,
        "class": "stabiliser",
    },
    "mna": {
        "impact_j": 100.0, "friction_n": 360.0, "esd_mj": 1000.0, "dsc_onset_c": 270.0,
        "class": "stabiliser",
    },
    "n-methyl-p-nitroaniline": {
        "impact_j": 100.0, "friction_n": 360.0, "esd_mj": 1000.0, "dsc_onset_c": 270.0,
        "class": "stabiliser",
    },
    "pbn": {
        "impact_j": 100.0, "friction_n": 360.0, "esd_mj": 1000.0, "dsc_onset_c": 280.0,
        "class": "stabiliser",
    },
    "phenyl-beta-naphthylamine": {
        "impact_j": 100.0, "friction_n": 360.0, "esd_mj": 1000.0, "dsc_onset_c": 280.0,
        "class": "stabiliser",
    },
    "n-phenyl-2-naphthylamine": {
        "impact_j": 100.0, "friction_n": 360.0, "esd_mj": 1000.0, "dsc_onset_c": 280.0,
        "class": "stabiliser",
    },
    "dpg": {
        "impact_j": 100.0, "friction_n": 360.0, "esd_mj": 1000.0, "dsc_onset_c": 285.0,
        "class": "stabiliser",
    },
    "diphenylguanidine": {
        "impact_j": 100.0, "friction_n": 360.0, "esd_mj": 1000.0, "dsc_onset_c": 285.0,
        "class": "stabiliser",
    },
    "phenothiazine": {
        "impact_j": 100.0, "friction_n": 360.0, "esd_mj": 1000.0, "dsc_onset_c": 290.0,
        "class": "stabiliser",
    },
    "thiodiphenylamine": {
        "impact_j": 100.0, "friction_n": 360.0, "esd_mj": 1000.0, "dsc_onset_c": 290.0,
        "class": "stabiliser",
    },
}


# ---------------------------------------------------------------------------
# Role-based sensitivity fallback
# Used when a component name is not in COMPONENT_SENSITIVITY.
# Values represent typical literature ranges for each role class.
# ---------------------------------------------------------------------------
_ROLE_SENSITIVITY_DEFAULTS: dict[str, dict[str, float]] = {
    # High-energy fillers (secondary explosives typical)
    "high_energy_filler": {"impact_j": 8.0,  "friction_n": 120.0, "esd_mj": 200.0,  "dsc_onset_c": 200.0},
    "explosive":          {"impact_j": 8.0,  "friction_n": 120.0, "esd_mj": 200.0,  "dsc_onset_c": 200.0},
    "high_explosive":     {"impact_j": 6.0,  "friction_n": 80.0,  "esd_mj": 150.0,  "dsc_onset_c": 195.0},
    "secondary_explosive":{"impact_j": 8.0,  "friction_n": 120.0, "esd_mj": 200.0,  "dsc_onset_c": 200.0},
    "filler":             {"impact_j": 8.0,  "friction_n": 120.0, "esd_mj": 200.0,  "dsc_onset_c": 200.0},
    # Primary explosives — very sensitive
    "primary_explosive":  {"impact_j": 1.5,  "friction_n": 5.0,   "esd_mj": 2.0,   "dsc_onset_c": 175.0},
    "initiating_explosive":{"impact_j": 1.5, "friction_n": 5.0,   "esd_mj": 2.0,   "dsc_onset_c": 175.0},
    "initiator":          {"impact_j": 1.5,  "friction_n": 5.0,   "esd_mj": 2.0,   "dsc_onset_c": 175.0},
    # Melt-cast / booster
    "melt_cast":          {"impact_j": 15.0, "friction_n": 240.0, "esd_mj": 300.0, "dsc_onset_c": 250.0},
    "melt_pour":          {"impact_j": 15.0, "friction_n": 240.0, "esd_mj": 300.0, "dsc_onset_c": 250.0},
    "booster":            {"impact_j": 8.0,  "friction_n": 120.0, "esd_mj": 200.0, "dsc_onset_c": 200.0},
    # PBX
    "pbx":                {"impact_j": 10.0, "friction_n": 120.0, "esd_mj": 250.0, "dsc_onset_c": 210.0},
    "pbx_binder":         {"impact_j": 40.0, "friction_n": 240.0, "esd_mj": 600.0, "dsc_onset_c": 270.0},
    # Oxidisers
    "oxidiser":           {"impact_j": 30.0, "friction_n": 300.0, "esd_mj": 400.0, "dsc_onset_c": 230.0},
    "oxidizer":           {"impact_j": 30.0, "friction_n": 300.0, "esd_mj": 400.0, "dsc_onset_c": 230.0},
    # Fuels
    "fuel":               {"impact_j": 80.0, "friction_n": 350.0, "esd_mj": 800.0, "dsc_onset_c": 350.0},
    "metal_fuel":         {"impact_j": 80.0, "friction_n": 350.0, "esd_mj": 200.0, "dsc_onset_c": 500.0},
    # Inert binders — lowest sensitivity
    "binder":             {"impact_j": 100.0, "friction_n": 360.0, "esd_mj": 1000.0, "dsc_onset_c": 350.0},
    "polymer_binder":     {"impact_j": 100.0, "friction_n": 360.0, "esd_mj": 1000.0, "dsc_onset_c": 350.0},
    "fuel_binder":        {"impact_j": 100.0, "friction_n": 360.0, "esd_mj": 1000.0, "dsc_onset_c": 300.0},
    # Energetic plasticisers
    "plasticiser_energetic": {"impact_j": 6.0,  "friction_n": 80.0, "esd_mj": 120.0, "dsc_onset_c": 168.0},
    "energetic_plasticiser": {"impact_j": 6.0,  "friction_n": 80.0, "esd_mj": 120.0, "dsc_onset_c": 168.0},
    # Inert plasticisers
    "plasticiser_inert":  {"impact_j": 100.0, "friction_n": 360.0, "esd_mj": 1000.0, "dsc_onset_c": 400.0},
    "plasticiser":        {"impact_j": 50.0,  "friction_n": 300.0, "esd_mj": 500.0,  "dsc_onset_c": 300.0},
    # Stabilisers / coolants
    "stabiliser":         {"impact_j": 100.0, "friction_n": 360.0, "esd_mj": 1000.0, "dsc_onset_c": 300.0},
    "stabilizer":         {"impact_j": 100.0, "friction_n": 360.0, "esd_mj": 1000.0, "dsc_onset_c": 300.0},
    "coolant":            {"impact_j": 100.0, "friction_n": 360.0, "esd_mj": 1000.0, "dsc_onset_c": 350.0},
    # Burn-rate / ballistic modifiers
    "ballistic_modifier": {"impact_j": 100.0, "friction_n": 360.0, "esd_mj": 1000.0, "dsc_onset_c": 400.0},
    "burn_rate_modifier": {"impact_j": 100.0, "friction_n": 360.0, "esd_mj": 1000.0, "dsc_onset_c": 400.0},
    "coating":            {"impact_j": 100.0, "friction_n": 360.0, "esd_mj": 1000.0, "dsc_onset_c": 400.0},
    # Nanomaterials (pyrophoric — conservatively low ESD threshold)
    "nanomaterial":       {"impact_j": 50.0, "friction_n": 300.0, "esd_mj": 20.0, "dsc_onset_c": 300.0},
    "bonding_agent":      {"impact_j": 100.0, "friction_n": 360.0, "esd_mj": 1000.0, "dsc_onset_c": 350.0},
}

SHELF_LIFE_BY_CLASS: dict[str, float] = {
    "composite_ap_htpb": 15.0,
    "double_base": 10.0,
    "nc_only": 12.0,
    "rdx_based": 20.0,
    "hmx_based": 20.0,
    "nitrate_salt": 5.0,
    # ── Composition Optimiser Pro: additional propellant/explosive classes ──
    "adn_based": 8.0,             # ADN oxidiser is prone to autocatalytic decomposition
    "advanced_energetic": 8.0,    # GAP binder ages faster than inert HTPB
    "pbx_type": 15.0,             # RDX/HMX in stable polymer binder, PBX-typical
    "lova": 15.0,                 # designed for long-term insensitive-munition storage
    "triple_base": 10.0,          # NC/NG stabiliser-limited, similar to double-base
    "black_powder": 25.0,         # very stable when kept dry (classical propellant)
    "an_based": 7.0,              # AN is hygroscopic and undergoes phase transitions
    "tatb_based": 30.0,           # exceptionally thermally/chemically stable
    "melt_cast": 25.0,            # cast RDX/HMX-TNT charges are long-term stable
}


def estimate_sensitivity(
    components: list[dict[str, Any]],
    propellant_class: str = "composite",
) -> dict[str, Any]:
    """
    Estimate formulation-level sensitivity metrics using the rule of mixtures
    (minimum value dominates for impact/friction/ESD; mass-fraction weighted
    average for DSC onset temperature).

    Component lookup order (most-specific first to avoid short-alias ambiguities):
      1. Exact name match in COMPONENT_SENSITIVITY
      2. Prefix-based match: lookup key is a prefix of a DB key, then DB key
         is a prefix of the lookup key (mirrors _resolve_kj/_resolve_jwl strategy)
      3. Role-based fallback from _ROLE_SENSITIVITY_DEFAULTS

    This ensures that all ingredients — including those added in the expanded
    141-compound database — produce differentiated results rather than
    collapsing to the same worst-case default.

    Args:
        components: list of {"component": str, "role": str, "mass_fraction": float}
        propellant_class: "composite" | "double_base" | ...

    Returns:
        dict with impact_j, friction_n, esd_mj, dsc_onset_c, shelf_life_years,
        provenance, and note.
    """
    total = sum(c.get("mass_fraction", 0.0) for c in components)
    if total <= 0:
        total = 1.0

    min_impact = 100.0
    min_friction = 360.0
    min_esd = 1000.0
    weighted_dsc = 0.0
    dsc_total_frac = 0.0
    source_matched_components: list[str] = []
    role_fallback_components: list[str] = []

    for comp in components:
        key = comp.get("component", "").lower().strip()
        role = comp.get("role", "").lower().strip()
        frac = float(comp.get("mass_fraction", 0.0)) / total

        # 1. Exact name lookup
        data: dict[str, Any] = COMPONENT_SENSITIVITY.get(key, {})
        matched_source_data = bool(data)

        # 2. Prefix-based name match (exact-match-first to avoid short aliases
        #    resolving to longer compound names; mirrors the _resolve_kj/_resolve_jwl
        #    strategy in detonation.py).
        if not data:
            key_norm = key.replace("-", "").replace("_", "").replace(" ", "")
            if len(key_norm) >= 2:
                # Pass 2a — lookup key is a prefix of a DB key
                for k in COMPONENT_SENSITIVITY:
                    k_norm = k.replace("-", "").replace("_", "").replace(" ", "")
                    if k_norm.startswith(key_norm):
                        data = COMPONENT_SENSITIVITY[k]
                        matched_source_data = True
                        break
                # Pass 2b — DB key is a prefix of the lookup key
                if not data:
                    for k in COMPONENT_SENSITIVITY:
                        k_norm = k.replace("-", "").replace("_", "").replace(" ", "")
                        if len(k_norm) >= 2 and key_norm.startswith(k_norm):
                            data = COMPONENT_SENSITIVITY[k]
                            matched_source_data = True
                            break

        # 3. Role-based fallback — differentiates by energetic role
        if not data and role:
            role_data = _ROLE_SENSITIVITY_DEFAULTS.get(role)
            if role_data:
                data = role_data
                role_fallback_components.append(comp.get("component", ""))

        if data:
            if matched_source_data:
                source_matched_components.append(comp.get("component", ""))
            min_impact = min(min_impact, data.get("impact_j", 100.0))
            min_friction = min(min_friction, data.get("friction_n", 360.0))
            min_esd = min(min_esd, data.get("esd_mj", 1000.0))
            dsc = data.get("dsc_onset_c", 250.0)
            weighted_dsc += dsc * frac
            dsc_total_frac += frac

    if dsc_total_frac <= 0:
        weighted_dsc = 200.0
        dsc_total_frac = 1.0

    cls = (propellant_class or "").lower().replace("-", "_").replace(" ", "_")
    cls_tokens = set(cls.split("_"))
    # ── Composition Optimiser Pro: additional classes checked first — several
    # share substrings ("gap" in "advanced", "an" inside other words) with the
    # legacy checks below, so exact-token matching on the new keys must win. ──
    if "advanced" in cls_tokens or "gap" in cls_tokens and "advanced" in cls:
        shelf = SHELF_LIFE_BY_CLASS["advanced_energetic"]
    elif "pbx" in cls_tokens:
        shelf = SHELF_LIFE_BY_CLASS["pbx_type"]
    elif "lova" in cls_tokens:
        shelf = SHELF_LIFE_BY_CLASS["lova"]
    elif "triple" in cls_tokens or "nq" in cls_tokens:
        shelf = SHELF_LIFE_BY_CLASS["triple_base"]
    elif "black" in cls_tokens and "powder" in cls_tokens:
        shelf = SHELF_LIFE_BY_CLASS["black_powder"]
    elif "meltcast" in cls_tokens or ("melt" in cls_tokens and "cast" in cls_tokens) or "compb" in cls_tokens or "octol" in cls_tokens:
        shelf = SHELF_LIFE_BY_CLASS["melt_cast"]
    elif "tatb" in cls_tokens:
        shelf = SHELF_LIFE_BY_CLASS["tatb_based"]
    elif "adn" in cls_tokens:
        shelf = SHELF_LIFE_BY_CLASS["adn_based"]
    elif "an" in cls_tokens:
        shelf = SHELF_LIFE_BY_CLASS["an_based"]
    elif "double" in cls or "nc" in cls:
        shelf = SHELF_LIFE_BY_CLASS["double_base"]
    elif "composite" in cls or "ap" in cls:
        shelf = SHELF_LIFE_BY_CLASS["composite_ap_htpb"]
    elif "rdx" in cls:
        shelf = SHELF_LIFE_BY_CLASS["rdx_based"]
    elif "hmx" in cls:
        shelf = SHELF_LIFE_BY_CLASS["hmx_based"]
    else:
        shelf = 10.0

    fallback_note = ""
    if role_fallback_components:
        fallback_note = (
            " No material-specific sensitivity data were found for: "
            + ", ".join(role_fallback_components)
            + "; role-class values were used only as screening fallbacks."
        )

    return {
        "impact_j": round(min_impact, 1),
        "friction_n": round(min_friction, 1),
        "esd_mj": round(min_esd, 1),
        "dsc_onset_c": round(weighted_dsc / dsc_total_frac, 1),
        "shelf_life_years": shelf,
        "provenance": "open_literature_heuristic",
        "source_matched_components": source_matched_components,
        "role_fallback_components": role_fallback_components,
        "material_specific_data_available": bool(source_matched_components),
        "note": (
            "SCREENING ESTIMATES ONLY. Values derived from component-class "
            "sensitivity data in open literature (Cooper 1996, Akhavan 2011, "
            "Agrawal 2010, NATO AOP-7). These are NOT validated test results. "
            "Mandatory laboratory testing (BAM drop-hammer, BAM friction, ESD, "
            "DSC) required before any experimental work."
            + fallback_note
        ),
    }
