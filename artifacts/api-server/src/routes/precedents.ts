/**
 * Reaction Precedent API
 *
 * Exposes two routes backed by the Python chem-engine similarity search:
 *
 *   POST /api/reactions/precedents
 *     Full hit list for a given product + reactant set (sorted by similarity).
 *
 *   POST /api/reactions/conditions
 *     Aggregated condition statistics + an LLM-generated recommendation object
 *     that labels every suggestion with its support level.
 *
 * Both routes silently resolve chemical names → SMILES (via chem-engine
 * /resolve) when the caller doesn't already have SMILES.
 */

import { Router } from "express";
import OpenAI from "openai";

const router = Router();

// Lazy OpenAI client — avoids crash on startup when key is not set
let _openai: OpenAI | null = null;
function getOpenAI(): OpenAI {
  if (!_openai) {
    if (!process.env.OPENAI_API_KEY) {
      throw new Error("OPENAI_API_KEY environment variable is not set.");
    }
    _openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  }
  return _openai;
}

const CHEM_ENGINE_URL = process.env.CHEM_ENGINE_URL ?? "http://localhost:8090";
const ENGINE_TIMEOUT = 12_000;

// ── Helpers ───────────────────────────────────────────────────────────────────

async function enginePost(path: string, body: object): Promise<any> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ENGINE_TIMEOUT);
  try {
    const res = await fetch(`${CHEM_ENGINE_URL}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    });
    if (!res.ok) throw new Error(`Engine ${path} → HTTP ${res.status}`);
    return res.json();
  } finally {
    clearTimeout(timer);
  }
}

/** Resolve a chemical name to canonical SMILES via the chem-engine /resolve. */
async function resolveName(name: string): Promise<string | null> {
  try {
    const r = await enginePost("/resolve", { name });
    return r?.smiles ?? null;
  } catch {
    return null;
  }
}

/** Resolve an array of names/SMILES → SMILES, skipping failures. */
async function resolveAll(inputs: string[]): Promise<string[]> {
  const results = await Promise.all(
    inputs.map(async (inp) => {
      // Detect SMILES by the presence of characters that don't appear in common names.
      // Chemical names never contain =, #, @, /, \, +, -, [, ], %, digits after a letter
      // (those can appear in some names, but = and # are reliable SMILES markers).
      const hasSmilesChars = /[=#@\/\\+\[\]]/.test(inp);
      if (hasSmilesChars) return inp;
      // Otherwise treat as a chemical name and resolve via chem-engine
      return resolveName(inp);
    })
  );
  return results.filter((s): s is string => !!s);
}

// Summarise hits for the LLM — keep prompt small
function hitsSummary(hits: any[]): string {
  if (!hits?.length) return "No precedent reactions found.";
  return hits
    .slice(0, 8)
    .map((h, i) => {
      const cond = h.conditions ?? {};
      const t = Array.isArray(cond.temperature_c)
        ? `${cond.temperature_c[0]}–${cond.temperature_c[1]} °C`
        : cond.temperature_c != null
        ? `${cond.temperature_c} °C`
        : "n/a";
      const tm = Array.isArray(cond.time_min)
        ? `${cond.time_min[0]}–${cond.time_min[1]} min`
        : cond.time_min != null
        ? `${cond.time_min} min`
        : "n/a";
      const solvents = (h.solvent_smiles ?? []).join(", ") || "n/a";
      return `[${i + 1}] Type: ${h.reaction_type ?? "unknown"} | T: ${t} | time: ${tm} | solvents: ${solvents} | catalyst: ${cond.catalyst ?? "none"} | base: ${cond.base ?? "none"} | yield: ${h.yield_pct != null ? h.yield_pct + "%" : "n/a"} | ref: ${h.reference ?? "n/a"} | similarity: ${(h.similarity * 100).toFixed(0)}%`;
    })
    .join("\n");
}

const RECOMMENDATION_SYSTEM_PROMPT = `You are a reaction methodology expert.
You receive aggregated statistics from a curated reaction precedent database (USPTO, CRD, ORD).
Your job is to interpret the data and produce a structured recommendation.

Rules:
- NEVER invent data not in the provided statistics.
- Mark every recommendation as one of: "exact_match" | "analog_supported" | "weakly_supported" | "unsupported"
- "exact_match": ≥5 precedents with high similarity (>0.7) agree
- "analog_supported": 2–4 precedents or similarity 0.4–0.7
- "weakly_supported": 1 precedent or similarity <0.4
- "unsupported": no relevant data
- Translate SMILES to common names when you know them (e.g. ClCCl → DCM).
- If data is inconsistent across precedents, say so in the "notes" field.
- Do NOT say the conditions are "safe" or "optimal" — you are providing data-backed suggestions only.

Return ONLY valid JSON matching this schema exactly:
{
  "support_level": "strong|moderate|weak|no_support",
  "recommended_conditions": {
    "solvent":       { "value": "...", "support": "...", "reason": "..." },
    "temperature_c": { "range": [lo, hi], "support": "...", "reason": "..." },
    "time_min":      { "range": [lo, hi], "support": "...", "reason": "..." },
    "catalyst":      { "value": "...", "support": "...", "reason": "..." },
    "base":          { "value": "...", "support": "...", "reason": "..." }
  },
  "expected_yield_range": [p25, p75],
  "workup_hints": ["..."],
  "warnings": ["..."],
  "top_references": ["doi:...", "..."]
}`;

// ── POST /api/reactions/precedents ────────────────────────────────────────────

router.post("/reactions/precedents", async (req, res) => {
  try {
    const {
      product_smiles,
      reactant_smiles = [],
      chemical_names = [],
      top_k = 10,
      min_similarity = 0.1,
    } = req.body ?? {};

    // Resolve names → SMILES
    const nameSmiles = chemical_names.length
      ? await resolveAll(chemical_names)
      : [];
    const allReactants = [...reactant_smiles, ...nameSmiles].filter(Boolean);

    if (!product_smiles && !allReactants.length) {
      return res
        .status(400)
        .json({ error: "Provide product_smiles or reactant_smiles / chemical_names." });
    }

    const data = await enginePost("/precedents", {
      product_smiles: product_smiles ?? null,
      reactant_smiles: allReactants,
      top_k,
      min_similarity,
    });

    return res.json(data);
  } catch (err: any) {
    console.error("[precedents] error:", err?.message ?? err);
    return res.status(500).json({ error: err?.message ?? "Precedent search failed." });
  }
});

// ── POST /api/reactions/conditions ───────────────────────────────────────────

router.post("/reactions/conditions", async (req, res) => {
  try {
    const {
      product_smiles,
      reactant_smiles = [],
      chemical_names = [],
      current_setup = null,   // optional: { solvent, temperature_c, time_min, catalyst }
      top_k = 15,
      use_llm = true,
    } = req.body ?? {};

    const nameSmiles = chemical_names.length
      ? await resolveAll(chemical_names)
      : [];
    const allReactants = [...reactant_smiles, ...nameSmiles].filter(Boolean);

    if (!product_smiles && !allReactants.length) {
      return res
        .status(400)
        .json({ error: "Provide product_smiles or reactant_smiles / chemical_names." });
    }

    // Get raw aggregated stats from Python engine
    const agg = await enginePost("/conditions", {
      product_smiles: product_smiles ?? null,
      reactant_smiles: allReactants,
      top_k,
    });

    // Get the raw hits too so the LLM can see the summary
    const hitsData = await enginePost("/precedents", {
      product_smiles: product_smiles ?? null,
      reactant_smiles: allReactants,
      top_k: Math.min(top_k, 12),
    });

    // Short-circuit if no precedents
    if (agg.n_precedents === 0 || !use_llm) {
      return res.json({ aggregated: agg, recommendation: null, hits: hitsData?.hits ?? [] });
    }

    // LLM recommendation layer
    const hitSummary = hitsSummary(hitsData?.hits ?? []);
    const aggSummary = JSON.stringify({
      n: agg.n_precedents,
      support: agg.support_level,
      types: agg.reaction_types,
      solvents: agg.common_solvents?.map((s: any) => `${s.smiles} (${s.pct}%)`),
      temperature_c: agg.temperature_c,
      time_min: agg.time_min,
      catalysts: agg.common_catalysts,
      bases: agg.common_bases,
      yield_range: agg.yield_range,
      warnings: agg.warnings,
    }, null, 2);

    const userMsg = [
      "PRECEDENT DATABASE STATISTICS:",
      aggSummary,
      "",
      "TOP PRECEDENTS (summary):",
      hitSummary,
      current_setup
        ? `\nCURRENT USER SETUP: ${JSON.stringify(current_setup)}`
        : "",
    ].join("\n");

    let recommendation: any = null;
    try {
      const resp = await getOpenAI().chat.completions.create({
        model: "gpt-4o-mini",
        temperature: 0.1,
        max_tokens: 800,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: RECOMMENDATION_SYSTEM_PROMPT },
          { role: "user", content: userMsg },
        ],
      });
      recommendation = JSON.parse(resp.choices[0].message.content ?? "{}");
    } catch (llmErr: any) {
      console.warn("[conditions] LLM failed; returning raw stats only:", llmErr?.message);
    }

    return res.json({
      aggregated: agg,
      recommendation,
      hits: (hitsData?.hits ?? []).slice(0, 5),
    });
  } catch (err: any) {
    console.error("[conditions] error:", err?.message ?? err);
    return res.status(500).json({ error: err?.message ?? "Conditions query failed." });
  }
});

// ── POST /api/reactions/validate-scan ────────────────────────────────────────
// Validate an extracted reaction (from the scan endpoint) against DB precedents.

const VALIDATE_SYSTEM_PROMPT = `You are a reaction validation assistant.
You receive an EXTRACTED_REACTION from OCR/LLM and PRECEDENT_REACTIONS from a curated database.

Tasks:
1. Check if the extraction is chemically reasonable given the precedents.
2. Identify missing critical fields (temperature, solvent, key reagent, stoichiometry).
3. For each missing field, if there is strong precedent support, propose a default RANGE, not a single value. Mark it "suggested_from_data".
4. If precedents are too inconsistent, say "no reliable suggestion".

Never override EXTRACTED_REACTION silently. Treat output as suggestions only.

Return ONLY valid JSON:
{
  "validated": true/false,
  "confidence": "high|medium|low|no_data",
  "missing_fields": ["temperature", "solvent", ...],
  "suggested_fills": {
    "temperature_c": { "range": [lo, hi], "source": "suggested_from_data", "notes": "..." },
    "solvent": { "value": "...", "source": "suggested_from_data" }
  },
  "comments": ["..."],
  "top_references": ["doi:...", "..."]
}`;

router.post("/reactions/validate-scan", async (req, res) => {
  try {
    const { extracted_reaction } = req.body ?? {};
    if (!extracted_reaction) {
      return res.status(400).json({ error: "Provide extracted_reaction." });
    }

    // Build SMILES from extracted reaction
    const productSMILES = extracted_reaction.product?.smiles ?? null;
    const reactantSMILES = (extracted_reaction.reactants ?? [])
      .map((r: any) => r.smiles)
      .filter(Boolean);

    // If we have no SMILES, try resolving names
    const productResolved = productSMILES
      ? productSMILES
      : extracted_reaction.product?.name
      ? await resolveName(extracted_reaction.product.name)
      : null;
    const reactantResolved = reactantSMILES.length
      ? reactantSMILES
      : await resolveAll((extracted_reaction.reactants ?? []).map((r: any) => r.name ?? "").filter(Boolean));

    // Get precedents
    let hitsData: any = { hits: [] };
    if (productResolved || reactantResolved.length) {
      hitsData = await enginePost("/precedents", {
        product_smiles: productResolved,
        reactant_smiles: reactantResolved,
        top_k: 8,
      }).catch(() => ({ hits: [] }));
    }

    const hitSummary = hitsSummary(hitsData.hits ?? []);
    const extractedStr = JSON.stringify(extracted_reaction, null, 2);

    const resp = await getOpenAI().chat.completions.create({
      model: "gpt-4o-mini",
      temperature: 0.1,
      max_tokens: 600,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: VALIDATE_SYSTEM_PROMPT },
        {
          role: "user",
          content: `EXTRACTED_REACTION:\n${extractedStr}\n\nDB_PRECEDENTS:\n${hitSummary}`,
        },
      ],
    });

    const validation = JSON.parse(resp.choices[0].message.content ?? "{}");
    return res.json({ validation, n_precedents: hitsData.hits?.length ?? 0 });
  } catch (err: any) {
    console.error("[validate-scan] error:", err?.message ?? err);
    return res.status(500).json({ error: err?.message ?? "Validation failed." });
  }
});

// ── Admin: USPTO load status ──────────────────────────────────────────────────

/**
 * GET /api/reactions/ingest/status
 * Proxy to the chemistry engine's load status endpoint.
 * Returns the current status of the 1.9M USPTO background load job.
 */
router.get("/reactions/ingest/status", async (_req, res) => {
  try {
    const r = await fetch(`${CHEM_ENGINE_URL}/admin/load-status`);
    const data = await r.json();
    return res.json(data);
  } catch (err: any) {
    return res.status(502).json({ error: "Could not reach chemistry engine", detail: err?.message });
  }
});

/**
 * POST /api/reactions/ingest/start
 * Trigger the USPTO background load (idempotent — ignores if already running).
 * Body: { chunk_size?: number, limit?: number, auto_classify?: boolean, auto_build_search?: boolean }
 */
router.post("/reactions/ingest/start", async (req, res) => {
  try {
    const {
      chunk_size = 10000,
      limit = null,
      auto_classify = true,
      auto_build_search = true,
    } = req.body ?? {};
    const r = await fetch(`${CHEM_ENGINE_URL}/admin/load-uspto`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chunk_size, limit, auto_classify, auto_build_search }),
    });
    const data = await r.json();
    return res.json(data);
  } catch (err: any) {
    return res.status(502).json({ error: "Could not reach chemistry engine", detail: err?.message });
  }
});

/**
 * POST /api/reactions/ingest/classify
 * Trigger reaction-type classification for all unclassified clean_reactions rows.
 * Body: { batch?: number, limit?: number }
 */
router.post("/reactions/ingest/classify", async (req, res) => {
  try {
    const { batch = 5000, limit = null } = req.body ?? {};
    const url = new URL(`${CHEM_ENGINE_URL}/admin/classify`);
    if (batch) url.searchParams.set("batch", String(batch));
    if (limit) url.searchParams.set("limit", String(limit));
    const r = await fetch(url.toString(), { method: "POST" });
    const data = await r.json();
    return res.json(data);
  } catch (err: any) {
    return res.status(502).json({ error: "Could not reach chemistry engine", detail: err?.message });
  }
});

/**
 * GET /api/reactions/ingest/classify-status
 * Check progress of the reaction classification job.
 */
router.get("/reactions/ingest/classify-status", async (_req, res) => {
  try {
    const r = await fetch(`${CHEM_ENGINE_URL}/admin/classify-status`);
    const data = await r.json();
    return res.json(data);
  } catch (err: any) {
    return res.status(502).json({ error: "Could not reach chemistry engine", detail: err?.message });
  }
});

/**
 * POST /api/reactions/ingest/build-search-tables
 * Trigger building of derivative search tables (precedent_by_product, condition_ranges_by_type, etc.)
 */
router.post("/reactions/ingest/build-search-tables", async (_req, res) => {
  try {
    const r = await fetch(`${CHEM_ENGINE_URL}/admin/build-search-tables`, { method: "POST" });
    const data = await r.json();
    return res.json(data);
  } catch (err: any) {
    return res.status(502).json({ error: "Could not reach chemistry engine", detail: err?.message });
  }
});

/**
 * GET /api/reactions/ingest/build-search-tables-status
 * Check progress of the build-search-tables job.
 */
router.get("/reactions/ingest/build-search-tables-status", async (_req, res) => {
  try {
    const r = await fetch(`${CHEM_ENGINE_URL}/admin/build-search-tables-status`);
    const data = await r.json();
    return res.json(data);
  } catch (err: any) {
    return res.status(502).json({ error: "Could not reach chemistry engine", detail: err?.message });
  }
});

export default router;
