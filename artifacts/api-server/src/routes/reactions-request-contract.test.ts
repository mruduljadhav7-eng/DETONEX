import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { deepStrictEqual } from "node:assert/strict";
import { request as requestPrototype, response as responsePrototype, type Request, type Response } from "express";

const external = vi.hoisted(() => {
  const forbidden = vi.fn(() => { throw new Error("Unexpected external operation"); });
  vi.stubGlobal("fetch", forbidden);
  return { forbidden, analyze: vi.fn(), history: vi.fn() };
});
vi.mock("../lib/reactionEngine", () => ({ analyzeReaction: external.analyze }));
vi.mock("../lib/reactionHistory", () => ({
  addToHistory: external.history, getHistory: external.forbidden,
  getReactionById: external.forbidden, clearHistory: external.forbidden,
}));
vi.mock("openai", () => ({ default: class {
  chat = { completions: { create: external.forbidden } };
} }));
vi.mock("@workspace/db", () => ({ db: {
  insert: external.forbidden, select: external.forbidden, delete: external.forbidden,
} }));
vi.mock("@workspace/db/schema", () => ({ retroRoutesTable: {}, retroFeedbackTable: {} }));
vi.mock("../data/chemicals", () => ({ CHEMICALS: [] }));
vi.mock("../prompts/retrosynthesis", () => ({ RETROSYNTHESIS_SYSTEM_PROMPT: "synthetic" }));
vi.mock("../prompts/optimisation", () => ({ OPTIMISATION_SYSTEM_PROMPT: "synthetic" }));
vi.mock("../prompts/scan", () => ({ SCAN_REACTION_SYSTEM_PROMPT: "synthetic" }));
vi.mock("../lib/literatureCorpus", () => ({ retrieveDocs: external.forbidden, buildDocIndex: external.forbidden }));
vi.mock("../lib/lruCache", () => ({
  LRUCache: class { get = external.forbidden; set = external.forbidden; },
  cacheKey: external.forbidden,
}));
// The real generated validator and production refinement are imported by this router.
import router from "./reactions";

const registration = router.stack.filter(layer => layer.route?.path === "/reactions/test")
  .flatMap(layer => layer.route?.stack ?? []).find(layer => layer.method === "post");
if (!registration) throw new Error("POST /reactions/test is not registered");
const handler = registration.handle;
const result = { id: "synthetic-result", marker: ["response preserved"] };
const base = () => ({
  hypothesis: "Synthetic contract fixture",
  chemicals: [{ chemicalId: "synthetic-neutral", amount: 1, unit: "g" }],
});
const expectedInput = () => ({
  ...base(), equipment: [], temperature: undefined, pressure: undefined,
  catalyst: undefined, atmosphere: "air", stirring: "none", equipmentParams: {},
});

function freeze(value: unknown): void {
  if (value && typeof value === "object") {
    for (const child of Object.values(value)) freeze(child);
    Object.freeze(value);
  }
}

beforeEach(() => {
  vi.clearAllMocks();
  external.analyze.mockReset().mockResolvedValue(result);
  external.history.mockReset().mockResolvedValue(undefined);
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => {
  try { expect(external.forbidden).not.toHaveBeenCalled(); }
  finally { vi.restoreAllMocks(); }
});
afterAll(() => vi.unstubAllGlobals());

async function invoke(body: unknown) {
  // structuredClone preserves Infinity/NaN; JSON serialization would corrupt these fixtures.
  const before = structuredClone(body);
  freeze(body);
  const request: Request = Object.create(requestPrototype);
  request.body = body;
  const response: Response = Object.create(responsePrototype);
  const status = vi.fn((_code: number) => response);
  const json = vi.fn((_payload: unknown) => response);
  response.status = status;
  response.json = json;
  const next = vi.fn();
  await handler(request, response, next);
  deepStrictEqual(body, before);
  expect(request.body).toBe(body);
  expect(next).not.toHaveBeenCalled();
  expect(json).toHaveBeenCalledTimes(1);
  return { status, json };
}

async function accepted(patch: Record<string, unknown>, expected: Record<string, unknown>) {
  const { status, json } = await invoke({ ...base(), ...patch });
  expect(status).not.toHaveBeenCalled();
  expect(json).toHaveBeenCalledExactlyOnceWith(result);
  expect(json.mock.calls[0][0]).toBe(result);
  // Node's comparison handles own constructor keys without treating them as type metadata.
  deepStrictEqual(external.analyze.mock.calls, [[{ ...expectedInput(), ...expected }]]);
  deepStrictEqual(external.history.mock.calls, [[result, { ...expectedInput(), ...expected }]]);
  deepStrictEqual(external.history.mock.calls[0][1], external.analyze.mock.calls[0][0]);
  expect(external.analyze.mock.invocationCallOrder[0]).toBeLessThan(external.history.mock.invocationCallOrder[0]);
  expect(external.history.mock.invocationCallOrder[0]).toBeLessThan(json.mock.invocationCallOrder[0]);
}

async function rejected(patch: Record<string, unknown>, paths: string[][], custom = false) {
  const { status, json } = await invoke({ ...base(), ...patch });
  expect(status).toHaveBeenCalledExactlyOnceWith(400);
  expect(external.analyze).not.toHaveBeenCalled();
  expect(external.history).not.toHaveBeenCalled();
  expect(json).toHaveBeenCalledExactlyOnceWith({ error: "InvalidRequest", message: expect.any(String) });
  const payload = json.mock.calls[0][0];
  if (!payload || typeof payload !== "object" || !("message" in payload) || typeof payload.message !== "string") {
    throw new Error("Missing validation message");
  }
  const issues: { path: string[]; code: string; message: string }[] = JSON.parse(payload.message);
  expect(issues.map(issue => issue.path)).toEqual(paths);
  if (custom) expect(issues).toEqual(paths.map(path => ({
    code: "custom", path, message: "Equipment parameter values must be finite numbers",
  })));
}

describe("reaction request contract", () => {
  it("preserves omitted defaults", async () => { await accepted({}, {}); });
  it("preserves null string defaults", async () => { await accepted({ atmosphere: null, stirring: null }, {}); });
  for (const field of ["atmosphere", "stirring"]) {
    it(`${field} explicit undefined retains default`, async () => { await accepted({ [field]: undefined }, {}); });
    for (const value of ["", " \t\n ", "  arbitrary free-form text  "]) {
      it(`${field} preserves ${JSON.stringify(value)}`, async () => { await accepted({ [field]: value }, { [field]: value }); });
    }
    for (const value of [0, false, [], {}]) {
      it(`rejects structural ${field} ${JSON.stringify(value)}`, async () => { await rejected({ [field]: value }, [[field]]); });
    }
  }
  for (const equipmentParams of [{}, { "arbitrary equipment": {} }, {
    "equipment / alpha": { zero: 0, negative: -2, decimal: 0.25, large: Number.MAX_VALUE, "any parameter !": -0 },
    "second equipment": { small: Number.MIN_VALUE },
  }]) {
    it(`preserves numeric records ${JSON.stringify(equipmentParams)}`, async () => {
      await accepted({ equipmentParams }, { equipmentParams });
    });
  }
  it("preserves undefined equipment default", async () => { await accepted({ equipmentParams: undefined }, {}); });
  for (const value of [null, [], "record", 1, true]) {
    it(`rejects outer equipment shape ${JSON.stringify(value)}`, async () => { await rejected({ equipmentParams: value }, [["equipmentParams"]]); });
  }
  for (const value of [null, [], "record", 1, false]) {
    it(`rejects structural inner equipment ${JSON.stringify(value)}`, async () => {
      await rejected({ equipmentParams: { fixture: value } }, [["equipmentParams", "fixture"]]);
    });
  }
  for (const value of ["2", true, null, {}, [], NaN, undefined]) {
    it(`rejects numeric leaf ${String(value)}`, async () => {
      await rejected({ equipmentParams: { fixture: { parameter: value } } }, [["equipmentParams", "fixture", "parameter"]]);
    });
  }
  for (const value of [Infinity, -Infinity]) {
    it(`rejects infinity ${value} at its exact path`, async () => {
      await rejected({ equipmentParams: { "fixture / A": { "parameter !": value } } }, [["equipmentParams", "fixture / A", "parameter !"]], true);
    });
  }
  it("rejects infinity across multiple leaves without partial execution", async () => {
    await rejected({ equipmentParams: { first: { a: Infinity, b: -Infinity, valid: 0 }, second: { c: Infinity } } }, [
      ["equipmentParams", "first", "a"], ["equipmentParams", "first", "b"], ["equipmentParams", "second", "c"],
    ], true);
  });
  it("preserves other request fields and strips unknown fields from engine/history inputs", async () => {
    const fields = { equipment: ["fixture", "fixture"], temperature: -4.5, pressure: 0, catalyst: " synthetic " };
    await accepted({ ...fields, ignored: { unchanged: true }, chemicals: [{ ...base().chemicals[0], extra: "ignored" }] }, fields);
  });
  it.each(["hypothesis", "chemicals"])("still requires %s", async field => {
    await rejected({ [field]: undefined }, [[field]]);
  });
  it("preserves the empty chemical list error", async () => {
    const { status, json } = await invoke({ ...base(), chemicals: [] });
    expect(status).toHaveBeenCalledExactlyOnceWith(400);
    expect(json).toHaveBeenCalledExactlyOnceWith({ error: "InvalidRequest", message: "At least one chemical is required" });
    expect(external.analyze).not.toHaveBeenCalled();
    expect(external.history).not.toHaveBeenCalled();
  });
  it("preserves the engine error envelope", async () => {
    external.analyze.mockRejectedValueOnce(new Error("synthetic failure"));
    const { status, json } = await invoke(base());
    expect(status).toHaveBeenCalledExactlyOnceWith(500);
    expect(json).toHaveBeenCalledExactlyOnceWith({ error: "InternalError", message: "Failed to analyze reaction" });
    expect(external.analyze).toHaveBeenCalledExactlyOnceWith(expectedInput());
    expect(external.history).not.toHaveBeenCalled();
  });
  it("preserves successful response when mocked history rejects", async () => {
    external.history.mockRejectedValueOnce(new Error("synthetic history failure"));
    await accepted({}, {});
    expect(console.error).toHaveBeenCalledWith("[addToHistory]", expect.any(Error));
  });
});

function expectOwnEquipment(actual: unknown, expected: Record<string, Record<string, number>>) {
  if (!actual || typeof actual !== "object") throw new Error("Missing equipment record");
  expect(Object.getPrototypeOf(actual)).toBe(Object.prototype);
  expect(Object.keys(actual)).toEqual(Object.keys(expected));
  for (const [equipmentKey, expectedParameters] of Object.entries(expected)) {
    const equipmentProperty = Object.getOwnPropertyDescriptor(actual, equipmentKey);
    expect(equipmentProperty).toMatchObject({ enumerable: true });
    expect(equipmentProperty).not.toHaveProperty("get");
    const parameters: unknown = equipmentProperty?.value;
    if (!parameters || typeof parameters !== "object") throw new Error("Missing parameter record");
    expect(Object.getPrototypeOf(parameters)).toBe(Object.prototype);
    expect(Object.keys(parameters)).toEqual(Object.keys(expectedParameters));
    for (const [parameterKey, value] of Object.entries(expectedParameters)) {
      const property = Object.getOwnPropertyDescriptor(parameters, parameterKey);
      expect(property).toMatchObject({ enumerable: true });
      expect(property).not.toHaveProperty("get");
      expect(property?.value).toBe(value);
    }
  }
}

describe("own equipment keys", () => {
  let prototypeBefore: PropertyDescriptorMap;
  beforeEach(() => { prototypeBefore = Object.getOwnPropertyDescriptors(Object.prototype); });
  afterEach(() => {
    deepStrictEqual(Object.getOwnPropertyDescriptors(Object.prototype), prototypeBefore);
    expect(Object.getPrototypeOf(Object.prototype)).toBeNull();
  });

  const finiteFixtures = [
    '{"fixture":{"__proto__":1}}',
    '{"__proto__":{"parameter":-2.5}}',
    '{"__proto__":{"__proto__":0}}',
    '{"__proto__":{}}',
    '{"constructor":{"prototype":3,"constructor":4,"__proto__":5},"prototype":{"constructor":6,"prototype":7}}',
    '{"normal":{"first":-0,"__proto__":0.25,"last":2},"__proto__":{"constructor":-3,"prototype":4},"tail":{}}',
  ];
  it.each(finiteFixtures)("preserves finite own keys: %s", async text => {
    // JSON.parse creates own data properties, including __proto__, without invoking its setter.
    const equipmentParams: Record<string, Record<string, number>> = JSON.parse(text);
    const expected: Record<string, Record<string, number>> = JSON.parse(text);
    expectOwnEquipment(equipmentParams, expected);
    await accepted({ equipmentParams }, { equipmentParams: expected });
    expectOwnEquipment(equipmentParams, expected);
    expect(Object.isFrozen(equipmentParams)).toBe(true);
    for (const record of Object.values(equipmentParams)) expect(Object.isFrozen(record)).toBe(true);
    expectOwnEquipment(external.analyze.mock.calls[0][0].equipmentParams, expected);
    expectOwnEquipment(external.history.mock.calls[0][1].equipmentParams, expected);
    expect(external.analyze.mock.calls[0][0].equipmentParams).not.toBe(equipmentParams);
  });

  for (const [equipmentKey, parameterKey] of [
    ["fixture", "__proto__"], ["__proto__", "parameter"], ["__proto__", "__proto__"],
    ["constructor", "prototype"], ["prototype", "constructor"],
  ]) {
    for (const value of [Infinity, -Infinity, NaN]) {
      it(`rejects own-key nonfinite ${equipmentKey}/${parameterKey}/${String(value)}`, async () => {
        // Computed keys are own properties; literal __proto__: syntax would change the prototype.
        const equipmentParams = { [equipmentKey]: { [parameterKey]: value } };
        expect(Object.hasOwn(equipmentParams, equipmentKey)).toBe(true);
        expect(Object.hasOwn(equipmentParams[equipmentKey], parameterKey)).toBe(true);
        expect(Object.getPrototypeOf(equipmentParams)).toBe(Object.prototype);
        expect(Object.getPrototypeOf(equipmentParams[equipmentKey])).toBe(Object.prototype);
        await rejected({ equipmentParams }, [["equipmentParams", equipmentKey, parameterKey]], !Number.isNaN(value));
        expect(Object.getPrototypeOf(equipmentParams)).toBe(Object.prototype);
        expect(Object.getPrototypeOf(equipmentParams[equipmentKey])).toBe(Object.prototype);
      });
    }
  }

  for (const value of [null, [], "record", 1, false]) {
    it(`rejects own __proto__ equipment container ${JSON.stringify(value)}`, async () => {
      await rejected({ equipmentParams: { ["__proto__"]: value } }, [["equipmentParams", "__proto__"]]);
    });
  }
  for (const [equipmentKey, parameterKey] of [
    ["fixture", "__proto__"], ["__proto__", "parameter"], ["__proto__", "__proto__"],
  ]) {
    for (const value of [null, [], {}, "2", false, undefined]) {
      it(`rejects own-key malformed leaf ${equipmentKey}/${parameterKey}/${String(value)}`, async () => {
        await rejected({ equipmentParams: { [equipmentKey]: { [parameterKey]: value } } }, [["equipmentParams", equipmentKey, parameterKey]]);
      });
    }
  }
  it("reports all ordinary and reserved nonfinite paths together", async () => {
    const equipmentParams = {
      ordinary: { valid: 0, ["__proto__"]: Infinity, last: -Infinity },
      ["__proto__"]: { parameter: -Infinity, ["__proto__"]: Infinity },
      constructor: { prototype: Infinity },
    };
    await rejected({ equipmentParams }, [
      ["equipmentParams", "ordinary", "__proto__"], ["equipmentParams", "ordinary", "last"],
      ["equipmentParams", "__proto__", "parameter"], ["equipmentParams", "__proto__", "__proto__"],
      ["equipmentParams", "constructor", "prototype"],
    ], true);
  });
});
