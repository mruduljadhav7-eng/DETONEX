import { Router, type IRouter } from "express";
import { CHEMICALS } from "../data/chemicals";

const router: IRouter = Router();

router.get("/chemicals", (_req, res) => {
  res.json(CHEMICALS);
});

/**
 * Online lookup via PubChem REST API.
 * GET /api/chemicals/lookup?q=<name_or_formula>
 * Returns a minimal Chemical-shaped object or 404.
 */
router.get("/chemicals/lookup", async (req, res) => {
  const q = (req.query.q as string | undefined)?.trim();
  if (!q) {
    res.status(400).json({ error: "Missing query parameter q" });
    return;
  }

  // First check local DB
  const localMatch = CHEMICALS.find(
    c => c.name.toLowerCase() === q.toLowerCase() || c.formula.toLowerCase() === q.toLowerCase()
  );
  if (localMatch) {
    res.json({ source: "local", compound: localMatch });
    return;
  }

  try {
    // 1. Resolve to CID
    const encoded = encodeURIComponent(q);
    const cidUrl = `https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/name/${encoded}/cids/JSON`;
    const cidResp = await fetch(cidUrl, { signal: AbortSignal.timeout(8000) });
    if (!cidResp.ok) {
      res.status(404).json({ error: `Compound "${q}" not found on PubChem` });
      return;
    }
    const cidData = await cidResp.json() as { IdentifierList: { CID: number[] } };
    const cid = cidData.IdentifierList?.CID?.[0];
    if (!cid) {
      res.status(404).json({ error: `Compound "${q}" not found on PubChem` });
      return;
    }

    // 2. Fetch compound properties
    const propsUrl = `https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/cid/${cid}/property/MolecularFormula,MolecularWeight,IUPACName,IsomericSMILES/JSON`;
    const propsResp = await fetch(propsUrl, { signal: AbortSignal.timeout(8000) });
    if (!propsResp.ok) throw new Error("Properties fetch failed");
    const propsData = await propsResp.json() as {
      PropertyTable: { Properties: Array<{ MolecularFormula: string; MolecularWeight: number; IUPACName: string }> }
    };
    const props = propsData.PropertyTable?.Properties?.[0];
    if (!props) throw new Error("No properties returned");

    // 3. Build a Chemical-compatible object
    const compound = {
      id: `online_${cid}`,
      name: props.IUPACName || q,
      formula: props.MolecularFormula || "—",
      category: "organic" as const,
      state: "solid" as const,       // best guess — PubChem doesn't return state easily
      color: "#cccccc",
      description: `Fetched from PubChem (CID ${cid}). IUPAC: ${props.IUPACName ?? q}.`,
      molarMass: props.MolecularWeight ?? null,
      hazardLevel: "medium" as const,
      pubchemCid: cid,
      source: "online" as const,
    };

    res.json({ source: "online", compound });
  } catch (err: any) {
    console.error("PubChem lookup error:", err?.message ?? err);
    res.status(502).json({ error: "Online chemical lookup failed. Check your internet connection or try again." });
  }
});

export default router;
