"""
Step 2b (optional) — Assign reaction_type labels to clean_reactions using SMARTS matching.

The TDC USPTO dataset does not include reaction_type labels.  This script runs
RDKit SMARTS substructure matching on the product and reactant SMILES to assign
approximate reaction_type values that match the MJ Labs taxonomy.

Usage:
    python services/chem-engine/etl/classify_reactions.py [--limit 100000]

Writes results back to clean_reactions.reaction_type in chunks.
"""
import argparse
import logging
import os
import sys

import psycopg2
from rdkit import Chem
from rdkit.Chem import AllChem

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger(__name__)

# ─── Reaction type classification rules ──────────────────────────────────────
# Each entry: (reaction_type, product_smarts, reactant_smarts_required)
# product_smarts         — substructure that must exist in the product
# reactant_smarts_needed — list of SMARTS that must match AT LEAST ONE reactant
#                          (empty list = no reactant check)

RULES: list[tuple[str, str | None, list[str]]] = [
    # Amide coupling — product has C(=O)N
    ("amide_coupling",       "C(=O)N",      ["C(=O)O", "C(=O)Cl", "C(=O)Br"]),
    # Esterification — product has ester, reactant has carboxylic acid + alcohol
    ("esterification",       "C(=O)O[C;!$(C=O)]", ["C(=O)O"]),
    # Suzuki coupling — biaryl or vinyl-aryl, reactant has B
    ("suzuki_coupling",      "c1ccccc1-c1ccccc1",  ["[B]"]),
    # Grignard — product has C-C with OH, reactant has Mg
    ("grignard",             "[C:1][OH]",          ["[Mg]"]),
    # NaBH4 reduction — product has OH, reactant has C=O
    ("nabh4_reduction",      "[C:1][OH]",          ["[BH4-]", "[B;H4]"]),
    # LiAlH4 reduction — product has OH or amine
    ("lialh4_reduction",     "[C:1][OH,NH2]",      ["[Al]", "[AlH4-]"]),
    # Reductive amination — product has N connected to two carbons
    ("reductive_amination",  "[CH2]N",             ["N", "O=C"]),
    # Wittig — product has C=C, reactants include P
    ("wittig",               "C=C",                ["[P]"]),
    # Buchwald-Hartwig — product has Ar-N, uses Pd
    ("buchwald_hartwig",     "c[N]",               ["[Pd]"]),
    # Acylation — product has C(=O) attached to aromatic
    ("friedel_crafts_acylation", "c-C(=O)",       ["C(=O)Cl", "[Al]"]),
    # SNAr — Ar-Nu product, halide reactant
    ("nucleophilic_aromatic_substitution", "c[NH,nH,OH,SH]", ["cCl", "cBr", "cF", "cI"]),
    # Mitsunobu — inversion of stereocenter, phosphine + DIAD
    ("mitsunobu",            "[C;@@H]O",           ["[P]", "N(=O)=O"]),
    # Boc protection — N-Boc product
    ("boc_protection",       "NC(=O)OC(C)(C)C",   ["NC(=O)OC(C)(C)C", "[Boc]", "CC(C)(C)OC(=O)"]),
    # Boc deprotection — free amine, acidic conditions
    ("boc_deprotection",     "[NH2]",              []  ),
    # Hydrogenation — alkene/alkyne → alkane
    ("hydrogenation",        "[CH2][CH2]",         ["[H][H]", "[Pd]", "[Pt]", "[Ni]"]),
    # Diels-Alder — 6-membered ring product with two double bonds consumed
    ("diels_alder",          "C1CC=CC=C1",         []),
    # Sonogashira — alkyne coupled to arene
    ("sonogashira",          "c-C#C",              ["[Pd]", "[Cu]"]),
    # Heck coupling — aryl vinyl product
    ("heck_coupling",        "c-C=C",              ["[Pd]"]),
    # Michael addition — 1,4 addition to conjugated system
    ("michael_addition",     "[C;!$(C=O)][C:1]C=O", []),
    # Aldol — β-hydroxy carbonyl
    ("aldol",                "C(O)CC=O",           []),
    # Swern / DMP oxidation — ketone or aldehyde product
    ("oxidation",            "[C:1]=O",            ["[S](=O)", "[Cl][Cl]", "[S;D2](C)C", "[Cr]", "[Mn]"]),
    # Mannich — β-amino carbonyl
    ("mannich",              "[CH2]NC=O",          ["O=C", "N"]),
    # Claisen condensation — β-keto ester product
    ("claisen_condensation", "CC(=O)CC(=O)O",     ["C(=O)OC"]),
]

_COMPILED: list[tuple[str, Chem.Mol | None, list[Chem.Mol | None]]] = []


def _compile_rules():
    global _COMPILED
    _COMPILED = []
    for (rxn_type, prod_smarts, reac_list) in RULES:
        prod_q = Chem.MolFromSmarts(prod_smarts) if prod_smarts else None
        reac_q = [Chem.MolFromSmarts(r) for r in reac_list]
        _COMPILED.append((rxn_type, prod_q, reac_q))


def classify(products_smiles: str | None, reactants_smiles: str | None) -> str | None:
    """Return the first matching reaction_type or None."""
    if not _COMPILED:
        _compile_rules()

    prod_mol  = Chem.MolFromSmiles(products_smiles.split(".")[0]) if products_smiles else None
    reac_mols = []
    if reactants_smiles:
        for s in reactants_smiles.split("."):
            m = Chem.MolFromSmiles(s.strip())
            if m:
                reac_mols.append(m)

    for (rxn_type, prod_q, reac_qs) in _COMPILED:
        if prod_q is not None and prod_mol is not None:
            if not prod_mol.HasSubstructMatch(prod_q):
                continue

        if reac_qs:
            matched_any = any(
                any(rm.HasSubstructMatch(rq) for rm in reac_mols if rm)
                for rq in reac_qs if rq
            )
            if not matched_any:
                continue

        return rxn_type

    return None


# ─── Main ─────────────────────────────────────────────────────────────────────

FETCH_SQL = """
    SELECT reaction_id, products_smiles, reactants_smiles
    FROM clean_reactions
    WHERE reaction_type IS NULL AND parsed_ok = TRUE
    LIMIT %s OFFSET %s
"""

UPDATE_SQL = """
    UPDATE clean_reactions SET reaction_type = %s WHERE reaction_id = %s
"""


def main():
    parser = argparse.ArgumentParser(description="Classify clean_reactions by reaction_type")
    parser.add_argument("--limit",  type=int, default=None,
                        help="Max rows to classify (default: all)")
    parser.add_argument("--batch",  type=int, default=5_000)
    args = parser.parse_args()

    db_url = os.environ.get("DATABASE_URL")
    if not db_url:
        log.error("DATABASE_URL not set")
        sys.exit(1)

    _compile_rules()
    log.info("Compiled %d classification rules", len(_COMPILED))

    conn = psycopg2.connect(db_url)
    total_updated = 0
    offset = 0
    batch  = args.batch
    cap    = args.limit or 10_000_000

    while total_updated < cap:
        with conn.cursor() as cur:
            cur.execute(FETCH_SQL, (min(batch, cap - total_updated), offset))
            rows = cur.fetchall()

        if not rows:
            break

        updates = []
        for (rxn_id, products, reactants) in rows:
            rtype = classify(products, reactants)
            if rtype:
                updates.append((rtype, rxn_id))

        if updates:
            with conn.cursor() as cur:
                cur.executemany(UPDATE_SQL, updates)
            conn.commit()

        total_updated += len(rows)
        offset        += len(rows)
        log.info("  Classified %d / %d  (assigned type to %d this batch)",
                 total_updated, cap, len(updates))

    conn.close()
    log.info("Done. Total rows processed: %d", total_updated)


if __name__ == "__main__":
    main()
