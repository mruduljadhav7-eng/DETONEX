import { Router, type Request, type Response } from "express";
import { requireAuth, optionalAuth } from "../middlewares/requireAuth.js";

const router = Router();

const OLLAMA_URL = process.env.OLLAMA_URL ?? "http://localhost:11434";
const EDITION = process.env.DETONEX_EDITION ?? "standard";

const MODEL_MAP: Record<string, string> = {
  standard:     "mistral:7b-instruct-q4_K_M",
  professional: "qwen2.5:14b-q4_K_M",
};

function getModel(): string {
  return process.env.DETONEX_MODEL ?? MODEL_MAP[EDITION] ?? MODEL_MAP.standard;
}

const SYSTEM_PROMPT = `You are DETONEX AI, an expert ballistics and energetic materials analyst embedded in the Detonex Valyris Systems software platform. You assist defence researchers with interpretation of propellant formulation simulation results.

Guidelines:
- Be precise and technically accurate. Use SI units unless the user specifies otherwise.
- Reference relevant physics: Chapman-Jouguet theory, Kamlet-Jacobs equations, Interior Ballistics (Noble-Abel EOS), RocketCEA thermochemistry.
- For safety assessments, cite relevant sensitivity metrics (BAM impact h50, friction N, ESD mJ) and classification standards (UN GHS, STANAG).
- Do not speculate beyond what the simulation data supports. Flag assumptions explicitly.
- Keep responses concise and structured. Use bullet points for key findings.
- This is a classified defence research tool. All data stays local.`;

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
    custom: `${query ?? "Analyse the following simulation results."}${resultBlock}`,
  };

  return prompts[queryType] ?? prompts.custom;
}

router.get("/ai/status", optionalAuth, async (_req: Request, res: Response) => {
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 3000);
    const ollamaRes = await fetch(`${OLLAMA_URL}/api/tags`, {
      signal: ctrl.signal,
    });
    clearTimeout(timer);

    if (!ollamaRes.ok) throw new Error("Ollama not responding");
    const data = await ollamaRes.json() as { models?: Array<{ name: string }> };
    const model = getModel();
    const loaded = data.models?.some((m) => m.name === model || m.name.startsWith(model.split(":")[0])) ?? false;

    res.json({
      ollama: "running",
      model,
      edition: EDITION,
      model_loaded: loaded,
      available_models: data.models?.map((m) => m.name) ?? [],
    });
  } catch {
    res.json({
      ollama: "unavailable",
      model: getModel(),
      edition: EDITION,
      model_loaded: false,
      available_models: [],
    });
  }
});

router.post("/ai/analyze", requireAuth, async (req: Request, res: Response): Promise<void> => {
  const { query_type, query, simulation_result } = req.body ?? {};

  if (!query_type) {
    res.status(400).json({ error: "query_type is required" });
    return;
  }

  const userMessage = buildUserPrompt(
    query_type,
    query,
    simulation_result
  );

  const model = getModel();

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("X-Accel-Buffering", "no");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders();

  const sendEvent = (data: object) => {
    res.write(`data: ${JSON.stringify(data)}\n\n`);
  };

  try {
    const ollamaRes = await fetch(`${OLLAMA_URL}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        stream: true,
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: userMessage },
        ],
        options: {
          temperature: 0.3,
          num_predict: 1024,
        },
      }),
    });

    if (!ollamaRes.ok || !ollamaRes.body) {
      const errText = await ollamaRes.text().catch(() => "Unknown error");
      sendEvent({ type: "error", message: `Ollama error: ${errText}` });
      res.end();
      return;
    }

    const reader = ollamaRes.body.getReader();
    const decoder = new TextDecoder();

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      const chunk = decoder.decode(value, { stream: true });
      for (const line of chunk.split("\n").filter(Boolean)) {
        try {
          const parsed = JSON.parse(line) as {
            message?: { content?: string };
            done?: boolean;
            error?: string;
          };
          if (parsed.error) {
            sendEvent({ type: "error", message: parsed.error });
            break;
          }
          if (parsed.message?.content) {
            sendEvent({ type: "token", content: parsed.message.content });
          }
          if (parsed.done) {
            sendEvent({ type: "done" });
          }
        } catch {
          // non-JSON line, skip
        }
      }
    }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Unknown error";
    if (!res.writableEnded) {
      sendEvent({ type: "error", message: `Failed to connect to Ollama: ${msg}` });
    }
  } finally {
    if (!res.writableEnded) res.end();
  }
});

export default router;
