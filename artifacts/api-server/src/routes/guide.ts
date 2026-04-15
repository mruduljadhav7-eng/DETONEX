import { Router } from "express";
import OpenAI from "openai";
import { GUIDE_SYSTEM_PROMPT } from "../prompts/guide";

const router = Router();

const openai = new OpenAI({
  baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
  apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY ?? "placeholder",
});

router.post("/guide", async (req, res) => {
  try {
    const { message, pageContext } = req.body as {
      message?: string;
      pageContext?: {
        currentPage?: string;
        openModal?: string | null;
        activeTab?: string | null;
      };
    };

    if (!message?.trim()) {
      res.status(400).json({ error: "InvalidRequest", message: "message is required" });
      return;
    }

    // Inject page context into the user message so the guide can be more specific
    const contextNote = pageContext
      ? `[User context: currently on page "${pageContext.currentPage ?? "/"}"${pageContext.openModal ? `, with "${pageContext.openModal}" modal open` : ""}${pageContext.activeTab ? `, on "${pageContext.activeTab}" tab` : ""}]`
      : "";

    const userContent = contextNote ? `${contextNote}\n\n${message.trim()}` : message.trim();

    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: GUIDE_SYSTEM_PROMPT },
        { role: "user", content: userContent },
      ],
    });

    const raw = completion.choices[0]?.message?.content ?? "{}";
    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(raw);
    } catch {
      parsed = {
        routing: "APP_GUIDE",
        intent: "unknown",
        message: "I had trouble understanding that. Could you rephrase?",
        ui_action: { type: "none", target: null },
        steps: [],
        follow_up_suggestion: "Try asking about a specific feature or page.",
      };
    }

    res.json(parsed);
  } catch (error) {
    console.error("[guide] error:", error);
    res.status(500).json({ error: "InternalError", message: "Guide service unavailable" });
  }
});

export default router;
