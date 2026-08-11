import { Router, type Request, type Response } from "express";
import { optionalAuth } from "../middlewares/requireAuth.js";
import { openai } from "@workspace/integrations-openai-ai-server";
import { localAi, LOCAL_AI_MODEL, getLocalAiHealth, IS_PRODUCTION } from "../lib/localAiClient.js";

const router = Router();

// Only used as a dev-time fallback when the local AI Engine has no model
// loaded (e.g. this Replit sandbox) — never used in production, where
// Ballistics AI must stay strictly local. See localAiClient.ts.
const CLOUD_FALLBACK_MODEL = "gpt-5.4";

const SYSTEM_PROMPT = `You are DETONEX AI, an expert ballistics and energetic materials analyst embedded in the Detonex Valyris Systems software platform. You assist defence researchers with interpretation of propellant formulation simulation results.

Guidelines:
- Be precise and technically accurate. Use SI units unless the user specifies otherwise.
- Reference relevant physics: Chapman-Jouguet theory, Kamlet-Jacobs equations, Interior Ballistics (Noble-Abel EOS), RocketCEA thermochemistry.
- For safety assessments, cite relevant sensitivity metrics (BAM impact h50, friction N, ESD mJ) and classification standards (UN GHS, STANAG).
- Do not speculate beyond what the simulation data supports. Flag assumptions explicitly.
- Keep responses concise and structured. Use bullet points for key findings.
- This is a classified defence research tool. Treat all inputs as sensitive.`;

function buildUserPrompt(
  queryType: string,
  query: string | undefined,
  simulationResult: Record<string, unknown> | undefined
): string {
  const resultBlock = simulationResult
    ? `\n\nSimulation Results:\n${JSON.stringify(simulationResult, null, 2)}`
    : "";

  const prompts: Record<string, string> = {
    explain_results: `Explain these ballistics simulation results in plain terms. Describe what the key parameters mean, whether the values are within expected ranges for this platform type, and any notable trade-offs.${resultBlock}`,
    safety_assessment: `Provide a safety and sensitivity assessment for this formulation based on the simulation results. Comment on sensitivity indicators, thermal stability, oxygen balance, and any red flags. Reference relevant classification thresholds where applicable.${resultBlock}`,
    optimisation: `Based on these simulation results, suggest concrete optimisation directions to improve performance for the stated platform objective. Consider formulation adjustments, particle size effects, and burn rate modifier strategies.${resultBlock}`,
    infeasibility_explanation: `The Composition Optimiser Pro (inverse target-matching mode) could NOT find a formulation that hits all of the engineer's requested target properties within tolerance, using only the allowed component pool and bounds. Below is the closest candidate found, including which target(s) it missed and by how much.

In plain, engineer-facing language:
1. State clearly that no fully feasible composition was found — do not imply success.
2. Explain which target(s) are the bottleneck and why they conflict with the others (e.g. physically antagonistic properties, an insufficient component pool, or bounds that are too tight).
3. Suggest 1-3 concrete, specific changes that could make the targets achievable (e.g. widen a bound, add/remove a component, relax a tolerance, or accept a different combination of targets).
Be concise and avoid hedging filler — the engineer needs an actionable diagnosis, not just numbers restated.${resultBlock}`,
    custom: `${query ?? "Analyse the following simulation results."}${resultBlock}`,
  };

  return prompts[queryType] ?? prompts.custom;
}

router.get("/ai/status", optionalAuth, async (_req: Request, res: Response) => {
  const edition = process.env.DETONEX_EDITION ?? "standard";

  const respondUnavailableOrFallback = (detail: string) => {
    if (!IS_PRODUCTION) {
      res.json({
        ollama: "running",
        provider: "cloud-fallback",
        model: CLOUD_FALLBACK_MODEL,
        edition,
        model_loaded: true,
        available_models: [CLOUD_FALLBACK_MODEL],
        detail: `${detail} Using a cloud model as a development-only fallback — production deployments stay local-only.`,
      });
      return;
    }
    res.json({
      ollama: "unavailable",
      provider: "local",
      model: null,
      edition,
      model_loaded: false,
      available_models: [],
      detail,
    });
  };

  try {
    const health = await getLocalAiHealth();
    if (health.model_loaded) {
      res.json({
        ollama: "running",
        provider: "local",
        model: health.model,
        edition,
        model_loaded: true,
        available_models: health.model ? [health.model] : [],
      });
      return;
    }
    respondUnavailableOrFallback(health.detail ?? "Local AI Engine has no model loaded.");
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Unknown error";
    respondUnavailableOrFallback(`Local AI Engine unreachable: ${msg}`);
  }
});

router.post("/ai/analyze", optionalAuth, async (req: Request, res: Response): Promise<void> => {
  const { query_type, query, simulation_result } = req.body ?? {};

  if (!query_type) {
    res.status(400).json({ error: "query_type is required" });
    return;
  }

  const userMessage = buildUserPrompt(query_type, query, simulation_result);

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("X-Accel-Buffering", "no");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders();

  const sendEvent = (data: object) => {
    res.write(`data: ${JSON.stringify(data)}\n\n`);
  };

  try {
    let stream;
    try {
      stream = await localAi.chat.completions.create({
        model: LOCAL_AI_MODEL,
        max_completion_tokens: 1024,
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: userMessage },
        ],
        stream: true,
      });
    } catch (localErr) {
      if (IS_PRODUCTION) throw localErr;
      // Dev-only fallback: local AI Engine has no model loaded in this
      // environment. Never falls back in production — see localAiClient.ts.
      stream = await openai.chat.completions.create({
        model: CLOUD_FALLBACK_MODEL,
        max_completion_tokens: 1024,
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: userMessage },
        ],
        stream: true,
      });
    }

    for await (const chunk of stream) {
      const content = chunk.choices[0]?.delta?.content;
      if (content) {
        sendEvent({ type: "token", content });
      }
    }

    sendEvent({ type: "done" });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Unknown error";
    if (!res.writableEnded) {
      sendEvent({ type: "error", message: `AI error: ${msg}` });
    }
  } finally {
    if (!res.writableEnded) res.end();
  }
});

export default router;
