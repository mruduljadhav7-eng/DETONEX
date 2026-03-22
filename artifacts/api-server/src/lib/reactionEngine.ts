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
    ? `\nCHARACTERIZATION TECHNIQUES: ${charTechniques.join(", ")}
For each technique, predict specific expected results when characterizing the products. Include numeric peak positions, values, and scientific interpretation.`
    : "";

  const charJsonSection = charTechniques.length > 0
    ? `,\n  "characterizationResults": [ /* one object per selected technique: { technique, abbr, expectedResults, keyPeaksOrValues[] } */ ]`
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

Return ONLY valid JSON with this EXACT structure — no markdown, no explanation:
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
  ]${charJsonSection}
}`;

  try {
    const response = await openai.chat.completions.create({
      model: "gpt-5-mini",
      messages: [{ role: "user", content: prompt }],
      response_format: { type: "json_object" },
    });

    const content = response.choices[0]?.message?.content;
    if (!content) throw new Error("No response from AI");
    const parsed = JSON.parse(content);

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
      characterizationResults: parsed.characterizationResults ?? [],
      yields: parsed.yields ?? [],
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
      timestamp: new Date().toISOString(),
    };
  }
}
