# Detonex Local AI Engine

Self-hosted, OpenAI-compatible inference server that backs the **Ballistics
page's** AI features so they run entirely on-machine, with no formulation or
simulation data sent to a cloud provider:

- AI Analysis panel (`GET /api/ai/status`, `POST /api/ai/analyze`)
- Composition Optimiser Pro's infeasibility explanation (also `/api/ai/analyze`)
- Composition Optimiser Pro's formulation-design generator (`POST /api/reactions/ballistics/design`)

Every other AI feature in the app (Virtual Lab, retrosynthesis, reaction
Q&A/optimise, precedents, and the reaction-image scan) is **out of scope** and
continues to use the existing cloud AI — this service does not touch them.

## Why it defaults to "stub" mode here

This service ships with `LOCAL_AI_BACKEND=stub` by default: it loads no model
and every request honestly reports "unavailable" rather than fabricating a
response. That's intentional in the current Replit sandbox — the reaction
database already loaded in memory by the Chemistry Engine leaves only ~200MB
of free RAM, nowhere near enough headroom to keep any local LLM resident
alongside the rest of the stack without risking crashes elsewhere. Stub mode
keeps the Ballistics AI UI's "unavailable" status truthful instead of
pretending to be connected.

The architecture is fully built and ready to serve real completions the
moment it's pointed at real hardware — no application code changes are
needed, only configuration.

## Enabling real local inference

1. **Install the inference engine** (on the deployment host, not required in
   the sandbox):
   ```bash
   pip install llama-cpp-python
   # For a CUDA/GPU build instead of CPU-only:
   CMAKE_ARGS="-DGGML_CUDA=on" pip install llama-cpp-python --no-cache-dir
   ```

2. **Download a GGUF model.** Pick based on what the deployment hardware can
   hold in RAM/VRAM. Prefer models with a permissive license and no
   field-of-use restriction for a defence context (Qwen2.5 and Mistral are
   Apache-2.0 / MIT; Meta's Llama license carries an acceptable-use policy
   that explicitly restricts military use, so avoid it here):

   | Hardware | Suggested model | Approx. size (Q4_K_M) |
   |---|---|---|
   | CPU only, ~4–6 GB free RAM | Qwen2.5-3B-Instruct-GGUF | ~2 GB |
   | CPU only, ~12 GB+ free RAM | Qwen2.5-14B-Instruct-GGUF | ~9 GB |
   | GPU with 24 GB+ VRAM | Qwen2.5-32B-Instruct-GGUF | ~19 GB |

   None of these fully match the cloud GPT-5-class model's quality — that gap
   narrows as the hardware tier goes up, but closing it completely on a fully
   local, on-prem model is a hardware decision, not a configuration one.

3. **Configure environment variables** for this service:
   - `LOCAL_AI_BACKEND=llama_cpp`
   - `LOCAL_AI_MODEL_PATH=/absolute/path/to/model.gguf`
   - `LOCAL_AI_MODEL_NAME` — optional display name shown in the AI Analysis panel's status badge
   - `LOCAL_AI_CTX_SIZE` — context window (default `8192`)
   - `LOCAL_AI_N_THREADS` — CPU threads (defaults to all available cores)
   - `LOCAL_AI_N_GPU_LAYERS` — set > 0 to offload layers to a GPU (default `0`, CPU-only)

4. **Restart the "Local AI Engine" service.** `GET /health` should now report
   `"model_loaded": true` and the AI Analysis panel's badge should switch from
   "Local AI offline" to showing the model name.

## Running this service

This service is not currently registered as a workflow in this Replit
sandbox — the workspace's workflow slots (10) are already fully used by the
existing Chemistry Engine, Ballistics Engine, test workflows, and the eight
artifact services, and none of those can be removed. Until a slot frees up
(or on real deployment hardware, where this constraint won't apply), run it
manually when you need to exercise it end-to-end:

```bash
cd services/local-ai-engine && python3 -m uvicorn app.main:app --host 0.0.0.0 --port 8002
```

With the service not running (or running in stub mode), every Ballistics AI
call site degrades the same way: an honest "unavailable" status/error, never
a silent fallback to cloud and never a crash. This was verified directly
against the running `api-server` — `GET /api/ai/status`, `POST
/api/ai/analyze`, and `POST /api/reactions/ballistics/design` all report a
clear "connection error" / "unavailable" outcome when this service is down.

On real deployment hardware, add a proper long-running service/workflow entry
for the command above (with `LOCAL_AI_BACKEND=llama_cpp` and the model env
vars from step 3 set) so it stays up continuously.

## Node side wiring

`artifacts/api-server/src/lib/localAiClient.ts` exports an `openai`-SDK
client pointed at `LOCAL_AI_BASE_URL` (default `http://127.0.0.1:8002/v1`).
Because this service's `/v1/chat/completions` matches OpenAI's wire format
exactly (including SSE streaming), the three Ballistics AI routes use that
client as a drop-in replacement for the cloud `openai` client — no other
call-site logic changes when swapping backends.

## API surface

- `GET /health` → `{ backend, model_loaded, model, detail }`
- `GET /v1/models` → OpenAI-shaped model list
- `POST /v1/chat/completions` → OpenAI-compatible chat completions, streaming and non-streaming. Returns HTTP 503 with an explicit error body when no model is loaded — callers must not treat that as a silent empty answer.
