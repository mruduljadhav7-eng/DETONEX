import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { request as requestPrototype, response as responsePrototype, type Request, type Response } from "express";

const external = vi.hoisted(() => ({
  select: vi.fn(), from: vi.fn(), insert: vi.fn(), values: vi.fn(), returning: vi.fn(),
  orderBy: vi.fn(), uuid: vi.fn(), fetch: vi.fn(),
  table: { name: "synthetic_custom_materials", createdAt: "synthetic_created_at" },
  catalog: new Array<{ id: string; name: string; formula: string; synonyms?: string[] }>(),
}));
vi.mock("@workspace/db", () => ({ db: { select: external.select, insert: external.insert } }));
vi.mock("@workspace/db/schema", () => ({ customMaterialsTable: external.table }));
vi.mock("../data/chemicals.index", () => ({ ALL_CHEMICALS: external.catalog }));
vi.mock("crypto", () => ({ randomUUID: external.uuid }));
import router from "./chemicals";

const registration = router.stack
  .filter(layer => layer.route?.path === "/custom-materials")
  .flatMap(layer => layer.route?.stack ?? [])
  .find(layer => layer.method === "post");
if (!registration) throw new Error("POST /custom-materials is not registered");
const handler = registration.handle;
const events: string[] = [];
let capturedInsert: Record<string, unknown> | undefined;
let expectedFetchCalls = 0;
const record = {
  id: "00000000-0000-4000-8000-000000000001", name: "Synthetic material",
  materialClass: "undefined_extract", compositionMode: "undefined",
  knownComponents: [], pretreatment: [], sourceNote: null,
  dbStatus: "custom_material", activeHypothesis: null, reviewRequired: true,
};
const inserted = { ...record, createdAt: new Date("2026-01-01T00:00:00.000Z") };
const chemical = {
  id: "custom_00000000-0000-4000-8000-000000000001", name: "Synthetic material",
  iupacName: undefined, formula: "—", category: "custom", state: "solid", color: "#b68a5b",
  description: "Custom material (undefined_extract; undefined)", molarMass: undefined,
  hazardLevel: "medium", source: "custom", synonyms: [], isCustom: true,
  customMaterialId: record.id, materialClass: "undefined_extract",
  compositionMode: "undefined", reviewRequired: true,
};

beforeEach(() => {
  vi.resetAllMocks();
  events.length = 0;
  external.catalog.length = 0;
  capturedInsert = undefined;
  expectedFetchCalls = 0;
  vi.spyOn(console, "error").mockImplementation(() => {});
  external.fetch.mockImplementation(() => { throw new Error("Unexpected fetch"); });
  vi.stubGlobal("fetch", external.fetch);
  external.select.mockImplementation(() => {
    events.push("select");
    return { from: external.from };
  });
  external.from.mockImplementation(async () => { events.push("from"); return []; });
  external.uuid.mockImplementation(() => { events.push("uuid"); return record.id; });
  external.insert.mockImplementation(() => {
    events.push("insert");
    return { values: external.values };
  });
  external.values.mockImplementation((value: Record<string, unknown>) => {
    events.push("values");
    capturedInsert = value;
    return { returning: external.returning };
  });
  external.returning.mockImplementation(async () => {
    events.push("returning");
    if (!capturedInsert) throw new Error("No insert values captured");
    return [{ ...capturedInsert, createdAt: inserted.createdAt }];
  });
});
afterEach(() => {
  try { expect(external.fetch).toHaveBeenCalledTimes(expectedFetchCalls); }
  finally { vi.unstubAllGlobals(); vi.restoreAllMocks(); }
});

async function invoke(body: unknown, status: number, payload: unknown, operations: string[]) {
  // Inherit Express's interfaces without creating an app, server or socket.
  const request: Request = Object.create(requestPrototype);
  request.body = body;
  const response: Response = Object.create(responsePrototype);
  const sendStatus = vi.fn((code: number) => {
    events.push(`status:${code}`);
    return response;
  });
  const sendJson = vi.fn((_payload: unknown) => { events.push("json"); return response; });
  response.status = sendStatus;
  response.json = sendJson;
  const next = vi.fn();
  await handler(request, response, next);
  expect(sendStatus).toHaveBeenCalledExactlyOnceWith(status);
  expect(sendJson).toHaveBeenCalledExactlyOnceWith(payload);
  expect(sendJson.mock.calls[0]).toStrictEqual([payload]);
  expect(next).not.toHaveBeenCalled();
  // Exact ordering also rules out database work or a second response after json.
  expect(events).toEqual([...operations, `status:${status}`, "json"]);
  expect(external.select).toHaveBeenCalledTimes(operations.includes("select") ? 1 : 0);
  expect(external.from).toHaveBeenCalledTimes(operations.includes("from") ? 1 : 0);
  expect(external.uuid).toHaveBeenCalledTimes(operations.includes("uuid") ? 1 : 0);
  expect(external.insert).toHaveBeenCalledTimes(operations.includes("insert") ? 1 : 0);
  expect(external.values).toHaveBeenCalledTimes(operations.includes("values") ? 1 : 0);
  expect(external.returning).toHaveBeenCalledTimes(operations.includes("returning") ? 1 : 0);
  expect(external.orderBy).not.toHaveBeenCalled();
  if (operations.includes("select")) expect(external.select).toHaveBeenCalledWith();
  if (operations.includes("from")) expect(external.from).toHaveBeenCalledWith(external.table);
  if (operations.includes("insert")) expect(external.insert).toHaveBeenCalledWith(external.table);
  if (operations.includes("returning")) expect(external.returning).toHaveBeenCalledWith();
}

const insertion = ["select", "from", "uuid", "insert", "values", "returning"];

function readRows(rows: unknown[]) {
  external.from.mockImplementation(() => {
    events.push("from");
    return Object.assign(Promise.resolve(rows), { orderBy: external.orderBy });
  });
  external.orderBy.mockImplementation(async () => { events.push("orderBy"); return rows; });
}

async function invokeGet(routePath: string, query: Record<string, string>, payload: unknown,
  operations: string[], status?: number) {
  const layer = router.stack.filter(item => item.route?.path === routePath)
    .flatMap(item => item.route?.stack ?? []).find(item => item.method === "get");
  if (!layer) throw new Error(`GET ${routePath} is not registered`);
  const request: Request = Object.create(requestPrototype);
  Object.defineProperty(request, "query", { value: query });
  const response: Response = Object.create(responsePrototype);
  const sendStatus = vi.fn((code: number) => { events.push(`status:${code}`); return response; });
  const sendJson = vi.fn((_payload: unknown) => { events.push("json"); return response; });
  response.status = sendStatus;
  response.json = sendJson;
  const next = vi.fn();
  await layer.handle(request, response, next);
  expect(sendJson).toHaveBeenCalledExactlyOnceWith(payload);
  expect(sendJson.mock.calls[0]).toStrictEqual([payload]);
  if (status === undefined) expect(sendStatus).not.toHaveBeenCalled();
  else expect(sendStatus).toHaveBeenCalledExactlyOnceWith(status);
  expect(next).not.toHaveBeenCalled();
  expect(events).toEqual([...operations, ...(status === undefined ? [] : [`status:${status}`]), "json"]);
  expect(external.select).toHaveBeenCalledTimes(operations.includes("select") ? 1 : 0);
  expect(external.from).toHaveBeenCalledTimes(operations.includes("from") ? 1 : 0);
  expect(external.orderBy).toHaveBeenCalledTimes(operations.includes("orderBy") ? 1 : 0);
  if (operations.includes("from")) expect(external.from).toHaveBeenCalledWith(external.table);
  for (const mock of [external.uuid, external.insert, external.values, external.returning]) {
    expect(mock).not.toHaveBeenCalled();
  }
  return sendJson.mock.calls[0]?.[0];
}

function freezeNested(value: unknown): void {
  if (value !== null && typeof value === "object") {
    Object.values(value).forEach(freezeNested);
    Object.freeze(value);
  }
}

describe("POST /custom-materials response and database flow", () => {
  it.each([undefined, {}, { name: "" }, { name: " \t " }])(
    "preserves missing/blank name rejection without DB work %#", async body => {
      await invoke(body, 400, { error: "name is required" }, []);
    });

  it.each([
    { input: "Synthetic material", stored: "Synthetic material", knownComponents: [] },
    { input: "  sYnThEtIc MaTeRiAl\t", stored: " Synthetic material ", knownComponents: null },
  ])("preserves duplicate detection and the complete existing envelope %#", async example => {
    const existing = { ...inserted, name: example.stored, knownComponents: example.knownComponents };
    external.from.mockImplementation(async () => { events.push("from"); return [existing]; });
    await invoke({ name: example.input }, 200, {
      material: existing, chemical: { ...chemical, name: example.stored }, deduped: true,
    }, ["select", "from"]);
  });

  it.each([{}, { known_components: [], pretreatment: [] }])(
    "preserves omitted/empty components, defaults and the new-material envelope %#", async fields => {
      const body = { name: "  Synthetic material\t", ...fields };
      const before = structuredClone(body);
      await invoke(body, 201, { material: inserted, chemical, deduped: false }, insertion);
      expect(external.values).toHaveBeenCalledExactlyOnceWith(record);
      expect(body).toEqual(before);
    });

  it("preserves explicit metadata and pretreatment filtering in the insert", async () => {
    const explicit = {
      ...record, materialClass: "mixture", compositionMode: "approximate",
      pretreatment: ["  synthetic preparation  "], sourceNote: "Synthetic source",
      activeHypothesis: "Synthetic hypothesis", reviewRequired: false,
    };
    const row = { ...explicit, createdAt: inserted.createdAt };
    const body = {
      name: " Synthetic material ", material_class: "mixture", composition_mode: "approximate",
      known_components: [], pretreatment: ["", " \t", null, 3, "  synthetic preparation  "],
      source_note: "Synthetic source", active_hypothesis: "Synthetic hypothesis", review_required: false,
    };
    const before = structuredClone(body);
    await invoke(body, 201, {
      material: row, chemical: { ...chemical, materialClass: "mixture", compositionMode: "approximate",
        description: "Synthetic source", reviewRequired: false }, deduped: false,
    }, insertion);
    expect(external.values).toHaveBeenCalledExactlyOnceWith(explicit);
    expect(body).toEqual(before);
  });

  it.each([
    { reason: new Error("Synthetic select failure"), message: "Synthetic select failure" },
    { reason: null, message: "Failed to save custom material" },
  ])("preserves select rejection without insertion %#", async ({ reason, message }) => {
    external.from.mockImplementation(async () => { events.push("from"); throw reason; });
    await invoke({ name: record.name }, 500, { error: message }, ["select", "from"]);
  });

  it.each([
    { reason: new Error("Synthetic insert failure"), message: "Synthetic insert failure" },
    { reason: null, message: "Failed to save custom material" },
  ])("preserves insert rejection after the expected write attempt %#", async ({ reason, message }) => {
    external.returning.mockImplementation(async () => { events.push("returning"); throw reason; });
    await invoke({ name: record.name }, 500, { error: message }, insertion);
    expect(external.values).toHaveBeenCalledExactlyOnceWith(record);
  });
});

describe("custom-material component contract", () => {
  it("defect regression: inserts canonical objects and projects their names", async () => {
    const input = [{ name: "  Synthetic A  ", fraction_note: "  descriptive only  ", extra: { source: "fixture" } }];
    const expected = [{ name: "Synthetic A", fraction_note: "  descriptive only  ", extra: { source: "fixture" } }];
    const body = { name: record.name, known_components: input };
    const before = structuredClone(body);
    freezeNested(body);
    await invoke(body, 201, {
      material: { ...inserted, knownComponents: expected },
      chemical: { ...chemical, synonyms: ["Synthetic A"] }, deduped: false,
    }, insertion);
    expect(capturedInsert).toStrictEqual({ ...record, knownComponents: expected });
    expect(external.values).toHaveBeenCalledExactlyOnceWith({ ...record, knownComponents: expected });
    expect(capturedInsert?.knownComponents).not.toBe(input);
    expect(body).toStrictEqual(before);
  });

  const validInputs = [
    { input: undefined, expected: [], names: [] },
    { input: null, expected: [], names: [] },
    { input: [], expected: [], names: [] },
    { input: ["  Synthetic A ", "Synthetic A"], expected: [{ name: "Synthetic A" }, { name: "Synthetic A" }], names: ["Synthetic A", "Synthetic A"] },
    { input: [{ name: " Synthetic A " }, { name: "Synthetic B", fraction_note: "" }],
      expected: [{ name: "Synthetic A" }, { name: "Synthetic B", fraction_note: "" }], names: ["Synthetic A", "Synthetic B"] },
    { input: [" Synthetic A ", { name: " Synthetic B ", fraction_note: " \t " }, { name: "Synthetic A", fraction_note: "unknown amount" }],
      expected: [{ name: "Synthetic A" }, { name: "Synthetic B", fraction_note: " \t " }, { name: "Synthetic A", fraction_note: "unknown amount" }],
      names: ["Synthetic A", "Synthetic B", "Synthetic A"] },
  ];
  it.each(validInputs)("canonicalizes valid input without mutation, loss or reordering %#", async ({ input, expected, names }) => {
    const body = { name: record.name, known_components: input };
    const before = structuredClone(body);
    freezeNested(body);
    await invoke(body, 201, {
      material: { ...inserted, knownComponents: expected },
      chemical: { ...chemical, synonyms: names }, deduped: false,
    }, insertion);
    expect(capturedInsert).toStrictEqual({ ...record, knownComponents: expected });
    expect(external.values).toHaveBeenCalledExactlyOnceWith({ ...record, knownComponents: expected });
    expect(body).toStrictEqual(before);
  });

  it.each(["PRIVATE_COMPONENT", 42, true, {}, { name: "PRIVATE_COMPONENT" }])(
    "rejects non-array input after SELECT and before UUID or INSERT %#", async input => {
      await invoke({ name: record.name, known_components: input }, 400,
        { error: "known_components must be an array" }, ["select", "from"]);
    });

  const malformedNames: unknown[] = [null, undefined, false, 42, "", " \t ", [], {},
    { name: null }, { name: false }, { name: 42 }, { name: [] }, { name: {} }, { name: "" }, { name: " \t " }];
  it.each(malformedNames.map(input => ({ input })))(
    "rejects the whole array at a malformed name without partially inserting %#", async ({ input }) => {
      const body = { name: record.name, known_components: ["Valid first", input, { name: "Valid last" }] };
      const before = structuredClone(body);
      freezeNested(body);
      await invoke(body, 400, {
        error: "known_components[1] must be a nonblank string or an object with a nonblank string name",
      }, ["select", "from"]);
      expect(body).toStrictEqual(before);
    });

  it.each([null, undefined, 0, false, [], {}].map(note => ({ note })))(
    "rejects a present non-string fraction_note without echoing submitted data %#", async ({ note }) => {
      const body = { name: record.name, known_components: [{ name: "PRIVATE_COMPONENT", fraction_note: note }] };
      const before = structuredClone(body);
      await invoke(body, 400, { error: "known_components[0].fraction_note must be a string" }, ["select", "from"]);
      expect(body).toStrictEqual(before);
    });

  it("defect regression: rejects invalid components rather than partially inserting", async () => {
    await invoke({ name: record.name, known_components: ["Valid first", { name: "PRIVATE_COMPONENT", fraction_note: null }] },
      400, { error: "known_components[1].fraction_note must be a string" }, ["select", "from"]);
  });

  // Name validation wins before SELECT; deduplication wins before unused components are parsed.
  it("keeps name validation ahead of component validation and database access", async () => {
    await invoke({ name: " \t ", known_components: 42 }, 400, { error: "name is required" }, []);
  });
  it.each([42, [null], [{ name: "unused", fraction_note: null }]].map(input => ({ input })))(
    "deduplicates an existing name without validating unused replacement components %#", async ({ input }) => {
      const row = { ...inserted, name: " Synthetic material ", knownComponents: [{ name: " Stored component ", fraction_note: " original note " }] };
      const before = structuredClone(row);
      freezeNested(row);
      readRows([row]);
      await invoke({ name: " SYNTHETIC MATERIAL ", known_components: input }, 200, {
        material: row, chemical: { ...chemical, name: row.name, synonyms: ["Stored component"] }, deduped: true,
      }, ["select", "from"]);
      expect(row).toStrictEqual(before);
    });

  it("defect regression: maps canonical stored components into synonyms", async () => {
    const row = { ...inserted, knownComponents: [{ name: " Synthetic A ", fraction_note: "exact text" }] };
    readRows([row]);
    await invokeGet("/chemicals", {}, [{ ...chemical, synonyms: ["Synthetic A"] }], ["select", "from", "orderBy"]);
  });

  const storedCases = [
    { stored: null, names: [] }, { stored: undefined, names: [] }, { stored: "not an array", names: [] },
    { stored: 42, names: [] }, { stored: { name: "not an array" }, names: [] },
    { stored: [" Legacy ", "Legacy", " \t "], names: ["Legacy", "Legacy"] },
    { stored: [{ name: " Canonical ", fraction_note: "raw note" }, { name: "Canonical" }], names: ["Canonical", "Canonical"] },
    { stored: [null, {}, [], 42, false, { name: 42 }, "", { name: " " }, { name: " Canonical ", fraction_note: 42 }, " Legacy ", { name: "Canonical", extra: null }],
      names: ["Canonical", "Legacy", "Canonical"] },
  ];
  it.each(storedCases)("projects only valid stored names while preserving raw rows %#", async ({ stored, names }) => {
    const row = { ...inserted, knownComponents: stored };
    const before = structuredClone(row);
    freezeNested(row);
    readRows([row]);
    await invokeGet("/chemicals", {}, [{ ...chemical, synonyms: names }], ["select", "from", "orderBy"]);
    expect(row).toStrictEqual(before);
  });

  it("defect regression: resolves a canonical component locally without fetch", async () => {
    readRows([{ ...inserted, knownComponents: [{ name: " Synthetic A ", fraction_note: "note" }] }]);
    await invokeGet("/chemicals/lookup", { q: "  sYnThEtIc A  " },
      { source: "custom", compound: { ...chemical, synonyms: ["Synthetic A"] } }, ["select", "from"]);
  });

  it.each([
    { components: [" Synthetic A "], names: ["Synthetic A"] },
    { components: [null, {}, { name: 42 }, { name: " Synthetic A ", fraction_note: null }, "Synthetic A"], names: ["Synthetic A", "Synthetic A"] },
  ])("malformed stored entries cannot hide a later valid local match %#", async ({ components, names }) => {
    const rows = [
      { ...inserted, id: "earlier", name: "Other material", knownComponents: [null, {}, { name: 42 }, ["bad"]] },
      { ...inserted, knownComponents: components },
    ];
    const before = structuredClone(rows);
    freezeNested(rows);
    readRows(rows);
    await invokeGet("/chemicals/lookup", { q: " sYnThEtIc A " },
      { source: "custom", compound: { ...chemical, synonyms: names } }, ["select", "from"]);
    expect(rows).toStrictEqual(before);
  });

  it("retains seed-match precedence without a database read", async () => {
    const seed = { id: "seed", name: "Synthetic A", formula: "X", synonyms: [] };
    external.catalog.push(seed);
    readRows([{ ...inserted, knownComponents: [{ name: "Synthetic A" }] }]);
    await invokeGet("/chemicals/lookup", { q: " synthetic a " }, { source: "local", compound: seed }, []);
  });
  it("retains material-name lookup with malformed component storage", async () => {
    readRows([{ ...inserted, knownComponents: { invalid: true } }]);
    await invokeGet("/chemicals/lookup", { q: " SYNTHETIC MATERIAL " }, { source: "custom", compound: chemical }, ["select", "from"]);
  });
  it("returns raw custom-material rows with original component data and notes", async () => {
    const rows = [{ ...inserted, knownComponents: [{ name: " Untrimmed ", fraction_note: " \t ", extra: { flag: true } }, " Legacy ", null, { name: 42 }] }];
    const before = structuredClone(rows);
    freezeNested(rows);
    readRows(rows);
    const result = await invokeGet("/custom-materials", {}, rows, ["select", "from", "orderBy"]);
    expect(result).toBe(rows);
    expect(rows).toStrictEqual(before);
  });

  it("retains PubChem no-match fallback using only mocked fetch", async () => {
    readRows([{ ...inserted, knownComponents: [null, {}, { name: 42 }] }]);
    expectedFetchCalls = 3;
    external.fetch.mockImplementation(async () => { events.push("fetch"); return { ok: false }; });
    await invokeGet("/chemicals/lookup", { q: "Unknown synthetic" },
      { error: 'Compound "Unknown synthetic" not found on PubChem' }, ["select", "from", "fetch", "fetch", "fetch"], 404);
    expect(external.fetch.mock.calls.map(call => call[0])).toEqual([
      "https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/name/Unknown%20synthetic/cids/JSON",
      "https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/name/UNKNOWN%20SYNTHETIC/cids/JSON",
      "https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/name/Unknown-synthetic/cids/JSON",
    ]);
  });
});
