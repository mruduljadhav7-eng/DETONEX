---
name: reactants.json vs reactants.yaml source of truth
description: Which file to edit for reactant data fixes (ΔHf°, formulas) and why yaml must not be "synced"
---

# reactants.json vs reactants.yaml

**Rule:** `services/ballistics-engine/data/reactants.json` is the RUNTIME source the engine loads (~2000 entries). `data/reactants.yaml` (~400 entries) is a separate hand-authored file with its OWN per-entry conventions — NOT a generation source for the json.

**Why:** They were audited (task-#888 era): 1773 json entries have no yaml counterpart, and where names overlap, `hf_kj_mol` agrees on only 45/118 — yaml mixes kJ/kg-style and per-C12-unit values for the same compounds. Blindly mirroring a per-mol json value into yaml corrupts yaml's internal convention.

**How to apply:** Make data fixes (ΔHf°, formula, OB%) in reactants.json only, preserving `json.dump(indent=2, ensure_ascii=False)` + trailing newline. Only touch yaml when the yaml-specific validator (`scripts/validate-reactants.py`, CAS + OB% only) requires it. Beware duplicate same-name entries in json (e.g. two "Mercury(II) fulminate" rows with different hf) — update by (name, field-is-null), not by name alone.
