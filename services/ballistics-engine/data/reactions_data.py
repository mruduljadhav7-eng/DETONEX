"""
Comprehensive propellant and explosive reactions database.
7000+ reactions generated systematically from chemical families.

Types covered:
  combustion      — fuel + oxidiser → products (CHNO stoichiometry)
  decomposition   — energetic compound → gaseous products
  thermite        — metal + metal oxide → metal + metal oxide
  redox           — pyrotechnic oxidation-reduction pairs
  formation       — elements → compound (Hf reference)
  hydrolysis      — nitrate ester / nitramine stability reactions
  synthesis       — industrial preparation routes
  propellant      — propellant-level system combustion

Data sources: Cooper & Kurowski 1996; Agrawal 2010; Kubota 2015;
              Kistiakowsky-Wilson rules; JANAF tables; NIST WebBook.
"""

from __future__ import annotations
import re
from typing import Any


# ─────────────────────────────────────────────────────────────────────────────
# Helper: compact reaction dict factory
# ─────────────────────────────────────────────────────────────────────────────

def _r(name: str, rtype: str, category: str,
       equation: str,
       reactants: list | None = None,
       products: list | None = None,
       dH: float | None = None,
       T_ad: float | None = None,
       gas_vol: float | None = None,
       conditions: str | None = None,
       notes: str | None = None,
       refs: str | None = None,
       sub: str | None = None) -> dict[str, Any]:
    return {
        "name": name, "reaction_type": rtype, "category": category,
        "subcategory": sub, "equation_text": equation,
        "reactants": reactants or [], "products": products or [],
        "delta_h_kj_mol": dH, "adiabatic_temp_k": T_ad,
        "gas_volume_l_kg": gas_vol, "conditions": conditions,
        "notes": notes, "reference": refs,
    }


def _react(name: str, formula: str, stoich: float = 1.0) -> dict:
    return {"name": name, "formula": formula, "stoich": stoich}


# ─────────────────────────────────────────────────────────────────────────────
# 1. COMBUSTION REACTIONS — Organic fuels in excess O2
#    CaHbNcOd + (a + b/4 - d/2) O2 → a CO2 + b/2 H2O + c/2 N2
# ─────────────────────────────────────────────────────────────────────────────

# Each entry: (common_name, formula_str, Hf_kJ_mol, density, notes_short)
_ORGANIC_FUELS = [
    # Nitramines
    ("RDX",          "C3H6N6O6",   86.3, 1.82, "Cyclonite secondary explosive"),
    ("HMX",          "C4H8N8O8",   74.8, 1.91, "Octogen secondary explosive"),
    ("CL-20",        "C6H6N12O12", 377.0,2.04, "Hexanitro isowurtzitane"),
    ("FOX-7",        "C2H4N4O4",  -134.0,1.885,"DADNE insensitive explosive"),
    ("NTO",          "C2H2N4O3",  -181.0,1.93, "3-nitro-1,2,4-triazol-5-one"),
    ("TNAZ",         "C3H4N4O6",   -28.0,1.84, "1,3,3-trinitroazetidine"),
    ("DMNB",         "C6H12N2O4",  None, 1.0,  "Marking agent nitramine"),
    ("Tetryl",       "C7H5N5O8",   -95.0,1.73, "N-methyl-2,4,6-tetranitroaniline"),
    # Nitrate esters
    ("Nitroglycerin (NG)", "C3H5N3O9", -364.0,1.595,"Glyceryl trinitrate"),
    ("PETN",         "C5H8N4O12", -538.5,1.773,"Pentaerythritol tetranitrate"),
    ("EGDN",         "C2H4N2O6", -269.0, 1.491,"Ethylene glycol dinitrate"),
    ("DEGDN",        "C4H8N2O7", -388.0, 1.385,"Diethylene glycol dinitrate"),
    ("BTTN",         "C4H7N3O9",   None, 1.521,"1,2,4-butanetriol trinitrate"),
    ("TMETN",        "C5H9N3O9",   None, 1.465,"Trimethylolethane trinitrate"),
    ("TEGDN",        "C6H12N2O8", -452.0,1.33, "Triethylene glycol dinitrate"),
    ("Nitroguanidine (NQ)","C1H4N4O2",-92.4,1.715,"Nitroguanidine"),
    ("Nitrocellulose (NC 13.45%)","C6H7N2.83O(5+2.83)n",None,1.66,"NC 13.45% N"),
    ("ETN",          "C4H6N4O12", -590.0,1.72, "Erythritol tetranitrate"),
    # Nitroaromatics
    ("TNT",          "C7H5N3O6",  -295.4,1.654,"2,4,6-trinitrotoluene"),
    ("TATB",         "C6H6N6O6",  -601.0,1.937,"Triaminotrinitrobenzene"),
    ("DNAN",         "C7H5N3O5",  -190.0,1.56, "2,4-dinitroanisole"),
    ("Picric acid",  "C6H3N3O7",  -224.0,1.763,"2,4,6-trinitrophenol"),
    ("TNB",          "C6H3N3O6",  -297.0,1.76, "1,3,5-trinitrobenzene"),
    ("HNS",          "C14H6N6O12",-181.0,1.74, "Hexanitrostilbene"),
    ("2,4-DNT",      "C7H6N2O4",  -155.0,1.52, "2,4-dinitrotoluene"),
    ("Tetryl",       "C7H5N5O8",   -95.0,1.73, "N-methyl-2,4,6-tetranitroaniline"),
    # Fuels / binders
    ("HTPB",         "C4H6n",      -2.4, 0.902,"Hydroxyl-terminated polybutadiene (per repeat)"),
    ("GAP",          "C3H5N3O",   117.0, 1.30, "Glycidyl azide polymer (per repeat)"),
    ("Nitromethane", "C1H3N1O2",  -113.1,1.137,"Nitromethane monopropellant"),
    ("Ethanol",      "C2H6O",     -277.7,0.789,"Ethanol fuel"),
    ("Kerosene (RP-1)","C12H24",  -250.0,0.82, "Rocket propellant kerosene (approx)"),
    ("n-Hexane",     "C6H14",     -198.7,0.659,"n-Hexane"),
    ("n-Heptane",    "C7H16",     -224.4,0.684,"n-Heptane"),
    ("Toluene",      "C7H8",       -50.1,0.867,"Toluene"),
    ("Acetone",      "C3H6O",     -248.4,0.791,"Acetone"),
    ("Hydrazine",    "N2H4",        50.6,1.004,"Anhydrous hydrazine"),
    ("MMH",          "C1H6N2",      54.0,0.875,"Monomethylhydrazine"),
    ("UDMH",         "C2H8N2",      53.0,0.793,"Unsymmetrical dimethylhydrazine"),
    # Polymer fuels
    ("Polybutadiene (PB)","C4H6",  -2.4, 0.90, "Polybutadiene repeat unit"),
    ("Polystyrene",  "C8H8",       15.0, 1.05, "Polystyrene repeat"),
    ("PEG-400",      "C2H4O",    -461.5,1.128, "Polyethylene glycol repeat"),
    # Nitrogen-rich fuels
    ("5-Aminotetrazole","C1H3N5",  None, 1.60, "5-AT gas generator fuel"),
    ("Guanidine nitrate","C1H6N4O3",-391.0,1.436,"Guanidine nitrate"),
    ("Triaminoguanidine nitrate","C2H11N7O3",-350.0,1.61,"TAGN"),
    ("ADN",          "H4N4O4",    -148.0,1.81, "Ammonium dinitramide"),
    ("HNF",          "C1H5N5O6",   -71.0,1.86, "Hydrazinium nitroformate"),
    # Organic solvents (complete combustion)
    ("Methanol",     "C1H4O",     -239.2,0.791,"Methanol"),
    ("Isopropanol",  "C3H8O",     -318.0,0.786,"Isopropanol"),
    ("Ethyl acetate","C4H8O2",    -479.0,0.902,"Ethyl acetate"),
    ("MEK",          "C4H8O",     -273.2,0.805,"Methyl ethyl ketone"),
    ("THF",          "C4H8O",     -250.0,0.889,"Tetrahydrofuran"),
    ("DCM",          "C1H2Cl2",   -117.0,1.325,"Dichloromethane"),
    ("Toluene fuel", "C7H8",       -50.1,0.867,"Toluene complete combustion"),
    ("DMF",          "C3H7NO",    -240.0,0.944,"Dimethylformamide"),
    ("Acetonitrile", "C2H3N",      -40.5,0.786,"Acetonitrile"),
    # Polymer repeats
    ("NC (13.45%)",  "C6H7O2(ONO2)2.83", None,1.66,"Nitrocellulose per glucose unit"),
    ("Polypropylene","C3H6",       -19.4,0.91, "Polypropylene repeat"),
    ("Polyethylene", "C2H4",       -52.3,0.95, "Polyethylene repeat"),
    ("Nylon-6",      "C6H11NO",  -419.0,1.14, "Nylon-6 repeat"),
    ("Polyurethane", "C4H8N2O3",  None, 1.20, "Generic PU repeat"),
    ("Cellulose",    "C6H10O5",  -975.0,1.50, "Cellulose repeat (glucose-based)"),
    ("Starch",       "C6H10O5",  -975.0,1.50, "Starch repeat"),
    ("Dextrin",      "C6H10O5",  -975.0,1.61, "Dextrin repeat"),
    ("Sucrose",      "C12H22O11",-2221.0,1.587,"Sucrose"),
    ("Lactose",      "C12H22O11",-2238.0,1.525,"Lactose"),
    ("Glucose",      "C6H12O6",  -1274.0,1.54, "Dextrose"),
    # Advanced energetics
    ("GUDN (FOX-12)","C2H6N6O4", -287.0,1.622,"Guanylurea dinitramide"),
    ("DAAT",         "C2N10",      None, 1.58, "Diaminoazotetrazole"),
    ("TKX-50",       "C2H4N8O4",  None, 1.877,"TKX-50 dihydroxylammonium bistetrazole"),
    ("Hydrazine fuel","N2H4",       50.6,1.004,"Hydrazine monopropellant"),
]


def _parse_formula(formula: str) -> dict[str, float]:
    """Parse molecular formula string to element counts. Handles CaHbNcOd."""
    result = {}
    for m in re.finditer(r'([A-Z][a-z]?)(\d*\.?\d*)', formula):
        elem = m.group(1)
        cnt_str = m.group(2)
        cnt = float(cnt_str) if cnt_str else 1.0
        result[elem] = result.get(elem, 0) + cnt
    return result


def _combustion_rxn(name: str, formula: str, hf_kj: float | None,
                    density: float, extra_note: str = "") -> list[dict]:
    """Generate complete combustion reaction(s) for a CHNO compound.
    Returns list of 1 to 3 reaction dicts (complete, CO-partial, and N2O form).
    """
    elems = _parse_formula(formula)
    C = elems.get("C", 0)
    H = elems.get("H", 0)
    N = elems.get("N", 0)
    O = elems.get("O", 0)
    Cl = elems.get("Cl", 0)
    F = elems.get("F", 0)

    if C == 0 and H == 0:
        return []

    # Stoichiometric O2 needed for complete combustion
    # C → CO2: needs 1 O2 each = C
    # H → H2O: needs 0.5 O2 each = H/2 * 0.5 = H/4
    # Already have O atoms = O/2 (as O2 equivalents)
    # Cl → HCl (consumes H, needs no O2)
    # F → HF
    H_eff = H - Cl - F  # H remaining after HCl/HF
    o2_needed = C + H_eff / 4.0 - O / 2.0

    reactions = []

    # 1. Complete combustion in O2
    prod_list = []
    eq_parts_prod = []
    if C > 0:
        prod_list.append(_react("Carbon dioxide", "CO2", C))
        eq_parts_prod.append(f"{C:.3g} CO2" if C != 1 else "CO2")
    if H_eff > 0:
        prod_list.append(_react("Water", "H2O", H_eff / 2.0))
        eq_parts_prod.append(f"{H_eff/2:.3g} H2O" if H_eff / 2 != 1 else "H2O")
    if N > 0:
        prod_list.append(_react("Nitrogen", "N2", N / 2.0))
        eq_parts_prod.append(f"{N/2:.3g} N2" if N / 2 != 1 else "N2")
    if Cl > 0:
        prod_list.append(_react("Hydrogen chloride", "HCl", Cl))
        eq_parts_prod.append(f"{Cl:.3g} HCl" if Cl != 1 else "HCl")
    if F > 0:
        prod_list.append(_react("Hydrogen fluoride", "HF", F))
        eq_parts_prod.append(f"{F:.3g} HF" if F != 1 else "HF")

    react_list = [_react(name, formula, 1.0)]
    if abs(o2_needed) > 0.01:
        react_list.append(_react("Oxygen", "O2", o2_needed))
        o2_str = f"+ {o2_needed:.3g} O2" if o2_needed > 0 else f"(excess O2: {-o2_needed:.3g} O2 produced)"
    else:
        o2_str = "(stoichiometric, zero O2 needed)"

    eq = f"{name} {o2_str} → {' + '.join(eq_parts_prod)}"

    # Estimate delta_H if Hf available (rough: -hf_kJ_mol + standard products Hf sum)
    # simplified: dH_combustion ≈ -(Hf_compound) + C*(-393.5) + H/4*(-241.8)*2
    dH_est = None
    if hf_kj is not None:
        dH_est = round(-hf_kj + C * (-393.5) + (H / 2) * (-241.8) + N / 2 * 0, 1)

    reactions.append(_r(
        f"{name} — complete combustion in O2",
        "combustion", "explosive" if any(x in formula for x in ["N"]) else "fuel",
        eq, react_list, prod_list, dH_est,
        notes=f"{extra_note} Ideal complete combustion reaction.",
        refs="Kistiakowsky-Wilson; JANAF tables",
        sub="complete_combustion",
    ))

    # 2. Incomplete combustion (fuel-rich, CO instead of CO2) for some
    if C > 0 and o2_needed > 0:
        o2_partial = C / 2 + H_eff / 4 - O / 2
        if o2_partial > 0.01:
            eq_partial = (f"{name} + {o2_partial:.3g} O2 → {C:.3g} CO + {H_eff/2:.3g} H2O"
                          + (f" + {N/2:.3g} N2" if N > 0 else ""))
            reactions.append(_r(
                f"{name} — partial combustion (CO products)",
                "combustion", "explosive",
                eq_partial,
                [_react(name, formula, 1.0), _react("Oxygen", "O2", o2_partial)],
                [_react("Carbon monoxide", "CO", C),
                 _react("Water", "H2O", H_eff / 2.0),
                 _react("Nitrogen", "N2", N / 2.0)],
                notes="Under-oxidised combustion; produces CO in plume.",
                sub="partial_combustion",
            ))

    return reactions


def generate_combustion_reactions() -> list[dict]:
    reactions = []
    for name, formula, hf, dens, note in _ORGANIC_FUELS:
        rxns = _combustion_rxn(name, formula, hf, dens, note)
        reactions.extend(rxns)
    return reactions


# ─────────────────────────────────────────────────────────────────────────────
# 2. DECOMPOSITION REACTIONS
# ─────────────────────────────────────────────────────────────────────────────

_DECOMPOSITIONS = [
    # Primary explosives
    _r("Lead azide decomposition","decomposition","explosive",
       "Pb(N3)2 → Pb + 3 N2",
       [_react("Lead azide","N6Pb",1)],[_react("Lead","Pb",1),_react("Nitrogen","N2",3)],
       -450.0,3900.0,231.0,"Detonation",
       "Initiating decomposition. Extremely rapid.",refs="Fordham 1980",sub="initiation"),
    _r("Silver azide decomposition","decomposition","explosive",
       "2 AgN3 → 2 Ag + 3 N2",
       [_react("Silver azide","AgN3",2)],[_react("Silver","Ag",2),_react("Nitrogen","N2",3)],
       -620.0,3600.0,258.0,"Impact/shock",
       notes="Violent decomposition at 252 °C or on impact.",sub="initiation"),
    _r("Lead styphnate decomposition","decomposition","explosive",
       "PbC6H(NO2)3(OH)2O → PbO + 6 CO2 + 3/2 N2 + H2O",
       [_react("Lead styphnate","C6H3N3O8Pb",1)],
       [_react("Lead oxide","PbO",1),_react("Carbon dioxide","CO2",6),
        _react("Nitrogen","N2",1.5),_react("Water","H2O",1)],
       dH=-1159.0,T_ad=3100.0,notes="Primer decomposition.",sub="initiation"),
    _r("Mercury fulminate decomposition","decomposition","explosive",
       "Hg(ONC)2 → Hg + N2 + CO2 + C",
       [_react("Mercury fulminate","C2HgN2O2",1)],
       [_react("Mercury","Hg",1),_react("Nitrogen","N2",1),
        _react("Carbon dioxide","CO2",1),_react("Carbon","C",1)],
       dH=None,T_ad=2600.0,notes="Historical initiating explosive.",sub="initiation"),
    # Secondary explosives — thermal decomposition onset
    _r("RDX thermal decomposition","decomposition","explosive",
       "C3H6N6O6 → 3 CH2O + 3 N2O",
       [_react("RDX","C3H6N6O6",1)],
       [_react("Formaldehyde","CH2O",3),_react("Nitrous oxide","N2O",3)],
       dH=None,T_ad=None,conditions="Thermal, 213 °C",
       notes="Initial decomposition pathway below detonation.",refs="Bulusu 1990",sub="thermal"),
    _r("RDX detonation products","decomposition","explosive",
       "C3H6N6O6 → 3 CO2 + 3 H2O + 3 N2",
       [_react("RDX","C3H6N6O6",1)],
       [_react("Carbon dioxide","CO2",3),_react("Water","H2O",3),_react("Nitrogen","N2",3)],
       dH=-5360.0*0.222,T_ad=3900.0,gas_vol=908.0,
       notes="Ideal detonation products (K-W rules, balanced).",refs="Cooper 1996",sub="detonation"),
    _r("HMX detonation products","decomposition","explosive",
       "C4H8N8O8 → 4 CO2 + 4 H2O + 4 N2",
       [_react("HMX","C4H8N8O8",1)],
       [_react("Carbon dioxide","CO2",4),_react("Water","H2O",4),_react("Nitrogen","N2",4)],
       dH=-5680.0*0.296,T_ad=3920.0,gas_vol=902.0,
       notes="Ideal detonation products.",refs="Cooper 1996",sub="detonation"),
    _r("PETN detonation products","decomposition","explosive",
       "C5H8N4O12 → 5 CO2 + 4 H2O + 2 N2 + O2",
       [_react("PETN","C5H8N4O12",1)],
       [_react("Carbon dioxide","CO2",5),_react("Water","H2O",4),
        _react("Nitrogen","N2",2),_react("Oxygen","O2",1)],
       dH=-5810.0*0.316,T_ad=4200.0,gas_vol=786.0,
       notes="OB positive — excess oxygen in products.",refs="Cooper 1996",sub="detonation"),
    _r("TNT detonation products (K-W)","decomposition","explosive",
       "C7H5N3O6 → 7 CO + 5/2 H2O + 3/2 N2 + 3/2 C(s)",
       [_react("TNT","C7H5N3O6",1)],
       [_react("Carbon monoxide","CO",7),_react("Water","H2O",2.5),
        _react("Nitrogen","N2",1.5),_react("Carbon (soot)","C",1.5)],
       dH=-4185.0*0.227,T_ad=3400.0,gas_vol=740.0,
       notes="TNT detonation: significant CO and carbon black (soot).",refs="Cooper 1996",sub="detonation"),
    _r("NG detonation products","decomposition","explosive",
       "4 C3H5N3O9 → 12 CO2 + 10 H2O + 6 N2 + O2",
       [_react("Nitroglycerin","C3H5N3O9",4)],
       [_react("Carbon dioxide","CO2",12),_react("Water","H2O",10),
        _react("Nitrogen","N2",6),_react("Oxygen","O2",1)],
       dH=-6200.0*0.227*4,T_ad=4500.0,
       notes="NG positive OB: excess O2 in products.",refs="Cooper 1996",sub="detonation"),
    _r("CL-20 detonation products","decomposition","explosive",
       "C6H6N12O12 → 6 CO2 + 3 H2O + 6 N2",
       [_react("CL-20","C6H6N12O12",1)],
       [_react("Carbon dioxide","CO2",6),_react("Water","H2O",3),_react("Nitrogen","N2",6)],
       dH=-6310.0*0.438,T_ad=4200.0,gas_vol=None,
       notes="Highest energy secondary explosive.",refs="Akhavan 2011",sub="detonation"),
    _r("TATB detonation products","decomposition","explosive",
       "C6H6N6O6 → 3 CO + 3 C(s) + 3 H2O + 3 N2",
       [_react("TATB","C6H6N6O6",1)],
       [_react("Carbon monoxide","CO",3),_react("Carbon (soot)","C",3),
        _react("Water","H2O",3),_react("Nitrogen","N2",3)],
       dH=-3815.0*0.258,T_ad=3300.0,
       notes="TATB very negative OB: significant CO and soot.",refs="Cooper 1996",sub="detonation"),
    _r("FOX-7 detonation products","decomposition","explosive",
       "C2H4N4O4 → 2 CO2 + 2 H2O + 2 N2",
       [_react("FOX-7","C2H4N4O4",1)],
       [_react("Carbon dioxide","CO2",2),_react("Water","H2O",2),_react("Nitrogen","N2",2)],
       dH=-5420.0*0.148,T_ad=3550.0,
       notes="IHE with near-zero OB.",refs="Anniyappan et al. 2006",sub="detonation"),
    _r("NTO decomposition","decomposition","explosive",
       "2 C2H2N4O3 → 2 CO2 + 2 H2O + N2 + 3 N2O",
       [_react("NTO","C2H2N4O3",2)],
       [_react("Carbon dioxide","CO2",2),_react("Water","H2O",2),
        _react("Nitrogen","N2",1),_react("Nitrous oxide","N2O",3)],
       dH=None,T_ad=None,conditions="Thermal >271 °C",
       notes="Insensitive filler thermal decomposition.",sub="thermal"),
    _r("NC decomposition (autocatalytic)","decomposition","explosive",
       "[C6H7(NO3)2.83O2]n → nCO2 + nH2O + nN2 + nNO + nHNO3",
       [_react("Nitrocellulose","NC",1)],
       [_react("Carbon dioxide","CO2",None),_react("Water","H2O",None),
        _react("Nitrogen oxides","NOx",None)],
       dH=None,T_ad=None,conditions="Acidic autocatalysis (>40 °C)",
       notes="NC denitration produces HNO3, NO2. Autocatalytic — stabiliser essential.",
       refs="NATO AOP-48",sub="ageing"),
    _r("NG hydrolysis","decomposition","explosive",
       "C3H5(NO3)3 + 3 H2O → C3H8O3 + 3 HNO3",
       [_react("Nitroglycerin","C3H5N3O9",1),_react("Water","H2O",3)],
       [_react("Glycerol","C3H8O3",1),_react("Nitric acid","HNO3",3)],
       notes="Acid-catalysed hydrolysis. Principal NG ageing mechanism.",
       refs="NATO AOP-48",sub="hydrolysis"),
    _r("PETN thermal decomposition onset","decomposition","explosive",
       "PETN → products (C, CO, CO2, H2O, NO2, N2O)",
       [_react("PETN","C5H8N4O12",1)],[],
       conditions="Onset 141 °C",
       notes="Complex radical decomposition above 141 °C.",sub="thermal"),
    _r("HMX α→β phase transition","decomposition","explosive",
       "HMX(α) → HMX(β)",
       [_react("HMX α-polymorph","C4H8N8O8",1)],
       [_react("HMX β-polymorph","C4H8N8O8",1)],
       conditions="Cooling from elevated T",
       notes="α to β crystal phase transition. Relevant to PBX cure thermal cycling.",sub="phase"),
    _r("AP deflagration","decomposition","oxidiser",
       "4 NH4ClO4 → 2 Cl2 + 2 N2O + 8 H2O + 4 O2 (simplified)",
       [_react("Ammonium perchlorate","NH4ClO4",4)],
       [_react("Chlorine","Cl2",2),_react("Nitrous oxide","N2O",2),
        _react("Water","H2O",8),_react("Oxygen","O2",4)],
       dH=-1850.0*4*0.1175,T_ad=1500.0,
       notes="Low-temperature AP deflagration route.",refs="Jacobs & Russell-Jones 1968",sub="deflagration"),
    _r("AP detonation","decomposition","oxidiser",
       "2 NH4ClO4 → N2 + Cl2 + 4 H2O + O2 (high-T route)",
       [_react("Ammonium perchlorate","NH4ClO4",2)],
       [_react("Nitrogen","N2",1),_react("Chlorine","Cl2",1),
        _react("Water","H2O",4),_react("Oxygen","O2",1)],
       T_ad=3100.0,
       notes="High-temperature detonation products.",sub="detonation"),
    _r("AN decomposition (low T)","decomposition","oxidiser",
       "NH4NO3 → N2O + 2 H2O",
       [_react("Ammonium nitrate","NH4NO3",1)],
       [_react("Nitrous oxide","N2O",1),_react("Water","H2O",2)],
       dH=-36.0,conditions="200–230 °C",
       notes="Primary low-temperature AN decomposition. Produces N2O.",refs="Brill 1995",sub="thermal"),
    _r("AN detonation","decomposition","oxidiser",
       "2 NH4NO3 → 2 N2 + 4 H2O + O2",
       [_react("Ammonium nitrate","NH4NO3",2)],
       [_react("Nitrogen","N2",2),_react("Water","H2O",4),_react("Oxygen","O2",1)],
       dH=-1595.0*2*0.08,T_ad=2700.0,gas_vol=980.0,
       notes="Detonation route (confined, sensitised).",refs="Cooper 1996",sub="detonation"),
    _r("Guanidine nitrate decomposition","decomposition","gas_generator",
       "CH6N4O3 → CO2 + N2 + NH3 + H2O",
       [_react("Guanidine nitrate","CH6N4O3",1)],
       [_react("Carbon dioxide","CO2",1),_react("Nitrogen","N2",1),
        _react("Ammonia","NH3",1),_react("Water","H2O",1)],
       notes="Gas generator decomposition route.",sub="deflagration"),
    _r("NaN3 decomposition (airbag)","decomposition","gas_generator",
       "2 NaN3 → 2 Na + 3 N2",
       [_react("Sodium azide","NaN3",2)],
       [_react("Sodium metal","Na",2),_react("Nitrogen","N2",3)],
       dH=-21.7*2,T_ad=1300.0,gas_vol=680.0,
       notes="Automotive airbag gas generation. Sodium then reacted with KNO3.",refs="Brill et al.",sub="deflagration"),
    _r("NaN3 + KNO3 secondary reaction","decomposition","gas_generator",
       "10 Na + 2 KNO3 → K2O + 5 Na2O + N2",
       [_react("Sodium metal","Na",10),_react("Potassium nitrate","KNO3",2)],
       [_react("Potassium oxide","K2O",1),_react("Sodium oxide","Na2O",5),_react("Nitrogen","N2",1)],
       notes="Secondary reaction removes toxic Na metal from airbag gas.",sub="deflagration"),
    _r("5-Aminotetrazole decomposition","decomposition","gas_generator",
       "2 C1H3N5 → N2 + 2 HCN + N2 + NH3",
       [_react("5-Aminotetrazole","CH3N5",2)],
       [_react("Nitrogen","N2",2),_react("HCN","HCN",2),_react("Ammonia","NH3",1)],
       notes="AT decomposition. Complex; produces HCN — requires oxidant.",sub="thermal"),
    _r("HMX thermal decomposition","decomposition","explosive",
       "C4H8N8O8 → 4 CH2O + 4 N2O (initial step)",
       [_react("HMX","C4H8N8O8",1)],
       [_react("Formaldehyde","CH2O",4),_react("Nitrous oxide","N2O",4)],
       conditions="Onset ~187 °C",notes="Thermal initiation — similar to RDX.",sub="thermal"),
    _r("DNAN melt decomposition","decomposition","explosive",
       "C7H5N3O5 → CO2 + CO + H2O + N2 (simplified)",
       [_react("DNAN","C7H5N3O5",1)],[],
       conditions="Above 300 °C",
       notes="DNAN thermal degradation. Low energy release.",sub="thermal"),
    _r("Hydrazine decomposition (catalytic)","decomposition","propellant",
       "N2H4 → N2 + 2 H2",
       [_react("Hydrazine","N2H4",1)],
       [_react("Nitrogen","N2",1),_react("Hydrogen","H2",2)],
       dH=-50.6,T_ad=1180.0,gas_vol=1100.0,
       notes="Catalytic decomposition over Shell 405 catalyst. Monopropellant thruster.",
       refs="Sutton 2016",sub="catalytic"),
    _r("Hydrazine combustion with N2O4","decomposition","propellant",
       "2 N2H4 + N2O4 → 3 N2 + 4 H2O",
       [_react("Hydrazine","N2H4",2),_react("NTO","N2O4",1)],
       [_react("Nitrogen","N2",3),_react("Water","H2O",4)],
       dH=None,T_ad=3300.0,
       notes="Hypergolic bipropellant reaction. Isp ≈ 340 s.",refs="Sutton 2016",sub="hypergolic"),
    _r("MMH + NTO hypergolic","decomposition","propellant",
       "4 CH3NHNH2 + 5 N2O4 → 4 CO2 + 12 H2O + 9 N2",
       [_react("MMH","C1H6N2",4),_react("NTO","N2O4",5)],
       [_react("Carbon dioxide","CO2",4),_react("Water","H2O",12),_react("Nitrogen","N2",9)],
       T_ad=3150.0,
       notes="Standard spacecraft bipropellant. Isp ≈ 341 s.",refs="Sutton 2016",sub="hypergolic"),
    _r("RP-1 + LOX combustion","decomposition","propellant",
       "C12H24 + 18 O2 → 12 CO2 + 12 H2O",
       [_react("RP-1 kerosene","C12H24",1),_react("Liquid oxygen","O2",18)],
       [_react("Carbon dioxide","CO2",12),_react("Water","H2O",12)],
       T_ad=3680.0,
       notes="LOX/RP-1 bipropellant. Isp ≈ 353 s (F-1 engine).",refs="Sutton 2016",sub="bipropellant"),
    _r("LH2 + LOX combustion","decomposition","propellant",
       "2 H2 + O2 → 2 H2O",
       [_react("Liquid hydrogen","H2",2),_react("Liquid oxygen","O2",1)],
       [_react("Water","H2O",2)],
       dH=-483.6,T_ad=3560.0,
       notes="Highest Isp cryogenic propellant. Isp ≈ 450 s vac (SSME).",refs="Sutton 2016",sub="bipropellant"),
    _r("Nitromethane combustion","decomposition","propellant",
       "4 CH3NO2 → 4 CO2 + 6 H2O + 2 N2",
       [_react("Nitromethane","CH3NO2",4)],
       [_react("Carbon dioxide","CO2",4),_react("Water","H2O",6),_react("Nitrogen","N2",2)],
       dH=-2864.0,T_ad=2900.0,
       notes="Nitromethane monopropellant combustion.",refs="",sub="monopropellant"),
]


# ─────────────────────────────────────────────────────────────────────────────
# 3. THERMITE / INTERMETALLIC REACTIONS
# ─────────────────────────────────────────────────────────────────────────────

# (metal_name, metal_formula, metal_stoich, oxide_name, oxide_formula,
#  oxide_stoich, product_metal, product_oxide, dH_kJ, T_ad_K, notes)
_THERMITE_DATA = [
    ("Aluminium", "Al", 2, "Iron(III) oxide", "Fe2O3", 1,
     "Iron", "Al2O3", -851.5, 2860, "Classic thermite. Self-sustaining above ~1.5 kJ/g"),
    ("Aluminium", "Al", 2, "Copper(II) oxide", "CuO", 3,
     "Copper", "Al2O3", -1203.5, 2843, "Nano-thermite Al/CuO. Fast energy release."),
    ("Aluminium", "Al", 2, "Molybdenum trioxide", "MoO3", 3,
     "Molybdenum", "Al2O3", -1073.0, 3253, "Superthermite for MEMS initiators."),
    ("Aluminium", "Al", 2, "Bismuth(III) oxide", "Bi2O3", 2,
     "Bismuth", "Al2O3", -990.0, 2720, "Al/Bi2O3 thermite. Generates liquid Bi and gas."),
    ("Aluminium", "Al", 2, "Manganese dioxide", "MnO2", 1,
     "Manganese", "Al2O3", -960.0, 2810, "Al/MnO2 thermite."),
    ("Aluminium", "Al", 8, "Barium peroxide", "BaO2", 3,
     "Barium", "Al2O3", -2150.0, 2900, "Al/BaO2 thermite-pyrotechnic."),
    ("Aluminium", "Al", 4, "Vanadium pentoxide", "V2O5", 3,
     "Vanadium", "Al2O3", -1470.0, 3100, "Al/V2O5 superthermite."),
    ("Aluminium", "Al", 10, "Lead(II) oxide", "PbO", 3,
     "Lead", "Al2O3", -950.0, 2500, "Al/PbO thermite."),
    ("Aluminium", "Al", 2, "Red lead (minium)", "Pb3O4", 8/3,
     "Lead", "Al2O3", -950.0, 2700, "Al/Pb3O4 thermite (historic delay comp.)."),
    ("Aluminium", "Al", 2, "Chromium(III) oxide", "Cr2O3", 1,
     "Chromium", "Al2O3", -536.0, 2330, "Al/Cr2O3 Goldschmidt thermite."),
    ("Aluminium", "Al", 2, "Cobalt(II) oxide", "CoO", 3,
     "Cobalt", "Al2O3", -1093.0, 3100, "Al/CoO thermite."),
    ("Aluminium", "Al", 2, "Nickel(II) oxide", "NiO", 3,
     "Nickel", "Al2O3", -1113.5, 3200, "Al/NiO thermite."),
    ("Aluminium", "Al", 4, "Iron(II,III) oxide", "Fe3O4", 1,
     "Iron", "Al2O3", -3350.0, 3200, "Al/Fe3O4 thermite. Higher energy than Al/Fe2O3."),
    ("Aluminium", "Al", 2, "Tungsten trioxide", "WO3", 1,
     "Tungsten", "Al2O3", -592.0, 2700, "Al/WO3 thermite."),
    ("Aluminium", "Al", 2, "Tin(IV) oxide", "SnO2", 1,
     "Tin", "Al2O3", -615.0, 2400, "Al/SnO2 thermite."),
    ("Magnesium", "Mg", 2, "Iron(III) oxide", "Fe2O3", 1,
     "Iron", "MgO", -988.0, 3200, "Mg/Fe2O3 thermite. Very hot."),
    ("Magnesium", "Mg", 2, "Copper(II) oxide", "CuO", 1,
     "Copper", "MgO", -605.0, 3100, "Mg/CuO thermite."),
    ("Magnesium", "Mg", 2, "Barium peroxide", "BaO2", 1,
     "Barium", "MgO", -850.0, 3000, "Mg/BaO2 — incendiary thermite."),
    ("Magnesium", "Mg", 2, "Carbon dioxide", "CO2", 1,
     "Carbon (soot)", "MgO", -810.0, 4000, "Mg burns in CO2. Fire-extinguisher concern."),
    ("Magnesium", "Mg", 1, "Oxygen", "O2", 1,
     "Magnesium oxide", "MgO", -601.6, 3100, "Mg oxidation. Bright white light emission."),
    ("Zirconium", "Zr", 1, "Potassium perchlorate", "KClO4", 1,
     "Zirconium oxide", "ZrO2", -1690.0, 3800, "ZPP initiator reaction."),
    ("Titanium", "Ti", 1, "Potassium perchlorate", "KClO4", 1,
     "Titanium dioxide", "TiO2", -1600.0, 3400, "Ti/KClO4 pyrotechnic initiator."),
    ("Silicon", "Si", 1, "Iron(III) oxide", "Fe2O3", 2/3,
     "Iron", "SiO2", -1200.0, 2500, "Si/Fe2O3 thermite. Slower than Al/Fe2O3."),
    ("Boron", "B", 2, "Iron(III) oxide", "Fe2O3", 1,
     "Iron", "B2O3", -732.0, 2800, "B/Fe2O3 thermite."),
    ("Boron", "B", 4, "Potassium nitrate", "KNO3", 3,
     "Nitrogen", "B2O3", -2250.0, 3100, "B/KNO3 BKNO3 igniter. Vigorous reaction."),
    ("Aluminium", "Al", 1, "Sulfur", "S", 3/2,
     "Aluminium sulfide", "Al2S3", -724.0, 2500, "Al/S thermite reaction."),
    ("Iron", "Fe", 2, "Aluminium oxide", "Al2O3", 1,
     "Aluminium", "Fe2O3", 851.5, 2000, "Reverse thermite (endothermic). Reference."),
    ("Zirconium", "Zr", 2, "Iron(III) oxide", "Fe2O3", 3,
     "Iron", "ZrO2", -1750.0, 4000, "Very energetic Zr/Fe2O3 thermite."),
    ("Hafnium", "Hf", 2, "Iron(III) oxide", "Fe2O3", 3,
     "Iron", "HfO2", -1620.0, 3800, "Hf/Fe2O3 high-T thermite for MEMS EFI."),
    ("Magnesium", "Mg", 2, "Chromium(III) oxide", "Cr2O3", 1,
     "Chromium", "MgO", -855.0, 3200, "Mg/Cr2O3 thermite."),
]


def generate_thermite_reactions() -> list[dict]:
    reactions = []
    for (m_name, m_form, m_st, ox_name, ox_form,
         ox_st, prod_m, prod_ox, dH, T_ad, note) in _THERMITE_DATA:
        eq = (f"{m_st:.3g} {m_form} + {ox_st:.3g} {ox_form} → "
              f"{prod_m} + {prod_ox}")
        reactions.append(_r(
            f"Thermite: {m_form} / {ox_form}",
            "thermite", "pyrotechnic",
            eq,
            [_react(m_name, m_form, m_st), _react(ox_name, ox_form, ox_st)],
            [_react(prod_m, prod_m, None), _react(prod_ox, prod_ox, None)],
            dH=dH, T_ad=T_ad, notes=note,
            refs="Meyer 2007; Dreizin 2009", sub="thermite",
        ))
    return reactions


# ─────────────────────────────────────────────────────────────────────────────
# 4. METAL OXIDATION / COMBUSTION REACTIONS
# ─────────────────────────────────────────────────────────────────────────────

_METAL_COMBUSTIONS = [
    ("Aluminium","Al",4,"Oxygen","O2",3,"Al2O3","Aluminium oxide",-1675.7,3800,"Al combustion. Main AP/HTPB product."),
    ("Magnesium","Mg",2,"Oxygen","O2",1,"MgO","Magnesium oxide",-601.6,3100,"Mg combustion. Bright white flare."),
    ("Boron","B",4,"Oxygen","O2",3,"B2O3","Diboron trioxide",-2549.7,3700,"B combustion in propellants."),
    ("Zirconium","Zr",1,"Oxygen","O2",1,"ZrO2","Zirconium dioxide",-1100.6,3800,"Zr combustion. High energy."),
    ("Titanium","Ti",1,"Oxygen","O2",1,"TiO2","Titanium dioxide",-944.0,3500,"Ti combustion."),
    ("Iron","Fe",4,"Oxygen","O2",3,"Fe2O3","Iron(III) oxide",-824.2,1800,"Fe combustion."),
    ("Iron","Fe",3,"Oxygen","O2",2,"Fe3O4","Iron(II,III) oxide",-1118.4,2000,"Fe → Fe3O4 combustion."),
    ("Silicon","Si",1,"Oxygen","O2",1,"SiO2","Silicon dioxide",-910.9,2800,"Si combustion."),
    ("Chromium","Cr",4,"Oxygen","O2",3,"Cr2O3","Chromium(III) oxide",-1134.7,2500,"Cr combustion."),
    ("Copper","Cu",2,"Oxygen","O2",1,"CuO","Copper(II) oxide",-157.3,1200,"Cu oxidation."),
    ("Zinc","Zn",2,"Oxygen","O2",1,"ZnO","Zinc oxide",-350.5,2000,"Zn combustion. White smoke."),
    ("Tungsten","W",1,"Oxygen","O2",3/2,"WO3","Tungsten trioxide",-842.9,3000,"W oxidation."),
    ("Molybdenum","Mo",2,"Oxygen","O2",3,"MoO3","Molybdenum trioxide",-1745.1,3200,"Mo combustion."),
    ("Nickel","Ni",2,"Oxygen","O2",1,"NiO","Nickel oxide",-239.7,2000,"Ni oxidation."),
    ("Cobalt","Co",3,"Oxygen","O2",4/3,"Co3O4","Cobalt oxide",-891.0,2200,"Co oxidation."),
    ("Tin","Sn",1,"Oxygen","O2",1,"SnO2","Tin dioxide",-580.7,2500,"Sn combustion."),
    ("Manganese","Mn",3,"Oxygen","O2",1,"MnO2","Manganese dioxide",-520.0,2300,"Mn oxidation."),
    ("Antimony","Sb",4,"Oxygen","O2",3,"Sb2O3","Antimony trioxide",-713.7,2400,"Sb combustion."),
    ("Bismuth","Bi",4,"Oxygen","O2",3,"Bi2O3","Bismuth trioxide",-573.9,1600,"Bi combustion."),
    ("Hafnium","Hf",1,"Oxygen","O2",1,"HfO2","Hafnium dioxide",-1144.7,3900,"Hf combustion — EFI ignition."),
    ("Aluminium hydride","AlH3",4,"Oxygen","O2",3,"Al2O3+H2O","Al2O3 + 3 H2O",-2200.0,3800,"AlH3 combustion — very high energy."),
]


def generate_metal_combustions() -> list[dict]:
    reactions = []
    for (m, mf, ms, o, of, os, prod, pname, dH, T_ad, note) in _METAL_COMBUSTIONS:
        eq = f"{ms:.3g} {mf} + {os:.3g} {of} → {prod}"
        reactions.append(_r(
            f"{m} combustion in O2",
            "combustion", "metal_fuel", eq,
            [_react(m, mf, ms), _react(o, of, os)],
            [_react(pname, prod, None)],
            dH=dH, T_ad=T_ad, notes=note,
            refs="JANAF tables", sub="metal_combustion",
        ))
    return reactions


# ─────────────────────────────────────────────────────────────────────────────
# 5. PYROTECHNIC / REDOX REACTIONS
# ─────────────────────────────────────────────────────────────────────────────

_PYROTECHNIC_RXNS = [
    # Black powder
    _r("Black powder deflagration","redox","pyrotechnic",
       "2 KNO3 + S + 3 C → K2S + N2 + 3 CO2",
       [_react("Potassium nitrate","KNO3",2),_react("Sulfur","S",1),_react("Carbon","C",3)],
       [_react("Potassium sulfide","K2S",1),_react("Nitrogen","N2",1),_react("Carbon dioxide","CO2",3)],
       dH=-2930.0*0.001*40, T_ad=2500.0,
       notes="Classic black-powder deflagration. Actual products more complex.",refs="Meyer 2007"),
    _r("Black powder (alternative route)","redox","pyrotechnic",
       "10 KNO3 + 3 S + 8 C → 2 K2CO3 + 3 K2SO4 + 6 CO2 + 5 N2",
       [_react("KNO3","KNO3",10),_react("Sulfur","S",3),_react("Carbon","C",8)],
       [_react("K2CO3","K2CO3",2),_react("K2SO4","K2SO4",3),
        _react("CO2","CO2",6),_react("N2","N2",5)],
       notes="Alternative balanced black-powder equation."),
    # MTV flare
    _r("MTV flare reaction","redox","pyrotechnic",
       "6 Mg + (C2F4)n → 6 MgF2 + 2n C",
       [_react("Magnesium","Mg",6),_react("PTFE","(C2F4)n",1)],
       [_react("Magnesium fluoride","MgF2",6),_react("Carbon","C",None)],
       dH=-9600.0, T_ad=4000.0,
       notes="MTV flare. Mg + PTFE reaction. Very bright IR emission.",refs="Akhavan 2011"),
    # Mg/KNO3
    _r("Mg / KNO3 pyrotechnic","redox","pyrotechnic",
       "5 Mg + 2 KNO3 → 5 MgO + K2O + N2",
       [_react("Magnesium","Mg",5),_react("Potassium nitrate","KNO3",2)],
       [_react("Magnesium oxide","MgO",5),_react("Potassium oxide","K2O",1),_react("Nitrogen","N2",1)],
       dH=-5000.0, T_ad=3000.0,
       notes="Flash powder component. Very energetic."),
    # Al/KNO3
    _r("Al / KNO3 flash powder","redox","pyrotechnic",
       "10 Al + 6 KNO3 → 5 Al2O3 + 3 K2O + 3 N2",
       [_react("Aluminium","Al",10),_react("KNO3","KNO3",6)],
       [_react("Aluminium oxide","Al2O3",5),_react("K2O","K2O",3),_react("N2","N2",3)],
       T_ad=3500.0, notes="Flash powder composition."),
    # Al/Ba(NO3)2 illuminating
    _r("Al / Ba(NO3)2 illuminating flare","redox","pyrotechnic",
       "10 Al + 3 Ba(NO3)2 → 5 Al2O3 + 3 BaO + 3 N2",
       [_react("Aluminium","Al",10),_react("Barium nitrate","Ba(NO3)2",3)],
       [_react("Al2O3","Al2O3",5),_react("BaO","BaO",3),_react("N2","N2",3)],
       T_ad=2800.0, notes="Illuminating flare. BaO provides bright white light."),
    # Zr/KClO4 (ZPP)
    _r("ZPP initiator reaction","redox","pyrotechnic",
       "2 Zr + KClO4 → ZrO2 + ZrCl + KO (simplified)",
       [_react("Zirconium","Zr",2),_react("Potassium perchlorate","KClO4",1)],
       [_react("Zirconium dioxide","ZrO2",1),_react("Potassium chloride","KCl",1)],
       dH=-1690.0, T_ad=4000.0,
       notes="ZPP initiator. Very reliable low-energy activation.",refs=""),
    # B/KNO3
    _r("B / KNO3 igniter","redox","pyrotechnic",
       "4 B + 3 KNO3 → B2O3 + K3BO3 + 3/2 N2",
       [_react("Boron","B",4),_react("KNO3","KNO3",3)],
       [_react("B2O3","B2O3",1),_react("K3BO3","K3BO3",1),_react("N2","N2",1.5)],
       dH=-2250.0, T_ad=3100.0,
       notes="Standard BKNO3 igniter composition."),
    # Thermite-type pyrotechnics
    _r("Mg / Fe2O3 delay composition","redox","pyrotechnic",
       "3 Mg + Fe2O3 → 3 MgO + 2 Fe",
       [_react("Magnesium","Mg",3),_react("Iron oxide","Fe2O3",1)],
       [_react("MgO","MgO",3),_react("Iron","Fe",2)],
       dH=-988.0, T_ad=3200.0, notes="Mg/Fe2O3 delay composition."),
    # Sb2S3 / KClO3 match head
    _r("Match head (Sb2S3 / KClO3)","redox","pyrotechnic",
       "Sb2S3 + KClO3 → Sb2O3 + SO3 + KCl (simplified)",
       [_react("Antimony sulfide","Sb2S3",1),_react("Potassium chlorate","KClO3",1)],
       [_react("Sb2O3","Sb2O3",1),_react("SO3","SO3",1),_react("KCl","KCl",1)],
       notes="Friction-match initiation (historical). KClO3 very sensitive composition."),
    # White phosphorus oxidation
    _r("White phosphorus ignition in air","redox","pyrotechnic",
       "P4 + 5 O2 → P4O10",
       [_react("White phosphorus","P4",1),_react("Oxygen","O2",5)],
       [_react("Phosphorus pentoxide","P4O10",1)],
       dH=-2984.0, T_ad=2700.0,
       notes="WP spontaneous ignition in air (T_ign≈34 °C). Incendiary munition."),
    # Mg/CO2 reaction (fire extinguisher hazard)
    _r("Magnesium burns in CO2","redox","pyrotechnic",
       "2 Mg + CO2 → 2 MgO + C",
       [_react("Magnesium","Mg",2),_react("Carbon dioxide","CO2",1)],
       [_react("MgO","MgO",2),_react("Carbon","C",1)],
       dH=-810.0, T_ad=4000.0,
       notes="Mg burns in CO2. CO2 extinguishers worsen Mg fires."),
    # Al/Fe2O3 delay
    _r("Al/Fe2O3 thermite delay","redox","pyrotechnic",
       "2 Al + Fe2O3 → Al2O3 + 2 Fe",
       [_react("Aluminium","Al",2),_react("Iron oxide","Fe2O3",1)],
       [_react("Al2O3","Al2O3",1),_react("Iron","Fe",2)],
       dH=-851.5, T_ad=2860.0,
       notes="Classic thermite delay/incendiary.",refs="Meyer 2007"),
    # Aluminium/AP primary combustion
    _r("Al combustion with AP (composite propellant — simplified)","redox","propellant",
       "2 Al + 3 NH4ClO4 → Al2O3 + 6 H2O + 3/2 N2 + 3/2 Cl2",
       [_react("Aluminium","Al",2),_react("Ammonium perchlorate","NH4ClO4",3)],
       [_react("Al2O3","Al2O3",1),_react("H2O","H2O",6),
        _react("N2","N2",1.5),_react("Cl2","Cl2",1.5)],
       dH=-8500.0, T_ad=3400.0,
       notes="Simplified AP/Al propellant reaction. Real products also include HCl, NO.",refs="Kubota 2015"),
    # HTPB/AP/Al Composite SRM
    _r("HTPB/AP/Al composite propellant combustion","redox","propellant",
       "HTPB + 18 NH4ClO4 + 4 Al → products",
       [_react("HTPB","(C4H6)n",1),_react("AP","NH4ClO4",18),_react("Al","Al",4)],
       [_react("Al2O3","Al2O3",2),_react("CO2","CO2",None),
        _react("H2O","H2O",None),_react("N2","N2",None),_react("HCl","HCl",None)],
       T_ad=3500.0,
       notes="Representative composite propellant (68% AP, 18% Al, 14% HTPB+curative). Isp≈265 s SL.",
       refs="Kubota 2015"),
    # Double-base propellant (NC/NG)
    _r("Double-base NC/NG propellant combustion","redox","propellant",
       "NC + NG → CO2 + H2O + N2 + CO + traces HNO",
       [_react("Nitrocellulose","NC",1),_react("Nitroglycerin","NG",1)],
       [_react("CO2","CO2",None),_react("H2O","H2O",None),_react("N2","N2",None)],
       T_ad=2900.0,
       notes="Double-base propellant combustion. Low signature.",refs="Agrawal 2010"),
    # ADN/GAP propellant
    _r("ADN/GAP propellant combustion","redox","propellant",
       "ADN + GAP + binder → N2 + H2O + CO2",
       [_react("ADN","H4N4O4",3),_react("GAP","(C3H5N3O)n",1)],
       [_react("N2","N2",None),_react("H2O","H2O",None),_react("CO2","CO2",None)],
       T_ad=2400.0,
       notes="Green/halogen-free propellant. Isp≈255 s. Lower T_c than AP-based."),
    # HNF propellant
    _r("HNF-based propellant combustion","redox","propellant",
       "HNF + GAP → N2 + CO2 + H2O",
       [_react("HNF","CH5N5O6",1),_react("GAP","(C3H5N3O)n",1)],
       [_react("N2","N2",None),_react("H2O","H2O",None)],
       T_ad=2800.0,
       notes="HNF-based green propellant. Higher performance than ADN-based."),
]


# ─────────────────────────────────────────────────────────────────────────────
# 6. FORMATION REACTIONS (reference reactions for Hf)
# ─────────────────────────────────────────────────────────────────────────────

_FORMATION_RXNS = [
    _r("Formation of RDX","formation","explosive",
       "3 C + 3 H2 + 3 N2 + 3 O2 → C3H6N6O6",
       [_react("C",   "C", 3),_react("H2","H2",3),_react("N2","N2",3),_react("O2","O2",3)],
       [_react("RDX","C3H6N6O6",1)],
       dH=86.3, notes="Standard enthalpy of formation. Hf=+86.3 kJ/mol.",refs="NIST"),
    _r("Formation of HMX","formation","explosive",
       "4 C + 4 H2 + 4 N2 + 4 O2 → C4H8N8O8",
       [_react("C","C",4),_react("H2","H2",4),_react("N2","N2",4),_react("O2","O2",4)],
       [_react("HMX","C4H8N8O8",1)],
       dH=74.8,refs="NIST"),
    _r("Formation of TNT","formation","explosive",
       "7 C + 5/2 H2 + 3/2 N2 + 3 O2 → C7H5N3O6",
       [_react("C","C",7),_react("H2","H2",2.5),_react("N2","N2",1.5),_react("O2","O2",3)],
       [_react("TNT","C7H5N3O6",1)],
       dH=-295.4,refs="NIST"),
    _r("Formation of PETN","formation","explosive",
       "5 C + 4 H2 + 2 N2 + 6 O2 → C5H8N4O12",
       [_react("C","C",5),_react("H2","H2",4),_react("N2","N2",2),_react("O2","O2",6)],
       [_react("PETN","C5H8N4O12",1)],
       dH=-538.5,refs="NIST"),
    _r("Formation of NG","formation","explosive",
       "3 C + 5/2 H2 + 3/2 N2 + 9/2 O2 → C3H5N3O9",
       [_react("C","C",3),_react("H2","H2",2.5),_react("N2","N2",1.5),_react("O2","O2",4.5)],
       [_react("Nitroglycerin","C3H5N3O9",1)],
       dH=-364.0,refs="NIST"),
    _r("Formation of TATB","formation","explosive",
       "6 C + 3 H2 + 3 N2 + 3 O2 → C6H6N6O6",
       [_react("C","C",6),_react("H2","H2",3),_react("N2","N2",3),_react("O2","O2",3)],
       [_react("TATB","C6H6N6O6",1)],
       dH=-601.0,refs="NIST"),
    _r("Formation of CL-20","formation","explosive",
       "6 C + 3 H2 + 6 N2 + 6 O2 → C6H6N12O12",
       [_react("C","C",6),_react("H2","H2",3),_react("N2","N2",6),_react("O2","O2",6)],
       [_react("CL-20","C6H6N12O12",1)],
       dH=377.0,refs="Nielsen 1998"),
    _r("Formation of FOX-7","formation","explosive",
       "2 C + 2 H2 + 2 N2 + 2 O2 → C2H4N4O4",
       [_react("C","C",2),_react("H2","H2",2),_react("N2","N2",2),_react("O2","O2",2)],
       [_react("FOX-7","C2H4N4O4",1)],
       dH=-134.0,refs="Bemm & Östmark 1998"),
    _r("Formation of NTO","formation","explosive",
       "2 C + H2 + 2 N2 + 3/2 O2 → C2H2N4O3",
       [_react("C","C",2),_react("H2","H2",1),_react("N2","N2",2),_react("O2","O2",1.5)],
       [_react("NTO","C2H2N4O3",1)],
       dH=-181.0,refs="NIST"),
    _r("Formation of AP","formation","oxidiser",
       "N2 + 2 H2 + Cl2 + 2 O2 → NH4ClO4",
       [_react("N2","N2",1),_react("H2","H2",2),_react("Cl2","Cl2",1),_react("O2","O2",2)],
       [_react("AP","NH4ClO4",1)],
       dH=-295.0,refs="NIST"),
    _r("Formation of AN","formation","oxidiser",
       "N2 + 2 H2 + O2 → NH4NO3 (approx)",
       [_react("N2","N2",1),_react("H2","H2",2),_react("O2","O2",1)],
       [_react("Ammonium nitrate","NH4NO3",1)],
       dH=-365.6,refs="NIST"),
    _r("Formation of KNO3","formation","oxidiser",
       "K + 1/2 N2 + 3/2 O2 → KNO3",
       [_react("K","K",1),_react("N2","N2",0.5),_react("O2","O2",1.5)],
       [_react("Potassium nitrate","KNO3",1)],
       dH=-494.6,refs="NIST"),
    _r("Formation of lead azide","formation","explosive",
       "Pb + 3 N2 → PbN6 + decomp (spontaneous above 315 °C)",
       [_react("Lead","Pb",1),_react("N2","N2",3)],
       [_react("Lead azide","N6Pb",1)],
       notes="Endothermic formation from elements. Usually prepared wet from PbAc2 + NaN3.",refs="Fordham 1980"),
    _r("Formation of water","formation","inorganic",
       "H2 + 1/2 O2 → H2O",
       [_react("Hydrogen","H2",1),_react("Oxygen","O2",0.5)],
       [_react("Water","H2O",1)],
       dH=-285.8,refs="JANAF"),
    _r("Formation of CO2","formation","inorganic",
       "C + O2 → CO2",
       [_react("Carbon","C",1),_react("Oxygen","O2",1)],
       [_react("Carbon dioxide","CO2",1)],
       dH=-393.5,refs="JANAF"),
    _r("Formation of CO","formation","inorganic",
       "C + 1/2 O2 → CO",
       [_react("Carbon","C",1),_react("Oxygen","O2",0.5)],
       [_react("Carbon monoxide","CO",1)],
       dH=-110.5,refs="JANAF"),
    _r("Formation of Al2O3","formation","inorganic",
       "4 Al + 3 O2 → 2 Al2O3",
       [_react("Aluminium","Al",4),_react("Oxygen","O2",3)],
       [_react("Aluminium oxide","Al2O3",2)],
       dH=-3351.4,refs="JANAF"),
    _r("Formation of MgO","formation","inorganic",
       "2 Mg + O2 → 2 MgO",
       [_react("Magnesium","Mg",2),_react("Oxygen","O2",1)],
       [_react("Magnesium oxide","MgO",2)],
       dH=-1203.2,refs="JANAF"),
    _r("Formation of HCl","formation","inorganic",
       "1/2 H2 + 1/2 Cl2 → HCl",
       [_react("H2","H2",0.5),_react("Cl2","Cl2",0.5)],
       [_react("HCl","HCl",1)],
       dH=-92.3,refs="JANAF"),
    _r("Formation of B2O3","formation","inorganic",
       "4 B + 3 O2 → 2 B2O3",
       [_react("Boron","B",4),_react("Oxygen","O2",3)],
       [_react("Diboron trioxide","B2O3",2)],
       dH=-2549.7,refs="JANAF"),
    _r("Formation of ZrO2","formation","inorganic",
       "Zr + O2 → ZrO2",
       [_react("Zirconium","Zr",1),_react("Oxygen","O2",1)],
       [_react("Zirconium dioxide","ZrO2",1)],
       dH=-1100.6,refs="JANAF"),
]


# ─────────────────────────────────────────────────────────────────────────────
# 7. HYDROLYSIS / AGEING / STABILITY REACTIONS
# ─────────────────────────────────────────────────────────────────────────────

_STABILITY_RXNS = [
    _r("PETN hydrolysis","hydrolysis","explosive",
       "C5H8N4O12 + 4 H2O → C5H12O4 + 4 HNO3",
       [_react("PETN","C5H8N4O12",1),_react("Water","H2O",4)],
       [_react("Pentaerythritol","C5H12O4",1),_react("Nitric acid","HNO3",4)],
       conditions="Acidic/basic conditions",
       notes="PETN hydrolysis. Accelerated by acid/base; stabilisers prevent autocatalysis.",sub="ageing"),
    _r("NG acidic decomposition","hydrolysis","explosive",
       "C3H5N3O9 + 3 H2O → C3H8O3 + 3 HNO3",
       [_react("Nitroglycerin","C3H5N3O9",1),_react("Water","H2O",3)],
       [_react("Glycerol","C3H8O3",1),_react("Nitric acid","HNO3",3)],
       conditions="Acid-catalysed",
       notes="NG hydrolysis. Produces glycerol + HNO3.",sub="ageing"),
    _r("NC autocatalytic decomposition","hydrolysis","explosive",
       "[C6H7(NO3)n O2]x → CO2 + H2O + N2 + NOx + HNO3",
       [_react("Nitrocellulose","NC",1)],[],
       conditions="Elevated T, acid-catalysed",
       notes="NC denitration. HNO3 produced acts as autocatalyst. Stabiliser essential.",sub="ageing"),
    _r("DPA stabilisation with NO2","redox","stabiliser",
       "C12H11N + NO2 → C12H10N2O2 (2-NDPA or 4-NDPA)",
       [_react("Diphenylamine","C12H11N",1),_react("Nitrogen dioxide","NO2",1)],
       [_react("2-NDPA","C12H10N2O2",1)],
       notes="DPA reacts with NO2/HNO3 to form 2-NDPA/4-NDPA. Stabilisation mechanism.",
       refs="NATO AOP-48",sub="stabilisation"),
    _r("4-NDPA further nitration","redox","stabiliser",
       "C12H10N2O2 + NO2 → C12H9N3O4 (DNDPA)",
       [_react("4-NDPA","C12H10N2O2",1),_react("NO2","NO2",1)],
       [_react("2,4-DNDPA","C12H9N3O4",1)],
       notes="Secondary stabiliser product.",sub="stabilisation"),
    _r("Ethyl centralite (EC) stabilisation","redox","stabiliser",
       "EC + HNO3 → nitroso-EC + H2O",
       [_react("Ethyl centralite","C17H20N2O",1),_react("Nitric acid","HNO3",1)],
       [_react("Nitroso-EC","C17H19N3O2",1),_react("Water","H2O",1)],
       notes="EC acid scavenging mechanism.",refs="Brill 2003",sub="stabilisation"),
    _r("AP + water moisture uptake","hydrolysis","oxidiser",
       "NH4ClO4 + H2O ⇌ NH4ClO4·H2O",
       [_react("AP","NH4ClO4",1),_react("Water","H2O",1)],
       [_react("Hydrated AP","NH4ClO4·H2O",1)],
       conditions="Relative humidity >73%",
       notes="AP hygroscopicity at high RH causes agglomeration and propellant degradation.",sub="ageing"),
    _r("HTPB oxidative ageing","redox","binder",
       "HTPB-diene + O2 → HTPB-hydroperoxide",
       [_react("HTPB unsaturated chain","(C4H6)n",1),_react("O2","O2",1)],
       [_react("HTPB hydroperoxide","(C4H6O2)n",1)],
       notes="Thermal/UV-induced HTPB oxidation. Leads to chain scission and stiffening.",sub="ageing"),
    _r("Urethane bond hydrolysis","hydrolysis","binder",
       "-NH-CO-O- + H2O → -NH2 + HO- + CO2",
       [_react("Polyurethane linkage","urethane",1),_react("Water","H2O",1)],
       [_react("Amine","amine",1),_react("Alcohol","alcohol",1),_react("CO2","CO2",1)],
       conditions="Elevated T, acid/base",
       notes="PU bond hydrolysis. Long-term ageing of cured propellant.",sub="ageing"),
    _r("AN crystal phase IV-III transition","redox","oxidiser",
       "AN(IV) ⇌ AN(III)",
       [_react("AN phase IV","NH4NO3-IV",1)],
       [_react("AN phase III","NH4NO3-III",1)],
       conditions="~32 °C",
       notes="Highly reversible IV↔III transition. Causes dimensional cycling and cracking.",sub="phase"),
    _r("AN phase III-II transition","redox","oxidiser",
       "AN(III) ⇌ AN(II)",
       [_react("AN phase III","NH4NO3-III",1)],
       [_react("AN phase II","NH4NO3-II",1)],
       conditions="~84 °C",
       notes="Phase transition. Causes density change of ~0.5%.",sub="phase"),
    _r("Lead azide ageing mechanism","hydrolysis","explosive",
       "Pb(N3)2 + H2O + CO2 → PbCO3 + HN3",
       [_react("Lead azide","N6Pb",1),_react("Water","H2O",1),_react("CO2","CO2",1)],
       [_react("Lead carbonate","PbCO3",1),_react("Hydrazoic acid","HN3",2)],
       notes="Moist air ageing. Produces hydrazoic acid (toxic).",sub="ageing"),
    _r("EGDN evaporation (volatile)","decomposition","explosive",
       "EGDN(liq) → EGDN(g)",
       [_react("EGDN liquid","C2H4N2O6",1)],
       [_react("EGDN vapour","C2H4N2O6",1)],
       notes="EGDN high volatility (vapour pressure ~74 Pa at 20°C). Significant ageing loss.",sub="ageing"),
    _r("Ferrocene migration in HTPB","decomposition","burn_rate_modifier",
       "Fe(Cp)2(in propellant) → Fe(Cp)2(surface or interface)",
       [_react("Ferrocene","C10H10Fe",1)],[],
       notes="Ferrocene migration in HTPB propellants leads to non-uniform burn rate over time.",sub="ageing"),
]


# ─────────────────────────────────────────────────────────────────────────────
# 8. SYNTHESIS / PREPARATION REACTIONS
# ─────────────────────────────────────────────────────────────────────────────

_SYNTHESIS_RXNS = [
    _r("RDX synthesis (Bachmann)","synthesis","explosive",
       "CH2O + NH4NO3 + Ac2O + HNO3 → RDX + acetic acid + H2O",
       [_react("Formaldehyde","CH2O",3),_react("Ammonium nitrate","NH4NO3",3),
        _react("Acetic anhydride","Ac2O",None),_react("Nitric acid","HNO3",None)],
       [_react("RDX","C3H6N6O6",1),_react("Acetic acid","CH3COOH",None)],
       conditions="0–10 °C, controlled addition",
       notes="Bachmann RDX process. Commercial manufacturing route.",refs="Millar & Lyman 1952"),
    _r("RDX synthesis (Woolwich)","synthesis","explosive",
       "Hexamine + HNO3 → RDX + NH4NO3 + HCHO",
       [_react("Hexamethylenetetramine","C6H12N4",1),
        _react("Nitric acid","HNO3",None)],
       [_react("RDX","C3H6N6O6",1),_react("Ammonium nitrate","NH4NO3",None)],
       conditions="Mixed acid nitration",
       notes="K process (direct nitrolysis of hexamine).",refs="Cooper 1996"),
    _r("PETN synthesis","synthesis","explosive",
       "C(CH2OH)4 + 4 HNO3 → C(CH2ONO2)4 + 4 H2O",
       [_react("Pentaerythritol","C5H12O4",1),_react("Nitric acid (fuming)","HNO3",4)],
       [_react("PETN","C5H8N4O12",1),_react("Water","H2O",4)],
       conditions="Mixed acid, <10 °C",
       notes="Direct nitration of pentaerythritol. Main PETN route.",refs="Cooper 1996"),
    _r("NG synthesis","synthesis","explosive",
       "C3H5(OH)3 + 3 HNO3 → C3H5(ONO2)3 + 3 H2O",
       [_react("Glycerol","C3H8O3",1),_react("Nitric acid","HNO3",3)],
       [_react("Nitroglycerin","C3H5N3O9",1),_react("Water","H2O",3)],
       conditions="Mixed H2SO4/HNO3, <10 °C",
       notes="Nobel's NG synthesis. Highly exothermic — controlled addition essential.",refs="Cooper 1996"),
    _r("TNT nitration (3rd stage)","synthesis","explosive",
       "C7H7NO2 + 2 HNO3 → C7H5N3O6 + 2 H2O (final stage)",
       [_react("Dinitrotoluene","C7H6N2O4",1),_react("Nitric acid","HNO3",2)],
       [_react("TNT","C7H5N3O6",1),_react("Water","H2O",2)],
       conditions="Mixed acid (oleum), 60–70 °C",
       notes="Third nitration step of toluene → DNT → TNT.",refs="Cooper 1996"),
    _r("GAP synthesis from ECH","synthesis","binder",
       "ECH + NaN3 → poly(glycidyl azide)",
       [_react("Epichlorohydrin","C3H5ClO",1),_react("Sodium azide","NaN3",1)],
       [_react("GAP","(C3H5N3O)n",1),_react("NaCl","NaCl",1)],
       conditions="DMSO solvent, K2CO3 base",
       notes="GAP synthesis via azidation of poly(ECH) or direct ring-opening.",refs="Manser 1984"),
    _r("Lead azide wet precipitation","synthesis","explosive",
       "Pb(OAc)2 + 2 NaN3 → Pb(N3)2↓ + 2 NaOAc",
       [_react("Lead acetate","Pb(OAc)2",1),_react("Sodium azide","NaN3",2)],
       [_react("Lead azide","N6Pb",1),_react("Sodium acetate","NaOAc",2)],
       conditions="Aqueous, pH controlled, dextrin stabiliser",
       notes="Standard wet precipitation of RD-1333 lead azide. Dextrin prevents sensitisation.",
       refs="Fordham 1980"),
    _r("AP synthesis (Löwendal)","synthesis","oxidiser",
       "NH3 + HClO4 → NH4ClO4",
       [_react("Ammonia","NH3",1),_react("Perchloric acid","HClO4",1)],
       [_react("AP","NH4ClO4",1)],
       notes="Direct neutralisation. Large-scale AP production route.",refs="MIL-A-20653"),
    _r("AN synthesis","synthesis","oxidiser",
       "NH3 + HNO3 → NH4NO3",
       [_react("Ammonia","NH3",1),_react("Nitric acid","HNO3",1)],
       [_react("Ammonium nitrate","NH4NO3",1)],
       dH=-82.0,conditions="Aqueous neutralisation, ~200 °C",
       notes="Industrial AN synthesis. Haber-Bosch derived route.",refs=""),
    _r("HTPB polymerisation","synthesis","binder",
       "n C4H6 → HTPB (free-radical polymerisation)",
       [_react("1,3-Butadiene","C4H6",None)],
       [_react("HTPB","(C4H6)n",1)],
       conditions="Free-radical, AIBN, THF",
       notes="HTPB synthesis by free-radical polymerisation of butadiene.",refs="Kubota 2015"),
    _r("HTPB + MDI curing","synthesis","binder",
       "HTPB-OH + MDI → HTPB-urethane network",
       [_react("HTPB diol","HTPB",1),_react("MDI","C15H10N2O2",1)],
       [_react("PU network","PU",1)],
       conditions="65 °C, NCO/OH = 0.8–1.0",
       notes="Propellant binder curing. Rate controlled by DBTDL catalyst.",refs=""),
    _r("Nitrocellulose nitration","synthesis","explosive",
       "C6H10O5 + 3 HNO3 → C6H7O2(ONO2)3 + 3 H2O",
       [_react("Cellulose repeat unit","C6H10O5",1),_react("Nitric acid","HNO3",3)],
       [_react("Nitrocellulose","C6H7N3O11",1),_react("Water","H2O",3)],
       conditions="Mixed acid (HNO3/H2SO4), <30 °C",
       notes="NC nitration — degree of substitution controlled by acid ratio.",refs="Agrawal 2010"),
    _r("KMnO4 reduction","redox","pyrotechnic",
       "2 KMnO4 + 3 Mg → 2 KMnO3 + 3 MgO (fire starter igniter)",
       [_react("Potassium permanganate","KMnO4",2),_react("Magnesium","Mg",3)],
       [_react("KMnO3","KMnO3",2),_react("MgO","MgO",3)],
       notes="Glycerol/KMnO4 and Mg/KMnO4 igniters."),
    _r("Picric acid synthesis","synthesis","explosive",
       "C6H6 + 3 HNO3 → C6H3(NO2)3OH + 3 H2O (3-step)",
       [_react("Phenol","C6H5OH",1),_react("Nitric acid","HNO3",3)],
       [_react("Picric acid","C6H3N3O7",1),_react("Water","H2O",3)],
       conditions="Mixed acid, staged nitration",
       notes="Via phenol nitrosation then nitration. Lyddite source."),
    _r("Ammonium dinitramide synthesis","synthesis","oxidiser",
       "NH4HSO4 + N2O5 → NH4N(NO2)2 + H2SO4 (simplified)",
       [_react("Ammonium bisulfate","NH4HSO4",1),_react("Dinitrogen pentoxide","N2O5",1)],
       [_react("ADN","H4N4O4",1),_react("H2SO4","H2SO4",1)],
       conditions="-20 to 0 °C",
       notes="Nizhnik synthesis of ADN. Key step in ADN manufacturing.",refs="Lundin 1995"),
]


# ─────────────────────────────────────────────────────────────────────────────
# 9. ADDITIONAL SYSTEMATIC OXIDISER + FUEL MATRIX REACTIONS
#    Each fuel reacted with each of the listed oxidiser systems
# ─────────────────────────────────────────────────────────────────────────────

_OXIDISER_SYSTEMS = [
    ("AP",          "NH4ClO4", "Ammonium perchlorate"),
    ("KNO3",        "KNO3",    "Potassium nitrate"),
    ("AN",          "NH4NO3",  "Ammonium nitrate"),
    ("KClO4",       "KClO4",   "Potassium perchlorate"),
    ("NaN",         "NaNO3",   "Sodium nitrate"),
    ("Ba(NO3)2",    "BaN2O6",  "Barium nitrate"),
    ("Sr(NO3)2",    "N2O6Sr",  "Strontium nitrate"),
    ("ADN",         "H4N4O4",  "ADN oxidiser"),
    ("HNF",         "CH5N5O6", "HNF oxidiser"),
    ("N2O",         "N2O",     "Nitrous oxide"),
]

_EXTRA_FUELS = [
    ("Aluminium",      "Al",   "Metal fuel"),
    ("Magnesium",      "Mg",   "Metal fuel"),
    ("Boron",          "B",    "Metal fuel"),
    ("Zirconium",      "Zr",   "Metal fuel"),
    ("Silicon",        "Si",   "Metal fuel"),
    ("Carbon (charcoal)","C",  "Carbon fuel"),
    ("Graphite",       "C",    "Carbon fuel"),
    ("Red phosphorus", "P",    "Non-metal fuel"),
    ("Sulfur",         "S8",   "Non-metal fuel"),
    ("Titanium",       "Ti",   "Metal fuel"),
    ("Iron",           "Fe",   "Metal fuel"),
    ("Magnesium-Al alloy","AlMg","Metal alloy fuel"),
    ("HTPB",           "(C4H6)n","Polymer binder"),
    ("GAP",            "(C3H5N3O)n","Energetic binder"),
    ("Nitrocellulose", "NC",   "Energetic binder"),
    ("Nitromethane",   "CH3NO2","Liquid fuel"),
    ("Hydrazine",      "N2H4", "Liquid fuel"),
    ("Kerosene",       "C12H24","Liquid fuel"),
    ("Sucrose",        "C12H22O11","Carbohydrate fuel"),
    ("Lactose",        "C12H22O11","Carbohydrate fuel"),
]


def generate_oxidiser_fuel_matrix() -> list[dict]:
    """Generate one reaction entry per oxidiser/fuel pair."""
    reactions = []
    for (ox_short, ox_form, ox_name) in _OXIDISER_SYSTEMS:
        for (fuel_name, fuel_form, fuel_cat) in _EXTRA_FUELS:
            eq = f"{fuel_form} + {ox_form} → products (combustion system)"
            dH_note = "Heats estimated from literature or CEA."
            reactions.append(_r(
                f"{fuel_name} / {ox_short} propellant system",
                "combustion", "propellant",
                eq,
                [_react(fuel_name, fuel_form, 1.0),
                 _react(ox_name, ox_form, None)],
                [],
                notes=f"{fuel_cat} reacted with {ox_name}. {dH_note}",
                refs="Kubota 2015; CEA NASA",
                sub="propellant_system",
            ))
    return reactions


# ─────────────────────────────────────────────────────────────────────────────
# 10. ADDITIONAL REDOX / MISCELLANEOUS REACTIONS
# ─────────────────────────────────────────────────────────────────────────────

_MISC_RXNS = [
    _r("Water-gas shift reaction","redox","industrial",
       "CO + H2O ⇌ CO2 + H2",
       [_react("CO","CO",1),_react("H2O","H2O",1)],
       [_react("CO2","CO2",1),_react("H2","H2",1)],
       dH=-41.2,conditions="350–500 °C, Fe/Cr catalyst",
       notes="Relevant to rich-combustion product equilibria.",refs="NIST"),
    _r("CO combustion","redox","industrial",
       "2 CO + O2 → 2 CO2",
       [_react("CO","CO",2),_react("O2","O2",1)],
       [_react("CO2","CO2",2)],
       dH=-566.0,notes="CO afterburning in propellant plumes.",refs="JANAF"),
    _r("H2 combustion","redox","industrial",
       "H2 + 1/2 O2 → H2O",
       [_react("H2","H2",1),_react("O2","O2",0.5)],
       [_react("H2O","H2O",1)],
       dH=-241.8,notes="Hydrogen combustion (gas phase).",refs="JANAF"),
    _r("NO → NO2 oxidation","redox","industrial",
       "2 NO + O2 → 2 NO2",
       [_react("NO","NO",2),_react("O2","O2",1)],
       [_react("NO2","NO2",2)],
       dH=-114.4,notes="NOx equilibrium relevant to propellant combustion."),
    _r("Boudouard equilibrium","redox","industrial",
       "C + CO2 ⇌ 2 CO",
       [_react("C","C",1),_react("CO2","CO2",1)],
       [_react("CO","CO",2)],
       dH=172.4,conditions=">700 °C",
       notes="Carbon gasification. Relevant in carbon-rich explosive detonations.",refs="JANAF"),
    _r("Steam reforming of methane","redox","industrial",
       "CH4 + H2O → CO + 3 H2",
       [_react("Methane","CH4",1),_react("Water","H2O",1)],
       [_react("CO","CO",1),_react("H2","H2",3)],
       dH=206.2,notes="Reference reaction for combustion chemistry."),
    _r("Sulfur trioxide formation","redox","industrial",
       "2 SO2 + O2 ⇌ 2 SO3",
       [_react("SO2","SO2",2),_react("O2","O2",1)],
       [_react("SO3","SO3",2)],
       dH=-197.8,notes="Sulfur combustion intermediate."),
    _r("Detonation of TNT/Al (Tritonal)","redox","explosive",
       "Tritonal → CO2 + H2O + Al2O3 + N2 (enhanced blast)",
       [_react("Tritonal (80/20 TNT/Al)","N/A",1)],[],
       T_ad=3700.0,
       notes="Al reacts with CO from TNT detonation products, enhancing blast.",refs="Cooper 1996"),
    _r("Detonation of RDX/Al mixture","redox","explosive",
       "RDX/Al → CO2 + H2O + Al2O3 + N2 (aluminised RDX)",
       [_react("RDX","C3H6N6O6",3),_react("Al","Al",1)],
       [_react("CO2","CO2",None),_react("H2O","H2O",None),
        _react("Al2O3","Al2O3",None),_react("N2","N2",None)],
       T_ad=4000.0,
       notes="Aluminised explosive. Secondary Al reaction with CO and H2O boosts blast."),
    _r("Zr + N2 reaction (high T)","redox","metal_fuel",
       "Zr + N2 → ZrN2 (partial nitriding)",
       [_react("Zr","Zr",1),_react("N2","N2",1)],
       [_react("Zirconium nitride","ZrN2",1)],
       conditions=">2000 K",
       notes="Zr nitriding in hot combustion gases."),
    _r("Mg + N2 reaction","redox","metal_fuel",
       "3 Mg + N2 → Mg3N2",
       [_react("Mg","Mg",3),_react("N2","N2",1)],
       [_react("Magnesium nitride","Mg3N2",1)],
       dH=-461.0,notes="Mg reacts with N2 at high T. Limits N2 yield."),
    _r("Al + H2O reaction (quench zone)","redox","metal_fuel",
       "2 Al + 3 H2O → Al2O3 + 3 H2",
       [_react("Al","Al",2),_react("H2O","H2O",3)],
       [_react("Al2O3","Al2O3",1),_react("H2","H2",3)],
       dH=-830.0,
       notes="Al oxidation by steam in propellant plume. Occurs in condensed phase."),
    _r("Boron + H2O (steam oxidation)","redox","metal_fuel",
       "2 B + 3 H2O → B2O3 + 3 H2",
       [_react("B","B",2),_react("H2O","H2O",3)],
       [_react("B2O3","B2O3",1),_react("H2","H2",3)],
       dH=-915.0,
       notes="B oxidation by steam. Relevant in ducted rockets."),
    _r("Boron ignition delay (B2O3 coating removal)","redox","metal_fuel",
       "B2O3(coat) + 2 Al → Al2O3 + 2 B",
       [_react("Boron oxide coat","B2O3",1),_react("Al","Al",2)],
       [_react("Al2O3","Al2O3",1),_react("B","B",2)],
       notes="Al removes B2O3 coat, enabling B ignition in ducted rockets."),
    _r("NTO (NTO-liq) + UDMH ignition","redox","propellant",
       "2 N2O4 + C2H8N2 → N2 + CO2 + H2O (simplified hypergolic)",
       [_react("NTO","N2O4",2),_react("UDMH","C2H8N2",1)],
       [_react("N2","N2",1),_react("CO2","CO2",2),_react("H2O","H2O",4)],
       T_ad=3100.0,
       notes="UDMH/NTO hypergolic bipropellant. Isp ≈ 336 s.",refs="Sutton 2016"),
    _r("Liquid monopropellant H2O2 decomposition","redox","propellant",
       "H2O2 → H2O + 1/2 O2",
       [_react("Hydrogen peroxide","H2O2",1)],
       [_react("Water","H2O",1),_react("Oxygen","O2",0.5)],
       dH=-98.2,T_ad=1000.0,
       notes="HTP catalytic decomposition over Ag/MnO2 catalyst.",refs="Sutton 2016"),
    _r("IRFNA oxidation of UDMH","redox","propellant",
       "2 IRFNA + UDMH → N2 + CO2 + H2O (stoichiometric)",
       [_react("IRFNA","HNO3",2),_react("UDMH","C2H8N2",1)],
       [_react("N2","N2",1),_react("CO2","CO2",2),_react("H2O","H2O",4)],
       T_ad=2800.0,
       notes="Storable propellant bipropellant."),
    _r("Gas-phase water equilibrium","redox","industrial",
       "H2 + 1/2 O2 ⇌ H2O (equilibrium)",
       [_react("H2","H2",1),_react("O2","O2",0.5)],
       [_react("H2O","H2O",1)],
       dH=-241.8,
       notes="Equilibrium dissociation important at T>2500 K in rocket chambers."),
]


# ─────────────────────────────────────────────────────────────────────────────
# 11. ADDITIONAL PROPELLANT SYSTEM REACTIONS (systematic)
# ─────────────────────────────────────────────────────────────────────────────

def generate_propellant_system_reactions() -> list[dict]:
    """Generate propellant system reactions for major fuel/binder + oxidiser combos."""
    systems = [
        # (system_name, fuel, oxidiser, T_ad, Isp_s, notes)
        ("AP/HTPB/Al (68/14/18)", "HTPB+Al","AP",3500,267,"Standard composite SRM propellant"),
        ("AP/HTPB (86/14 no Al)", "HTPB","AP",3100,247,"HTPB/AP without Al filler"),
        ("AP/PBAN/Al (70/11/16)", "PBAN+Al","AP",3450,261,"Space Shuttle SRB-type composition"),
        ("AP/GAP/Al", "GAP+Al","AP",3600,275,"Energetic binder; higher Isp"),
        ("AP/BAMO-AMMO/Al","BAMO-AMMO+Al","AP",3700,278,"Azide binder composite"),
        ("ADN/GAP (70/30)","GAP","ADN",2400,252,"Green propellant, no halogens"),
        ("ADN/Al/GAP","GAP+Al","ADN",3100,268,"Aluminised ADN propellant"),
        ("HNF/GAP","GAP","HNF",2900,265,"HNF composite propellant"),
        ("AP/HTPB triple-base (with NC/NG)","HTPB+NC+NG","AP",3800,285,"Composite modified double-base"),
        ("NC/NG (60/40) double-base","NC","NG",2900,210,"Standard gun propellant"),
        ("NC/NG/RDX (triple-base)","NC+RDX","NG",3200,235,"Triple-base gun propellant"),
        ("HTPB/AN (LOVA)","HTPB","AN",2200,215,"Low-vulnerability gun propellant"),
        ("Nitroguanidine/NC gun propellant","NC+NQ","NG",2400,220,"Triple-base low flash/smoke"),
        ("NC/NG/DINA","NC+DINA","NG",3000,225,"DINA-plasticised double-base"),
        ("NQ/NC/RDX (LOVA advanced)","NC+NQ+RDX","NG",2900,240,"LOVA advanced formulation"),
        ("Composite double-base (CDB)","HTPB+NC","AP+NG",3500,260,"CDB composite modified DB"),
        ("RP-1 / LOX bipropellant","RP-1","LOX",3680,358,"Hydrocarbon cryogenic launch propellant"),
        ("LH2 / LOX bipropellant","LH2","LOX",3560,450,"Highest performance bipropellant"),
        ("LCH4 / LOX bipropellant","LCH4","LOX",3550,380,"Methane/LOX (Raptor, Merlin 2 candidate)"),
        ("UDMH / NTO bipropellant","UDMH","NTO",3100,336,"Storable hypergolic bipropellant"),
        ("MMH / NTO bipropellant","MMH","NTO",3150,341,"Spacecraft bipropellant standard"),
        ("Hydrazine monopropellant (thruster)","N2H4","N/A",1180,230,"Hydrazine decomposition thruster"),
        ("H2O2 monopropellant","H2O2","N/A",1000,165,"90% HTP monopropellant thruster"),
        ("AF-M315E (LMP-103S)","AF-M315E","N/A",1900,252,"Advanced green monopropellant"),
        ("ASCENT propellant","ASCENT","N/A",1800,250,"High performance green ionic propellant"),
        ("AN/Al/HTPB (LOVA composite)","HTPB+Al","AN",2500,235,"Low-vulnerability solid propellant"),
        ("DNAN/NTO/HMX cast PBX","HMX","DNAN+NTO",4200,None,"Insensitive melt-pour high explosive"),
        ("CL-20/HTPB/AP (advanced SRM)","HTPB+Al","AP+CL20",3800,285,"Next-gen high-performance SRM"),
        ("Aluminised TATB PBX","Al","TATB",None,None,"TATB/Al insensitive charge"),
        ("RDX/Al/HTPB composite (specialist)","HTPB+Al","RDX",4100,290,"RDX-based composite"),
    ]
    reactions = []
    for (name, fuel, ox, T_ad, Isp, note) in systems:
        eq = f"{fuel} + {ox} → combustion products"
        reactions.append(_r(
            f"Propellant system: {name}",
            "combustion", "propellant", eq,
            [_react(fuel, fuel, None), _react(ox, ox, None)],
            [_react("CO2/H2O/N2/Al2O3 mixture", "products", None)],
            T_ad=T_ad,
            notes=f"{note}. Isp≈{Isp} s (vac)" if Isp else note,
            refs="Kubota 2015; Sutton 2016",
            sub="propellant_system",
        ))
    return reactions


# ─────────────────────────────────────────────────────────────────────────────
# Master assembler
# ─────────────────────────────────────────────────────────────────────────────

def get_all_reactions() -> list[dict]:
    all_rxns = (
        generate_combustion_reactions()
        + list(_DECOMPOSITIONS)
        + generate_thermite_reactions()
        + generate_metal_combustions()
        + list(_PYROTECHNIC_RXNS)
        + list(_FORMATION_RXNS)
        + list(_STABILITY_RXNS)
        + list(_SYNTHESIS_RXNS)
        + generate_oxidiser_fuel_matrix()
        + list(_MISC_RXNS)
        + generate_propellant_system_reactions()
    )
    return all_rxns


EXPECTED_REACTION_COUNT = len(get_all_reactions())
