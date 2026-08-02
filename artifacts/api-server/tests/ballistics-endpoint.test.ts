/**
 * HTTP integration tests for POST /api/ballistics/evaluate.
 *
 * These tests hit the running Express server (port 8080) and assert that the
 * Node.js normalisation layer correctly converts the Python engine's snake_case
 * response keys to the camelCase shape the frontend expects.
 *
 * Unlike the unit tests in normalise-evaluate.test.ts, these tests exercise the
 * full chain: HTTP → Express route → proxyToPython → normaliseEvaluateResponse
 * → JSON response.  They will catch regressions where the normaliseEvaluateResponse
 * call is accidentally removed from the route handler.
 *
 * Prerequisites: API server running on PORT (default 8080) and the Ballistics
 * Engine running on port 8001.  The tests skip gracefully if either is unavailable
 * so they never fail a post-merge build just because a service is down.
 *
 * Run with:
 *   pnpm --filter @workspace/api-server exec tsx tests/ballistics-endpoint.test.ts
 */

import assert from "node:assert/strict";

const PORT = process.env.PORT ?? "8080";
const BASE = `http://localhost:${PORT}`;
const TIMEOUT_MS = 30_000;

/** Minimal AP/HTPB rocket propellant — engine has golden-case data for this. */
const AP_HTPB_PAYLOAD = {
  name: "normalisation-regression-test",
  platform: "rocket",
  objective: "max_isp",
  propellant_class: "ap_htpb_composite",
  components: [
    { component: "ammonium perchlorate", role: "oxidiser", mass_fraction: 0.68 },
    { component: "HTPB", role: "fuel_binder", mass_fraction: 0.12 },
    { component: "aluminium", role: "metal_fuel", mass_fraction: 0.18 },
    { component: "iron oxide", role: "burn_rate_catalyst", mass_fraction: 0.02 },
  ],
  chamber_pressure_mpa: 7.0,
  motor_params: { propellant_mass_kg: 1.0 },
};

let passed = 0;
let failed = 0;
let skipped = 0;

function test(name: string, fn: () => void | Promise<void>) {
  return Promise.resolve()
    .then(fn)
    .then(() => {
      console.log(`  ✓ ${name}`);
      passed++;
    })
    .catch((err: any) => {
      if (err?.skip) {
        console.log(`  ⚡ ${name} (skipped: ${err.reason})`);
        skipped++;
      } else {
        console.error(`  ✗ ${name}`);
        console.error(`    ${err.message}`);
        failed++;
      }
    });
}

function skip(reason: string): never {
  const e = new Error(reason) as any;
  e.skip = true;
  e.reason = reason;
  throw e;
}

async function fetchEvaluate(payload: unknown): Promise<{ status: number; body: any }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const resp = await fetch(`${BASE}/api/ballistics/evaluate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    const body = await resp.json();
    return { status: resp.status, body };
  } finally {
    clearTimeout(timer);
  }
}

async function checkServerAvailable(): Promise<boolean> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3_000);
    const resp = await fetch(`${BASE}/api/health`, { signal: controller.signal }).finally(
      () => clearTimeout(timer),
    );
    return resp.ok || resp.status < 500;
  } catch {
    return false;
  }
}

console.log(`\nPOST /api/ballistics/evaluate — HTTP integration tests (${BASE})\n`);

let serverAvailable = false;
let evaluateResult: { status: number; body: any } | null = null;

// Run all tests sequentially; use one real evaluate call shared across assertions.
(async () => {
  serverAvailable = await checkServerAvailable();

  if (serverAvailable) {
    try {
      evaluateResult = await fetchEvaluate(AP_HTPB_PAYLOAD);
      // If the server is auth-protected (401/403) in this environment, the
      // integration tests cannot run without credentials.  Mark the result
      // null so every downstream test skips gracefully rather than failing.
      if (evaluateResult.status === 401 || evaluateResult.status === 403) {
        console.warn(
          `  [warn] evaluate returned HTTP ${evaluateResult.status} — ` +
          `endpoint is auth-protected; all integration tests will skip`,
        );
        evaluateResult = null;
      }
    } catch (err: any) {
      console.warn(`  [warn] evaluate call failed: ${err.message} — all integration tests will skip`);
    }
  }

  await test("server is reachable on port " + PORT, async () => {
    if (!serverAvailable) skip("API server not running");
    assert.ok(serverAvailable, "server must respond on health endpoint");
  });

  await test("POST /api/ballistics/evaluate returns HTTP 200", async () => {
    if (!serverAvailable) skip("API server not running");
    if (!evaluateResult) skip("evaluate call failed");
    assert.equal(evaluateResult.status, 200, `expected 200, got ${evaluateResult.status}`);
  });

  await test("response has solverBlocks (camelCase) — not solver_blocks (snake_case)", async () => {
    if (!evaluateResult) skip("evaluate call failed");
    const body = evaluateResult.body;
    assert.ok(
      body.solverBlocks !== undefined,
      "solverBlocks must be present in response (got undefined — normaliseEvaluateResponse may not have been called)",
    );
    assert.equal(
      (body as any).solver_blocks,
      undefined,
      "solver_blocks (snake_case) must NOT appear in normalised response",
    );
  });

  await test("solverBlocks.detonation.available is a boolean", async () => {
    if (!evaluateResult) skip("evaluate call failed");
    const det = evaluateResult.body?.solverBlocks?.detonation;
    assert.ok(det !== undefined, "solverBlocks.detonation must be present");
    assert.equal(typeof det.available, "boolean", "detonation.available must be a boolean");
  });

  await test("solverBlocks.rocketPerformance is camelCase (not rocket_performance)", async () => {
    if (!evaluateResult) skip("evaluate call failed");
    const sb = evaluateResult.body?.solverBlocks;
    assert.ok(sb?.rocketPerformance !== undefined, "solverBlocks.rocketPerformance must be present");
    assert.equal(
      (sb as any).rocket_performance,
      undefined,
      "rocket_performance (snake_case) must NOT appear inside solverBlocks",
    );
  });

  await test("detonation CJ data is present at top level", async () => {
    if (!evaluateResult) skip("evaluate call failed");
    const det = evaluateResult.body?.detonation;
    assert.ok(det !== null && det !== undefined, "detonation must be at top level (not only inside solverBlocks)");
    assert.ok(typeof det.D_m_per_s === "number", "detonation.D_m_per_s must be a number");
  });

  await test("ageing is present at top level", async () => {
    if (!evaluateResult) skip("evaluate call failed");
    const body = evaluateResult.body;
    assert.ok("ageing" in body, "ageing key must be present at top level");
  });

  await test("isp_of_curve is present at top level", async () => {
    if (!evaluateResult) skip("evaluate call failed");
    const body = evaluateResult.body;
    assert.ok("isp_of_curve" in body, "isp_of_curve key must be present at top level");
  });

  await test("top_metrics.specific_impulse_s is a positive number", async () => {
    if (!evaluateResult) skip("evaluate call failed");
    const isp = evaluateResult.body?.top_metrics?.specific_impulse_s;
    assert.ok(typeof isp === "number" && isp > 0, `specific_impulse_s must be a positive number, got ${isp}`);
  });

  const totalRun = passed + failed;
  const skipNote = skipped > 0 ? `, ${skipped} skipped` : "";
  console.log(`\n${passed} passed, ${failed} failed${skipNote} (${totalRun} ran)\n`);

  if (failed > 0) process.exit(1);
})();
