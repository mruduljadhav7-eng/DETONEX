import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AuditEntry } from "./auth-db";

const external = vi.hoisted(() => ({
  database: vi.fn(), exec: vi.fn(), prepare: vi.fn(), admin: vi.fn(),
  count: vi.fn(), rows: vi.fn(), run: vi.fn(), hash: vi.fn(), compare: vi.fn(), fetch: vi.fn(),
}));
vi.mock("node:sqlite", () => ({ DatabaseSync: external.database }));
vi.mock("bcryptjs", () => ({ default: { hashSync: external.hash, compareSync: external.compare } }));

const adminSql = "SELECT id FROM users WHERE role = 'admin' LIMIT 1";
const countSql = "SELECT COUNT(*) as n FROM audit_log ";
const rowsSql = "SELECT * FROM audit_log  ORDER BY timestamp DESC LIMIT ? OFFSET ?";
const valid = {
  id: 17, user_id: 4, username: "Synthetic analyst", action: "synthetic action",
  platform: "synthetic platform", formulation_summary: "synthetic formulation",
  result_summary: "synthetic result", timestamp: "synthetic timestamp",
};
const fields = ["id", "user_id", "username", "action", "platform", "formulation_summary", "result_summary", "timestamp"];
let getAuditLog: typeof import("./auth-db").getAuditLog;

beforeEach(async () => {
  vi.resetModules();
  vi.resetAllMocks();
  vi.stubEnv("DETONEX_AUTH_DB_PATH", "synthetic-audit-test.db");
  vi.stubEnv("DETONEX_ADMIN_PASSWORD", "synthetic-unused-password");
  external.fetch.mockImplementation(() => { throw new Error("Unexpected network call"); });
  vi.stubGlobal("fetch", external.fetch);
  external.hash.mockImplementation(() => { throw new Error("Unexpected password hashing"); });
  external.compare.mockImplementation(() => { throw new Error("Unexpected password comparison"); });
  external.run.mockImplementation(() => { throw new Error("Unexpected database write"); });
  external.admin.mockReturnValue({ id: 1 });
  external.count.mockReturnValue({ n: 37 });
  external.rows.mockReturnValue([]);
  external.prepare.mockImplementation((sql: string) => {
    if (sql === adminSql) return { get: external.admin };
    if (sql.startsWith("SELECT COUNT(*) as n FROM audit_log ")) return { get: external.count };
    if (sql.startsWith("SELECT * FROM audit_log ")) return { all: external.rows };
    throw new Error("Unexpected SQL statement");
  });
  external.database.mockImplementation(function () {
    return { exec: external.exec, prepare: external.prepare };
  });
  ({ getAuditLog } = await import("./auth-db"));
  expect(external.database).not.toHaveBeenCalled();
});

afterEach(() => {
  try {
    expect(external.database).toHaveBeenCalledExactlyOnceWith("synthetic-audit-test.db");
    expect(external.admin).toHaveBeenCalledExactlyOnceWith();
    expect(external.exec).toHaveBeenCalledTimes(3);
    for (const mock of [external.run, external.hash, external.compare, external.fetch]) {
      expect(mock).not.toHaveBeenCalled();
    }
  } finally {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    vi.resetModules();
  }
});

describe("getAuditLog read contract", () => {
  it("preserves the empty page, total and default SQL/bindings", () => {
    expect(getAuditLog({})).toEqual({ items: [], total: 37 });
    expect(external.prepare.mock.calls).toEqual([[adminSql], [countSql], [rowsSql]]);
    expect(external.count).toHaveBeenCalledExactlyOnceWith();
    expect(external.rows).toHaveBeenCalledExactlyOnceWith(100, 0);
  });

  it("preserves complete rows, nullable fields, exact text, extra properties and row order", () => {
    const first = Object.freeze({ ...valid, extra: Object.freeze({ marker: "synthetic extra" }) });
    const second = Object.freeze({
      id: -2, user_id: null, username: "", action: " \t\n", platform: null,
      formulation_summary: "  exact\ntext  ", result_summary: null, timestamp: "",
    });
    const third = Object.freeze({
      ...valid, id: 0, user_id: -3, platform: "", formulation_summary: null,
      result_summary: " \t", timestamp: "  not a parsed date  ",
    });
    const rows = Object.freeze([first, second, third, first]);
    const before = structuredClone(rows);
    external.rows.mockReturnValue(rows);
    const result = getAuditLog({});
    expect(result).toEqual({ items: before, total: 37 });
    result.items.forEach((row, index) => expect(row).toBe(rows[index]));
    expect(rows).toEqual(before);
  });

  it.each([
    { opts: { username: "synthetic_%", action: " action ", limit: 7, offset: 13 }, where: "WHERE username LIKE ? AND action LIKE ?", params: ["%synthetic_%%", "% action %"], page: [7, 13] },
    { opts: { username: "x" }, where: "WHERE username LIKE ?", params: ["%x%"], page: [100, 0] },
    { opts: { action: "y" }, where: "WHERE action LIKE ?", params: ["%y%"], page: [100, 0] },
    { opts: { username: "", action: "", limit: 0, offset: 0 }, where: "", params: [], page: [0, 0] },
    { opts: { limit: -1, offset: -2 }, where: "", params: [], page: [-1, -2] },
  ])("preserves filters, parameter order and pagination %#", ({ opts, where, params, page }) => {
    const before = structuredClone(opts);
    external.rows.mockReturnValue([valid]);
    external.count.mockReturnValue({ n: 913 });
    expect(getAuditLog(opts)).toEqual({ items: [valid], total: 913 });
    expect(external.prepare.mock.calls).toEqual([
      [adminSql], [`SELECT COUNT(*) as n FROM audit_log ${where}`],
      [`SELECT * FROM audit_log ${where} ORDER BY timestamp DESC LIMIT ? OFFSET ?`],
    ]);
    expect(external.count).toHaveBeenCalledExactlyOnceWith(...params);
    expect(external.rows).toHaveBeenCalledExactlyOnceWith(...params, ...page);
    expect(opts).toEqual(before);
  });

  it("keeps the write interface optional while rejecting missing read id/timestamp (defect regression)", () => {
    const write: AuditEntry = {
      user_id: null, username: "synthetic", action: "synthetic",
      platform: null, formulation_summary: null, result_summary: null,
    };
    external.rows.mockReturnValue([write]);
    expect(() => getAuditLog({})).toThrowError(new Error("Invalid audit row at index 0: id"));
  });

  it.each(fields)("rejects a missing %s without modifying the row", field => {
    const row: Record<string, unknown> = { ...valid };
    delete row[field];
    Object.freeze(row);
    const before = structuredClone(row);
    external.rows.mockReturnValue([row]);
    expect(() => getAuditLog({})).toThrowError(new Error(`Invalid audit row at index 0: ${field}`));
    expect(row).toEqual(before);
  });

  const invalidFields = [
    ...["id", "user_id"].flatMap(field => [undefined, "17", 17n, NaN, Infinity, -Infinity, 1.5, true, {}, [], new Uint8Array([1])].map(value => ({ field, value }))),
    { field: "id", value: null },
    ...["username", "action", "timestamp"].flatMap(field => [undefined, null, 3, false, {}, [], 1n, new Uint8Array([1])].map(value => ({ field, value }))),
    ...["platform", "formulation_summary", "result_summary"].flatMap(field => [undefined, 3, false, {}, [], 1n, new Uint8Array([1])].map(value => ({ field, value }))),
  ];
  it.each(invalidFields)("rejects invalid $field type/value %#", ({ field, value }) => {
    const row = { ...valid, [field]: value };
    external.rows.mockReturnValue([row]);
    expect(() => getAuditLog({})).toThrowError(new Error(`Invalid audit row at index 0: ${field}`));
  });

  it.each([null, undefined, [], "synthetic private value", 3, true, 1n].map(value => ({ value })))(
    "rejects non-object/array rows without echoing contents %# (defect regression)", ({ value }) => {
      external.rows.mockReturnValue([value]);
      expect(() => getAuditLog({})).toThrowError(new Error("Invalid audit row at index 0: shape"));
    });

  it("rejects a blob-like row without coercion", () => {
    external.rows.mockReturnValue([new Uint8Array([1, 2])]);
    expect(() => getAuditLog({})).toThrowError(new Error("Invalid audit row at index 0: id"));
  });

  it("rejects the entire page when a later row is malformed (defect regression)", () => {
    const rows = Object.freeze([Object.freeze({ ...valid }), Object.freeze({ ...valid, username: 99 })]);
    const before = structuredClone(rows);
    external.rows.mockReturnValue(rows);
    expect(() => getAuditLog({})).toThrowError(new Error("Invalid audit row at index 1: username"));
    expect(rows).toEqual(before);
    expect(external.count).toHaveBeenCalledExactlyOnceWith();
    expect(external.rows).toHaveBeenCalledExactlyOnceWith(100, 0);
  });

  it("requires a string timestamp rather than accepting undefined (defect regression)", () => {
    external.rows.mockReturnValue([{ ...valid, timestamp: undefined }]);
    expect(() => getAuditLog({})).toThrowError(new Error("Invalid audit row at index 0: timestamp"));
  });

  it.each(["count", "rows"] as const)("propagates %s read failures unchanged", stage => {
    const error = new Error("Synthetic database read failure");
    external[stage].mockImplementation(() => { throw error; });
    let caught: unknown;
    try { getAuditLog({}); } catch (error) { caught = error; }
    expect(caught).toBe(error);
    if (stage === "count") expect(external.rows).not.toHaveBeenCalled();
  });

  it("propagates SELECT preparation failures unchanged", () => {
    const error = new Error("Synthetic prepare failure");
    external.prepare.mockImplementation((sql: string) => {
      if (sql === adminSql) return { get: external.admin };
      throw error;
    });
    let caught: unknown;
    try { getAuditLog({}); } catch (error) { caught = error; }
    expect(caught).toBe(error);
    expect(external.count).not.toHaveBeenCalled();
    expect(external.rows).not.toHaveBeenCalled();
  });

  it("retains connection caching while reading fresh rows each call", () => {
    external.rows.mockReturnValueOnce([valid]).mockReturnValueOnce([]);
    expect(getAuditLog({})).toEqual({ items: [valid], total: 37 });
    expect(getAuditLog({})).toEqual({ items: [], total: 37 });
    expect(external.rows).toHaveBeenCalledTimes(2);
  });
});
