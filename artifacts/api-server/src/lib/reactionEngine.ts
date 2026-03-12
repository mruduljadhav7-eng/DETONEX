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
    .map((c) => `${c.name} (${c.formula}, ${c.amount}${c.unit}, ${c.state})`)
    .join(", ");

  const equipmentList = input.equipment?.join(", ") || "standard glassware";
  const tempStr = input.temperature !== undefined ? `${input.temperature}°C` : "room temperature (~25°C)";
  const pressStr = input.pressure !== undefined ? `${input.pressure} atm` : "1 atm (atmospheric)";
  const catalystStr = input.catalyst ? `Catalyst: ${input.catalyst}` : "No catalyst";

  const prompt = `You are an expert chemistry professor running a virtual chemistry experiment. 
  
Experiment Setup:
- Hypothesis: "${input.hypothesis}"
- Chemicals: ${chemicalsList}
- Equipment: ${equipmentList}
- Temperature: ${tempStr}
- Pressure: ${pressStr}
- ${catalystStr}

Analyze this chemical experiment and provide a detailed, scientifically accurate response in JSON format.

Return ONLY valid JSON with this exact structure:
{
  "success": boolean (true if a meaningful reaction occurs),
  "products": string[] (list of product names, e.g. ["Water", "Sodium Chloride"]),
  "byproducts": string[] (list of byproduct names),
  "observations": string[] (observable phenomena: color change, precipitate, gas, heat, etc - be specific and vivid, 4-8 observations),
  "explanation": string (detailed 3-5 paragraph scientific explanation covering: mechanism, why this reaction happens, ionic/molecular equations, real-world applications, any safety concerns),
  "reactionType": string (e.g. "Neutralization", "Oxidation-Reduction", "Precipitation", "Combustion", "Decomposition", "Double Displacement", "Acid-Base", etc.),
  "equation": string (balanced chemical equation using proper notation with → arrow, show states in parentheses),
  "enthalpyChange": number (ΔH in kJ/mol, negative for exothermic),
  "isExothermic": boolean,
  "safetyWarnings": string[] (specific safety hazards of this particular reaction),
  "colorChange": string (describe color change if any, or "No color change"),
  "precipitate": boolean (true if precipitate forms),
  "gasEvolved": boolean (true if gas is produced)
}

Be scientifically rigorous and detailed. If the reaction doesn't make chemical sense, set success to false and explain why in observations.`;

  try {
    const response = await openai.chat.completions.create({
      model: "gpt-5-mini",
      messages: [{ role: "user", content: prompt }],
      response_format: { type: "json_object" },
      temperature: 0.3,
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
      observations: ["Analysis failed - check chemical compatibility"],
      explanation: "Unable to analyze this reaction. Please check the chemical combinations and try again.",
      safetyWarnings: ["Exercise caution with unknown chemical combinations"],
      precipitate: false,
      gasEvolved: false,
      timestamp: new Date().toISOString(),
    };
  }
}
