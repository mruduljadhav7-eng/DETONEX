import { Router } from "express";
import { SignJWT } from "jose";
import {
  findUserByUsername,
  verifyPassword,
} from "../lib/auth-db.js";
import { JWT_SECRET, requireAuth } from "../middlewares/requireAuth.js";

const router = Router();
const IS_PROD = process.env.NODE_ENV === "production";
const TOKEN_MAX_AGE_H = 8;

router.post("/auth/login", async (req, res): Promise<void> => {
  const { username, password } = req.body ?? {};
  if (!username || !password) {
    res.status(400).json({ error: "username and password are required" });
    return;
  }

  const user = findUserByUsername(username);
  if (!user || !verifyPassword(password, user.password_hash)) {
    res.status(401).json({ error: "Invalid username or password" });
    return;
  }

  const token = await new SignJWT({
    username: user.username,
    role: user.role,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(String(user.id))
    .setIssuedAt()
    .setExpirationTime(`${TOKEN_MAX_AGE_H}h`)
    .sign(JWT_SECRET);

  res
    .cookie("detonex_token", token, {
      httpOnly: true,
      secure: IS_PROD,
      sameSite: "lax",
      maxAge: TOKEN_MAX_AGE_H * 60 * 60 * 1000,
      path: "/",
    })
    .json({
      user: { id: user.id, username: user.username, role: user.role },
      token,
    });
});

router.post("/auth/logout", (_req, res) => {
  res
    .clearCookie("detonex_token", { path: "/" })
    .json({ ok: true });
});

router.get("/auth/me", requireAuth, (req, res) => {
  res.json({ user: req.user });
});

export default router;
