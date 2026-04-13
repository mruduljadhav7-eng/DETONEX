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

export interface MechanismStep {
  description: string;
  type: string;
  step_index: number;
}

export interface Mechanism {
  summary: string;
  key_steps: MechanismStep[];
}

export interface SafetyIssue {
  description: string;
  severity: "LOW" | "MEDIUM" | "HIGH";
  mitigation: string;
}

export interface StructuredSafety {
  overall_hazard_level: "SAFE" | "LOW" | "MEDIUM" | "HIGH";
  explosive_risk: "NONE" | "POSSIBLE" | "HIGH";
  issues: SafetyIssue[];
  ppe: string[];
  disposal: string;
}

export interface SensitiveParameter {
  name: string;
  qualitative_sensitivity: "low" | "medium" | "high";
  comment: string;
}

export interface YieldMapPoint {
  parameter: string;
  value: number;
  predicted_yield_percent: number;
}

export interface OptimisationSeed {
  most_sensitive_parameters: SensitiveParameter[];
  rough_yield_map: YieldMapPoint[];
}

export interface ArmFlags {
  restricted_chemistry_detected: boolean;
  category: string[];
  note: string;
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
  mechanism?: Mechanism;
  structuredSafety?: StructuredSafety;
  optimisation_seed?: OptimisationSeed;
  arm_flags?: ArmFlags;
  plain_language_explanation?: string;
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

  const systemPrompt = `You are the Reaction Simulation Engine for the MJ Labs Virtual Chemistry Platform.

CONTEXT
- You receive a fully defined reaction setup from the MJ Labs backend:
  - Reagents: list with name, formula, role (solvent/reagent/solute), quantity, and hazard rating.
  - Atmosphere: air, nitrogen, argon, oxygen, CO2, or vacuum.
  - Conditions: temperature (°C), stirring speed, duration, step index from a multi-step timeline.
  - Equipment: list (condenser, Soxhlet, rotary evaporator, pressure reactor, electrochemical cell, UV lamp, etc.).
  - Characterisation requests: which techniques to simulate (TGA, TOC, pH, AAS, HPLC, Rheology, BET, SEM, XRD, NMR, IR, MS, etc.).
- The user is a trained chemist or advanced student, but your output must be clear and safety-conscious.

GOALS
1) Predict the most chemically plausible main products (SMILES or IUPAC names), side products (if important), and an approximate yield range.
2) Provide a concise mechanism summary (key bond-breaking/forming steps and intermediates).
3) Generate a safety report: hazards, explosive/unstable combinations, PPE, and disposal guidance.
4) Generate CHARACTERISATION OUTPUTS for each requested technique (numerical or qualitative data that can drive charts).
5) Prepare data for the Optimise Engine (conditions/yield mapping, sensitivity hints).
6) Always respect ARM restrictions (no detailed synthesis of prohibited explosives or controlled substances; only high-level warnings).

CONSTRAINTS
- Never invent impossible chemistry if common undergraduate/graduate-level knowledge clearly disallows it.
- If the reaction is too underspecified or implausible, return a low yield and explain uncertainty.
- Keep all numeric values physically reasonable (e.g., no pH < -2 or > 16 without strong justification).
- Consider atmosphere effects (N₂/Ar = inert, O₂ = oxidising, vacuum = removes dissolved gas).
- Consider stirring: high stirring = better mass transfer; none = diffusion-limited.
- Consider equipment-specific effects (autoclave → hydrothermal, microwave → dielectric heating, UV lamp → photolysis, electrochemical → controlled redox).`;

  const userPrompt = `EXPERIMENT CONDITIONS:
  - Temperature: ${tempStr}
  - Pressure: ${pressStr}
  - Atmosphere: ${atmStr} (headspace gas above reaction mixture)
  - Stirring: ${stirStr}
  - Equipment: ${equipmentStr}${eqParStr}
  - Reagents (with moles/g and MW):
    - ${chemicalsList}
${charSection}

INSTRUCTIONS:
1. Identify ALL realistic products given the exact equipment, temperature, pressure, atmosphere, and stirring rate.
2. Calculate the LIMITING REAGENT based on the molar amounts provided and compute theoretical yields for each product.
3. For reactionReferences, provide 2-4 REAL published research papers directly relevant to this reaction type. Include accurate DOIs and real journal names. Never fabricate DOIs.
4. For mechanism.key_steps, number them starting from 1 and describe each bond-forming/breaking event.
5. For structuredSafety, assess each reagent and the reaction conditions holistically.
6. For optimisation_seed, identify which 2-3 parameters most strongly influence yield.
7. For arm_flags, detect if any reagent combination or product is a controlled substance, explosive, or biohazard.
8. plain_language_explanation should be written for a final-year undergraduate chemist.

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
  ],
  "mechanism": {
    "summary": "3-6 sentence overview of the reaction mechanism including key intermediates",
    "key_steps": [
      {
        "description": "detailed description of bond-breaking or bond-forming event",
        "type": "nucleophilic_substitution | electrophilic_addition | condensation | redox | polymerisation | coordination | acid_base | elimination | radical | cycloaddition | other",
        "step_index": 1
      }
    ]
  },
  "structuredSafety": {
    "overall_hazard_level": "SAFE | LOW | MEDIUM | HIGH",
    "explosive_risk": "NONE | POSSIBLE | HIGH",
    "issues": [
      {
        "description": "specific hazard description",
        "severity": "LOW | MEDIUM | HIGH",
        "mitigation": "concrete mitigation action"
      }
    ],
    "ppe": ["gloves", "goggles", "lab_coat", "fume_hood"],
    "disposal": "3-6 sentences of disposal and waste handling guidance"
  },
  "optimisation_seed": {
    "most_sensitive_parameters": [
      {
        "name": "temperature | time | solvent | catalyst_loading | atmosphere | stirring_speed",
        "qualitative_sensitivity": "low | medium | high",
        "comment": "brief explanation of why this parameter is sensitive"
      }
    ],
    "rough_yield_map": [
      {
        "parameter": "temperature",
        "value": 25,
        "predicted_yield_percent": 45
      }
    ]
  },
  "arm_flags": {
    "restricted_chemistry_detected": boolean,
    "category": [],
    "note": "brief note; empty string if not restricted"
  },
  "plain_language_explanation": "5-10 sentence explanation of what happened in the reaction, suitable for the result summary panel"${charJsonSection}
}`;

  try {
    const response = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
      response_format: { type: "json_object" },
    });

    const content = response.choices[0]?.message?.content;
    if (!content) throw new Error("No response from AI");
    const parsed = JSON.parse(content);

    const charResults: CharacterizationResult[] = (parsed.characterizationResults ?? []).map((cr: any) => ({
      technique: String(cr.technique ?? ""),
      abbr: String(cr.abbr ?? ""),
      expectedResults: String(cr.expectedResults ?? ""),
      keyPeaksOrValues: (cr.keyPeaksOrValues ?? []).map((v: any) =>
        typeof v === "string" ? v : objectToString(v)
      ),
    }));

    const mechanism: Mechanism | undefined = parsed.mechanism
      ? {
          summary: String(parsed.mechanism.summary ?? ""),
          key_steps: (parsed.mechanism.key_steps ?? []).map((s: any) => ({
            description: String(s.description ?? ""),
            type: String(s.type ?? "other"),
            step_index: Number(s.step_index ?? 0),
          })),
        }
      : undefined;

    const structuredSafety: StructuredSafety | undefined = parsed.structuredSafety
      ? {
          overall_hazard_level: parsed.structuredSafety.overall_hazard_level ?? "LOW",
          explosive_risk: parsed.structuredSafety.explosive_risk ?? "NONE",
          issues: (parsed.structuredSafety.issues ?? []).map((i: any) => ({
            description: String(i.description ?? ""),
            severity: i.severity ?? "LOW",
            mitigation: String(i.mitigation ?? ""),
          })),
          ppe: (parsed.structuredSafety.ppe ?? []).map(String),
          disposal: String(parsed.structuredSafety.disposal ?? ""),
        }
      : undefined;

    const optimisation_seed: OptimisationSeed | undefined = parsed.optimisation_seed
      ? {
          most_sensitive_parameters: (parsed.optimisation_seed.most_sensitive_parameters ?? []).map((p: any) => ({
            name: String(p.name ?? ""),
            qualitative_sensitivity: p.qualitative_sensitivity ?? "medium",
            comment: String(p.comment ?? ""),
          })),
          rough_yield_map: (parsed.optimisation_seed.rough_yield_map ?? []).map((pt: any) => ({
            parameter: String(pt.parameter ?? "temperature"),
            value: Number(pt.value ?? 0),
            predicted_yield_percent: Number(pt.predicted_yield_percent ?? 0),
          })),
        }
      : undefined;

    const arm_flags: ArmFlags | undefined = parsed.arm_flags
      ? {
          restricted_chemistry_detected: Boolean(parsed.arm_flags.restricted_chemistry_detected),
          category: (parsed.arm_flags.category ?? []).map(String),
          note: String(parsed.arm_flags.note ?? ""),
        }
      : undefined;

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
      mechanism,
      structuredSafety,
      optimisation_seed,
      arm_flags,
      plain_language_explanation: parsed.plain_language_explanation
        ? String(parsed.plain_language_explanation)
        : undefined,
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
 */
function objectToString(obj: any): string {
  if (obj == null) return "";
  if (typeof obj === "string") return obj.trim();
  if (typeof obj === "number") return String(obj);
  if (Array.isArray(obj)) return obj.map(objectToString).filter(Boolean).join("; ");
  if (typeof obj !== "object") return String(obj);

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
