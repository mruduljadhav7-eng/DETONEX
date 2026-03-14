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
}

export interface CharacterizationResult {
  technique: string;
  abbr: string;
  expectedResults: string;
  keyPeaksOrValues: string[];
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
  timestamp: string;
}

function getChemicalById(id: string): Chemical | undefined {
  return CHEMICALS.find((c) => c.id === id);
}

export async function analyzeReaction(input: ReactionInput): Promise<ReactionOutput> {
  const selectedChemicals = input.chemicals
    .map((c) => {
      const chem = getChemicalById(c.chemicalId);
      return chem ? { ...chem, amount: c.amount, unit: c.unit } : null;
    })
    .filter(Boolean) as (Chemical & { amount: number; unit: string })[];

  const chemicalsList = selectedChemicals
    .map((c) => `${c.name} (${c.formula}, ${c.amount}${c.unit}, state: ${c.state})`)
    .join("\n  - ");

  // Parse equipment and characterization from hypothesis
  const hypothesis = input.hypothesis;
  const equipmentMatch = hypothesis.match(/Equipment in use: ([^|]+)/);
  const charMatch = hypothesis.match(/Characterization techniques: ([^|]+)/);

  const equipmentStr = equipmentMatch ? equipmentMatch[1].trim() : "Standard glassware";
  const charTechniques = charMatch
    ? charMatch[1].trim().split(",").map(s => s.trim()).filter(Boolean)
    : [];

  const tempStr = input.temperature !== undefined ? `${input.temperature}°C` : "25°C";
  const pressStr = input.pressure !== undefined ? `${input.pressure} atm` : "1 atm";

  // Build characterization section for the prompt
  const charSection = charTechniques.length > 0
    ? `\nCHARACTERIZATION TECHNIQUES SELECTED: ${charTechniques.join(", ")}
For each selected technique, predict what results would be expected when characterizing the PRODUCTS of this reaction. Be specific with values, peak positions, and interpretation.`
    : "";

  const charJsonSection = charTechniques.length > 0
    ? `,
  "characterizationResults": [
    For each selected technique, an object: {
      "technique": full technique name,
      "abbr": abbreviation (e.g. "XRD", "FTIR", "NMR"),
      "expectedResults": 2-3 sentence description of what would be observed,
      "keyPeaksOrValues": array of specific expected values (e.g. "XRD: 2θ = 31.7° (NaCl 200)", "FTIR: 1720 cm⁻¹ C=O stretch", "NMR: δ 3.5 ppm (CH₂)")
    }
  ]`
    : '';

  const prompt = `You are an expert chemistry professor at MJ Labs running a virtual synthesis experiment.

EXPERIMENT PARAMETERS:
  - Equipment: ${equipmentStr}
  - Temperature: ${tempStr}
  - Pressure: ${pressStr}
  - Chemicals in vessel:
  - ${chemicalsList}
${charSection}

Your primary task: Identify ALL possible reaction products under these exact conditions.
Consider: the specific equipment (electrochemical workstation → electrolysis, microwave → rapid synthesis, photocatalytic reactor → light-driven reactions, sonicator → sonochemistry, autoclave → hydrothermal synthesis, vacuum chamber → low-pressure reactions).
Consider: temperature, pressure effects on equilibrium and kinetics.
Consider: all possible side reactions and byproducts.

Return ONLY valid JSON with this EXACT structure:
{
  "success": boolean,
  "products": string[] (main products with formulas, e.g. ["Sodium Chloride (NaCl)", "Water (H₂O)"]),
  "byproducts": string[] (secondary/minor products),
  "observations": string[] (4-8 vivid, specific observable phenomena),
  "explanation": string (3-5 paragraph scientific explanation: mechanism, equipment role, equations, thermodynamics, applications),
  "reactionType": string (e.g. "Acid-Base Neutralization", "Electrolysis", "Photocatalytic Oxidation"),
  "equation": string (balanced equation with → and state labels (s)(l)(g)(aq)),
  "enthalpyChange": number or null (ΔH kJ/mol, negative=exothermic),
  "isExothermic": boolean,
  "safetyWarnings": string[] (specific hazards),
  "colorChange": string,
  "precipitate": boolean,
  "gasEvolved": boolean${charJsonSection}
}

Be rigorous and scientifically accurate. If no reaction, still explain what happens.`;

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
      observations: ["Analysis failed — check chemical compatibility and try again."],
      explanation: "Unable to analyze this reaction. The AI engine encountered an error. Please verify chemical selections and retry.",
      safetyWarnings: ["Exercise caution with unknown chemical combinations"],
      precipitate: false,
      gasEvolved: false,
      characterizationResults: [],
      timestamp: new Date().toISOString(),
    };
  }
}
