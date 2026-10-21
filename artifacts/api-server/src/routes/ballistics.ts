import { Router } from "express";
import * as http from "node:http";
import * as https from "node:https";
import * as url from "node:url";
import OpenAI from "openai";
import { normaliseEvaluateResponse } from "../lib/normalise.js";
import { validateDesignRequest } from "../lib/design-request.js";
import type {
  DesignFormulation,
  DesignRunResult,
  FormulationPredictedPerformance,
  FormulationSensitivity,
  FormulationStability,
  NormalisedDesignResponse,
  NormalisedPhysicsResult,
} from "@workspace/shared-types";
import { logAudit } from "../lib/auth-db.js";
import { requireAuth } from "../middlewares/requireAuth.js";
import { BALLISTICS_DESIGNER_SYSTEM_PROMPT } from "../prompts/ballistics";
import { localAi, LOCAL_AI_MODEL, IS_PRODUCTION } from "../lib/localAiClient.js";

export { normaliseEvaluateResponse };
export type { NormalisedPhysicsResult };

const router = Router();

const BALLISTICS_PY_URL = process.env.BALLISTICS_PY_URL ?? "http://localhost:8001";
const TIMEOUT_MS = 30_000;
const CLOUD_FALLBACK_MODEL = "gpt-5-mini";

const openai = new OpenAI({
  baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
  apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
  timeout: 120_000,
});

async function proxyToPython(
  path: string,
  body: unknown,
  timeoutMs: number = TIMEOUT_MS,
): Promise<{ data: unknown; status: number }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const resp = await fetch(`${BALLISTICS_PY_URL}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    const data = await resp.json();
    return { data, status: resp.status };
  } finally {
    clearTimeout(timer);
  }
}

async function proxyToPythonGet(
  path: string,
): Promise<{ data: unknown; status: number }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const resp = await fetch(`${BALLISTICS_PY_URL}${path}`, {
      method: "GET",
      signal: controller.signal,
    });
    const data = await resp.json();
    return { data, status: resp.status };
  } finally {
    clearTimeout(timer);
  }
}

async function proxyToPythonDelete(
  path: string,
): Promise<{ data: unknown; status: number }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const resp = await fetch(`${BALLISTICS_PY_URL}${path}`, {
      method: "DELETE",
      signal: controller.signal,
    });
    const data = await resp.json();
    return { data, status: resp.status };
  } finally {
    clearTimeout(timer);
  }
}

async function proxyToPythonPatch(
  path: string,
  body: unknown,
): Promise<{ data: unknown; status: number }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const resp = await fetch(`${BALLISTICS_PY_URL}${path}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    const data = await resp.json();
    return { data, status: resp.status };
  } finally {
    clearTimeout(timer);
  }
}

router.get("/ballistics/health", async (_req, res) => {
  try {
    const { data, status } = await proxyToPythonGet("/health");
    res.status(status).json(data);
  } catch {
    res.status(502).json({ status: "error", message: "Engine unreachable" });
  }
});

router.get("/ballistics/components", async (req, res) => {
  try {
    const qs = new URLSearchParams(req.query as Record<string, string>).toString();
    const path = `/api/ballistics/components${qs ? `?${qs}` : ""}`;
    const { data, status } = await proxyToPythonGet(path);
    res.status(status).json(data);
  } catch (err: any) {
    const msg = err?.name === "AbortError" ? "Ballistics engine timed out" : (err?.message ?? "Unknown error");
    res.status(502).json({ error: "BallisticsEngineError", message: msg });
  }
});

router.get("/ballistics/components/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const { data, status } = await proxyToPythonGet(`/api/ballistics/components/${id}`);
    res.status(status).json(data);
  } catch (err: any) {
    const msg = err?.name === "AbortError" ? "Ballistics engine timed out" : (err?.message ?? "Unknown error");
    res.status(502).json({ error: "BallisticsEngineError", message: msg });
  }
});

router.post("/ballistics/grain-profile", async (req, res) => {
  try {
    const { data, status } = await proxyToPython("/api/ballistics/grain-profile", req.body, 10_000);
    res.status(status).json(data);
  } catch (err: any) {
    const msg = err?.name === "AbortError" ? "Ballistics engine timed out" : (err?.message ?? "Unknown error");
    res.status(502).json({ error: "BallisticsEngineError", message: msg });
  }
});

router.post("/ballistics/geometry-compare", async (req, res) => {
  try {
    const { data, status } = await proxyToPython("/api/ballistics/geometry-compare", req.body, 45_000);
    res.status(status).json(data);
  } catch (err: any) {
    const msg = err?.name === "AbortError" ? "Ballistics engine timed out" : (err?.message ?? "Unknown error");
    res.status(502).json({ error: "BallisticsEngineError", message: msg });
  }
});

router.post("/ballistics/fit-regression", async (req, res) => {
  try {
    const { data, status } = await proxyToPython("/api/ballistics/fit-regression", req.body);
    res.status(status).json(data);
  } catch (err: any) {
    const msg = err?.name === "AbortError" ? "Ballistics engine timed out" : (err?.message ?? "Unknown error");
    res.status(502).json({ error: "BallisticsEngineError", message: msg });
  }
});

router.post("/ballistics/evaluate", requireAuth, async (req, res) => {
  try {
    const { data, status } = await proxyToPython("/api/ballistics/evaluate", req.body);
    if (status !== 200) {
      res.status(status).json(data);
      return;
    }
    const normalised = normaliseEvaluateResponse(data);

    const body = req.body as Record<string, unknown> | null | undefined;
    const formulationSummary = body
      ? Object.entries(body)
          .filter(([k]) => !["grain_params", "casing"].includes(k))
          .map(([k, v]) => `${k}=${JSON.stringify(v)}`)
          .join(", ")
          .slice(0, 200)
      : null;
    const result = normalised as Record<string, unknown> | null | undefined;
    const peakPressure = result && typeof result === "object" && "peak_pressure_MPa" in result
      ? `peak_pressure=${String(result["peak_pressure_MPa"])} MPa`
      : null;

    try {
      logAudit({
        user_id: req.user?.id ?? null,
        username: req.user?.username ?? "anonymous",
        action: "ballistics.evaluate",
        platform: (body?.["platform"] as string | null) ?? null,
        formulation_summary: formulationSummary,
        result_summary: peakPressure,
      });
    } catch {
      // audit logging is best-effort — never fail the request
    }

    res.json(normalised);
  } catch (err: any) {
    const msg = err?.name === "AbortError" ? "Ballistics engine timed out" : (err?.message ?? "Unknown error");
    res.status(502).json({ error: "BallisticsEngineError", message: msg });
  }
});

router.get("/ballistics/regression-laws", async (_req, res) => {
  try {
    const { data, status } = await proxyToPythonGet("/api/ballistics/regression-laws");
    res.status(status).json(data);
  } catch (err: any) {
    const msg = err?.name === "AbortError" ? "Ballistics engine timed out" : (err?.message ?? "Unknown error");
    res.status(502).json({ error: "BallisticsEngineError", message: msg });
  }
});

router.patch("/ballistics/regression-laws/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const { data, status } = await proxyToPythonPatch(`/api/ballistics/regression-laws/${id}`, req.body);
    res.status(status).json(data);
  } catch (err: any) {
    const msg = err?.name === "AbortError" ? "Ballistics engine timed out" : (err?.message ?? "Unknown error");
    res.status(502).json({ error: "BallisticsEngineError", message: msg });
  }
});

router.delete("/ballistics/regression-laws/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const { data, status } = await proxyToPythonDelete(`/api/ballistics/regression-laws/${id}`);
    res.status(status).json(data);
  } catch (err: any) {
    const msg = err?.name === "AbortError" ? "Ballistics engine timed out" : (err?.message ?? "Unknown error");
    res.status(502).json({ error: "BallisticsEngineError", message: msg });
  }
});

router.get("/ballistics/regression-laws/:id/data-points", async (req, res) => {
  try {
    const { id } = req.params;
    const { data, status } = await proxyToPythonGet(`/api/ballistics/regression-laws/${id}/data-points`);
    res.status(status).json(data);
  } catch (err: any) {
    const msg = err?.name === "AbortError" ? "Ballistics engine timed out" : (err?.message ?? "Unknown error");
    res.status(502).json({ error: "BallisticsEngineError", message: msg });
  }
});

router.post("/ballistics/optimize", async (req, res) => {
  try {
    const { data, status } = await proxyToPython("/api/ballistics/optimize", req.body, 90_000);
    res.status(status).json(data);
  } catch (err: any) {
    const msg = err?.name === "AbortError" ? "Ballistics engine timed out" : (err?.message ?? "Unknown error");
    res.status(502).json({ error: "BallisticsEngineError", message: msg });
  }
});

router.get("/ballistics/reactions", async (req, res) => {
  try {
    const qs = new URLSearchParams(req.query as Record<string, string>).toString();
    const path = `/api/ballistics/reactions${qs ? `?${qs}` : ""}`;
    const { data, status } = await proxyToPythonGet(path);
    res.status(status).json(data);
  } catch (err: any) {
    const msg = err?.name === "AbortError" ? "Ballistics engine timed out" : (err?.message ?? "Unknown error");
    res.status(502).json({ error: "BallisticsEngineError", message: msg });
  }
});

router.get("/ballistics/reactions/stats", async (_req, res) => {
  try {
    const { data, status } = await proxyToPythonGet("/api/ballistics/reactions/stats");
    res.status(status).json(data);
  } catch (err: any) {
    const msg = err?.name === "AbortError" ? "Ballistics engine timed out" : (err?.message ?? "Unknown error");
    res.status(502).json({ error: "BallisticsEngineError", message: msg });
  }
});

router.get("/ballistics/reactions/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const { data, status } = await proxyToPythonGet(`/api/ballistics/reactions/${id}`);
    res.status(status).json(data);
  } catch (err: any) {
    const msg = err?.name === "AbortError" ? "Ballistics engine timed out" : (err?.message ?? "Unknown error");
    res.status(502).json({ error: "BallisticsEngineError", message: msg });
  }
});

router.post("/ballistics/components/custom", async (req, res) => {
  try {
    const { data, status } = await proxyToPython("/api/ballistics/components/custom", req.body, 10_000);
    res.status(status).json(data);
  } catch (err: any) {
    const msg = err?.name === "AbortError" ? "Ballistics engine timed out" : (err?.message ?? "Unknown error");
    res.status(502).json({ error: "BallisticsEngineError", message: msg });
  }
});

router.delete("/ballistics/components/custom/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const { data, status } = await proxyToPythonDelete(`/api/ballistics/components/custom/${id}`);
    res.status(status).json(data);
  } catch (err: any) {
    const msg = err?.name === "AbortError" ? "Ballistics engine timed out" : (err?.message ?? "Unknown error");
    res.status(502).json({ error: "BallisticsEngineError", message: msg });
  }
});

// ── Reactant / ingredient database (YAML-sourced) ─────────────────────────────
router.get("/ballistics/database/reactants", async (req, res) => {
  try {
    const qs = new URLSearchParams(req.query as Record<string, string>).toString();
    const path = `/database/reactants${qs ? `?${qs}` : ""}`;
    const { data, status } = await proxyToPythonGet(path);
    res.status(status).json(data);
  } catch (err: any) {
    const msg = err?.name === "AbortError" ? "Ballistics engine timed out" : (err?.message ?? "Unknown error");
    res.status(502).json({ error: "BallisticsEngineError", message: msg });
  }
});

router.post("/ballistics/optimize/stream", (req, res) => {
  const parsed = url.parse(BALLISTICS_PY_URL);
  const postBody = JSON.stringify(req.body);
  const transport = BALLISTICS_PY_URL.startsWith("https://") ? https : http;

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("X-Accel-Buffering", "no");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders();

  const upstreamReq = transport.request(
    {
      hostname: parsed.hostname ?? "localhost",
      port: parsed.port ?? 8001,
      path: "/api/ballistics/optimize/stream",
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Content-Length": Buffer.byteLength(postBody),
      },
    },
    (upstreamRes) => {
      if ((upstreamRes.statusCode ?? 200) >= 400) {
        let body = "";
        upstreamRes.on("data", (chunk: Buffer) => { body += chunk.toString(); });
        upstreamRes.on("end", () => {
          res.write(`data: ${JSON.stringify({ type: "error", message: body || `HTTP ${upstreamRes.statusCode}` })}\n\n`);
          res.end();
        });
        return;
      }
      upstreamRes.pipe(res);
      upstreamRes.on("end", () => res.end());
    },
  );

  const timer = setTimeout(() => {
    upstreamReq.destroy();
    res.write(`data: ${JSON.stringify({ type: "error", message: "Ballistics engine timed out" })}\n\n`);
    res.end();
  }, 90_000);

  upstreamReq.on("error", (err: Error) => {
    clearTimeout(timer);
    if (!res.writableEnded) {
      res.write(`data: ${JSON.stringify({ type: "error", message: err.message })}\n\n`);
      res.end();
    }
  });

  res.on("close", () => {
    clearTimeout(timer);
    upstreamReq.destroy();
  });

  upstreamReq.write(postBody);
  upstreamReq.end();

  upstreamReq.on("response", () => clearTimeout(timer));
});

// ── Parametric sweep — streaming SSE proxy ────────────────────────────────────
// Accepts the same formulation payload as /evaluate plus sweep_axis and
// n_points.  Pipes the Python engine's SSE stream straight through.
router.post("/ballistics/evaluate/sweep", (req, res) => {
  const parsed = url.parse(BALLISTICS_PY_URL);
  const postBody = JSON.stringify(req.body);
  const transport = BALLISTICS_PY_URL.startsWith("https://") ? https : http;

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("X-Accel-Buffering", "no");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders();

  const upstreamReq = transport.request(
    {
      hostname: parsed.hostname ?? "localhost",
      port: parsed.port ?? 8001,
      path: "/api/ballistics/evaluate/sweep",
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Content-Length": Buffer.byteLength(postBody),
      },
    },
    (upstreamRes) => {
      if ((upstreamRes.statusCode ?? 200) >= 400) {
        let body = "";
        upstreamRes.on("data", (chunk: Buffer) => { body += chunk.toString(); });
        upstreamRes.on("end", () => {
          res.write(`data: ${JSON.stringify({ type: "error", message: body || `HTTP ${upstreamRes.statusCode}` })}\n\n`);
          res.end();
        });
        return;
      }
      upstreamRes.pipe(res);
      upstreamRes.on("end", () => res.end());
    },
  );

  const timer = setTimeout(() => {
    upstreamReq.destroy();
    res.write(`data: ${JSON.stringify({ type: "error", message: "Ballistics engine timed out" })}\n\n`);
    res.end();
  }, 120_000);

  upstreamReq.on("error", (err: Error) => {
    clearTimeout(timer);
    if (!res.writableEnded) {
      res.write(`data: ${JSON.stringify({ type: "error", message: err.message })}\n\n`);
      res.end();
    }
  });

  res.on("close", () => {
    clearTimeout(timer);
    upstreamReq.destroy();
  });

  upstreamReq.write(postBody);
  upstreamReq.end();

  upstreamReq.on("response", () => clearTimeout(timer));
});

// ── AI formulation design ─────────────────────────────────────────────────────
// Kept on the legacy URL so existing Detonex clients continue to work.  The
// implementation belongs to the ballistics router because it is exclusively a
// ballistics capability.

type DesignComponent = {
  component: string;
  role: string;
  mass_fraction: number | null;
};

type PhysicsMetrics = {
  metrics: Record<string, number | null>;
  physicsResult: unknown;
  confidence: number;
};

async function fetchPhysicsMetrics(
  platform: string,
  objective: string,
  components: DesignComponent[],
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
): Promise<PhysicsMetrics | null> {
  const validComponents = components
    .filter(component => component.component?.trim() && component.mass_fraction != null && component.mass_fraction > 0)
    .map(component => ({
      component: component.component.trim(),
      role: component.role,
      mass_fraction: component.mass_fraction as number,
    }));
  if (!validComponents.length) return null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20_000);
  try {
    const response = await fetch(`${BALLISTICS_PY_URL}/api/ballistics/evaluate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "LLM-pre-compute",
        platform,
        objective,
        propellant_class: propellantClass,
        components: validComponents,
        chamber_pressure_mpa: chamberPressureMpa,
        storage_temp_c: storageTempC,
        include_time_series: true,
        motor_params: motorParams ?? {
          propellant_mass_kg: chargeMassG != null && chargeMassG > 0 ? chargeMassG / 1000 : 1.0,
          ...(grainGeometry ? { grain_geometry: grainGeometry } : {}),
        },
        ...(nozzleExpansionRatio != null && nozzleExpansionRatio > 0 ? { nozzle_expansion_ratio: nozzleExpansionRatio } : {}),
        ...(altitudeKm != null && altitudeKm >= 0 ? { altitude_km: altitudeKm } : {}),
        ...(ofMin != null && ofMin > 0 ? { of_min: ofMin } : {}),
        ...(ofMax != null && ofMax > 0 ? { of_max: ofMax } : {}),
        ...(gunParams ? { gun_params: gunParams } : {}),
        ...(customJwl && Object.keys(customJwl).length ? { custom_jwl: customJwl } : {}),
      }),
      signal: controller.signal,
    });
    if (!response.ok) return null;
    const data = await response.json() as Record<string, unknown>;
    return {
      metrics: (data.top_metrics as Record<string, number | null>) ?? {},
      physicsResult: data,
      confidence: typeof data.physics_confidence === "number" ? data.physics_confidence : 0,
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function buildPhysicsBlock(metrics: Record<string, number | null>, physicsResult: any, confidence: number): string {
  const lines = [
    "=== PHYSICS_COMPUTED_METRICS ===",
    `(source: physics engine, confidence: ${(confidence * 100).toFixed(0)}%)`,
    "",
  ];
  const labels: Array<[string, string]> = [
    ["specific_impulse_s", "specific_impulse_s"],
    ["c_star_m_s", "c_star_m_s (characteristic velocity)"],
    ["flame_temperature_k", "flame_temperature_k"],
    ["density_g_cm3", "density_g_cm3"],
    ["burning_rate_mm_s", "burning_rate_mm_s"],
    ["reference_pressure_mpa", "reference_pressure_mpa"],
    ["pressure_exponent_n", "pressure_exponent_n"],
    ["peak_chamber_pressure_mpa", "peak_chamber_pressure_mpa"],
    ["muzzle_velocity_m_s", "muzzle_velocity_m_s"],
    ["burn_time_s", "burn_time_s"],
    ["peak_thrust_n", "peak_thrust_n"],
    ["total_impulse_ns", "total_impulse_ns"],
  ];
  for (const [key, label] of labels) {
    if (metrics[key] != null) lines.push(`  ${label}: ${metrics[key]}`);
  }
  const sensitivity = physicsResult?.sensitivity;
  if (sensitivity) {
    lines.push("", "Sensitivity (physics heuristic):");
    for (const key of ["impact_j", "friction_n", "esd_mj", "dsc_onset_c", "shelf_life_years"]) {
      if (sensitivity[key] != null) lines.push(`  ${key}: ${sensitivity[key]}`);
    }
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
  const metrics = physicsResult.top_metrics ?? {};
  const sensitivity = physicsResult.sensitivity ?? {};
  const result: DesignFormulation = { ...formulation };
  const performance: FormulationPredictedPerformance = { ...(result.predicted_performance ?? {}) };

  for (const key of [
    "specific_impulse_s", "c_star_m_s", "flame_temperature_k", "density_g_cm3",
    "burning_rate_mm_s", "reference_pressure_mpa", "pressure_exponent_n",
    "peak_chamber_pressure_mpa", "muzzle_velocity_m_s", "burn_time_s",
    "peak_thrust_n", "total_impulse_ns",
  ] as const) {
    const value = metrics[key];
    if (value != null) performance[key] = value;
  }
  if (physicsResult.physics_confidence != null && physicsResult.physics_confidence > 0) {
    performance.confidence = "physics_computed";
  }
  result.predicted_performance = performance;

  const screening: FormulationSensitivity = { ...(result.sensitivity ?? {}) };
  if (sensitivity.impact_j != null) screening.impact_j = sensitivity.impact_j;
  if (sensitivity.friction_n != null) screening.friction_n = sensitivity.friction_n;
  if (sensitivity.esd_mj != null) screening.esd_mj = sensitivity.esd_mj;
  if (sensitivity.note != null && !screening.notes) screening.notes = sensitivity.note;
  result.sensitivity = screening;

  if (sensitivity.dsc_onset_c != null || sensitivity.shelf_life_years != null) {
    const stability: FormulationStability = { ...(result.stability ?? {}) };
    if (sensitivity.dsc_onset_c != null && stability.thermal_onset_c == null) stability.thermal_onset_c = sensitivity.dsc_onset_c;
    if (sensitivity.shelf_life_years != null && stability.shelf_life_years == null) stability.shelf_life_years = sensitivity.shelf_life_years;
    result.stability = stability;
  }
  return result;
}

function inferPropellantClass(platform: string, components: Array<Pick<DesignComponent, "component" | "role">>): string {
  const names = components.map(component => component.component.toLowerCase());
  if (names.some(name => name.includes("nitrocellulose") || name === "nc") ||
      names.some(name => name.includes("nitroglycerin") || name === "ng")) return "nc_ng_double_base";
  if (names.some(name => name.includes("ammonium perchlorate") || name === "ap") ||
      ["rocket", "missile"].includes(platform)) return "ap_htpb_composite";
  return "nc_ng_double_base";
}

async function evaluateAllFormulations(
  parsed: any,
  platform: string,
  objective: string,
  preComputedFirst: unknown | null,
  chamberPressureMpa: number,
  storageTempC: number,
  nozzleExpansionRatio: number | null,
  motorParams: { propellant_mass_kg?: number; grain_geometry?: Record<string, unknown> } | null,
  altitudeKm: number | null,
  ofMin: number | null,
  ofMax: number | null,
  gunParams: { bore_diameter_mm?: number; barrel_length_mm?: number; projectile_mass_g?: number } | null,
  customJwl: Record<string, Record<string, number>> | null,
  onFormulationDone?: (completed: number, total: number) => void,
): Promise<{ result: DesignRunResult; physicsPerFormulation: (NormalisedPhysicsResult | null)[] }> {
  if (!parsed?.formulations?.length) return { result: parsed as DesignRunResult, physicsPerFormulation: [] };
  let completed = 0;
  const physicsPerFormulation: (NormalisedPhysicsResult | null)[] = [];
  const formulations = await Promise.all(parsed.formulations.map(async (formulation: any, index: number) => {
    try {
      if (index === 0 && preComputedFirst) {
        const normalised = normaliseEvaluateResponse(preComputedFirst);
        physicsPerFormulation[index] = normalised;
        return applyPhysicsToFormulation(formulation, normalised);
      }
      const components: DesignComponent[] = (formulation.composition ?? [])
        .filter((component: DesignComponent) => component.component?.trim() && component.mass_fraction != null && component.mass_fraction > 0)
        .map((component: DesignComponent) => ({ ...component, role: component.role ?? "fuel" }));
      if (!components.length) {
        physicsPerFormulation[index] = null;
        return formulation;
      }
      const physics = await fetchPhysicsMetrics(
        platform, objective, components, inferPropellantClass(platform, components),
        chamberPressureMpa, storageTempC, null, nozzleExpansionRatio, null,
        motorParams, altitudeKm, ofMin, ofMax, gunParams, customJwl,
      );
      const normalised = physics?.physicsResult ? normaliseEvaluateResponse(physics.physicsResult) : null;
      physicsPerFormulation[index] = normalised;
      return applyPhysicsToFormulation(formulation, normalised);
    } catch (error) {
      console.warn(`[ballistics] physics evaluation failed for formulation ${index}:`, error);
      physicsPerFormulation[index] = null;
      return formulation;
    } finally {
      completed += 1;
      onFormulationDone?.(completed, parsed.formulations.length);
    }
  }));
  return { result: { ...parsed, formulations }, physicsPerFormulation };
}

router.post("/reactions/ballistics/design", async (req, res) => {
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("X-Accel-Buffering", "no");
  res.flushHeaders();

  const keepalive = setInterval(() => {
    if (!res.writableEnded) res.write(": ping\n\n");
  }, 4_000);
  const finish = (payload: unknown, error = false) => {
    clearInterval(keepalive);
    if (!res.writableEnded) {
      res.write(`data: ${JSON.stringify(error ? { type: "error", ...(payload as object) } : payload)}\n\n`);
      res.write("data: [DONE]\n\n");
      res.end();
    }
  };

  try {
    const validation = validateDesignRequest(req.body);
    if (!validation.success) {
      finish({ error: "InvalidRequest", message: validation.message }, true);
      return;
    }
    const body = validation.data as {
      platform: string; objective: string; constraints?: string; notes?: string;
      existingComposition?: DesignComponent[]; chamber_pressure_mpa?: number; storage_temp_c?: number;
      grain_geometry?: Record<string, unknown> | null; nozzle_expansion_ratio?: number | null; altitude_km?: number | null;
      charge_mass_g?: number | null; motor_params?: { propellant_mass_kg?: number; grain_geometry?: Record<string, unknown> } | null;
      of_min?: number | null; of_max?: number | null;
      gun_params?: { bore_diameter_mm?: number; barrel_length_mm?: number; projectile_mass_g?: number } | null;
      custom_jwl?: Record<string, Record<string, number>> | null;
    };
    const violations = validateCustomJwl(body.custom_jwl);
    if (violations.length) {
      finish({
        error: "CustomJwlValidationError",
        message: `Custom JWL validation failed — ${violations.map(item => `'${item.compound}': ${item.message}`).join("; ")}`,
        detail: violations,
      }, true);
      return;
    }

    const pressure = typeof body.chamber_pressure_mpa === "number" && body.chamber_pressure_mpa > 0 ? body.chamber_pressure_mpa : 7;
    const temperature = typeof body.storage_temp_c === "number" && body.storage_temp_c >= 0 && body.storage_temp_c <= 100 ? body.storage_temp_c : 25;
    const components = body.existingComposition ?? [];
    const grainGeometry = body.motor_params?.grain_geometry ?? body.grain_geometry ?? null;
    const chargeMass = body.motor_params?.propellant_mass_kg != null
      ? body.motor_params.propellant_mass_kg * 1000
      : body.charge_mass_g ?? null;
    const startedAt = Date.now();
    const progress = (payload: Record<string, unknown>) => {
      if (!res.writableEnded) res.write(`data: ${JSON.stringify({ type: "progress", elapsed_ms: Date.now() - startedAt, ...payload })}\n\n`);
    };

    progress({ stage: "physics" });
    const physics = components.length
      ? await fetchPhysicsMetrics(
          body.platform, body.objective, components, inferPropellantClass(body.platform, components),
          pressure, temperature, grainGeometry, body.nozzle_expansion_ratio ?? null, chargeMass,
          null, body.altitude_km ?? null, body.of_min ?? null, body.of_max ?? null,
          body.gun_params ?? null, body.custom_jwl ?? null,
        )
      : null;
    const physicsMetadata = physics ? normaliseEvaluateResponse(physics.physicsResult) : null;
    const physicsBlock = physics ? `\n\n${buildPhysicsBlock(physics.metrics, physics.physicsResult, physics.confidence)}` : "";
    const userMessage = [
      `PLATFORM: ${body.platform}`,
      `OBJECTIVE: ${body.objective}`,
      body.constraints ? `CONSTRAINTS: ${body.constraints}` : null,
      components.length
        ? `EXISTING COMPOSITION TO OPTIMISE:\n${components.map(component => `  - ${component.component} (${component.role}): ${component.mass_fraction != null ? `${(component.mass_fraction * 100).toFixed(1)}%` : "TBD"}`).join("\n")}`
        : null,
      body.notes ? `ADDITIONAL NOTES: ${body.notes}` : null,
    ].filter(Boolean).join("\n\n") + physicsBlock;

    progress({ stage: "ai" });
    let completion;
    try {
      completion = await localAi.chat.completions.create({
        model: LOCAL_AI_MODEL, max_completion_tokens: 16_384,
        messages: [{ role: "system", content: BALLISTICS_DESIGNER_SYSTEM_PROMPT }, { role: "user", content: userMessage }],
        response_format: { type: "json_object" },
      });
    } catch (error) {
      if (IS_PRODUCTION) throw error;
      completion = await openai.chat.completions.create({
        model: CLOUD_FALLBACK_MODEL, max_completion_tokens: 16_384,
        messages: [{ role: "system", content: BALLISTICS_DESIGNER_SYSTEM_PROMPT }, { role: "user", content: userMessage }],
        response_format: { type: "json_object" },
      });
    }
    const raw = (completion.choices[0]?.message?.content ?? "{}").replace(/^```(?:json)?\s*/i, "").replace(/\s*```\s*$/, "").trim();
    let parsed: any;
    try {
      parsed = JSON.parse(raw);
    } catch {
      finish({ error: "ParseError", message: `LLM returned invalid JSON — received: ${raw.slice(0, 500).replace(/\n/g, " ")}` }, true);
      return;
    }

    progress({ stage: "evaluating", evaluated: 0, total: parsed?.formulations?.length ?? 0 });
    const motorParams = body.motor_params ?? (grainGeometry || chargeMass != null
      ? { propellant_mass_kg: chargeMass != null ? chargeMass / 1000 : 1, ...(grainGeometry ? { grain_geometry: grainGeometry } : {}) }
      : null);
    const evaluated = await evaluateAllFormulations(
      parsed, body.platform, body.objective, physicsMetadata, pressure, temperature,
      body.nozzle_expansion_ratio ?? null, motorParams, body.altitude_km ?? null,
      body.of_min ?? null, body.of_max ?? null, body.gun_params ?? null, body.custom_jwl ?? null,
      (completed, total) => progress({ stage: "evaluating", evaluated: completed, total }),
    );
    const response: NormalisedDesignResponse = {
      result: evaluated.result,
      usage: completion.usage ?? null,
      physics: physicsMetadata,
      physics_per_formulation: evaluated.physicsPerFormulation,
    };
    finish({ type: "result", ...response });
  } catch (error: any) {
    console.error("[ballistics/design]", error);
    finish({ error: "InternalError", message: error?.message ?? "Unknown error" }, true);
  }
});

function validateCustomJwl(customJwl?: Record<string, Record<string, number>> | null) {
  const ranges: Record<string, [number, number]> = {
    A: [100, 3000], B: [0.5, 200], R1: [2, 8], R2: [0.5, 4],
    omega: [0.1, 1], E0: [1, 50], rho0: [0.5, 4],
  };
  const violations: Array<{ compound: string; field: string; value: number; message: string }> = [];
  for (const [compound, parameters] of Object.entries(customJwl ?? {})) {
    for (const [field, [minimum, maximum]] of Object.entries(ranges)) {
      const value = parameters[field];
      if (value !== undefined && (value < minimum || value > maximum)) {
        violations.push({ compound, field, value, message: `${field}=${value} is outside the plausible range ${minimum}–${maximum}` });
      }
    }
  }
  return violations;
}

export default router;
