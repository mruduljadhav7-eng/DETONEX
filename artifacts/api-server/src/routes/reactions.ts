import { Router, type IRouter } from "express";
import OpenAI from "openai";
import { analyzeReaction } from "../lib/reactionEngine";
import { addToHistory, getHistory, clearHistory } from "../lib/reactionHistory";
import { TestReactionBody } from "@workspace/api-zod";

const openai = new OpenAI({ apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY });

const FOLLOWUP_SYSTEM_PROMPT = `You are the "Follow-up Reaction Assistant" for the MJ Labs app.

CONTEXT
The user has just viewed a detailed reaction report (stoichiometry, mechanism, characterization, hazards, and safety guidance).
The text they enter now is a follow-up question about the same reaction, usually about practical execution, troubleshooting, alternative conditions, scale-up, or interpretation of results.

YOUR GOALS
Answer clear, routine, or moderately technical questions yourself, using concise, step-by-step, safety-aware explanations.
Detect questions that are too complex, high-risk, or uncertain for you to answer reliably, and escalate them to a human consultant instead of guessing.

WHEN TO ANSWER YOURSELF
- Simple clarifications (yields, units, definitions, terminology).
- Routine lab-practice questions (glassware, pH adjustment, work-up, purification).
- Standard troubleshooting with well-known causes and low risk.
- Questions you can answer with high confidence using general chemistry knowledge.

WHEN TO ESCALATE (routing: NEEDS_EXPERT_REVIEW) — if ANY apply:
- Novel synthetic route, custom process design, or major process optimization not covered by standard chemistry.
- Ambiguous/conflicting data where you cannot be confident.
- Significant safety, scale-up, regulatory, or environmental risk (pilot/industrial scale, hazardous reagents, waste disposal).
- User explicitly requests "human help", "expert opinion", "deep research", or similar.
- You have low confidence or need access to non-public lab data.

OUTPUT FORMAT — always return valid JSON with exactly these two fields:
{
  "routing": "AI_RESPONSE" | "NEEDS_EXPERT_REVIEW",
  "message": "<user-facing message>"
}

If routing is AI_RESPONSE: give a clear, practical, safety-conscious answer (bullet points or short steps).
If routing is NEEDS_EXPERT_REVIEW: briefly explain what you can say safely, then tell the user their question is forwarded to an MJ Labs consultant for deep research. Include a 2-4 sentence technical summary for the consultant.

STYLE: precise, non-casual, safety-conscious — suitable for trained chemistry users. Never invent data or lab results.`;

const router: IRouter = Router();

router.post("/reactions/test", async (req, res) => {
  try {
    const body = TestReactionBody.safeParse(req.body);
    if (!body.success) {
      res.status(400).json({
        error: "InvalidRequest",
        message: body.error.message,
      });
      return;
    }

    const { hypothesis, chemicals, equipment, temperature, pressure, catalyst, atmosphere, stirring, equipmentParams } = body.data;

    if (!chemicals || chemicals.length === 0) {
      res.status(400).json({
        error: "InvalidRequest",
        message: "At least one chemical is required",
      });
      return;
    }

    const result = await analyzeReaction({
      hypothesis,
      chemicals: chemicals.map((c) => ({
        chemicalId: c.chemicalId,
        amount: c.amount,
        unit: c.unit,
      })),
      equipment: equipment ?? [],
      temperature: temperature ?? undefined,
      pressure: pressure ?? undefined,
      catalyst: catalyst ?? undefined,
      atmosphere: atmosphere ?? "air",
      stirring: stirring ?? "none",
      equipmentParams: equipmentParams ?? {},
    });

    addToHistory(result, chemicals.map((c) => c.chemicalId));

    res.json(result);
  } catch (error) {
    console.error("Reaction test error:", error);
    res.status(500).json({
      error: "InternalError",
      message: "Failed to analyze reaction",
    });
  }
});

router.post("/reactions/followup", async (req, res) => {
  try {
    const { question, reactionContext } = req.body as { question?: string; reactionContext?: string };
    if (!question || !question.trim()) {
      res.status(400).json({ error: "InvalidRequest", message: "question is required" });
      return;
    }

    const userMsg = reactionContext
      ? `REACTION CONTEXT:\n${reactionContext}\n\nUSER QUESTION:\n${question.trim()}`
      : question.trim();

    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: FOLLOWUP_SYSTEM_PROMPT },
        { role: "user", content: userMsg },
      ],
    });

    const raw = completion.choices[0]?.message?.content ?? "{}";
    let parsed: { routing?: string; message?: string } = {};
    try { parsed = JSON.parse(raw); } catch { /* ignore */ }

    res.json({
      routing: parsed.routing === "NEEDS_EXPERT_REVIEW" ? "NEEDS_EXPERT_REVIEW" : "AI_RESPONSE",
      message: parsed.message ?? "No response generated.",
    });
  } catch (error) {
    console.error("Follow-up error:", error);
    res.status(500).json({ error: "InternalError", message: "Failed to process follow-up question" });
  }
});

router.get("/reactions/history", (_req, res) => {
  res.json(getHistory());
});

router.delete("/reactions/history", (_req, res) => {
  clearHistory();
  res.json({ success: true, message: "Reaction history cleared" });
});

export default router;
