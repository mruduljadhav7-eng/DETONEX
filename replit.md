# Workspace

## Overview

pnpm workspace monorepo using TypeScript. MJ Labs — Virtual Chemistry Laboratory with AI-powered reaction prediction, 451-chemical database (including polymers/nanomaterials), multi-step reaction timeline, equipment/characterization panels, rich characterization graphs (FTIR, NMR, BET, TGA+DTG, DSC, HPLC, TOC, pH, AAS, CV, Rheology, EC-Dep, etc.), expected yield calculation, product reference links, phase-separated flask visualization, follow-up question system, atmosphere/stirring controls, a full Reaction Optimisation Engine (POST /reactions/optimise) with a 5-tab frontend modal (Best Conditions, DoE Preview, Safety Indices, SOP Draft, Export/ELN), and a Retrosynthesis & Route Explorer (POST /reactions/retrosynthesis) at /retro — generates ≥3 ranked synthetic routes (LITERATURE / LITERATURE_ADAPTED / AI_PREDICTED) with full step tables, SOP drafts, hazard profiles, score breakdowns, and teaching notes.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)
- **AI**: OpenAI via Replit AI Integrations (gpt-4o-mini, JSON mode)
- **Frontend**: React + Vite, Framer Motion, TailwindCSS

## Structure

```text
artifacts-monorepo/
├── artifacts/              # Deployable applications
│   ├── api-server/         # Express API server
│   └── chem-lab/           # Virtual Chemistry Lab (React + Vite)
├── lib/                    # Shared libraries
│   ├── api-spec/           # OpenAPI spec + Orval codegen config
│   ├── api-client-react/   # Generated React Query hooks
│   ├── api-zod/            # Generated Zod schemas from OpenAPI
│   ├── db/                 # Drizzle ORM schema + DB connection
│   └── integrations-openai-ai-server/  # OpenAI AI integration
├── scripts/                # Utility scripts
├── pnpm-workspace.yaml     # pnpm workspace
├── tsconfig.base.json      # Shared TS options
├── tsconfig.json           # Root TS project references
└── package.json            # Root package with hoisted devDeps
```

## Virtual Chemistry Lab Features

### Chemicals Library (60+ chemicals)
- **Solvents**: Water (H₂O), Ethanol, Methanol, Acetone, Diethyl Ether, Benzene, Toluene
- **Acids**: HCl, H₂SO₄, HNO₃, Acetic Acid, HF, H₃PO₄, HBr, Carbonic Acid
- **Bases**: NaOH, KOH, Ca(OH)₂, NH₃, Na₂CO₃, NaHCO₃
- **Salts**: NaCl, KCl, CuSO₄, FeCl₃, AgNO₃, BaCl₂, Na₂SO₄, CaCO₃, etc.
- **Metals**: Na, K, Ca, Mg, Fe, Cu, Zn, Al
- **Gases**: O₂, H₂, CO₂, N₂, Cl₂
- **Organic**: Glucose, Sucrose, Starch, Phenol, Aniline, Formaldehyde
- **Indicators**: Phenolphthalein, Litmus, Methyl Orange, Universal Indicator
- **Oxidizers**: KMnO₄, H₂O₂, K₂Cr₂O₇

### Lab Features
- 3D-perspective realistic lab scene
- 6ft tall scientist character proportional to lab benches
- Animated beaker with liquid color mixing and bubbles
- Temperature (−20°C to 1500°C) and pressure (0.1–100 atm) controls
- AI-powered reaction analysis using OpenAI GPT
- Chemical equation generator with ΔH values
- Reaction history log (stores up to 50 reactions)
- Safety warnings for dangerous reactions

## API Endpoints

- `GET /api/healthz` — Health check
- `GET /api/chemicals` — All 60+ chemicals with properties
- `POST /api/reactions/test` — AI-powered reaction analysis
- `GET /api/reactions/history` — Reaction history
- `DELETE /api/reactions/history` — Clear history

## Key Files

- `artifacts/api-server/src/data/chemicals.ts` — Complete chemicals database
- `artifacts/api-server/src/lib/reactionEngine.ts` — AI reaction analysis engine
- `artifacts/api-server/src/lib/reactionHistory.ts` — In-memory reaction log
- `artifacts/chem-lab/src/components/lab/lab-scene.tsx` — 3D lab scene with scientist
- `artifacts/chem-lab/src/components/lab/chemical-library.tsx` — Chemicals panel
- `artifacts/chem-lab/src/components/lab/workspace-controls.tsx` — Reaction controls
- `artifacts/chem-lab/src/components/lab/result-modal.tsx` — AI result display

## TypeScript & Composite Projects

Every package extends `tsconfig.base.json` which sets `composite: true`. The root `tsconfig.json` lists all packages as project references.

## Root Scripts

- `pnpm run build` — runs `typecheck` first, then recursively runs `build` in all packages
- `pnpm run typecheck` — runs `tsc --build --emitDeclarationOnly` using project references
