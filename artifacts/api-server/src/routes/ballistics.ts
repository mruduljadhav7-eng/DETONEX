import { Router } from "express";
import * as http from "node:http";
import * as https from "node:https";
import * as url from "node:url";

const router = Router();

const BALLISTICS_PY_URL = process.env.BALLISTICS_PY_URL ?? "http://localhost:8001";
const TIMEOUT_MS = 30_000;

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

function camelCaseSolverBlock(b: any) {
  if (!b) return { available: false, provenance: "not_run", validInRange: true, validityNotes: [], metrics: {}, curves: {} };
  return {
    available: b.available ?? false,
    provenance: b.provenance ?? "not_run",
    validInRange: b.valid_in_range ?? true,
    validityNotes: b.validity_notes ?? [],
    metrics: b.metrics ?? {},
    curves: b.curves ?? {},
  };
}

function camelCaseSolverBlocks(raw: any) {
  if (!raw) return null;
  return {
    rocketPerformance: camelCaseSolverBlock(raw.rocket_performance),
    interiorBallistics: camelCaseSolverBlock(raw.interior_ballistics),
    detonation: camelCaseSolverBlock(raw.detonation),
    stability: camelCaseSolverBlock(raw.stability),
    sensitivity: camelCaseSolverBlock(raw.sensitivity),
  };
}

export function normaliseEvaluateResponse(raw: any): any {
  if (!raw || typeof raw !== "object") return raw;

  const tm = raw.top_metrics ?? {};
  const sens = raw.sensitivity ?? {};
  const ib = raw.interior_ballistics ?? {};
  const tc = raw.thermochem ?? {};

  return {
    name: raw.name,
    platform: raw.platform,
    objective: raw.objective,
    propellant_class: raw.propellant_class,
    physics_confidence: raw.physics_confidence ?? 0,

    top_metrics: {
      specific_impulse_s: tm.specific_impulse_s ?? null,
      isp_delivered_s: tm.isp_delivered_s ?? null,
      isp_sl_s: tm.isp_sl_s ?? null,
      isp_sl_altitude_km: tm.isp_sl_altitude_km ?? null,
      isp_sl_ambient_pa: tm.isp_sl_ambient_pa ?? null,
      c_star_m_s: tm.c_star_m_s ?? null,
      flame_temperature_k: tm.flame_temperature_k ?? null,
      density_g_cm3: tm.density_g_cm3 ?? null,
      burning_rate_mm_s: tm.burning_rate_mm_s ?? null,
      reference_pressure_mpa: tm.reference_pressure_mpa ?? null,
      pressure_exponent_n: tm.pressure_exponent_n ?? null,
      peak_chamber_pressure_mpa: tm.peak_chamber_pressure_mpa ?? null,
      muzzle_velocity_m_s: tm.muzzle_velocity_m_s ?? null,
      burn_time_s: tm.burn_time_s ?? null,
    },

    sensitivity: {
      impact_j: sens.impact_j ?? null,
      friction_n: sens.friction_n ?? null,
      esd_mj: sens.esd_mj ?? null,
      dsc_onset_c: sens.dsc_onset_c ?? null,
      shelf_life_years: sens.shelf_life_years ?? null,
      provenance: sens.provenance ?? "open_literature_heuristic",
      note: sens.note ?? null,
    },

    provenance_tags: raw.provenance_tags ?? [],

    details: {
      regression_coefficients: raw.details?.regression_coefficients ?? {},
      ib_assumptions: raw.details?.ib_assumptions ?? [],
      thermochem_provenance: tc.provenance ?? raw.details?.thermochem_provenance ?? null,
      thermochem_note: tc.note ?? raw.details?.thermochem_note ?? null,
      citations: raw.details?.citations ?? [],
      charge_mass_g: raw.details?.charge_mass_g ?? null,
      chamber_pressure_mpa: raw.details?.chamber_pressure_mpa ?? null,
      correction_breakdown: tc.correction_breakdown ?? raw.details?.correction_breakdown ?? null,
      ib_time_series: {
        time_s: ib.time_s ?? [],
        pressure_mpa: ib.pressure_mpa ?? [],
        velocity_m_s: ib.velocity_m_s ?? [],
        position_m: ib.position_m ?? [],
      },
    },
    grain_profile: raw.grain_profile ?? null,
    reference_law: raw.reference_law ?? null,
    isp_of_curve: raw.isp_of_curve ?? null,
    isp_eps_sweep: raw.isp_eps_sweep ?? null,
    detonation: raw.detonation ?? null,
    ageing: raw.ageing ?? null,
    kinetics: raw.kinetics ?? null,
    nozzle_stations: raw.nozzle_stations ?? null,
    solverBlocks: raw.solver_blocks ? camelCaseSolverBlocks(raw.solver_blocks) : null,
  };
}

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

router.post("/ballistics/evaluate", async (req, res) => {
  try {
    const { data, status } = await proxyToPython("/api/ballistics/evaluate", req.body);
    if (status !== 200) {
      res.status(status).json(data);
      return;
    }
    const normalised = normaliseEvaluateResponse(data);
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

export default router;
