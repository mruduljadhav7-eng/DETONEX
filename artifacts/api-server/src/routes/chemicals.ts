import { Router, type IRouter } from "express";
import { ALL_CHEMICALS } from "../data/chemicals.index";
import { db } from "@workspace/db";
import { customMaterialsTable } from "@workspace/db/schema";
import { eq } from "drizzle-orm";
import { randomUUID } from "crypto";

const router: IRouter = Router();

router.get("/chemicals", (_req, res) => {
  res.json(ALL_CHEMICALS);
});

/**
 * Online lookup via PubChem REST API.
 * GET /api/chemicals/lookup?q=<name_or_formula>
 * Returns a minimal Chemical-shaped object or 404.
 * Also extracts PubChem synonyms for richer search.
 */
router.get("/chemicals/lookup", async (req, res) => {
  const q = (req.query.q as string | undefined)?.trim();
  if (!q) {
    res.status(400).json({ error: "Missing query parameter q" });
    return;
  }

  // Check local DB first (by name, formula, or synonym)
  const qLower = q.toLowerCase();
  const localMatch = ALL_CHEMICALS.find(c =>
    c.name.toLowerCase() === qLower ||
    c.formula.toLowerCase() === qLower ||
    c.id.toLowerCase() === qLower ||
    (c as any).iupacName?.toLowerCase() === qLower ||
    ((c as any).synonyms as string[] | undefined)?.some(s => s.toLowerCase() === qLower)
  );
  if (localMatch) {
    res.json({ source: "local", compound: localMatch });
    return;
  }

  try {
    // Try the raw query, then uppercase (for formulae), then as-is
    const queries = [q, q.toUpperCase(), q.replace(/\s+/g, '-')];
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

    // Fetch compound properties
    const propsUrl = `https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/cid/${cid}/property/MolecularFormula,MolecularWeight,IUPACName,IsomericSMILES/JSON`;
    const propsResp = await fetch(propsUrl, { signal: AbortSignal.timeout(8000) });
    if (!propsResp.ok) throw new Error("Properties fetch failed");
    const propsData = await propsResp.json() as {
      PropertyTable: { Properties: Array<{ MolecularFormula: string; MolecularWeight: number; IUPACName: string }> }
    };
    const props = propsData.PropertyTable?.Properties?.[0];
    if (!props) throw new Error("No properties returned");

    // Fetch synonyms from PubChem (top 20)
    let synonyms: string[] = [];
    try {
      const synUrl = `https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/cid/${cid}/synonyms/JSON`;
      const synResp = await fetch(synUrl, { signal: AbortSignal.timeout(6000) });
      if (synResp.ok) {
        const synData = await synResp.json() as {
          InformationList: { Information: Array<{ Synonym: string[] }> }
        };
        const raw = synData.InformationList?.Information?.[0]?.Synonym ?? [];
        // Keep short, useful synonyms: abbreviations and common names (skip SMILES, InChI, registry numbers)
        synonyms = raw
          .filter(s => s.length <= 60 && !/^[0-9-]+$/.test(s) && !/InChI/i.test(s) && !/SMILES/i.test(s))
          .slice(0, 20)
          .map(s => s.toLowerCase());
      }
    } catch { /* synonyms are optional */ }

    const compound = {
      id: `online_${cid}`,
      name: q,  // use what the user typed as the display name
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

// ── Custom / Natural / Biological Materials ──────────────────────────────────

/** GET /api/custom-materials — list all user-saved custom materials */
router.get("/custom-materials", async (_req, res) => {
  try {
    const rows = await db.select().from(customMaterialsTable).orderBy(customMaterialsTable.createdAt);
    res.json(rows);
  } catch (err: any) {
    res.status(500).json({ error: err?.message ?? "Failed to fetch custom materials" });
  }
});

/** POST /api/custom-materials — save a new custom material */
router.post("/custom-materials", async (req, res) => {
  try {
    const body = req.body ?? {};
    const name = (body.name ?? "").trim();
    if (!name) return res.status(400).json({ error: "name is required" });

    const record = {
      id:              randomUUID(),
      name,
      materialClass:   body.material_class ?? "undefined_extract",
      compositionMode: body.composition_mode ?? "undefined",
      knownComponents: Array.isArray(body.known_components) ? body.known_components : [],
      pretreatment:    Array.isArray(body.pretreatment) ? body.pretreatment : [],
      sourceNote:      body.source_note ?? null,
      dbStatus:        "custom_material",
      activeHypothesis: body.active_hypothesis ?? null,
      reviewRequired:  body.review_required !== false,
    };

    const [inserted] = await db.insert(customMaterialsTable).values(record).returning();
    res.status(201).json(inserted);
  } catch (err: any) {
    res.status(500).json({ error: err?.message ?? "Failed to save custom material" });
  }
});

/** DELETE /api/custom-materials/:id — remove a custom material */
router.delete("/custom-materials/:id", async (req, res) => {
  try {
    await db.delete(customMaterialsTable).where(eq(customMaterialsTable.id, req.params.id));
    res.json({ deleted: true });
  } catch (err: any) {
    res.status(500).json({ error: err?.message ?? "Failed to delete custom material" });
  }
});

export default router;
