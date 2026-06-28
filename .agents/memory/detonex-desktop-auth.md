---
name: Detonex desktop auth system
description: SQLite auth DB implementation choices for the offline desktop edition — node:sqlite, jose JWT, bcryptjs.
---

# Detonex desktop auth system

## Rule
Use Node.js built-in `node:sqlite` (`DatabaseSync` from `"node:sqlite"`) for the auth/audit SQLite database. Do NOT use `better-sqlite3` — its native bindings cannot compile in the Replit environment.

**Why:** `better-sqlite3` requires `node-gyp` and prebuilt `.node` binaries; Replit's Linux sandbox has no working build toolchain for this. Node 24.13.0 ships `node:sqlite` as an experimental built-in with identical synchronous API (no npm install needed, no native compilation).

**How to apply:**
- Import: `import { DatabaseSync } from "node:sqlite";`
- API is synchronous and virtually identical to `better-sqlite3`: `db.prepare(sql).get(...params)`, `.run(...params)`, `.all(...params)`, `db.exec(sql)` for multi-statement DDL.
- Use `db.exec("PRAGMA journal_mode = WAL")` instead of `db.pragma()` (node:sqlite has no `.pragma()` shorthand).
- Suppress the experimental warning at startup with `NODE_OPTIONS=--no-warnings` if needed (currently left as-is, prints once).
- `stmt.run()` returns `{ changes, lastInsertRowid }` — same shape as better-sqlite3.

## JWT auth
- Library: `jose` (ESM-native, no native deps).
- Algorithm: HS256; secret from `JWT_SECRET` env var (defaults to a dev fallback — must be set in production).
- Token lifetime: 8 hours; stored in `detonex_token` HTTP-only, SameSite=Lax cookie.
- `payload.sub` is a string (JWT spec); convert with `Number(payload.sub)` to get numeric user id.

## Password hashing
- Library: `bcryptjs` (pure JS, no native deps). Cost factor 12.
- Default admin seeded on first boot: username `admin`, password from `DETONEX_ADMIN_PASSWORD` env var (falls back to `Detonex@Admin1`).

## DB location
`DETONEX_AUTH_DB_PATH` env var (defaults to `detonex-auth.db` next to the compiled api-server).

## RBAC roles
`analyst` | `senior_analyst` | `admin` — enforced via `requireAuth` and `requireRole` Express middlewares.

## Audit log
`logAudit()` in `auth-db.ts` writes to `audit_log` table. Called best-effort (wrapped in try/catch) from `POST /api/ballistics/evaluate`.
