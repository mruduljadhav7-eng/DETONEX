import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Request, Response } from "express";

const external = vi.hoisted(() => ({ local: vi.fn(), cloud: vi.fn(), python: vi.fn(), audit: vi.fn() }));
vi.mock("openai", () => ({ default: class { chat = { completions: { create: external.cloud } }; } }));
vi.mock("../lib/localAiClient.js", () => ({ localAi: { chat: { completions: { create: external.local } } }, LOCAL_AI_MODEL: "synthetic", IS_PRODUCTION: false }));
vi.mock("../lib/auth-db.js", () => ({ logAudit: external.audit }));
vi.mock("../middlewares/requireAuth.js", () => ({ requireAuth: vi.fn() }));
import router from "./ballistics";

const registration = router.stack.find(layer => layer.route?.path === "/reactions/ballistics/design");
const handler = registration!.route!.stack[0].handle;
const base = { platform: "synthetic", objective: "synthetic objective" };
const row = { component: "Synthetic A", role: "synthetic role", mass_fraction: 0.4 };
const completion = { choices: [{ message: { content: '{"formulations":[]}' } }] };

async function invoke(body: unknown) {
  const chunks: string[] = [];
  const headers: Record<string, string> = {};
  const response = {
    writableEnded: false,
    setHeader: (key: string, value: string) => { headers[key] = value; },
    flushHeaders: vi.fn(),
    write: (chunk: string) => { chunks.push(chunk); },
    end() { this.writableEnded = true; },
  };
  await handler({ body } as Request, response as unknown as Response, vi.fn());
  return { wire: chunks.join(""), headers, response };
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.resetAllMocks();
  vi.stubGlobal("fetch", external.python);
  external.python.mockResolvedValue(new Response("{}", { status: 422 }));
  external.local.mockResolvedValue(completion);
  external.cloud.mockResolvedValue(completion);
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe("production design request boundary", () => {
  const invalid: [string, unknown][] = [
    ["null body", null], ["array body", []], ["missing metadata", {}],
    ["object platform", { ...base, platform: {} }],
    ["blank objective", { ...base, objective: " \t" }],
    ["object notes", { ...base, notes: {} }],
    ["array constraints", { ...base, constraints: [] }],
    ["composition container", { ...base, existingComposition: {} }],
    ["null row", { ...base, existingComposition: [null] }],
    ["blank name", { ...base, existingComposition: [{ ...row, component: " " }] }],
    ["numeric role", { ...base, existingComposition: [{ ...row, role: 1 }] }],
    ["string fraction", { ...base, existingComposition: [{ ...row, mass_fraction: "0.4" }] }],
    ["negative fraction", { ...base, existingComposition: [{ ...row, mass_fraction: -0.1 }] }],
    ["large fraction", { ...base, existingComposition: [{ ...row, mass_fraction: 1.1 }] }],
    ["string pressure", { ...base, chamber_pressure_mpa: "7" }],
    ["motor container", { ...base, motor_params: [] }],
    ["nested geometry leaf", { ...base, motor_params: { grain_geometry: { n_segments: "4" } } }],
    ["legacy geometry container", { ...base, grain_geometry: [] }],
    ["gun leaf", { ...base, gun_params: { initial_volume_cm3: false } }],
    ["null custom record", { ...base, custom_jwl: { PRIVATE_NAME: null } }],
    ["string custom value", { ...base, custom_jwl: { PRIVATE_NAME: { PRIVATE_KEY: "secret" } } }],
    // These values are observable only through direct invocation, not standard JSON.
    ["direct-handler infinite pressure", { ...base, chamber_pressure_mpa: Infinity }],
    ["direct-handler NaN fraction", { ...base, existingComposition: [{ ...row, mass_fraction: NaN }] }],
  ];
  it.each(invalid)("rejects %s before all upstream work", async (_name, body) => {
    const { wire, response, headers } = await invoke(body);
    expect(wire).toMatch(/^data: \{"type":"error","error":"InvalidRequest","message":"Invalid request: [^\n]+"\}\n\ndata: \[DONE\]\n\n$/);
    expect(wire).not.toMatch(/PRIVATE_NAME|PRIVATE_KEY|secret/);
    expect(headers["Content-Type"]).toBe("text/event-stream");
    expect(response.writableEnded).toBe(true);
    for (const mock of Object.values(external)) expect(mock).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("retains the existing JWL range error after structural acceptance", async () => {
    const { wire } = await invoke({ ...base, custom_jwl: { Synthetic: { A: 0 } } });
    expect(wire).toContain('"error":"CustomJwlValidationError"');
    expect(wire).toContain('"detail":[{"compound":"Synthetic","field":"A","value":0');
    expect(wire).toMatch(/data: \[DONE\]\n\n$/);
    for (const mock of Object.values(external)) expect(mock).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("preserves the partial prompt and existing evaluation filtering and defaults", async () => {
    const body = { ...base, constraints: " unchanged ", notes: "note", initial_temp_c: -20, propellant_class: "ignored",
      existingComposition: [row, { ...row, component: "Synthetic TBD", mass_fraction: null }, { ...row, mass_fraction: 0 }, { component: "Synthetic omitted", role: "" }],
      chamber_pressure_mpa: -1, storage_temp_c: -1, of_min: 0, of_max: 2,
      motor_params: { propellant_mass_kg: 2, grain_geometry: { geometry_type: "synthetic", n_segments: 1.5 } },
    };
    const before = structuredClone(body);
    const { wire } = await invoke(body);
    expect(external.python).toHaveBeenCalledTimes(1);
    expect(JSON.parse(external.python.mock.calls[0][1].body)).toEqual({ name: "LLM-pre-compute", ...base,
      propellant_class: "nc_ng_double_base", components: [row], chamber_pressure_mpa: 7, storage_temp_c: 25, include_time_series: true,
      motor_params: body.motor_params, of_max: 2 });
    expect(external.local.mock.calls[0][0].messages[1].content).toBe(
      "PLATFORM: synthetic\n\nOBJECTIVE: synthetic objective\n\nCONSTRAINTS:  unchanged \n\nEXISTING COMPOSITION TO OPTIMISE:\n  - Synthetic A (synthetic role): 40.0%\n  - Synthetic TBD (synthetic role): TBD\n  - Synthetic A (synthetic role): 0.0%\n  - Synthetic omitted (): TBD\n\nADDITIONAL NOTES: note");
    expect(body).toEqual(before);
    expect(wire).toContain('"type":"result"');
    expect(external.cloud).not.toHaveBeenCalled();
    expect(external.audit).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  });

  it.each([undefined, null, [], [{ ...row, mass_fraction: null }], [{ component: "Synthetic TBD", role: "" }]])("accepts absent/empty/all-TBD composition without evaluating it %#", async existingComposition => {
    const { wire } = await invoke({ ...base, existingComposition });
    expect(wire).toContain('"type":"result"');
    expect(external.python).not.toHaveBeenCalled();
    expect(external.local).toHaveBeenCalledOnce();
    expect(external.cloud).not.toHaveBeenCalled();
    expect(external.audit).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("retains null-as-absent scalars and legacy geometry/charge forwarding", async () => {
    await invoke({ ...base, existingComposition: [row], constraints: null, notes: null,
      chamber_pressure_mpa: null, storage_temp_c: null, nozzle_expansion_ratio: null,
      altitude_km: null, of_min: null, of_max: null, custom_jwl: null, gun_params: null,
      motor_params: null, grain_geometry: { geometry_type: "synthetic", n_segments: 1.5 }, charge_mass_g: 500 });
    expect(JSON.parse(external.python.mock.calls[0][1].body)).toEqual({ name: "LLM-pre-compute", ...base,
      propellant_class: "nc_ng_double_base", components: [row], chamber_pressure_mpa: 7, storage_temp_c: 25,
      include_time_series: true, motor_params: { propellant_mass_kg: 0.5, grain_geometry: { geometry_type: "synthetic", n_segments: 1.5 } } });
    expect(vi.getTimerCount()).toBe(0);
  });

  it("retains post-generation evaluation and the supplied optional payload", async () => {
    external.local.mockResolvedValue({ choices: [{ message: { content: JSON.stringify({ formulations: [{ composition: [row] }] }) } }] });
    await invoke({ ...base, nozzle_expansion_ratio: 12, altitude_km: 3, of_min: 2, of_max: 1,
      motor_params: { propellant_mass_kg: 2 }, gun_params: { bore_diameter_mm: 4 }, custom_jwl: { Synthetic: {} }, initial_temp_c: 90 });
    expect(external.python).toHaveBeenCalledOnce();
    expect(JSON.parse(external.python.mock.calls[0][1].body)).toEqual({ name: "LLM-pre-compute", ...base,
      propellant_class: "nc_ng_double_base", components: [row], chamber_pressure_mpa: 7, storage_temp_c: 25,
      include_time_series: true, motor_params: { propellant_mass_kg: 2 }, nozzle_expansion_ratio: 12,
      altitude_km: 3, of_min: 2, of_max: 1, gun_params: { bore_diameter_mm: 4 }, custom_jwl: { Synthetic: {} } });
    expect(vi.getTimerCount()).toBe(0);
  });

  it("preserves inherited candidate-zero reuse and nonproduction AI fallback", async () => {
    external.python.mockResolvedValue(new Response(JSON.stringify({ ...base, top_metrics: {} })));
    external.local.mockRejectedValue(new Error("synthetic unavailable"));
    external.cloud.mockResolvedValue({ choices: [{ message: { content: JSON.stringify({ formulations: [{ composition: [{ ...row, component: "Synthetic B" }] }] }) } }] });
    const { wire } = await invoke({ ...base, existingComposition: [row] });
    expect(external.python).toHaveBeenCalledOnce();
    expect(external.local).toHaveBeenCalledOnce();
    expect(external.cloud).toHaveBeenCalledOnce();
    expect(wire).toContain('"type":"result"');
    expect(external.audit).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("passes the actual emitted validation error through the production frontend parser", async () => {
    // Dynamic path keeps frontend implementation outside the API TS project's rootDir.
    const parserPath = new URL("../../../chem-lab/src/lib/run-state.ts", import.meta.url).href;
    const { readDesignStream } = await import(parserPath);
    const { wire } = await invoke({ ...base, existingComposition: [{ ...row, component: " " }] });
    const onEvent = vi.fn();
    await expect(readDesignStream(new Response(wire), new AbortController().signal, onEvent)).rejects.toThrow(
      "Invalid request: existingComposition[0].component must be a nonblank string");
    expect(onEvent).toHaveBeenCalledExactlyOnceWith({ type: "error", error: "InvalidRequest", message: "Invalid request: existingComposition[0].component must be a nonblank string" });
    for (const mock of Object.values(external)) expect(mock).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  });
});
