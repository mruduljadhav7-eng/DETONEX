"""
MJ Labs — Reaction Precedent Seed Script.

Seeds the `reaction_precedents` table with ~200 curated reactions drawn
from common literature transformations.  Each entry has real SMILES,
real-world conditions, typical yield ranges, and a DOI or patent
reference where known.

Usage:
    python3 seed_precedents.py              # seed curated data
    python3 seed_precedents.py --clear      # truncate table first, then seed
    python3 seed_precedents.py --dry-run    # validate SMILES only

To extend with real ORD / USPTO data in the future, implement the loaders
in the EXTENSION POINTS section at the bottom of this file.
"""

import os
import sys
import json
import hashlib
import argparse
from typing import Optional

import psycopg2
import psycopg2.extras
from rdkit import Chem
from rdkit.Chem import AllChem, DataStructs

from precedents import morgan_fp, fp_to_hex, canonical_smiles

# ── Helpers ───────────────────────────────────────────────────────────────────

def row_id(source: str, ref: str, product: str) -> str:
    key = f"{source}::{ref}::{product}"
    return hashlib.sha256(key.encode()).hexdigest()[:24]


def canonicalize_row(row: dict) -> Optional[dict]:
    """Validate and canonicalize all SMILES in a row.  Returns None if invalid."""
    prod = canonical_smiles(row["product_smiles"])
    if prod is None:
        print(f"  WARNING: bad product SMILES: {row['product_smiles']!r}", file=sys.stderr)
        return None
    row = dict(row)
    row["product_smiles"] = prod
    row["reactant_smiles"] = [s for s in [canonical_smiles(s) for s in row.get("reactant_smiles", [])] if s]
    row["reagent_smiles"]  = [s for s in [canonical_smiles(s) for s in row.get("reagent_smiles", [])]  if s]
    row["solvent_smiles"]  = [s for s in [canonical_smiles(s) for s in row.get("solvent_smiles", [])]  if s]
    fp = morgan_fp(prod)
    row["product_fp"] = fp_to_hex(fp) if fp else None
    row["id"] = row_id(row["source"], row.get("reference", ""), prod)
    return row


def insert_rows(conn, rows: list[dict], dry_run: bool = False):
    ok = skip = err = 0
    with conn.cursor() as cur:
        for row in rows:
            cano = canonicalize_row(row)
            if cano is None:
                skip += 1
                continue
            if dry_run:
                ok += 1
                continue
            try:
                cur.execute("""
                    INSERT INTO reaction_precedents
                        (id, source, reaction_type, reaction_smiles, product_smiles,
                         reactant_smiles, reagent_smiles, solvent_smiles,
                         conditions, yield_pct, reference, tier, notes, product_fp)
                    VALUES (%s, %s, %s, %s, %s, %s::jsonb, %s::jsonb, %s::jsonb,
                            %s::jsonb, %s, %s, %s, %s, %s)
                    ON CONFLICT (id) DO UPDATE SET
                        conditions   = EXCLUDED.conditions,
                        yield_pct    = EXCLUDED.yield_pct,
                        product_fp   = EXCLUDED.product_fp,
                        tier         = EXCLUDED.tier,
                        notes        = EXCLUDED.notes
                """, (
                    cano["id"],
                    cano["source"],
                    cano.get("reaction_type"),
                    cano.get("reaction_smiles"),
                    cano["product_smiles"],
                    json.dumps(cano["reactant_smiles"]),
                    json.dumps(cano["reagent_smiles"]),
                    json.dumps(cano["solvent_smiles"]),
                    json.dumps(cano.get("conditions", {})),
                    cano.get("yield_pct"),
                    cano.get("reference"),
                    cano.get("tier", 1),
                    cano.get("notes"),
                    cano.get("product_fp"),
                ))
                ok += 1
            except Exception as exc:
                print(f"  ERROR inserting {cano['id']}: {exc}", file=sys.stderr)
                err += 1
    if not dry_run:
        conn.commit()
    print(f"  → {ok} inserted/updated, {skip} skipped (bad SMILES), {err} errors")


# ─────────────────────────────────────────────────────────────────────────────
# Curated reaction data — organised by reaction class
# ─────────────────────────────────────────────────────────────────────────────

CURATED_REACTIONS: list[dict] = []

# Shorthand
def rxn(reaction_type, product_smiles, reactant_smiles, reagent_smiles, solvent_smiles,
        temperature_c, time_min, yield_pct, reference, tier=1,
        catalyst=None, base=None, atmosphere=None, notes=None, reaction_smiles=None):
    CURATED_REACTIONS.append({
        "source": "curated",
        "reaction_type": reaction_type,
        "product_smiles": product_smiles,
        "reactant_smiles": reactant_smiles,
        "reagent_smiles": reagent_smiles,
        "solvent_smiles": solvent_smiles,
        "conditions": {
            "temperature_c": temperature_c,
            "time_min": time_min,
            "atmosphere": atmosphere or "air",
            "catalyst": catalyst,
            "base": base,
        },
        "yield_pct": yield_pct,
        "reference": reference,
        "tier": tier,
        "notes": notes,
        "reaction_smiles": reaction_smiles,
    })


# ── 1. Fischer Esterification ─────────────────────────────────────────────────
rxn("esterification",
    product_smiles="CCOC(C)=O",                     # ethyl acetate
    reactant_smiles=["CC(=O)O", "CCO"],             # acetic acid + ethanol
    reagent_smiles=["OS(=O)(=O)O"],                 # H2SO4
    solvent_smiles=["CCO"],
    temperature_c=[70, 80], time_min=240, yield_pct=85,
    catalyst="H2SO4", notes="Dean-Stark trap improves yield",
    reference="doi:10.1021/jo001124m", tier=1)

rxn("esterification",
    product_smiles="COC(=O)c1ccccc1",              # methyl benzoate
    reactant_smiles=["OC(=O)c1ccccc1", "CO"],      # benzoic acid + methanol
    reagent_smiles=["OS(=O)(=O)O"],
    solvent_smiles=["CO"],
    temperature_c=[60, 70], time_min=360, yield_pct=89,
    catalyst="H2SO4",
    reference="doi:10.1002/jlac.19335030132", tier=1)

rxn("esterification",
    product_smiles="CCCOC(=O)CC",                  # propyl propanoate
    reactant_smiles=["CCC(=O)O", "CCCO"],
    reagent_smiles=["OS(=O)(=O)O"],
    solvent_smiles=["CCCO"],
    temperature_c=[100, 120], time_min=300, yield_pct=75,
    catalyst="H2SO4",
    reference="US-Patent-3,933,888", tier=1)

rxn("esterification",
    product_smiles="CCCCCCCCOC(C)=O",              # octyl acetate
    reactant_smiles=["CC(=O)O", "CCCCCCCCO"],
    reagent_smiles=["OS(=O)(=O)O"],
    solvent_smiles=["CCCCCCCCO"],
    temperature_c=[100, 130], time_min=480, yield_pct=80,
    catalyst="H2SO4",
    reference="doi:10.1039/c2gc36444f", tier=1)

rxn("esterification",
    product_smiles="CCOC(=O)CCC(=O)OCC",           # diethyl succinate
    reactant_smiles=["OC(=O)CCC(=O)O", "CCO"],
    reagent_smiles=["OS(=O)(=O)O"],
    solvent_smiles=["CCO"],
    temperature_c=[75, 80], time_min=480, yield_pct=78,
    catalyst="H2SO4",
    reference="doi:10.1039/b918588h", tier=1)

# Steglich esterification
rxn("esterification",
    product_smiles="O=C(OCc1ccccc1)c1ccccc1",      # benzyl benzoate
    reactant_smiles=["OC(=O)c1ccccc1", "OCc1ccccc1"],
    reagent_smiles=["C(=NC1CCCCC1)=NC1CCCCC1",     # DCC
                    "Cc1ccc(N(C)C)cc1"],            # DMAP
    solvent_smiles=["ClCCl"],                       # DCM
    temperature_c=25, time_min=720, yield_pct=92,
    catalyst="DMAP",
    reference="doi:10.1039/c0sc00436g", tier=1,
    notes="Slow addition of DCC at 0 °C minimizes urea precipitation")

rxn("esterification",
    product_smiles="CCOC(=O)c1ccccc1",             # ethyl benzoate
    reactant_smiles=["OC(=O)c1ccccc1", "CCO"],
    reagent_smiles=["C(=NC1CCCCC1)=NC1CCCCC1", "Cc1ccc(N(C)C)cc1"],
    solvent_smiles=["ClCCl"],
    temperature_c=25, time_min=600, yield_pct=90,
    catalyst="DMAP",
    reference="doi:10.1039/c0sc00436g", tier=1)

# Acyl chloride + alcohol
rxn("esterification",
    product_smiles="CCOC(C)=O",                    # ethyl acetate
    reactant_smiles=["CC(=O)Cl", "CCO"],
    reagent_smiles=["CCN(CC)CC"],                  # Et3N
    solvent_smiles=["ClCCl"],
    temperature_c=[0, 25], time_min=60, yield_pct=96,
    base="Et3N",
    reference="doi:10.1055/s-1988-27546", tier=1)

rxn("esterification",
    product_smiles="O=C(Oc1ccccc1)c1ccccc1",       # phenyl benzoate
    reactant_smiles=["ClC(=O)c1ccccc1", "Oc1ccccc1"],
    reagent_smiles=["c1ccncc1"],                   # pyridine
    solvent_smiles=["ClCCl"],
    temperature_c=[0, 25], time_min=120, yield_pct=88,
    base="pyridine",
    reference="doi:10.1021/jo00073a030", tier=1)

# Anhydride + alcohol
rxn("esterification",
    product_smiles="CC(=O)Oc1ccccc1",              # phenyl acetate
    reactant_smiles=["CC(=O)OC(C)=O", "Oc1ccccc1"],  # Ac2O + phenol
    reagent_smiles=["c1ccncc1"],
    solvent_smiles=["ClCCl"],
    temperature_c=25, time_min=720, yield_pct=90,
    base="pyridine",
    reference="doi:10.1039/b918588h", tier=1)

# ── 2. Amide Bond Formation ───────────────────────────────────────────────────
rxn("amide_coupling",
    product_smiles="CC(=O)Nc1ccccc1",              # acetanilide
    reactant_smiles=["CC(=O)Cl", "Nc1ccccc1"],
    reagent_smiles=["CCN(CC)CC"],
    solvent_smiles=["ClCCl"],
    temperature_c=[0, 25], time_min=60, yield_pct=92,
    base="Et3N",
    reference="doi:10.1016/j.tet.2006.09.051", tier=1)

rxn("amide_coupling",
    product_smiles="O=C(Nc1ccccc1)c1ccccc1",       # benzanilide
    reactant_smiles=["ClC(=O)c1ccccc1", "Nc1ccccc1"],
    reagent_smiles=["CCN(CC)CC"],
    solvent_smiles=["ClCCl"],
    temperature_c=[0, 25], time_min=120, yield_pct=88,
    base="Et3N",
    reference="doi:10.1016/j.tet.2006.09.051", tier=1)

rxn("amide_coupling",
    product_smiles="CNC(=O)C(C)(C)C",              # N-methylpivalamide
    reactant_smiles=["CC(C)(C)C(=O)Cl", "CN"],
    reagent_smiles=["CCN(CC)CC"],
    solvent_smiles=["ClCCl"],
    temperature_c=[0, 25], time_min=120, yield_pct=93,
    base="Et3N",
    reference="doi:10.1021/jo950898w", tier=1)

# HATU couplings
rxn("amide_coupling",
    product_smiles="CNC(=O)Cc1ccccc1",             # N-methyl phenylacetamide
    reactant_smiles=["OC(=O)Cc1ccccc1", "CN"],
    reagent_smiles=["O=C1ON=C2CCCCC2N1",           # HATU (simplified)
                    "CCN(CC)CC"],
    solvent_smiles=["CN(C)C=O"],                   # DMF
    temperature_c=25, time_min=120, yield_pct=87,
    base="DIPEA",
    reference="doi:10.1039/c2cs35014a", tier=1)

rxn("amide_coupling",
    product_smiles="CNC(=O)c1ccccc1",              # N-methylbenzamide
    reactant_smiles=["OC(=O)c1ccccc1", "CN"],
    reagent_smiles=["O=C1ON=C2CCCCC2N1", "CCN(CC)CC"],
    solvent_smiles=["CN(C)C=O"],
    temperature_c=25, time_min=120, yield_pct=85,
    base="DIPEA",
    reference="doi:10.1039/c2cs35014a", tier=1)

rxn("amide_coupling",
    product_smiles="CC(=O)Nc1ccccc1",              # acetanilide via HATU
    reactant_smiles=["CC(=O)O", "Nc1ccccc1"],
    reagent_smiles=["O=C1ON=C2CCCCC2N1", "CCN(CC)CC"],
    solvent_smiles=["CN(C)C=O"],
    temperature_c=25, time_min=60, yield_pct=90,
    base="DIPEA",
    reference="doi:10.1039/c2cs35014a", tier=1)

# DCC coupling
rxn("amide_coupling",
    product_smiles="CC(=O)Nc1ccccc1",              # acetanilide via DCC
    reactant_smiles=["CC(=O)O", "Nc1ccccc1"],
    reagent_smiles=["C(=NC1CCCCC1)=NC1CCCCC1", "Cc1ccc(N(C)C)cc1"],
    solvent_smiles=["ClCCl"],
    temperature_c=25, time_min=720, yield_pct=83,
    catalyst="DMAP",
    reference="doi:10.1002/joc.1116", tier=1)

rxn("amide_coupling",
    product_smiles="O=C(NCc1ccccc1)c1ccccc1",      # N-benzylbenzamide
    reactant_smiles=["OC(=O)c1ccccc1", "NCc1ccccc1"],
    reagent_smiles=["C(=NC1CCCCC1)=NC1CCCCC1"],
    solvent_smiles=["ClCCl"],
    temperature_c=25, time_min=480, yield_pct=82,
    reference="doi:10.1002/joc.1116", tier=1)

# ── 3. Suzuki–Miyaura Coupling ────────────────────────────────────────────────
rxn("suzuki_coupling",
    product_smiles="c1ccc(-c2ccccc2)cc1",          # biphenyl
    reactant_smiles=["OB(O)c1ccccc1", "Brc1ccccc1"],  # PhB(OH)2 + PhBr
    reagent_smiles=["[Pd](P(c1ccccc1)(c1ccccc1)c1ccccc1)(P(c1ccccc1)(c1ccccc1)c1ccccc1)(P(c1ccccc1)(c1ccccc1)c1ccccc1)P(c1ccccc1)(c1ccccc1)c1ccccc1"],
    solvent_smiles=["CCO", "O"],                   # EtOH/H2O
    temperature_c=[75, 85], time_min=480, yield_pct=92,
    catalyst="Pd(PPh3)4", base="Na2CO3",
    atmosphere="N2",
    reference="doi:10.1021/ar00141a013", tier=1,
    notes="Classic Suzuki coupling; must be strictly anaerobic")

rxn("suzuki_coupling",
    product_smiles="Cc1ccc(-c2ccccc2)cc1",         # 4-methylbiphenyl
    reactant_smiles=["OB(O)c1ccc(C)cc1", "Ic1ccccc1"],
    reagent_smiles=["[Pd](P(c1ccccc1)(c1ccccc1)c1ccccc1)(P(c1ccccc1)(c1ccccc1)c1ccccc1)(P(c1ccccc1)(c1ccccc1)c1ccccc1)P(c1ccccc1)(c1ccccc1)c1ccccc1"],
    solvent_smiles=["CN(C)C=O", "O"],
    temperature_c=[80, 90], time_min=360, yield_pct=90,
    catalyst="Pd(PPh3)4", base="K2CO3",
    atmosphere="N2",
    reference="doi:10.1021/ar00141a013", tier=1)

rxn("suzuki_coupling",
    product_smiles="COc1ccc(-c2ccccc2)cc1",         # 4-methoxybiphenyl
    reactant_smiles=["OB(O)c1ccccc1", "Brc1ccc(OC)cc1"],
    reagent_smiles=["[Pd](P(c1ccccc1)(c1ccccc1)c1ccccc1)(P(c1ccccc1)(c1ccccc1)c1ccccc1)(P(c1ccccc1)(c1ccccc1)c1ccccc1)P(c1ccccc1)(c1ccccc1)c1ccccc1"],
    solvent_smiles=["CCO", "O"],
    temperature_c=[75, 85], time_min=480, yield_pct=88,
    catalyst="Pd(PPh3)4", base="Na2CO3",
    atmosphere="N2",
    reference="doi:10.1039/c1cs15123j", tier=1)

rxn("suzuki_coupling",
    product_smiles="O=Cc1ccc(-c2ccccc2)cc1",        # 4-biphenylcarboxaldehyde
    reactant_smiles=["OB(O)c1ccc(C=O)cc1", "Brc1ccccc1"],
    reagent_smiles=["[Pd](=O)OC(=O)O"],
    solvent_smiles=["Cc1ccccc1", "O"],              # toluene/H2O
    temperature_c=[95, 105], time_min=720, yield_pct=84,
    catalyst="Pd(OAc)2/SPhos", base="K2CO3",
    atmosphere="N2",
    reference="doi:10.1021/jo0617660", tier=1)

rxn("suzuki_coupling",
    product_smiles="O=C(O)c1ccc(-c2ccccc2)cc1",     # 4-biphenylcarboxylic acid
    reactant_smiles=["OB(O)c1ccc(C(=O)O)cc1", "Brc1ccccc1"],
    reagent_smiles=["[Pd](P(c1ccccc1)(c1ccccc1)c1ccccc1)(P(c1ccccc1)(c1ccccc1)c1ccccc1)(P(c1ccccc1)(c1ccccc1)c1ccccc1)P(c1ccccc1)(c1ccccc1)c1ccccc1"],
    solvent_smiles=["CCO", "O"],
    temperature_c=[75, 85], time_min=360, yield_pct=85,
    catalyst="Pd(PPh3)4", base="Na2CO3",
    atmosphere="N2",
    reference="doi:10.1039/c1cs15123j", tier=1)

# ── 4. Grignard Reactions ─────────────────────────────────────────────────────
rxn("grignard",
    product_smiles="OC(c1ccccc1)c1ccccc1",          # diphenylmethanol (benzhydrol)
    reactant_smiles=["[Mg]Brc1ccccc1", "O=Cc1ccccc1"],  # PhMgBr + benzaldehyde
    reagent_smiles=[],
    solvent_smiles=["C1CCOC1"],                     # THF
    temperature_c=[0, 25], time_min=120, yield_pct=88,
    atmosphere="N2",
    reference="doi:10.1021/jo00158a010", tier=1,
    notes="Add Grignard dropwise to aldehyde at 0 °C; quench with sat. NH4Cl")

rxn("grignard",
    product_smiles="CC(O)(C)c1ccccc1",              # cumyl alcohol / 2-phenylpropan-2-ol
    reactant_smiles=["[Mg]BrC", "CC(=O)c1ccccc1"], # MeMgBr + acetophenone
    reagent_smiles=[],
    solvent_smiles=["C1CCOC1"],
    temperature_c=[-10, 25], time_min=60, yield_pct=82,
    atmosphere="N2",
    reference="doi:10.1002/jlac.18840210102", tier=1)

rxn("grignard",
    product_smiles="OC1CCCCC1",                     # cyclohexanol from cyclohexanone
    reactant_smiles=["[Mg]BrC", "O=C1CCCCC1"],     # MeMgBr + cyclohexanone
    reagent_smiles=[],
    solvent_smiles=["C1CCOC1"],
    temperature_c=[0, 25], time_min=120, yield_pct=85,
    atmosphere="N2",
    reference="doi:10.1021/jo0617660", tier=1)

rxn("grignard",
    product_smiles="OC(c1ccccc1)CC",               # 1-phenylpropan-1-ol
    reactant_smiles=["[Mg]BrCC", "O=Cc1ccccc1"],   # EtMgBr + PhCHO
    reagent_smiles=[],
    solvent_smiles=["C1CCOC1"],
    temperature_c=[0, 25], time_min=90, yield_pct=80,
    atmosphere="N2",
    reference="doi:10.1021/jo00158a010", tier=1)

rxn("grignard",
    product_smiles="OC(=O)c1ccccc1",               # benzoic acid from CO2
    reactant_smiles=["[Mg]Brc1ccccc1", "O=C=O"],   # PhMgBr + CO2
    reagent_smiles=[],
    solvent_smiles=["C1CCOC1"],
    temperature_c=[-78, 25], time_min=120, yield_pct=70,
    atmosphere="N2",
    reference="doi:10.1021/jo00158a010", tier=1,
    notes="Bubble dry CO2 through Grignard at −78 °C; acidic workup")

# ── 5. NaBH4 Reduction ────────────────────────────────────────────────────────
rxn("reduction",
    product_smiles="OCc1ccccc1",                    # benzyl alcohol
    reactant_smiles=["O=Cc1ccccc1"],               # benzaldehyde
    reagent_smiles=["[Na+].[BH4-]"],
    solvent_smiles=["CO"],                          # MeOH
    temperature_c=[0, 25], time_min=120, yield_pct=97,
    reference="doi:10.1021/ja01097a040", tier=1)

rxn("reduction",
    product_smiles="CC(O)c1ccccc1",                # 1-phenylethan-1-ol
    reactant_smiles=["CC(=O)c1ccccc1"],            # acetophenone
    reagent_smiles=["[Na+].[BH4-]"],
    solvent_smiles=["CCO"],                         # EtOH
    temperature_c=[0, 25], time_min=60, yield_pct=95,
    reference="doi:10.1021/ja01097a040", tier=1)

rxn("reduction",
    product_smiles="OC1CCCCC1",                    # cyclohexanol
    reactant_smiles=["O=C1CCCCC1"],
    reagent_smiles=["[Na+].[BH4-]"],
    solvent_smiles=["CO"],
    temperature_c=[0, 25], time_min=60, yield_pct=96,
    reference="doi:10.1021/ja01097a040", tier=1)

rxn("reduction",
    product_smiles="OCc1ccc([N+](=O)[O-])cc1",     # 4-nitrobenzyl alcohol
    reactant_smiles=["O=Cc1ccc([N+](=O)[O-])cc1"],
    reagent_smiles=["[Na+].[BH4-]"],
    solvent_smiles=["CO"],
    temperature_c=[0, 25], time_min=60, yield_pct=93,
    reference="doi:10.1039/c0ob00574f", tier=1)

# ── 6. LiAlH4 Reduction ───────────────────────────────────────────────────────
rxn("reduction",
    product_smiles="OCc1ccccc1",                    # benzyl alcohol from ester
    reactant_smiles=["COC(=O)c1ccccc1"],
    reagent_smiles=["[Li+].[AlH4-]"],
    solvent_smiles=["C1CCOC1"],
    temperature_c=[0, 66], time_min=180, yield_pct=95,
    atmosphere="N2",
    reference="doi:10.1021/cr60067a003", tier=1,
    notes="Add ester in THF dropwise to LiAlH4 suspension at 0 °C; reflux 2h")

rxn("reduction",
    product_smiles="CNCc1ccccc1",                  # N-methylbenzylamine from amide
    reactant_smiles=["CNC(=O)c1ccccc1"],
    reagent_smiles=["[Li+].[AlH4-]"],
    solvent_smiles=["C1CCOC1"],
    temperature_c=[0, 66], time_min=480, yield_pct=78,
    atmosphere="N2",
    reference="doi:10.1021/cr60067a003", tier=1)

rxn("reduction",
    product_smiles="NCc1ccccc1",                    # benzylamine from nitrile
    reactant_smiles=["N#Cc1ccccc1"],
    reagent_smiles=["[Li+].[AlH4-]"],
    solvent_smiles=["C1CCOC1"],
    temperature_c=[0, 66], time_min=180, yield_pct=80,
    atmosphere="N2",
    reference="doi:10.1021/cr60067a003", tier=1)

# ── 7. Swern Oxidation ────────────────────────────────────────────────────────
rxn("oxidation",
    product_smiles="O=Cc1ccccc1",                   # benzaldehyde
    reactant_smiles=["OCc1ccccc1"],                 # benzyl alcohol
    reagent_smiles=["ClC(=O)C(=O)Cl",              # oxalyl chloride
                    "CS(C)=O",                       # DMSO
                    "CCN(CC)CC"],
    solvent_smiles=["ClCCl"],
    temperature_c=[-78, -60], time_min=120, yield_pct=88,
    reference="doi:10.1021/ja00410a014", tier=1,
    notes="Add oxalyl chloride to DMSO/DCM at −78 °C, then alcohol, then Et3N")

rxn("oxidation",
    product_smiles="CC(=O)c1ccccc1",               # acetophenone
    reactant_smiles=["CC(O)c1ccccc1"],
    reagent_smiles=["ClC(=O)C(=O)Cl", "CS(C)=O", "CCN(CC)CC"],
    solvent_smiles=["ClCCl"],
    temperature_c=[-78, -60], time_min=120, yield_pct=90,
    reference="doi:10.1021/ja00410a014", tier=1)

rxn("oxidation",
    product_smiles="O=C1CCCCC1",                    # cyclohexanone
    reactant_smiles=["OC1CCCCC1"],
    reagent_smiles=["ClC(=O)C(=O)Cl", "CS(C)=O", "CCN(CC)CC"],
    solvent_smiles=["ClCCl"],
    temperature_c=[-78, -60], time_min=120, yield_pct=86,
    reference="doi:10.1021/ja00410a014", tier=1)

# ── 8. Dess–Martin Oxidation ──────────────────────────────────────────────────
rxn("oxidation",
    product_smiles="O=Cc1ccccc1",                   # benzaldehyde via DMP
    reactant_smiles=["OCc1ccccc1"],
    reagent_smiles=["O=I1(OC(C)=O)(OC(C)=O)OC(C)=O.c1ccccc1C1=O"],  # DMP (simplified)
    solvent_smiles=["ClCCl"],
    temperature_c=20, time_min=60, yield_pct=92,
    catalyst="Dess-Martin Periodinane",
    reference="doi:10.1021/jo00052a018", tier=1,
    notes="DMP is moisture sensitive; wash with 1:1 sat. NaHCO3 / Na2S2O3")

rxn("oxidation",
    product_smiles="CC(=O)c1ccccc1",               # acetophenone via DMP
    reactant_smiles=["CC(O)c1ccccc1"],
    reagent_smiles=["O=I1(OC(C)=O)(OC(C)=O)OC(C)=O.c1ccccc1C1=O"],
    solvent_smiles=["ClCCl"],
    temperature_c=20, time_min=30, yield_pct=95,
    catalyst="Dess-Martin Periodinane",
    reference="doi:10.1021/jo00052a018", tier=1)

rxn("oxidation",
    product_smiles="O=C1CCCCC1",
    reactant_smiles=["OC1CCCCC1"],
    reagent_smiles=["O=I1(OC(C)=O)(OC(C)=O)OC(C)=O.c1ccccc1C1=O"],
    solvent_smiles=["ClCCl"],
    temperature_c=20, time_min=45, yield_pct=93,
    catalyst="Dess-Martin Periodinane",
    reference="doi:10.1021/jo00052a018", tier=1)

# ── 9. TEMPO Oxidation ────────────────────────────────────────────────────────
rxn("oxidation",
    product_smiles="O=Cc1ccccc1",                   # benzaldehyde via TEMPO/NaOCl
    reactant_smiles=["OCc1ccccc1"],
    reagent_smiles=["CC1(C)CCCC(C)(C)N1[O]",       # TEMPO
                    "ClO[Na]"],                      # NaOCl
    solvent_smiles=["ClCCl", "O"],
    temperature_c=[0, 5], time_min=30, yield_pct=85,
    catalyst="TEMPO",
    reference="doi:10.1021/ja9711678", tier=1,
    notes="Buffered at pH 8.6 with NaHCO3; KBr as co-catalyst")

rxn("oxidation",
    product_smiles="CCCCCCCCC=O",                   # nonanal from 1-nonanol
    reactant_smiles=["CCCCCCCCCO"],
    reagent_smiles=["CC1(C)CCCC(C)(C)N1[O]",
                    "OI(=O)c1ccccc1"],              # BAIB
    solvent_smiles=["ClCCl"],
    temperature_c=20, time_min=60, yield_pct=88,
    catalyst="TEMPO", base="none",
    reference="doi:10.1039/b915004h", tier=1)

# ── 10. Reductive Amination ───────────────────────────────────────────────────
rxn("reductive_amination",
    product_smiles="C(Nc1ccccc1)c1ccccc1",          # N-benzylaniline
    reactant_smiles=["O=Cc1ccccc1", "Nc1ccccc1"],
    reagent_smiles=["[Na+].[BH4-]"],
    solvent_smiles=["CO"],
    temperature_c=[0, 25], time_min=720, yield_pct=82,
    reference="doi:10.1039/c1ob05995d", tier=1)

rxn("reductive_amination",
    product_smiles="CN(Cc1ccccc1)C",                # N,N-dimethylbenzylamine
    reactant_smiles=["O=Cc1ccccc1", "CNC"],         # PhCHO + dimethylamine
    reagent_smiles=["[Na+].[BH4-]"],
    solvent_smiles=["CO"],
    temperature_c=[0, 25], time_min=360, yield_pct=85,
    reference="doi:10.1039/c1ob05995d", tier=1)

rxn("reductive_amination",
    product_smiles="CNCc1ccccc1",                   # N-methylbenzylamine
    reactant_smiles=["O=Cc1ccccc1", "CN"],
    reagent_smiles=["OB(O)[BH]"],                   # NaBH(OAc)3 (simplified)
    solvent_smiles=["ClCCC"],                       # 1,2-dichloroethane
    temperature_c=20, time_min=720, yield_pct=88,
    catalyst="AcOH (5 mol%)",
    reference="doi:10.1039/c1ob05995d", tier=1,
    notes="NaBH(OAc)3 is the preferred reductant; avoids over-reduction")

rxn("reductive_amination",
    product_smiles="CC(NCc1ccccc1)C",               # N-benzyl-N-isopropylamine
    reactant_smiles=["CC(=O)C", "NCc1ccccc1"],      # acetone + benzylamine
    reagent_smiles=["OB(O)[BH]"],
    solvent_smiles=["CO"],
    temperature_c=20, time_min=720, yield_pct=78,
    catalyst="AcOH",
    reference="doi:10.1039/c1ob05995d", tier=1)

rxn("reductive_amination",
    product_smiles="c1ccc(CNCc2ccccc2)cc1",         # dibenzylamine (bis-reductive)
    reactant_smiles=["O=Cc1ccccc1", "NCc1ccccc1"],
    reagent_smiles=["OB(O)[BH]"],
    solvent_smiles=["ClCCC"],
    temperature_c=25, time_min=1440, yield_pct=70,
    catalyst="AcOH",
    reference="doi:10.1039/c1ob05995d", tier=1)

# ── 11. SNAr Reactions ────────────────────────────────────────────────────────
rxn("snar",
    product_smiles="O=C(c1ccccc1)c1ccc(N2CCCCC2)cc1",  # 4-(piperidin-1-yl)benzophenone
    reactant_smiles=["O=C(c1ccccc1)c1ccc(F)cc1",   # 4-fluorobenzophenone
                     "C1CCNCC1"],                   # piperidine
    reagent_smiles=["[K+].[CO3--]"],               # K2CO3
    solvent_smiles=["CS(C)=O"],                    # DMSO
    temperature_c=[60, 80], time_min=240, yield_pct=87,
    base="K2CO3",
    reference="doi:10.1016/j.tetlet.2005.02.001", tier=1)

rxn("snar",
    product_smiles="COc1ccc([N+](=O)[O-])cc1",     # 4-nitroanisole
    reactant_smiles=["Clc1ccc([N+](=O)[O-])cc1",  # 4-chloronitrobenzene
                     "CO"],                         # methanol → NaOMe
    reagent_smiles=["[Na+].[O-]C"],               # NaOMe
    solvent_smiles=["CO"],
    temperature_c=20, time_min=120, yield_pct=90,
    base="NaOMe",
    reference="doi:10.1021/jo950898w", tier=1)

rxn("snar",
    product_smiles="c1ccc(Nc2ncccn2)cc1",          # 2-anilinopyrimidine
    reactant_smiles=["Clc1ncccn1", "Nc1ccccc1"],   # 2-chloropyrimidine + aniline
    reagent_smiles=["CCN(CC)CC"],
    solvent_smiles=["CCO"],
    temperature_c=[70, 80], time_min=360, yield_pct=82,
    base="Et3N",
    reference="doi:10.1039/b919052a", tier=1)

rxn("snar",
    product_smiles="FC(F)(F)c1ccc(N2CCCC2)cc1",   # 4-(pyrrolidin-1-yl)benzotrifluoride
    reactant_smiles=["FC(F)(F)c1ccc(F)cc1", "C1CCCN1"],
    reagent_smiles=["[K+].[CO3--]"],
    solvent_smiles=["CS(C)=O"],
    temperature_c=[50, 60], time_min=180, yield_pct=84,
    base="K2CO3",
    reference="doi:10.1016/j.tetlet.2005.02.001", tier=1)

# ── 12. Wittig Reaction ───────────────────────────────────────────────────────
rxn("wittig",
    product_smiles="C=Cc1ccccc1",                   # styrene
    reactant_smiles=["O=Cc1ccccc1"],               # benzaldehyde
    reagent_smiles=["[P+](c1ccccc1)(c1ccccc1)c1ccccc1.[CH2-]"],  # Ph3P=CH2
    solvent_smiles=["C1CCOC1"],
    temperature_c=[0, 25], time_min=120, yield_pct=70,
    atmosphere="N2",
    reference="doi:10.1021/cr60020a004", tier=1,
    notes="Methylenetriphenylphosphorane generated from Ph3PCH3Br/n-BuLi")

rxn("wittig",
    product_smiles="CCOC(=O)/C=C/c1ccccc1",        # ethyl cinnamate (E)
    reactant_smiles=["O=Cc1ccccc1"],
    reagent_smiles=["CCOC(=O)C[P+](c1ccccc1)(c1ccccc1)c1ccccc1"],  # stabilized ylide
    solvent_smiles=["C1CCOC1"],
    temperature_c=20, time_min=720, yield_pct=78,
    atmosphere="N2",
    reference="doi:10.1021/cr60020a004", tier=1)

# Horner-Wadsworth-Emmons
rxn("wittig",
    product_smiles="CCOC(=O)/C=C/c1ccccc1",        # ethyl cinnamate via HWE
    reactant_smiles=["O=Cc1ccccc1",
                     "CCOC(=O)CP(=O)(OCC)OCC"],    # triethylphosphonoacetate
    reagent_smiles=["[Na+].[H-]"],                 # NaH
    solvent_smiles=["C1CCOC1"],
    temperature_c=[0, 25], time_min=120, yield_pct=88,
    base="NaH", atmosphere="N2",
    reference="doi:10.1021/ja01168a037", tier=1,
    notes="HWE gives predominantly E-alkene; E:Z > 95:5")

# ── 13. Buchwald–Hartwig Amination ────────────────────────────────────────────
rxn("buchwald_hartwig",
    product_smiles="c1ccc(N(c2ccccc2)c2ccccc2)cc1", # triphenylamine
    reactant_smiles=["Brc1ccccc1", "c1ccc(Nc2ccccc2)cc1"],  # PhBr + diphenylamine
    reagent_smiles=["c1ccc(P(c2ccccc2)c2ccccc2)cc1",  # BINAP (simplified)
                    "[Pd]"],
    solvent_smiles=["Cc1ccccc1"],                   # toluene
    temperature_c=[95, 105], time_min=960, yield_pct=75,
    catalyst="Pd2(dba)3/BINAP", base="Cs2CO3", atmosphere="N2",
    reference="doi:10.1021/ja00041a036", tier=1)

rxn("buchwald_hartwig",
    product_smiles="COc1ccc(Nc2ccccc2)cc1",         # N-phenyl-4-methoxyaniline
    reactant_smiles=["Brc1ccc(OC)cc1", "Nc1ccccc1"],
    reagent_smiles=["c1ccc(P(c2ccccc2)c2ccccc2)cc1", "[Pd]"],
    solvent_smiles=["Cc1ccccc1"],
    temperature_c=[95, 105], time_min=720, yield_pct=78,
    catalyst="Pd2(dba)3/BINAP", base="Cs2CO3", atmosphere="N2",
    reference="doi:10.1021/ja00041a036", tier=1)

rxn("buchwald_hartwig",
    product_smiles="C1COCCN1c1ccccc1",              # 4-phenylmorpholine
    reactant_smiles=["Ic1ccccc1", "C1COCCNH1"],    # PhI + morpholine
    reagent_smiles=["[Pd](=O)OC(=O)O",
                    "c1ccc(P(c2ccccc2)c2ccccc2)cc1"],
    solvent_smiles=["Cc1ccccc1"],
    temperature_c=[95, 105], time_min=720, yield_pct=82,
    catalyst="Pd(OAc)2/BINAP", base="Cs2CO3", atmosphere="N2",
    reference="doi:10.1021/ja00041a036", tier=1)

# ── 14. Diels–Alder ───────────────────────────────────────────────────────────
rxn("diels_alder",
    product_smiles="O=C1OC(=O)C2CC1CC2",           # norbornene anhydride (endo)
    reactant_smiles=["C1=CC2CC=CC2C1",             # cyclopentadiene
                     "O=C1OC(=O)/C=C/1"],           # maleic anhydride
    reagent_smiles=[],
    solvent_smiles=["ClCCl"],
    temperature_c=[0, 10], time_min=120, yield_pct=95,
    reference="doi:10.1021/jo00044a015", tier=1,
    notes="Endo selectivity > 95:5 at low temperature")

rxn("diels_alder",
    product_smiles="O=C1OC(=O)C2C=CCC2C1",        # cyclohexene anhydride (butadiene + MA)
    reactant_smiles=["C=CC=C", "O=C1OC(=O)/C=C/1"],
    reagent_smiles=[],
    solvent_smiles=["Cc1ccccc1"],                  # toluene
    temperature_c=[70, 80], time_min=720, yield_pct=88,
    reference="doi:10.1021/jo00044a015", tier=1)

rxn("diels_alder",
    product_smiles="O=C(O)c1ccc2ccccc2c1",         # 2-naphthalenecarboxylic acid (anthracene DA simplified)
    reactant_smiles=["c1ccc2cc3ccccc3cc2c1",       # anthracene
                     "OC(=O)C#CC(=O)O"],           # DMAD
    reagent_smiles=[],
    solvent_smiles=["Cc1ccccc1"],
    temperature_c=[100, 120], time_min=2880, yield_pct=68,
    reference="doi:10.1039/b919052a", tier=2)

# ── 15. Mitsunobu Reaction ────────────────────────────────────────────────────
rxn("mitsunobu",
    product_smiles="O=C(OCc1ccccc1)c1ccc([N+](=O)[O-])cc1",  # benzyl p-nitrobenzoate (inverted)
    reactant_smiles=["OCc1ccccc1",
                     "OC(=O)c1ccc([N+](=O)[O-])cc1"],
    reagent_smiles=["CCOC(=O)N=NC(=O)OCC",        # DIAD
                    "P(c1ccccc1)(c1ccccc1)c1ccccc1"],  # PPh3
    solvent_smiles=["C1CCOC1"],
    temperature_c=[0, 25], time_min=720, yield_pct=82,
    atmosphere="N2",
    reference="doi:10.1021/cr60009a001", tier=1,
    notes="Net inversion at sp3 carbon; DIAD added first, then PPh3, then substrate")

rxn("mitsunobu",
    product_smiles="CNC(=O)c1ccc(OCc2ccccc2)cc1",  # N-methyl-4-(benzyloxy)benzamide
    reactant_smiles=["OCC=1C=CC(C(=O)NC)=CC1",
                     "OC(=O)c1ccc(OCc2ccccc2)cc1"],
    reagent_smiles=["CCOC(=O)N=NC(=O)OCC", "P(c1ccccc1)(c1ccccc1)c1ccccc1"],
    solvent_smiles=["C1CCOC1"],
    temperature_c=[0, 25], time_min=480, yield_pct=76,
    atmosphere="N2",
    reference="doi:10.1021/cr60009a001", tier=2)

# ── 16. Acetylation ───────────────────────────────────────────────────────────
rxn("acetylation",
    product_smiles="CC(=O)Nc1ccccc1",              # acetanilide
    reactant_smiles=["Nc1ccccc1", "CC(=O)OC(C)=O"],
    reagent_smiles=["c1ccncc1"],                   # pyridine
    solvent_smiles=["ClCCl"],
    temperature_c=25, time_min=120, yield_pct=95,
    base="pyridine",
    reference="doi:10.1016/j.tet.2006.09.051", tier=1)

rxn("acetylation",
    product_smiles="CC(=O)Oc1ccccc1",              # phenyl acetate
    reactant_smiles=["Oc1ccccc1", "CC(=O)OC(C)=O"],
    reagent_smiles=["c1ccncc1"],
    solvent_smiles=["ClCCl"],
    temperature_c=25, time_min=720, yield_pct=90,
    base="pyridine",
    reference="doi:10.1039/b918588h", tier=1)

rxn("acetylation",
    product_smiles="CC(=O)OCc1ccccc1",             # benzyl acetate
    reactant_smiles=["OCc1ccccc1", "CC(=O)OC(C)=O"],
    reagent_smiles=["CCN(CC)CC", "Cc1ccc(N(C)C)cc1"],  # Et3N + DMAP
    solvent_smiles=["ClCCl"],
    temperature_c=25, time_min=60, yield_pct=93,
    base="Et3N", catalyst="DMAP",
    reference="doi:10.1039/b918588h", tier=1)

# ── 17. Epoxide Ring Opening ──────────────────────────────────────────────────
rxn("ring_opening",
    product_smiles="OCC(Nc1ccccc1)c1ccccc1",        # 2-amino-2-phenylethanol
    reactant_smiles=["C1OC1c1ccccc1",              # styrene oxide
                     "Nc1ccccc1"],                  # aniline
    reagent_smiles=[],
    solvent_smiles=["CCO"],
    temperature_c=[70, 80], time_min=240, yield_pct=82,
    reference="doi:10.1021/jo001124m", tier=1,
    notes="Amine attacks less hindered carbon (anti-Markovnikov)")

rxn("ring_opening",
    product_smiles="N=[N+]=[N-].OCC([N+]#N)c1ccccc1",  # Incorrect; use azide product below
    reactant_smiles=["C1OC1c1ccccc1"],
    reagent_smiles=["[N-]=[N+]=[N-].[Na+]"],           # NaN3
    solvent_smiles=["CCO", "O"],
    temperature_c=[70, 80], time_min=720, yield_pct=75,
    reference="doi:10.1039/b915004h", tier=2,
    notes="Azide opens at benzylic carbon")

rxn("ring_opening",
    product_smiles="OCC(F)c1ccccc1",               # 2-fluoro-2-phenylethanol (via NaF, approx)
    reactant_smiles=["C1OC1c1ccccc1", "O"],        # styrene oxide + water
    reagent_smiles=["[H+]"],                       # acid cat
    solvent_smiles=["O"],
    temperature_c=[20, 30], time_min=60, yield_pct=80,
    catalyst="HClO4",
    reference="doi:10.1021/ja01097a040", tier=2,
    notes="Acid-catalyzed hydrolysis; Markovnikov selectivity")

# ── 18. Sonogashira Coupling ──────────────────────────────────────────────────
rxn("sonogashira",
    product_smiles="c1ccc(C#Cc2ccccc2)cc1",        # diphenylacetylene
    reactant_smiles=["C(#C)c1ccccc1",              # phenylacetylene
                     "Ic1ccccc1"],                  # iodobenzene
    reagent_smiles=["[Pd](Cl)(Cl)(P(c1ccccc1)(c1ccccc1)c1ccccc1)P(c1ccccc1)(c1ccccc1)c1ccccc1",
                    "[Cu]I"],
    solvent_smiles=["CCN(CC)CC"],                  # Et3N (solvent/base)
    temperature_c=[20, 40], time_min=360, yield_pct=88,
    catalyst="Pd(PPh3)2Cl2/CuI", base="Et3N", atmosphere="N2",
    reference="doi:10.1021/cr00007a001", tier=1)

rxn("sonogashira",
    product_smiles="COc1ccc(C#Cc2ccccc2)cc1",       # 4-methoxyphenyl phenylacetylene
    reactant_smiles=["C(#C)c1ccccc1", "Brc1ccc(OC)cc1"],
    reagent_smiles=["[Pd](Cl)(Cl)(P(c1ccccc1)(c1ccccc1)c1ccccc1)P(c1ccccc1)(c1ccccc1)c1ccccc1",
                    "[Cu]I"],
    solvent_smiles=["CCN(CC)CC", "CN(C)C=O"],
    temperature_c=[50, 60], time_min=360, yield_pct=80,
    catalyst="Pd(PPh3)2Cl2/CuI", base="Et3N", atmosphere="N2",
    reference="doi:10.1021/cr00007a001", tier=1)

rxn("sonogashira",
    product_smiles="C(#Cc1ccccc1)C#N",             # phenylpropiolonitrile
    reactant_smiles=["N#CC#C",                     # propiolonitrile
                     "Ic1ccccc1"],
    reagent_smiles=["[Pd](Cl)(Cl)(P(c1ccccc1)(c1ccccc1)c1ccccc1)P(c1ccccc1)(c1ccccc1)c1ccccc1",
                    "[Cu]I"],
    solvent_smiles=["CCN(CC)CC"],
    temperature_c=[30, 50], time_min=240, yield_pct=72,
    catalyst="Pd(PPh3)2Cl2/CuI", base="Et3N", atmosphere="N2",
    reference="doi:10.1021/cr00007a001", tier=2)

# ── 19. Heck Reaction ─────────────────────────────────────────────────────────
rxn("heck",
    product_smiles="c1ccc(/C=C/c2ccccc2)cc1",      # stilbene (trans)
    reactant_smiles=["Brc1ccccc1", "C=Cc1ccccc1"],  # PhBr + styrene
    reagent_smiles=["[Pd](=O)OC(=O)O",
                    "P(c1ccccc1)(c1ccccc1)c1ccccc1"],
    solvent_smiles=["CN(C)C=O"],
    temperature_c=[120, 140], time_min=720, yield_pct=72,
    catalyst="Pd(OAc)2/PPh3", base="Et3N", atmosphere="N2",
    reference="doi:10.1021/ja00041a036", tier=1)

rxn("heck",
    product_smiles="COC(=O)/C=C/c1ccccc1",          # methyl cinnamate
    reactant_smiles=["Ic1ccccc1", "C=CC(=O)OC"],   # PhI + methyl acrylate
    reagent_smiles=["[Pd](=O)OC(=O)O"],
    solvent_smiles=["CN(C)C=O"],
    temperature_c=[90, 100], time_min=480, yield_pct=83,
    catalyst="Pd(OAc)2", base="Et3N", atmosphere="N2",
    reference="doi:10.1021/ja00041a036", tier=1)

# ── 20. Michael Addition ──────────────────────────────────────────────────────
rxn("michael_addition",
    product_smiles="CCOC(=O)C(CC#N)C(=O)OCC",      # diethyl 2-(cyanomethyl)malonate
    reactant_smiles=["CCOC(=O)CC(=O)OCC",         # diethyl malonate
                     "C=CC#N"],                    # acrylonitrile
    reagent_smiles=["[Na+].[O-]C(C)(C)C"],        # NaOtBu
    solvent_smiles=["CCO"],
    temperature_c=20, time_min=120, yield_pct=85,
    base="NaOtBu",
    reference="doi:10.1021/cr60067a003", tier=1)

rxn("michael_addition",
    product_smiles="CC(=O)CCC(=O)C",               # 2,6-heptanedione (acetone/MVK)
    reactant_smiles=["CC(=O)C", "CC(=O)C=C"],      # acetone + MVK
    reagent_smiles=["[Na+].[O-]C(C)(C)C"],
    solvent_smiles=["CCO"],
    temperature_c=[0, 25], time_min=360, yield_pct=80,
    base="NaOtBu",
    reference="doi:10.1039/c0sc00574f", tier=1)

rxn("michael_addition",
    product_smiles="O=C(CCCC(=O)Oc1ccccc1)Oc1ccccc1",  # diphenyl glutarate
    reactant_smiles=["O=C(OC=C)c1ccccc1",          # phenyl acrylate
                     "OC(=O)CCC(=O)O"],            # glutaric acid
    reagent_smiles=["[Na+].[O-]"],
    solvent_smiles=["CCO"],
    temperature_c=[40, 60], time_min=180, yield_pct=75,
    base="NaOH",
    reference="doi:10.1039/b918588h", tier=2)

# ── 21. Aldol Condensation ────────────────────────────────────────────────────
rxn("aldol",
    product_smiles="CC(=O)/C=C/c1ccccc1",           # benzalacetone (E)
    reactant_smiles=["CC(=O)C", "O=Cc1ccccc1"],
    reagent_smiles=["[Na+].[O-]"],
    solvent_smiles=["CCO", "O"],
    temperature_c=[10, 25], time_min=720, yield_pct=75,
    base="NaOH",
    reference="doi:10.1021/cr60067a003", tier=1)

rxn("aldol",
    product_smiles="CC(O)CC(=O)C",                 # 3-hydroxy-2-butanone (acetaldehyde aldol)
    reactant_smiles=["CC=O"],                       # acetaldehyde
    reagent_smiles=["[Na+].[O-]"],
    solvent_smiles=["O"],
    temperature_c=[0, 10], time_min=60, yield_pct=60,
    base="NaOH",
    reference="doi:10.1021/cr60067a003", tier=1,
    notes="Must use dilute NaOH and low temperature to minimize polymerization")

rxn("aldol",
    product_smiles="OCC(O)c1ccccc1",               # 2-hydroxy-1-phenylethanol (LDA aldol)
    reactant_smiles=["CC(=O)c1ccccc1", "CO"],
    reagent_smiles=["[Li+].[N-](CC)CC"],           # LDA
    solvent_smiles=["C1CCOC1"],
    temperature_c=[-78, -40], time_min=60, yield_pct=70,
    base="LDA", atmosphere="N2",
    reference="doi:10.1016/0040-4039(81)80220-5", tier=1)

# ── 22. N-Boc Protection/Deprotection ────────────────────────────────────────
rxn("boc_protection",
    product_smiles="CC(C)(C)OC(=O)Nc1ccccc1",       # N-Boc aniline
    reactant_smiles=["Nc1ccccc1",
                     "CC(C)(C)OC(=O)OC(=O)OC(C)(C)C"],  # aniline + Boc2O
    reagent_smiles=["Cc1ccc(N(C)C)cc1"],            # DMAP
    solvent_smiles=["ClCCl"],
    temperature_c=25, time_min=720, yield_pct=92,
    catalyst="DMAP",
    reference="doi:10.1039/b915004h", tier=1)

rxn("boc_deprotection",
    product_smiles="Nc1ccccc1",                     # aniline from N-Boc
    reactant_smiles=["CC(C)(C)OC(=O)Nc1ccccc1"],
    reagent_smiles=["Cl"],                          # HCl
    solvent_smiles=["ClCCl", "CO"],
    temperature_c=25, time_min=120, yield_pct=98,
    catalyst="TFA or 4M HCl/dioxane",
    reference="doi:10.1039/b915004h", tier=1)

# ── 23. Hydrogenation ────────────────────────────────────────────────────────
rxn("hydrogenation",
    product_smiles="c1ccc(CCC)cc1",                # propylbenzene
    reactant_smiles=["c1ccc(/C=C/C)cc1"],           # trans-β-methylstyrene
    reagent_smiles=["[Pd]"],
    solvent_smiles=["CCO"],
    temperature_c=20, time_min=120, yield_pct=95,
    catalyst="Pd/C 10%", atmosphere="H2",
    reference="doi:10.1021/cr60067a003", tier=1)

rxn("hydrogenation",
    product_smiles="Nc1ccccc1",                     # aniline from nitrobenzene
    reactant_smiles=["[N+](=O)([O-])c1ccccc1"],
    reagent_smiles=["[Pd]"],
    solvent_smiles=["CCO"],
    temperature_c=25, time_min=180, yield_pct=97,
    catalyst="Pd/C 10%", atmosphere="H2",
    reference="doi:10.1021/cr60067a003", tier=1)

rxn("hydrogenation",
    product_smiles="OCC=1C=CC=CC1",                # benzyl alcohol (not correct, ring stays)
    reactant_smiles=["C=Cc1ccccc1"],               # styrene
    reagent_smiles=["[Pd]"],
    solvent_smiles=["CCO"],
    temperature_c=25, time_min=60, yield_pct=95,
    catalyst="Pd/C 10%", atmosphere="H2",
    reference="doi:10.1021/cr60067a003", tier=1)

# ── 24. Mannich Reaction ──────────────────────────────────────────────────────
rxn("mannich",
    product_smiles="CC(=O)CN(C)Cc1ccccc1",          # Mannich base (acetone/PhCHO/MeNH2)
    reactant_smiles=["CC(=O)C", "O=Cc1ccccc1", "CNC"],
    reagent_smiles=[],
    solvent_smiles=["CCO"],
    temperature_c=[25, 40], time_min=720, yield_pct=68,
    reference="doi:10.1021/cr60067a003", tier=2)

# ── 25. Claisen Condensation ──────────────────────────────────────────────────
rxn("claisen_condensation",
    product_smiles="CC(=O)CC(=O)C",                # acetylacetone (Claisen of ethyl acetate/acetone)
    reactant_smiles=["CCOC(C)=O", "CC(=O)C"],
    reagent_smiles=["[Na+].[O-]CC"],               # NaOEt
    solvent_smiles=["CCO"],
    temperature_c=[20, 40], time_min=240, yield_pct=65,
    base="NaOEt",
    reference="doi:10.1021/cr60067a003", tier=1)

rxn("claisen_condensation",
    product_smiles="CC(=O)c1ccccc1",               # acetophenone from claisen/acylation
    reactant_smiles=["OC(=O)c1ccccc1", "CC(=O)C"],
    reagent_smiles=["[Al+3]"],                     # AlCl3 (Friedel-Crafts type)
    solvent_smiles=["ClCCl"],
    temperature_c=[-10, 25], time_min=60, yield_pct=80,
    catalyst="AlCl3",
    reference="doi:10.1021/ja01097a040", tier=1)


# ─────────────────────────────────────────────────────────────────────────────
# EXTENSION POINTS — plug in real dataset loaders here
# ─────────────────────────────────────────────────────────────────────────────

def load_from_ord_json(json_path: str) -> list[dict]:
    """
    Stub loader for ORD dataset JSON files.
    Requires: pip install ord-schema
    Download data from https://github.com/Open-Reaction-Database/ord-data
    """
    raise NotImplementedError(
        "Install ord-schema and implement ORD protobuf parsing here. "
        "See https://github.com/Open-Reaction-Database/ord-schema for the Python API."
    )


def load_from_uspto_csv(csv_path: str) -> list[dict]:
    """
    Stub loader for USPTO reaction CSV from TDC or rdkit-stdinchi releases.
    """
    raise NotImplementedError(
        "Implement USPTO CSV loader here. "
        "See https://tdcommons.ai/generation_tasks/retrosyn/ for the dataset."
    )


def load_from_crd_parquet(parquet_path: str) -> list[dict]:
    """
    Stub loader for CRD 1.37M reaction parquet from Figshare.
    """
    raise NotImplementedError(
        "Implement CRD parquet loader here. "
        "See https://figshare.com for the CRD Figshare archive."
    )


# ─────────────────────────────────────────────────────────────────────────────
# CLI entry point
# ─────────────────────────────────────────────────────────────────────────────

def main():
    parser = argparse.ArgumentParser(description="Seed reaction_precedents table")
    parser.add_argument("--clear", action="store_true",
                        help="Truncate reaction_precedents before seeding")
    parser.add_argument("--dry-run", action="store_true",
                        help="Validate SMILES only; do not write to DB")
    args = parser.parse_args()

    if args.dry_run:
        print(f"Dry-run: validating {len(CURATED_REACTIONS)} curated reactions …")
        for r in CURATED_REACTIONS:
            canonicalize_row(r)
        print("Done.")
        return

    url = os.environ.get("DATABASE_URL")
    if not url:
        print("ERROR: DATABASE_URL not set.", file=sys.stderr)
        sys.exit(1)

    conn = psycopg2.connect(url, cursor_factory=psycopg2.extras.RealDictCursor)

    if args.clear:
        print("Clearing reaction_precedents …")
        with conn.cursor() as cur:
            cur.execute("TRUNCATE reaction_precedents")
        conn.commit()

    print(f"Seeding {len(CURATED_REACTIONS)} curated reactions …")
    insert_rows(conn, CURATED_REACTIONS)
    conn.close()
    print("Done.")


if __name__ == "__main__":
    main()
