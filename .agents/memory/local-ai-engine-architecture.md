---
name: Local AI Engine architecture (Ballistics page only)
description: Where Ballistics-page AI (analysis panel, infeasibility explanation, Composition Optimiser Pro design generator) gets its inference, and why it defaults to stub mode in this sandbox.
---

Only three server routes are wired to the local engine — everything else (Virtual Lab, retrosynthesis, reaction Q&A/optimise, precedents, reaction-scan OCR) intentionally stays on the cloud client and must not be touched when working on "local AI" requests:
- `GET /api/ai/status`, `POST /api/ai/analyze` (both in `artifacts/api-server/src/routes/ai.ts`)
- `POST /api/reactions/ballistics/design` (one handler inside `artifacts/api-server/src/routes/reactions.ts`, which otherwise keeps a shared cloud `openai` client for its other ~6 call sites)

`services/local-ai-engine` (Python/FastAPI) exposes an OpenAI-wire-compatible API so the Node side just points an `openai` SDK client (`artifacts/api-server/src/lib/localAiClient.ts`) at a different `baseURL` — no other call-site logic differs from the cloud path.

Backend is chosen via `LOCAL_AI_BACKEND`: `"stub"` (default) never loads a model and every request honestly 503s/streams an error — never fabricates output; `"llama_cpp"` lazily loads a GGUF file from `LOCAL_AI_MODEL_PATH`.

**Why stub is the default here:** this sandbox's Chemistry Engine keeps its full reaction database resident in memory, leaving only ~150-200MB free RAM at steady state — nowhere near enough to safely hold any local LLM. Loading one here risks OOM-killing other services. Real model loading is deferred to actual deployment hardware; see `services/local-ai-engine/README.md` for the enablement steps and model-sizing guidance (Qwen2.5 family recommended — Meta Llama's license restricts military use, unsuitable for this defence context).

**Workflow registration:** this sandbox's workflow slot limit was already at capacity (12 registered against a stated cap of 10) before this service existed, so it could not be registered as a persistent workflow. It must be started manually (`cd services/local-ai-engine && python3 -m uvicorn app.main:app --host 0.0.0.0 --port 8002`) for live testing, or given a real service/workflow entry on deployment hardware once a slot exists.

**Dev-only cloud fallback (added after the initial stub-only build broke Generate Formulations in this sandbox):** all three Ballistics AI call sites now try the local engine first, and only when `IS_PRODUCTION` (`process.env.NODE_ENV === "production"`, in `localAiClient.ts`) is false, catch a local-engine failure and retry against the cloud `openai` client. `GET /api/ai/status` reports this state explicitly as `provider: "cloud-fallback"` (never silently presented as local) so the UI can show it's not fully local. In production this fallback path is never taken — a local-engine failure just errors out, matching the original fully-local requirement.

**Dev fallback can be very slow, not just "cloud latency":** a live end-to-end test of `POST /reactions/ballistics/design` in this sandbox measured the "ai" stage (local attempt + fallback + cloud completion) at ~8 minutes, vs. the ~30-60s documented for a normal cloud/local completion alone. Don't assume the documented 30-60s applies in dev — the local-timeout-then-fallback chain itself can dominate. Filed as a follow-up (`.agents/memory` doesn't track task refs) to make the dev fallback fail over faster; until fixed, any dev-sandbox timing/UX work involving this endpoint should expect multi-minute worst cases.
