import OpenAI from "openai";
import { CHEMICALS, type Chemical } from "../data/chemicals";
import { CATALYST_CHEMICALS } from "../data/chemicals.catalysts";
import { MATERIAL_CHEMICALS } from "../data/chemicals.materials";
import {
  REACTION_SIMULATION_SYSTEM_PROMPT,
  COMPOUND_CHARACTERIZATION_SYSTEM_PROMPT,
  buildReactionUserPrompt,
  buildCharacterizationUserPrompt,
  buildCharSections,
  resolveCharFingerprint,
} from "../prompts/reactionSimulation";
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
  char_trust_level: "reference_backed" | "class_pattern" | "illustrative_only" | string;
  expectedResults: string;
  keyPeaksOrValues: string[];
  disclaimer_note?: string | null;
}

export interface ProductYield {
  product: string;
  moles: number | null;
  grams: number | null;
  molarMass: number | null;
  theoretical_grams?: number | null;
  yield_percent?: number | null;
}

export interface ReactionReference {
  title: string;
  authors: string;
  journal: string;
  year: number;
  doi: string;
  url: string;
  reference_valid?: boolean;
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
  stoichiometry_precomputed?: StoichiometryResult;
}

// ── Stoichiometry precomputation ──────────────────────────────────────────────

interface ChemWithMoles {
  name: string;
  formula: string;
  amount: number;
  unit: string;
  molarMass: number | null;
  moles: number | null;
}

interface StoichiometryResult {
  chemicals: ChemWithMoles[];
  limiting_reagent: { name: string; moles: number } | null;
  note: string;
}

/** Convert amount+unit to moles using molar mass. Returns null if conversion not possible. */
function toMoles(amount: number, unit: string, molarMass: number | null): number | null {
  if (!molarMass || molarMass <= 0) return null;
  switch (unit.toLowerCase().trim()) {
    case "g":    return amount / molarMass;
    case "mg":   return (amount / 1000) / molarMass;
    case "kg":   return (amount * 1000) / molarMass;
    case "mol":  return amount;
    case "mmol": return amount / 1000;
    case "µmol":
    case "umol": return amount / 1_000_000;
    default:     return null; // volume units (mL, L) cannot be converted without density
  }
}

function computeStoichiometry(
  selectedChemicals: (Chemical & { amount: number; unit: string })[],
): StoichiometryResult {
  const chemicals: ChemWithMoles[] = selectedChemicals.map(c => {
    const molarMass = c.molarMass ?? null;
    const moles = toMoles(c.amount, c.unit, molarMass);
    return { name: c.name, formula: c.formula, amount: c.amount, unit: c.unit, molarMass, moles };
  });

  // Find limiting reagent: the non-solvent chemical with the smallest mole count.
  // Solvents (category "solvent") are excluded from limiting-reagent consideration.
  const reactants = chemicals.filter(c => {
    const full = selectedChemicals.find(s => s.name === c.name);
    return full?.category !== "solvent" && c.moles !== null && c.moles > 0;
  });

  let limiting: { name: string; moles: number } | null = null;
  for (const r of reactants) {
    if (r.moles !== null && (!limiting || r.moles < limiting.moles)) {
      limiting = { name: r.name, moles: r.moles };
    }
  }

  const note = limiting
    ? `Limiting reagent: ${limiting.name} (${limiting.moles.toFixed(4)} mol). Yields must not exceed what this mole count allows.`
    : "Moles could not be computed for all reagents (volume units or missing MW). LLM should exercise caution with yield estimates.";

  return { chemicals, limiting_reagent: limiting, note };
}

function formatStoichiometryBlock(stoich: StoichiometryResult): string {
  const lines = ["\nPRECOMPUTED_STOICHIOMETRY (use as ground truth — do NOT recompute):"];
  for (const c of stoich.chemicals) {
    const molesStr = c.moles !== null ? `${c.moles.toFixed(4)} mol` : "unknown (volume unit or missing MW)";
    lines.push(`  ${c.name}: ${c.amount} ${c.unit} → ${molesStr}`);
  }
  if (stoich.limiting_reagent) {
    lines.push(`  limiting_reagent: ${stoich.limiting_reagent.name} (${stoich.limiting_reagent.moles.toFixed(4)} mol)`);
  }
  lines.push(`  note: ${stoich.note}`);
  return lines.join("\n") + "\n";
}

// ── DOI validation ────────────────────────────────────────────────────────────

const DOI_REGEX = /^10\.\d{4,9}\/[^\s]{3,}$/;

function validateDoi(doi: string): boolean {
  if (!doi || typeof doi !== "string") return false;
  const cleaned = doi.trim().replace(/^https?:\/\/doi\.org\//i, "");
  return DOI_REGEX.test(cleaned);
}

function postProcessReferences(refs: any[]): ReactionReference[] {
  return refs.map((r: any): ReactionReference => {
    const doi = typeof r.doi === "string" ? r.doi.trim() : "";
    const reference_valid = doi.length > 0 ? validateDoi(doi) : false;
    return {
      title:           String(r.title   ?? ""),
      authors:         String(r.authors ?? ""),
      journal:         String(r.journal ?? ""),
      year:            Number(r.year    ?? 0),
      doi,
      url:             String(r.url     ?? ""),
      reference_valid,
    };
  }).filter(r => r.title.length > 0); // drop empty entries
}

// ── Helper functions ──────────────────────────────────────────────────────────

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

// ── Mode detection helper ─────────────────────────────────────────────────────

function isCompoundCharMode(hypothesis: string): boolean {
  return hypothesis.trimStart().startsWith("MODE:compound_characterization");
}

// ── Compound characterization sub-handler ─────────────────────────────────────

async function analyzeCompoundCharacterization(
  input: ReactionInput,
  selectedChemicals: (Chemical & { amount: number; unit: string })[],
): Promise<ReactionOutput> {
  const hypothesis = input.hypothesis;

  // Parse MODE line: "MODE:compound_characterization | compound: X | formula: Y | ..."
  const parseField = (label: string) => {
    const m = hypothesis.match(new RegExp(`${label}:\\s*([^|]+)`));
    return m ? m[1].trim() : "";
  };

  const compound = selectedChemicals[0];
  const compoundName  = compound?.name  ?? parseField("compound") ?? "Unknown compound";
  const formula       = compound?.formula ?? parseField("formula") ?? "";
  const molarMass     = compound?.molarMass?.toString() ?? "";
  const amount        = compound ? `${input.chemicals[0]?.amount} ${input.chemicals[0]?.unit}` : "unknown amount";

  const charMatch = hypothesis.match(/characterization_techniques:\s*([^|]+)/i);
  const charTechniques = charMatch
    ? charMatch[1].trim().split(",").map(s => s.trim()).filter(Boolean)
    : [];

  // Resolve reference fingerprint for this compound
  const fingerprint = resolveCharFingerprint([compoundName, formula]);
  const referenceDataForTechniques: Record<string, string[]> = {};
  if (fingerprint) {
    for (const tech of charTechniques) {
      for (const [k, v] of Object.entries(fingerprint.data)) {
        const normTech = tech.replace(/[^a-z0-9]/gi, "").toLowerCase();
        const normKey  = k.replace(/[^a-z0-9]/gi, "").toLowerCase();
        if (normTech.includes(normKey) || normKey.includes(normTech)) {
          referenceDataForTechniques[tech] = v;
        }
      }
    }
  }

  const { charSection, charJsonSection, referenceDataBlock } = buildCharSections(
    charTechniques,
    Object.keys(referenceDataForTechniques).length > 0 ? referenceDataForTechniques : undefined,
  );

  const userPrompt = buildCharacterizationUserPrompt({
    compoundName, formula, molarMass, amount, charTechniques, charSection, charJsonSection, referenceDataBlock,
  });

  const stoich = computeStoichiometry(selectedChemicals);

  try {
    const response = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        { role: "system", content: COMPOUND_CHARACTERIZATION_SYSTEM_PROMPT },
        { role: "user",   content: userPrompt },
      ],
      response_format: { type: "json_object" },
    });

    const content = response.choices[0]?.message?.content;
    if (!content) throw new Error("No response from AI");
    const parsed = JSON.parse(content);

    const charResults: CharacterizationResult[] = (parsed.characterizationResults ?? []).map((cr: any) => ({
      technique:        String(cr.technique        ?? ""),
      abbr:             String(cr.abbr             ?? ""),
      char_trust_level: String(cr.char_trust_level ?? "illustrative_only"),
      expectedResults:  String(cr.expectedResults  ?? ""),
      keyPeaksOrValues: (cr.keyPeaksOrValues ?? []).map((v: any) =>
        typeof v === "string" ? v : objectToString(v)
      ),
      disclaimer_note: cr.disclaimer_note ? String(cr.disclaimer_note) : null,
    }));

    const reactionReferences = postProcessReferences(parsed.reactionReferences ?? []);

    const structuredSafety: StructuredSafety | undefined = parsed.structuredSafety ? {
      overall_hazard_level: parsed.structuredSafety.overall_hazard_level ?? "LOW",
      explosive_risk:       parsed.structuredSafety.explosive_risk       ?? "NONE",
      issues: (parsed.structuredSafety.issues ?? []).map((i: any) => ({
        description: String(i.description ?? ""),
        severity:    i.severity           ?? "LOW",
        mitigation:  String(i.mitigation  ?? ""),
      })),
      ppe:      (parsed.structuredSafety.ppe ?? []).map(String),
      disposal: String(parsed.structuredSafety.disposal ?? ""),
    } : undefined;

    return {
      id: `rxn_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      hypothesis: input.hypothesis,
      success:         true,
      products:        [compoundName],
      byproducts:      [],
      observations:    parsed.observations    ?? [],
      explanation:     parsed.explanation     ?? `Characterization data for ${compoundName}.`,
      reactionType:    "Compound Characterization",
      equation:        formula || compoundName,
      enthalpyChange:  undefined,
      isExothermic:    undefined,
      safetyWarnings:  parsed.safetyWarnings  ?? [],
      colorChange:     parsed.colorChange,
      precipitate:     false,
      gasEvolved:      false,
      characterizationResults: charResults,
      yields:          parsed.yields          ?? [],
      reactionReferences,
      timestamp:       new Date().toISOString(),
      mechanism:       undefined,
      structuredSafety,
      optimisation_seed: undefined,
      arm_flags:       undefined,
      plain_language_explanation: parsed.plain_language_explanation
        ? String(parsed.plain_language_explanation)
        : undefined,
      validationWarnings: [],
      stoichiometry_precomputed: stoich,
    };
  } catch (error) {
    console.error("Compound characterization analysis failed:", error);
    return {
      id: `rxn_${Date.now()}`,
      hypothesis: input.hypothesis,
      success: false,
      products: [compoundName],
      byproducts: [],
      observations: [`Characterization analysis failed for ${compoundName}.`],
      explanation: `Unable to generate characterization data. Please retry.`,
      reactionType: "Compound Characterization",
      equation: formula || compoundName,
      safetyWarnings: [],
      precipitate: false,
      gasEvolved: false,
      characterizationResults: [],
      yields: [],
      reactionReferences: [],
      timestamp: new Date().toISOString(),
      validationWarnings: [],
      stoichiometry_precomputed: stoich,
    };
  }
}

// ── Main analysis function ────────────────────────────────────────────────────

export async function analyzeReaction(input: ReactionInput): Promise<ReactionOutput> {
  const selectedChemicals = input.chemicals
    .map((c) => {
      const chem = getChemicalById(c.chemicalId);
      return chem ? { ...chem, amount: c.amount, unit: c.unit } : null;
    })
    .filter(Boolean) as (Chemical & { amount: number; unit: string })[];

  // ── Compound characterization mode ────────────────────────────────────────
  if (isCompoundCharMode(input.hypothesis)) {
    return analyzeCompoundCharacterization(input, selectedChemicals);
  }

  // ── Pre-flight chemistry validation ───────────────────────────────────────
  const validation = validateReaction({
    chemicals: selectedChemicals.map(c => ({ name: c.name, formula: c.formula })),
    temperature: input.temperature,
    duration: undefined,
  });

  // ── Stoichiometry precomputation ───────────────────────────────────────────
  const stoich = computeStoichiometry(selectedChemicals);
  const stoichiometryBlock = formatStoichiometryBlock(stoich);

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

  // ── Resolve reference data for known products ──────────────────────────────
  // Attempt to match the main product name (the first non-solvent chemical, or
  // the one most likely to be the target based on hypothesis text).
  const productNameCandidates = [
    hypothesis.replace(/.*Characterization techniques:[^|]+/i, "").trim(),
    ...selectedChemicals.map(c => c.name),
  ].filter(Boolean);
  const fingerprint = resolveCharFingerprint(productNameCandidates);

  // Build reference data block (only include techniques that were requested)
  const referenceDataForTechniques: Record<string, string[]> = {};
  if (fingerprint) {
    for (const tech of charTechniques) {
      for (const [k, v] of Object.entries(fingerprint.data)) {
        const normTech = tech.replace(/[^a-z0-9]/gi, "").toLowerCase();
        const normKey  = k.replace(/[^a-z0-9]/gi, "").toLowerCase();
        if (normTech.includes(normKey) || normKey.includes(normTech)) {
          referenceDataForTechniques[tech] = v;
        }
      }
    }
  }

  const tempStr  = input.temperature  !== undefined ? `${input.temperature}°C` : "25°C";
  const pressStr = input.pressure     !== undefined ? `${input.pressure} atm`  : "1 atm";
  const atmStr   = input.atmosphere   ?? "air";
  const stirStr  = input.stirring     ?? "none";
  const eqParStr = fmtEquipmentParams(input.equipmentParams ?? {});

  const { charSection, charJsonSection, referenceDataBlock } = buildCharSections(
    charTechniques,
    Object.keys(referenceDataForTechniques).length > 0 ? referenceDataForTechniques : undefined,
  );

  // Inject validation warnings into the prompt so the AI is biased toward caution
  const validationNote = formatWarningsForPrompt(validation);

  const userPrompt = buildReactionUserPrompt({
    tempStr, pressStr, atmStr, stirStr, equipmentStr, eqParStr,
    chemicalsList: chemicalsList + validationNote,
    charSection, charJsonSection,
    stoichiometryBlock,
    referenceDataBlock,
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
      technique:        String(cr.technique        ?? ""),
      abbr:             String(cr.abbr             ?? ""),
      char_trust_level: String(cr.char_trust_level ?? "illustrative_only"),
      expectedResults:  String(cr.expectedResults  ?? ""),
      keyPeaksOrValues: (cr.keyPeaksOrValues ?? []).map((v: any) =>
        typeof v === "string" ? v : objectToString(v)
      ),
      disclaimer_note: cr.disclaimer_note ? String(cr.disclaimer_note) : null,
    }));

    const mechanism: Mechanism | undefined = parsed.mechanism ? {
      summary: String(parsed.mechanism.summary ?? ""),
      key_steps: (parsed.mechanism.key_steps ?? []).map((s: any) => ({
        description: String(s.description ?? ""),
        type:        String(s.type        ?? "other"),
        step_index:  Number(s.step_index  ?? 0),
      })),
    } : undefined;

    const structuredSafety: StructuredSafety | undefined = parsed.structuredSafety ? {
      overall_hazard_level: parsed.structuredSafety.overall_hazard_level ?? "LOW",
      explosive_risk:       parsed.structuredSafety.explosive_risk       ?? "NONE",
      issues: (parsed.structuredSafety.issues ?? []).map((i: any) => ({
        description: String(i.description ?? ""),
        severity:    i.severity           ?? "LOW",
        mitigation:  String(i.mitigation  ?? ""),
      })),
      ppe:      (parsed.structuredSafety.ppe ?? []).map(String),
      disposal: String(parsed.structuredSafety.disposal ?? ""),
    } : undefined;

    const optimisation_seed: OptimisationSeed | undefined = parsed.optimisation_seed ? {
      most_sensitive_parameters: (parsed.optimisation_seed.most_sensitive_parameters ?? []).map((p: any) => ({
        name:                    String(p.name                    ?? ""),
        qualitative_sensitivity: p.qualitative_sensitivity        ?? "medium",
        comment:                 String(p.comment                 ?? ""),
      })),
      rough_yield_map: (parsed.optimisation_seed.rough_yield_map ?? []).map((pt: any) => ({
        parameter:              String(pt.parameter              ?? "temperature"),
        value:                  Number(pt.value                  ?? 0),
        predicted_yield_percent: Number(pt.predicted_yield_percent ?? 0),
      })),
    } : undefined;

    const arm_flags: ArmFlags | undefined = parsed.arm_flags ? {
      restricted_chemistry_detected: Boolean(parsed.arm_flags.restricted_chemistry_detected),
      category: (parsed.arm_flags.category ?? []).map(String),
      note:     String(parsed.arm_flags.note ?? ""),
    } : undefined;

    // ── DOI validation on all references ────────────────────────────────────
    const reactionReferences = postProcessReferences(parsed.reactionReferences ?? []);

    // Merge validation HIGH/CRITICAL warnings into safetyWarnings for the UI
    const extraWarnings = validation.warnings
      .filter(w => w.severity === "HIGH" || w.severity === "CRITICAL")
      .map(w => `⚠ ${w.code}: ${w.message}`);
    const safetyWarnings = [...(parsed.safetyWarnings ?? []), ...extraWarnings];

    return {
      id: `rxn_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      hypothesis: input.hypothesis,
      success:         parsed.success         ?? true,
      products:        parsed.products        ?? [],
      byproducts:      parsed.byproducts      ?? [],
      observations:    parsed.observations    ?? [],
      explanation:     parsed.explanation     ?? "Reaction analysis completed.",
      reactionType:    parsed.reactionType,
      equation:        parsed.equation,
      enthalpyChange:  parsed.enthalpyChange,
      isExothermic:    parsed.isExothermic,
      safetyWarnings,
      colorChange:     parsed.colorChange,
      precipitate:     parsed.precipitate     ?? false,
      gasEvolved:      parsed.gasEvolved      ?? false,
      characterizationResults: charResults,
      yields:              parsed.yields              ?? [],
      reactionReferences,
      timestamp: new Date().toISOString(),
      mechanism,
      structuredSafety,
      optimisation_seed,
      arm_flags,
      plain_language_explanation: parsed.plain_language_explanation
        ? String(parsed.plain_language_explanation)
        : undefined,
      validationWarnings: validation.warnings,
      stoichiometry_precomputed: stoich,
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
      stoichiometry_precomputed: stoich,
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
