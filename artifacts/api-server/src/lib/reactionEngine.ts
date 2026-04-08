import OpenAI from "openai";
import { CHEMICALS, type Chemical } from "../data/chemicals";

const openai = new OpenAI({
  baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
  apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
});

export interface ReactionInput {
  hypothesis: string;
  chemicals: Array<{ chemicalId: string; amount: number; unit: string }>;
  equipment?: string[];
  temperature?: number;
  pressure?: number;
  catalyst?: string;
  /** "air" | "nitrogen" | "oxygen" | "argon" | "vacuum" */
  atmosphere?: string;
  /** "none" | "low" | "medium" | "high" */
  stirring?: string;
  /** per-equipment parameter values: { [equipId]: { [paramKey]: number } } */
  equipmentParams?: Record<string, Record<string, number>>;
}

export interface CharacterizationResult {
  technique: string;
  abbr: string;
  expectedResults: string;
  keyPeaksOrValues: string[];
}

export interface ProductYield {
  product: string;
  moles: number | null;
  grams: number | null;
  molarMass: number | null;
}

export interface ReactionReference {
  title: string;
  authors: string;
  journal: string;
  year: number;
  doi: string;
  url: string;
}

export interface ReactionOutput {
  id: string;
  hypothesis: string;
  success: boolean;
  products: string[];
  byproducts: string[];
  observations: string[];
  explanation: string;
  reactionType?: string;
  equation?: string;
  enthalpyChange?: number;
  isExothermic?: boolean;
  safetyWarnings?: string[];
  colorChange?: string;
  precipitate?: boolean;
  gasEvolved?: boolean;
  characterizationResults?: CharacterizationResult[];
  yields?: ProductYield[];
  reactionReferences?: ReactionReference[];
  timestamp: string;
}

function getChemicalById(id: string): Chemical | undefined {
  return CHEMICALS.find((c) => c.id === id);
}

function fmtEquipmentParams(params: Record<string, Record<string, number>>): string {
  if (!params || Object.keys(params).length === 0) return "";
  return "\n  Equipment parameters: " +
    Object.entries(params)
      .map(([eqId, vals]) => `${eqId}(${Object.entries(vals).map(([k, v]) => `${k}=${v}`).join(", ")})`)
      .join("; ");
}

export async function analyzeReaction(input: ReactionInput): Promise<ReactionOutput> {
  const selectedChemicals = input.chemicals
    .map((c) => {
      const chem = getChemicalById(c.chemicalId);
      return chem ? { ...chem, amount: c.amount, unit: c.unit } : null;
    })
    .filter(Boolean) as (Chemical & { amount: number; unit: string })[];

  const chemicalsList = selectedChemicals
    .map((c) => `${c.name} (${c.formula}, ${c.amount} ${c.unit}, MW=${c.molarMass ?? "?"} g/mol, state:${c.state})`)
    .join("\n    - ");

  const hypothesis = input.hypothesis;
  const equipmentMatch = hypothesis.match(/Equipment in use: ([^|]+)/);
  const charMatch = hypothesis.match(/Characterization techniques: ([^|]+)/);
  const equipmentStr = equipmentMatch ? equipmentMatch[1].trim() : "Standard glassware";
  const charTechniques = charMatch
    ? charMatch[1].trim().split(",").map(s => s.trim()).filter(Boolean)
    : [];

  const tempStr  = input.temperature  !== undefined ? `${input.temperature}°C` : "25°C";
  const pressStr = input.pressure     !== undefined ? `${input.pressure} atm` : "1 atm";
  const atmStr   = input.atmosphere   ?? "air";
  const stirStr  = input.stirring     ?? "none";
  const eqParStr = fmtEquipmentParams(input.equipmentParams ?? {});

  const charSection = charTechniques.length > 0
    ? `\nCHARACTERIZATION TECHNIQUES (STRICT):
The user selected ONLY these ${charTechniques.length} technique(s): ${charTechniques.join(", ")}.
CRITICAL RULES:
1. Return characterizationResults with EXACTLY ${charTechniques.length} entry/entries — one per selected technique above.
2. Do NOT add any extra techniques (no FTIR if not listed, no NMR if not listed, etc.).
3. Use the EXACT abbreviation provided (e.g. "CV", "SEM", "XRD") in the abbr field.
4. keyPeaksOrValues MUST be an array of plain STRINGS (never objects):
   - NMR: "δ 7.26 ppm (s, 1H, ArH)"
   - FTIR: "3400 cm⁻¹ (O-H stretch)"
   - XRD: "2θ = 25.3° (004 plane)"
   - UV-Vis: "λmax = 365 nm"
   - SEM/TEM: "particle size ~50 nm, spherical morphology"
   - CV: "Epa = 0.35 V, Epc = 0.28 V vs Ag/AgCl"
   - All others: plain descriptive strings with numeric values.`
    : "";

  const charJsonSection = charTechniques.length > 0
    ? `,\n  "characterizationResults": [
    /* EXACTLY ${charTechniques.length} entry/entries — one for EACH selected technique, NO extras */
    { "technique": "full technique name", "abbr": "EXACT_ABBR_FROM_LIST", "expectedResults": "...", "keyPeaksOrValues": ["plain string 1", "plain string 2"] }
  ]`
    : "";

  const prompt = `You are an expert chemistry professor at MJ Labs running a virtual synthesis simulation.

EXPERIMENT CONDITIONS:
  - Temperature: ${tempStr}
  - Pressure: ${pressStr}
  - Atmosphere: ${atmStr} (headspace gas above the reaction mixture)
  - Stirring: ${stirStr}
  - Equipment: ${equipmentStr}${eqParStr}
  - Reagents (with moles/g and MW):
    - ${chemicalsList}
${charSection}

INSTRUCTIONS:
1. Identify ALL realistic products given the exact equipment, temperature, pressure, atmosphere, and stirring rate.
2. Consider how atmosphere changes reactivity (N₂/Ar = inert, O₂ = oxidising, vacuum = removes dissolved gas).
3. Consider stirring: high stirring = better mass transfer, emulsions; none = diffusion-limited.
4. Consider equipment-specific effects (autoclave → hydrothermal conditions, microwave → dielectric heating, flow reactor → precise residence time, UV lamp → photolysis, electrochemical → redox at controlled potential).
5. Calculate the LIMITING REAGENT based on the molar amounts provided and compute theoretical yields for each product.
6. For reactionReferences, provide 2-4 REAL published research papers or review articles that are directly relevant to this specific reaction type, mechanism, or products. Include accurate DOIs and real journal names. Use Google Scholar / ACS / RSC / Wiley / Springer references.

Return ONLY valid JSON with this EXACT structure — no markdown, no explanation outside JSON:
{
  "success": boolean,
  "products": ["product name with formula, e.g. Water (H₂O)", ...],
  "byproducts": ["..."],
  "observations": ["vivid description of what you see/smell/measure", ...],
  "explanation": "3-5 paragraph scientific explanation of mechanism, equipment effects, thermodynamics, and applications",
  "reactionType": "e.g. Acid-Base Neutralisation",
  "equation": "balanced equation with → and state labels",
  "enthalpyChange": number_or_null,
  "isExothermic": boolean,
  "safetyWarnings": ["..."],
  "colorChange": "description or 'No colour change'",
  "precipitate": boolean,
  "gasEvolved": boolean,
  "yields": [
    {
      "product": "EXACT product name as it appears in the products array",
      "moles": number_or_null,
      "grams": number_or_null,
      "molarMass": number_or_null
    }
  ],
  "reactionReferences": [
    {
      "title": "Full paper title",
      "authors": "First Author et al.",
      "journal": "Journal Name",
      "year": 2023,
      "doi": "10.xxxx/xxxxx",
      "url": "https://doi.org/10.xxxx/xxxxx"
    }
  ]${charJsonSection}
}`;

  try {
    const response = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [{ role: "user", content: prompt }],
      response_format: { type: "json_object" },
    });

    const content = response.choices[0]?.message?.content;
    if (!content) throw new Error("No response from AI");
    const parsed = JSON.parse(content);

    // Sanitise characterizationResults: ensure keyPeaksOrValues items are strings
    const charResults: CharacterizationResult[] = (parsed.characterizationResults ?? []).map((cr: any) => ({
      technique: String(cr.technique ?? ""),
      abbr: String(cr.abbr ?? ""),
      expectedResults: String(cr.expectedResults ?? ""),
      keyPeaksOrValues: (cr.keyPeaksOrValues ?? []).map((v: any) =>
        typeof v === "string" ? v : objectToString(v)
      ),
    }));

    return {
      id: `rxn_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      hypothesis: input.hypothesis,
      success: parsed.success ?? true,
      products: parsed.products ?? [],
      byproducts: parsed.byproducts ?? [],
      observations: parsed.observations ?? [],
      explanation: parsed.explanation ?? "Reaction analysis completed.",
      reactionType: parsed.reactionType,
      equation: parsed.equation,
      enthalpyChange: parsed.enthalpyChange,
      isExothermic: parsed.isExothermic,
      safetyWarnings: parsed.safetyWarnings ?? [],
      colorChange: parsed.colorChange,
      precipitate: parsed.precipitate ?? false,
      gasEvolved: parsed.gasEvolved ?? false,
      characterizationResults: charResults,
      yields: parsed.yields ?? [],
      reactionReferences: parsed.reactionReferences ?? [],
      timestamp: new Date().toISOString(),
    };
  } catch (error) {
    console.error("AI reaction analysis failed:", error);
    return {
      id: `rxn_${Date.now()}`,
      hypothesis: input.hypothesis,
      success: false,
      products: [],
      byproducts: [],
      observations: ["Analysis failed — check chemical compatibility and retry."],
      explanation: "Unable to analyze this reaction. The AI engine encountered an error. Please verify your selections and retry.",
      safetyWarnings: ["Exercise caution with unknown chemical combinations"],
      precipitate: false,
      gasEvolved: false,
      characterizationResults: [],
      yields: [],
      reactionReferences: [],
      timestamp: new Date().toISOString(),
    };
  }
}

/**
 * Convert any peak value (string, number, or NMR object) to a readable string.
 * Handles all known AI-generated NMR object shapes:
 *   { nucleus, peak, units, multiplicity, integration, J, assignment }
 *   { shift_ppm, multiplicity, integration, J_Hz, assignment }
 *   { nucleus, peak_ppm, linewidth_Hz_estimate, assignment }
 *   { nucleus, compound, peaks: [...] }
 */
function objectToString(obj: any): string {
  if (obj == null) return "";
  if (typeof obj === "string") return obj.trim();
  if (typeof obj === "number") return String(obj);
  if (Array.isArray(obj)) return obj.map(objectToString).filter(Boolean).join("; ");
  if (typeof obj !== "object") return String(obj);

  // Nested peaks array
  if (Array.isArray(obj.peaks)) {
    const header = [obj.nucleus, obj.compound].filter(Boolean).join(" ");
    const inner = obj.peaks.map(objectToString).join("; ");
    return header ? `${header}: ${inner}` : inner;
  }

  const parts: string[] = [];
  if (obj.nucleus) parts.push(String(obj.nucleus));
  const shift = obj.peak ?? obj.shift_ppm ?? obj.peak_ppm ?? obj["shift (ppm)"];
  const unit = obj.units ?? "ppm";
  if (shift != null) parts.push(`δ ${shift} ${unit}`);
  if (obj.multiplicity) parts.push(`(${obj.multiplicity})`);
  const integ = obj.integration ?? obj["integration (H)"];
  if (integ != null) parts.push(`${integ}H`);
  const J = obj.J ?? obj.J_Hz ?? obj["J (Hz)"];
  if (J != null) parts.push(`J=${J} Hz`);
  if (obj.assignment) parts.push(String(obj.assignment));
  if (obj.linewidth_Hz_estimate) parts.push(`lw=${obj.linewidth_Hz_estimate} Hz`);
  if (parts.length > 0) return parts.join(", ");

  return Object.entries(obj)
    .filter(([, v]) => v != null && v !== "")
    .map(([k, v]) => `${k}: ${v}`)
    .join("; ");
}
