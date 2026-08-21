/**
 * Product reference links keyed by common formula strings.
 * Covers the most frequently predicted products in virtual chemistry.
 */

export interface ProductReference {
  title: string;
  source: string;
  url: string;
}

const REFERENCE_MAP: Record<string, ProductReference[]> = {
  // ── Water ───────────────────────────────────────────────────────────────
  "H2O": [
    { title: "Water – Compound Summary", source: "PubChem", url: "https://pubchem.ncbi.nlm.nih.gov/compound/962" },
    { title: "Water – NIST WebBook", source: "NIST", url: "https://webbook.nist.gov/cgi/cbook.cgi?ID=7732-18-5" },
  ],
  // ── Common salts ─────────────────────────────────────────────────────────
  "NaCl": [
    { title: "Sodium Chloride – Compound Summary", source: "PubChem", url: "https://pubchem.ncbi.nlm.nih.gov/compound/5234" },
    { title: "Sodium Chloride – NIST WebBook", source: "NIST", url: "https://webbook.nist.gov/cgi/cbook.cgi?ID=7647-14-5" },
  ],
  "KCl": [
    { title: "Potassium Chloride – Compound Summary", source: "PubChem", url: "https://pubchem.ncbi.nlm.nih.gov/compound/4873" },
  ],
  "CaCl2": [
    { title: "Calcium Chloride – Compound Summary", source: "PubChem", url: "https://pubchem.ncbi.nlm.nih.gov/compound/5284359" },
  ],
  "MgCl2": [
    { title: "Magnesium Chloride – Compound Summary", source: "PubChem", url: "https://pubchem.ncbi.nlm.nih.gov/compound/24584" },
  ],
  "NH4Cl": [
    { title: "Ammonium Chloride – Compound Summary", source: "PubChem", url: "https://pubchem.ncbi.nlm.nih.gov/compound/25517" },
  ],
  "Na2SO4": [
    { title: "Sodium Sulfate – Compound Summary", source: "PubChem", url: "https://pubchem.ncbi.nlm.nih.gov/compound/24436" },
  ],
  "K2SO4": [
    { title: "Potassium Sulfate – Compound Summary", source: "PubChem", url: "https://pubchem.ncbi.nlm.nih.gov/compound/24507" },
  ],
  "BaSO4": [
    { title: "Barium Sulfate – Compound Summary", source: "PubChem", url: "https://pubchem.ncbi.nlm.nih.gov/compound/24414" },
    { title: "Barium Sulfate – NIST WebBook", source: "NIST", url: "https://webbook.nist.gov/cgi/cbook.cgi?ID=7727-43-7" },
  ],
  "Na2CO3": [
    { title: "Sodium Carbonate – Compound Summary", source: "PubChem", url: "https://pubchem.ncbi.nlm.nih.gov/compound/10340" },
  ],
  "CaCO3": [
    { title: "Calcium Carbonate – Compound Summary", source: "PubChem", url: "https://pubchem.ncbi.nlm.nih.gov/compound/10112" },
    { title: "Calcium Carbonate – NIST WebBook", source: "NIST", url: "https://webbook.nist.gov/cgi/cbook.cgi?ID=471-34-1" },
  ],
  // ── Acids ────────────────────────────────────────────────────────────────
  "HCl": [
    { title: "Hydrochloric Acid – Compound Summary", source: "PubChem", url: "https://pubchem.ncbi.nlm.nih.gov/compound/313" },
  ],
  "H2SO4": [
    { title: "Sulfuric Acid – Compound Summary", source: "PubChem", url: "https://pubchem.ncbi.nlm.nih.gov/compound/1118" },
  ],
  "HNO3": [
    { title: "Nitric Acid – Compound Summary", source: "PubChem", url: "https://pubchem.ncbi.nlm.nih.gov/compound/944" },
  ],
  "H2CO3": [
    { title: "Carbonic Acid – Compound Summary", source: "PubChem", url: "https://pubchem.ncbi.nlm.nih.gov/compound/767" },
  ],
  "CH3COOH": [
    { title: "Acetic Acid – Compound Summary", source: "PubChem", url: "https://pubchem.ncbi.nlm.nih.gov/compound/176" },
    { title: "Acetic Acid – NIST WebBook", source: "NIST", url: "https://webbook.nist.gov/cgi/cbook.cgi?ID=64-19-7" },
  ],
  // ── Bases & hydroxides ───────────────────────────────────────────────────
  "NaOH": [
    { title: "Sodium Hydroxide – Compound Summary", source: "PubChem", url: "https://pubchem.ncbi.nlm.nih.gov/compound/14798" },
  ],
  "KOH": [
    { title: "Potassium Hydroxide – Compound Summary", source: "PubChem", url: "https://pubchem.ncbi.nlm.nih.gov/compound/14813" },
  ],
  "Ca(OH)2": [
    { title: "Calcium Hydroxide – Compound Summary", source: "PubChem", url: "https://pubchem.ncbi.nlm.nih.gov/compound/6093208" },
  ],
  "Mg(OH)2": [
    { title: "Magnesium Hydroxide – Compound Summary", source: "PubChem", url: "https://pubchem.ncbi.nlm.nih.gov/compound/73981" },
  ],
  // ── Gases ────────────────────────────────────────────────────────────────
  "CO2": [
    { title: "Carbon Dioxide – Compound Summary", source: "PubChem", url: "https://pubchem.ncbi.nlm.nih.gov/compound/280" },
    { title: "Carbon Dioxide – NIST WebBook", source: "NIST", url: "https://webbook.nist.gov/cgi/cbook.cgi?ID=124-38-9" },
  ],
  "O2": [
    { title: "Oxygen – Compound Summary", source: "PubChem", url: "https://pubchem.ncbi.nlm.nih.gov/compound/977" },
  ],
  "H2": [
    { title: "Hydrogen – Compound Summary", source: "PubChem", url: "https://pubchem.ncbi.nlm.nih.gov/compound/783" },
  ],
  "NH3": [
    { title: "Ammonia – Compound Summary", source: "PubChem", url: "https://pubchem.ncbi.nlm.nih.gov/compound/222" },
    { title: "Ammonia – NIST WebBook", source: "NIST", url: "https://webbook.nist.gov/cgi/cbook.cgi?ID=7664-41-7" },
  ],
  "SO2": [
    { title: "Sulfur Dioxide – Compound Summary", source: "PubChem", url: "https://pubchem.ncbi.nlm.nih.gov/compound/1119" },
  ],
  "Cl2": [
    { title: "Chlorine – Compound Summary", source: "PubChem", url: "https://pubchem.ncbi.nlm.nih.gov/compound/24526" },
  ],
  "N2": [
    { title: "Nitrogen – Compound Summary", source: "PubChem", url: "https://pubchem.ncbi.nlm.nih.gov/compound/947" },
  ],
  // ── Oxides ───────────────────────────────────────────────────────────────
  "CaO": [
    { title: "Calcium Oxide – Compound Summary", source: "PubChem", url: "https://pubchem.ncbi.nlm.nih.gov/compound/14778" },
  ],
  "MgO": [
    { title: "Magnesium Oxide – Compound Summary", source: "PubChem", url: "https://pubchem.ncbi.nlm.nih.gov/compound/14792" },
  ],
  "Fe2O3": [
    { title: "Iron(III) Oxide – Compound Summary", source: "PubChem", url: "https://pubchem.ncbi.nlm.nih.gov/compound/518696" },
  ],
  "Fe3O4": [
    { title: "Magnetite – Compound Summary", source: "PubChem", url: "https://pubchem.ncbi.nlm.nih.gov/compound/16211978" },
  ],
  "TiO2": [
    { title: "Titanium Dioxide – Compound Summary", source: "PubChem", url: "https://pubchem.ncbi.nlm.nih.gov/compound/26042" },
    { title: "Titanium Dioxide – NIST WebBook", source: "NIST", url: "https://webbook.nist.gov/cgi/cbook.cgi?ID=1317-80-2" },
  ],
  "ZnO": [
    { title: "Zinc Oxide – Compound Summary", source: "PubChem", url: "https://pubchem.ncbi.nlm.nih.gov/compound/14806" },
  ],
  "CuO": [
    { title: "Copper(II) Oxide – Compound Summary", source: "PubChem", url: "https://pubchem.ncbi.nlm.nih.gov/compound/14830" },
  ],
  "Al2O3": [
    { title: "Aluminium Oxide – Compound Summary", source: "PubChem", url: "https://pubchem.ncbi.nlm.nih.gov/compound/9989226" },
  ],
  // ── Organic products ─────────────────────────────────────────────────────
  "C2H5OH": [
    { title: "Ethanol – Compound Summary", source: "PubChem", url: "https://pubchem.ncbi.nlm.nih.gov/compound/702" },
    { title: "Ethanol – NIST WebBook", source: "NIST", url: "https://webbook.nist.gov/cgi/cbook.cgi?ID=64-17-5" },
  ],
  "CH3OH": [
    { title: "Methanol – Compound Summary", source: "PubChem", url: "https://pubchem.ncbi.nlm.nih.gov/compound/887" },
    { title: "Methanol – NIST WebBook", source: "NIST", url: "https://webbook.nist.gov/cgi/cbook.cgi?ID=67-56-1" },
  ],
  "C3H8O": [
    { title: "1-Propanol – Compound Summary", source: "PubChem", url: "https://pubchem.ncbi.nlm.nih.gov/compound/1031" },
  ],
  "C6H12O6": [
    { title: "Glucose – Compound Summary", source: "PubChem", url: "https://pubchem.ncbi.nlm.nih.gov/compound/5793" },
  ],
  "C12H22O11": [
    { title: "Sucrose – Compound Summary", source: "PubChem", url: "https://pubchem.ncbi.nlm.nih.gov/compound/5988" },
  ],
  "C2H4": [
    { title: "Ethylene – Compound Summary", source: "PubChem", url: "https://pubchem.ncbi.nlm.nih.gov/compound/6325" },
  ],
  "C2H2": [
    { title: "Acetylene – Compound Summary", source: "PubChem", url: "https://pubchem.ncbi.nlm.nih.gov/compound/6326" },
  ],
  "CH3COCH3": [
    { title: "Acetone – Compound Summary", source: "PubChem", url: "https://pubchem.ncbi.nlm.nih.gov/compound/180" },
    { title: "Acetone – NIST WebBook", source: "NIST", url: "https://webbook.nist.gov/cgi/cbook.cgi?ID=67-64-1" },
  ],
  "C6H5OH": [
    { title: "Phenol – Compound Summary", source: "PubChem", url: "https://pubchem.ncbi.nlm.nih.gov/compound/996" },
    { title: "Phenol – NIST WebBook", source: "NIST", url: "https://webbook.nist.gov/cgi/cbook.cgi?ID=108-95-2" },
  ],
  "C6H5NO2": [
    { title: "Nitrobenzene – Compound Summary", source: "PubChem", url: "https://pubchem.ncbi.nlm.nih.gov/compound/7416" },
  ],
  "C6H5NH2": [
    { title: "Aniline – Compound Summary", source: "PubChem", url: "https://pubchem.ncbi.nlm.nih.gov/compound/6115" },
  ],
  "C6H5CHO": [
    { title: "Benzaldehyde – Compound Summary", source: "PubChem", url: "https://pubchem.ncbi.nlm.nih.gov/compound/240" },
  ],
  "C6H5COOH": [
    { title: "Benzoic Acid – Compound Summary", source: "PubChem", url: "https://pubchem.ncbi.nlm.nih.gov/compound/243" },
    { title: "Benzoic Acid – NIST WebBook", source: "NIST", url: "https://webbook.nist.gov/cgi/cbook.cgi?ID=65-85-0" },
  ],
  "C8H9NO2": [
    { title: "Paracetamol – Compound Summary", source: "PubChem", url: "https://pubchem.ncbi.nlm.nih.gov/compound/1983" },
  ],
  "C9H8O4": [
    { title: "Aspirin – Compound Summary", source: "PubChem", url: "https://pubchem.ncbi.nlm.nih.gov/compound/2244" },
  ],
  "C3H6O3": [
    { title: "Lactic Acid – Compound Summary", source: "PubChem", url: "https://pubchem.ncbi.nlm.nih.gov/compound/107689" },
  ],
  "HCHO": [
    { title: "Formaldehyde – Compound Summary", source: "PubChem", url: "https://pubchem.ncbi.nlm.nih.gov/compound/712" },
  ],
  "CH3CHO": [
    { title: "Acetaldehyde – Compound Summary", source: "PubChem", url: "https://pubchem.ncbi.nlm.nih.gov/compound/177" },
  ],
  // ── Polymers / macromolecules ─────────────────────────────────────────────
  "PVC": [
    { title: "Polyvinyl Chloride – Compound Summary", source: "PubChem", url: "https://pubchem.ncbi.nlm.nih.gov/compound/6338" },
  ],
  // ── Metals & alloys ──────────────────────────────────────────────────────
  "Fe": [
    { title: "Iron – Element Summary", source: "PubChem", url: "https://pubchem.ncbi.nlm.nih.gov/element/Iron" },
  ],
  "Cu": [
    { title: "Copper – Element Summary", source: "PubChem", url: "https://pubchem.ncbi.nlm.nih.gov/element/Copper" },
  ],
  "Zn": [
    { title: "Zinc – Element Summary", source: "PubChem", url: "https://pubchem.ncbi.nlm.nih.gov/element/Zinc" },
  ],
  "Ag": [
    { title: "Silver – Element Summary", source: "PubChem", url: "https://pubchem.ncbi.nlm.nih.gov/element/Silver" },
  ],
  "Au": [
    { title: "Gold – Element Summary", source: "PubChem", url: "https://pubchem.ncbi.nlm.nih.gov/element/Gold" },
  ],
  "Ni": [
    { title: "Nickel – Element Summary", source: "PubChem", url: "https://pubchem.ncbi.nlm.nih.gov/element/Nickel" },
  ],
};

/**
 * Extract the formula from a product string like "Sodium Chloride (NaCl)"
 * or "Water (H₂O)" and convert unicode subscripts to ASCII for lookup.
 */
function extractFormula(productName: string): string {
  // Look for parenthesised formula at end: "Name (Formula)"
  const match = productName.match(/\(([^)]+)\)\s*$/);
  if (!match) return productName.trim();
  let formula = match[1].trim();
  // Convert unicode subscripts to ASCII digits
  const subs: Record<string, string> = {
    '₀':'0','₁':'1','₂':'2','₃':'3','₄':'4',
    '₅':'5','₆':'6','₇':'7','₈':'8','₉':'9',
  };
  formula = formula.replace(/[₀-₉]/g, ch => subs[ch] || ch);
  return formula;
}

/**
 * Get references for a product string (e.g. "Sodium Chloride (NaCl)").
 * Returns an empty array if no references exist.
 */
export function getReferences(productName: string): ProductReference[] {
  const formula = extractFormula(productName);
  return REFERENCE_MAP[formula] ?? [];
}
