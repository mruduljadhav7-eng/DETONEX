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
| Detonation | `detonation` | always `not_run` / unavailable |
| Stability & Shelf-Life | `stability` | `heuristic` or `not_run` |
| Sensitivity Screening | `sensitivity` | `heuristic` or `not_run` |

**Python engine** (`services/ballistics-engine/app/schemas/ballistics.py`): `SolverBlock` and `SolverBlocks` Pydantic models; `EvaluateResponse.solver_blocks` field.
**Python router** (`services/ballistics-engine/app/routers/ballistics.py`): `_build_solver_blocks()` helper populates all 5 blocks after the evaluate pipeline runs.
**Node API layer** (`artifacts/api-server/src/routes/ballistics.ts`): `camelCaseSolverBlocks()` converts snake_case → camelCase for the frontend.
**Frontend** (`artifacts/chem-lab/src/pages/BallisticsPage.tsx`):
- `SolverBlock` / `SolverBlocks` TS interfaces; `solverBlocks` added to `PhysicsData`
- `tabAvailability` useMemo drives tab dimming (`opacity-35 cursor-not-allowed`) for unavailable tabs
- Custom CSS tooltip (`role="tooltip"`, `group/tabtip`) on unavailable tabs: "Not computed for this scenario"
- `SolverProvenanceBanner` component: amber banner for `heuristic` provenance, muted banner for `not_run`
- Banner placed in each of the 4 solver tabs (Rocket, IB, Stability, Sensitivity)