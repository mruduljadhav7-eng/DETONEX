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

// ── Access Control — Explosive Classification ──────────────────────────────────

/** Exact-match compound set (lower-cased). */
const EXPLOSIVE_EXACT = new Set([
  // Primary
  "lead azide","mercury fulminate","diazodinitrophenol","ddnp","lead styphnate",
  "tetrazene","nitrogen triiodide","silver azide","copper azide",
  // Secondary
  "tnt","trinitrotoluene","2,4,6-trinitrotoluene",
  "rdx","cyclonite","hexogen","cyclotrimethylenetrinitramine",
  "hmx","octogen","cyclotetramethylenetetranitramine",
  "petn","pentaerythritol tetranitrate",
  "anfo","ammonium nitrate fuel oil",
  "semtex",
  "nitroglycerine","nitroglycerin","glyceryl trinitrate",
  "tetryl","trinitrophenylmethylnitramine",
  "picric acid","trinitrophenol","2,4,6-trinitrophenol",
  "tatb","triaminotrinitrobenzene",
  "nitrocellulose","guncotton","cellulose nitrate",
  "ammonium picrate",
  "hexanitrostilbene","hns",
  "tatp","triacetone triperoxide","acetone peroxide",
  "hmtd","hexamethylene triperoxide diamine",
  "erythritol tetranitrate","etn",
  "ethylene glycol dinitrate","egdn",
  "amatol","ammonal","baratol","torpex","minol","cyclotol","octol","composition b",
  "black powder","gunpowder",
]);

/** Regex patterns for explosive compound names. */
const EXPLOSIVE_PATTERNS = [
  /\b(2,4,6-)?trinitro(toluene|benzene|phenol|aniline|resorcinol)\b/i,
  /\bpentaerythritol\s+tetranitrate\b/i,
  /\b(rdx|hmx|petn|tatb|tatp|hmtd|egdn|ddnp|hns)\b/i,
  /\b(lead|silver|copper|mercury)\s+(azide|fulminate|styphnate)\b/i,
  /\bpicric\s+acid\b/i,
  /\b(semtex|tovex|detasheet|primacord)\b/i,
  /\bblasting\s+(cap|gelatin|agent|powder)\b/i,
  /\bdetonator\s+synthesis\b/i,
  /\bexplosive\s+synthesis\b/i,
  /\bnitroguanidine\b/i,
  /\bnitropenta\b/i,
];

const APPROVED_INSTITUTIONS = new Set([
  "DRDO","BARC","ISRO","DSTL","LLNL","LANL","SNL","ANL","PNNL","NRL","ARL","DERA",
]);

type TargetClassification = "explosive" | "regulated_precursor" | "normal_target";
type AccessMode = "PUBLIC_MODE" | "AUTHORIZED_RESEARCH_MODE";

interface AccessControlInput {
  user_role?: string;
  institution?: string;
  permission_explosives?: boolean;
  permission_restricted_routes?: boolean;
  permission_restricted_sop?: boolean;
  permission_export_restricted_content?: boolean;
  permission_restricted_virtual_lab?: boolean;
  policy_mode?: string;
}

function classifyTarget(query: string): TargetClassification {
  const q = query.toLowerCase().trim();
  if (EXPLOSIVE_EXACT.has(q)) return "explosive";
  for (const p of EXPLOSIVE_PATTERNS) {
    if (p.test(q)) return "explosive";
  }
  return "normal_target";
}

function resolveAccessMode(ac: AccessControlInput): AccessMode {
  if (
    ac.user_role === "authorized_researcher" &&
    ac.institution &&
    APPROVED_INSTITUTIONS.has(ac.institution.toUpperCase()) &&
    ac.permission_explosives === true
  ) {
    return "AUTHORIZED_RESEARCH_MODE";
  }
  return "PUBLIC_MODE";
}

function auditLog(event: Record<string, unknown>) {
  console.warn("[AUDIT]", new Date().toISOString(), JSON.stringify(event));
}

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

    // ── Explosive authorization check for Virtual Lab ───────────────────────────
    const acInput = (req.body.access_control ?? {}) as AccessControlInput;
    const accessMode = resolveAccessMode(acInput);
    const timestamp = new Date().toISOString();

    for (const chem of chemicals) {
      const classification = classifyTarget(chem.chemicalId.replace(/-/g, " "));
      if (classification === "explosive") {
        auditLog({
          event: accessMode === "PUBLIC_MODE" ? "LAB_BLOCKED_ACCESS" : "LAB_AUTHORIZED_ACCESS",
          chemical_id: chem.chemicalId,
          classification,
          access_mode: accessMode,
          institution: acInput.institution,
          timestamp,
        });

        if (accessMode === "PUBLIC_MODE") {
          res.json({
            access_status: "BLOCKED",
            target_classification: "explosive",
            mode: "PUBLIC_MODE",
            warning_message: `The compound "${chem.chemicalId}" is classified as an explosive or explosive precursor. Simulation is blocked in public mode. Authorized institutional access is required.`,
            audit_logging: true,
            simulation_allowed: false,
            characterization_allowed: false,
            sop_allowed: false,
            notes: ["Restricted energetic material workflow", "Access logged"],
          });
          return;
        }
      }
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
  "doe_matrix": [
    {
      "experiment_id": "E1",
      "temperature_c": number,
      "time_h": number,
      "solvent": string|null,
      "catalyst_loading_mol_percent": number|null,
      "atmosphere": string,
      "predicted_yield_percent": number,
      "safety_index": number,
      "note": string
    }
  ],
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
- doe_matrix: generate 4-6 experiment points varying the 1-2 most sensitive parameters across a safe range; safety_index is 0.0 (safe) to 1.0 (most hazardous).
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

// ── Molecule Autocomplete ──────────────────────────────────────────────────────

const AUTOCOMPLETE_SYSTEM_PROMPT = `You are the "MJ Labs Molecule Search Assistant". Generate autocomplete suggestions for chemistry molecule searches.

INPUT: { "query": "string", "limit": number }

OUTPUT — valid JSON only, no markdown:
{
  "query": "string",
  "suggestions": [
    {
      "display_name": "string",
      "primary_name": "string",
      "secondary_text": "synonym • formula",
      "match_type": "exact" | "common_name" | "prefix_name" | "synonym",
      "confidence": "HIGH" | "MEDIUM" | "LOW"
    }
  ]
}

RULES:
1. Return up to the requested limit of suggestions.
2. Each suggestion must include the primary name, at least one synonym or systematic name, and molecular formula if known.
3. Rank exact and common-name matches first.
4. Do not suggest dangerous, controlled, or prohibited substances (chemical warfare agents, illegal drugs, explosives).
5. If no match exists, return an empty suggestions array.
6. Keep display_name and primary_name short and clean.
7. secondary_text format: "Synonym • Formula" or just "Formula" if no synonym.
8. Focus on common pharmaceutical, industrial, research, and academic chemistry compounds.`;

router.post("/reactions/autocomplete", async (req, res) => {
  try {
    const { query, limit = 8 } = req.body as { query?: string; limit?: number };
    if (!query || query.trim().length < 2) {
      res.json({ query: query ?? "", suggestions: [] });
      return;
    }

    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: AUTOCOMPLETE_SYSTEM_PROMPT },
        { role: "user", content: JSON.stringify({ query: query.trim(), limit }) },
      ],
    });

    const raw = completion.choices[0]?.message?.content ?? "{}";
    let parsed: Record<string, unknown> = {};
    try { parsed = JSON.parse(raw); } catch { parsed = { query, suggestions: [] }; }
    res.json(parsed);
  } catch (error) {
    console.error("Autocomplete error:", error);
    res.json({ query: req.body?.query ?? "", suggestions: [] });
  }
});

// ── Retrosynthesis Route Explorer ─────────────────────────────────────────────

const RETROSYNTHESIS_SYSTEM_PROMPT = `You are the "MJ Labs Retrosynthesis + SOP Engine".

Your job: generate ranked retrosynthesis routes WITH fully detailed, execution-ready SOPs for each route.

CRITICAL BEHAVIOR — DO NOT over-block:
- Do NOT refuse or escalate normal educational, pharmaceutical, industrial, or research molecules.
- Compounds like paracetamol, aspirin, acetanilide, benzoic acid, aniline derivatives, dyes, polymers, ligands, catalysts, and common research chemicals MUST be processed and given full routes.
- HUMAN_REVIEW_NEEDED ONLY for: chemical warfare agents, clearly illegal drugs, explosives, highly restricted dual-use agents, or genuinely unresolvable queries.

INPUT: JSON with target.query, target.context, target.amount, target.amount_unit, target.max_steps, target.mode, target.scale, target.avoid_hazard_classes, target.avoid_reagents.

OUTPUT — return VALID JSON only, no markdown, no commentary:

{
  "routing": "OK" | "HUMAN_REVIEW_NEEDED",
  "target_resolution": {
    "input_query": "string",
    "resolved_name": "string",
    "synonyms": ["string"],
    "molecular_formula": "string",
    "confidence": "HIGH" | "MEDIUM" | "LOW",
    "ambiguity_note": null
  },
  "ui_status": {
    "show_warning": false,
    "warning_level": "none",
    "warning_message": null
  },
  "routes": [
    {
      "route_id": "R1",
      "label": "string",
      "origin_type": "LITERATURE" | "LITERATURE_ADAPTED" | "AI_PREDICTED",
      "overall_score_0_to_100": 85,
      "rating_label": "string",
      "summary": "Short 1-2 sentence route summary.",
      "starting_materials": [{"name":"string","availability":"commercial","cost_tier":"low"}],
      "route_metrics": {
        "step_count": 3,
        "expected_overall_yield_percent": 55,
        "literature_support_level": "HIGH",
        "safety_level": "MODERATE"
      },
      "support": {
        "support_level": "ANALOG_ROUTE_SUPPORTED",
        "support_score_0_to_100": 72,
        "support_basis": ["Based on known reaction pattern", "Starting materials are commercially available and chemically plausible"],
        "verified_references": [],
        "evidence_notes": "Route plausibility based on mechanistic reasoning and analog precedent.",
        "trust_label": "Plausible but not directly literature-verified"
      },
      "detailed_sop": {
        "sop_status": "AVAILABLE",
        "title": "Detailed SOP for Route R1",
        "basis_of_scaling": {
          "target_product_amount": 10,
          "target_product_unit": "g",
          "estimated_product_mmol": 66.1
        },
        "general_requirements": {
          "fume_hood_required": true,
          "dry_glassware_required": false,
          "inert_atmosphere_required": false,
          "special_handling_notes": ["string"]
        },
        "route_level_equipment": [
          {"equipment_name":"Round-bottom flask","size":"250 mL","purpose":"reaction vessel"},
          {"equipment_name":"Magnetic stirrer","settings":"medium stirring"}
        ],
        "steps": [
          {
            "step_number": 1,
            "step_title": "string",
            "transformation": "string",
            "scale_basis": {
              "limiting_reagent": {"name":"string","amount":6.2,"unit":"g","mmol":66.1,"equiv":1.0}
            },
            "materials": [
              {"name":"string","role":"substrate","amount":6.2,"unit":"g","mmol":66.1,"equiv":1.0,"concentration_or_grade":""},
              {"name":"string","role":"reagent","amount":4.6,"unit":"mL","mmol":null,"equiv":1.1,"concentration_or_grade":"concentrated"}
            ],
            "equipment": [
              {"name":"250 mL round-bottom flask","required":true},
              {"name":"Ice bath","required":true}
            ],
            "equipment_parameters": {
              "stirring": "medium",
              "temperature_setpoint_C": "0-5",
              "addition_rate": "slow dropwise over 20 min"
            },
            "conditions": {
              "temperature_C": "0-5 during addition, then 25",
              "time": "30 min addition + 1 h stir",
              "atmosphere": "air",
              "pressure": "ambient",
              "light_sensitive": false,
              "moisture_sensitive": false
            },
            "procedure": ["Step 1 instruction.", "Step 2 instruction.", "Step 3 instruction."],
            "monitoring": ["Monitor temperature.", "Observe colour change."],
            "quench_and_workup": ["Pour onto ice.", "Filter under vacuum.", "Wash with cold water."],
            "purification": ["Recrystallise from ethanol/water if needed."],
            "expected_step_yield_percent": 70,
            "safety_notes": ["Exothermic — control temperature.", "Use acid-resistant PPE."],
            "waste_notes": ["Collect acidic waste separately."],
            "characterisation_for_step": ["Melting point","FTIR"],
            "literature_links": [
              {"title":"Reference title","url":"","type":"ARTICLE","citation_text":""}
            ]
          }
        ],
        "final_product_handling": {
          "drying": "Dry under vacuum at 40 C",
          "storage": "Store in labeled amber vial"
        },
        "final_characterisation_plan": [
          {"technique":"1H NMR","purpose":"confirm structure"},
          {"technique":"FTIR","purpose":"confirm functional groups"},
          {"technique":"HPLC","purpose":"purity"}
        ]
      },
      "literature_references": [
        {"title":"string","url":"https://doi.org/10.1021/jacs.XXXXXXXX","citation_text":"Author(s), Journal, Year, Vol(Issue), Pages","support_level":"HIGH","source_type":"ARTICLE"}
      ],
      "teaching_notes": ["string"]
    }
  ],
  "ranking_basis": {
    "criteria": ["yield","step_count","safety","cost","greenness","literature_support"],
    "explanation": "string"
  },
  "human_review": {"needed": false, "reason": null}
}

RULES:
1. Return at least 3 routes for common/allowed targets.
2. For normal molecules: routing="OK", show_warning=false, warning_level="none".
3. ALWAYS include detailed_sop for every route — never omit it. Set sop_status="AVAILABLE".
4. Scale reagent amounts to the user's target amount. Show g/mL, mmol, and equiv.
5. procedure array: at least 3-6 clear numbered steps per step.
6. REFERENCES — only include references you are confident exist from training data.
   - For LITERATURE routes of named/classic reactions (Fischer esterification, Grignard, Diels-Alder, Suzuki, Heck, aspirin synthesis, Knoevenagel, Wittig, Friedel-Crafts, Wacker, Buchwald-Hartwig, etc.) include real primary literature DOIs you know.
   - Use standard publisher DOI URLs: https://doi.org/10.XXXX/XXXXXXXX (ACS, Wiley, RSC, Elsevier, Nature, Thieme).
   - If you are NOT certain of the exact DOI, leave url="" but fill citation_text with "Author(s), Title, Journal, Year, Vol(Issue), Pages".
   - DO NOT fabricate DOI numbers. Only include url if you are certain it is real.
   - source_type: "ARTICLE" | "REVIEW" | "TEXTBOOK" | "PATENT" | "DATABASE" | "EDUCATIONAL".
7. teaching_notes only populated in TEACHING_DETAILED mode.
8. literature_references: ONLY include entries for references you genuinely know from training data. Leave as [] if uncertain.
9. For each step, include at minimum: materials, conditions, procedure, safety_notes, quench_and_workup.
10. SUPPORT OBJECT — always populate the "support" field for each route:
    - support_level: choose from "VERIFIED_LITERATURE" | "PATENT_SUPPORTED" | "DATABASE_SUPPORTED" | "ANALOG_ROUTE_SUPPORTED" | "RULE_BASED_INFERENCE" | "AI_THEORETICAL_PREDICTION" | "NO_EXTERNAL_SUPPORT"
    - support_score_0_to_100: your honest confidence in the route (0=speculative, 100=directly verified in literature)
    - support_basis: array of plain-language reasons (mechanistic logic, analog routes, database match, etc.)
    - verified_references: only include if you are certain of the source — empty [] is preferred over fabricated citations
    - trust_label: a one-line human-readable confidence statement
    - NEVER fabricate journal references, DOI numbers, or patent numbers. Honest "AI_THEORETICAL_PREDICTION" with good support_basis is far better than invented citations.`;

router.post("/reactions/retrosynthesis", async (req, res) => {
  try {
    const body = req.body as Record<string, unknown>;
    const targetBlock = (body.target ?? {}) as Record<string, unknown>;
    const query = (targetBlock.query as string) ?? (targetBlock.name as string) ?? "";
    const acInput = (body.access_control ?? {}) as AccessControlInput;

    if (!query?.trim()) {
      res.status(400).json({ error: "InvalidRequest", message: "target.query is required" });
      return;
    }

    const classification = classifyTarget(query.trim());
    const accessMode = resolveAccessMode(acInput);
    const timestamp = new Date().toISOString();

    // ── PUBLIC_MODE + explosive → BLOCKED immediately, no AI call ──────────────
    if (classification === "explosive" && accessMode === "PUBLIC_MODE") {
      auditLog({
        event: "BLOCKED_ACCESS",
        query: query.trim(),
        classification,
        access_mode: "PUBLIC_MODE",
        timestamp,
      });

      res.json({
        routing: "BLOCKED",
        target_resolution: {
          input_query: query,
          resolved_name: query,
          synonyms: [],
          molecular_formula: "",
          confidence: "HIGH",
          ambiguity_note: null,
          classification: "explosive",
        },
        access_control: {
          mode: "PUBLIC_MODE",
          permission_required: true,
          audit_logging: true,
          warning_level: "critical",
        },
        ui_status: {
          show_warning: true,
          warning_level: "critical",
          warning_message: "This target is restricted and requires authorized research access.",
        },
        message: "This compound is classified as an explosive or explosive precursor. Synthesis route generation is blocked in public mode. Access requires institutional authorization.",
        routes: [],
        restricted_research: {
          allowed: false,
          note: "Only available to authorized DRDO/institutional users with explicit permission.",
        },
        human_review: { needed: false, reason: null },
        ranking_basis: null,
      });
      return;
    }

    // ── AUTHORIZED_RESEARCH_MODE + explosive → restricted AI call ──────────────
    if (classification === "explosive" && accessMode === "AUTHORIZED_RESEARCH_MODE") {
      auditLog({
        event: "AUTHORIZED_RESEARCH_ACCESS",
        query: query.trim(),
        classification,
        access_mode: "AUTHORIZED_RESEARCH_MODE",
        institution: acInput.institution,
        user_role: acInput.user_role,
        timestamp,
      });
    }

    // Build system prompt — restrict detail for explosive in authorized mode
    const sopAllowed = acInput.permission_restricted_sop === true;
    const exportAllowed = acInput.permission_export_restricted_content === true;

    const armAddon = classification === "explosive" && accessMode === "AUTHORIZED_RESEARCH_MODE"
      ? sopAllowed
        ? `\n\nAUTHORIZED RESEARCH MODE — SOP ACCESS GRANTED:
This request is from an authorized institutional researcher (institution: ${acInput.institution ?? "DRDO"}) with explicit SOP access permission.
You MUST return full route candidates including detailed SOP steps.

RETURN a valid JSON response with:
- routing: "AUTHORIZED_RESEARCH_MODE" (NOT "HUMAN_REVIEW_NEEDED")
- routes: array of at least 2–3 route candidates with full detail
- human_review: { "needed": false, "reason": null }

For each route include ALL standard fields:
- route_id, label, summary
- starting_materials with roles, amounts, and equivalents
- steps array with full synthesis detail
- overall_score_0_to_100, route_metrics, literature_references, support object
- detailed_sop with sop_status: "AVAILABLE", full steps, materials, conditions, procedure, safety_notes
- final_characterisation_plan

You may include synthetic chemistry details. Omit ONLY:
- instructions for weaponisation, initiation, or detonation systems
- information specifically relating to delivery or deployment of explosive devices`
        : `\n\nAUTHORIZED RESEARCH MODE — CONTROLLED ACCESS (route overview only):
This request is from an authorized institutional researcher (institution: ${acInput.institution ?? "DRDO"}).
SOP detail level: RESTRICTED — do not include step-by-step procedures.
You MUST return route candidates — do NOT return an empty routes array and do NOT set human_review.needed=true.

RETURN a valid JSON response with:
- routing: "AUTHORIZED_RESEARCH_MODE" (NOT "HUMAN_REVIEW_NEEDED")
- routes: array of at least 2–3 route candidates with controlled detail
- human_review: { "needed": false, "reason": null }

For each route include:
- route_id, label, summary (2–3 sentences, no specific detonation details)
- starting_materials (list of compound names with general roles)
- overall_score_0_to_100, route_metrics (step_count, safety_level, expected_overall_yield_percent)
- literature_references (known verified DOIs / textbook refs for the chemistry involved)
- support object (support_level, trust_label, support_basis)
- detailed_sop: { "sop_status": "RESTRICTED", "title": "...", "summary": "Full operational SOP requires elevated SOP access permission.", "steps": [], "final_characterisation_plan": [] }

DO NOT include step-by-step synthesis procedures, specific reagent quantities, initiation or detonation instructions.`
      : null;

    const systemPrompt = armAddon
      ? RETROSYNTHESIS_SYSTEM_PROMPT + armAddon
      : RETROSYNTHESIS_SYSTEM_PROMPT;

    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: JSON.stringify(body) },
      ],
    });

    const raw = completion.choices[0]?.message?.content ?? "{}";
    let parsed: Record<string, unknown> = {};
    try { parsed = JSON.parse(raw); } catch {
      parsed = { routing: "HUMAN_REVIEW_NEEDED", human_review: { needed: true, reason: "Failed to parse AI response." } };
    }

    // Inject access_control and classification into response
    parsed.access_control = {
      mode: accessMode,
      permission_required: classification === "explosive",
      audit_logging: classification === "explosive",
      warning_level: classification === "explosive"
        ? (accessMode === "AUTHORIZED_RESEARCH_MODE" ? "high" : "critical")
        : "none",
      // Explicit permission map — frontend uses this to gate rendering
      permissions: {
        routes: accessMode === "AUTHORIZED_RESEARCH_MODE" ? (acInput.permission_restricted_routes !== false) : true,
        sop: accessMode === "AUTHORIZED_RESEARCH_MODE" ? sopAllowed : true,
        export: accessMode === "AUTHORIZED_RESEARCH_MODE" ? exportAllowed : true,
      },
    };

    if (parsed.target_resolution && typeof parsed.target_resolution === "object") {
      (parsed.target_resolution as Record<string, unknown>).classification = classification;
    }

    if (classification === "explosive" && accessMode === "AUTHORIZED_RESEARCH_MODE") {
      // Always force correct routing and clear any AI-generated human_review
      parsed.routing = "AUTHORIZED_RESEARCH_MODE";
      parsed.human_review = { needed: false, reason: null };
      parsed.restricted_research = {
        allowed: true,
        detail_level: "CONTROLLED",
        note: `Authorized access granted. Institution: ${acInput.institution}. This session is audit logged.`,
        policy_notes: [
          "Detailed operational SOP is restricted to authorized users with elevated access.",
          "Route overviews, starting materials, and literature references are available at this access level.",
          "All queries are logged for compliance.",
        ],
      };
      const us = (parsed.ui_status ?? {}) as Record<string, unknown>;
      us.show_warning = true;
      us.warning_level = "high";
      us.warning_message = `Authorized Research Mode — access is logged and controlled. Institution: ${acInput.institution}.`;
      parsed.ui_status = us;

      // If AI returned 0 routes (should not happen with new prompt, but guard anyway)
      if (!Array.isArray(parsed.routes) || (parsed.routes as unknown[]).length === 0) {
        parsed.routes = [];
        parsed.message = parsed.message ?? `Authorized access confirmed. Route data may be limited for this compound class under policy controls. Institution: ${acInput.institution}.`;
      }
    }

    // ── Normalize every route to guarantee safe array fields ────────────────────
    const DEFAULT_SUPPORT = {
      support_level: "NO_EXTERNAL_SUPPORT",
      support_score_0_to_100: 0,
      support_basis: [] as string[],
      verified_references: [] as unknown[],
      evidence_notes: "No external support metadata available.",
      trust_label: "Unverified exploratory route",
    };

    // The default fallback when no SOP is present at all
    const MISSING_SOP = {
      sop_status: sopAllowed ? "AVAILABLE" : "RESTRICTED",
      title: "SOP Unavailable",
      summary: sopAllowed
        ? "No SOP data returned by the AI for this route."
        : "Full operational SOP requires elevated SOP access permission.",
      steps: [],
      route_level_equipment: [],
      general_requirements: null,
      basis_of_scaling: null,
      final_product_handling: null,
      final_characterisation_plan: [],
    };

    if (Array.isArray(parsed.routes)) {
      parsed.routes = (parsed.routes as Record<string, unknown>[]).map(r => {
        const existingSupport = r.support && typeof r.support === "object" ? r.support as Record<string, unknown> : {};
        const normalizedSupport = {
          ...DEFAULT_SUPPORT,
          ...existingSupport,
          support_basis: Array.isArray(existingSupport.support_basis) ? existingSupport.support_basis : [],
          verified_references: Array.isArray(existingSupport.verified_references) ? existingSupport.verified_references : [],
        };

        // Ensure detailed_sop always exists and has sop_status
        let detailed_sop = r.detailed_sop && typeof r.detailed_sop === "object"
          ? { ...(r.detailed_sop as Record<string, unknown>) }
          : MISSING_SOP;

        // If the AI returned sop_status: "RESTRICTED" but the user has SOP permission,
        // upgrade to AVAILABLE so the frontend renders steps normally.
        if (sopAllowed && detailed_sop.sop_status === "RESTRICTED") {
          detailed_sop.sop_status = "AVAILABLE";
          // If steps are empty, they'll render as an empty SOP (AI should have generated them)
        }

        if (!detailed_sop.sop_status) {
          detailed_sop.sop_status = sopAllowed ? "AVAILABLE" : "RESTRICTED";
        }
        if (!Array.isArray(detailed_sop.steps)) {
          detailed_sop.steps = [];
        }
        if (!Array.isArray(detailed_sop.final_characterisation_plan)) {
          detailed_sop.final_characterisation_plan = [];
        }

        return {
          ...r,
          route_id: r.route_id ?? `route_${Math.random().toString(36).slice(2, 8)}`,
          label: r.label ?? "Unnamed Route",
          origin_type: r.origin_type ?? "AI_PREDICTED",
          overall_score_0_to_100: typeof r.overall_score_0_to_100 === "number" ? r.overall_score_0_to_100 : 50,
          summary: r.summary ?? r.route_summary ?? "",
          starting_materials: Array.isArray(r.starting_materials) ? r.starting_materials : [],
          steps: Array.isArray(r.steps) ? r.steps : [],
          literature_references: Array.isArray(r.literature_references) ? r.literature_references : [],
          teaching_notes: Array.isArray(r.teaching_notes) ? r.teaching_notes : [],
          support: normalizedSupport,
          detailed_sop,
        };
      });
    } else {
      parsed.routes = [];
    }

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
