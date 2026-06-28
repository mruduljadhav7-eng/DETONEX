import { Router } from "express";
import * as http from "node:http";
import * as https from "node:https";
import * as url from "node:url";
import { normaliseEvaluateResponse } from "../lib/normalise.js";
import type { NormalisedPhysicsResult } from "@workspace/shared-types";
import { logAudit } from "../lib/auth-db.js";
import { optionalAuth } from "../middlewares/requireAuth.js";

export { normaliseEvaluateResponse };
export type { NormalisedPhysicsResult };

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

router.post("/ballistics/evaluate", optionalAuth, async (req, res) => {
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

export default router;
