import { Router, type Request, type Response } from "express";
import { requireAuth, optionalAuth } from "../middlewares/requireAuth.js";
import { openai } from "@workspace/integrations-openai-ai-server";

const router = Router();

const MODEL = "gpt-5.4";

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

router.get("/ai/status", optionalAuth, (_req: Request, res: Response) => {
  res.json({
    ollama: "running",
    provider: "replit-ai",
    model: MODEL,
    edition: process.env.DETONEX_EDITION ?? "standard",
    model_loaded: true,
    available_models: [MODEL],
  });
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
    const stream = await openai.chat.completions.create({
      model: MODEL,
      max_completion_tokens: 1024,
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: userMessage },
      ],
      stream: true,
    });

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
