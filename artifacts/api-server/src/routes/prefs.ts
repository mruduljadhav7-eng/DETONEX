import { Router } from "express";
import { db, uiPreferencesTable } from "@workspace/db";
import { eq } from "drizzle-orm";

const router = Router();

const VALID_THEMES = ["default", "monochrome", "high-contrast"] as const;
const VALID_MODES  = ["autodyn", "lsdyna"] as const;
const VALID_BGS    = ["dark", "light"] as const;

const COOKIE_NAME = "mjlabs_sid";
const COOKIE_MAX_AGE_MS = 365 * 24 * 60 * 60 * 1000; // 1 year

function getOrCreateSessionId(req: Parameters<Parameters<typeof router.get>[1]>[0], res: Parameters<Parameters<typeof router.get>[1]>[1]): string {
  const existing = req.cookies?.[COOKIE_NAME];
  if (existing && typeof existing === "string" && existing.length <= 128) {
    return existing;
  }
  const id = crypto.randomUUID();
  res.cookie(COOKIE_NAME, id, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: COOKIE_MAX_AGE_MS,
    path: "/api",
  });
  return id;
}

router.get("/prefs", async (req, res) => {
  const sessionId = getOrCreateSessionId(req, res);
  try {
    const rows = await db
      .select()
      .from(uiPreferencesTable)
      .where(eq(uiPreferencesTable.clientId, sessionId))
      .limit(1);
    if (rows.length === 0) {
      return res.status(404).json({ error: "not_found" });
    }
    const { previewTheme, previewMode, previewBg } = rows[0];
    return res.json({ previewTheme, previewMode, previewBg });
  } catch (err) {
    console.error("[prefs] GET failed:", err);
    return res.status(500).json({ error: "db_error" });
  }
});

router.put("/prefs", async (req, res) => {
  const sessionId = getOrCreateSessionId(req, res);
  const { previewTheme, previewMode, previewBg } = req.body ?? {};

  if (previewTheme !== undefined && !(VALID_THEMES as readonly string[]).includes(previewTheme)) {
    return res.status(400).json({ error: "invalid_preview_theme" });
  }
  if (previewMode !== undefined && !(VALID_MODES as readonly string[]).includes(previewMode)) {
    return res.status(400).json({ error: "invalid_preview_mode" });
  }
  if (previewBg !== undefined && !(VALID_BGS as readonly string[]).includes(previewBg)) {
    return res.status(400).json({ error: "invalid_preview_bg" });
  }

  try {
    const existing = await db
      .select({ clientId: uiPreferencesTable.clientId })
      .from(uiPreferencesTable)
      .where(eq(uiPreferencesTable.clientId, sessionId))
      .limit(1);

    if (existing.length === 0) {
      await db.insert(uiPreferencesTable).values({
        clientId: sessionId,
        previewTheme: previewTheme ?? "default",
        previewMode:  previewMode  ?? "autodyn",
        previewBg:    previewBg    ?? "dark",
      });
    } else {
      const updates: Partial<{ previewTheme: string; previewMode: string; previewBg: string; updatedAt: Date }> = {
        updatedAt: new Date(),
      };
      if (previewTheme !== undefined) updates.previewTheme = previewTheme;
      if (previewMode  !== undefined) updates.previewMode  = previewMode;
      if (previewBg    !== undefined) updates.previewBg    = previewBg;
      await db.update(uiPreferencesTable).set(updates).where(eq(uiPreferencesTable.clientId, sessionId));
    }

    return res.json({ ok: true });
  } catch (err) {
    console.error("[prefs] PUT failed:", err);
    return res.status(500).json({ error: "db_error" });
  }
});

export default router;
