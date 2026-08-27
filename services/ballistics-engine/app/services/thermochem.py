"""
Thermochemistry module for MJ Labs Ballistics Engine.

Attempts RocketCEA for Isp/c*/T_flame calculations, falls back to
a calibrated heuristic stub if CEA data files are absent or the
RocketCEA wrapper raises any exception.

References:
- Gordon, S. & McBride, B.J. (1994). Computer Program for Calculation of
  Complex Chemical Equilibrium Compositions and Applications.
  NASA Reference Publication 1311.
- Sutton, G.P. & Biblarz, O. (2016). Rocket Propulsion Elements (9th ed.).
  Wiley. ISBN 978-1-118-75388-0.
"""

from __future__ import annotations

import hashlib
import logging
import re as _re
from typing import Any

logger = logging.getLogger(__name__)

COMPONENT_ALIASES: dict[str, str] = {
    "ammonium perchlorate": "AP",
    "ap": "AP",
    "htpb": "HTPB",
    "hydroxyl-terminated polybutadiene": "HTPB",
    "aluminum": "AL",
    "aluminium": "AL",
    "al": "AL",
    "nitrocellulose": "NC",
    "nc": "NC",
    "nitroglycerin": "NITRGL",
    "nitroglycerine": "NITRGL",
    "ng": "NITRGL",
    "rdx": "RDX",
    "cyclonite": "RDX",
    "cyclotrimethylenetrinitramine": "RDX",
    "hmx": "HMX",
    "octogen": "HMX",
    "cyclotetramethylenetetranitramine": "HMX",
    "adndn": "ADN",
    "adn": "ADN",
    "ammonium dinitramide": "ADN",
    "dibutyl phthalate": "DBP",
    "dbp": "DBP",
    "dioctyl adipate": "DOA",
    "doa": "DOA",
    "tmp": "TMP",
    "trimethylolpropane": "TMP",
    "1,1,1-trimethylolpropane": "TMP",
    "2-ethyl-2-(hydroxymethyl)-1,3-propanediol": "TMP",
    "nbd": "NBD",
    "n-bd": "NBD",
    "1,4-butanediol": "NBD",
    "1,4 butanediol": "NBD",
    "butanediol": "NBD",
    "tdi": "TDI",
    "toluene diisocyanate": "TDI",
    "toluylene diisocyanate": "TDI",
    "2,4-toluene diisocyanate": "TDI",
    "2,4-tdi": "TDI",
    "diphenylamine": "DPA",
    "dpa": "DPA",
    "methyl centralite": "MC",
    "mc": "MC",
    # Extended stabilisers
    "4-nitrodiphenylamine": "4NDPA",
    "4-ndpa": "4NDPA",
    "4ndpa": "4NDPA",
    "para-nitrodiphenylamine": "4NDPA",
    "mna": "MNA",
    "n-methyl-p-nitroaniline": "MNA",
    "n-methyl-4-nitroaniline": "MNA",
    "pbn": "PBN",
    "phenyl-beta-naphthylamine": "PBN",
    "n-phenyl-2-naphthylamine": "PBN",
    "dpg": "DPG",
    "diphenylguanidine": "DPG",
    "1,3-diphenylguanidine": "DPG",
    "phenothiazine": "PHENOTHIAZINE",
    "thiodiphenylamine": "PHENOTHIAZINE",
    "magnesium": "MG",
    "potassium nitrate": "KNO3",
    "kno3": "KNO3",
    "boron": "B",
    "boron carbide": "B4C",
    "b4c": "B4C",
    "boron nitride": "BN",
    "bn": "BN",
    "carbon": "C(gr)",
    "copper chromite": "CuCr2O4",
    "lead stearate": "PBSTEA",
    "iron oxide": "FE2O3",
    "fe2o3": "FE2O3",
    "oxamide": "C2H4N2O2",
    "binder": "HTPB",
    "fuel": "AL",
    "oxidiser": "AP",
    "oxidizer": "AP",
    # Advanced energetic binders
    "gap": "GAP",
    "glycidyl azide polymer": "GAP",
    "poly(glycidyl azide)": "GAP",
    "poly glycidyl azide": "GAP",
    # Liquid nitrate ester plasticizers
    "tmetn": "TMETN",
    "trimethylolethane trinitrate": "TMETN",
    "trimethylol ethane trinitrate": "TMETN",
    "bttn": "BTTN",
    "1,2,4-butanetriol trinitrate": "BTTN",
    "butanetriol trinitrate": "BTTN",
    "tegdn": "TEGDN",
    "triethyleneglycol dinitrate": "TEGDN",
    "triethylene glycol dinitrate": "TEGDN",
    "degdn": "DEGDN",
    "diethyleneglycol dinitrate": "DEGDN",
    "diethylene glycol dinitrate": "DEGDN",
    "diethyleneglycol-dinitrate": "DEGDN",
    "bu_nena": "BUNENA",
    "bu-nena": "BUNENA",
    "bunena": "BUNENA",
    "butyl-nena": "BUNENA",
    "butyl nena": "BUNENA",
    "butyl nitratoethylnitramine": "BUNENA",
    "n-butyl-n-(2-nitroxyethyl)nitramine": "BUNENA",
    # Nitroguanidine
    "nq": "NQ",
    "nitroguanidine": "NQ",
    "picrite": "NQ",
    # Secondary explosives / high-energy fillers
    "dina": "DINA",
    "diethylnitramine dinitrate": "DINA",
    "dioxyethylnitramine dinitrate": "DINA",
    "cl-20": "CL20",
    "cl20": "CL20",
    "hniw": "CL20",
    "hexanitrohexaazaisowurtzitane": "CL20",
    "epsilon-cl-20": "CL20",
    # Oxidizer salts
    "tagn": "TAGN",
    "triaminoguanidine nitrate": "TAGN",
    "triaminoguanidinium nitrate": "TAGN",
    # BNCP: cis-bis(5-nitrotetrazolato)tetraammine cobalt(III) perchlorate
    "bncp": "BNCP",
    "bis(5-nitrotetrazolato)tetraammine cobalt perchlorate": "BNCP",
    "tetraamminebis(5-nitrotetrazolato)cobalt perchlorate": "BNCP",
    "cobalt perchlorate complex": "BNCP",
    # MTV igniter components
    "ptfe": "PTFE",
    "polytetrafluoroethylene": "PTFE",
    "teflon": "PTFE",
    "viton": "VITON",
    "fkm": "VITON",
    "fluoroelastomer": "VITON",
}

# CEA card data for each mapped component.
# Format: (cea_species_name, formula_str_or_None, h_cal_or_None, rho_g_cc_or_None)
# When formula_str is None, the species is found in CEA thermo.lib directly.
_CEA_CARD_DATA: dict[str, tuple[str, str | None, float | None, float | None]] = {
    "AP":     ("NH4CLO4(I)", None, None, 1.95),
    "KNO3":   ("KNO3(a)",    None, None, 2.11),
    # HTPB binder (R-45M): C10H15.4O0.07 (MW=136.75 g/mol)
    # Hf = -51.88 kJ/mol = -12400 cal/mol; rho = 0.922 g/cm³
    # Ref: reconciled against a real NASA CEA2 reactant card (DIAT case,
    # AP/HTPB/RDX/Al/DOA/TMP/nBD/TDI composite, Pin=1015.3 psia) — the
    # previous formula (C7.3165 H10.3360 O0.1063) and enthalpy sign
    # (+1200 cal) both diverged from the validated reference deck.
    "HTPB":   ("HTPB-Binder", "C 10 H 15.4 O 0.07", -12400.0, 0.922),
    "AL":     ("Aluminum",   "AL 1",                         0.0,   2.70),
    "MG":     ("Magnesium",  "MG 1",                         0.0,   1.738),
    "B":      ("Boron",      "B 1",                          0.0,   2.34),
    # B4C: boron carbide; B4C (MW=55.25)
    # Hf = -13.81 kJ/mol = -3301 cal/mol; rho = 2.52 g/cm³
    # Ref: NIST WebBook CAS 12069-32-8; CRC Handbook 97th ed.
    "B4C":    ("BoronCarbide",  "B 4 C 1",             -3301.0,   2.52),
    # BN: boron nitride (hexagonal); BN (MW=24.82)
    # Hf = -254.4 kJ/mol = -60800 cal/mol; rho = 2.10 g/cm³ (hexagonal form)
    # Ref: NIST WebBook CAS 10043-11-5; CRC Handbook 97th ed.
    "BN":     ("BoronNitride",  "B 1 N 1",            -60800.0,   2.10),
    "NC":     ("NC1250",     "C 6 H 7 N 3 O 11",       -163000.0,   1.67),
    "NITRGL": ("NITRGL",     "C 3 H 5 N 3 O 9",         -88290.0,   1.593),
    # RDX: true molecular formula C3H6N6O6 (MW=222.12 g/mol), not the
    # previous 100-g-normalized pseudo-formula (which under-scaled the
    # enthalpy by ~9% relative to the validated reference deck below).
    # Hf = 66.94 kJ/mol = 16000 cal/mol; rho = 1.82 g/cm³
    # Ref: reconciled against a real NASA CEA2 reactant card (DIAT case).
    "RDX":    ("RDX",        "C 3 H 6 N 6 O 6", 16000.0, 1.82),
    "HMX":    ("HMX",        "C 1 H 2 N 2 O 2",          17190.0,   1.91),
    "ADN":    ("ADN",        "H 4 N 4 O 4",              -6670.0,   1.82),
    "DBP":    ("DiButylPhthalate", "C 16 H 22 O 4",    -196200.0,   1.047),
    # Hf = -1215.03 kJ/mol = -290400 cal/mol (was -300000 cal, ~3% off)
    # Ref: reconciled against a real NASA CEA2 reactant card (DIAT case).
    "DOA":    ("DOA(L)",   "C 22 H 42 O 4",    -290400.0,   0.924),
    # TMP: trimethylolpropane (polyol crosslinker/curative); C6H14O3
    # (MW=134.18 g/mol). Hf = -750.94 kJ/mol = -179480 cal/mol;
    # rho = 1.084 g/cm³ (NIST WebBook CAS 77-99-6).
    # Previously dropped from the CEA card entirely (silently renormalized
    # away) despite being present in real DGQA formulations at ~0.5 wt%.
    # Ref: reconciled against a real NASA CEA2 reactant card (DIAT case).
    "TMP":    ("TMP",       "C 6 H 14 O 3",     -179480.0,   1.084),
    # nBD: 1,4-butanediol (polyurethane chain-extender curative); C4H10O2
    # (MW=90.12 g/mol). Hf = -503.29 kJ/mol = -120290 cal/mol;
    # rho = 1.017 g/cm³ (NIST WebBook CAS 110-63-4).
    # Previously dropped from the CEA card entirely; see TMP note above.
    "NBD":    ("nBD",       "C 4 H 10 O 2",     -120290.0,   1.017),
    # TDI: toluene diisocyanate (polyurethane curative/crosslinker); C9H6N2O2
    # (MW=174.16 g/mol). Hf = -130.96 kJ/mol = -31300 cal/mol;
    # rho = 1.22 g/cm³ (NIST WebBook CAS 584-84-9).
    # Previously dropped from the CEA card entirely; see TMP note above.
    "TDI":    ("TDI",       "C 9 H 6 N 2 O 2",  -31300.0,    1.22),
    "DPA":    ("Diphenylamine",    "C 12 H 11 N 1",      21800.0,   1.158),
    "MC":     ("MethylCentralite", "C 15 H 16 N 2 O 1", -25000.0,   1.18),
    # ── Extended stabiliser database ─────────────────────────────────────────
    # 4-NDPA: 4-nitrodiphenylamine; CAS 836-30-6; MW=214.22; rho=1.38 g/cm³
    # Hf ≈ -5800 cal/mol (estimated by group contribution; NIST CAS 836-30-6)
    "4NDPA":  ("4-NitroDiphenylamine", "C 12 H 10 N 2 O 2",  -5800.0,   1.38),
    # MNA: N-methyl-p-nitroaniline; CAS 100-15-2; MW=152.15; rho=1.21 g/cm³
    # Hf ≈ -27000 cal/mol (NIST WebBook CAS 100-15-2; Dorofeeva et al. 2012)
    "MNA":    ("MethylNitroaniline",   "C 7 H 8 N 2 O 2",  -27000.0,   1.21),
    # PBN: N-phenyl-2-naphthylamine; CAS 135-88-6; MW=219.28; rho=1.22 g/cm³
    # Hf ≈ +15000 cal/mol (aromatic amine, Pedley et al. 1986 Thermochemical Data)
    "PBN":    ("PhenylNaphthylamine",  "C 16 H 13 N 1",     15000.0,   1.22),
    # DPG: N,N'-diphenylguanidine; CAS 102-06-7; MW=211.26; rho=1.13 g/cm³
    # Hf ≈ -6500 cal/mol (estimated; guanidine derivative, Dorofeeva 2012)
    "DPG":    ("Diphenylguanidine",    "C 13 H 13 N 3",     -6500.0,   1.13),
    # Phenothiazine; CAS 92-84-2; MW=199.27; rho=1.36 g/cm³; contains S
    # Hf ≈ +4000 cal/mol (estimated; thioether–aromatic, Afeefy et al. NIST 2021)
    "PHENOTHIAZINE": ("Phenothiazine", "C 12 H 9 N 1 S 1",   4000.0,   1.36),
    "C(gr)":  ("C(gr)",      None, None, 2.26),
    "FE2O3":  ("Fe2O3", "FE 2 O 3", -197700.0, 5.24),
    "C2H4N2O2": ("Oxamide", "C 2 H 4 N 2 O 2", -87990.0, 1.671),
    # ── Advanced energetic binders ────────────────────────────────────────────
    # GAP: glycidyl azide polymer; repeat unit C3H5N3O (MW=99.09)
    # Hf = +117 kJ/mol = +27950 cal/mol; rho = 1.30 g/cm³
    # Ref: Kubota (2015) Propellants and Explosives, 3rd ed., §4.5
    "GAP":  ("GlycidylAzidePolymer", "C 3 H 5 N 3 O 1",  27950.0,  1.30),
    # ── Liquid nitrate-ester plasticizers ─────────────────────────────────────
    # TMETN: trimethylolethane trinitrate; C5H9N3O9 (MW=255.14)
    # Hf = -768 kJ/mol = -183560 cal/mol; rho = 1.47 g/cm³
    # Ref: NIST WebBook; Akhavan (2011) The Chemistry of Explosives §5
    "TMETN": ("TMETN", "C 5 H 9 N 3 O 9", -183560.0, 1.47),
    # BTTN: 1,2,4-butanetriol trinitrate; C4H7N3O9 (MW=241.11)
    # Hf = -790 kJ/mol = -188800 cal/mol; rho = 1.52 g/cm³
    # Ref: Cooper (1996) Explosives Engineering, p. 97
    "BTTN":  ("BTTN",  "C 4 H 7 N 3 O 9", -188800.0, 1.52),
    # DEGDN: diethyleneglycol dinitrate; C4H8N2O7 (MW=196.12)
    # Hf ≈ -520 kJ/mol = -124200 cal/mol; rho = 1.38 g/cm³ (liquid at 20 °C)
    # Ref: Korobeinichev et al. (2007); NIST CAS 693-21-0
    "DEGDN": ("DEGDN", "C 4 H 8 N 2 O 7", -124200.0, 1.38),
    # Bu-NENA: N-n-butyl-N-(2-nitroxyethyl)nitramine; C6H13N3O5 (MW=207.19)
    # Hf ≈ -314 kJ/mol = -75000 cal/mol; rho = 1.18 g/cm³ (liquid at 20 °C)
    # Ref: Lochert (2003) DSTO-TR-1350; Wingborg et al. (2006) Proc. 26th ISTS
    "BUNENA": ("BUNENA", "C 6 H 13 N 3 O 5", -75000.0, 1.18),
    # ── Secondary explosives / high-energy fillers ────────────────────────────
    # DINA: diethylnitramine dinitrate; C4H8N4O8 (MW=240.13)
    # Hf = -60 kcal/mol = -60000 cal/mol; rho = 1.49 g/cm³
    # Ref: Akhavan (2011) §6; Urbanski Vol. 2
    "DINA":  ("DINA",  "C 4 H 8 N 4 O 8",  -60000.0, 1.49),
    # CL-20 (HNIW): hexanitrohexaazaisowurtzitane; C6H6N12O12 (MW=438.19)
    # Hf = +365 kJ/mol = +87240 cal/mol; rho = 2.04 g/cm³
    # Ref: Nielsen (1997) Chem. Mater. 9, 3, 761-768
    "CL20":  ("CL-20", "C 6 H 6 N 12 O 12", 87240.0, 2.04),
    # ── Oxidizer salts ────────────────────────────────────────────────────────
    # TAGN: triaminoguanidine nitrate; CH9N7O3 (MW=167.14)
    # Hf = -220 kJ/mol = -52580 cal/mol; rho = 1.565 g/cm³
    # Ref: Sikder & Sikder (2004) J. Hazard. Mater. 112, 1-15
    "TAGN":  ("TAGN",  "C 1 H 9 N 7 O 3",  -52580.0, 1.565),
    # BNCP: cis-bis(5-nitrotetrazolato)tetraammine cobalt(III) perchlorate
    # C2H12CoClN14O6 (MW ≈ 424.6 g/mol)
    # Hf = -503 kJ/mol = -120150 cal/mol; rho = 1.97 g/cm³
    # Ref: Bottaro et al. (1997) Propellants Explos. Pyrotech. 22, 183–194;
    #      Hordijk et al. (2012) J. Anal. Appl. Pyrolysis 96, 172–180
    "BNCP":  ("BNCP",  "C 2 H 12 Co 1 Cl 1 N 14 O 6",  -120150.0, 1.97),
    # ── MTV igniter components ────────────────────────────────────────────────
    # PTFE: polytetrafluoroethylene; repeat unit C2F4 (MW=100.02 g/mol)
    # Hf = -680 kJ/mol = -162520 cal/mol; rho = 2.20 g/cm³
    # Ref: NIST WebBook CAS 9002-84-0; Pittman & Rees (1968) Adv. Fluorine Chem.;
    #      Kubota (2015) Propellants & Explosives 3rd ed., §11 (MTV igniters)
    "PTFE":  ("PTFE",  "C 2 F 4",                       -162520.0, 2.20),
    # VITON (FKM binder): vinylidene fluoride / hexafluoropropylene copolymer
    # Approximate formula C5H3.4F7.4 (MW ≈ 204 g/mol) for ~60:40 VDF:HFP blend
    # Hf = -1060 kJ/mol = -253210 cal/mol; rho = 1.82 g/cm³
    # Ref: Koch (2002) Propellants Explos. Pyrotech. 27, 262–270;
    #      Sabatini & Morales (2017) Propellants Explos. Pyrotech. 42, 818–827
    "VITON": ("VITON", "C 5 H 3.4 F 7.4",               -253210.0, 1.82),
}


# ── Reference bounds for CEA output validation ────────────────────────────────
# Each entry maps a propellant-class keyword (matched against propellant_class
# or the component list) to inclusive [min, max] ranges for Isp (s),
# c* (m/s), and T_flame (K).  These come from:
#   AP/HTPB composite: Sutton & Biblarz (2016) RPE 9th ed., Table 6-3; NASA SP-8064
#   NC/NG double-base: Kubota (2015) Propellants & Explosives 3rd ed., §3
#   RDX-based:  Kubota (2015) §8.3; Sutton & Biblarz RPE 9th ed., §6
#   HMX-based:  Kubota (2015) §8.4; Davenas (1993) Solid Rocket Propulsion Technology §5
#   ADN-based:  Larsson & Wingborg (2011) "Green Propellants Based on ADN";
#               Wingborg et al. (2019) Propellants Explos. Pyrotech. 44, 1–9
_REFERENCE_BOUNDS: dict[str, dict[str, tuple[float, float]]] = {
    "composite": {
        "Isp_s":       (250.0, 330.0),
        "c_star_m_s":  (1400.0, 1700.0),
        "T_flame_K":   (2800.0, 3500.0),
    },
    "double_base": {
        "Isp_s":       (200.0, 265.0),
        "c_star_m_s":  (1200.0, 1550.0),
        "T_flame_K":   (2000.0, 2700.0),
    },
    # RDX (cyclonite / hexogen) as primary energetic filler, typically with HTPB
    # or GAP binder.  Isp range covers vacuum delivery at 7 MPa chamber pressure.
    "rdx_based": {
        "Isp_s":       (255.0, 290.0),
        "c_star_m_s":  (1550.0, 1750.0),
        "T_flame_K":   (3100.0, 3500.0),
    },
    # HMX (octogen) as primary energetic filler.  Slightly higher energy density
    # than RDX → upper bounds shifted upward by ~5 s / 30 m/s / 100 K.
    "hmx_based": {
        "Isp_s":       (260.0, 295.0),
        "c_star_m_s":  (1580.0, 1780.0),
        "T_flame_K":   (3200.0, 3600.0),
    },
    # ADN (ammonium dinitramide) as halogen-free oxidiser, often with HTPB or
    # GAP binder.  Lower flame temperature than AP-composites; wider Isp spread
    # reflects sensitivity to binder/plasticiser choice.
    "adn_based": {
        "Isp_s":       (255.0, 290.0),
        "c_star_m_s":  (1500.0, 1700.0),
        "T_flame_K":   (2700.0, 3300.0),
    },
    # Green monopropellant / ionic-oxidiser formulations containing BNCP
    # (cobalt(III) perchlorate complex).  These halogen-free materials combust
    # at lower O/F than AP-composites and exhibit lower flame temperatures.
    # Isp range is indicative; actual values are highly sensitive to binder
    # selection and metal-fuel content.
    # Refs: Bottaro et al. (1997) Propellants Explos. Pyrotech. 22, 183–194;
    #       Larsson & Wingborg (2011) "Green Propellants Based on ADN", InTech
    "green_monoprop": {
        "Isp_s":       (220.0, 280.0),
        "c_star_m_s":  (1300.0, 1650.0),
        "T_flame_K":   (2200.0, 3100.0),
    },
    # CL-20 (hexanitrohexaazaisowurtzitane / HNIW) as primary energetic filler,
    # the highest-energy-density nitramine available for propellant use (ρ = 2.04 g/cm³).
    # Typical binders: HTPB or GAP.  Bounds reflect vacuum Isp at 7 MPa chamber
    # pressure for CL-20/HTPB and CL-20/GAP formulations.
    # Refs: Wang et al. (2012) Propellants Explos. Pyrotech. 37, 264–272;
    #       Nair et al. (2010) Def. Sci. J. 60(2), 155–159;
    #       Nielsen (1997) Chem. Mater. 9(3), 761–768
    "cl20_based": {
        "Isp_s":       (275.0, 320.0),
        "c_star_m_s":  (1700.0, 1950.0),
        "T_flame_K":   (3300.0, 4200.0),
    },
    # TAGN (triaminoguanidine nitrate) as primary energetic oxidiser — a nitrogen-rich,
    # halogen-free green propellant ingredient with lower energy density than AP.
    # Typical binders: HTPB or GAP; lower O/F and flame temperature than AP-composites.
    # Refs: Sikder & Sikder (2004) J. Hazard. Mater. 112, 1–15;
    #       Wingborg (2019) Propellants Explos. Pyrotech. 44, 1–9
    "tagn_based": {
        "Isp_s":       (215.0, 265.0),
        "c_star_m_s":  (1250.0, 1550.0),
        "T_flame_K":   (2200.0, 3000.0),
    },
    # ── Composition Optimiser Pro: additional propellant/explosive classes ──
    # Advanced Energetic (GAP binder + CL-20 filler) — nitramine energy density
    # with an energetic (GAP) rather than inert (HTPB) binder, giving a
    # further Isp boost over plain cl20_based/HTPB.
    # Refs: Wang et al. (2012) Propellants Explos. Pyrotech. 37, 264-272;
    #       Provatas (2000) DSTO-TR-0966 (GAP binder review)
    "advanced_energetic": {
        "Isp_s":       (285.0, 325.0),
        "c_star_m_s":  (1750.0, 1980.0),
        "T_flame_K":   (3400.0, 4300.0),
    },
    # PBX-type (plastic-bonded explosive: RDX or HMX filler in a polymer
    # binder such as HTPB/Estane, ~85-95% solids loading — higher energetic
    # fraction than a typical composite propellant).
    # Refs: Akhavan (2004) The Chemistry of Explosives 2nd ed., ch. 5;
    #       Sutton & Biblarz (2016) RPE 9th ed. Table 6-3
    "pbx_type": {
        "Isp_s":       (260.0, 300.0),
        "c_star_m_s":  (1600.0, 1820.0),
        "T_flame_K":   (3150.0, 3800.0),
    },
    # LOVA (LOw VulnerAbility ammunition propellant) — RDX/nitrocellulose or
    # RDX/GAP formulations designed to suppress sympathetic detonation;
    # energy density is intentionally similar to double-base but with
    # markedly lower shock/friction sensitivity (see sensitivity.py).
    # Ref: Kubota (2015) Propellants and Explosives 3rd ed. §8.5
    "lova": {
        "Isp_s":       (225.0, 270.0),
        "c_star_m_s":  (1350.0, 1600.0),
        "T_flame_K":   (2400.0, 3100.0),
    },
    # Triple-Base (NC/NG/NQ — nitroguanidine added to double-base to lower
    # flame temperature and erosivity for gun propellants).
    # Ref: Kubota (2015) Propellants and Explosives 3rd ed. §3.4
    "triple_base": {
        "Isp_s":       (190.0, 240.0),
        "c_star_m_s":  (1150.0, 1450.0),
        "T_flame_K":   (2100.0, 2900.0),
    },
    # Black Powder (KNO3/charcoal/sulfur) — a low explosive / gas generator,
    # not a modern rocket-grade propellant; Isp/c* are not meaningfully
    # comparable to CEA-derived values (see _NON_GAS_GENERATING_CLASSES).
    "black_powder": {
        "Isp_s":       (60.0, 90.0),
        "c_star_m_s":  (600.0, 850.0),
        "T_flame_K":   (1900.0, 2400.0),
    },
    # AN-based (ammonium nitrate oxidiser, e.g. AN/HTPB) — halogen-free, low
    # cost, low burn rate; markedly lower Isp than AP-composites.
    # Ref: Sutton & Biblarz (2016) RPE 9th ed. §12.6; Kubota (2015) §7
    "an_based": {
        "Isp_s":       (180.0, 230.0),
        "c_star_m_s":  (1050.0, 1350.0),
        "T_flame_K":   (1600.0, 2300.0),
    },
    # TATB-based Insensitive (triaminotrinitrobenzene main charge, typically
    # with a small polymer binder fraction) — very thermally/shock-insensitive
    # but comparatively low-energy for a nitroaromatic explosive.
    # Ref: Akhavan (2004) The Chemistry of Explosives 2nd ed., ch. 5
    "tatb_based": {
        "Isp_s":       (230.0, 270.0),
        "c_star_m_s":  (1450.0, 1650.0),
        "T_flame_K":   (2900.0, 3400.0),
    },
    # Melt-cast (Comp B = RDX/TNT, Octol = HMX/TNT) — cast main-charge high
    # explosives, not gas-generating rocket propellants; Isp/c* are not
    # applicable (see _NON_GAS_GENERATING_CLASSES).
    "melt_cast": {
        "Isp_s":       (0.0, 0.0),
        "c_star_m_s":  (0.0, 0.0),
        "T_flame_K":   (3500.0, 4400.0),
    },
}

# Classes that are not gas-generating rocket propellants: RocketCEA/heuristic
# Isp and c* values are not physically meaningful for these and must be
# reported as unavailable ("not applicable") rather than a fabricated number.
_NON_GAS_GENERATING_CLASSES = frozenset({"black_powder", "melt_cast"})

_TOLERANCE = 0.15  # 15 % deviation threshold

# ── Filler-fraction-aware validation for nitramine propellant classes ──────
#
# RDX and HMX are slightly oxygen-deficient energetic fillers (~21 % negative
# OB).  HTPB (the most common inert binder) is strongly oxygen-deficient
# (~140 % negative OB).  Adding HTPB therefore rapidly drives the mixture
# further fuel-rich and lowers the adiabatic flame temperature:
#
#   Pure RDX            → T_CJ / T_flame ≈ 3287 K   (CEA, 7 MPa, ε=20)
#   90% RDX / 10% HTPB → 2404 K  (ratio 0.731 vs pure)
#   80% RDX / 20% HTPB → 1751 K  (ratio 0.533 vs pure)
#
# Fitting T/T_pure = frac^α to these two points:
#   frac 0.9: α = ln(0.731)/ln(0.9) = 2.98
#   frac 0.8: α = ln(0.533)/ln(0.8) = 2.83  →  median α ≈ 2.9
#
# The existing _REFERENCE_BOUNDS["rdx_based"]["T_flame_K"] = (3100, 3500) K
# was calibrated for near-pure-filler formulations (>95 % RDX).  Applying it
# unchanged to 80/20 RDX/HTPB yields a spurious "below lower bound" warning
# even though 1751 K is perfectly consistent with the physics.
#
# Fix: in _validate_cea_outputs, scale the lower bound for T, Isp and c* by
# (filler_frac)^α or (filler_frac)^(α/2) respectively, evaluated at the
# actual nitramine mass fraction in the formulation.  Upper bounds are kept
# fixed (an impossibly high value is always a calculation error).

# RocketCEA-verified adiabatic flame temperatures for pure (100%) nitramine.
_NITRAMINE_PURE_TEMPS_K: dict[str, float] = {
    "rdx_based": 3287.0,
    "hmx_based": 3279.0,   # slightly lower O:C ratio → similar T_pure
}

# Power-law exponent for T_flame vs nitramine filler fraction (see derivation
# above).  Used to scale the T lower bound.
_NITRAMINE_T_EXPONENT: float = 2.9

# Isp and c* scale approximately as sqrt(T) for a fixed nozzle geometry/gamma
# (c* = sqrt(R_c * T_c / gamma) and Isp ∝ c*).  The corresponding lower-bound
# exponent is therefore α/2.
_NITRAMINE_PERF_EXPONENT: float = _NITRAMINE_T_EXPONENT / 2.0  # ≈ 1.45

# Component-name substrings used to identify the energetic filler fraction.
_NITRAMINE_FILLER_SUBSTRINGS: dict[str, tuple[str, ...]] = {
    "rdx_based": ("rdx", "cyclonite", "hexogen", "cyclotrimethylenetrinitramine"),
    "hmx_based": ("hmx", "octogen",   "cyclotetramethylenetetranitramine"),
}

# Minimum floor for the scaled lower bounds so they never go below a
# physically meaningful threshold for self-sustaining propellant combustion.
_NITRAMINE_T_FLOOR_K:    float = 800.0
_NITRAMINE_ISP_FLOOR_S:  float = 100.0
_NITRAMINE_CS_FLOOR_MPS: float = 600.0


def _detect_propellant_class(
    components: list[dict[str, Any]],
    propellant_class: str,
) -> str | None:
    """
    Return the key into _REFERENCE_BOUNDS that best matches this formulation.

    Prefers the explicit propellant_class argument; falls back to sniffing the
    component list for AP (→ composite), NC/NG (→ double_base), RDX (→ rdx_based),
    HMX (→ hmx_based), ADN (→ adn_based), CL-20/HNIW (→ cl20_based),
    TAGN (→ tagn_based), or BNCP (→ green_monoprop).
    Returns None when no recognised class can be determined.

    Class-string matching uses whole-token comparison (split on non-alphanumeric
    characters) to avoid false positives from incidental substrings.

    When both RDX and HMX tokens are present (e.g. "rdx-hmx"), hmx_based is
    returned because HMX has higher energy density and its tighter bounds are
    more conservative for validation purposes.

    CL-20 (hexanitrohexaazaisowurtzitane / HNIW) is classified as "cl20_based"
    — the highest-energy-density nitramine used as a propellant energetic filler.

    TAGN (triaminoguanidine nitrate) is classified as "tagn_based" — a halogen-free
    green oxidiser with lower energy density than AP.

    BNCP (bis(5-nitrotetrazolato)tetraammine cobalt(III) perchlorate) is classified
    as "green_monoprop" — an emerging halogen-free oxidiser.
    """
    # Pre-normalise CL-20 variant spellings so that "cl-20", "epsilon-cl-20",
    # "cl20", etc. all collapse to the bare token "cl20" before tokenisation.
    # The tokeniser splits on hyphens, so "cl-20" would otherwise become {"cl","20"}.
    _class_str = (propellant_class or "").lower()
    _class_str = _re.sub(r"(?:epsilon\s*[-/]?\s*)?cl[-\s]?20", "cl20", _class_str)
    # Tokenise: split on whitespace, underscores, hyphens, slashes
    tokens = set(_re.split(r"[\s_\-/]+", _class_str))
    tokens.discard("")

    _DB_TOKENS    = {"double", "db", "doublebase", "nc", "ncng"}
    _CL20_TOKENS  = {"cl20", "hniw", "hexanitrohexaazaisowurtzitane", "cl20based"}
    _COM_TOKENS   = {"composite", "ap", "htpb", "aphtpb"}
    _RDX_TOKENS   = {"rdx", "cyclonite", "hexogen", "rdxbased"}
    _HMX_TOKENS   = {"hmx", "octogen", "hmxbased"}
    _ADN_TOKENS   = {"adn", "dinitramide", "adnbased"}
    # "triaminoguanidinium" covers the -inium salt form that appears in full names
    _TAGN_TOKENS  = {"tagn", "triaminoguanidine", "triaminoguanidinium", "tagnbased"}
    _GREEN_TOKENS = {"bncp", "greenmonoprop", "green", "monoprop"}
    # ── Composition Optimiser Pro: additional class tokens ──
    _ADV_TOKENS      = {"advanced", "advancedenergetic", "gap"}
    _PBX_TOKENS      = {"pbx", "pbxtype", "plasticbonded"}
    _LOVA_TOKENS     = {"lova", "lowvulnerability"}
    _TRIPLE_TOKENS   = {"triple", "triplebase", "nq", "nitroguanidine"}
    _BLACKPOW_TOKENS = {"blackpowder", "black", "powder", "knsb", "kno3"}
    _AN_TOKENS       = {"an", "anbased", "anhtpb", "ammoniumnitrate"}
    _TATB_TOKENS     = {"tatb", "tatbbased", "insensitive"}
    # NOTE: the canonical class id "melt_cast" tokenises (on "_") to the two
    # separate tokens {"melt", "cast"} — "meltcast" (no separator) never
    # appears as a token on its own, so both halves must be listed here or
    # the canonical dropdown value silently fails to match and RocketCEA
    # runs instead of the not-applicable short-circuit.
    _MELTCAST_TOKENS = {"meltcast", "melt", "cast", "compb", "octol", "tnt"}

    if tokens & _DB_TOKENS:
        return "double_base"
    # CL-20 checked before composite so that mixed labels like "cl20-htpb"
    # classify as cl20_based (CL-20 is the energetic; HTPB is merely the binder).
    if tokens & _CL20_TOKENS:
        return "cl20_based"
    if tokens & _ADV_TOKENS:
        return "advanced_energetic"
    if tokens & _PBX_TOKENS:
        return "pbx_type"
    if tokens & _LOVA_TOKENS:
        return "lova"
    if tokens & _TRIPLE_TOKENS:
        return "triple_base"
    if tokens & _BLACKPOW_TOKENS:
        return "black_powder"
    if tokens & _MELTCAST_TOKENS:
        return "melt_cast"
    if tokens & _TATB_TOKENS:
        return "tatb_based"
    if tokens & _COM_TOKENS:
        return "composite"
    # HMX takes priority over RDX when both appear (higher energy)
    if tokens & _HMX_TOKENS:
        return "hmx_based"
    if tokens & _RDX_TOKENS:
        return "rdx_based"
    if tokens & _ADN_TOKENS:
        return "adn_based"
    if tokens & _AN_TOKENS:
        return "an_based"
    if tokens & _TAGN_TOKENS:
        return "tagn_based"
    if tokens & _GREEN_TOKENS:
        return "green_monoprop"

    names = {c.get("component", "").lower() for c in components}
    ap_indicators     = {"ammonium perchlorate", "ap"}
    db_indicators     = {"nitrocellulose", "nc", "nitroglycerin", "nitroglycerine", "ng"}
    hmx_indicators    = {"hmx", "octogen", "cyclotetramethylenetetranitramine"}
    rdx_indicators    = {"rdx", "cyclonite", "hexogen", "cyclotrimethylenetrinitramine"}
    adn_indicators    = {"adn", "ammonium dinitramide"}
    cl20_indicators   = {
        "cl20", "cl-20", "hniw", "hexanitrohexaazaisowurtzitane", "epsilon-cl-20",
    }
    tagn_indicators   = {
        "tagn", "triaminoguanidine", "triaminoguanidine nitrate", "triaminoguanidinium nitrate",
    }
    green_indicators  = {
        "bncp", "bis(5-nitrotetrazolato)tetraammine cobalt perchlorate",
        "tetraamminebis(5-nitrotetrazolato)cobalt perchlorate",
        "cobalt perchlorate complex",
    }

    if names & ap_indicators:
        return "composite"
    if names & db_indicators:
        return "double_base"
    # HMX checked before RDX; if both present, hmx_based is returned
    if names & hmx_indicators:
        return "hmx_based"
    if names & rdx_indicators:
        return "rdx_based"
    if names & adn_indicators:
        return "adn_based"
    # CL-20 checked before TAGN in component sniff path too
    if names & cl20_indicators:
        return "cl20_based"
    if names & tagn_indicators:
        return "tagn_based"
    if names & green_indicators:
        return "green_monoprop"
    return None


def _nitramine_filler_fraction(
    components: list[dict[str, Any]],
    detected: str,
) -> float:
    """
    Return the total mass fraction of nitramine energetic filler in the
    formulation.  Used to scale the validation bounds in _validate_cea_outputs
    so that legitimate fuel-rich formulations are not flagged as calculation
    errors.

    The search intentionally covers **all** nitramine substrings (not just
    those specific to *detected*).  A formulation classified as "hmx_based"
    may still contain a significant RDX fraction; counting only HMX would
    understate total energetic loading and over-relax the bounds.

    Conservative fallback — the function returns 1.0 (tight reference bounds)
    in two situations:
      • *detected* is not a nitramine class → no adjustment warranted.
      • No matching component name is found in *components* → the filler
        fraction is unknown; assume high loading rather than widening the
        window and masking genuine errors.

    Returns a value in (0, 1.0] (no lower floor; 0.0 is remapped to 1.0).
    """
    if detected not in _NITRAMINE_FILLER_SUBSTRINGS:
        return 1.0
    # Collect every substring from every nitramine class so that mixed-filler
    # formulations (e.g., RDX + HMX together, classified as hmx_based) have
    # their full energetic loading counted.
    all_substrings: tuple[str, ...] = tuple(
        s for ss in _NITRAMINE_FILLER_SUBSTRINGS.values() for s in ss
    )
    frac = 0.0
    for c in components or []:
        name = (c.get("component") or "").lower()
        f = float(c.get("mass_fraction") or 0.0)
        if any(s in name for s in all_substrings):
            frac += f
    # Return 1.0 (conservative — no bound widening) when no filler was found.
    return min(1.0, frac) if frac > 0.0 else 1.0


def _nitramine_adjusted_bounds(
    bounds: dict[str, tuple[float, float]],
    detected: str,
    components: list[dict[str, Any]],
) -> dict[str, tuple[float, float]]:
    """
    Return composition-adjusted reference bounds for rdx_based / hmx_based
    propellant classes.

    The lower bounds for T_flame, Isp, and c* are scaled by the actual
    energetic filler fraction using the CEA-calibrated power law:

        T_flame ∝ filler_frac^2.9   (calibrated from RDX/HTPB CEA series)
        Isp, c* ∝ filler_frac^1.45  (√T relationship)

    Upper bounds are kept fixed — a result above the nitramine ceiling is
    always a calculation error regardless of formulation.  A floor prevents
    the adjusted lower bounds from becoming physically implausible.

    The function is a no-op for classes not in _NITRAMINE_FILLER_SUBSTRINGS.
    """
    if detected not in _NITRAMINE_FILLER_SUBSTRINGS:
        return bounds

    filler_frac = _nitramine_filler_fraction(components, detected)
    t_scale   = filler_frac ** _NITRAMINE_T_EXPONENT
    prf_scale = filler_frac ** _NITRAMINE_PERF_EXPONENT

    adjusted: dict[str, tuple[float, float]] = {}
    for field, (lo, hi) in bounds.items():
        if field == "T_flame_K":
            lo_adj = max(lo * t_scale, _NITRAMINE_T_FLOOR_K)
        elif field == "Isp_s":
            lo_adj = max(lo * prf_scale, _NITRAMINE_ISP_FLOOR_S)
        elif field == "c_star_m_s":
            lo_adj = max(lo * prf_scale, _NITRAMINE_CS_FLOOR_MPS)
        else:
            lo_adj = lo  # unknown field — leave untouched
        adjusted[field] = (lo_adj, hi)
    return adjusted


def _validate_cea_outputs(
    result: dict[str, Any],
    components: list[dict[str, Any]],
    propellant_class: str,
) -> dict[str, Any]:
    """
    Compare Isp, c*, and T_flame against published reference ranges for the
    detected propellant class.

    If any value deviates by more than _TOLERANCE (15 %) outside the expected
    range, a warning is logged and a "validation_warnings" list is added to the
    result dict.  A human-readable "note" field is also appended (or extended).

    For rdx_based and hmx_based classes, the lower bounds are scaled by the
    actual nitramine filler fraction using a CEA-calibrated power law
    (see _nitramine_adjusted_bounds).  This prevents spurious warnings for
    legitimately fuel-rich formulations (e.g., 80% RDX / 20% HTPB → 1751 K)
    while still catching genuine calculation errors (negative T, implausibly
    high T, etc.).

    The original numeric values are never modified.
    """
    detected = _detect_propellant_class(components, propellant_class)
    if detected is None or detected not in _REFERENCE_BOUNDS:
        return result

    bounds = _nitramine_adjusted_bounds(_REFERENCE_BOUNDS[detected], detected, components)
    warnings: list[str] = []

    for field, (lo, hi) in bounds.items():
        value = result.get(field)
        if value is None:
            continue
        value = float(value)
        tol_lo = lo * (1.0 - _TOLERANCE)
        tol_hi = hi * (1.0 + _TOLERANCE)
        if value < tol_lo or value > tol_hi:
            pct = (
                (value - lo) / lo * 100.0 if value < lo
                else (value - hi) / hi * 100.0
            )
            direction = "below" if value < lo else "above"
            msg = (
                f"{field}={value:.1f} is {abs(pct):.1f}% {direction} the "
                f"expected range [{lo:.0f}, {hi:.0f}] for {detected} propellants"
            )
            warnings.append(msg)
            logger.warning("CEA output out of reference range: %s", msg)

    if warnings:
        result = dict(result)  # shallow copy — don't mutate caller's dict
        result["validation_warnings"] = warnings
        existing_note = result.get("note", "")
        warning_note = (
            "Validation: one or more CEA outputs deviate >15 % from published "
            f"reference data for {detected} propellants. "
            "Check card enthalpies and formulas. "
            + "; ".join(warnings)
        )
        result["note"] = (existing_note + "  " + warning_note).strip() if existing_note else warning_note

    return result


# Real component-database names almost always carry a grade/form/particle-size
# qualifier (e.g. "Ammonium perchlorate (military grade)", "HTPB (R-45M)",
# "Aluminium powder", "Boron powder (amorphous)") that COMPONENT_ALIASES'
# exact-match lookup does not carry verbatim. Left unhandled, real
# formulations silently lose most/all of their CEA-mappable components —
# either falling through to the disconnected heuristic stub (composite/PBX
# formulations) or, worse, having RocketCEA run on only the handful of
# components that happen to match verbatim while the rest are silently
# dropped and the remaining mass fractions renormalized to 100% (e.g. a
# double-base formulation missing its "Nitrocellulose (13.15% N)" majority
# component would be evaluated as if it were pure nitroglycerin/stabiliser).
#
# Mirrors the same safe, exact-only paren-qualifier fallback pattern used by
# detonation.py::_resolve_binder_chno() (see
# .agents/memory/binder-chno-parenthetical-resolution.md): only ever retry
# the lookup against the literal text before/inside a single trailing
# "(...)" qualifier, or with a known trailing form-descriptor word (e.g.
# "powder", "flake") stripped — never open-ended substring/prefix matching,
# which risks conflating a different compound (e.g. "Aluminium oxide" or
# "Aluminium nitrate" must NOT resolve to metallic "AL").
_PAREN_QUALIFIER_RE = _re.compile(r"^(?P<before>.*?)\s*\((?P<inside>[^()]*)\)\s*$")

# Trailing words that describe physical form/grade, not chemical identity.
# Safe to strip only because COMPONENT_ALIASES is a small (~150-entry),
# curated table of chemically distinct canonical names — none of its keys
# collide with a stripped form of an unrelated compound (e.g. stripping
# " powder" from "Black powder" or "Antimony powder" yields "black"/
# "antimony", neither of which is a COMPONENT_ALIASES key, so those stay
# correctly unmapped).
_FORM_QUALIFIER_SUFFIXES = ("powder", "flake", "flakes")


def _strip_form_qualifier(name: str) -> str | None:
    """Strip a single trailing form-descriptor word; return None if none found."""
    stripped = name.strip()
    lower = stripped.lower()
    for suffix in _FORM_QUALIFIER_SUFFIXES:
        if lower.endswith(suffix) and len(lower) > len(suffix):
            candidate = stripped[: -len(suffix)].strip().strip(",").strip()
            if candidate:
                return candidate
    return None


def _map_component(name: str, extra_aliases: dict[str, str] | None = None) -> str | None:
    def _lookup(n: str) -> str | None:
        key = n.lower().strip()
        if not key:
            return None
        if extra_aliases:
            hit = extra_aliases.get(key)
            if hit:
                return hit
        return COMPONENT_ALIASES.get(key)

    direct = _lookup(name)
    if direct is not None:
        return direct

    candidates = [name]
    m = _PAREN_QUALIFIER_RE.match(name.strip())
    if m:
        candidates.append(m.group("before"))
        candidates.append(m.group("inside"))

    for candidate in candidates:
        candidate = candidate.strip().strip(",").strip()
        if not candidate:
            continue
        hit = _lookup(candidate)
        if hit is not None:
            return hit
        stripped = _strip_form_qualifier(candidate)
        if stripped is not None:
            hit = _lookup(stripped)
            if hit is not None:
                return hit

    return None


def _build_cea_prop_card(propellant_cards: list[tuple[str, float]]) -> str:
    """
    Build a CEA monopropellant card string from a list of (cea_alias, mass_fraction) pairs.

    Each ingredient is emitted as a 'name' line.  Species found in thermo.lib
    (AP, KNO3, C(gr)) need only the species identifier; custom species also
    receive an elemental formula and h,cal line.
    """
    total = sum(frac for _, frac in propellant_cards)
    lines: list[str] = []
    for alias, frac in propellant_cards:
        card = _CEA_CARD_DATA.get(alias)
        if card is None:
            continue
        species_name, formula, h_cal, rho = card
        wt_pct = frac / total * 100.0
        if formula is None:
            # thermo.lib species (AP, KNO3, C(gr), AL(cr), ...) still need an
            # explicit t(k)=298.15 field on the name line. Omitting it does
            # not just default to 298.15 — it corrupts RocketCEA's card
            # parser and silently throws off the energetics of every
            # reactant in the deck (~10-18% high T_flame/C*/Isp), not just
            # this one. Verified against a real NASA CEA2 reference card.
            lines.append(f" name {species_name}  t(k)=298.15  wt%={wt_pct:.2f} ")
        else:
            rho_str = f"  rho,g/cc={rho:.4f}" if rho is not None else ""
            # Keep the formula, h,cal, t(k) and rho fields all on the SAME
            # 'name' line as the species — splitting them onto a
            # continuation line (the previous behavior) causes RocketCEA to
            # silently drop the enthalpy for that reactant.
            lines.append(
                f" name {species_name}  {formula}  h,cal={h_cal:.1f}  "
                f"t(k)=298.15{rho_str}  wt%={wt_pct:.2f} "
            )
    return "\n".join(lines)


def _prop_name_from_cards(propellant_cards: list[tuple[str, float]]) -> str:
    """Generate a short stable propellant name from the composition."""
    key = "_".join(f"{a}{f:.3f}" for a, f in sorted(propellant_cards))
    return "MJL_" + hashlib.md5(key.encode()).hexdigest()[:12]


def _heuristic_stub(
    components: list[dict[str, Any]],
    propellant_class: str,
    chamber_pressure_mpa: float,
) -> dict[str, Any]:
    """
    Calibrated heuristic estimates when RocketCEA is unavailable.

    Supported propellant families — each branch uses a conservative lower-mid
    estimate anchored within _REFERENCE_BOUNDS, with linear adjustments for
    metal-fuel content.  Baselines are intentionally below the bound midpoint
    for safety; metal adjustments scale toward the upper half of each range:

    - composite (AP/HTPB):     Isp 240–270 s depending on Al content
    - double_base (NC/NG):     Isp 215–255 s depending on NG/NC ratio
                               c* 1320–1480 m/s (direct formula, decoupled from Isp)
    - rdx_based:               Isp 265–285 s, c* 1620–1680 m/s ± metal
    - hmx_based:               Isp 270–290 s, c* 1650–1710 m/s ± metal
    - adn_based:               Isp 265–280 s, c* 1570–1620 m/s ± metal (halogen-free)
    - cl20_based:              Isp 290–310 s, c* 1800–1850 m/s ± metal (nitramine)
    - tagn_based:              Isp 233–250 s, c* 1370–1420 m/s ± metal (oxidiser salt)

    For unrecognised classes the composite branch is used as a conservative
    fallback (same behaviour as before this task).

    References:
    - Kubota (2015) Propellants and Explosives 3rd ed. §§3, 8
    - Sutton & Biblarz (2016) RPE 9th ed. Tables 6-1, 6-3
    - Wang et al. (2012) Propellants Explos. Pyrotech. 37, 264-272 (CL-20)
    - Sikder & Sikder (2004) J. Hazard. Mater. 112, 1-15 (TAGN)
    - Larsson & Wingborg (2011) Green Propellants Based on ADN, InTech
    """
    total = sum(c.get("mass_fraction", 0) for c in components)
    if total <= 0:
        total = 1.0

    oxidiser_frac = sum(
        c.get("mass_fraction", 0) / total
        for c in components
        if c.get("role", "").lower() in ("oxidiser", "oxidizer")
    )
    metal_frac = sum(
        c.get("mass_fraction", 0) / total
        for c in components
        if c.get("component", "").lower() in (
            "aluminum", "aluminium", "al", "magnesium", "mg", "boron", "b"
        )
    )

    # Use the same class-detection logic as the validator so the heuristic
    # branch selection is always consistent with reference-bounds validation.
    detected = _detect_propellant_class(components, propellant_class)

    if detected == "double_base":
        ng_frac = sum(
            c.get("mass_fraction", 0) / total
            for c in components
            if "nitroglycer" in c.get("component", "").lower()
            or c.get("component", "").lower() in ("ng", "nitroglycerin", "nitroglycerine")
        )
        base_isp = 215.0 + ng_frac * 40.0
        # c_star is kept independent of Isp so it remains responsive across
        # the full NC→NG composition range (the derived formula base_isp*k
        # saturated at the cap for ng_frac > ~0.16).
        # Range: 1320 s (pure NC) → 1480 s (pure NG); cap matches ref upper bound.
        c_star   = 1320.0 + ng_frac * 160.0
        t_flame  = 2200.0 + ng_frac * 800.0
        density  = 1.62 + ng_frac * 0.05
        isp_cap, cstar_cap, t_cap = 255.0, 1540.0, 2700.0

    elif detected == "rdx_based":
        # Midpoints: Isp 272 s, c* 1650 m/s, T 3300 K  (bounds [255,290] etc.)
        base_isp = 265.0 + metal_frac * 12.0
        c_star   = 1620.0 + metal_frac * 60.0
        t_flame  = 3250.0 + metal_frac * 200.0
        density  = 1.50 + metal_frac * 0.35
        isp_cap, cstar_cap, t_cap = 290.0, 1750.0, 3500.0

    elif detected == "hmx_based":
        # Midpoints: Isp 277 s, c* 1680 m/s, T 3400 K  (bounds [260,295] etc.)
        base_isp = 270.0 + metal_frac * 12.0
        c_star   = 1650.0 + metal_frac * 60.0
        t_flame  = 3350.0 + metal_frac * 200.0
        density  = 1.55 + metal_frac * 0.35
        isp_cap, cstar_cap, t_cap = 295.0, 1780.0, 3600.0

    elif detected == "adn_based":
        # Midpoints: Isp 272 s, c* 1600 m/s, T 3000 K  (bounds [255,290] etc.)
        base_isp = 265.0 + metal_frac * 10.0
        c_star   = 1570.0 + metal_frac * 50.0
        t_flame  = 2950.0 + metal_frac * 200.0
        density  = 1.45 + metal_frac * 0.35
        isp_cap, cstar_cap, t_cap = 290.0, 1700.0, 3300.0

    elif detected == "cl20_based":
        # Midpoints: Isp 297 s, c* 1825 m/s, T 3750 K  (bounds [275,320] etc.)
        base_isp = 290.0 + metal_frac * 10.0
        c_star   = 1800.0 + metal_frac * 50.0
        t_flame  = 3700.0 + metal_frac * 250.0
        density  = 1.65 + metal_frac * 0.30
        isp_cap, cstar_cap, t_cap = 320.0, 1950.0, 4200.0

    elif detected == "tagn_based":
        # Midpoints: Isp 240 s, c* 1400 m/s, T 2600 K  (bounds [215,265] etc.)
        base_isp = 233.0 + metal_frac * 10.0
        c_star   = 1370.0 + metal_frac * 50.0
        t_flame  = 2500.0 + metal_frac * 200.0
        density  = 1.35 + metal_frac * 0.35
        isp_cap, cstar_cap, t_cap = 265.0, 1550.0, 3000.0

    elif detected == "advanced_energetic":
        # GAP/CL-20: energetic binder + nitramine filler; highest-energy branch.
        base_isp = 292.0 + metal_frac * 12.0
        c_star   = 1780.0 + metal_frac * 60.0
        t_flame  = 3550.0 + metal_frac * 250.0
        density  = 1.68 + metal_frac * 0.30
        isp_cap, cstar_cap, t_cap = 325.0, 1980.0, 4300.0

    elif detected == "pbx_type":
        # RDX/HMX in polymer binder at PBX-typical high solids loading (>85%).
        base_isp = 268.0 + metal_frac * 12.0
        c_star   = 1650.0 + metal_frac * 55.0
        t_flame  = 3300.0 + metal_frac * 200.0
        density  = 1.62 + metal_frac * 0.30
        isp_cap, cstar_cap, t_cap = 300.0, 1820.0, 3800.0

    elif detected == "lova":
        # RDX/NC or RDX/GAP low-vulnerability formulation; energy similar to
        # double-base but with a flatter metal-fuel response (LOVA charges
        # rarely carry significant metal loading).
        base_isp = 230.0 + metal_frac * 15.0
        c_star   = 1380.0 + metal_frac * 70.0
        t_flame  = 2500.0 + metal_frac * 250.0
        density  = 1.55 + metal_frac * 0.25
        isp_cap, cstar_cap, t_cap = 270.0, 1600.0, 3100.0

    elif detected == "triple_base":
        # NC/NG/NQ: nitroguanidine dilutes flame temperature vs. double-base.
        nq_frac = sum(
            c.get("mass_fraction", 0) / total
            for c in components
            if "nitroguanidine" in c.get("component", "").lower()
            or c.get("component", "").lower() in ("nq",)
        )
        base_isp = 195.0 + (0.20 - min(nq_frac, 0.20)) * 100.0
        c_star   = 1180.0 + (0.20 - min(nq_frac, 0.20)) * 500.0
        t_flame  = 2150.0 + (0.20 - min(nq_frac, 0.20)) * 1500.0
        density  = 1.60
        isp_cap, cstar_cap, t_cap = 240.0, 1450.0, 2900.0

    elif detected == "an_based":
        # AN/HTPB: halogen-free but low burn enthalpy vs. AP-composites.
        base_isp = 182.0 + metal_frac * 25.0
        c_star   = 1060.0 + metal_frac * 120.0
        t_flame  = 1650.0 + metal_frac * 300.0
        density  = 1.35 + metal_frac * 0.35
        isp_cap, cstar_cap, t_cap = 230.0, 1350.0, 2300.0

    elif detected == "tatb_based":
        # TATB main charge, small polymer binder fraction; thermally stable
        # nitroaromatic — energy density between double-base and RDX-based.
        base_isp = 233.0 + metal_frac * 10.0
        c_star   = 1470.0 + metal_frac * 45.0
        t_flame  = 2950.0 + metal_frac * 150.0
        density  = 1.80 + metal_frac * 0.20
        isp_cap, cstar_cap, t_cap = 270.0, 1650.0, 3400.0

    elif detected in _NON_GAS_GENERATING_CLASSES:
        # Black Powder / melt-cast HE: not gas-generating rocket propellants.
        # Isp/c* are not physically meaningful; handled specially by the
        # caller (compute_thermochemistry) which reports them as unavailable.
        density = 1.85 if detected == "black_powder" else 1.72
        return {
            "Isp_s": None,
            "c_star_m_s": None,
            "T_flame_K": round(
                (_REFERENCE_BOUNDS[detected]["T_flame_K"][0]
                 + _REFERENCE_BOUNDS[detected]["T_flame_K"][1]) / 2.0, 0
            ),
            "density_g_cm3": round(density, 3),
            "provenance": "stub_heuristic",
            "not_applicable": True,
            "note": (
                f"{detected.replace('_', ' ').title()} is not a gas-generating rocket "
                "propellant — Isp and c* are not applicable for this class."
            ),
        }

    else:
        # composite or unrecognised — conservative AP/HTPB fallback
        base_isp = 240.0 + oxidiser_frac * 20.0 + metal_frac * 30.0
        c_star   = base_isp * 0.85 * 9.81 / 1.2
        t_flame  = 2800.0 + metal_frac * 400.0
        density  = 1.70 + metal_frac * 0.40
        isp_cap, cstar_cap, t_cap = 285.0, 1650.0, 3600.0

    return {
        "Isp_s":        round(min(base_isp, isp_cap), 1),
        "c_star_m_s":   round(min(c_star, cstar_cap), 1),
        "T_flame_K":    round(min(t_flame, t_cap), 0),
        "density_g_cm3": round(density, 3),
        "provenance": "stub_heuristic",
        "note": (
            "Physics stub: RocketCEA unavailable. "
            "Values are order-of-magnitude estimates derived from component-class heuristics. "
            "Validate with CEA or Cheetah before use."
        ),
    }


def compute_thermochemistry(
    components: list[dict[str, Any]],
    propellant_class: str = "composite",
    chamber_pressure_mpa: float = 7.0,
    extra_aliases: dict[str, str] | None = None,
) -> dict[str, Any]:
    """
    Compute thermochemical properties for a propellant formulation.

    Tries RocketCEA first (monopropellant card approach for solid propellants).
    Falls back to heuristic stub on any exception.

    Args:
        components: list of {"component": str, "role": str, "mass_fraction": float}
        propellant_class: "composite" | "double_base" | ...
        chamber_pressure_mpa: chamber pressure in MPa

    Returns:
        dict with Isp_s, c_star_m_s, T_flame_K, density_g_cm3, provenance, [note]
    """
    _detected_early = _detect_propellant_class(components, propellant_class)
    if _detected_early in _NON_GAS_GENERATING_CLASSES:
        # Black Powder / melt-cast HE are not gas-generating rocket propellants;
        # skip RocketCEA entirely rather than risk a spurious Isp/c* number from
        # a coincidental card match, and report those fields as not applicable.
        stub = _heuristic_stub(components, propellant_class, chamber_pressure_mpa)
        stub["detected_propellant_class"] = _detected_early
        return stub

    try:
        from rocketcea.cea_obj import add_new_propellant
        from rocketcea.cea_obj_w_units import CEA_Obj

        propellant_cards: list[tuple[str, float]] = []
        for comp in components:
            cea_alias = _map_component(comp.get("component", ""), extra_aliases)
            if cea_alias and cea_alias in _CEA_CARD_DATA:
                frac = float(comp.get("mass_fraction", 0))
                if frac > 0:
                    propellant_cards.append((cea_alias, frac))

        if len(propellant_cards) < 2:
            raise ValueError("Insufficient mappable components for CEA card")

        card_str = _build_cea_prop_card(propellant_cards)
        if not card_str.strip():
            raise ValueError("Empty CEA card string; no recognized components")

        prop_name = _prop_name_from_cards(propellant_cards)
        add_new_propellant(prop_name, card_str)

        c = CEA_Obj(
            propName=prop_name,
            pressure_units="MPa",
            isp_units="sec",
            cstar_units="m/s",
            temperature_units="K",
        )

        Pc = chamber_pressure_mpa
        isp_vac = c.get_Isp(Pc=Pc, MR=1.0, eps=40.0)
        c_star = c.get_Cstar(Pc=Pc, MR=1.0)
        t_comb = c.get_Tcomb(Pc=Pc, MR=1.0)

        if isp_vac <= 0.0:
            raise ValueError(
                f"CEA returned zero Isp for propellant {prop_name!r}; card may be invalid"
            )

        density = _estimate_density(components)

        raw = {
            "Isp_s": round(float(isp_vac), 1),
            "c_star_m_s": round(float(c_star), 1),
            "T_flame_K": round(float(t_comb), 0),
            "density_g_cm3": round(density, 3),
            "provenance": "rocketcea",
            "chamber_pressure_mpa": Pc,
        }
        result = _validate_cea_outputs(raw, components, propellant_class)
        detected = _detect_propellant_class(components, propellant_class)
        if detected is not None:
            result = dict(result)
            result["detected_propellant_class"] = detected
        return result

    except Exception as exc:
        logger.warning("RocketCEA failed (%s); using heuristic stub", exc)
        stub = _heuristic_stub(components, propellant_class, chamber_pressure_mpa)
        result = _validate_cea_outputs(stub, components, propellant_class)
        detected = _detect_propellant_class(components, propellant_class)
        if detected is not None:
            result = dict(result)
            result["detected_propellant_class"] = detected
        return result


_OF_SWEEP_RANGES: dict[str, tuple[float, float]] = {
    "composite":     (1.5, 5.0),
    "rdx_based":     (0.5, 3.0),
    "hmx_based":     (0.5, 3.0),
    "adn_based":     (0.3, 2.5),
    "green_monoprop": (0.3, 2.5),
    "double_base":   (1.0, 4.0),
}
_OF_SWEEP_DEFAULT: tuple[float, float] = (1.0, 4.0)


def compute_isp_of_sweep(
    components: list[dict[str, Any]],
    propellant_class: str = "composite",
    chamber_pressure_mpa: float = 7.0,
    of_min: float | None = None,
    of_max: float | None = None,
    steps: int = 31,
) -> dict[str, Any]:
    """
    Sweep O/F (oxidiser-to-fuel) mass ratio and compute Isp at each point via CEA.

    Keeps the relative mass fractions of non-oxidiser components fixed while
    scaling the oxidiser fraction across the sweep range.

    The sweep range is automatically selected based on propellant_class:
    - composite      (AP-based):          1.5 – 5.0
    - rdx_based      (RDX/cyclonite):     0.5 – 3.0
    - hmx_based      (HMX/octogen):       0.5 – 3.0
    - adn_based      (ADN):               0.3 – 2.5
    - green_monoprop (TAGN/BNCP):         0.3 – 2.5
    - double_base    (NC/NG):             returns a descriptive note without sweeping

    Explicit of_min / of_max values override the automatic selection.

    Args:
        components: same list as compute_thermochemistry
        propellant_class: propellant class string
        chamber_pressure_mpa: chamber pressure (MPa)
        of_min: minimum O/F ratio (None → auto-selected from propellant class)
        of_max: maximum O/F ratio (None → auto-selected from propellant class)
        steps: number of evenly-spaced sweep points (default 31 → 0.1 steps)

    Returns:
        dict with:
          - "curve": list of {"of_ratio": float, "isp_s": float}
          - "current_of": float | None
          - "optimal_of": float | None
          - "optimal_isp_s": float | None
          - "provenance": str ("rocketcea" or "unavailable")
          - "of_range": [float, float]  actual sweep range used
    """
    detected_class = _detect_propellant_class(components, propellant_class)

    if detected_class == "double_base":
        return {
            "curve": [],
            "current_of": None,
            "optimal_of": None,
            "optimal_isp_s": None,
            "provenance": "unavailable",
            "propellant_class": "double_base",
            "note": (
                "O/F sweep is not applicable for double-base (NC/NG) propellants: "
                "these formulations contain their own oxidiser and fuel within the same "
                "molecule and do not have a meaningful external oxidiser-to-fuel ratio."
            ),
        }

    if of_min is None or of_max is None:
        auto_min, auto_max = _OF_SWEEP_RANGES.get(detected_class or "", _OF_SWEEP_DEFAULT)
        of_min = of_min if of_min is not None else auto_min
        of_max = of_max if of_max is not None else auto_max

    total = sum(float(c.get("mass_fraction", 0)) for c in components)
    if total <= 0:
        total = 1.0

    oxidiser_components = [
        c for c in components
        if c.get("role", "").lower() in ("oxidiser", "oxidizer")
    ]
    non_ox_components = [
        c for c in components
        if c.get("role", "").lower() not in ("oxidiser", "oxidizer")
    ]

    ox_frac_total = sum(float(c.get("mass_fraction", 0)) for c in oxidiser_components) / total
    non_ox_frac_total = 1.0 - ox_frac_total

    if ox_frac_total <= 0 or non_ox_frac_total <= 0:
        return {
            "curve": [],
            "current_of": None,
            "optimal_of": None,
            "optimal_isp_s": None,
            "provenance": "unavailable",
            "propellant_class": detected_class,
            "of_range": [of_min, of_max],
            "note": "Cannot sweep O/F: formulation has no identifiable oxidiser or fuel components.",
        }

    current_of = ox_frac_total / non_ox_frac_total

    try:
        from rocketcea.cea_obj import add_new_propellant
        from rocketcea.cea_obj_w_units import CEA_Obj

        non_ox_aliases: list[tuple[str, float]] = []
        for comp in non_ox_components:
            alias = _map_component(comp.get("component", ""), extra_aliases)
            if alias and alias in _CEA_CARD_DATA:
                frac = float(comp.get("mass_fraction", 0))
                if frac > 0:
                    non_ox_aliases.append((alias, frac))

        ox_aliases: list[tuple[str, float]] = []
        for comp in oxidiser_components:
            alias = _map_component(comp.get("component", ""), extra_aliases)
            if alias and alias in _CEA_CARD_DATA:
                frac = float(comp.get("mass_fraction", 0))
                if frac > 0:
                    ox_aliases.append((alias, frac))

        if not ox_aliases or not non_ox_aliases:
            return {
                "curve": [],
                "current_of": round(current_of, 3),
                "optimal_of": None,
                "optimal_isp_s": None,
                "provenance": "unavailable",
                "propellant_class": detected_class,
                "of_range": [of_min, of_max],
                "note": "Insufficient CEA-mappable oxidiser or fuel components for O/F sweep.",
            }

        Pc = chamber_pressure_mpa
        curve: list[dict[str, float]] = []

        for i in range(steps):
            of = of_min + i * (of_max - of_min) / max(steps - 1, 1)
            ox_new = of / (1.0 + of)
            non_ox_new = 1.0 / (1.0 + of)

            non_ox_total_raw = sum(f for _, f in non_ox_aliases)
            ox_total_raw = sum(f for _, f in ox_aliases)

            prop_cards: list[tuple[str, float]] = []
            for alias, frac in non_ox_aliases:
                prop_cards.append((alias, frac / non_ox_total_raw * non_ox_new))
            for alias, frac in ox_aliases:
                prop_cards.append((alias, frac / ox_total_raw * ox_new))

            card_str = _build_cea_prop_card(prop_cards)
            if not card_str.strip():
                continue

            prop_name = _prop_name_from_cards(prop_cards)
            add_new_propellant(prop_name, card_str)

            c = CEA_Obj(
                propName=prop_name,
                pressure_units="MPa",
                isp_units="sec",
                cstar_units="m/s",
                temperature_units="K",
            )

            isp_vac = c.get_Isp(Pc=Pc, MR=1.0, eps=40.0)
            if isp_vac > 0:
                curve.append({"of_ratio": round(of, 2), "isp_s": round(float(isp_vac), 1)})

        if not curve:
            return {
                "curve": [],
                "current_of": round(current_of, 3),
                "optimal_of": None,
                "optimal_isp_s": None,
                "provenance": "unavailable",
                "propellant_class": detected_class,
                "of_range": [of_min, of_max],
                "note": "CEA returned no valid Isp values across the O/F sweep range.",
            }

        best = max(curve, key=lambda p: p["isp_s"])
        return {
            "curve": curve,
            "current_of": round(current_of, 3),
            "optimal_of": best["of_ratio"],
            "optimal_isp_s": best["isp_s"],
            "provenance": "rocketcea",
            "propellant_class": detected_class,
            "of_range": [of_min, of_max],
        }

    except Exception as exc:
        logger.warning("Isp O/F sweep failed (%s); returning empty curve", exc)
        return {
            "curve": [],
            "current_of": round(current_of, 3) if ox_frac_total > 0 and non_ox_frac_total > 0 else None,
            "optimal_of": None,
            "optimal_isp_s": None,
            "provenance": "unavailable",
            "propellant_class": detected_class,
            "of_range": [of_min, of_max],
            "note": f"CEA sweep unavailable: {exc}",
        }


def _estimate_density(components: list[dict[str, Any]]) -> float:
    """
    Rule-of-mixtures density estimate (g/cm³).

    Component densities from standard references:
    Perry's Chemical Engineers Handbook and NIST CCCBDB.
    """
    # Keys are lowercase bare compound names (no qualifiers).
    # Sources: Perry's Chemical Engineers Handbook, NIST, McCrone Atlas,
    # Kubota (2015), Sutton & Biblarz (2016).
    DENSITIES: dict[str, float] = {
        "ammonium perchlorate": 1.95,
        "ap": 1.95,
        "htpb": 0.93,
        "hydroxyl-terminated polybutadiene": 0.93,
        "aluminum": 2.70,
        "aluminium": 2.70,
        "al": 2.70,
        "nitrocellulose": 1.67,
        "nc": 1.67,
        "nitroglycerin": 1.593,
        "nitroglycerine": 1.593,
        "ng": 1.593,
        "rdx": 1.82,
        "hmx": 1.91,
        "dibutyl phthalate": 1.047,
        "dbp": 1.047,
        "dioctyl adipate": 0.924,
        "doa": 0.924,
        "diphenylamine": 1.158,
        "dpa": 1.158,
        "magnesium": 1.738,
        "mg": 1.738,
        "boron": 2.34,
        "b": 2.34,
        "boron carbide": 2.52,
        "b4c": 2.52,
        "boron nitride": 2.10,
        "bn": 2.10,
        "potassium nitrate": 2.11,
        "kno3": 2.11,
        # Advanced energetic binders
        "gap": 1.30,
        "glycidyl azide polymer": 1.30,
        "poly(glycidyl azide)": 1.30,
        "poly glycidyl azide": 1.30,
        # Nitrate-ester plasticizers
        "tmetn": 1.47,
        "trimethylolethane trinitrate": 1.47,
        "trimethylol ethane trinitrate": 1.47,
        "bttn": 1.52,
        "1,2,4-butanetriol trinitrate": 1.52,
        "butanetriol trinitrate": 1.52,
        # High-energy fillers
        "dina": 1.49,
        "diethylnitramine dinitrate": 1.49,
        "dioxyethylnitramine dinitrate": 1.49,
        "cl-20": 2.04,
        "cl20": 2.04,
        "hniw": 2.04,
        "hexanitrohexaazaisowurtzitane": 2.04,
        "epsilon-cl-20": 2.04,
        # Oxidizer salts
        "tagn": 1.565,
        "triaminoguanidine nitrate": 1.565,
        "triaminoguanidinium nitrate": 1.565,
        "ammonium nitrate": 1.725,
        "an": 1.725,
        # MTV igniter components
        "ptfe": 2.20,
        "polytetrafluoroethylene": 2.20,
        "teflon": 2.20,
        "viton": 1.82,
        "fkm": 1.82,
        "fluoroelastomer": 1.82,
        # Common propellant binders and plasticizers
        "pban": 1.00,
        "polybutadiene acrylic acid acrylonitrile": 1.00,
        "htpe": 0.93,
        "htpb r45": 0.93,
        "ctpb": 0.92,
        "carboxy-terminated polybutadiene": 0.92,
        "pbaa": 0.93,
        "isodecyl pelargonate": 0.916,
        "idp": 0.916,
        "diisononyl adipate": 0.924,
        "dina plasticizer": 0.935,
        "wax": 0.90,
        "paraffin wax": 0.90,
        "carnauba wax": 0.99,
        # Energetic fillers and oxidizers
        "nitroguanidine": 1.78,
        "nq": 1.78,
        "petn": 1.77,
        "pentaerythritol tetranitrate": 1.77,
        "tnt": 1.654,
        "2,4,6-trinitrotoluene": 1.654,
        "tetryl": 1.73,
        "adn": 1.81,
        "ammonium dinitramide": 1.81,
        # Burn-rate catalysts and stabilizers
        "iron oxide": 5.24,
        "fe2o3": 5.24,
        "ferric oxide": 5.24,
        "copper chromite": 4.39,
        "copper oxide": 6.00,
        "cuo": 6.00,
        "lead stearate": 1.10,
        # Carbon / graphite
        "graphite": 2.09,
        "carbon": 2.09,
        "carbon black": 1.80,
    }

    def _lookup_density(name: str) -> float | None:
        """
        Resolve a component name to a density entry, applying the same
        paren-qualifier fallback pattern as _map_component().

        Lookup order:
          1. Exact lowercased match.
          2. Text before the trailing "(...)" qualifier.
          3. Text inside the trailing "(...)" qualifier.
          4. Form-descriptor suffix stripped (e.g. "powder", "flakes").
          Each of 2–4 is also tried after stripping a form-descriptor suffix.

        Returns None when no entry is found (caller applies the 1.5 g/cm³
        generic fallback so that missing entries are explicit, not silent).
        """
        key = name.lower().strip()
        hit = DENSITIES.get(key)
        if hit is not None:
            return hit

        # Build candidate list from paren-qualifier decomposition
        candidates: list[str] = []
        m = _PAREN_QUALIFIER_RE.match(name.strip())
        if m:
            candidates.append(m.group("before"))
            candidates.append(m.group("inside"))

        for candidate in candidates:
            candidate = candidate.strip().strip(",").strip()
            if not candidate:
                continue
            hit = DENSITIES.get(candidate.lower())
            if hit is not None:
                return hit
            stripped = _strip_form_qualifier(candidate)
            if stripped is not None:
                hit = DENSITIES.get(stripped.lower())
                if hit is not None:
                    return hit

        # Final pass: strip a form-descriptor suffix from the original name
        stripped = _strip_form_qualifier(name.strip())
        if stripped is not None:
            hit = DENSITIES.get(stripped.lower())
            if hit is not None:
                return hit

        return None

    total_frac = 0.0
    weighted_inv = 0.0
    for comp in components:
        name = str(comp.get("component") or "")
        frac = float(comp.get("mass_fraction") or 0)
        rho = _lookup_density(name) if name else None
        if rho is None:
            rho = 1.5   # generic fallback — explicit, not silent
        total_frac += frac
        weighted_inv += frac / rho

    if weighted_inv <= 0:
        return 1.70
    return total_frac / weighted_inv


# ─────────────────────────────────────────────────────────────────────────────
# Full CEA-parity station properties  (NASA RP-1311 equivalent)
# Gordon & McBride (1994). Sutton & Biblarz (2016). RPE 9th ed.
# ─────────────────────────────────────────────────────────────────────────────

import math as _math


def _parse_cea_full_output(raw: str) -> dict[str, Any]:
    """
    Extract H, U, G, S, (dLV/dLP)t, (dLV/dLT)p, and mole fractions
    from the raw text returned by cea.get_full_cea_output().

    All energy quantities are in kJ/kg; entropy in kJ/(kg·K).
    Returns a dict with keys: h_c, h_t, h_e, u_c … s_e, dlnV_dlnP_c …
    dlnV_dlnT_e, mole_fractions {species: float}.
    """
    out: dict[str, Any] = {}
    # Number regex: handles  -1234.5  -29706.  0.31929  1.23E+04
    _num = r"([-+]?\d+\.?\d*(?:[Ee][+-]?\d+)?)"
    _sep = r"[ \t]+"

    def _parse_row(label: str):
        pat = _re.escape(label) + _sep + _num + _sep + _num + _sep + _num
        m = _re.search(pat, raw)
        if m:
            try:
                return float(m.group(1)), float(m.group(2)), float(m.group(3))
            except ValueError:
                pass
        return None, None, None

    h_c, h_t, h_e = _parse_row("H, KJ/KG")
    out.update({"h_c": h_c, "h_t": h_t, "h_e": h_e})

    u_c, u_t, u_e = _parse_row("U, KJ/KG")
    out.update({"u_c": u_c, "u_t": u_t, "u_e": u_e})

    g_c, g_t, g_e = _parse_row("G, KJ/KG")
    out.update({"g_c": g_c, "g_t": g_t, "g_e": g_e})

    # CEA prints: "S, KJ/(KG)(K)"
    s_c, s_t, s_e = _parse_row("S, KJ/(KG)(K)")
    out.update({"s_c": s_c, "s_t": s_t, "s_e": s_e})

    dp_c, dp_t, dp_e = _parse_row("(dLV/dLP)t")
    out.update({"dlnV_dlnP_c": dp_c, "dlnV_dlnP_t": dp_t, "dlnV_dlnP_e": dp_e})

    dt_c, dt_t, dt_e = _parse_row("(dLV/dLT)p")
    out.update({"dlnV_dlnT_c": dt_c, "dlnV_dlnT_t": dt_t, "dlnV_dlnT_e": dt_e})

    # Mole fractions section — CEA outputs three columns: chamber, throat, exit
    mf_c: dict[str, float] = {}
    mf_t: dict[str, float] = {}
    mf_e: dict[str, float] = {}
    # Species that CEA converged but below the display threshold (0 < y ≤ 1e-7)
    # These form the "excluded" species list for the product table footnote.
    cea_excluded_chamber: list[str] = []

    mf_m = _re.search(r"MOLE FRACTIONS(.*?)(?:\n\n|\Z)", raw, _re.DOTALL | _re.IGNORECASE)
    if mf_m:
        for line in mf_m.group(1).splitlines():
            parts = line.split()
            if not parts:
                continue
            species = parts[0].lstrip("*")
            if not species or len(species) > 14:
                continue
            vals: list[float] = []
            for p in parts[1:]:
                try:
                    vals.append(float(p))
                except ValueError:
                    break
            if len(vals) == 3:
                if vals[0] > 1e-7:
                    mf_c[species] = vals[0]
                elif vals[0] > 0:
                    cea_excluded_chamber.append(species)
                if vals[1] > 1e-7:
                    mf_t[species] = vals[1]
                if vals[2] > 1e-7:
                    mf_e[species] = vals[2]
            elif len(vals) == 1:
                if vals[0] > 1e-7:
                    mf_c[species] = mf_t[species] = mf_e[species] = vals[0]
                elif vals[0] > 0:
                    cea_excluded_chamber.append(species)

    def _top15(d: dict[str, float]) -> dict[str, float]:
        return dict(sorted(d.items(), key=lambda x: -x[1])[:15])

    # mole_fractions stays exit-plane for backward compatibility
    out["mole_fractions"]               = _top15(mf_e)
    out["mole_fractions_chamber"]       = _top15(mf_c)
    out["mole_fractions_throat"]        = _top15(mf_t)
    out["mole_fractions_exit"]          = _top15(mf_e)
    # Full (uncapped) chamber fractions — used for product distribution table
    out["mole_fractions_chamber_full"]  = dict(sorted(mf_c.items(), key=lambda x: -x[1]))
    # Species that appeared in CEA output but below display threshold (0 < y ≤ 1e-7)
    out["cea_excluded_species"]         = cea_excluded_chamber
    return out


def _isentropic_fallback_stations(
    components: list[dict[str, Any]],
    propellant_class: str,
    chamber_pressure_mpa: float,
    expansion_ratio: float,
    case_name: str,
) -> dict[str, Any]:
    """
    Isentropic nozzle estimate used when RocketCEA station calls fail.
    Uses compute_thermochemistry() for Tc/c*/Isp then applies isentropic
    relations across the nozzle to get throat and exit conditions.
    """
    tc    = compute_thermochemistry(components, propellant_class, chamber_pressure_mpa)
    Tc    = float(tc.get("T_flame_K",  3000.0))
    Pc    = chamber_pressure_mpa
    Cstar = float(tc.get("c_star_m_s", 1500.0))
    Isp_v = float(tc.get("Isp_s",      270.0))
    gam   = 1.20
    Mw    = 25.0        # g/mol (typical)
    Ru    = 8314.46     # J/(kmol·K)
    R     = Ru / Mw     # J/(kg·K)
    g0    = 9.80665

    Tt = Tc * 2.0 / (gam + 1.0)
    Pt = Pc * (2.0 / (gam + 1.0)) ** (gam / (gam - 1.0))

    # Exit Mach from area ratio — Newton-Raphson
    def _ar(M, g):
        return (1.0 / M) * ((2.0 / (g + 1.0)) * (1.0 + (g - 1.0) / 2.0 * M ** 2)) ** ((g + 1.0) / (2.0 * (g - 1.0)))

    Me = 3.0
    for _ in range(80):
        f  = _ar(Me, gam) - expansion_ratio
        dM = 1e-3 * Me
        df = (_ar(Me + dM, gam) - _ar(Me - dM, gam)) / (2.0 * dM)
        if abs(df) < 1e-14:
            break
        Me = max(1.001, Me - f / df)

    Pe = Pc * (1.0 + (gam - 1.0) / 2.0 * Me ** 2) ** (-gam / (gam - 1.0))
    Te = Tc / (1.0 + (gam - 1.0) / 2.0 * Me ** 2)

    rho_c = (Pc * 1e6) / (R * Tc)
    rho_t = (Pt * 1e6) / (R * Tt)
    rho_e = (Pe * 1e6) / (R * Te)
    a_c   = _math.sqrt(gam * R * Tc)
    a_t   = _math.sqrt(gam * R * Tt)
    a_e   = _math.sqrt(gam * R * Te)
    Cp    = gam * R / (gam - 1.0) / 1000.0
    CF_v  = Isp_v * g0 / Cstar if Cstar > 0 else None

    def _stn(P, T, rho, a, mach):
        return {
            "P_MPa": round(P, 4), "T_K": round(T, 1),
            "rho_kg_m3": round(rho, 3),
            "MW": round(Mw, 2), "Cp_kJ_kgK": round(Cp, 4),
            "gamma": round(gam, 4),
            "sonic_vel_m_s": round(a, 1),
            "mach": round(mach, 4),
        }

    return {
        "chamber":   _stn(Pc, Tc, rho_c, a_c, 0.0),
        "throat":    _stn(Pt, Tt, rho_t, a_t, 1.0),
        "exit":      _stn(Pe, Te, rho_e, a_e, Me),
        "performance": {
            "c_star_m_s":      round(Cstar, 1),
            "CF_vac":          round(CF_v, 4) if CF_v is not None else None,
            "Isp_vac_s":       round(Isp_v, 1),
            "ve_vac_m_s":      round(Isp_v * g0, 1),
            "Pc_over_Pe":      round(Pc / Pe, 3),
            "expansion_ratio": expansion_ratio,
        },
        "mole_fractions": {},
        "case_name":       case_name,
        "expansion_ratio": expansion_ratio,
        "provenance":      "isentropic_estimate",
        "note": "RocketCEA unavailable; isentropic flow relations applied (γ=1.20, MW=25 assumed).",
    }


def compute_nozzle_stations(
    components: list[dict[str, Any]],
    propellant_class: str = "composite",
    chamber_pressure_mpa: float = 7.0,
    expansion_ratio: float = 10.0,
    case_name: str = "MJ-Engine",
) -> dict[str, Any]:
    """
    Compute full CEA-equivalent thermodynamic state at chamber, throat, and exit.

    Mirrors the NASA CEA rocket output columns (CHAMBER / THROAT / EXIT) for:
      P, T, ρ — pressure, temperature, density
      h, u, g, s — enthalpy, internal energy, Gibbs energy, entropy (kJ/kg)
      MW, Cp, γ (GAMMAs) — molecular weight, heat capacity, isentropic exponent
      Sonic velocity (m/s), Mach number
      μ (Pa·s), k (W/m·K), Prandtl number — transport properties
      (∂lnV/∂lnP)_T and (∂lnV/∂lnT)_P — non-ideal corrections
      Mole fractions of combustion products (top 15 species)
    Performance parameters:
      c* (m/s), C_F (vacuum and sea-level)
      Isp_vac (s), Isp_SL (s), exhaust velocity ve (m/s)
      Pc/Pe pressure ratio, expansion ratio ε = Ae/At

    Falls back to isentropic-flow estimate if RocketCEA fails.

    References:
      Gordon & McBride (1994). NASA RP-1311.
      Sutton & Biblarz (2016). Rocket Propulsion Elements (9th ed.). Wiley.
    """
    try:
        from rocketcea.cea_obj import add_new_propellant
        from rocketcea.cea_obj_w_units import CEA_Obj

        propellant_cards: list[tuple[str, float]] = []
        for comp in components:
            cea_alias = _map_component(comp.get("component", ""))
            if cea_alias and cea_alias in _CEA_CARD_DATA:
                frac = float(comp.get("mass_fraction", 0))
                if frac > 0:
                    propellant_cards.append((cea_alias, frac))

        if len(propellant_cards) < 2:
            raise ValueError("Insufficient CEA-mappable components for station analysis")

        card_str = _build_cea_prop_card(propellant_cards)
        if not card_str.strip():
            raise ValueError("Empty CEA card")

        prop_name = _prop_name_from_cards(propellant_cards)
        add_new_propellant(prop_name, card_str)

        c = CEA_Obj(
            propName=prop_name,
            pressure_units="MPa",
            isp_units="sec",
            cstar_units="m/s",
            temperature_units="K",
            sonic_velocity_units="m/s",
            density_units="kg/m^3",
        )

        Pc  = chamber_pressure_mpa
        eps = expansion_ratio
        MR  = 1.0
        g0  = 9.80665
        Ru  = 8314.46

        # ── 1. MW + isentropic exponent ───────────────────────────────────────
        Isp_vac, Cstar, Tc, Mw_c, gam_c = c.get_IvacCstrTc_ChmMwGam(Pc=Pc, MR=MR, eps=eps)
        _, _, _, Mw_t, gam_t             = c.get_IvacCstrTc_ThtMwGam(Pc=Pc, MR=MR, eps=eps)
        _, _, _, Mw_e, gam_e             = c.get_IvacCstrTc_exitMwGam(Pc=Pc, MR=MR, eps=eps, frozen=0)
        Isp_vac = float(Isp_vac); Cstar = float(Cstar); Tc = float(Tc)
        Mw_c  = float(Mw_c);  gam_c = float(gam_c)
        Mw_t  = float(Mw_t);  gam_t = float(gam_t)
        Mw_e  = float(Mw_e);  gam_e = float(gam_e)
        R_c = Ru / Mw_c;  R_t = Ru / Mw_t;  R_e = Ru / Mw_e

        # ── 2. Densities (kg/m³) ──────────────────────────────────────────────
        rho_c = rho_t = rho_e = None
        try:
            d = c.get_Densities(Pc=Pc, MR=MR, eps=eps)
            rho_c, rho_t, rho_e = float(d[0]), float(d[1]), float(d[2])
        except Exception as _e:
            logger.debug("get_Densities failed: %s", _e)

        # ── 3. Sonic velocities (m/s) ─────────────────────────────────────────
        a_c = a_t = a_e = None
        try:
            sv = c.get_SonicVelocities(Pc=Pc, MR=MR, eps=eps, frozen=0)
            a_c, a_t, a_e = float(sv[0]), float(sv[1]), float(sv[2])
        except Exception as _e:
            logger.debug("get_SonicVelocities failed: %s", _e)

        # ── 4. Exit Mach and pressure ─────────────────────────────────────────
        Me = Pe = Pc_over_Pe = None
        try:
            Me = float(c.get_MachNumber(Pc=Pc, MR=MR, eps=eps))
        except Exception:
            pass
        try:
            Pc_over_Pe = float(c.get_PcOvPe(Pc=Pc, MR=MR, eps=eps))
            Pe = Pc / Pc_over_Pe
        except Exception:
            pass

        # ── 5. Throat and exit state (isentropic from chamber) ────────────────
        Tt = Tc * 2.0 / (gam_c + 1.0)
        Pt = Pc * (2.0 / (gam_c + 1.0)) ** (gam_c / (gam_c - 1.0))
        Te = Tc * (Pe / Pc) ** ((gam_c - 1.0) / gam_c) if Pe is not None else None

        # ── 6. Ideal-gas fallbacks for density ────────────────────────────────
        if rho_c is None: rho_c = (Pc * 1e6) / (R_c * Tc)
        if rho_t is None: rho_t = (Pt * 1e6) / (R_t * Tt)
        if rho_e is None and Pe is not None and Te is not None:
            rho_e = (Pe * 1e6) / (R_e * Te)

        # ── 7. Sonic velocity fallbacks  a = √(γ R T) ────────────────────────
        if a_c is None: a_c = _math.sqrt(gam_c * R_c * Tc)
        if a_t is None: a_t = _math.sqrt(gam_t * R_t * Tt)
        if a_e is None and Te is not None:
            a_e = _math.sqrt(gam_e * R_e * Te)

        # ── 8. Transport properties ───────────────────────────────────────────
        # CEA native units: Cp cal/(g·K)→×4.184 kJ/(kg·K);
        #                    visc millipoise→×1e-4 Pa·s;
        #                    cond millical/(cm·s·K)→×0.4184 W/(m·K)
        Cp_c = Cp_t = Cp_e = None
        mu_c = mu_t = mu_e = None
        k_c  = k_t  = k_e  = None
        Pr_c = Pr_t = Pr_e = None
        try:
            _C, _v, _k, _p = c.get_Chamber_Transport(Pc=Pc, MR=MR, eps=eps)
            Cp_c = float(_C)*4.184; mu_c = float(_v)*1e-4; k_c = float(_k)*0.4184; Pr_c = float(_p)
        except Exception: pass
        try:
            _C, _v, _k, _p = c.get_Throat_Transport(Pc=Pc, MR=MR, eps=eps)
            Cp_t = float(_C)*4.184; mu_t = float(_v)*1e-4; k_t = float(_k)*0.4184; Pr_t = float(_p)
        except Exception: pass
        try:
            _C, _v, _k, _p = c.get_Exit_Transport(Pc=Pc, MR=MR, eps=eps)
            Cp_e = float(_C)*4.184; mu_e = float(_v)*1e-4; k_e = float(_k)*0.4184; Pr_e = float(_p)
        except Exception: pass

        # Fallback Cp from γ and R (ideal gas)
        if Cp_c is None: Cp_c = gam_c * R_c / (gam_c - 1.0) / 1000.0
        if Cp_t is None: Cp_t = gam_t * R_t / (gam_t - 1.0) / 1000.0
        if Cp_e is None: Cp_e = gam_e * R_e / (gam_e - 1.0) / 1000.0

        # ── 9. Mole fractions via structured API ──────────────────────────────
        # get_SpeciesMoleFractions returns (mw_dict, fracs_dict) where
        # fracs_dict maps species → [chamber, chamber, throat, exit]  (4 vals)
        # RocketCEA structured API returns ALL-CAPS for some species (e.g. "HCL",
        # "CL"); normalise to standard chemical capitalization so the frontend's
        # case-sensitive lookups (CEA_SPECIES_MW["HCl"], etc.) match correctly.
        _CEA_NAME_NORM: dict[str, str] = {
            "HCL": "HCl", "CL": "Cl", "BR": "Br", "HBR": "HBr",
            "FE": "Fe",   "AL": "Al", "MG": "Mg", "NA": "Na",
            "AL2O3": "Al2O3", "MGO": "MgO",
        }
        mf_station_c: dict[str, float] = {}
        mf_station_t: dict[str, float] = {}
        mf_station_e: dict[str, float] = {}
        try:
            _mf_raw = c.get_SpeciesMoleFractions(Pc=Pc, MR=MR, eps=eps, frozen=0, min_fraction=1e-4)
            if isinstance(_mf_raw, (list, tuple)) and len(_mf_raw) >= 2:
                _fracs_dict = _mf_raw[1]
                if isinstance(_fracs_dict, dict):
                    for _sp, _vals in _fracs_dict.items():
                        _sp_raw = str(_sp).lstrip("*").strip()
                        if not _sp_raw or len(_sp_raw) > 16:
                            continue
                        _sp_clean = _CEA_NAME_NORM.get(_sp_raw, _sp_raw)
                        try:
                            _has_idx = hasattr(_vals, "__getitem__")
                            # [0]=chamber, [1]=chamber duplicate, [2]=throat, [3]=exit
                            _vc = float(_vals[0]) if _has_idx else float(_vals)
                            _vt = float(_vals[2]) if (_has_idx and len(_vals) > 2) else _vc
                            _ve = float(_vals[3]) if (_has_idx and len(_vals) > 3) else _vc
                            if _vc > 1e-5: mf_station_c[_sp_clean] = round(_vc, 6)
                            if _vt > 1e-5: mf_station_t[_sp_clean] = round(_vt, 6)
                            if _ve > 1e-5: mf_station_e[_sp_clean] = round(_ve, 6)
                        except (TypeError, ValueError, IndexError):
                            pass
            def _top20(d: dict[str, float]) -> dict[str, float]:
                return dict(sorted(d.items(), key=lambda x: -x[1])[:20])
            mf_station_c = _top20(mf_station_c)
            mf_station_t = _top20(mf_station_t)
            mf_station_e = _top20(mf_station_e)
        except Exception as _e:
            logger.debug("get_SpeciesMoleFractions failed: %s", _e)
        # backward-compat alias points to exit (most relevant for plume modelling)
        mole_fracs = mf_station_e

        # H, U, G, S — not directly available via the units-aware API;
        # set to None so the table shows "—" rather than incorrect values.
        h_c = h_t = h_e = None
        u_c = u_t = u_e = None
        g_c = g_t = g_e = None
        s_c = s_t = s_e = None

        # ── 10. Performance parameters ────────────────────────────────────────
        ve_vac = Isp_vac * g0
        CF_vac = None
        try:
            cf_res = c.get_PambCf(Pc=Pc, MR=MR, eps=eps, Pamb_atm=0.0)
            CF_vac = float(cf_res[1]) if hasattr(cf_res, "__len__") else float(cf_res)
        except Exception:
            if Cstar > 0: CF_vac = ve_vac / Cstar

        Isp_sl = CF_sl = None
        try:
            sl = c.estimate_Ambient_Isp(Pc=Pc, MR=MR, eps=eps, Pamb=0.10132)
            Isp_sl = float(sl[0]) if hasattr(sl, "__len__") else float(sl)
            if Isp_sl and Cstar > 0: CF_sl = Isp_sl * g0 / Cstar
        except Exception: pass

        # ── 11. Assemble ──────────────────────────────────────────────────────
        def _r(v, n=3):
            return round(float(v), n) if v is not None else None

        chamber  = {
            "P_MPa": _r(Pc, 4),        "T_K": _r(Tc, 1),
            "rho_kg_m3": _r(rho_c, 3), "h_kJ_kg": None,
            "u_kJ_kg": None,            "g_kJ_kg": None,
            "s_kJ_kgK": None,           "MW": _r(Mw_c, 3),
            "Cp_kJ_kgK": _r(Cp_c, 4),  "gamma": _r(gam_c, 4),
            "sonic_vel_m_s": _r(a_c, 1),"mach": 0.0,
            "mu_Pa_s": _r(mu_c, 8),     "k_W_mK": _r(k_c, 4), "Pr": _r(Pr_c, 4),
            "dlnV_dlnP": None, "dlnV_dlnT": None,
        }
        throat   = {
            "P_MPa": _r(Pt, 4),        "T_K": _r(Tt, 1),
            "rho_kg_m3": _r(rho_t, 3), "h_kJ_kg": None,
            "u_kJ_kg": None,            "g_kJ_kg": None,
            "s_kJ_kgK": None,           "MW": _r(Mw_t, 3),
            "Cp_kJ_kgK": _r(Cp_t, 4),  "gamma": _r(gam_t, 4),
            "sonic_vel_m_s": _r(a_t, 1),"mach": 1.0,
            "mu_Pa_s": _r(mu_t, 8),     "k_W_mK": _r(k_t, 4), "Pr": _r(Pr_t, 4),
            "dlnV_dlnP": None, "dlnV_dlnT": None,
        }
        exit_stn = {
            "P_MPa": _r(Pe, 4),        "T_K": _r(Te, 1),
            "rho_kg_m3": _r(rho_e, 4), "h_kJ_kg": None,
            "u_kJ_kg": None,            "g_kJ_kg": None,
            "s_kJ_kgK": None,           "MW": _r(Mw_e, 3),
            "Cp_kJ_kgK": _r(Cp_e, 4),  "gamma": _r(gam_e, 4),
            "sonic_vel_m_s": _r(a_e, 1),"mach": _r(Me, 3),
            "mu_Pa_s": _r(mu_e, 8),     "k_W_mK": _r(k_e, 4), "Pr": _r(Pr_e, 4),
            "dlnV_dlnP": None, "dlnV_dlnT": None,
        }

        result: dict[str, Any] = {
            "chamber": chamber, "throat": throat, "exit": exit_stn,
            "performance": {
                "c_star_m_s": _r(Cstar, 1), "CF_vac": _r(CF_vac, 4),
                "CF_sl": _r(CF_sl, 4),       "Isp_vac_s": _r(Isp_vac, 1),
                "Isp_sl_s": _r(Isp_sl, 1),   "ve_vac_m_s": _r(ve_vac, 1),
                "Pc_over_Pe": _r(Pc_over_Pe, 3), "expansion_ratio": eps,
            },
            "mole_fractions": mole_fracs,  # exit-plane (backward compat)
            "mole_fractions_chamber": mf_station_c,
            "mole_fractions_throat":  mf_station_t,
            "mole_fractions_exit":    mf_station_e,
            "propellant_name": prop_name,
            "case_name": case_name, "expansion_ratio": eps,
            "provenance": "rocketcea",
        }
        result["report_text"] = generate_cea_report(result, components, case_name, chamber_pressure_mpa)
        return result

    except Exception as exc:
        logger.warning("compute_nozzle_stations failed (%s); using isentropic fallback", exc)
        fb = _isentropic_fallback_stations(
            components, propellant_class, chamber_pressure_mpa, expansion_ratio, case_name
        )
        fb["report_text"] = generate_cea_report(fb, components, case_name, chamber_pressure_mpa)
        return fb


def generate_cea_report(
    stations: dict[str, Any],
    components: list[dict[str, Any]],
    case_name: str = "MJ-Engine",
    chamber_pressure_mpa: float = 7.0,
) -> str:
    """
    Generate a NASA CEA-equivalent formatted text report from nozzle station data.

    The output layout reproduces the structure of a CEA .out rocket file so that
    results can be directly compared column-by-column with NASA CEA runs.
    """
    Pc_psia = chamber_pressure_mpa * 145.038
    ch  = stations.get("chamber",     {})
    thr = stations.get("throat",      {})
    ex  = stations.get("exit",        {})
    pf  = stations.get("performance", {})
    mf  = stations.get("mole_fractions", {})
    prov = stations.get("provenance", "unknown")
    eps  = stations.get("expansion_ratio", pf.get("expansion_ratio", "?"))

    lines: list[str] = []
    lines += [
        "=" * 72,
        "  MJ LABS BALLISTICS ENGINE — CEA-EQUIVALENT ROCKET PERFORMANCE REPORT",
        "  Method : " + ("RocketCEA equilibrium" if prov == "rocketcea"
                          else "isentropic-flow estimate (RocketCEA unavailable)"),
        "=" * 72,
        "",
        "  THEORETICAL ROCKET PERFORMANCE ASSUMING EQUILIBRIUM COMPOSITION",
        "  DURING EXPANSION FROM INFINITE AREA COMBUSTOR",
        "",
        f"  Pin  = {Pc_psia:.1f} PSIA  ({chamber_pressure_mpa:.3f} MPa)",
        f"  CASE = {case_name}",
        f"  Ae/At = {eps}",
        "",
    ]

    # Reactant table
    lines += [
        f"  {'REACTANT':<22s}  {'WT FRACTION':>12s}  {'ΔHf (kJ/mol)':>14s}  {'T_ref (K)':>10s}",
        "  " + "-" * 64,
    ]
    total_frac = sum(float(c.get("mass_fraction", 0)) for c in components) or 1.0
    for comp in components:
        name     = comp.get("component", "?")
        wt       = float(comp.get("mass_fraction", 0)) / total_frac
        alias    = _map_component(name) or ""
        card_row = _CEA_CARD_DATA.get(alias, (None, None, None, None))
        h_cal    = card_row[2]
        h_kj     = h_cal * 4.184 / 1000.0 if h_cal is not None else None
        h_str    = f"{h_kj:>12.3f}" if h_kj is not None else f"{'N/A':>12s}"
        lines.append(f"  {name:<22s}  {wt:>12.7f}  {h_str}  {'298.15':>10s}")
    lines.append("")

    # Station table
    lines.append(
        f"  {'':32s}{'CHAMBER':>12s}{'THROAT':>12s}{'EXIT':>12s}"
    )
    lines.append("  " + "-" * 68)

    Pc_val = ch.get("P_MPa", chamber_pressure_mpa) or chamber_pressure_mpa

    def _fmt(v, fmt=".4g"):
        return format(v, fmt) if v is not None else "N/A"

    def _row(label, key, stn_list=None, fmt=".4g"):
        if stn_list is None:
            stn_list = [ch, thr, ex]
        cols = [f"{_fmt(s.get(key), fmt):>12s}" for s in stn_list]
        lines.append(f"  {label:<32s}{''.join(cols)}")

    # Pinf/P
    prats = []
    for stn in (ch, thr, ex):
        p = stn.get("P_MPa")
        prats.append(f"{Pc_val/p:.4g}" if p and p > 0 else "N/A")
    lines.append(f"  {'Pinf/P':<32s}{1.0:>12.4g}{prats[1]:>12s}{prats[2]:>12s}")

    _row("P, MPa",              "P_MPa",        fmt=".4f")
    _row("T, K",               "T_K",           fmt=".1f")
    _row("RHO, KG/M3",         "rho_kg_m3",     fmt=".4g")
    _row("H, KJ/KG",           "h_kJ_kg",       fmt=".4g")
    _row("U, KJ/KG",           "u_kJ_kg",       fmt=".4g")
    _row("G, KJ/KG",           "g_kJ_kg",       fmt=".5g")
    _row("S, KJ/(KG)(K)",      "s_kJ_kgK",      fmt=".4g")
    _row("M, (1/n)",           "MW",             fmt=".4g")
    _row("(dLV/dLP)t",         "dlnV_dlnP",      fmt=".5f")
    _row("(dLV/dLT)p",         "dlnV_dlnT",      fmt=".5f")
    _row("Cp, KJ/(KG)(K)",     "Cp_kJ_kgK",     fmt=".4g")
    _row("GAMMAs",             "gamma",          fmt=".4f")
    _row("SON VEL,M/SEC",      "sonic_vel_m_s",  fmt=".1f")
    _row("MACH NUMBER",        "mach",           fmt=".4g")
    lines.append("")

    # Transport
    lines += ["  TRANSPORT PROPERTIES", "  " + "-" * 68]
    def _trow(label, key, factor=1.0, fmt=".4g"):
        cols = []
        for stn in (ch, thr, ex):
            v = stn.get(key)
            cols.append(f"{_fmt(v * factor if v is not None else None, fmt):>12s}")
        lines.append(f"  {label:<32s}{''.join(cols)}")
    _trow("VISC, MILLIPOISE",    "mu_Pa_s",  1e4,  ".4g")
    _trow("COND, W/(M)(K)",      "k_W_mK",   1.0,  ".4g")
    _trow("PRANDTL NUMBER",      "Pr",        1.0,  ".4f")
    lines.append("")

    # Performance
    lines += ["  PERFORMANCE PARAMETERS", "  " + "-" * 68]
    def _prow(label, key, unit="", fmt=".4g"):
        v = pf.get(key)
        lines.append(f"  {label:<32s}  {(_fmt(v, fmt) + (' ' + unit if unit else '')):>20s}")
    _prow("Ae/At",              "expansion_ratio",  "",    ".4g")
    _prow("Pc/Pe",              "Pc_over_Pe",        "",    ".4g")
    _prow("CSTAR, M/SEC",       "c_star_m_s",        "m/s", ".1f")
    _prow("CF (vacuum)",        "CF_vac",            "",    ".4f")
    _prow("CF (sea-level)",     "CF_sl",             "",    ".4f")
    _prow("Ivac, M/SEC",        "ve_vac_m_s",        "m/s", ".1f")
    _prow("Isp, SEC (vacuum)",  "Isp_vac_s",         "s",   ".1f")
    _prow("Isp, SEC (SL)",      "Isp_sl_s",          "s",   ".1f")
    lines.append("")

    # Mole fractions
    if mf:
        lines += ["  MOLE FRACTIONS  (equilibrium, top species by mole fraction)",
                  "  " + "-" * 40]
        for sp, frac in sorted(mf.items(), key=lambda x: -x[1]):
            lines.append(f"  {sp:<18s}  {frac:.5f}")
        lines.append("")

    lines += [
        "  " + "-" * 72,
        "  REFERENCES",
        "  Gordon & McBride (1994). NASA RP-1311. Computer Program for CEA.",
        "  Sutton & Biblarz (2016). Rocket Propulsion Elements, 9th ed. Wiley.",
        "  MJ Labs Ballistics Engine — FOR RESEARCH USE ONLY.",
        "",
    ]
    return "\n".join(lines)
