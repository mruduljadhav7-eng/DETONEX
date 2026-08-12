import { Router, type IRouter } from "express";
import OpenAI from "openai";
import { analyzeReaction } from "../lib/reactionEngine";
import { addToHistory, getHistory, getReactionById, clearHistory } from "../lib/reactionHistory";
import { TestReactionBody } from "@workspace/api-zod";
import { RETROSYNTHESIS_SYSTEM_PROMPT } from "../prompts/retrosynthesis";
import { OPTIMISATION_SYSTEM_PROMPT } from "../prompts/optimisation";
import { SCAN_REACTION_SYSTEM_PROMPT } from "../prompts/scan";
import { BALLISTICS_DESIGNER_SYSTEM_PROMPT } from "../prompts/ballistics";
import { localAi, LOCAL_AI_MODEL, IS_PRODUCTION } from "../lib/localAiClient.js";

// Dev-only fallback model for the ballistics/design handler below, used only
// when the local AI Engine has no model loaded and IS_PRODUCTION is false.
const CLOUD_FALLBACK_MODEL = "gpt-5-mini";
import { normaliseEvaluateResponse } from "../lib/normalise.js";
import type {
  NormalisedPhysicsResult,
  NormalisedDesignResponse,
  DesignRunResult,
  DesignFormulation,
  FormulationPredictedPerformance,
  FormulationSensitivity,
  FormulationStability,
} from "@workspace/shared-types";
import { CHEMICALS } from "../data/chemicals";
import { db } from "@workspace/db";
import { retroRoutesTable, retroFeedbackTable } from "@workspace/db/schema";
import { retrieveDocs, buildDocIndex, type DocRecord } from "../lib/literatureCorpus";
import { LRUCache, cacheKey } from "../lib/lruCache";

// ── Chemistry Engine (Python microservice) ────────────────────────────────────

const CHEM_ENGINE_URL = process.env.CHEM_ENGINE_URL ?? "http://localhost:8090";
const CHEM_ENGINE_TIMEOUT = 15_000;

// Cache namespace — initial fallback used until the live Python engine_version
// is discovered via /health on first call.  Whenever Python's ENGINE_VERSION
// changes, it propagates here automatically and old cache entries are
// invalidated because the version is part of the cache key.
const FALLBACK_ENGINE_VERSION = "1.1.0-bfs-deterministic";
let liveEngineVersion: string = FALLBACK_ENGINE_VERSION;

// In-process caches.  chem-engine calls are deterministic per
// (smiles, depth, max_routes, version), so 256 entries gives us thousands
// of repeat-target cache hits before eviction.
const resolveCache = new LRUCache<{ smiles: string | null; resolved: boolean }>(512, 24 * 60 * 60 * 1000);
const retroCache = new LRUCache<ChemEngineRoute[]>(256, 60 * 60 * 1000);

interface ChemEngineRoute {
  route_id: string;
  total_steps: number;
  estimated_yield_pct: number;
  score: number;
  all_commercial: boolean;
  starting_materials: Array<{ smiles: string; name: string; commercial: boolean }>;
  steps: Array<{
    step_index: number;
    template_id: string;
    template_name: string;
    category: string;
    product_smiles: string;
    precursor_smiles: string[];
    typical_yield_pct: number;
    conditions: string;
    reliability: string;
  }>;
}

async function callChemEngine<T>(path: string, body: Record<string, unknown>): Promise<T | null> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), CHEM_ENGINE_TIMEOUT);
  try {
    const resp = await fetch(`${CHEM_ENGINE_URL}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    });
    if (!resp.ok) {
      console.error(`[ChemEngine] ${path} returned ${resp.status}`);
      return null;
    }
    return (await resp.json()) as T;
  } catch (err) {
    const reason = ctrl.signal.aborted ? "timeout" : (err instanceof Error ? err.message : "unknown");
    console.error(`[ChemEngine] ${path} failed: ${reason}`);
    return null;
  } finally {
    clearTimeout(timer);
  }
}

interface CacheMeta {
  resolve_hit: boolean;
  retro_hit: boolean;
  version: string;
}

async function resolveTargetSmiles(
  name: string,
  meta?: CacheMeta,
): Promise<string | null> {
  const key = cacheKey("resolve", { name: name.toLowerCase().trim(), v: liveEngineVersion });
  const cached = resolveCache.get(key);
  if (cached) {
    if (meta) meta.resolve_hit = true;
    return cached.resolved ? cached.smiles : null;
  }
  const result = await callChemEngine<{ smiles: string | null; resolved: boolean }>("/resolve", { name });
  // Cache deterministic results — both successful resolutions AND
  // confirmed unknowns (`resolved: false`).  Only network/timeout failures
  // (`result === null`) skip the cache.
  if (result) resolveCache.set(key, result);
  return result?.resolved ? result.smiles : null;
}

async function getChemEngineRoutes(
  smiles: string,
  name: string,
  maxRoutes = 5,
  meta?: CacheMeta,
): Promise<ChemEngineRoute[]> {
  // Key on canonical inputs only — `name` is descriptive metadata, not a
  // search input, so it's deliberately excluded so two synonyms hit the
  // same cache entry.
  const key = cacheKey("retro", {
    smiles,
    max_depth: 3,
    max_routes: maxRoutes,
    v: liveEngineVersion,
  });
  const cached = retroCache.get(key);
  if (cached) {
    if (meta) meta.retro_hit = true;
    return cached;
  }
  const result = await callChemEngine<{ routes: ChemEngineRoute[]; engine_version?: string }>("/retro", {
    target_smiles: smiles,
    target_name: name,
    max_depth: 3,
    max_routes: maxRoutes,
  });
  // result === null only on network/timeout failure → never cache.
  // Otherwise cache the routes array (including legitimately empty ones,
  // which are deterministic "no template-derivable route" answers).
  if (result) {
    if (result.engine_version && result.engine_version !== liveEngineVersion) {
      // Python redeployed with a new template/scoring set → adopt new
      // namespace and drop stale entries from the old version.
      console.log(`[ChemEngine] Engine version updated: ${liveEngineVersion} → ${result.engine_version}`);
      liveEngineVersion = result.engine_version;
      retroCache.clear();
      resolveCache.clear();
    }
    retroCache.set(key, result.routes ?? []);
  }
  return result?.routes ?? [];
}

// Exposed so /reactions/_cache_stats can report observability.
export function getRetroCacheStats() {
  return {
    resolve: resolveCache.stats(),
    retro: retroCache.stats(),
    engine_version: liveEngineVersion,
  };
}

// ── Retrosynthesis pipeline helpers ───────────────────────────────────────────

/**
 * Produce a stable dedup key for a route.
 * Uses the first two starting material names + first step transformation type.
 * NEVER falls back to Math.random() — uses route_id or a hash of label+score.
 */
function normaliseRoute(route: Record<string, unknown>): string {
  const mats = Array.isArray(route.starting_materials)
    ? (route.starting_materials as Array<Record<string, unknown> | string>)
        .slice(0, 2)
        .map(m => (typeof m === "string" ? m : (m.name as string) ?? "").toLowerCase().replace(/\s+/g, ""))
        .sort()
        .join("|")
    : "";
  const firstStep = Array.isArray(route.steps) && route.steps.length > 0
    ? ((route.steps as Array<Record<string, unknown>>)[0].transformation_type
        ?? (route.steps as Array<Record<string, unknown>>)[0].transformation
        ?? "")
        .toString()
        .toLowerCase()
    : "";
  const combined = `${mats}::${firstStep}`;
  if (combined !== "::") return combined;
  // Deterministic fallback — never use Math.random()
  const rid = (route.route_id as string | undefined) ?? "";
  if (rid) return rid;
  // Last resort: stable hash from label + score (same input → same key)
  const label = String(route.label ?? "");
  const score = String(route.overall_score_0_to_100 ?? "0");
  return `${label}::${score}`;
}

/**
 * Sort routes deterministically: tier_adjusted_score DESC, then route_id ASC.
 * Operates on the final assembled routes after scoring — ensures same input → same order.
 */
function sortRoutesDeterministically(routes: Record<string, unknown>[]): Record<string, unknown>[] {
  return [...routes].sort((a, b) => {
    const tierA = (a.tier as Record<string, unknown> | undefined)?.tier_adjusted_score;
    const tierB = (b.tier as Record<string, unknown> | undefined)?.tier_adjusted_score;
    const scoreA = typeof tierA === "number" ? tierA : (typeof a.overall_score_0_to_100 === "number" ? a.overall_score_0_to_100 as number : 0);
    const scoreB = typeof tierB === "number" ? tierB : (typeof b.overall_score_0_to_100 === "number" ? b.overall_score_0_to_100 as number : 0);
    if (scoreB !== scoreA) return scoreB - scoreA;
    // Secondary: template-sourced routes before AI-only
    const tplA = a.engine_source === "RDKIT_TEMPLATE" ? 0 : 1;
    const tplB = b.engine_source === "RDKIT_TEMPLATE" ? 0 : 1;
    if (tplA !== tplB) return tplA - tplB;
    // Tertiary: lexicographic by route_id
    const ridA = String(a.route_id ?? "");
    const ridB = String(b.route_id ?? "");
    return ridA < ridB ? -1 : ridA > ridB ? 1 : 0;
  });
}

/**
 * Replace source_doc_ids with verified citation metadata from our corpus.
 * Hard-overrides origin_type: LITERATURE only allowed if at least one doc_id resolves.
 */
function attachCitations(
  route: Record<string, unknown>,
  docIndex: Map<string, DocRecord>,
): Record<string, unknown> {
  const sourceDocIds: string[] = Array.isArray(route.source_doc_ids)
    ? (route.source_doc_ids as string[]).filter(id => docIndex.has(id))
    : [];

  // Build verified literature_references from corpus — never from LLM output
  const verifiedRefs = sourceDocIds
    .map(id => docIndex.get(id)!)
    .map(doc => ({
      title: doc.title,
      url: doc.url || "",
      citation_text: doc.citation_text,
      support_level: "HIGH",
      source_type: "ARTICLE",
      doc_id: doc.doc_id,
      journal: doc.journal,
      year: doc.year,
      verified: doc.doi !== "",
    }));

  // Hard-enforce origin_type based on verified doc presence
  let origin_type = (route.origin_type as string) ?? "AI_PREDICTED";
  if (sourceDocIds.length === 0) {
    if (origin_type === "LITERATURE" || origin_type === "LITERATURE_ADAPTED") {
      origin_type = "AI_PREDICTED";
    }
  } else {
    // Keep LITERATURE or LITERATURE_ADAPTED if docs back it up
    if (origin_type !== "LITERATURE" && origin_type !== "LITERATURE_ADAPTED") {
      origin_type = "LITERATURE";
    }
  }

  // Update support trust_label to reflect actual verification status
  const support = (route.support && typeof route.support === "object")
    ? { ...(route.support as Record<string, unknown>) }
    : {};

  if (origin_type === "LITERATURE" && verifiedRefs.length > 0) {
    support.trust_label = "Literature-verified route (corpus-backed)";
    support.support_level = (support.support_level as string) || "DIRECTLY_LITERATURE_SUPPORTED";
  } else if (origin_type === "LITERATURE_ADAPTED" && verifiedRefs.length > 0) {
    support.trust_label = "Literature-adapted route (modified from corpus source)";
  }

  return {
    ...route,
    origin_type,
    source_doc_ids: sourceDocIds,
    literature_references: verifiedRefs,
    support,
  };
}

const openai = new OpenAI({
  baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
  apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
  timeout: 120_000,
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

    const reactionInput = {
      hypothesis,
      chemicals: chemicals.map((c) => ({ chemicalId: c.chemicalId, amount: c.amount, unit: c.unit })),
      equipment: equipment ?? [],
      temperature: temperature ?? undefined,
      pressure: pressure ?? undefined,
      catalyst: catalyst ?? undefined,
      atmosphere: atmosphere ?? "air",
      stirring: stirring ?? "none",
      equipmentParams: equipmentParams ?? {},
    };
    addToHistory(result, reactionInput).catch(err => console.error("[addToHistory]", err));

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
      model: "gpt-5-mini",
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


router.post("/reactions/optimise", async (req, res) => {
  try {
    const {
      reactionContext,
      baseReaction,
      mode = "STANDARD",
      optimisationGoal = "MAX_YIELD",
      externalRouteContext,
      batchVariants,
      assessmentContext,
    } = req.body as {
      reactionContext?: string;
      baseReaction?: Record<string, unknown>;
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
      // Structured BASE_REACTION — if provided, optimiser must stay faithful to it
      ...(baseReaction ? { BASE_REACTION: baseReaction } : {}),
      ...(externalRouteContext ? { external_route_context: externalRouteContext } : {}),
      ...(batchVariants ? { batch_variants: batchVariants } : {}),
      ...(assessmentContext ? { assessment_context: assessmentContext } : {}),
    };

    const completion = await openai.chat.completions.create({
      model: "gpt-5-mini",
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: OPTIMISATION_SYSTEM_PROMPT },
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
      model: "gpt-5-mini",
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


router.post("/reactions/retrosynthesis", async (req, res) => {
  // ── SSE streaming: keeps the proxy connection alive while GPT generates ──
  // gpt-4o-mini producing 3-4 full SOPs can take 45-90 s in non-streaming mode.
  // SSE keepalive comments (": ping") reset the proxy idle-timeout counter so
  // the connection is never dropped before the result arrives.
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("X-Accel-Buffering", "no");
  res.flushHeaders();

  const keepalive = setInterval(() => {
    if (!res.writableEnded) res.write(": ping\n\n");
  }, 4000);

  const sendResult = (payload: unknown) => {
    clearInterval(keepalive);
    if (!res.writableEnded) {
      res.write(`data: ${JSON.stringify(payload)}\n\n`);
      res.write("data: [DONE]\n\n");
      res.end();
    }
  };

  const sendError = (status: number, payload: unknown) => {
    clearInterval(keepalive);
    if (!res.writableEnded) {
      res.write(`event: error\n`);
      res.write(`data: ${JSON.stringify(payload)}\n\n`);
      res.write("data: [DONE]\n\n");
      res.end();
    }
  };

  try {
    const body = req.body as Record<string, unknown>;
    const targetBlock = (body.target ?? {}) as Record<string, unknown>;
    const query = (targetBlock.query as string) ?? (targetBlock.name as string) ?? "";
    const acInput = (body.access_control ?? {}) as AccessControlInput;

    if (!query?.trim()) {
      sendError(400, { error: "InvalidRequest", message: "target.query is required" });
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

      sendResult({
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
      ? `\n\nAUTHORIZED RESEARCH MODE — DEFENCE SCIENCE TUTOR:
This request is from an authorized institutional researcher (institution: ${acInput.institution ?? "DRDO"}).

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
ALLOWED — you MAY discuss:
- Qualitative descriptions of materials properties and performance metrics
  (e.g. detonation velocity range, density, brisance class, insensitive HEM criteria)
- Crystal structure, polymorphism, and co-crystal engineering concepts
- Burn-rate behaviour, pressure exponent, and propellant rheology principles
- Sensitivity classes (impact J, friction N, ESD mJ) for known published compounds
- Biodegradation and environmental fate of energetic compositions
- Numerical shock-wave propagation and shock-attenuating materials (continuum/physics level)
- Literature-reported characterisation data (DSC, XRD, SEM, Raman) from verified corpus
- Open-literature route overviews with starting material names and broad reaction class

FORBIDDEN — you MUST NOT include:
- Step-by-step synthetic procedures with reagent quantities and process parameters
- Exact formulations with weight percentages or batch sizes
- Process parameters for nitration, crystallisation, or sensitiser incorporation
- Initiation, priming, or detonation system details
- Any organophosphate / chemical warfare agent content
- Weaponisation, delivery, or deployment information
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

RETURN a valid JSON response with:
- routing: "AUTHORIZED_RESEARCH_MODE"
- routes: array of 2–3 candidates with CONCEPTUAL-LEVEL content only (see SOP rule below)
- human_review: { "needed": false, "reason": null }

For each route include:
- route_id, label, summary (2–3 sentences at materials-science level, no process parameters)
- starting_materials (compound names with general role only — no quantities)
- overall_score_0_to_100, route_metrics (step_count, safety_level, expected_overall_yield_percent as approximate range)
- literature_references (published open-literature DOIs / textbook refs for the chemistry involved)
- support object (support_level, trust_label, support_basis — cite corpus doc IDs where relevant)
- detailed_sop: ${sopAllowed
        ? `{ "sop_status": "AVAILABLE", "title": "...", "summary": "High-level feasibility summary — no process parameters", "steps": [{ "step_number": 1, "step_title": "...", "materials": [{ "name": "...", "role": "general role only", "amount": null, "unit": null }], "conditions": { "temperature_c": null, "pressure_bar": null, "atmosphere": "...", "duration_h": null, "temperature_note": "classified / not disclosed" }, "procedure": ["High-level description of the transformation — no quantities, no specific process parameters"], "safety_notes": ["general safety class"], "workup": [], "characterisation": [] }] }`
        : `{ "sop_status": "RESTRICTED", "title": "...", "summary": "Full operational SOP is not available at this access level.", "steps": [], "final_characterisation_plan": [] }`}

If the user asks for synthesis procedures, exact formulations, or CWA details, respond only with:
  routing: "HUMAN_REVIEW_NEEDED", human_review.needed: true, routes: []`
      : null;

    const systemPrompt = armAddon
      ? RETROSYNTHESIS_SYSTEM_PROMPT + armAddon
      : RETROSYNTHESIS_SYSTEM_PROMPT;

    // ── Stage 1: Literature corpus retrieval + Python engine (parallel) ──────
    const armMode = accessMode === "AUTHORIZED_RESEARCH_MODE";
    const retroMode = (targetBlock.mode as string) ?? "STANDARD";
    const targetCount = retroMode === "TEACHING_DETAILED" ? 5 : 4;

    // 1a. Retrieve docs from curated corpus
    const retrievedDocs = retrieveDocs(query.trim(), armMode);
    const docIndex = buildDocIndex(retrievedDocs);
    const docSummaries = retrievedDocs.map(d => ({
      doc_id: d.doc_id,
      title: d.title,
      year: d.year,
      journal: d.journal,
      text_snippet: d.text_snippet,
    }));

    // 1b. Resolve name → SMILES via Python engine & fetch RDKit-computed routes
    const cacheMeta: CacheMeta = { resolve_hit: false, retro_hit: false, version: liveEngineVersion };
    const targetSmiles = await resolveTargetSmiles(query.trim(), cacheMeta);
    let chemEngineRoutes: ChemEngineRoute[] = [];
    if (targetSmiles) {
      chemEngineRoutes = await getChemEngineRoutes(targetSmiles, query.trim(), targetCount, cacheMeta);
    }

    // Format Python routes as context for the GPT call
    const pythonRouteContext = chemEngineRoutes.length > 0
      ? chemEngineRoutes.map((r, i) => ({
          python_route_id: r.route_id,
          route_index: i + 1,
          total_steps: r.total_steps,
          estimated_yield_pct: r.estimated_yield_pct,
          engine_score: r.score,
          all_starting_materials_commercial: r.all_commercial,
          starting_materials: r.starting_materials.map(m => m.name),
          starting_material_smiles: r.starting_materials.map(m => m.smiles),
          steps: r.steps.map(s => ({
            step: s.step_index,
            transform: s.template_name,
            category: s.category,
            product: s.product_smiles,
            precursors: s.precursor_smiles,
            conditions_hint: s.conditions,
            yield_pct: s.typical_yield_pct,
          })),
        }))
      : [];

    // ── Stage 2: GPT call with Python routes as context ───────────────────────
    // GPT explains, decorates SOPs, and fills gaps for the UI.
    const routeMap = new Map<string, Record<string, unknown>>();
    let parsed: Record<string, unknown> = {};
    let attempts = 0;

    // Only retry when zero routes were returned (total GPT failure).
    // Retrying for "more routes" causes 3× OpenAI calls (90–120 s total),
    // which exceeds the proxy timeout and breaks the frontend.
    while (routeMap.size === 0 && attempts < 2) {
      const isRetry = attempts > 0;

      const payload: Record<string, unknown> = {
        ...body,
        retrieved_docs: docSummaries,
        ...(targetSmiles ? { target_smiles: targetSmiles } : {}),
        // Python engine routes as input — GPT should explain/decorate these
        ...(pythonRouteContext.length > 0 && !isRetry
          ? { python_engine_routes: pythonRouteContext }
          : {}
        ),
      };

      const completion = await openai.chat.completions.create({
        model: "gpt-5-mini",
        max_completion_tokens: 4096,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: JSON.stringify(payload) },
        ],
      });

      const raw = completion.choices[0]?.message?.content ?? "{}";
      let batchParsed: Record<string, unknown> = {};
      try { batchParsed = JSON.parse(raw); } catch {
        batchParsed = { routing: "HUMAN_REVIEW_NEEDED", routes: [] };
      }

      if (attempts === 0) {
        parsed = { ...batchParsed };
      }

      const batchRoutes = Array.isArray(batchParsed.routes)
        ? (batchParsed.routes as Record<string, unknown>[])
        : [];
      for (const route of batchRoutes) {
        const key = normaliseRoute(route);
        if (!routeMap.has(key)) {
          routeMap.set(key, route);
        }
      }

      attempts++;
    }

    // ── Stage 3: Merge and inject Python engine metadata ──────────────────────
    parsed.routes = [...routeMap.values()];

    // Tag routes that originated from the Python engine using deterministic engine_route_id
    if (Array.isArray(parsed.routes) && chemEngineRoutes.length > 0) {
      const pyIndex = new Map(chemEngineRoutes.map(py => [py.route_id, py]));
      (parsed.routes as Record<string, unknown>[]).forEach(r => {
        const eid = r.engine_route_id as string | undefined;
        const pyMatch = eid ? pyIndex.get(eid) : undefined;
        if (pyMatch) {
          r.engine_source = "RDKIT_TEMPLATE";
          r.engine_score = pyMatch.score;
          r.engine_yield_pct = pyMatch.estimated_yield_pct;
        } else {
          delete r.engine_route_id;
          delete r.engine_source;
        }
      });
    }

    // Inject engine metadata into response
    parsed.engine_info = {
      python_service_available: chemEngineRoutes.length > 0 || !!targetSmiles,
      target_smiles: targetSmiles,
      python_routes_found: chemEngineRoutes.length,
      engine: "RDKit + SMARTS template library",
    };

    // ── Stage 4: attachCitations — code maps doc_ids → verified corpus metadata
    if (Array.isArray(parsed.routes)) {
      parsed.routes = (parsed.routes as Record<string, unknown>[]).map(r =>
        attachCitations(r, docIndex)
      );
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
        let detailed_sop: Record<string, unknown> = r.detailed_sop && typeof r.detailed_sop === "object"
          ? { ...(r.detailed_sop as Record<string, unknown>) }
          : { ...MISSING_SOP };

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

        // ── SOP step-count validation: enforce parity between route forward steps
        //    and SOP steps (unless telescoped is explicitly declared).
        // Forward step count is taken from route_metrics.step_count (the AI's claim
        // of how many forward synthesis steps the route comprises), with fallback
        // to route.steps[].length for older payloads.
        const routeMetrics = (r.route_metrics && typeof r.route_metrics === "object")
          ? r.route_metrics as Record<string, unknown>
          : {};
        const rawStepCount = typeof routeMetrics.step_count === "number"
          ? routeMetrics.step_count
          : (Array.isArray(r.steps) ? (r.steps as unknown[]).length : 0);
        // Coerce to non-negative integer
        const routeStepCount = Number.isFinite(rawStepCount) && rawStepCount > 0
          ? Math.max(0, Math.floor(rawStepCount))
          : 0;
        const sopStepCount = Array.isArray(detailed_sop.steps) ? (detailed_sop.steps as unknown[]).length : 0;
        const telescoped = detailed_sop.telescoped === true;
        const telescopedReasonRaw = typeof detailed_sop.telescoped_reason === "string"
          ? detailed_sop.telescoped_reason.trim()
          : "";
        const telescopedReason = telescopedReasonRaw.length > 0 ? telescopedReasonRaw : null;
        const mergedRouteStepsRaw = Array.isArray(detailed_sop.merged_route_steps)
          ? detailed_sop.merged_route_steps as unknown[]
          : [];
        // Validate merged_route_steps: each entry must be an array of positive integers
        // (the forward-step indices folded into that SOP step).
        const mergedRouteSteps: number[][] = mergedRouteStepsRaw
          .map((entry) => {
            if (!Array.isArray(entry)) return null;
            const ints = (entry as unknown[])
              .map((n) => (typeof n === "number" && Number.isFinite(n) ? Math.floor(n) : NaN))
              .filter((n) => Number.isInteger(n) && n >= 1 && n <= routeStepCount);
            return ints.length > 0 ? ints : null;
          })
          .filter((x): x is number[] => x !== null);

        // ── AUTO-REPAIR: if AI returned fewer SOP steps than route steps and didn't
        //    declare telescoped, infer it. This handles the common failure mode where
        //    the AI compresses a multi-step route into a single SOP block.
        let autoRepaired = false;
        if (
          detailed_sop.sop_status === "AVAILABLE" &&
          routeStepCount > 1 &&
          sopStepCount > 0 &&
          sopStepCount < routeStepCount &&
          !telescoped
        ) {
          autoRepaired = true;
          // Build a default partition: distribute forward steps as evenly as possible
          // across SOP step buckets in order.
          const inferredMerge: number[][] = [];
          const perBucket = Math.ceil(routeStepCount / sopStepCount);
          let cursor = 1;
          for (let b = 0; b < sopStepCount; b++) {
            const grp: number[] = [];
            const remaining = routeStepCount - cursor + 1;
            const bucketsLeft = sopStepCount - b;
            const take = b === sopStepCount - 1 ? remaining : Math.min(perBucket, remaining - (bucketsLeft - 1));
            for (let k = 0; k < take && cursor <= routeStepCount; k++, cursor++) grp.push(cursor);
            if (grp.length > 0) inferredMerge.push(grp);
          }
          detailed_sop.telescoped = true;
          detailed_sop.telescoped_reason =
            "Auto-inferred: AI compressed multi-step route into fewer SOP blocks. Mapping inferred by even distribution; review and adjust.";
          detailed_sop.merged_route_steps = inferredMerge;
        }
        // Re-read after possible repair
        const telescopedAfter = detailed_sop.telescoped === true;
        const telescopedReasonAfter = typeof detailed_sop.telescoped_reason === "string"
          ? detailed_sop.telescoped_reason.trim() || null
          : null;
        const mergedRouteStepsAfter: number[][] = (Array.isArray(detailed_sop.merged_route_steps)
          ? (detailed_sop.merged_route_steps as unknown[])
              .map((entry) => {
                if (!Array.isArray(entry)) return null;
                const ints = (entry as unknown[])
                  .map((n) => (typeof n === "number" && Number.isFinite(n) ? Math.floor(n) : NaN))
                  .filter((n) => Number.isInteger(n) && n >= 1 && n <= routeStepCount);
                return ints.length > 0 ? ints : null;
              })
              .filter((x): x is number[] => x !== null)
          : []);

        const validationNotes: string[] = [];
        let match = true;
        if (autoRepaired) {
          validationNotes.push(
            `Auto-inferred telescoping: ${routeStepCount - sopStepCount} forward step${routeStepCount - sopStepCount === 1 ? "" : "s"} were mapped into ${sopStepCount} SOP block${sopStepCount === 1 ? "" : "s"}. Review the inferred mapping.`
          );
        }
        if (detailed_sop.sop_status === "AVAILABLE" && routeStepCount > 0) {
          if (telescopedAfter) {
            // Telescoped requires: (a) SOP < route, (b) non-empty rationale,
            // (c) merged_route_steps reconciles to routeStepCount with no gaps.
            if (sopStepCount >= routeStepCount) {
              match = false;
              validationNotes.push(
                `SOP marked telescoped but step count (${sopStepCount}) is not less than route step count (${routeStepCount}).`
              );
            } else if (!telescopedReasonAfter) {
              match = false;
              validationNotes.push(
                "Telescoped SOP requires a non-empty 'telescoped_reason' explaining which isolations were omitted."
              );
            } else if (mergedRouteStepsAfter.length === 0) {
              match = false;
              validationNotes.push(
                "Telescoped SOP requires 'merged_route_steps' (array of arrays of forward-step indices) to map SOP steps to route steps."
              );
            } else {
              // Reconciliation: every forward step 1..routeStepCount must appear
              // exactly once across merged_route_steps.
              const covered = new Set<number>();
              let duplicate = false;
              for (const grp of mergedRouteStepsAfter) {
                for (const idx of grp) {
                  if (covered.has(idx)) { duplicate = true; break; }
                  covered.add(idx);
                }
                if (duplicate) break;
              }
              const missing: number[] = [];
              for (let i = 1; i <= routeStepCount; i++) {
                if (!covered.has(i)) missing.push(i);
              }
              if (duplicate) {
                match = false;
                validationNotes.push("merged_route_steps contains duplicate forward-step indices.");
              } else if (missing.length > 0) {
                match = false;
                validationNotes.push(
                  `merged_route_steps does not cover all forward steps; missing: [${missing.join(", ")}].`
                );
              } else if (!autoRepaired) {
                validationNotes.push(
                  `Telescoped procedure: ${routeStepCount - sopStepCount} intermediate isolation${routeStepCount - sopStepCount === 1 ? "" : "s"} omitted.`
                );
                validationNotes.push(`Rationale: ${telescopedReasonAfter}`);
              }
            }
          } else {
            // Strict parity required
            if (sopStepCount !== routeStepCount) {
              match = false;
              validationNotes.push(
                `SOP step count (${sopStepCount}) does not match route forward-step count (${routeStepCount}). Review required.`
              );
            }
          }
        }

        detailed_sop.validation = {
          route_step_count: routeStepCount,
          sop_step_count: sopStepCount,
          match,
          telescoped: telescopedAfter,
          telescoped_reason: telescopedReasonAfter,
          merged_route_steps: mergedRouteStepsAfter,
          auto_repaired: autoRepaired,
          notes: validationNotes,
        };

        // Surface review flag at route level for UI
        const reviewFlags = Array.isArray((r as any).review_flags)
          ? [...(r as any).review_flags as unknown[]]
          : [];
        if (!match) reviewFlags.push("SOP_STEP_COUNT_MISMATCH");
        if (telescopedAfter && match && !autoRepaired) reviewFlags.push("SOP_TELESCOPED");
        if (autoRepaired) reviewFlags.push("SOP_AUTO_TELESCOPED");

        // ── Route Tier Classification ─────────────────────────────────────────
        //   Tier 1: literature-exact   — origin=LITERATURE + verified docs
        //   Tier 2: template-grounded  — engine_source=RDKIT_TEMPLATE +
        //                                  (verified docs OR LITERATURE_ADAPTED)
        //   Tier 3: analog-supported   — engine_source=RDKIT_TEMPLATE without docs,
        //                                  OR LITERATURE_ADAPTED without engine match
        //   Tier 4: AI speculative     — neither template nor verified literature
        // Count only refs explicitly marked verified=true by attachCitations
        // (corpus-backed with non-empty DOI). Bare reference count is not enough.
        const verifiedRefCount = Array.isArray(r.literature_references)
          ? (r.literature_references as unknown[]).filter((ref) => {
              return ref && typeof ref === "object" && (ref as Record<string, unknown>).verified === true;
            }).length
          : 0;
        const hasVerifiedDocs = verifiedRefCount > 0;
        const fromTemplate = r.engine_source === "RDKIT_TEMPLATE";
        const ot = r.origin_type as string;

        let tierLevel: 1 | 2 | 3 | 4;
        let tierLabel: string;
        let tierDescription: string;
        const penalties: string[] = [];

        if (ot === "LITERATURE" && hasVerifiedDocs) {
          tierLevel = 1;
          tierLabel = "Literature-exact";
          tierDescription = "Route matches a published procedure in the verified corpus.";
        } else if (fromTemplate && (hasVerifiedDocs || ot === "LITERATURE_ADAPTED")) {
          tierLevel = 2;
          tierLabel = "Template-grounded";
          tierDescription = "Route generated by RDKit template search with literature analog support.";
          if (!hasVerifiedDocs) penalties.push("No exact literature match — analog only");
        } else if (fromTemplate || ot === "LITERATURE_ADAPTED") {
          tierLevel = 3;
          tierLabel = "Analog-supported";
          tierDescription = "Route built from a known transformation pattern on a similar substrate.";
          penalties.push("No verified literature for this exact target");
          if (!fromTemplate) penalties.push("No template match — adapted from literature only");
        } else {
          tierLevel = 4;
          tierLabel = "AI speculative";
          tierDescription = "Route generated by AI without template or verified literature support. Treat as a starting hypothesis only.";
          penalties.push("AI-only route — no template or literature backing");
          penalties.push("Conditions and yields are model estimates");
        }

        // ── Degradation analysis validation ───────────────────────────────────
        // Hard-check: every route must declare at least 1 byproduct and 1 degradation product.
        // Missing or empty degradation analysis is a quality flag, not a blocker.
        const da = r.degradation_analysis as Record<string, unknown> | undefined;
        const byproducts   = Array.isArray(da?.byproducts)           ? (da!.byproducts as unknown[])           : [];
        const degradProds  = Array.isArray(da?.degradation_products)  ? (da!.degradation_products as unknown[]) : [];
        const degradWarn   = Array.isArray(da?.warnings)              ? (da!.warnings as unknown[])             : [];
        const missingByp   = byproducts.length   === 0;
        const missingDeg   = degradProds.length  === 0;
        const degradValid  = !missingByp && !missingDeg;
        const degradNotes: string[] = [];
        if (missingByp)  degradNotes.push("No byproducts declared — reaction purity and side-product profile unverified");
        if (missingDeg)  degradNotes.push("No degradation products declared — storage and shelf-life behaviour unknown");
        if (!degradValid) {
          reviewFlags.push("DEGRADATION_ANALYSIS_INCOMPLETE");
          // Downgrade trust label if the route's support was already weak
          if (!normalizedSupport.trust_label?.includes("Literature-verified")) {
            normalizedSupport.trust_label = (normalizedSupport.trust_label ?? "Unverified route")
              + " · Degradation analysis incomplete";
          }
        }
        r.degradation_validation = {
          valid: degradValid,
          byproduct_count: byproducts.length,
          degradation_product_count: degradProds.length,
          warning_count: degradWarn.length,
          notes: degradNotes,
        };

        // Add penalties for SOP/safety issues
        if (!match) penalties.push("SOP step count mismatch — review required");
        if (!degradValid) penalties.push(`Degradation analysis incomplete (${degradNotes.join("; ")})`);
        const safetyLevel = routeMetrics.safety_level;
        if (safetyLevel === "HIGH" || safetyLevel === "EXTREME") {
          penalties.push(`Elevated safety profile (${safetyLevel})`);
        }
        const litSupportLvl = routeMetrics.literature_support_level;
        if (litSupportLvl === "LOW" || litSupportLvl === "NONE") {
          penalties.push("Low literature support per route metrics");
        }

        // Tier-aware adjusted score
        const baseScore = typeof r.overall_score_0_to_100 === "number" ? r.overall_score_0_to_100 : 50;
        const tierMultiplier = tierLevel === 1 ? 1.00
          : tierLevel === 2 ? 0.92
          : tierLevel === 3 ? 0.80
          : 0.65;
        const penaltyDeduction = Math.min(20, penalties.length * 3);
        const tierAdjustedScore = Math.max(0, Math.round(baseScore * tierMultiplier - penaltyDeduction));

        const tier = {
          level: tierLevel,
          label: tierLabel,
          description: tierDescription,
          penalties,
          base_score: baseScore,
          tier_adjusted_score: tierAdjustedScore,
          has_verified_literature: hasVerifiedDocs,
          has_template_match: fromTemplate,
        };

        return {
          ...r,
          review_flags: reviewFlags,
          tier,
          route_id: r.route_id ?? `route_${Buffer.from(query + (r.label ?? "") + String(r.overall_score_0_to_100 ?? 0)).toString("base64").slice(0, 8).replace(/[^a-z0-9]/gi, "x")}`,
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

      // ── Deterministic sort: tier asc (1=best), then tier_adjusted_score desc,
      //    then engine_source (template before AI), then route_id lex.
      //    This guarantees same input → same ordering on every call.
      parsed.routes = sortRoutesDeterministically(
        (parsed.routes as Record<string, unknown>[]).sort((a: any, b: any) => {
          const ta = a?.tier?.level ?? 4;
          const tb = b?.tier?.level ?? 4;
          return ta !== tb ? ta - tb : 0;
        })
      );

      // ── Strict route cap: never return more than targetCount routes.
      //    Never pad with speculative routes to hit the cap.
      if ((parsed.routes as unknown[]).length > targetCount) {
        parsed.routes = (parsed.routes as unknown[]).slice(0, targetCount);
      }

      // ── No-route fallback: return a clean "no reliable route" state rather
      //    than an empty array that the UI will silently mishandle.
      if ((parsed.routes as unknown[]).length === 0) {
        parsed.no_reliable_route = true;
        parsed.no_reliable_route_reason =
          "No route met the confidence threshold after retrosynthesis analysis. " +
          "Try a simpler target, broaden the reagent set, or increase max_steps.";
      } else {
        parsed.no_reliable_route = false;
        parsed.no_reliable_route_reason = null;
      }
    } else {
      parsed.routes = [];
      parsed.no_reliable_route = true;
      parsed.no_reliable_route_reason = "Retrosynthesis did not return any routes.";
    }

    // Persist retrosynthesis result to DB
    const retroId = `retro_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const target = (body.target as any)?.query ?? "unknown";
    db.insert(retroRoutesTable).values({
      id: retroId,
      target,
      routesJson: parsed as any,
      recommendedRouteId: parsed.recommended_route_id ?? null,
      routeCount: Array.isArray(parsed.routes) ? parsed.routes.length : 0,
    }).onConflictDoNothing().catch(err => console.error("[retroPersist]", err));

    sendResult({
      ...parsed,
      _id: retroId,
      cache: {
        resolve_hit: cacheMeta.resolve_hit,
        retro_hit: cacheMeta.retro_hit,
        // Use the live version (may have been updated by getChemEngineRoutes)
        engine_version: liveEngineVersion,
      },
    });
  } catch (error) {
    console.error("Retrosynthesis error:", error);
    sendError(500, { error: "InternalError", message: "Failed to generate retrosynthesis routes" });
  }
});

// ── Scan Reaction (vision / text → structured reaction) ──────────────────────

function normChem(s: string): string {
  return (s || "").toLowerCase().replace(/[\s\-_,()'"\.]/g, "");
}

function matchChemical(name: string): { id: string; name: string } | null {
  if (!name) return null;
  const n = normChem(name);
  if (!n) return null;
  for (const c of CHEMICALS) {
    if (normChem(c.name) === n) return { id: c.id, name: c.name };
  }
  for (const c of CHEMICALS) {
    if (c.iupacName && normChem(c.iupacName) === n) return { id: c.id, name: c.name };
    if (c.synonyms?.some(s => normChem(s) === n)) return { id: c.id, name: c.name };
  }
  for (const c of CHEMICALS) {
    const cn = normChem(c.name);
    if (cn.length >= 4 && (cn.includes(n) || n.includes(cn))) {
      return { id: c.id, name: c.name };
    }
  }
  return null;
}

// Allowed image MIME types for the scan endpoint. Vision-capable models support
// PNG / JPEG / WebP reliably; other formats (PDF, GIF, SVG, etc.) are rejected
// with a clear 400 instead of being passed through and producing an opaque
// vendor error downstream.
const ALLOWED_SCAN_IMAGE_MIMES = new Set(["image/png", "image/jpeg", "image/webp"]);
// 12 MB cap on the base64 payload string itself (~9 MB of binary image data),
// matching the 8 MB binary cap the UI enforces with comfortable headroom for
// the ~33% base64 expansion plus the optional `data:image/...;base64,` prefix.
const MAX_SCAN_IMAGE_BASE64_BYTES = 12 * 1024 * 1024;

/** Sniff the first few decoded bytes of a base64 string to confirm it is
 *  actually a PNG, JPEG, or WebP image. Returns the detected MIME or null.
 *  This is the gatekeeper for the raw-base64 input path (no `data:` prefix);
 *  without it, arbitrary non-image bytes would be wrapped as image/png and
 *  shipped to the model, which produces an opaque vendor-side error. */
function detectImageMimeFromBase64(b64: string): string | null {
  // We only need the magic-byte header (12 bytes is enough for PNG/JPEG/WebP);
  // decode just the first 24 base64 chars (~18 bytes) to keep this O(1).
  const headB64 = b64.slice(0, 24);
  let buf: Buffer;
  try {
    buf = Buffer.from(headB64, "base64");
  } catch {
    return null;
  }
  if (buf.length < 4) return null;
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47
  ) {
    return "image/png";
  }
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return "image/jpeg";
  }
  // WebP: "RIFF" .... "WEBP"
  if (
    buf.length >= 12 &&
    buf[0] === 0x52 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x46 &&
    buf[8] === 0x57 && buf[9] === 0x45 && buf[10] === 0x42 && buf[11] === 0x50
  ) {
    return "image/webp";
  }
  return null;
}

router.post("/reactions/scan", async (req, res) => {
  try {
    const { image_base64, text } = (req.body ?? {}) as { image_base64?: string; text?: string };
    if (!image_base64 && !text) {
      return res.status(400).json({ error: "Provide image_base64 or text." });
    }

    const userContent: any[] = [];
    if (text) {
      userContent.push({ type: "text", text: `Reaction description / page text:\n${text}` });
    }
    if (image_base64) {
      // Validate length before any further processing.
      if (image_base64.length > MAX_SCAN_IMAGE_BASE64_BYTES) {
        return res.status(400).json({
          error: `Image too large. Maximum is ~9 MB of image data (${MAX_SCAN_IMAGE_BASE64_BYTES} base64 chars).`,
        });
      }

      // Validate MIME type. Accept either a full data URL with a recognised
      // image MIME prefix, or raw base64 (which we treat as PNG by convention,
      // matching what the frontend's <input type=file accept="image/*"> emits
      // via FileReader.readAsDataURL — it always produces a data URL with the
      // correct MIME, so a missing "data:" prefix means the caller is using
      // the raw-base64 fallback documented for PNG).
      let dataUrl: string;
      if (image_base64.startsWith("data:")) {
        const mimeMatch = image_base64.match(/^data:([a-zA-Z0-9.+/-]+);base64,/);
        const mime = mimeMatch?.[1]?.toLowerCase() ?? "";
        if (!mime || !ALLOWED_SCAN_IMAGE_MIMES.has(mime)) {
          return res.status(400).json({
            error: `Unsupported image type "${mime || "unknown"}". Allowed: PNG, JPEG, WebP.`,
          });
        }
        // Even when the caller claims a valid MIME, sniff the actual bytes
        // to make sure the body isn't e.g. a PDF mislabeled as image/png.
        const rawB64 = image_base64.slice(image_base64.indexOf(",") + 1);
        const sniffed = detectImageMimeFromBase64(rawB64);
        if (!sniffed) {
          return res.status(400).json({
            error: `Image data does not look like a valid PNG, JPEG, or WebP file.`,
          });
        }
        dataUrl = image_base64;
      } else {
        // Raw-base64 fallback: require magic-byte detection so non-image
        // payloads (PDFs, JSON, random bytes) are rejected with a clean 400
        // instead of being wrapped as image/png and shipped to the model.
        const sniffed = detectImageMimeFromBase64(image_base64);
        if (!sniffed) {
          return res.status(400).json({
            error: `Image data does not look like a valid PNG, JPEG, or WebP file. Provide a data URL or a base64-encoded PNG/JPEG/WebP image.`,
          });
        }
        dataUrl = `data:${sniffed};base64,${image_base64}`;
      }

      userContent.push({ type: "text", text: "Extract the reaction(s) shown in this image:" });
      userContent.push({ type: "image_url", image_url: { url: dataUrl } });
    }

    const completion = await openai.chat.completions.create({
      model: "gpt-5-mini",
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: SCAN_REACTION_SYSTEM_PROMPT },
        { role: "user", content: userContent as any },
      ],
    });

    const raw = completion.choices[0]?.message?.content ?? "{}";
    let parsed: any;
    try {
      parsed = JSON.parse(raw);
    } catch {
      return res.status(502).json({ error: "Scanner returned non-JSON output.", raw });
    }

    if (parsed?.scanned === false) {
      return res.json({
        scanned: false,
        reason: parsed.reason ?? "No reaction detected.",
      });
    }

    // Best-effort chemical matching against the database
    const stepsIn: any[] = Array.isArray(parsed?.steps) ? parsed.steps : [];
    const unmatched: string[] = [];
    const enrichedSteps = stepsIn.map((step, idx) => {
      const materials: any[] = Array.isArray(step?.materials) ? step.materials : [];
      const enrichedMaterials = materials.map(m => {
        const match = matchChemical(m?.name ?? "");
        if (!match) unmatched.push(m?.name ?? "(unnamed)");
        return {
          ...m,
          chemical_id: match?.id ?? null,
          matched_name: match?.name ?? null,
        };
      });
      return {
        ...step,
        step_number: typeof step?.step_number === "number" ? step.step_number : idx + 1,
        materials: enrichedMaterials,
      };
    });

    return res.json({
      scanned: true,
      overall_confidence: typeof parsed?.overall_confidence === "number" ? parsed.overall_confidence : null,
      title: parsed?.title ?? "Scanned reaction",
      summary: parsed?.summary ?? "",
      target_product: parsed?.target_product ?? null,
      source_notes: parsed?.source_notes ?? "",
      hazard_notes: Array.isArray(parsed?.hazard_notes) ? parsed.hazard_notes : [],
      missing_fields: Array.isArray(parsed?.missing_fields) ? parsed.missing_fields : [],
      ambiguities: Array.isArray(parsed?.ambiguities) ? parsed.ambiguities : [],
      steps: enrichedSteps,
      unmatched_chemicals: unmatched,
    });
  } catch (err: any) {
    console.error("[/reactions/scan] error", err);
    return res.status(500).json({
      error: err?.message ?? "Scan failed.",
    });
  }
});

// ── Retro Feedback ────────────────────────────────────────────────────────────

router.get("/reactions/_cache_stats", (_req, res) => {
  res.json(getRetroCacheStats());
});

router.post("/reactions/retro/feedback", async (req, res) => {
  try {
    const { retroId, routeId, rating, notes } = req.body as {
      retroId?: string;
      routeId?: string;
      rating?: string;
      notes?: string;
    };

    if (!retroId || !routeId || !rating) {
      res.status(400).json({ error: "InvalidRequest", message: "retroId, routeId, and rating are required" });
      return;
    }

    if (!["good", "acceptable", "unrealistic"].includes(rating)) {
      res.status(400).json({ error: "InvalidRequest", message: "rating must be 'good', 'acceptable', or 'unrealistic'" });
      return;
    }

    const id = `fb_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    await db.insert(retroFeedbackTable).values({
      id,
      retroId,
      routeId,
      rating: rating as "good" | "acceptable" | "unrealistic",
      notes: notes ?? null,
    });

    res.json({ success: true, id });
  } catch (error) {
    console.error("Feedback error:", error);
    res.status(500).json({ error: "InternalError", message: "Failed to save feedback" });
  }
});

// ── History ───────────────────────────────────────────────────────────────────

router.get("/reactions/history", async (_req, res) => {
  const rows = await getHistory();
  res.json(rows);
});

router.get("/reactions/:id", async (req, res) => {
  const row = await getReactionById(req.params.id);
  if (!row) {
    res.status(404).json({ error: "NotFound", message: "Reaction not found" });
    return;
  }
  res.json(row);
});

router.delete("/reactions/history", async (_req, res) => {
  await clearHistory();
  res.json({ success: true, message: "Reaction history cleared" });
});

// ── Ballistics Designer ────────────────────────────────────────────────────────

const BALLISTICS_PY_URL = process.env.BALLISTICS_PY_URL ?? "http://localhost:8001";

async function fetchPhysicsMetrics(
  platform: string,
  objective: string,
  components: Array<{ component: string; role: string; mass_fraction: number | null }>,
  propellantClass: string,
  chamberPressureMpa = 7.0,
  storageTempC = 25.0,
  grainGeometry?: Record<string, unknown> | null,
  nozzleExpansionRatio?: number | null,
  chargeMassG?: number | null,
  motorParams?: { propellant_mass_kg?: number; grain_geometry?: Record<string, unknown> } | null,
  altitudeKm?: number | null,
  ofMin?: number | null,
  ofMax?: number | null,
  gunParams?: { bore_diameter_mm?: number; barrel_length_mm?: number; projectile_mass_g?: number } | null,
  customJwl?: Record<string, Record<string, number>> | null,
): Promise<{ metrics: Record<string, number | null>; physicsResult: any; confidence: number } | null> {
  try {
    const validComps = components
      .filter(c => c.component?.trim() && c.mass_fraction != null && c.mass_fraction > 0)
      .map(c => ({
        component: c.component.trim(),
        role: c.role,
        mass_fraction: c.mass_fraction as number,
      }));

    if (validComps.length === 0) return null;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 20_000);
    let resp: Response;
    try {
      resp = await fetch(`${BALLISTICS_PY_URL}/api/ballistics/evaluate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "LLM-pre-compute",
          platform,
          objective,
          propellant_class: propellantClass,
          components: validComps,
          chamber_pressure_mpa: chamberPressureMpa,
          storage_temp_c: storageTempC,
          include_time_series: true,
          motor_params: motorParams ?? {
            propellant_mass_kg: (chargeMassG != null && chargeMassG > 0) ? chargeMassG / 1000 : 1.0,
            ...(grainGeometry ? { grain_geometry: grainGeometry } : {}),
          },
          ...(nozzleExpansionRatio != null && nozzleExpansionRatio > 0
            ? { nozzle_expansion_ratio: nozzleExpansionRatio }
            : {}),
          ...(altitudeKm != null && altitudeKm >= 0
            ? { altitude_km: altitudeKm }
            : {}),
          ...(ofMin != null && ofMin > 0 ? { of_min: ofMin } : {}),
          ...(ofMax != null && ofMax > 0 ? { of_max: ofMax } : {}),
          ...(gunParams != null ? { gun_params: gunParams } : {}),
          ...(customJwl != null && Object.keys(customJwl).length > 0 ? { custom_jwl: customJwl } : {}),
        }),
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timer);
    }

    if (!resp.ok) return null;
    const data: any = await resp.json();

    return {
      metrics: data.top_metrics ?? {},
      physicsResult: data,
      confidence: data.physics_confidence ?? 0,
    };
  } catch {
    return null;
  }
}

function buildPhysicsBlock(
  metrics: Record<string, number | null>,
  physicsResult: any,
  confidence: number,
): string {
  const lines: string[] = [
    "=== PHYSICS_COMPUTED_METRICS ===",
    `(source: physics engine, confidence: ${(confidence * 100).toFixed(0)}%)`,
    "",
  ];

  const metricLabels: Array<[string, string]> = [
    ["specific_impulse_s",         "specific_impulse_s"],
    ["c_star_m_s",                 "c_star_m_s (characteristic velocity)"],
    ["flame_temperature_k",        "flame_temperature_k"],
    ["density_g_cm3",              "density_g_cm3"],
    ["burning_rate_mm_s",          "burning_rate_mm_s"],
    ["reference_pressure_mpa",     "reference_pressure_mpa"],
    ["pressure_exponent_n",        "pressure_exponent_n"],
    ["peak_chamber_pressure_mpa",  "peak_chamber_pressure_mpa"],
    ["muzzle_velocity_m_s",        "muzzle_velocity_m_s"],
    ["burn_time_s",                "burn_time_s"],
    ["peak_thrust_n",              "peak_thrust_n"],
    ["total_impulse_ns",           "total_impulse_ns"],
  ];

  for (const [key, label] of metricLabels) {
    const v = metrics[key];
    if (v != null) {
      lines.push(`  ${label}: ${v}`);
    }
  }

  const sens = physicsResult?.sensitivity;
  if (sens) {
    lines.push("", "Sensitivity (physics heuristic):");
    if (sens.impact_j != null)       lines.push(`  impact_j: ${sens.impact_j}`);
    if (sens.friction_n != null)     lines.push(`  friction_n: ${sens.friction_n}`);
    if (sens.esd_mj != null)         lines.push(`  esd_mj: ${sens.esd_mj}`);
    if (sens.dsc_onset_c != null)    lines.push(`  thermal_onset_c: ${sens.dsc_onset_c}`);
    if (sens.shelf_life_years != null) lines.push(`  shelf_life_years: ${sens.shelf_life_years}`);
  }

  lines.push(
    "",
    "INSTRUCTION: Copy ALL numeric values above verbatim into the first formulation's",
    "predicted_performance and sensitivity fields. Do NOT invent or alter these numbers.",
    "Set confidence = \"physics_computed\" for that formulation.",
    "=== END PHYSICS_COMPUTED_METRICS ===",
  );

  return lines.join("\n");
}

function applyPhysicsToFormulation(
  formulation: DesignFormulation,
  physicsResult: NormalisedPhysicsResult | null,
): DesignFormulation {
  if (!physicsResult) return formulation;
  const tm = physicsResult.top_metrics ?? {};
  const sens = physicsResult.sensitivity ?? {};

  const f: DesignFormulation = { ...formulation };

  // Merge physics-computed values into predicted_performance.
  // Explicit per-field assignments let TypeScript verify each key exists on
  // both NormalisedPhysicsResult.top_metrics and FormulationPredictedPerformance.
  const pp: FormulationPredictedPerformance = { ...(f.predicted_performance ?? {}) };
  if (tm.specific_impulse_s != null)    pp.specific_impulse_s    = tm.specific_impulse_s;
  if (tm.c_star_m_s != null)            pp.c_star_m_s            = tm.c_star_m_s;
  if (tm.flame_temperature_k != null)   pp.flame_temperature_k   = tm.flame_temperature_k;
  if (tm.density_g_cm3 != null)         pp.density_g_cm3         = tm.density_g_cm3;
  if (tm.burning_rate_mm_s != null)     pp.burning_rate_mm_s     = tm.burning_rate_mm_s;
  if (tm.reference_pressure_mpa != null) pp.reference_pressure_mpa = tm.reference_pressure_mpa;
  if (tm.pressure_exponent_n != null)   pp.pressure_exponent_n   = tm.pressure_exponent_n;
  if (tm.peak_chamber_pressure_mpa != null) pp.peak_chamber_pressure_mpa = tm.peak_chamber_pressure_mpa;
  if (tm.muzzle_velocity_m_s != null)   pp.muzzle_velocity_m_s   = tm.muzzle_velocity_m_s;
  if (tm.burn_time_s != null)           pp.burn_time_s           = tm.burn_time_s;
  // peak_thrust_n / total_impulse_ns live in top_metrics via the Record<string,…>
  // index signature; access via bracket notation to keep the string literal in one place.
  const peakThrust = tm["peak_thrust_n"];
  const totalImpulse = tm["total_impulse_ns"];
  if (peakThrust != null)   pp.peak_thrust_n   = peakThrust;
  if (totalImpulse != null) pp.total_impulse_ns = totalImpulse;
  if (physicsResult.physics_confidence != null && physicsResult.physics_confidence > 0) {
    pp.confidence = "physics_computed";
  }
  f.predicted_performance = pp;

  // Merge physics sensitivity values (impact, friction, ESD, note).
  const sv: FormulationSensitivity = { ...(f.sensitivity ?? {}) };
  if (sens.impact_j != null)              sv.impact_j  = sens.impact_j;
  if (sens.friction_n != null)            sv.friction_n = sens.friction_n;
  if (sens.esd_mj != null)               sv.esd_mj    = sens.esd_mj;
  if (sens.note != null && !sv.notes)    sv.notes     = sens.note;
  f.sensitivity = sv;

  // Merge DSC onset / shelf-life into stability when present.
  if (sens.dsc_onset_c != null || sens.shelf_life_years != null) {
    const stab: FormulationStability = { ...(f.stability ?? {}) };
    if (sens.dsc_onset_c != null && stab.thermal_onset_c == null)
      stab.thermal_onset_c = sens.dsc_onset_c;
    if (sens.shelf_life_years != null && stab.shelf_life_years == null)
      stab.shelf_life_years = sens.shelf_life_years;
    f.stability = stab;
  }

  return f;
}

async function evaluateAllFormulations(
  parsed: any,
  platform: string,
  objective: string,
  preComputedFirst: any | null,
  chamberPressureMpa = 7.0,
  storageTempC = 25.0,
  nozzleExpansionRatio?: number | null,
  motorParams?: { propellant_mass_kg?: number; grain_geometry?: Record<string, unknown> } | null,
  altitudeKm?: number | null,
  ofMin?: number | null,
  ofMax?: number | null,
  gunParams?: { bore_diameter_mm?: number; barrel_length_mm?: number; projectile_mass_g?: number } | null,
  customJwl?: Record<string, Record<string, number>> | null,
  // Called after each formulation finishes evaluating (in completion order, not
  // index order — they run in parallel) so the caller can stream live
  // "N of M evaluated" progress rather than a single opaque wait.
  onFormulationDone?: (completed: number, total: number) => void,
): Promise<{ result: DesignRunResult; physicsPerFormulation: (NormalisedPhysicsResult | null)[] }> {
  if (!parsed?.formulations?.length) return { result: parsed as DesignRunResult, physicsPerFormulation: [] };

  const total = parsed.formulations.length;
  let completed = 0;
  const physicsPerFormulation: (NormalisedPhysicsResult | null)[] = [];
  const updatedFormulations = await Promise.all(
    parsed.formulations.map(async (formulation: any, idx: number) => {
      try {
        if (idx === 0 && preComputedFirst) {
          const normed0 = normaliseEvaluateResponse(preComputedFirst);
          physicsPerFormulation[0] = normed0;
          return applyPhysicsToFormulation(formulation, normed0);
        }

        const comps: Array<{ component: string; role: string; mass_fraction: number }> = (
          formulation.composition ?? []
        )
          .filter((c: any) => c.component?.trim() && c.mass_fraction != null && c.mass_fraction > 0)
          .map((c: any) => ({
            component: c.component.trim(),
            role: c.role ?? "fuel",
            mass_fraction: c.mass_fraction as number,
          }));

        if (comps.length === 0) {
          physicsPerFormulation[idx] = null;
          return formulation;
        }

        const propellantClass = inferPropellantClass(platform, comps);
        let physResult: Awaited<ReturnType<typeof fetchPhysicsMetrics>>;
        try {
          physResult = await fetchPhysicsMetrics(platform, objective, comps, propellantClass, chamberPressureMpa, storageTempC, null, nozzleExpansionRatio, null, motorParams, altitudeKm, ofMin, ofMax, gunParams, customJwl);
        } catch (err) {
          console.warn(`[ballistics] physics eval failed for formulation ${idx}:`, err);
          physResult = null;
        }
        if (!physResult) {
          console.warn(`[ballistics] physics returned null for formulation ${idx}; numeric fields will remain as LLM-generated.`);
        }
        const normed = physResult?.physicsResult ? normaliseEvaluateResponse(physResult.physicsResult) : null;
        physicsPerFormulation[idx] = normed;
        return applyPhysicsToFormulation(formulation, normed);
      } finally {
        completed += 1;
        onFormulationDone?.(completed, total);
      }
    }),
  );

  return {
    result: { ...parsed, formulations: updatedFormulations },
    physicsPerFormulation,
  };
}

function inferPropellantClass(
  platform: string,
  components: Array<{ component: string; role: string }>,
): string {
  const names = components.map(c => c.component.toLowerCase());
  const hasNitrocellulose = names.some(n => n.includes("nitrocellulose") || n === "nc");
  const hasNitroglycerine = names.some(n => n.includes("nitroglycerin") || n === "ng");
  const hasAP = names.some(n => n.includes("ammonium perchlorate") || n === "ap");

  if (hasNitrocellulose || hasNitroglycerine) return "nc_ng_double_base";
  if (hasAP) return "ap_htpb_composite";

  if (["rocket", "missile"].includes(platform)) return "ap_htpb_composite";
  return "nc_ng_double_base";
}

router.post("/reactions/ballistics/design", async (req, res) => {
  // ── SSE streaming: gpt-5-mini generating 2–3 full propellant formulations
  // with a long system prompt takes 30–60 s in non-streaming mode.
  // SSE keepalive pings (": ping") reset the proxy idle-timeout counter so
  // the connection is never dropped before the result arrives.
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("X-Accel-Buffering", "no");
  res.flushHeaders();

  const keepalive = setInterval(() => {
    if (!res.writableEnded) res.write(": ping\n\n");
  }, 4000);

  const sendResult = (payload: unknown) => {
    clearInterval(keepalive);
    if (!res.writableEnded) {
      res.write(`data: ${JSON.stringify(payload)}\n\n`);
      res.write("data: [DONE]\n\n");
      res.end();
    }
  };

  const sendError = (payload: Record<string, unknown>) => {
    clearInterval(keepalive);
    if (!res.writableEnded) {
      res.write(`data: ${JSON.stringify({ type: "error", ...payload })}\n\n`);
      res.write("data: [DONE]\n\n");
      res.end();
    }
  };

  try {
    const {
      platform,
      objective,
      constraints,
      existingComposition,
      notes,
      chamber_pressure_mpa,
      storage_temp_c,
      grain_geometry: _req_grain_geometry,
      nozzle_expansion_ratio,
      altitude_km,
      charge_mass_g: _req_charge_mass_g,
      motor_params: _req_motor_params,
      of_min,
      of_max,
      gun_params: _req_gun_params,
      custom_jwl: _req_custom_jwl,
    } = req.body as {
      platform: string;
      objective: string;
      constraints?: string;
      existingComposition?: Array<{ component: string; role: string; mass_fraction: number | null }>;
      notes?: string;
      chamber_pressure_mpa?: number;
      storage_temp_c?: number;
      grain_geometry?: Record<string, unknown> | null;
      nozzle_expansion_ratio?: number | null;
      altitude_km?: number | null;
      charge_mass_g?: number | null;
      motor_params?: { propellant_mass_kg?: number; grain_geometry?: Record<string, unknown> } | null;
      of_min?: number | null;
      of_max?: number | null;
      gun_params?: { bore_diameter_mm?: number; barrel_length_mm?: number; projectile_mass_g?: number } | null;
      custom_jwl?: Record<string, Record<string, number>> | null;
    };

    const grain_geometry: Record<string, unknown> | null =
      _req_motor_params?.grain_geometry ?? _req_grain_geometry ?? null;
    const charge_mass_g: number | null =
      _req_motor_params?.propellant_mass_kg != null
        ? _req_motor_params.propellant_mass_kg * 1000
        : (_req_charge_mass_g ?? null);

    if (!platform || !objective) {
      sendError({ error: "InvalidRequest", message: "platform and objective are required" });
      return;
    }

    // Validate custom JWL parameter ranges before any expensive computation
    if (_req_custom_jwl && Object.keys(_req_custom_jwl).length > 0) {
      const JWL_RANGES: Record<string, [number, number]> = {
        A: [100, 3000], B: [0.5, 200], R1: [2, 8], R2: [0.5, 4],
        omega: [0.1, 1.0], E0: [1, 50], rho0: [0.5, 4.0],
      };
      const violations: Array<{ compound: string; field: string; value: number; message: string }> = [];
      for (const [compound, params] of Object.entries(_req_custom_jwl)) {
        for (const [field, [min, max]] of Object.entries(JWL_RANGES) as [string, [number, number]][]) {
          const v = params[field];
          if (v !== undefined && (v < min || v > max)) {
            violations.push({
              compound,
              field,
              value: v,
              message: `${field}=${v} is outside the plausible range ${min}–${max}`,
            });
          }
        }
      }
      if (violations.length > 0) {
        sendError({
          error: "CustomJwlValidationError",
          message: `Custom JWL validation failed — ${violations.map(v => `'${v.compound}': ${v.message}`).join("; ")}`,
          detail: violations,
        });
        return;
      }
    }

    const chamberPressureMpa = (typeof chamber_pressure_mpa === "number" && chamber_pressure_mpa > 0)
      ? chamber_pressure_mpa
      : 7.0;
    const storageTempC = (typeof storage_temp_c === "number" && storage_temp_c >= 0 && storage_temp_c <= 100)
      ? storage_temp_c
      : 25.0;

    const comps = existingComposition ?? [];
    const propellantClass = inferPropellantClass(platform, comps);

    // ── Stage timing: logged so typical per-stage durations can be measured
    // and used to calibrate the client's progress-bar/ETA estimate. Each
    // progress event also carries elapsed_ms (time since the request began)
    // for the same reason, and so the client's timer can resync if it drifts.
    const runStartedAt = Date.now();
    let stageStartedAt = runStartedAt;
    const logStageDuration = (stage: string) => {
      const now = Date.now();
      console.log(`[ballistics/design] stage=${stage} duration_ms=${now - stageStartedAt} elapsed_ms=${now - runStartedAt}`);
      stageStartedAt = now;
    };
    const sendProgress = (payload: Record<string, unknown>) => {
      if (!res.writableEnded) res.write(`data: ${JSON.stringify({ type: "progress", elapsed_ms: Date.now() - runStartedAt, ...payload })}\n\n`);
    };

    sendProgress({ stage: "physics" });
    let physicsBlock = "";
    let physicsMetadata: any = null;
    if (comps.length > 0) {
      const physics = await fetchPhysicsMetrics(platform, objective, comps, propellantClass, chamberPressureMpa, storageTempC, grain_geometry ?? null, nozzle_expansion_ratio ?? null, charge_mass_g ?? null, null, altitude_km ?? null, of_min ?? null, of_max ?? null, _req_gun_params ?? null, _req_custom_jwl ?? null);
      if (physics) {
        physicsBlock = "\n\n" + buildPhysicsBlock(physics.metrics, physics.physicsResult, physics.confidence);
        physicsMetadata = normaliseEvaluateResponse(physics.physicsResult);
      }
    }
    logStageDuration("physics");

    const userMessage = [
      `PLATFORM: ${platform}`,
      `OBJECTIVE: ${objective}`,
      constraints ? `CONSTRAINTS: ${constraints}` : null,
      comps.length > 0
        ? `EXISTING COMPOSITION TO OPTIMISE:\n${comps.map(c => `  - ${c.component} (${c.role}): ${c.mass_fraction != null ? `${(c.mass_fraction * 100).toFixed(1)}%` : "TBD"}`).join("\n")}`
        : null,
      notes ? `ADDITIONAL NOTES: ${notes}` : null,
    ].filter(Boolean).join("\n\n") + physicsBlock;

    sendProgress({ stage: "ai" });
    // Ballistics formulation design runs on the local AI Engine, not the
    // cloud client used by the other reaction routes in this file — see
    // services/local-ai-engine/README.md. Outside production only, fall
    // back to the cloud model if the local engine has no model loaded
    // (e.g. this Replit sandbox), so the feature stays testable in dev.
    let completion;
    try {
      completion = await localAi.chat.completions.create({
        model: LOCAL_AI_MODEL,
        max_completion_tokens: 16384,
        messages: [
          { role: "system", content: BALLISTICS_DESIGNER_SYSTEM_PROMPT },
          { role: "user", content: userMessage },
        ],
        response_format: { type: "json_object" },
      });
    } catch (localErr) {
      if (IS_PRODUCTION) throw localErr;
      completion = await openai.chat.completions.create({
        model: CLOUD_FALLBACK_MODEL,
        max_completion_tokens: 16384,
        messages: [
          { role: "system", content: BALLISTICS_DESIGNER_SYSTEM_PROMPT },
          { role: "user", content: userMessage },
        ],
        response_format: { type: "json_object" },
      });
    }

    logStageDuration("ai");
    const rawContent = completion.choices[0]?.message?.content ?? "{}";
    // Strip markdown code fences in case the model wraps the JSON (defensive)
    const raw = rawContent.replace(/^```(?:json)?\s*/i, "").replace(/\s*```\s*$/, "").trim();
    let parsed: any;
    try {
      parsed = JSON.parse(raw);
    } catch {
      const snippet = raw.slice(0, 500).replace(/\n/g, " ");
      console.error("[ballistics/design] ParseError — raw snippet:", snippet);
      sendError({ error: "ParseError", message: `LLM returned invalid JSON — received: ${snippet}` });
      return;
    }

    sendProgress({ stage: "evaluating", evaluated: 0, total: parsed?.formulations?.length ?? 0 });
    const _motor_params_for_all = _req_motor_params ?? (
      grain_geometry != null || charge_mass_g != null
        ? {
            propellant_mass_kg: charge_mass_g != null ? charge_mass_g / 1000 : 1.0,
            ...(grain_geometry ? { grain_geometry } : {}),
          }
        : null
    );
    const { result: groundedResult, physicsPerFormulation } = await evaluateAllFormulations(
      parsed,
      platform,
      objective,
      physicsMetadata,
      chamberPressureMpa,
      storageTempC,
      nozzle_expansion_ratio ?? null,
      _motor_params_for_all,
      altitude_km ?? null,
      of_min ?? null,
      of_max ?? null,
      _req_gun_params ?? null,
      _req_custom_jwl ?? null,
      (completed, total) => sendProgress({ stage: "evaluating", evaluated: completed, total }),
    );
    logStageDuration("evaluating");

    const designResponse: NormalisedDesignResponse = {
      result: groundedResult,
      usage: completion.usage ?? null,
      physics: physicsMetadata,
      physics_per_formulation: physicsPerFormulation,
    };
    sendResult({ type: "result", ...designResponse });
  } catch (err: any) {
    console.error("[ballistics/design]", err);
    sendError({ error: "InternalError", message: err?.message ?? "Unknown error" });
  }
});

export default router;
