import { Router } from "express";
import { requireRole } from "../middlewares/requireAuth.js";
import {
  getAllUsers,
  createUser,
  updateUser,
  deleteUser,
  getAuditLog,
  type Role,
} from "../lib/auth-db.js";

const router = Router();

const ROLES: Role[] = ["analyst", "senior_analyst", "admin"];

router.get("/admin/users", requireRole("admin"), (_req, res) => {
  res.json({ users: getAllUsers() });
});

router.post("/admin/users", requireRole("admin"), (req, res): void => {
  const { username, password, role } = req.body ?? {};
  if (!username || !password || !role) {
    res.status(400).json({ error: "username, password, and role are required" });
    return;
  }
  if (!ROLES.includes(role)) {
    res.status(400).json({ error: `role must be one of: ${ROLES.join(", ")}` });
    return;
  }
  try {
    const user = createUser(username, password, role);
    res.status(201).json({ user });
  } catch (err: unknown) {
    const msg = (err as Error).message ?? "Failed to create user";
    if (msg.includes("UNIQUE")) {
      res.status(409).json({ error: "Username already exists" });
    } else {
      res.status(500).json({ error: msg });
    }
  }
});

router.patch("/admin/users/:id", requireRole("admin"), (req, res): void => {
  const id = Number(req.params.id);
  if (!id) { res.status(400).json({ error: "Invalid user id" }); return; }
  const { role, active, password } = req.body ?? {};
  if (role !== undefined && !ROLES.includes(role)) {
    res.status(400).json({ error: `role must be one of: ${ROLES.join(", ")}` });
    return;
  }
  updateUser(id, { role, active, password });
  res.json({ ok: true });
});

router.delete("/admin/users/:id", requireRole("admin"), (req, res): void => {
  const id = Number(req.params.id);
  if (!id) { res.status(400).json({ error: "Invalid user id" }); return; }
  if (req.user?.id === id) {
    res.status(400).json({ error: "Cannot delete your own account" });
    return;
  }
  deleteUser(id);
  res.json({ ok: true });
});

router.get("/admin/audit", requireRole("admin", "senior_analyst"), (req, res) => {
  const limit = Math.min(Number(req.query.limit ?? 100), 500);
  const offset = Number(req.query.offset ?? 0);
  const username = req.query.username as string | undefined;
  const action = req.query.action as string | undefined;
  const result = getAuditLog({ limit, offset, username, action });
  res.json(result);
});

export default router;
