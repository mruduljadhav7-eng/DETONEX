"""
Retrosynthesis search engine using RDKit reaction SMARTS templates.

Performs a breadth-first search over template applications to find
multi-step routes from a target molecule back to commercially
available starting materials.
"""

from dataclasses import dataclass, field
from typing import Optional
from rdkit import Chem
from rdkit.Chem import AllChem, Descriptors, rdChemReactions
from templates import RETRO_TEMPLATES, COMMERCIAL_SMILES, COMMERCIAL_CANONICAL

# ── Engine version: BUMP this whenever templates, scoring, or search
# hyperparameters change. Used as the cache namespace on the Node side
# so stale cached routes are auto-invalidated after an upgrade.
ENGINE_VERSION = "1.1.0-bfs-deterministic"

# Sort templates once, deterministically, so BFS expansion order is stable
# across processes and Python runs (dict iteration is ordered, but any
# upstream change to template list ordering would silently change results).
RETRO_TEMPLATES_SORTED = sorted(RETRO_TEMPLATES, key=lambda t: t["id"])


def _init_commercial():
    """Canonicalize all commercial SMILES on first use."""
    if COMMERCIAL_CANONICAL:
        return
    for smi, name in COMMERCIAL_SMILES.items():
        mol = Chem.MolFromSmiles(smi)
        if mol:
            can = Chem.MolToSmiles(mol)
            COMMERCIAL_CANONICAL[can] = name


def is_commercial(smiles: str) -> Optional[str]:
    """Return commercial name if smiles is a known starting material, else None."""
    _init_commercial()
    mol = Chem.MolFromSmiles(smiles)
    if not mol:
        return None
    can = Chem.MolToSmiles(mol)
    return COMMERCIAL_CANONICAL.get(can)


def canonical(smiles: str) -> Optional[str]:
    mol = Chem.MolFromSmiles(smiles)
    return Chem.MolToSmiles(mol) if mol else None


@dataclass
class RetroStep:
    template_id: str
    template_name: str
    category: str
    product_smiles: str
    precursor_smiles: list[str]
    typical_yield_pct: int
    conditions: str
    reliability: str


@dataclass
class RetroRoute:
    route_id: str
    target_smiles: str
    steps: list[RetroStep]
    starting_materials: list[dict]
    total_steps: int
    estimated_yield_pct: float
    score: float
    all_commercial: bool


def apply_template(target_smiles: str, template: dict) -> list[list[str]]:
    """
    Apply a retrosynthetic template to a target molecule.
    Returns a list of precursor sets (each is a list of SMILES).
    """
    mol = Chem.MolFromSmiles(target_smiles)
    if not mol:
        return []

    try:
        rxn = rdChemReactions.ReactionFromSmarts(template["retro_smarts"])
    except Exception:
        return []

    try:
        results = rxn.RunReactants((mol,))
    except Exception:
        return []

    precursor_sets = []
    seen = set()
    for product_set in results:
        precursors = []
        valid = True
        for p in product_set:
            try:
                Chem.SanitizeMol(p)
                smi = Chem.MolToSmiles(p)
                if not smi or smi == target_smiles:
                    valid = False
                    break
                precursors.append(smi)
            except Exception:
                valid = False
                break

        if valid and precursors:
            key = tuple(sorted(precursors))
            if key not in seen:
                seen.add(key)
                precursor_sets.append(precursors)

    return precursor_sets


def retro_search(
    target_smiles: str,
    max_depth: int = 3,
    max_routes: int = 6,
) -> list[RetroRoute]:
    """
    BFS retrosynthesis: apply templates recursively until all precursors
    are commercially available or max_depth is reached.
    """
    _init_commercial()

    target_can = canonical(target_smiles)
    if not target_can:
        return []

    @dataclass
    class SearchNode:
        smiles: str
        depth: int
        steps: list[RetroStep] = field(default_factory=list)

    routes: list[RetroRoute] = []
    queue = [SearchNode(smiles=target_can, depth=0)]
    visited_states: set[str] = set()
    route_counter = 0

    while queue and route_counter < max_routes * 3:
        node = queue.pop(0)

        if node.depth >= max_depth:
            continue

        if is_commercial(node.smiles):
            continue

        state_key = f"{node.smiles}@{node.depth}"
        if state_key in visited_states:
            continue
        visited_states.add(state_key)

        for template in RETRO_TEMPLATES_SORTED:
            precursor_sets = apply_template(node.smiles, template)

            for precursors in precursor_sets[:2]:
                step = RetroStep(
                    template_id=template["id"],
                    template_name=template["name"],
                    category=template["category"],
                    product_smiles=node.smiles,
                    precursor_smiles=precursors,
                    typical_yield_pct=template["typical_yield_pct"],
                    conditions=template["conditions"],
                    reliability=template["reliability"],
                )

                new_steps = node.steps + [step]
                all_precursors_commercial = all(
                    is_commercial(p) is not None for p in precursors
                )

                if all_precursors_commercial:
                    route_counter += 1
                    total_yield = 1.0
                    for s in new_steps:
                        total_yield *= s.typical_yield_pct / 100.0

                    starting_mats = []
                    seen_mats = set()
                    for s in new_steps:
                        for p in s.precursor_smiles:
                            name = is_commercial(p)
                            if name and name not in seen_mats:
                                seen_mats.add(name)
                                starting_mats.append({
                                    "smiles": p,
                                    "name": name,
                                    "commercial": True,
                                })

                    score = _score_route(new_steps, total_yield)
                    routes.append(RetroRoute(
                        route_id=f"PY{route_counter:03d}",
                        target_smiles=target_can,
                        steps=new_steps,
                        starting_materials=starting_mats,
                        total_steps=len(new_steps),
                        estimated_yield_pct=round(total_yield * 100, 1),
                        score=score,
                        all_commercial=True,
                    ))

                    if len(routes) >= max_routes:
                        break
                else:
                    for p in precursors:
                        if not is_commercial(p):
                            queue.append(SearchNode(
                                smiles=p,
                                depth=node.depth + 1,
                                steps=new_steps,
                            ))

            if len(routes) >= max_routes:
                break

    # Stable sort: score desc, then route_id asc for deterministic tie-breaking
    routes.sort(key=lambda r: (-r.score, r.route_id))
    return routes[:max_routes]


def _score_route(steps: list[RetroStep], total_yield: float) -> float:
    """Score a route 0–100 based on yield, step count, and reliability."""
    yield_score = total_yield * 40
    step_penalty = max(0, 30 - (len(steps) - 1) * 8)
    reliability_bonus = sum(
        10 if s.reliability == "high" else 5 if s.reliability == "medium" else 0
        for s in steps
    ) / max(len(steps), 1)

    return min(100, max(0, round(yield_score + step_penalty + reliability_bonus, 1)))


def validate_step(
    reactant_smiles: list[str],
    product_smiles: str,
) -> dict:
    """
    Validate a proposed reaction step for chemical plausibility.
    Checks atom conservation, valid SMILES, and substructure relationships.
    """
    product_mol = Chem.MolFromSmiles(product_smiles)
    if not product_mol:
        return {
            "valid": False,
            "plausible": False,
            "reason": "Invalid product SMILES",
            "checks": {},
        }

    reactant_mols = []
    for smi in reactant_smiles:
        mol = Chem.MolFromSmiles(smi)
        if not mol:
            return {
                "valid": False,
                "plausible": False,
                "reason": f"Invalid reactant SMILES: {smi}",
                "checks": {},
            }
        reactant_mols.append(mol)

    product_atoms = {}
    for atom in product_mol.GetAtoms():
        sym = atom.GetSymbol()
        product_atoms[sym] = product_atoms.get(sym, 0) + 1

    reactant_atoms = {}
    for mol in reactant_mols:
        for atom in mol.GetAtoms():
            sym = atom.GetSymbol()
            reactant_atoms[sym] = reactant_atoms.get(sym, 0) + 1

    heavy_product = sum(v for k, v in product_atoms.items() if k != "H")
    heavy_reactant = sum(v for k, v in reactant_atoms.items() if k != "H")

    atom_balance_ok = heavy_reactant >= heavy_product * 0.7

    product_mw = Descriptors.MolWt(product_mol)
    reactant_mw = sum(Descriptors.MolWt(m) for m in reactant_mols)
    mw_plausible = reactant_mw * 0.3 <= product_mw <= reactant_mw * 1.5

    has_substructure = False
    for mol in reactant_mols:
        if product_mol.HasSubstructMatch(mol):
            has_substructure = True
            break

    plausible = atom_balance_ok and mw_plausible

    return {
        "valid": True,
        "plausible": plausible,
        "reason": "Step appears chemically plausible" if plausible else "Step may be implausible — check atom economy and mechanism",
        "checks": {
            "product_mw": round(product_mw, 2),
            "reactant_mw_total": round(reactant_mw, 2),
            "atom_balance_ok": atom_balance_ok,
            "mw_ratio_plausible": mw_plausible,
            "substructure_match": has_substructure,
            "product_heavy_atoms": heavy_product,
            "reactant_heavy_atoms": heavy_reactant,
        },
    }
