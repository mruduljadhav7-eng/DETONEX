import { Router, type IRouter } from "express";
import { analyzeReaction } from "../lib/reactionEngine";
import { addToHistory, getHistory, clearHistory } from "../lib/reactionHistory";
import { TestReactionBody } from "@workspace/api-zod";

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

router.get("/reactions/history", (_req, res) => {
  res.json(getHistory());
});

router.delete("/reactions/history", (_req, res) => {
  clearHistory();
  res.json({ success: true, message: "Reaction history cleared" });
});

export default router;
