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
    .map((c) => `${c.name} (${c.formula}, ${c.amount}${c.unit}, state: ${c.state}, pH: ${c.ph ?? "N/A"})`)
    .join("\n  - ");

  const equipmentNote = input.hypothesis.includes("Equipment in use:")
    ? input.hypothesis
    : `Equipment: ${input.equipment?.join(", ") || "Standard glassware"}`;

  const tempStr = input.temperature !== undefined ? `${input.temperature}°C` : "25°C";
  const pressStr = input.pressure !== undefined ? `${input.pressure} atm` : "1 atm";

  const prompt = `You are an expert chemistry professor at MJ Labs running a virtual synthesis experiment.

EXPERIMENT PARAMETERS:
  - ${equipmentNote}
  - Temperature: ${tempStr}
  - Pressure: ${pressStr}
  - Chemicals added to vessel:
  - ${chemicalsList}

Your primary task: Identify ALL possible reaction products that could form under these exact conditions.
Consider: the specific equipment selected (e.g. electrochemical workstation enables electrolysis, microwave enables rapid synthesis, photocatalytic reactor enables light-driven reactions, sonicator enables sonochemistry, centrifuge is for separation not reaction, autoclave enables hydrothermal synthesis, vacuum chamber enables low-pressure reactions).
Consider: temperature, pressure, and concentration effects on equilibrium and kinetics.
Consider: all possible side reactions and byproducts.

Return ONLY valid JSON with this EXACT structure:
{
  "success": boolean,
  "products": string[] (MAIN products with their chemical formulas, e.g. ["Sodium Chloride (NaCl)", "Water (H₂O)"] — list every possible product),
  "byproducts": string[] (any secondary or minor products),
  "observations": string[] (vivid, specific observable phenomena: 4-8 items covering color, temperature change, precipitate, gas, odor, etc.),
  "explanation": string (3-5 paragraph scientific explanation covering: reaction mechanism, why the chosen equipment facilitates this reaction, ionic/molecular equations, thermodynamics, real-world applications),
  "reactionType": string (e.g. "Acid-Base Neutralization", "Oxidation-Reduction", "Electrolysis", "Sonochemical", "Photocatalytic Oxidation", "Hydrothermal Synthesis", "Precipitation", etc.),
  "equation": string (balanced chemical equation with → arrow and state labels (s), (l), (g), (aq)),
  "enthalpyChange": number (ΔH in kJ/mol, negative = exothermic, null if unknown),
  "isExothermic": boolean,
  "safetyWarnings": string[] (specific hazards for this reaction: toxic gases, corrosives, explosion risk, etc.),
  "colorChange": string (e.g. "Colorless to deep blue", or "No color change"),
  "precipitate": boolean,
  "gasEvolved": boolean
}

Be rigorous and complete. If no meaningful reaction occurs, still describe what happens (dissolution, mixing, etc.).`;

  try {
    const response = await openai.chat.completions.create({
      model: "gpt-5-mini",
      messages: [{ role: "user", content: prompt }],
      response_format: { type: "json_object" },
      temperature: 0.25,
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
      timestamp: new Date().toISOString(),
    };
  }
}
