import { DatabaseSync } from "node:sqlite";
import bcrypt from "bcryptjs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const DB_PATH =
  process.env.DETONEX_AUTH_DB_PATH ??
  path.resolve(__dirname, "../../detonex-auth.db");

let _db: DatabaseSync | null = null;

export type Role = "analyst" | "senior_analyst" | "admin";

export interface DbUser {
  id: number;
  username: string;
  password_hash: string;
  role: Role;
  active: number;
  created_at: string;
}

export interface PublicUser {
  id: number;
  username: string;
  role: Role;
  active: boolean;
  created_at: string;
}

export interface AuditEntry {
  id?: number;
  user_id: number | null;
  username: string;
  action: string;
  platform: string | null;
  formulation_summary: string | null;
  result_summary: string | null;
  timestamp?: string;
}

export interface AuditReadEntry extends AuditEntry {
  id: number;
  timestamp: string;
}

function assertAuditReadEntry(row: unknown, index: number): asserts row is AuditReadEntry {
  function invalid(field: string): never {
    throw new Error(`Invalid audit row at index ${index}: ${field}`);
  }
  if (row === null || typeof row !== "object" || Array.isArray(row)) invalid("shape");
  if (!("id" in row) || typeof row.id !== "number" || !Number.isFinite(row.id) || !Number.isInteger(row.id)) {
    invalid("id");
  }
  if (!("user_id" in row) || (row.user_id !== null &&
      (typeof row.user_id !== "number" || !Number.isFinite(row.user_id) || !Number.isInteger(row.user_id)))) {
    invalid("user_id");
  }
  if (!("username" in row) || typeof row.username !== "string") invalid("username");
  if (!("action" in row) || typeof row.action !== "string") invalid("action");
  if (!("platform" in row) || (row.platform !== null && typeof row.platform !== "string")) invalid("platform");
  if (!("formulation_summary" in row) || (row.formulation_summary !== null && typeof row.formulation_summary !== "string")) {
    invalid("formulation_summary");
  }
  if (!("result_summary" in row) || (row.result_summary !== null && typeof row.result_summary !== "string")) {
    invalid("result_summary");
  }
  if (!("timestamp" in row) || typeof row.timestamp !== "string") invalid("timestamp");
}

function getDb(): DatabaseSync {
  if (_db) return _db;
  _db = new DatabaseSync(DB_PATH);
  _db.exec("PRAGMA journal_mode = WAL");
  _db.exec("PRAGMA foreign_keys = ON");
  initSchema(_db);
  seedDefaultAdmin(_db);
  return _db;
}

function initSchema(db: DatabaseSync): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id           INTEGER PRIMARY KEY AUTOINCREMENT,
      username     TEXT NOT NULL UNIQUE COLLATE NOCASE,
      password_hash TEXT NOT NULL,
      role         TEXT NOT NULL DEFAULT 'analyst'
                   CHECK(role IN ('analyst','senior_analyst','admin')),
      active       INTEGER NOT NULL DEFAULT 1,
      created_at   TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS audit_log (
      id                 INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id            INTEGER,
      username           TEXT NOT NULL,
      action             TEXT NOT NULL,
      platform           TEXT,
      formulation_summary TEXT,
      result_summary     TEXT,
      timestamp          TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);
}

function seedDefaultAdmin(db: DatabaseSync): void {
  const existing = db
    .prepare("SELECT id FROM users WHERE role = 'admin' LIMIT 1")
    .get() as { id: number } | undefined;
  if (existing) return;

  const defaultPassword =
    process.env.DETONEX_ADMIN_PASSWORD ?? "Detonex@Admin1";
  const hash = bcrypt.hashSync(defaultPassword, 12);
  db.prepare(
    "INSERT INTO users (username, password_hash, role) VALUES (?, ?, 'admin')"
  ).run("admin", hash);
}

export function findUserByUsername(username: string): DbUser | undefined {
  return getDb()
    .prepare(
      "SELECT * FROM users WHERE username = ? COLLATE NOCASE AND active = 1"
    )
    .get(username) as DbUser | undefined;
}

export function findUserById(id: number): DbUser | undefined {
  return getDb()
    .prepare("SELECT * FROM users WHERE id = ?")
    .get(id) as DbUser | undefined;
}

export function getAllUsers(): PublicUser[] {
  const rows = getDb()
    .prepare(
      "SELECT id, username, role, active, created_at FROM users ORDER BY id"
    )
    .all() as Array<{
      id: number;
      username: string;
      role: Role;
      active: number;
      created_at: string;
    }>;
  return rows.map((r) => ({ ...r, active: r.active === 1 }));
}

export function createUser(
  username: string,
  password: string,
  role: Role
): PublicUser {
  const hash = bcrypt.hashSync(password, 12);
  const result = getDb()
    .prepare(
      "INSERT INTO users (username, password_hash, role) VALUES (?, ?, ?)"
    )
    .run(username, hash, role) as { lastInsertRowid: number };
  return {
    id: result.lastInsertRowid,
    username,
    role,
    active: true,
    created_at: new Date().toISOString(),
  };
}

export function updateUser(
  id: number,
  updates: Partial<{ role: Role; active: boolean; password: string }>
): void {
  const db = getDb();
  if (updates.role !== undefined) {
    db.prepare("UPDATE users SET role = ? WHERE id = ?").run(updates.role, id);
  }
  if (updates.active !== undefined) {
    db.prepare("UPDATE users SET active = ? WHERE id = ?").run(
      updates.active ? 1 : 0,
      id
    );
  }
  if (updates.password !== undefined) {
    const hash = bcrypt.hashSync(updates.password, 12);
    db.prepare("UPDATE users SET password_hash = ? WHERE id = ?").run(
      hash,
      id
    );
  }
}

export function deleteUser(id: number): void {
  getDb().prepare("DELETE FROM users WHERE id = ?").run(id);
}

export function logAudit(entry: AuditEntry): void {
  getDb()
    .prepare(
      `INSERT INTO audit_log
       (user_id, username, action, platform, formulation_summary, result_summary)
       VALUES (?, ?, ?, ?, ?, ?)`
    )
    .run(
      entry.user_id ?? null,
      entry.username,
      entry.action,
      entry.platform ?? null,
      entry.formulation_summary ?? null,
      entry.result_summary ?? null
    );
}

export function getAuditLog(opts: {
  limit?: number;
  offset?: number;
  username?: string;
  action?: string;
}): { items: AuditReadEntry[]; total: number } {
  const db = getDb();
  const conditions: string[] = [];
  const params: (string | number)[] = [];

  if (opts.username) {
    conditions.push("username LIKE ?");
    params.push(`%${opts.username}%`);
  }
  if (opts.action) {
    conditions.push("action LIKE ?");
    params.push(`%${opts.action}%`);
  }
  const where = conditions.length
    ? `WHERE ${conditions.join(" AND ")}`
    : "";

  const limit = opts.limit ?? 100;
  const offset = opts.offset ?? 0;

  const total = (
    db
      .prepare(`SELECT COUNT(*) as n FROM audit_log ${where}`)
      .get(...params) as { n: number }
  ).n;

  const items = db
    .prepare(
      `SELECT * FROM audit_log ${where} ORDER BY timestamp DESC LIMIT ? OFFSET ?`
    )
    .all(...params, limit, offset)
    .map((row, index) => {
      assertAuditReadEntry(row, index);
      return row;
    });

  return { items, total };
}

export function verifyPassword(plain: string, hash: string): boolean {
  return bcrypt.compareSync(plain, hash);
}
