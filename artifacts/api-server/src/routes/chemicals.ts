import { Router, type IRouter } from "express";
import { ALL_CHEMICALS } from "../data/chemicals.index";
import { db } from "@workspace/db";
import { customMaterialsTable } from "@workspace/db/schema";
import { eq, asc } from "drizzle-orm";
import { randomUUID } from "crypto";

const router: IRouter = Router();

// ── Shared helper ─────────────────────────────────────────────────────────────

type KnownComponent = { name: string; fraction_note?: string };

function componentName(entry: unknown): string | undefined {
  const name = typeof entry === "string" ? entry
    : entry !== null && typeof entry === "object" && !Array.isArray(entry) && "name" in entry
      ? entry.name : undefined;
  return typeof name === "string" && name.trim() ? name.trim() : undefined;
}

/** Display/search only: tolerate legacy or malformed storage without rewriting it. */
function componentNames(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const names: string[] = [];
  for (const entry of value) {
    const name = componentName(entry);
    if (name !== undefined) names.push(name);
  }
  return names;
}

function parseKnownComponents(value: unknown):
  { ok: true; components: KnownComponent[] } | { ok: false; error: string } {
  if (value === undefined || value === null) return { ok: true, components: [] };
  if (!Array.isArray(value)) return { ok: false, error: "known_components must be an array" };
  const components: KnownComponent[] = [];
  for (let index = 0; index < value.length; index++) {
    const entry: unknown = value[index];
    const name = componentName(entry);
    if (name === undefined) {
      return { ok: false, error: `known_components[${index}] must be a nonblank string or an object with a nonblank string name` };
    }
    if (typeof entry === "string") {
      components.push({ name });
    } else if (entry !== null && typeof entry === "object" && !Array.isArray(entry)) {
      if ("fraction_note" in entry) {
        if (typeof entry.fraction_note !== "string") {
          return { ok: false, error: `known_components[${index}].fraction_note must be a string` };
        }
        components.push({ ...entry, name, fraction_note: entry.fraction_note });
      } else {
        components.push({ ...entry, name });
      }
    }
  }
  return { ok: true, components };
}

/** Map a DB row from customMaterialsTable into a Chemical-compatible object. */
function mapCustomMaterialToChemical(row: typeof customMaterialsTable.$inferSelect) {
  const synonyms = componentNames(row.knownComponents);

  return {
    id: `custom_${row.id}`,
    name: row.name,
    iupacName: undefined,
    formula: "—",
    category: "custom" as const,
    state: "solid" as const,
    color: "#b68a5b",
    description:
      row.sourceNote ||
      `Custom material (${row.materialClass ?? "custom"}; ${row.compositionMode ?? "undefined"})`,
    molarMass: undefined,
    hazardLevel: "medium" as const,
    source: "custom" as const,
    synonyms,
    isCustom: true,
    customMaterialId: row.id,
    materialClass: row.materialClass,
    compositionMode: row.compositionMode,
    reviewRequired: row.reviewRequired,
  };
}

// ── Merged chemical list ──────────────────────────────────────────────────────

/**
 * GET /api/chemicals
 * Returns the full seed library PLUS all user-saved custom materials,
 * mapped into the same Chemical shape. This ensures matchChemical() on the
 * front end can find anything the user has ever saved.
 */
router.get("/chemicals", async (_req, res) => {
  try {
    const customRows = await db
      .select()
      .from(customMaterialsTable)
      .orderBy(asc(customMaterialsTable.createdAt));

    const merged = [
      ...ALL_CHEMICALS,
      ...customRows.map(mapCustomMaterialToChemical),
    ];

    res.json(merged);
  } catch (err: any) {
    console.error("[chemicals] GET /chemicals failed:", err?.message ?? err);
    // Degrade gracefully — return seed list if DB is unavailable
    res.json(ALL_CHEMICALS);
  }
});

// ── PubChem live lookup ───────────────────────────────────────────────────────

/**
 * GET /api/chemicals/lookup?q=<name_or_formula>
 * 1. Checks the local seed + custom materials first
 * 2. Falls through to PubChem REST API
 * Returns a Chemical-shaped object or 404.
 */
router.get("/chemicals/lookup", async (req, res) => {
  const q = (req.query.q as string | undefined)?.trim();
  if (!q) {
    res.status(400).json({ error: "Missing query parameter q" });
    return;
  }

  const qLower = q.toLowerCase();

  // ── Local seed check ────────────────────────────────────────────────────────
  const localMatch = ALL_CHEMICALS.find(c =>
    c.name.toLowerCase() === qLower ||
    c.formula.toLowerCase() === qLower ||
    c.id.toLowerCase() === qLower ||
    (c as any).iupacName?.toLowerCase() === qLower ||
    ((c as any).synonyms as string[] | undefined)?.some((s: string) => s.toLowerCase() === qLower)
  );
  if (localMatch) {
    res.json({ source: "local", compound: localMatch });
    return;
  }

  // ── Custom materials check ──────────────────────────────────────────────────
  try {
    const customRows = await db.select().from(customMaterialsTable);
    const customMatch = customRows.find(r =>
      String(r.name || "").toLowerCase() === qLower ||
      componentNames(r.knownComponents).some(name => name.toLowerCase() === qLower)
    );
    if (customMatch) {
      res.json({ source: "custom", compound: mapCustomMaterialToChemical(customMatch) });
      return;
    }
  } catch { /* DB unavailable — fall through to PubChem */ }

  // ── PubChem resolution ──────────────────────────────────────────────────────
  try {
    const queries = [q, q.toUpperCase(), q.replace(/\s+/g, "-")];
    let cid: number | null = null;

    for (const attempt of queries) {
      const encoded = encodeURIComponent(attempt);
      const cidUrl = `https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/name/${encoded}/cids/JSON`;
      const cidResp = await fetch(cidUrl, { signal: AbortSignal.timeout(8000) });
      if (cidResp.ok) {
        const cidData = await cidResp.json() as { IdentifierList: { CID: number[] } };
        const id = cidData.IdentifierList?.CID?.[0];
        if (id) { cid = id; break; }
      }
    }

    if (!cid) {
      res.status(404).json({ error: `Compound "${q}" not found on PubChem` });
      return;
    }

    const propsUrl = `https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/cid/${cid}/property/MolecularFormula,MolecularWeight,IUPACName,IsomericSMILES/JSON`;
    const propsResp = await fetch(propsUrl, { signal: AbortSignal.timeout(8000) });
    if (!propsResp.ok) throw new Error("Properties fetch failed");
    const propsData = await propsResp.json() as {
      PropertyTable: { Properties: Array<{ MolecularFormula: string; MolecularWeight: number; IUPACName: string }> }
    };
    const props = propsData.PropertyTable?.Properties?.[0];
    if (!props) throw new Error("No properties returned");

    let synonyms: string[] = [];
    try {
      const synUrl = `https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/cid/${cid}/synonyms/JSON`;
      const synResp = await fetch(synUrl, { signal: AbortSignal.timeout(6000) });
      if (synResp.ok) {
        const synData = await synResp.json() as {
          InformationList: { Information: Array<{ Synonym: string[] }> }
        };
        const raw = synData.InformationList?.Information?.[0]?.Synonym ?? [];
        synonyms = raw
          .filter((s: string) => s.length <= 60 && !/^[0-9-]+$/.test(s) && !/InChI/i.test(s) && !/SMILES/i.test(s))
          .slice(0, 20)
          .map((s: string) => s.toLowerCase());
      }
    } catch { /* synonyms are optional */ }

    const compound = {
      id: `online_${cid}`,
      name: q,
      iupacName: props.IUPACName || undefined,
      formula: props.MolecularFormula || "—",
      category: "organic" as const,
      state: "solid" as const,
      color: "#cccccc",
      description: `Fetched from PubChem (CID ${cid}). IUPAC: ${props.IUPACName ?? q}.`,
      molarMass: props.MolecularWeight ?? undefined,
      hazardLevel: "medium" as const,
      pubchemCid: cid,
      source: "online" as const,
      synonyms,
    };

    res.json({ source: "online", compound });
  } catch (err: any) {
    console.error("PubChem lookup error:", err?.message ?? err);
    res.status(502).json({ error: "Online chemical lookup failed. Check your internet connection or try again." });
  }
});

// ── Custom / Natural / Biological Materials ───────────────────────────────────

/** GET /api/custom-materials — list raw DB rows for the reagent library UI */
router.get("/custom-materials", async (_req, res) => {
  try {
    const rows = await db
      .select()
      .from(customMaterialsTable)
      .orderBy(asc(customMaterialsTable.createdAt));
    res.json(rows);
  } catch (err: any) {
    res.status(500).json({ error: err?.message ?? "Failed to fetch custom materials" });
  }
});

/**
 * POST /api/custom-materials
 * Save a new custom material with deduplication.
 * Returns both the raw DB row AND a Chemical-shaped object so the front end
 * can immediately inject it into the live chemical library without a refetch.
 */
router.post("/custom-materials", async (req, res) => {
  try {
    const body = req.body ?? {};
    const name = String(body.name ?? "").trim();
    if (!name) return res.status(400).json({ error: "name is required" });

    // ── Deduplication ─────────────────────────────────────────────────────────
    const existingRows = await db.select().from(customMaterialsTable);
    const existing = existingRows.find(
      r => String(r.name || "").trim().toLowerCase() === name.toLowerCase()
    );
    if (existing) {
      return res.status(200).json({
        material: existing,
        chemical: mapCustomMaterialToChemical(existing),
        deduped: true,
      });
    }

    // Existing names win over unused replacement components. Validate new entries
    // only after deduplication, but before generating an ID or attempting a write.
    const parsedComponents = parseKnownComponents(body.known_components);
    if (!parsedComponents.ok) return res.status(400).json({ error: parsedComponents.error });
    const knownComponents = parsedComponents.components;
    const pretreatment = Array.isArray(body.pretreatment)
      ? (body.pretreatment as unknown[]).filter((x): x is string => typeof x === "string" && x.trim().length > 0)
      : [];

    const record = {
      id: randomUUID(),
      name,
      materialClass:    body.material_class    ?? "undefined_extract",
      compositionMode:  body.composition_mode  ?? "undefined",
      knownComponents,
      pretreatment,
      sourceNote:       body.source_note       ?? null,
      dbStatus:         "custom_material",
      activeHypothesis: body.active_hypothesis ?? null,
      reviewRequired:   body.review_required   !== false,
    };

    const [inserted] = await db.insert(customMaterialsTable).values(record).returning();

    return res.status(201).json({
      material: inserted,
      chemical: mapCustomMaterialToChemical(inserted),
      deduped: false,
    });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message ?? "Failed to save custom material" });
  }
});

/** DELETE /api/custom-materials/:id — hard-delete a single record by UUID */
router.delete("/custom-materials/:id", async (req, res) => {
  try {
    await db.delete(customMaterialsTable).where(eq(customMaterialsTable.id, req.params.id));
    res.json({ deleted: true });
  } catch (err: any) {
    res.status(500).json({ error: err?.message ?? "Failed to delete custom material" });
  }
});

export default router;
