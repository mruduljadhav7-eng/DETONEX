import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { request as requestPrototype, response as responsePrototype, type Request, type Response } from "express";

interface InsertValues {
  id: string;
  target: string;
  routesJson: Record<string, unknown>;
  recommendedRouteId: string | null;
  routeCount: number;
}

const dependencies = vi.hoisted(() => {
  const forbidden = vi.fn(() => { throw new Error("Unexpected external operation"); });
  vi.stubGlobal("fetch", forbidden);
  return {
    forbidden,
    create: vi.fn(),
    insert: vi.fn(),
    values: vi.fn<(value: InsertValues) => { onConflictDoNothing: () => Promise<void> }>(),
    conflict: vi.fn<() => Promise<void>>(),
    resolveGet: vi.fn(),
    key: vi.fn(),
    retrieve: vi.fn(),
    index: vi.fn(),
    table: { fixture: "synthetic-retro-table" },
  };
});
vi.mock("../lib/reactionEngine", () => ({ analyzeReaction: dependencies.forbidden }));
vi.mock("../lib/reactionHistory", () => ({
  addToHistory: dependencies.forbidden, getHistory: dependencies.forbidden,
  getReactionById: dependencies.forbidden, clearHistory: dependencies.forbidden,
}));
vi.mock("openai", () => ({ default: class {
  chat = { completions: { create: dependencies.create } };
} }));
vi.mock("@workspace/db", () => ({ db: {
  insert: dependencies.insert, select: dependencies.forbidden, delete: dependencies.forbidden,
} }));
vi.mock("@workspace/db/schema", () => ({ retroRoutesTable: dependencies.table, retroFeedbackTable: {} }));
vi.mock("../data/chemicals", () => ({ CHEMICALS: [] }));
vi.mock("../prompts/retrosynthesis", () => ({ RETROSYNTHESIS_SYSTEM_PROMPT: "synthetic" }));
vi.mock("../prompts/optimisation", () => ({ OPTIMISATION_SYSTEM_PROMPT: "synthetic" }));
vi.mock("../prompts/scan", () => ({ SCAN_REACTION_SYSTEM_PROMPT: "synthetic" }));
vi.mock("../lib/literatureCorpus", () => ({ retrieveDocs: dependencies.retrieve, buildDocIndex: dependencies.index }));
vi.mock("../lib/lruCache", () => ({
  LRUCache: class {
    get = dependencies.resolveGet;
    set = dependencies.forbidden;
    clear = dependencies.forbidden;
    stats = dependencies.forbidden;
  },
  cacheKey: dependencies.key,
}));
import router from "./reactions";

const registration = router.stack.filter(layer => layer.route?.path === "/reactions/retrosynthesis")
  .flatMap(layer => layer.route?.stack ?? []).find(layer => layer.method === "post");
if (!registration) throw new Error("POST /reactions/retrosynthesis is not registered");
const handler = registration.handle;
const expectedId = "retro_1700000000000_i";
const target = "  synthetic-neutral-target  ";

beforeEach(() => {
  vi.resetAllMocks();
  vi.useFakeTimers();
  vi.setSystemTime(1700000000000);
  vi.spyOn(Math, "random").mockReturnValue(0.5);
  vi.spyOn(console, "error").mockImplementation(() => {});
  dependencies.forbidden.mockImplementation(() => { throw new Error("Unexpected external operation"); });
  // A cached unresolved synthetic name bypasses all engine/network calls.
  dependencies.resolveGet.mockReturnValue({ resolved: false, smiles: null });
  dependencies.key.mockReturnValue("synthetic-resolve-key");
  dependencies.retrieve.mockReturnValue([]);
  dependencies.index.mockReturnValue(new Map());
  dependencies.insert.mockReturnValue({ values: dependencies.values });
  dependencies.values.mockReturnValue({ onConflictDoNothing: dependencies.conflict });
  dependencies.conflict.mockResolvedValue(undefined);
});
afterEach(() => {
  try {
    expect(dependencies.forbidden).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  } finally {
    vi.clearAllTimers();
    vi.useRealTimers();
    vi.restoreAllMocks();
  }
});
afterAll(() => vi.unstubAllGlobals());

async function invoke(metadata: Record<string, unknown>, recommendedRouteId: string | null) {
  // These fixtures are JSON response cases: no undefined or nonfinite values.
  const source = { routes: [], fixture: { marker: "preserved" }, ...metadata };
  const original = structuredClone(source);
  const raw = JSON.stringify(source);
  dependencies.create.mockResolvedValue({ choices: [{ message: { content: raw } }] });
  const request: Request = Object.create(requestPrototype);
  request.body = Object.freeze({ target: Object.freeze({ query: target }) });
  const response: Response = Object.create(responsePrototype);
  Object.defineProperty(response, "writableEnded", { value: false });
  const headers = vi.fn();
  const flush = vi.fn();
  const write = vi.fn((_chunk: string) => true);
  const end = vi.fn(() => response);
  response.setHeader = headers;
  response.flushHeaders = flush;
  response.write = write;
  response.end = end;
  const next = vi.fn();
  await handler(request, response, next);

  const expectedParsed = {
    ...original,
    engine_info: {
      python_service_available: false, target_smiles: null,
      python_routes_found: 0, engine: "RDKit + SMARTS template library",
    },
    access_control: {
      mode: "PUBLIC_MODE", permission_required: false, audit_logging: false,
      warning_level: "none", permissions: { routes: true, sop: true, export: true },
    },
    no_reliable_route: true,
    no_reliable_route_reason: "No route met the confidence threshold after retrosynthesis analysis. "
      + "Try a simpler target, broaden the reagent set, or increase max_steps.",
  };
  expect(dependencies.insert).toHaveBeenCalledExactlyOnceWith(dependencies.table);
  expect(dependencies.values).toHaveBeenCalledExactlyOnceWith({
    id: expectedId, target, routesJson: expectedParsed, recommendedRouteId, routeCount: 0,
  });
  expect(dependencies.conflict).toHaveBeenCalledExactlyOnceWith();
  expect(dependencies.insert.mock.invocationCallOrder[0]).toBeLessThan(dependencies.values.mock.invocationCallOrder[0]);
  expect(dependencies.values.mock.invocationCallOrder[0]).toBeLessThan(dependencies.conflict.mock.invocationCallOrder[0]);
  expect(dependencies.conflict.mock.invocationCallOrder[0]).toBeLessThan(write.mock.invocationCallOrder[0]);
  expect(headers.mock.calls).toEqual([
    ["Content-Type", "text/event-stream"], ["Cache-Control", "no-cache"], ["X-Accel-Buffering", "no"],
  ]);
  expect(flush).toHaveBeenCalledExactlyOnceWith();
  expect(write.mock.calls).toEqual([
    [`data: ${JSON.stringify({
      ...expectedParsed, _id: expectedId,
      cache: { resolve_hit: true, retro_hit: false, engine_version: "1.1.0-bfs-deterministic" },
    })}\n\n`],
    ["data: [DONE]\n\n"],
  ]);
  expect(end).toHaveBeenCalledExactlyOnceWith();
  expect(next).not.toHaveBeenCalled();
  expect(dependencies.create).toHaveBeenCalledTimes(2); // Existing empty-result retry.
  expect(dependencies.resolveGet).toHaveBeenCalledExactlyOnceWith("synthetic-resolve-key");
  expect(dependencies.retrieve).toHaveBeenCalledExactlyOnceWith("synthetic-neutral-target", false);
  expect(dependencies.index).toHaveBeenCalledExactlyOnceWith([]);
  expect(source).toStrictEqual(original);
  expect(request.body).toStrictEqual({ target: { query: target } });
  return { write, end };
}

describe("recommended route ID persistence contract", () => {
  for (const [name, metadata, expected] of [
    ["ordinary string without route-membership validation", { recommended_route_id: "synthetic-route-id" }, "synthetic-route-id"],
    ["empty string", { recommended_route_id: "" }, ""],
    ["whitespace string", { recommended_route_id: " \t\n " }, " \t\n "],
    ["omitted metadata", {}, null],
    ["null metadata", { recommended_route_id: null }, null],
    ["zero", { recommended_route_id: 0 }, null],
    ["nonzero number", { recommended_route_id: 42 }, null],
    ["false", { recommended_route_id: false }, null],
    ["true", { recommended_route_id: true }, null],
    ["empty array", { recommended_route_id: [] }, null],
    ["array", { recommended_route_id: ["synthetic-route-id"] }, null],
    ["empty object", { recommended_route_id: {} }, null],
    ["object", { recommended_route_id: { id: "synthetic-route-id" } }, null],
  ] satisfies [string, Record<string, unknown>, string | null][]) {
    it(`preserves result metadata and stores the expected dedicated field for ${name}`, async () => {
      await invoke(metadata, expected);
      expect(console.error).not.toHaveBeenCalled();
    });
  }

  it("finishes the SSE response without waiting for persistence", async () => {
    let finish = () => {};
    const pending = new Promise<void>(resolve => { finish = resolve; });
    dependencies.conflict.mockReturnValue(pending);
    try {
      await invoke({ recommended_route_id: "synthetic-pending" }, "synthetic-pending");
      expect(console.error).not.toHaveBeenCalled();
    } finally { finish(); }
  });

  it("logs a persistence rejection without changing the completed SSE response", async () => {
    let fail = (_error: Error) => {};
    const pending = new Promise<void>((_resolve, reject) => { fail = reject; });
    dependencies.conflict.mockReturnValue(pending);
    const error = new Error("synthetic persistence rejection");
    try {
      const { write, end } = await invoke({ recommended_route_id: "synthetic-rejected" }, "synthetic-rejected");
      expect(console.error).not.toHaveBeenCalled();
      fail(error);
      await Promise.resolve();
      expect(console.error).toHaveBeenCalledExactlyOnceWith("[retroPersist]", error);
      expect(write).toHaveBeenCalledTimes(2);
      expect(end).toHaveBeenCalledTimes(1);
    } finally {
      fail(error);
      await Promise.resolve();
    }
  });
});
