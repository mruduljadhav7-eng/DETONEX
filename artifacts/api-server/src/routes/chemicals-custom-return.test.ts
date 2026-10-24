import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { request as requestPrototype, response as responsePrototype, type Request, type Response } from "express";

const external = vi.hoisted(() => ({
  select: vi.fn(), from: vi.fn(), insert: vi.fn(), values: vi.fn(), returning: vi.fn(),
  uuid: vi.fn(), fetch: vi.fn(), table: { name: "synthetic_custom_materials" },
}));
vi.mock("@workspace/db", () => ({ db: { select: external.select, insert: external.insert } }));
vi.mock("@workspace/db/schema", () => ({ customMaterialsTable: external.table }));
vi.mock("../data/chemicals.index", () => ({ ALL_CHEMICALS: [] }));
vi.mock("crypto", () => ({ randomUUID: external.uuid }));
import router from "./chemicals";

const registration = router.stack
  .filter(layer => layer.route?.path === "/custom-materials")
  .flatMap(layer => layer.route?.stack ?? [])
  .find(layer => layer.method === "post");
if (!registration) throw new Error("POST /custom-materials is not registered");
const handler = registration.handle;
const events: string[] = [];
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
  external.values.mockImplementation(() => {
    events.push("values");
    return { returning: external.returning };
  });
  external.returning.mockImplementation(async () => { events.push("returning"); return [inserted]; });
});
afterEach(() => {
  try { expect(external.fetch).not.toHaveBeenCalled(); }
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
  expect(next).not.toHaveBeenCalled();
  // Exact ordering also rules out database work or a second response after json.
  expect(events).toEqual([...operations, `status:${status}`, "json"]);
  expect(external.select).toHaveBeenCalledTimes(operations.includes("select") ? 1 : 0);
  expect(external.from).toHaveBeenCalledTimes(operations.includes("from") ? 1 : 0);
  expect(external.uuid).toHaveBeenCalledTimes(operations.includes("uuid") ? 1 : 0);
  expect(external.insert).toHaveBeenCalledTimes(operations.includes("insert") ? 1 : 0);
  expect(external.values).toHaveBeenCalledTimes(operations.includes("values") ? 1 : 0);
  expect(external.returning).toHaveBeenCalledTimes(operations.includes("returning") ? 1 : 0);
  if (operations.includes("select")) expect(external.select).toHaveBeenCalledWith();
  if (operations.includes("from")) expect(external.from).toHaveBeenCalledWith(external.table);
  if (operations.includes("insert")) expect(external.insert).toHaveBeenCalledWith(external.table);
  if (operations.includes("returning")) expect(external.returning).toHaveBeenCalledWith();
}

const insertion = ["select", "from", "uuid", "insert", "values", "returning"];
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
    external.returning.mockImplementation(async () => { events.push("returning"); return [row]; });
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
