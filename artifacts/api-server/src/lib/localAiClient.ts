/**
 * Client for the self-hosted Local AI Engine (services/local-ai-engine).
 *
 * Used exclusively by the Ballistics page's AI features so their inference
 * runs entirely on this machine instead of a cloud provider. Every other AI
 * feature (Virtual Lab, retrosynthesis, reaction Q&A/optimise, precedents,
 * reaction scan) keeps using the cloud client from
 * `@workspace/integrations-openai-ai-server` — do not point them at this
 * module.
 *
 * The local engine's `/v1/chat/completions` matches OpenAI's wire format
 * (streaming and non-streaming), so this is a plain `openai` SDK client with
 * its `baseURL` redirected — no other call-site logic needs to change.
 */
import OpenAI from "openai";

export const LOCAL_AI_BASE_URL = (process.env.LOCAL_AI_BASE_URL ?? "http://127.0.0.1:8002/v1").replace(/\/+$/, "");
export const LOCAL_AI_MODEL = process.env.LOCAL_AI_MODEL ?? "local-model";

/**
 * True only in a real production deployment. Ballistics AI must stay
 * local-only there — no fallback to the cloud is permitted. In development
 * (e.g. this Replit sandbox, where no local model can safely be loaded
 * because of tight RAM), call sites are allowed to fall back to the cloud
 * client so the feature stays testable. `/ai/status` marks this state
 * explicitly as a dev-only fallback — it is never silently presented as
 * fully local.
 */
export const IS_PRODUCTION = process.env.NODE_ENV === "production";

export const localAi = new OpenAI({
  baseURL: LOCAL_AI_BASE_URL,
  apiKey: "not-needed-for-local-inference",
  timeout: 120_000,
});

export interface LocalAiHealth {
  backend: "stub" | "llama_cpp" | string;
  model_loaded: boolean;
  model: string | null;
  detail: string | null;
}

/** Queries the local engine's health endpoint. Never throws for a reachable
 * server reporting "unavailable" — only throws if the server can't be reached
 * at all (e.g. not started), which callers should treat the same way. */
export async function getLocalAiHealth(): Promise<LocalAiHealth> {
  const healthUrl = `${LOCAL_AI_BASE_URL.replace(/\/v1$/, "")}/health`;
  const res = await fetch(healthUrl, { signal: AbortSignal.timeout(3000) });
  if (!res.ok) {
    throw new Error(`Local AI Engine health check returned HTTP ${res.status}`);
  }
  return (await res.json()) as LocalAiHealth;
}
