# Workspace

## Overview

pnpm workspace monorepo using TypeScript. MJ Labs — Virtual Chemistry Laboratory with AI-powered reaction prediction, 498-chemical + catalyst database (base compounds, polymers/nanomaterials, and 51 catalysts), multi-step reaction timeline, equipment/characterization panels, rich characterization graphs, expected yield calculation, atmosphere/stirring controls, a full Reaction Optimisation Engine with DoE preview, and a Retrosynthesis & Route Explorer at /retro with persistent DB-backed storage, route feedback, PubChem molecule images, and SOP execution sheets.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM (Postgres-backed everything — chemicals, reactions, retro routes, feedback)
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)
- **AI**: OpenAI via Replit AI Integrations (gpt-4o-mini, JSON mode)
- **Frontend**: React + Vite, Framer Motion, TailwindCSS

## Structure

```text
artifacts-monorepo/
├── artifacts/              # Deployable applications
│   ├── api-server/         # Express API server (port 8080)
│   │   └── src/
│   │       ├── data/       # chemicals.ts, chemicals.catalysts.ts, chemicals.materials.ts
│   │       ├── lib/        # reactionEngine.ts, reactionHistory.ts (DB-backed), chemValidation.ts
│   │       ├── prompts/    # reactionSimulation.ts, retrosynthesis.ts, optimisation.ts
│   │       ├── routes/     # reactions.ts (all endpoints)
│   │       └── scripts/    # seed.ts (populate chemicals to DB)
│   └── chem-lab/           # Virtual Chemistry Lab (React + Vite)
│       └── src/
│           ├── components/lab/  # history-drawer.tsx, result-modal.tsx, etc.
│           └── pages/       # RetroPage.tsx, LabPage.tsx
├── services/               # Microservices
│   ├── chem-engine/        # Python RDKit chemistry engine (port 8090)
│   │   ├── main.py         # FastAPI app with /resolve, /retro, /validate
│   │   ├── engine.py       # BFS retrosynthetic search engine
│   │   └── templates.py    # 25 SMARTS reaction templates
│   └── ballistics-engine/  # Python FastAPI ballistics physics engine (port 8001)
│       ├── app/main.py     # FastAPI entrypoint (/health, /api/ballistics/...)
│       ├── app/routers/ballistics.py  # POST /fit-regression, POST /evaluate
│       ├── app/services/
│       │   ├── thermochem.py           # RocketCEA + heuristic stub fallback
│       │   ├── regression.py           # Vieille burn-rate law fitting (scipy)
│       │   ├── interior_ballistics.py  # 0-D Noble-Abel ODE time-stepper
│       │   └── sensitivity.py          # BAM impact/friction/ESD/DSC heuristics
│       ├── app/models/ballistics.py    # SQLAlchemy: propellants, components, regression_laws
│       ├── app/schemas/ballistics.py   # Pydantic request/response schemas
│       ├── seed.py                     # Seed 2 reference propellants (AP/HTPB, NC/NG)
│       └── migrations/                 # Alembic initial migration
├── lib/                    # Shared libraries
│   ├── api-spec/           # OpenAPI spec + Orval codegen config
│   ├── api-client-react/   # Generated React Query hooks
│   ├── api-zod/            # Generated Zod schemas from OpenAPI
│   ├── db/                 # Drizzle ORM schema + DB connection
│   │   └── src/schema/index.ts  # chemicals, reactions, retrosynthesis_routes, retro_feedback, eln_records, sop_docs, arm_permissions tables
│   └── integrations-openai-ai-server/  # OpenAI AI integration
├── scripts/                # Utility scripts
├── pnpm-workspace.yaml
├── tsconfig.base.json
├── tsconfig.json
└── package.json
```

## Database Schema (Drizzle + PostgreSQL)

Tables created via `pnpm --filter @workspace/db run push`:
- `chemicals` — 498 chemicals seeded from TypeScript arrays (seed.ts)
- `reactions` — DB-backed reaction history (replaces in-memory array)
- `retrosynthesis_routes` — persisted retro results with routesJson
- `retro_feedback` — user ratings for retro routes (good/acceptable/unrealistic)
- `eln_records` — ELN journal entries
- `sop_docs` — SOP documents
- `arm_permissions` — ARM granular permission records
- `reaction_precedents` — 88 curated reactions (hand-annotated, always-present fallback)
- **Production-scale ingestion layer** (populated by `services/chem-engine/etl/run_pipeline.sh`):
  - `raw_uspto_reactions` — raw reaction strings, no processing
  - `raw_ord_parquet_manifest` — ORD file provenance + extraction status
  - `clean_reactions` — canonical, deduplicated records from TDC USPTO / ORD / CRD (1.9M rows)
  - `reaction_components` — per-role explosion (reactant/product/agent/solvent)
  - `reaction_templates` — extracted SMARTS transformation hashes
  - `reaction_condition_stats` — per-(type, solvent) condition priors (built at load completion)
  - `reaction_fingerprints` — Morgan FP 2048-bit index for fast Tanimoto similarity search (1.9M rows)
- **Derivative search tables** (built by `etl/build_search_tables.py` after load + classify):
  - `precedent_by_product` — unique product SMILES → reaction type + condition summary
  - `condition_ranges_by_type` — IQR temperature, yield, time per reaction type (T008 enrichment)
  - `common_reagents_by_type` — top solvents/reagents per reaction type

## Retrosynthesis Pipeline Architecture

`POST /api/reactions/retrosynthesis` runs a hybrid Python-engine + LLM pipeline:

### Stage 1 — Literature Corpus + Python Chemistry Engine (parallel, no LLM)
- **Literature corpus** (`lib/literatureCorpus.ts`): ~25 verified `DocRecord` entries; 3 ARM-only restricted entries
- **Python Chemistry Engine** (`services/chem-engine/`, port 8090): FastAPI + RDKit microservice
  - `/resolve` — maps compound names → SMILES (40+ common compounds)
  - `/retro` — BFS retrosynthetic search with 25 SMARTS templates, returns scored routes with steps, starting materials, conditions
  - `ENGINE_VERSION` constant — bumped on template/scoring changes; surfaced in `/health` and `/retro` responses, doubles as cache-namespace
  - Deterministic ordering: templates sorted by ID, routes sorted (score desc, route_id asc)
- **Retrosynthesis cache** (`artifacts/api-server/src/lib/lruCache.ts`): in-process LRU + TTL
  - `resolveCache` (512 entries, 24h TTL) — caches name → SMILES
  - `retroCache` (256 entries, 1h TTL) — caches `/retro` calls keyed on `sha256(smiles + depth + max_routes + ENGINE_VERSION)`
  - `/api/reactions/_cache_stats` — observability endpoint (hits/misses/size)
  - `/api/reactions/retrosynthesis` response includes `cache: { resolve_hit, retro_hit, engine_version }`
  - `/validate` — checks reaction plausibility (atom balance, MW ratio, substructure match)
  - Engine: `engine.py` (BFS search, `max_depth=3`, `max_routes=6`), `templates.py` (25 SMARTS templates: acylation, esterification, reductions, etc.)
- Node calls `/resolve` → `/retro` in sequence; results formatted as `python_engine_routes` context for GPT

### Stage 2 — GPT Call with Engine Context
- GPT receives both `retrieved_docs` and `python_engine_routes` as context
- GPT explains/decorates Python routes with SOP-quality procedures, safety notes, conditions
- Additional AI-only routes generated to fill target count (4 standard, 5 teaching mode)
- Retry loop (up to 3 attempts) with deduplication by `normaliseRoute()`

### Stage 3 — Merge + Engine Metadata Injection
- Routes tagged with `engine_source: "RDKIT_TEMPLATE"`, `engine_score`, `engine_yield_pct`, `engine_route_id`
- `engine_info` block added to response: `python_service_available`, `target_smiles`, `python_routes_found`, engine name

### Stage 4 — `attachCitations()` (code, no LLM)
- Hard-overrides `origin_type` based on verified `source_doc_ids` from corpus
- `LITERATURE` / `LITERATURE_ADAPTED` / `AI_PREDICTED` — LLM never types DOIs or URLs

### Key constraint
The LLM is instructed to return `source_doc_ids: []` and `literature_references: []` — all citation data is injected by the backend from the verified corpus, never from LLM output.

---

## In-App Guide Assistant

`POST /api/guide` — AI-powered walkthrough assistant (MJ Labs Guide):
- Takes user message + optional page context (`currentPage`, `openModal`, `activeTab`)
- System prompt in `artifacts/api-server/src/prompts/guide.ts`
- Returns structured JSON: `routing`, `intent`, `message`, `ui_action`, `steps[]`, `follow_up_suggestion`
- `routing`: "APP_GUIDE" | "NEEDS_EXPERT_REVIEW" | "SAFE_REFUSAL"
- `ui_action.type`: "navigate" | "open_modal" | "highlight" | "none"
- Frontend: `GuideChat` component (`artifacts/chem-lab/src/components/lab/guide-chat.tsx`)
  - Floating `?` button in the bottom-left on all pages
  - Slides in from the left (history drawer is on the right)
  - Conversation history with welcome screen + 5 suggested questions
  - Renders steps as numbered list, shows navigate CTA buttons, follow-up suggestions
  - Context-aware (knows which page the user is on)
  - Refusal routing shown with Shield icon + "Restricted Topic" badge

## API Endpoints

- `GET /api/healthz` — Health check
- `GET /api/chemicals` — All 498 chemicals from DB
- `POST /api/reactions/test` — AI-powered reaction analysis (persists to DB)
- `GET /api/reactions/history` — DB-backed reaction history (50 most recent)
- `GET /api/reactions/:id` — Single reaction record from DB
- `DELETE /api/reactions/history` — Clear all history from DB
- `POST /api/reactions/optimise` — Reaction optimisation with DoE + SOP
- `POST /api/reactions/retrosynthesis` — Retrosynthesis route generation (persists to DB, returns `_id`)
- `POST /api/reactions/retro/feedback` — Submit route feedback (good/acceptable/unrealistic)
- `POST /api/reactions/autocomplete` — Molecule name autocomplete
- `POST /api/reactions/precedents` — Reaction precedent search (Morgan FP similarity via chem-engine)
- `POST /api/reactions/conditions` — Aggregated condition suggestions + optional LLM recommendation layer; T008-enriched with condition_ranges_by_type fallback
- `POST /api/reactions/validate-scan` — Validate scan-extracted reactions against precedent DB + LLM fill-in
- **Ingest pipeline admin** (proxy to Chemistry Engine /admin/* endpoints):
  - `GET  /api/reactions/ingest/status` — Full pipeline status (load + classify + build-search progress)
  - `POST /api/reactions/ingest/start` — Start USPTO bulk load (auto-triggers classify + build-search)
  - `POST /api/reactions/ingest/classify` — Start reaction-type classification
  - `GET  /api/reactions/ingest/classify-status` — Classification job status
  - `POST /api/reactions/ingest/build-search-tables` — Build derivative search tables
  - `GET  /api/reactions/ingest/build-search-tables-status` — Build job status

## Production Reaction Database — Current State (April 2026)

**Database population**: 714,017 unique USPTO reactions loaded (deduplicated by canonical SMILES hash).
- Source: TDC USPTO reaction dataset (1.9M raw → 714k unique after canonicalization)
- ETL pipeline is resumable; re-running `POST /admin/load-uspto` picks up remaining chunks via manifest
- After full load auto-chains: classify (~8 min) → build-search-tables (~1 min)

**Fingerprint cache**: 714,102 FPs loaded into process memory at startup (warm in ~60s from DB).
- `_CACHE_MAX_PRODUCTION = 750_000` covers all current rows
- Subsequent precedent searches: **~406ms** for full 714k corpus (down from 60s cold, before any cache)
- Cache uses `DataStructs.BulkTanimotoSimilarity` (C-accelerated, one call for all FPs)
- `invalidate_fp_cache()` called automatically after build-search-tables completes
- `GET /admin/cache-status` and `POST /admin/warm-cache` endpoints available

**Populated tables at engine startup** (final state, April 2026):
- `clean_reactions`: 714,017 rows (1.9M CSV → 714k unique after canonical deduplication)
- `reaction_fingerprints`: 714,017 rows (2048-bit Morgan FP per product)
- `precedent_by_product`: 667,231 rows (grouped by unique product SMILES)
- `condition_ranges_by_type`: 18 rows (IQR stats per reaction type; temp/yield NULL for USPTO-only data)
- `reaction_condition_stats`: 1 aggregate row (condition priors; temp/yield NULL until ORD data loaded)
- `common_reagents_by_type`: 0 rows (empty until ORD/reagent-annotated data loaded)
- **Load is complete**: all 194 CSV chunks processed; manifest prevents duplicate inserts on re-run

**Reaction type distribution** (527,478 classified out of 714,017 total, 18 distinct types):
- amide_coupling: ~125k | reductive_amination: ~68k | esterification: ~44k
- nucleophilic_aromatic_substitution: ~22k | boc_deprotection: ~16k | michael_addition: ~12k
- Plus 12 more types (snar, alkylation, wittig, grignard, heck, suzuki, mitsunobu, etc.)
- Unclassified (~186k): reactions that don't match any of the 18 SMARTS patterns (fall into "other")

## Chemistry Validation Layer

`lib/chemValidation.ts` — Pre-validation before AI:
- Forbidden combo detection (HNO₃+organics, H₂O₂+acetone, bleach+ammonia, alkali metals+water, aqua regia, etc.)
- Temperature/time range validation
- Confidence multiplier applied to AI results
- Validation warnings injected into AI prompts

## Prompt Modules

All system prompts are in dedicated files in `artifacts/api-server/src/prompts/`:
- `reactionSimulation.ts` — Main reaction engine prompt (mechanism, structuredSafety, arm_flags, plain_language_explanation)
- `retrosynthesis.ts` — Retrosynthesis + SOP engine prompt
- `optimisation.ts` — Optimisation engine prompt (doe_matrix, SOP draft, safety indices)

## RetroPage Features

- Molecule autocomplete (AI-powered) with keyboard navigation
- PubChem 2D structure images for target molecule and starting materials
- Route cards with: score bar, SOP execution sheets, literature references, teaching notes, support evidence framework
- Route feedback widget (thumbs up/acceptable/thumbs down + notes → POST /reactions/retro/feedback)
- ARM (Authorized Research Mode) with granular permissions (SOP access, export)
- Explosive detection / access blocking for restricted compounds
- Retrosynthesis results persisted to `retrosynthesis_routes` table

## AI Model Configuration

- Model: `gpt-4o-mini`
- Mode: `response_format: { type: "json_object" }` — NO temperature param
- Base URL: `process.env.AI_INTEGRATIONS_OPENAI_BASE_URL`

## Important Notes

- API server runs on port 8080 (chem-lab proxies via `/api/` prefix)
- Frontend uses `wouter` for routing; retro page at `/retro`
- Theme: `data-theme` on `document.documentElement`; use `useTheme()` hook; Tailwind `dark:` prefix does NOT work
- Do NOT regenerate Zod/api-client schemas (use `(result as any).field` for new fields)
- Design: Inter font, muted teal primary (187 62% 28% light / 187 55% 42% dark)
- DB package scripts: `pnpm --filter @workspace/db run push` and `push-force`

## TypeScript & Composite Projects

Every package extends `tsconfig.base.json` which sets `composite: true`. The root `tsconfig.json` lists all packages as project references.

## Root Scripts

- `pnpm run build` — runs `typecheck` first, then recursively runs `build` in all packages
- `pnpm run typecheck` — runs `tsc --build --emitDeclarationOnly` using project references
