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

## Retrosynthesis Pipeline Architecture

`POST /api/reactions/retrosynthesis` runs a 4-stage pipeline (not a single LLM call):

### Stage 1 — Literature Retrieval (code, no LLM)
- `lib/literatureCorpus.ts`: curated corpus of ~25 verified `DocRecord` entries covering common pharma, industrial, dye, polymer, and reagent targets; 3 ARM-only restricted entries (RDX, TNT, PETN)
- `retrieveDocs(target, armMode)`: keyword/token scoring retrieves the ≤5 most relevant docs
- ARM mode OFF → `restricted` docs excluded; ON → full corpus
- Each `DocRecord` has: `doc_id`, `title`, `year`, `journal`, `doi`, `url`, `citation_text`, `text_snippet`

### Stage 2 — LLM Loop (deterministic route count)
- Target: 4 routes (standard mode) or 5 routes (teaching mode)
- Loop up to 3 attempts; each call receives `retrieved_docs` (doc_ids + snippets)
- Retry calls pass `existing_routes` + `additional_routes_needed` so the LLM generates only fresh, distinct routes
- Deduplication by `normaliseRoute(route)` keyed on starting material names + first transformation type

### Stage 3 — Merge
- All routes from all attempts merged into a `Map` by dedup key → no duplicates

### Stage 4 — `attachCitations()` (code, no LLM)
- For each route, validates `source_doc_ids` against `docIndex`
- Hard-overrides `origin_type`:
  - `LITERATURE` ↔ at least one valid doc_id from corpus
  - `LITERATURE_ADAPTED` ↔ modified lit route with parent doc_id
  - `AI_PREDICTED` ↔ no corpus docs back it (even if LLM claimed LITERATURE)
- Builds `literature_references` from corpus metadata — **LLM never types DOIs or URLs**
- `verified: true/false` flag per reference (true only when `doi !== ""` in corpus)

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
