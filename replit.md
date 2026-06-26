# Workspace

## Overview

This project is a pnpm monorepo for MJ Labs, a Virtual Chemistry Laboratory. It features AI-powered reaction prediction, a comprehensive chemical and catalyst database, multi-step reaction timelines, and advanced characterization tools. Key functionalities include a Reaction Optimisation Engine with Design of Experiment (DoE) preview, and a Retrosynthesis & Route Explorer with persistent storage and PubChem integrations. The platform aims to provide a robust environment for chemical research and education.

## User Preferences

- I prefer a structured JSON output from the AI.
- The AI should avoid generating citation data; this is handled by the backend.
- I expect the AI to provide SOP-quality procedures and safety notes for reaction routes.
- I need to be able to provide feedback on retrosynthesis routes.
- I prefer clear navigation and context-aware assistance from the in-app guide.

## System Architecture

The project is structured as a pnpm workspace monorepo utilizing Node.js 24 and TypeScript 5.9. The backend API is built with Express 5, using PostgreSQL and Drizzle ORM for data persistence. Zod is used for validation and Orval for API codegen from an OpenAPI spec. The AI integrations leverage OpenAI (gpt-4o-mini in JSON mode). The frontend is a React application built with Vite, styled using TailwindCSS, and animated with Framer Motion.

**Key Architectural Decisions:**

-   **Monorepo Structure**: Facilitates shared libraries and consistent tooling across `api-server`, `chem-lab`, and various microservices.
-   **Database-centric Design**: All core entities (chemicals, reactions, retro routes, feedback, ELN records, SOPs, permissions) are persisted in PostgreSQL via Drizzle ORM.
-   **Hybrid AI/Engine Approach**: Retrosynthesis combines a Python RDKit chemistry engine (`chem-engine`) for initial route generation and plausibility checks with GPT for explanation, decoration, and additional route generation.
-   **Microservices**: Dedicated Python FastAPI services (`chem-engine`, `ballistics-engine`) handle specialized chemistry and physics calculations, promoting modularity and scalability.
-   **Caching**: In-process LRU caches are implemented for `resolve` (name to SMILES) and `retro` (retrosynthesis routes) calls to optimize performance and reduce redundant API calls.
-   **Strict AI Output Control**: The LLM is instructed to return structured JSON, and citation data is injected by the backend, ensuring data integrity and preventing LLM hallucinations of references.
-   **Chemistry Validation Layer**: A `chemValidation.ts` module performs pre-validation of reactions, detecting forbidden combinations and validating ranges, enhancing safety and reliability.
-   **UI/UX**: The frontend features a virtual chemistry lab interface with rich characterization graphs, a multi-step reaction timeline, and an in-app guide assistant. The design utilizes Inter font and a muted teal color scheme, with `data-theme` for theming.
-   **API Design**: A comprehensive set of RESTful API endpoints manage chemicals, reactions, retrosynthesis, optimization, and guide interactions.
-   **Production Database**: Features a robust ingestion pipeline for a large-scale reaction database (currently 714,017 unique USPTO reactions), with fast similarity search capabilities using Morgan Fingerprints.

## External Dependencies

-   **OpenAI**: Used for AI integrations (gpt-4o-mini).
-   **PostgreSQL**: Primary database for all persistent data.
-   **RDKit**: Python library used within the `chem-engine` microservice for chemical structure manipulation and retrosynthetic analysis.
-   **FastAPI**: Python web framework for `chem-engine` and `ballistics-engine` microservices.
-   **PubChem**: Integrated for molecule 2D structure images.
-   **Scipy**: Python library used in `ballistics-engine` for regression fitting.
-   **RocketCEA**: Python library used in `ballistics-engine` for thermochemistry calculations.

## Ballistics Designer — Solver-Mode Blocks

The Ballistics Designer `ResultsModal` implements 5 explicit solver-mode blocks driven end-to-end from engine → API → UI:

| Block | Key | Provenance values |
|---|---|---|
| Rocket Performance | `rocketPerformance` | `physics` (RocketCEA) or `heuristic` |
| Interior Ballistics | `interiorBallistics` | `physics` (time-series), `heuristic`, or `not_run` |
| Detonation | `detonation` | `physics` (Kamlet-Jacobs), `not_run`, or `not_applicable` |
| Stability & Shelf-Life | `stability` | `heuristic` or `not_run` |
| Sensitivity Screening | `sensitivity` | `heuristic` or `not_run` |

**Python engine** (`services/ballistics-engine/app/schemas/ballistics.py`): `SolverBlock` and `SolverBlocks` Pydantic models; `EvaluateResponse.solver_blocks` field. Also: `TempVsLifePoint`, `DetonationResult` Pydantic models; `AgeingResult.mode`, `AgeingResult.temp_vs_life_curve`, `AgeingResult.service_life_years_40c` fields.
**Python router** (`services/ballistics-engine/app/routers/ballistics.py`): `_build_solver_blocks()` helper populates all 5 blocks after the evaluate pipeline runs. Now wires CJ detonation solver (`compute_cj`) if `has_detonating_components()`.
**Node API layer** (`artifacts/api-server/src/routes/ballistics.ts`): `camelCaseSolverBlocks()` converts snake_case → camelCase for the frontend.
**Frontend** (`artifacts/chem-lab/src/pages/BallisticsPage.tsx`):
- `SolverBlock` / `SolverBlocks` TS interfaces; `solverBlocks` added to `PhysicsData`
- `tabAvailability` useMemo drives tab dimming (`opacity-35 cursor-not-allowed`) for unavailable tabs
- Custom CSS tooltip (`role="tooltip"`, `group/tabtip`) on unavailable tabs: "Not computed for this scenario"
- `SolverProvenanceBanner` component: amber banner for `heuristic` provenance, muted banner for `not_run`
- Banner placed in each of the 4 solver tabs (Rocket, IB, Stability, Sensitivity)

## Ballistics Designer — Phase 2 Enhancements (2026-05-04)

### 1. Expanded Ingredient Database
Added 8 new propellant/explosive ingredients to `PROPELLANT_INGREDIENTS`:
- **Secondary explosives**: PETN, TATB, NTO, FOX-7, DNAN (melt-cast matrix)
- **Energetic binders/plasticisers**: polyNIMMO, BDNPA/F, Bu-NENA
- **Stabiliser**: Ethyl centralite (EC)

### 2. Shelf-Life Improvements
- `services/ballistics-engine/app/services/ageing.py`: Three-path model — `stabiliser_depletion` (DPA/MC with Arrhenius ODE), `composite_binder` (HTPB-class range estimate), `fallback_kinetics` (generic CHNO kinetics for non-stabiliser non-composite propellants, returns service life at 25 °C and 40 °C).
- `TempVsLifePoint` list returned on stabiliser-depletion path; displayed as a Recharts line chart in `ShelfLifePanel` showing service life vs storage temperature.
- Fallback kinetics branch now renders dual service-life cards (25 °C / 40 °C) instead of a plain warning.
- `service_life_years_40c` field added to schema.

### 3. Detonation Tab — Kamlet-Jacobs CJ Solver
- `services/ballistics-engine/app/services/detonation.py`: Full Kamlet-Jacobs empirical solver. Per-compound N/M/Q/ρ database for RDX, HMX, CL-20, PETN, TATB, NTO, FOX-7, DNAN, NQ, Tetryl. Mass-fraction blend mixing. Al afterburning correction. P_CJ = ρ₀D²/4. TNT equivalence (ref 21.0 GPa).
- Detonation tab now shows real data: CJ velocity (km/s), CJ pressure (GPa), charge density, TNT equivalence, HE mass fraction, φ parameter, heat of explosion.
- Falls back to "No HE filler detected" placeholder if no detonating components present.

### 4. Simple / Advanced / Expert Mode Toggle
- `DesignerMode = "simple" | "advanced" | "expert"` state in the main `BallisticsPage` component.
- Segmented control displayed at top of the form (defaults to `advanced`).
- **Simple**: Platform + objective only — Advanced Physics Settings hidden.
- **Advanced**: Full physics settings — calibration/library/optimiser panels hidden.
- **Expert**: All panels enabled (CalibrateBurnRatePanel, CalibrationLibraryPanel, ReferenceBurnRatePanel, OptimizerPanel).

## Schema Contract Guard (pre-commit hook)

A pre-commit hook automatically runs `TestStaticPydanticContract` (pure-static, no live services, < 3 s) whenever any of the following paths are staged for commit:

- `services/ballistics-engine/app/schemas/` — Python `EvaluateResponse` schema
- `artifacts/api-server/src/lib/normalise.ts` — TypeScript normalise contract
- `lib/shared-types/src/index.ts` — shared TS types (`NormalisedPhysicsResult`, `DesignFormulation`, etc.)

This prevents a Python `EvaluateResponse` field addition or rename — or a shared-type field rename — from silently reaching the frontend without a matching update across the stack.

**Activate after a fresh clone** (post-merge runs it automatically thereafter):
```bash
bash scripts/install-hooks.sh
```

**Hook source** (version-controlled): `scripts/hooks/pre-commit`

If the hook fails, fix the divergence:
1. Add the new/renamed field to `NormalisedPhysicsResult` in `lib/shared-types/src/index.ts`
2. Update `artifacts/api-server/src/lib/normalise.ts` to read the new key
3. Update the field-drift Vitest guard (`artifacts/api-server/src/lib/normalise.test.ts`)

The same contract tests also run automatically on every merge via `scripts/post-merge.sh` → `scripts/run-engine-tests.sh` → `pytest tests/`.

## Reactant Database Tooling

Scripts for maintaining `services/ballistics-engine/data/reactants.yaml`.  Run all from the workspace root.

### validate-reactants.py — data-quality gate
```bash
python3 scripts/validate-reactants.py
```
Checks that every entry has a non-null `cas` field and that every C/H/O-containing formula has a non-null `oxygen_balance_pct`.  Exits non-zero with a clear list of offending entries on failure.  Also runs automatically on every merge via `post-merge.sh`.

### lookup-cas.py — NIST WebBook CAS lookup
```bash
# Look up a single compound by name:
python3 scripts/lookup-cas.py "Ammonium perchlorate"

# Preview which null-CAS entries in reactants.yaml would be filled:
python3 scripts/lookup-cas.py --fill --dry-run

# Write CAS numbers back to reactants.yaml (then rebuild JSON):
python3 scripts/lookup-cas.py --fill
python3 scripts/build-reactants-json.py

# Also attempt entries currently marked "no CAS" (polymers, alloys, etc.):
python3 scripts/lookup-cas.py --fill --include-no-cas --dry-run
```
Queries the NIST Chemistry WebBook (`webbook.nist.gov`) by name.  Inserts a 0.5 s delay between requests.  If NIST returns multiple matches (disambiguation) or no page, the entry is left unchanged and a warning is printed — those compounds need manual lookup.  Never overwrites a CAS that is already set.

### build-reactants-json.py — JSON sidecar rebuild
```bash
python3 scripts/build-reactants-json.py
```
Regenerates both JSON sidecars from the YAML source:
- `artifacts/chem-lab/public/reactants.json` (served to the frontend offline bundle)
- `services/ballistics-engine/data/reactants.json` (read by the Python engine)

Run this after any change to `reactants.yaml`.

### verify-ob-pct.py — OB% cross-check
```bash
python3 scripts/verify-ob-pct.py
```
Computes the standard C-H-O-N OB% for every entry and flags compounds where the stored value diverges by more than 5 %.  Prints a report of discrepancies and saves a Markdown summary to `scripts/ob-pct-verification-report.md`.  Entries with `ob_convention: extended` (metal fuels, NTO, Ba(NO₃)₂, NaClO₄) are expected to diverge and should be reviewed separately.