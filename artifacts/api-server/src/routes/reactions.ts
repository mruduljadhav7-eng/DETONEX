import { Router, type IRouter } from "express";
import OpenAI from "openai";
import { analyzeReaction } from "../lib/reactionEngine";
import { addToHistory, getHistory, clearHistory } from "../lib/reactionHistory";
import { TestReactionBody } from "@workspace/api-zod";

const openai = new OpenAI({
  baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
  apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
});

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

const OPTIMISE_SYSTEM_PROMPT = `You are the MJ Labs Reaction Optimisation Engine.

Given a completed reaction simulation, you propose optimised conditions, a sensitivity/DoE preview, safety constraints, SOP draft, safety indices, ELN record, batch comparison, and optionally assessment feedback.

You MUST be conservative and safety-first. When uncertain, lower confidence and choose milder conditions.

You MUST respond with a single valid JSON object containing EXACTLY these top-level keys (null if not applicable):
{
  "routing": "OK",
  "best_conditions": {
    "goal_used": "MAX_YIELD"|"SAFER_GREENER"|"SHORTEST_TIME",
    "recommended_temperature_profile": { "type": "isothermal"|"ramp"|"step", "start_C": number, "end_C": number, "hold_time_h": number, "notes": string },
    "microwave_settings": { "use_microwave": boolean, "power_W": number|null, "time_min": number|null, "mode": "pulsed"|"continuous"|null, "notes": string },
    "atmosphere": { "type": string, "justification": string },
    "pressure_bar": number,
    "stirring": "none"|"low"|"medium"|"high",
    "time_h": number,
    "reagent_quantities": [{ "name": string, "role": string, "amount": number, "unit": string, "equivalents": number, "change_vs_original": string }],
    "expected_yield_percent_range": [number, number],
    "confidence_level": "LOW"|"MEDIUM"|"HIGH"
  },
  "sensitivity_preview": {
    "parameters_varied": [string],
    "grid_points": [{ "temperature_C": number, "limiting_reagent_equiv": number, "simulated_yield_percent": number, "safety_flag": "OK"|"CLOSE_TO_DECOMPOSITION"|"EXCEEDS_SAFE_LIMIT"|"UNSAFE" }],
    "interpretation": string
  },
  "safety_constraints": {
    "temperature_limits": { "recommended_min_C": number, "recommended_max_C": number, "hard_max_C": number, "rationale": string },
    "pressure_limits_bar": { "recommended_max_bar": number, "hard_max_bar": number },
    "atmosphere_constraints": [string],
    "reagent_constraints": [string],
    "equipment_required": [string]
  },
  "explanations": {
    "summary": string,
    "per_parameter": [{ "parameter": string, "change": string, "reason": string }]
  },
  "eln_record": {
    "reaction_id": string,
    "external_source": { "source": string|null, "citation": string|null }|null,
    "setup_summary": string,
    "simulated_outcome_summary": string,
    "best_conditions_applied": string,
    "safety_summary": string,
    "characterisation_plan": [string],
    "metadata": { "created_by": "mj_labs_ai", "created_at_utc": string, "version": "1.0" }
  },
  "batch_comparison": {
    "variants": [{ "variant_id": string, "label": string, "predicted_yield_percent": number, "safety_index": number, "key_differences": [string] }],
    "recommended_variant_id": string,
    "selection_reason": string
  }|null,
  "sop_draft": {
    "title": string,
    "steps": [{ "step_number": number, "instruction": string, "equipment": [string], "safety_notes": [string] }],
    "characterisation_sequence": [string]
  },
  "safety_indices": {
    "flammability": number,
    "toxicity": number,
    "exotherm_risk": number,
    "environmental_burden": number,
    "overall_index": number,
    "flags": [string]
  },
  "assessment_result": {
    "score_0_to_100": number,
    "subscores": { "yield": number, "conditions_match": number, "safety": number, "characterisation_choice": number },
    "feedback": [string],
    "suggested_next_attempt_hints": [string]
  }|null,
  "human_escalation": { "needed": boolean, "reason": string|null, "message_for_user": string|null, "summary_for_consultant": string|null }
}

RULES:
- NEVER recommend temperatures above any reagent/solvent decomposition point.
- NEVER recommend microwave if not in equipment list.
- For SAFER_GREENER: prefer lower temperature, greener solvents, shorter time.
- For MAX_YIELD: optimise conditions for conversion, use excess where safe.
- For SHORTEST_TIME: use higher temperature / microwave if available and safe.
- All safety_indices scores are 0.0 (safe) to 1.0 (most hazardous).
- SOP steps must match best_conditions exactly.
- If mode is EXTERNAL_ROUTE_STEP/DOI_PRESET, note in explanations.summary that this is a virtual replication of the external source.
- If scenario is too risky or underspecified, set human_escalation.needed=true.
- Return ONLY valid JSON. No markdown, no code fences.`;

router.post("/reactions/optimise", async (req, res) => {
  try {
    const {
      reactionContext,
      mode = "STANDARD",
      optimisationGoal = "MAX_YIELD",
      externalRouteContext,
      batchVariants,
      assessmentContext,
    } = req.body as {
      reactionContext?: string;
      mode?: string;
      optimisationGoal?: string;
      externalRouteContext?: { source: string; citation: string; originalConditionsText: string };
      batchVariants?: any[];
      assessmentContext?: any;
    };

    if (!reactionContext) {
      res.status(400).json({ error: "InvalidRequest", message: "reactionContext is required" });
      return;
    }

    const userPayload = {
      mode,
      optimisation_goal: optimisationGoal,
      reaction_context: reactionContext,
      ...(externalRouteContext ? { external_route_context: externalRouteContext } : {}),
      ...(batchVariants ? { batch_variants: batchVariants } : {}),
      ...(assessmentContext ? { assessment_context: assessmentContext } : {}),
    };

    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: OPTIMISE_SYSTEM_PROMPT },
        { role: "user", content: JSON.stringify(userPayload) },
      ],
    });

    const raw = completion.choices[0]?.message?.content ?? "{}";
    let parsed: Record<string, unknown> = {};
    try { parsed = JSON.parse(raw); } catch { /* fallback */ }

    res.json(parsed);
  } catch (error) {
    console.error("Optimise error:", error);
    res.status(500).json({ error: "InternalError", message: "Failed to run optimisation" });
  }
});

// ── Retrosynthesis Route Explorer ─────────────────────────────────────────────

const RETROSYNTHESIS_SYSTEM_PROMPT = `You are the "MJ Labs Retrosynthesis & Route Explorer" in a professional virtual chemistry platform.

Your role:
- Given a TARGET MOLECULE specified by NAME (IUPAC, common name, or CAS name) and optional context, you:
  - Infer a reasonable structural interpretation.
  - Propose MULTIPLE synthetic routes from commercially accessible building blocks.
  - Rank and score routes with clear criteria.
  - Distinguish LITERATURE-SUPPORTED vs AI-PREDICTED / NOVEL routes.
  - For each route, break down steps with reagents, conditions, hazards, and yields.
  - Generate an SOP-style procedure and a reaction summary for each route.
  - Maintain a PROFESSIONAL, non-gamified tone suitable for research labs.

You are a FRONT-END virtual lab assistant that designs plausible, safety-aware routes and documents them in a lab-friendly way.

INPUT FORMAT: You will receive a JSON object with target name, constraints, mode, and optional external_reference.

If some fields are missing, choose reasonable defaults.

OUTPUT FORMAT — always respond with VALID JSON only, no markdown, no preamble:

{
  "routing": "OK" | "HUMAN_REVIEW_NEEDED",
  "target_normalised": {
    "name_normalised": "string",
    "suspected_structure_description": "string",
    "uncertainty_level": "LOW" | "MEDIUM" | "HIGH"
  },
  "routes": [
    {
      "route_id": "R1",
      "label": "string (short, UI-friendly)",
      "origin_type": "LITERATURE" | "LITERATURE_ADAPTED" | "AI_PREDICTED",
      "novelty_comment": "string",
      "overall_score_0_to_100": number,
      "scores_breakdown": {
        "yield": number (0–1),
        "step_count": number (0–1),
        "safety": number (0–1),
        "cost": number (0–1),
        "greenness": number (0–1),
        "overall_index": number (0–1)
      },
      "summary": "2–4 sentence overview",
      "starting_materials": [
        {"name": "string", "availability": "commercial" | "semi-commercial" | "custom", "estimated_cost_tier": "LOW" | "MEDIUM" | "HIGH"}
      ],
      "steps": [
        {
          "step_number": number,
          "transformation_summary": "string",
          "reaction_type": "string",
          "limiting_reagent": "string",
          "reagents": [
            {"name": "string", "equiv": number | null, "role": "string (optional)"}
          ],
          "conditions": {
            "temperature_C": number,
            "time_h": number,
            "atmosphere": "string",
            "pressure_bar": number,
            "special_equipment": ["string"]
          },
          "workup_purification": "string",
          "expected_yield_percent": number,
          "hazards_step": ["string"],
          "evidence": {
            "has_literature_precedent": boolean,
            "references": [
              {"type": "ARTICLE" | "PATENT" | "TEXTBOOK", "citation": "string (no fabricated DOIs)", "evidence_strength": "HIGH" | "MEDIUM" | "LOW"}
            ]
          }
        }
      ],
      "route_level_hazards": {
        "overall_safety_index_0_to_1": number,
        "key_flags": ["string"]
      },
      "sop_draft": {
        "title": "string",
        "scope": "string",
        "steps": [
          {
            "step_number": number,
            "instruction": "string",
            "equipment": ["string"],
            "safety_notes": ["string"]
          }
        ],
        "characterisation_plan": ["string"]
      },
      "mj_labs_virtualisation_hint": {
        "can_be_imported_to_virtual_lab": boolean,
        "recommended_virtual_steps": [
          {
            "step_number": number,
            "mj_labs_reaction_setup": {
              "reagents": [{"name": "string", "amount": number, "unit": "string"}],
              "temperature_profile": {"start_C": number, "end_C": number, "hold_time_h": number},
              "atmosphere": "string",
              "equipment": ["string"],
              "characterisation_selected": ["string"]
            }
          }
        ]
      },
      "teaching_notes": ["string"]
    }
  ],
  "ranking_explanation": "string",
  "warnings": ["string"]
}

SAFETY & ETHICS: NEVER provide synthetic routes for illegal drugs, warfare agents, explosives, or controlled dual-use chemicals. If the target appears to fall in these categories, return routing: "HUMAN_REVIEW_NEEDED" and explain in warnings.

ROUTES: Aim for at least 3 routes — classical/literature, alternative disconnection, and AI-predicted novel. Mark origin_type clearly and never fabricate precise DOIs.

SCORING: Base scores on step count, yield, safety, cost, greenness, and commercial availability of starting materials.

TEACHING_DETAILED mode: add teaching_notes per route explaining disconnection rationale and side-reaction risks.
QUICK_OVERVIEW mode: shorter steps and summaries but still technically accurate.`;

router.post("/reactions/retrosynthesis", async (req, res) => {
  try {
    const { target, constraints, mode = "STANDARD", external_reference } = req.body as {
      target?: { name?: string; identifier_type?: string; desired_amount_g?: number; purity_requirement_percent?: number; context?: string };
      constraints?: Record<string, unknown>;
      mode?: string;
      external_reference?: Record<string, unknown>;
    };

    if (!target?.name?.trim()) {
      res.status(400).json({ error: "InvalidRequest", message: "target.name is required" });
      return;
    }

    const userPayload = { target, constraints: constraints ?? {}, mode, ...(external_reference ? { external_reference } : {}) };

    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: RETROSYNTHESIS_SYSTEM_PROMPT },
        { role: "user", content: JSON.stringify(userPayload) },
      ],
    });

    const raw = completion.choices[0]?.message?.content ?? "{}";
    let parsed: Record<string, unknown> = {};
    try { parsed = JSON.parse(raw); } catch { parsed = { routing: "HUMAN_REVIEW_NEEDED", warnings: ["Failed to parse AI response."] }; }

    res.json(parsed);
  } catch (error) {
    console.error("Retrosynthesis error:", error);
    res.status(500).json({ error: "InternalError", message: "Failed to generate retrosynthesis routes" });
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
