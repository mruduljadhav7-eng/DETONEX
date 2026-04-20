"""
MJ Labs Chemistry Engine — FastAPI microservice.

Provides RDKit-powered retrosynthesis and step validation
endpoints for the Node/Express orchestrator.
"""

import os
import json
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from typing import Optional
from rdkit import Chem
from rdkit.Chem import Descriptors

from engine import retro_search, validate_step, canonical, is_commercial, ENGINE_VERSION

app = FastAPI(
    title="MJ Labs Chemistry Engine",
    version="1.0.0",
    docs_url="/docs",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


class RetroRequest(BaseModel):
    target_smiles: str = Field(..., description="SMILES of target molecule")
    target_name: Optional[str] = Field(None, description="Common name of target")
    max_depth: int = Field(3, ge=1, le=5, description="Max retro steps")
    max_routes: int = Field(5, ge=1, le=10, description="Max routes to return")


class ValidateRequest(BaseModel):
    reactant_smiles: list[str] = Field(..., description="SMILES of reactants")
    product_smiles: str = Field(..., description="SMILES of product")


class ResolveRequest(BaseModel):
    name: str = Field(..., description="Molecule name to resolve to SMILES")


@app.get("/health")
def health():
    return {"status": "ok", "engine": "rdkit", "version": ENGINE_VERSION}


@app.post("/retro")
def retro(req: RetroRequest):
    """
    Run retrosynthesis on a target SMILES.
    Returns candidate routes with scores, steps, and starting materials.
    """
    mol = Chem.MolFromSmiles(req.target_smiles)
    if not mol:
        raise HTTPException(400, f"Invalid SMILES: {req.target_smiles}")

    can = Chem.MolToSmiles(mol)
    mw = round(Descriptors.MolWt(mol), 2)
    formula = Chem.rdMolDescriptors.CalcMolFormula(mol)

    routes = retro_search(
        target_smiles=can,
        max_depth=req.max_depth,
        max_routes=req.max_routes,
    )

    return {
        "engine_version": ENGINE_VERSION,
        "target": {
            "smiles": can,
            "name": req.target_name,
            "molecular_formula": formula,
            "molecular_weight": mw,
        },
        "route_count": len(routes),
        "routes": [
            {
                "route_id": r.route_id,
                "total_steps": r.total_steps,
                "estimated_yield_pct": r.estimated_yield_pct,
                "score": r.score,
                "all_commercial": r.all_commercial,
                "starting_materials": r.starting_materials,
                "steps": [
                    {
                        "step_index": i + 1,
                        "template_id": s.template_id,
                        "template_name": s.template_name,
                        "category": s.category,
                        "product_smiles": s.product_smiles,
                        "precursor_smiles": s.precursor_smiles,
                        "typical_yield_pct": s.typical_yield_pct,
                        "conditions": s.conditions,
                        "reliability": s.reliability,
                    }
                    for i, s in enumerate(r.steps)
                ],
            }
            for r in routes
        ],
    }


@app.post("/validate")
def validate(req: ValidateRequest):
    """
    Validate a proposed reaction step for chemical plausibility.
    Checks atom balance, MW ratio, and substructure relationships.
    """
    result = validate_step(req.reactant_smiles, req.product_smiles)
    return result


@app.post("/resolve")
def resolve(req: ResolveRequest):
    """
    Attempt to resolve a compound name to canonical SMILES.
    Uses a built-in lookup of common compounds.
    Falls back to returning null if unknown.
    """
    name_lower = req.name.lower().strip()

    NAME_TO_SMILES = {
        "paracetamol": "CC(=O)Nc1ccc(O)cc1",
        "acetaminophen": "CC(=O)Nc1ccc(O)cc1",
        "aspirin": "CC(=O)Oc1ccccc1C(=O)O",
        "acetylsalicylic acid": "CC(=O)Oc1ccccc1C(=O)O",
        "ibuprofen": "CC(C)Cc1ccc(C(C)C(=O)O)cc1",
        "caffeine": "Cn1c(=O)c2c(ncn2C)n(C)c1=O",
        "benzocaine": "CCOC(=O)c1ccc(N)cc1",
        "lidocaine": "CCN(CC)CC(=O)Nc1c(C)cccc1C",
        "aniline": "Nc1ccccc1",
        "benzoic acid": "OC(=O)c1ccccc1",
        "salicylic acid": "OC(=O)c1ccccc1O",
        "phenol": "Oc1ccccc1",
        "toluene": "Cc1ccccc1",
        "acetone": "CC(=O)C",
        "ethanol": "CCO",
        "methanol": "CO",
        "acetic acid": "CC(=O)O",
        "nitrobenzene": "O=[N+]([O-])c1ccccc1",
        "p-aminophenol": "Nc1ccc(O)cc1",
        "4-aminophenol": "Nc1ccc(O)cc1",
        "vanillin": "O=Cc1ccc(O)c(OC)c1",
        "indigo": "O=C1/C(=C2\\Nc3ccccc3/C2=O)Nc2ccccc21",
        "methyl orange": "CN(C)c1ccc(/N=N/c2ccc(S(=O)(=O)O)cc2)cc1",
        "nylon-6,6 monomer (adipoyl chloride)": "ClC(=O)CCCCC(=O)Cl",
        "polystyrene monomer (styrene)": "C=Cc1ccccc1",
        "glyphosate": "OC(=O)CNCP(=O)(O)O",
        "citric acid": "OC(=O)CC(O)(CC(=O)O)C(=O)O",
        "acetanilide": "CC(=O)Nc1ccccc1",
        "p-nitrobenzoic acid": "OC(=O)c1ccc([N+](=O)[O-])cc1",
        "cinnamic acid": "OC(=O)/C=C/c1ccccc1",
        "biphenyl": "c1ccc(-c2ccccc2)cc1",
        "naphthalene": "c1ccc2ccccc2c1",
        "anthracene": "c1ccc2cc3ccccc3cc2c1",
        "pyridine": "c1ccncc1",
        "imidazole": "c1cnc[nH]1",
        "thiophene": "c1ccsc1",
        "furan": "c1ccoc1",
        "glycine": "NCC(=O)O",
        "alanine": "CC(N)C(=O)O",
        "glucose": "OC[C@H]1OC(O)[C@H](O)[C@@H](O)[C@@H]1O",
        "sucrose": "OC[C@H]1OC(O[C@@]2(CO)OC[C@@H](O)[C@@H]2O)[C@H](O)[C@@H](O)[C@@H]1O",
        "urea": "NC(=O)N",
        "formaldehyde": "C=O",
        "acetic anhydride": "CC(=O)OC(=O)C",
    }

    smiles = NAME_TO_SMILES.get(name_lower)
    if smiles:
        mol = Chem.MolFromSmiles(smiles)
        if mol:
            return {
                "name": req.name,
                "smiles": Chem.MolToSmiles(mol),
                "molecular_formula": Chem.rdMolDescriptors.CalcMolFormula(mol),
                "molecular_weight": round(Descriptors.MolWt(mol), 2),
                "resolved": True,
            }

    return {
        "name": req.name,
        "smiles": None,
        "resolved": False,
        "message": f"Could not resolve '{req.name}' to SMILES. Provide SMILES directly.",
    }


# ── Reaction Precedent endpoints ──────────────────────────────────────────────

from precedents import search_precedents, aggregate_conditions, canonical_smiles as _canonical
from dataclasses import asdict

class PrecedentSearchRequest(BaseModel):
    product_smiles:    Optional[str]       = Field(None, description="Target product SMILES")
    reactant_smiles:   list[str]           = Field(default_factory=list, description="Reactant SMILES")
    top_k:            int                  = Field(10, ge=1, le=50, description="Max results")
    min_similarity:   float               = Field(0.10, ge=0.0, le=1.0)


class ConditionsRequest(BaseModel):
    product_smiles:  Optional[str]  = Field(None)
    reactant_smiles: list[str]      = Field(default_factory=list)
    top_k:           int            = Field(15, ge=1, le=50)


@app.post("/precedents")
def find_precedents(req: PrecedentSearchRequest):
    """
    Find similar precedent reactions using Morgan fingerprint Tanimoto similarity.
    Returns top-k hits sorted by combined product + reactant similarity.
    """
    if not req.product_smiles and not req.reactant_smiles:
        raise HTTPException(400, "Provide at least product_smiles or reactant_smiles.")

    # Canonicalize inputs
    prod = _canonical(req.product_smiles) if req.product_smiles else None
    reacts = [s for s in [_canonical(r) for r in req.reactant_smiles] if s]

    try:
        hits = search_precedents(
            product_smiles=prod,
            reactant_smiles_list=reacts,
            top_k=req.top_k,
            min_similarity=req.min_similarity,
        )
    except Exception as exc:
        raise HTTPException(500, f"Precedent search failed: {exc}")

    return {
        "query": {"product_smiles": prod, "reactant_smiles": reacts},
        "n_hits": len(hits),
        "hits": [
            {
                "id": h.id,
                "source": h.source,
                "reaction_type": h.reaction_type,
                "product_smiles": h.product_smiles,
                "reactant_smiles": h.reactant_smiles,
                "reagent_smiles": h.reagent_smiles,
                "solvent_smiles": h.solvent_smiles,
                "conditions": h.conditions,
                "yield_pct": h.yield_pct,
                "reference": h.reference,
                "tier": h.tier,
                "notes": h.notes,
                "similarity": round(h.similarity, 4),
                "reactant_sim": round(h.reactant_sim, 4),
            }
            for h in hits
        ],
    }


@app.post("/conditions")
def suggest_conditions(req: ConditionsRequest):
    """
    Aggregate condition statistics across top-k similar precedents.
    Returns support level, common solvents, temperature range, yield range, etc.
    """
    if not req.product_smiles and not req.reactant_smiles:
        raise HTTPException(400, "Provide at least product_smiles or reactant_smiles.")

    prod = _canonical(req.product_smiles) if req.product_smiles else None
    reacts = [s for s in [_canonical(r) for r in req.reactant_smiles] if s]

    try:
        hits = search_precedents(product_smiles=prod, reactant_smiles_list=reacts, top_k=req.top_k)
        agg  = aggregate_conditions(hits)
    except Exception as exc:
        raise HTTPException(500, f"Condition aggregation failed: {exc}")

    return asdict(agg)


if __name__ == "__main__":
    import uvicorn
    port = int(os.environ.get("CHEM_ENGINE_PORT", "8090"))
    uvicorn.run(app, host="0.0.0.0", port=port)
