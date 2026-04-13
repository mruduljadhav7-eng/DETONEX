import OpenAI from "openai";
import { CHEMICALS, type Chemical } from "../data/chemicals";
import { CATALYST_CHEMICALS } from "../data/chemicals.catalysts";
import { MATERIAL_CHEMICALS } from "../data/chemicals.materials";
import { REACTION_SIMULATION_SYSTEM_PROMPT, buildReactionUserPrompt } from "../prompts/reactionSimulation";
import { validateReaction, formatWarningsForPrompt } from "./chemValidation";

const openai = new OpenAI({
  baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
  apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
});

const ALL_CHEMICALS = [...CHEMICALS, ...CATALYST_CHEMICALS, ...MATERIAL_CHEMICALS];

export interface ReactionInput {
  hypothesis: string;
  chemicals: Array<{ chemicalId: string; amount: number; unit: string }>;
  equipment?: string[];
  temperature?: number;
  pressure?: number;
  catalyst?: string;
  atmosphere?: string;
  stirring?: string;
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
  validationWarnings?: Array<{ code: string; severity: string; message: string; mitigation?: string }>;
}

function getChemicalById(id: string): Chemical | undefined {
  return ALL_CHEMICALS.find((c) => c.id === id);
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

  // ── Pre-flight chemistry validation ───────────────────────────────────────
  const validation = validateReaction({
    chemicals: selectedChemicals.map(c => ({ name: c.name, formula: c.formula })),
    temperature: input.temperature,
    duration: undefined,
  });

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
2. Do NOT add any extra techniques.
3. Use the EXACT abbreviation provided in the abbr field.
4. keyPeaksOrValues MUST be an array of plain STRINGS:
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

  // Inject validation warnings into the prompt so the AI is biased toward caution
  const validationNote = formatWarningsForPrompt(validation);

  const userPrompt = buildReactionUserPrompt({
    tempStr, pressStr, atmStr, stirStr, equipmentStr, eqParStr,
    chemicalsList: chemicalsList + validationNote,
    charSection, charJsonSection,
  });

  try {
    const response = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        { role: "system", content: REACTION_SIMULATION_SYSTEM_PROMPT },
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

    const mechanism: Mechanism | undefined = parsed.mechanism ? {
      summary: String(parsed.mechanism.summary ?? ""),
      key_steps: (parsed.mechanism.key_steps ?? []).map((s: any) => ({
        description: String(s.description ?? ""),
        type: String(s.type ?? "other"),
        step_index: Number(s.step_index ?? 0),
      })),
    } : undefined;

    const structuredSafety: StructuredSafety | undefined = parsed.structuredSafety ? {
      overall_hazard_level: parsed.structuredSafety.overall_hazard_level ?? "LOW",
      explosive_risk: parsed.structuredSafety.explosive_risk ?? "NONE",
      issues: (parsed.structuredSafety.issues ?? []).map((i: any) => ({
        description: String(i.description ?? ""),
        severity: i.severity ?? "LOW",
        mitigation: String(i.mitigation ?? ""),
      })),
      ppe: (parsed.structuredSafety.ppe ?? []).map(String),
      disposal: String(parsed.structuredSafety.disposal ?? ""),
    } : undefined;

    const optimisation_seed: OptimisationSeed | undefined = parsed.optimisation_seed ? {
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
    } : undefined;

    const arm_flags: ArmFlags | undefined = parsed.arm_flags ? {
      restricted_chemistry_detected: Boolean(parsed.arm_flags.restricted_chemistry_detected),
      category: (parsed.arm_flags.category ?? []).map(String),
      note: String(parsed.arm_flags.note ?? ""),
    } : undefined;

    // Merge validation HIGH/CRITICAL warnings into safetyWarnings for the UI
    const extraWarnings = validation.warnings
      .filter(w => w.severity === "HIGH" || w.severity === "CRITICAL")
      .map(w => `⚠ ${w.code}: ${w.message}`);
    const safetyWarnings = [...(parsed.safetyWarnings ?? []), ...extraWarnings];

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
      safetyWarnings,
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
      validationWarnings: validation.warnings,
    };
  } catch (error) {
    console.error("AI reaction analysis failed:", error);
    const extraWarnings = validation.warnings
      .filter(w => w.severity === "HIGH" || w.severity === "CRITICAL")
      .map(w => `⚠ ${w.code}: ${w.message}`);
    return {
      id: `rxn_${Date.now()}`,
      hypothesis: input.hypothesis,
      success: false,
      products: [],
      byproducts: [],
      observations: ["Analysis failed — check chemical compatibility and retry."],
      explanation: "Unable to analyze this reaction. The AI engine encountered an error. Please verify your selections and retry.",
      safetyWarnings: ["Exercise caution with unknown chemical combinations", ...extraWarnings],
      precipitate: false,
      gasEvolved: false,
      characterizationResults: [],
      yields: [],
      reactionReferences: [],
      timestamp: new Date().toISOString(),
      validationWarnings: validation.warnings,
    };
  }
}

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
