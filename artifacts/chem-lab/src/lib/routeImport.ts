import type { Chemical } from "@workspace/api-client-react";
import type { ReactionStep, LabEquipment, Atmosphere, Stirring, SelectedChemical } from "@/hooks/use-lab-state";
import { ALL_EQUIPMENT } from "@/lib/equipment";
import { ALL_CHARACTERIZATION } from "@/lib/characterization";
import type { CharacterizationTechnique } from "@/lib/characterization";

const ALL_TECHNIQUES = ALL_CHARACTERIZATION;

const PENDING_IMPORT_KEY = "mjlabs:pending-lab-import:v1";

// ─────────────────────────────────────────────────────────────────────────────
// Payload shape — what RetroPage / Scan flow hand off to the Virtual Lab
// ─────────────────────────────────────────────────────────────────────────────

export type ImportUnit = "mL" | "g" | "mol" | "L";

export interface ImportMaterial {
  name: string;
  smiles?: string | null;
  amount?: number | null;
  unit?: string | null;
  role?: string | null;
  /** "resolved" = matched in DB; "unresolved_placeholder" = kept but needs review */
  status?: "resolved" | "unresolved_placeholder";
}

export interface ImportStep {
  label?: string;
  duration_min?: number | null;
  temperature_C?: number | string | null;
  pressure_atm?: number | null;
  atmosphere?: string | null;
  stirring?: string | null;
  materials: ImportMaterial[];
  equipment_names?: string[];
  characterization?: string[];
}

export interface RouteImportPayload {
  source: "retro" | "scan";
  title: string;
  notes?: string;
  steps: ImportStep[];
  /** Exact product identity resolved from the scan/retro source. */
  target_product?: {
    name?: string | null;
    smiles?: string | null;
    inchikey?: string | null;
  } | null;
  /** Overall confidence score (0–1). */
  confidence?: number | null;
}

// ─────────────────────────────────────────────────────────────────────────────
// Pre-import validation
// ─────────────────────────────────────────────────────────────────────────────

/** The confidence threshold below which an import is considered low-confidence. */
export const IMPORT_CONFIDENCE_THRESHOLD = 0.85;

export interface ImportValidationResult {
  ok: boolean;
  hard_blocks: string[];
  warnings: string[];
  low_confidence: boolean;
}

/**
 * Validate a RouteImportPayload before loading into Virtual Lab.
 *
 * Rules:
 * 1. Steps array must be non-empty.
 * 2. Every step must have at least one material.
 * 3. target_product (when present) must have at least one identity field.
 * 4. confidence (when provided) must be ≥ IMPORT_CONFIDENCE_THRESHOLD.
 */
export function validateImportPayload(payload: RouteImportPayload): ImportValidationResult {
  const hard_blocks: string[] = [];
  const warnings: string[] = [];

  if (!payload.steps || payload.steps.length === 0) {
    hard_blocks.push("No executable steps found. The import cannot be loaded into Virtual Lab.");
  } else {
    const emptySteps = payload.steps.filter(s => !s.materials || s.materials.length === 0).length;
    if (emptySteps > 0) {
      warnings.push(`${emptySteps} step${emptySteps === 1 ? "" : "s"} ${emptySteps === 1 ? "has" : "have"} no reagents — check before running.`);
    }
  }

  const tp = payload.target_product;
  if (tp !== undefined && tp !== null) {
    const hasIdentity = !!(tp.smiles || tp.inchikey || tp.name);
    if (!hasIdentity) {
      hard_blocks.push("Target product identity is missing (no name, SMILES, or InChIKey). The product may be misidentified after import.");
    }
  } else if (payload.source === "scan") {
    warnings.push("Target product was not resolved to a known identity. Verify the correct product is loaded in the virtual flask.");
  }

  const low_confidence = typeof payload.confidence === "number" && payload.confidence < IMPORT_CONFIDENCE_THRESHOLD;
  if (low_confidence) {
    const pct = Math.round((payload.confidence as number) * 100);
    warnings.push(
      `Extraction confidence is ${pct}% (threshold: ${Math.round(IMPORT_CONFIDENCE_THRESHOLD * 100)}%). ` +
      "Some reagents, quantities, or conditions may have been inferred rather than explicitly stated. " +
      "Review all highlighted fields before running the reaction."
    );
  }

  return { ok: hard_blocks.length === 0 && !low_confidence, hard_blocks, warnings, low_confidence };
}

// ─────────────────────────────────────────────────────────────────────────────
// SessionStorage handoff
// ─────────────────────────────────────────────────────────────────────────────

export function setPendingImport(payload: RouteImportPayload) {
  try { sessionStorage.setItem(PENDING_IMPORT_KEY, JSON.stringify(payload)); } catch {}
}

export function consumePendingImport(): RouteImportPayload | null {
  try {
    const raw = sessionStorage.getItem(PENDING_IMPORT_KEY);
    if (!raw) return null;
    sessionStorage.removeItem(PENDING_IMPORT_KEY);
    return JSON.parse(raw) as RouteImportPayload;
  } catch { return null; }
}

// ─────────────────────────────────────────────────────────────────────────────
// Tiered chemical matcher
// ─────────────────────────────────────────────────────────────────────────────

function norm(s: string): string {
  return (s || "")
    .toLowerCase()
    .replace(/\u00A0/g, " ")
    .replace(/[(){}\[\]]/g, " ")
    .replace(/[^a-z0-9 ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function tokenSet(s: string): Set<string> {
  return new Set(norm(s).split(" ").filter(Boolean));
}

/** Jaccard similarity between two token sets. */
function jaccard(a: Set<string>, b: Set<string>): number {
  if (!a.size || !b.size) return 0;
  let inter = 0;
  for (const x of a) if (b.has(x)) inter++;
  const union = new Set([...a, ...b]).size;
  return union ? inter / union : 0;
}

/**
 * Alias dictionary for common lab reagents whose names are highly variable.
 * Key = normalized canonical name; values = additional accepted aliases.
 */
const ALIAS_MAP: Record<string, string[]> = {
  yeast:               ["bakers yeast", "baker yeast", "saccharomyces cerevisiae", "dry yeast", "active dry yeast", "instant yeast"],
  ethanol:             ["ethyl alcohol", "alcohol", "etoh", "grain alcohol"],
  methanol:            ["methyl alcohol", "meoh", "wood alcohol"],
  isopropanol:         ["ipa", "isopropyl alcohol", "2 propanol", "2-propanol", "rubbing alcohol"],
  water:               ["h2o", "distilled water", "deionized water", "di water", "dh2o"],
  "hydrochloric acid": ["hcl", "aqueous hcl", "muriatic acid"],
  "sodium hydroxide":  ["naoh", "caustic soda", "lye"],
  "acetic acid":       ["ethanoic acid", "glacial acetic acid", "hac"],
  acetone:             ["propanone", "2 propanone", "dimethyl ketone"],
  "ethyl acetate":     ["etoac", "ethyl ethanoate", "ea"],
  "sodium chloride":   ["nacl", "table salt", "salt", "brine"],
  "hydrogen peroxide": ["h2o2", "peroxide"],
  "sulfuric acid":     ["h2so4", "oil of vitriol"],
  "nitric acid":       ["hno3"],
  ammonia:             ["nh3", "ammonium hydroxide"],
  "activated carbon":  ["activated charcoal", "charcoal", "ac"],
  "silica gel":        ["silica", "sio2", "silicon dioxide"],
};

/** Build an alias-augmented lookup index from a chemical list. */
function buildAliasIndex(chemicals: Chemical[]): Map<string, Chemical> {
  const idx = new Map<string, Chemical>();

  for (const chem of chemicals) {
    idx.set(norm(chem.name), chem);
    for (const syn of (chem as any).synonyms ?? []) {
      idx.set(norm(String(syn)), chem);
    }
  }

  // Inject ALIAS_MAP entries pointing at already-indexed canonicals
  for (const [canonical, aliases] of Object.entries(ALIAS_MAP)) {
    const chem = idx.get(norm(canonical));
    if (!chem) continue;
    for (const alias of aliases) {
      if (!idx.has(norm(alias))) idx.set(norm(alias), chem);
    }
  }

  return idx;
}

/**
 * Match a reagent name against the full chemical library using a 4-tier cascade:
 *
 * 1. Exact normalised name match
 * 2. Exact synonym / alias match (from DB synonyms + ALIAS_MAP)
 * 3. Fuzzy Jaccard token overlap (threshold 0.72)
 * 4. Returns null — caller creates a placeholder
 *
 * IMPORTANT: The list passed as `all` must include custom materials — call
 * GET /api/chemicals which now merges seed + custom rows.
 */
export function matchChemical(name: string, all: Chemical[]): Chemical | null {
  const q = norm(name);
  if (!q) return null;

  const idx = buildAliasIndex(all);

  // Tier 1 & 2: exact name + synonym/alias lookup
  const exact = idx.get(q);
  if (exact) return exact;

  // Tier 3: fuzzy Jaccard over all names + synonyms
  const qTokens = tokenSet(q);
  let best: Chemical | null = null;
  let bestScore = 0;

  for (const chem of all) {
    const names: string[] = [
      chem.name,
      ...((chem as any).synonyms ?? []).map(String),
      ...((ALIAS_MAP[norm(chem.name)] ?? []) as string[]),
    ];
    for (const n of names) {
      const score = jaccard(qTokens, tokenSet(n));
      if (score > bestScore) { bestScore = score; best = chem; }
    }
  }

  if (best && bestScore >= 0.72) return best;
  return null;
}

// ─────────────────────────────────────────────────────────────────────────────
// Amount helpers
// ─────────────────────────────────────────────────────────────────────────────

function pickUnit(unit: string | null | undefined): ImportUnit {
  const u = (unit || "").toLowerCase().trim();
  if (u === "ml" || u === "milliliter" || u === "milliliters") return "mL";
  if (u === "l"  || u === "liter"      || u === "liters")      return "L";
  if (u === "mol"|| u === "moles"      || u === "mole")        return "mol";
  if (u === "mmol") return "mol";
  return "g";
}

function convertAmount(amount: number | null | undefined, unit: string | null | undefined): number {
  const a = typeof amount === "number" && Number.isFinite(amount) ? amount : 0;
  const u = (unit || "").toLowerCase().trim();
  if (u === "mmol")              return a / 1000;
  if (u === "mg")                return a / 1000;
  if (u === "ul" || u === "μl") return a / 1000;
  return a;
}

/**
 * Clamp imported amounts to physically plausible lab-scale maxima.
 * Prevents absurd OCR values from being silently loaded into the virtual flask.
 */
export function clampImportedAmount(value: number, unit: ImportUnit): number {
  if (value < 0) return 0;
  switch (unit) {
    case "mol": return Math.min(value, 5);      // 5 mol — generous bench scale
    case "g":   return Math.min(value, 5000);   // 5 kg
    case "mL":  return Math.min(value, 5000);   // 5 L
    case "L":   return Math.min(value, 20);     // 20 L
    default:    return value;
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Equipment and characterisation matchers
// ─────────────────────────────────────────────────────────────────────────────

function matchEquipment(name: string): LabEquipment | null {
  const w = norm(name);
  if (!w) return null;
  for (const eq of ALL_EQUIPMENT) {
    if (norm(eq.name) === w || norm(eq.id) === w) return eq;
  }
  if (w.length < 3) return null;
  for (const eq of ALL_EQUIPMENT) {
    const en = norm(eq.name);
    if (en.length < 3) continue;
    if (en.includes(w) || w.includes(en)) return eq;
  }
  return null;
}

function matchCharacterization(name: string): CharacterizationTechnique | null {
  const w = norm(name);
  if (!w) return null;
  for (const t of ALL_TECHNIQUES) {
    if (norm(t.abbr) === w || norm(t.name) === w) return t;
  }
  if (w.length < 3) return null;
  for (const t of ALL_TECHNIQUES) {
    const tn = norm(t.name);
    const ta = norm(t.abbr);
    if (tn.length >= 3 && tn.includes(w)) return t;
    if (ta.length >= 2 && w.includes(ta)) return t;
  }
  return null;
}

// ─────────────────────────────────────────────────────────────────────────────
// Condition normalisation helpers
// ─────────────────────────────────────────────────────────────────────────────

function pickAtmosphere(s: string | null | undefined): Atmosphere {
  const v = (s || "").toLowerCase();
  if (v.includes("nitrogen") || v.includes("n2"))  return "nitrogen";
  if (v.includes("argon")    || v.includes("ar"))  return "argon";
  if (v.includes("oxygen")   || v.includes("o2"))  return "oxygen";
  if (v.includes("vacuum"))                         return "vacuum";
  return "air";
}

function pickStirring(s: string | null | undefined): Stirring {
  const v = (s || "").toLowerCase();
  if (v.includes("vigorous") || v.includes("high"))                        return "high";
  if (v.includes("medium")   || v.includes("moderate"))                    return "medium";
  if (v.includes("slow")     || v.includes("gentle") || v.includes("low")) return "low";
  if (v.includes("none")     || v.includes("no stir"))                     return "none";
  return "medium";
}

function parseTemperatureC(v: number | string | null | undefined): number {
  if (v == null) return 25;
  if (typeof v === "number") return v;
  const m = String(v).match(/-?\d+(\.\d+)?/);
  if (!m) {
    const lower = String(v).toLowerCase();
    if (lower.includes("reflux"))                                    return 80;
    if (lower.includes("rt") || lower.includes("ambient") || lower.includes("room")) return 25;
    return 25;
  }
  return parseFloat(m[0]);
}

// ─────────────────────────────────────────────────────────────────────────────
// Safe defaults for missing amounts
// ─────────────────────────────────────────────────────────────────────────────

/** Deliberately small benign defaults — far below dangerous quantities. */
function defaultAmountForUnit(unit: ImportUnit): number {
  switch (unit) {
    case "mol": return 0.001;
    case "mL":  return 1;
    case "L":   return 0.001;
    case "g":
    default:    return 0.1;
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Conversion: payload → ReactionStep[]
// ─────────────────────────────────────────────────────────────────────────────

export interface ConvertResult {
  steps: ReactionStep[];
  unmatchedChemicals: string[];
  unmatchedEquipment: string[];
  unmatchedCharacterization: string[];
  /**
   * Names of chemicals that were unmatched in the library and loaded as
   * unresolved placeholders. These remain in the workspace so the user can see
   * them, but they are flagged for review.
   */
  placeholderChemicals: string[];
  /** Materials whose amount was missing/zero and a safe default was substituted. */
  defaultedAmounts: string[];
}

export function convertImportToSteps(payload: RouteImportPayload, allChemicals: Chemical[]): ConvertResult {
  const unmatchedChemicals:        string[] = [];
  const unmatchedEquipment:        string[] = [];
  const unmatchedCharacterization: string[] = [];
  const placeholderChemicals:      string[] = [];
  const defaultedAmounts:          string[] = [];

  const steps: ReactionStep[] = payload.steps.map((s, idx) => {
    const chemicals: SelectedChemical[] = [];

    for (const m of s.materials ?? []) {
      const chem = matchChemical(m.name, allChemicals);

      let resolvedChem: Chemical;

      if (chem) {
        resolvedChem = chem;
      } else {
        // Record as unmatched, but keep it visible as a placeholder rather
        // than silently dropping it. The user will see an amber warning.
        unmatchedChemicals.push(m.name);
        placeholderChemicals.push(m.name);
        resolvedChem = {
          id:          `unresolved_${norm(m.name).replace(/\s+/g, "_")}`,
          name:        m.name.trim() || "Unknown reagent",
          formula:     "—",
          category:    "custom" as any,
          state:       "solid" as any,
          color:       "#caa46a",
          description: "Unresolved import — save to Custom Materials library to persist and match on future imports.",
          hazardLevel: "medium" as any,
          source:      "import_unresolved" as any,
          synonyms:    [],
          isCustom:    true,
        } as unknown as Chemical;
      }

      const unit      = pickUnit(m.unit);
      const rawAmount = Math.max(0, convertAmount(m.amount, m.unit));
      const clamped   = clampImportedAmount(rawAmount, unit);

      let finalAmount: number;
      let wasDefaulted = false;

      if (clamped > 0) {
        finalAmount = clamped;
        // Warn if the value was clamped from a larger number
        if (rawAmount > clamped) {
          defaultedAmounts.push(`${resolvedChem.name} (clamped ${rawAmount.toFixed(2)} → ${clamped} ${unit})`);
        }
      } else {
        finalAmount  = defaultAmountForUnit(unit);
        wasDefaulted = true;
        defaultedAmounts.push(`${resolvedChem.name} (${finalAmount} ${unit})`);
      }

      chemicals.push({
        chemicalId:   resolvedChem.id,
        amount:       finalAmount,
        unit,
        chemicalData: resolvedChem,
        defaulted:    wasDefaulted,
      });
    }

    const equipment: LabEquipment[] = [];
    for (const eqName of s.equipment_names ?? []) {
      const eq = matchEquipment(eqName);
      if (!eq) { unmatchedEquipment.push(eqName); continue; }
      if (!equipment.find(e => e.id === eq.id)) equipment.push(eq);
    }

    const characterizations: CharacterizationTechnique[] = [];
    for (const cname of s.characterization ?? []) {
      const t = matchCharacterization(cname);
      if (!t) { unmatchedCharacterization.push(cname); continue; }
      if (!characterizations.find(x => x.id === t.id)) characterizations.push(t);
    }

    return {
      id:             `step_${Date.now()}_${idx}`,
      label:          s.label?.trim() || `Step ${idx + 1}`,
      duration:       typeof s.duration_min === "number" && s.duration_min > 0 ? Math.round(s.duration_min) : 30,
      chemicals,
      equipment,
      characterizations,
      temperature:    parseTemperatureC(s.temperature_C),
      pressure:       typeof s.pressure_atm === "number" && s.pressure_atm > 0 ? s.pressure_atm : 1,
      atmosphere:     pickAtmosphere(s.atmosphere),
      stirring:       pickStirring(s.stirring),
      equipmentParams:{},
    };
  });

  return { steps, unmatchedChemicals, unmatchedEquipment, unmatchedCharacterization, placeholderChemicals, defaultedAmounts };
}

// ─────────────────────────────────────────────────────────────────────────────
// Build payload from a Retro route
// ─────────────────────────────────────────────────────────────────────────────

export function buildImportPayloadFromRoute(route: any, targetName: string): RouteImportPayload {
  const sopSteps: any[] = Array.isArray(route?.detailed_sop?.steps) ? route.detailed_sop.steps : [];
  const fwdSteps: any[] = Array.isArray(route?.steps) ? route.steps : [];
  const source = sopSteps.length > 0 ? sopSteps : fwdSteps;

  const steps: ImportStep[] = source.length > 0
    ? source.map((s: any, i: number): ImportStep => {
        const materials: ImportMaterial[] = Array.isArray(s.materials)
          ? s.materials
              .map((m: any) => ({
                name:   String(m?.name ?? ""),
                smiles: m?.smiles ?? null,
                amount: typeof m?.amount === "number" ? m.amount : null,
                unit:   m?.unit ?? null,
                role:   m?.role ?? null,
              }))
              .filter((m: ImportMaterial) => m.name)
          : (Array.isArray(s.reactants) ? s.reactants.map((n: any) => ({ name: String(n) })) : []);

        if (i === 0 && materials.length === 0 && Array.isArray(route?.starting_materials)) {
          for (const sm of route.starting_materials) {
            const name   = typeof sm === "string" ? sm : (sm?.name ?? "");
            const smiles = typeof sm === "object"  ? (sm?.smiles ?? null) : null;
            if (name) materials.push({ name, smiles });
          }
        }

        const cond = s?.conditions ?? {};

        const eqArr: string[] = Array.isArray(s?.equipment)
          ? s.equipment
              .map((e: any) => {
                if (typeof e === "string") return e;
                return String(e?.name ?? e?.equipment_name ?? "");
              })
              .filter((n: string) => n && n.trim().length > 0)
          : [];

        const rawChar: any[] = Array.isArray(s?.characterisation_for_step)
          ? s.characterisation_for_step
          : (Array.isArray(s?.characterization) ? s.characterization : []);
        const charArr: string[] = rawChar
          .map((c: any) => (typeof c === "string" ? c : String(c?.technique ?? c?.name ?? "")))
          .filter((n: string) => n && n.trim().length > 0);

        return {
          label:         s?.step_title ?? s?.name ?? `Step ${i + 1}`,
          duration_min:  parseDurationMinutes(cond?.time ?? s?.duration ?? null),
          temperature_C: cond?.temperature_C ?? cond?.temperature ?? s?.temperature ?? null,
          pressure_atm:  parsePressureAtm(cond?.pressure ?? s?.pressure ?? null),
          atmosphere:    cond?.atmosphere ?? s?.atmosphere ?? null,
          stirring:      s?.equipment_parameters?.stirring ?? cond?.stirring ?? null,
          materials,
          equipment_names:   eqArr,
          characterization:  charArr,
        };
      })
    : [{
        label:         "Imported route",
        duration_min:  30,
        temperature_C: 25,
        pressure_atm:  1,
        atmosphere:    "air",
        stirring:      "medium",
        materials: (route?.starting_materials ?? [])
          .map((sm: any) => ({
            name:   typeof sm === "string" ? sm : (sm?.name ?? ""),
            smiles: typeof sm === "object"  ? (sm?.smiles ?? null) : null,
          }))
          .filter((m: ImportMaterial) => m.name),
        equipment_names:  [],
        characterization: [],
      }];

  const finalChar = Array.isArray(route?.detailed_sop?.final_characterisation_plan)
    ? route.detailed_sop.final_characterisation_plan
        .map((c: any) => String(c?.technique ?? c))
        .filter(Boolean)
    : [];
  if (finalChar.length > 0 && steps.length > 0) {
    const last = steps[steps.length - 1];
    last.characterization = Array.from(new Set([...(last.characterization ?? []), ...finalChar]));
  }

  // ── Attach target_product + confidence ────────────────────────────────────
  // Previously omitted for retro imports, which let them bypass the import
  // validator's product-identity and confidence checks. Now included so retro
  // and scan imports receive the same validation treatment.
  const rawScore = route?.overall_score_0_to_100;
  const confidence: number =
    typeof rawScore === "number"
      ? Math.max(0, Math.min(1, rawScore / 100))
      : 0.8; // conservative default when the field is absent

  return {
    source: "retro",
    title:  `${targetName} — ${route?.label ?? "Imported route"}`,
    notes:  route?.summary ?? "",
    steps,
    target_product: {
      name:   targetName,
      smiles: route?.target_smiles ?? route?.product_smiles ?? null,
    },
    confidence,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Private parse helpers
// ─────────────────────────────────────────────────────────────────────────────

function parseDurationMinutes(v: any): number {
  if (v == null) return 30;
  if (typeof v === "number") return v;
  const s = String(v).toLowerCase();
  const m = s.match(/(\d+(\.\d+)?)\s*(h|hr|hour|hours|min|minutes|m|s|sec)/);
  if (m) {
    const n = parseFloat(m[1]);
    const u = m[3];
    if (u.startsWith("h")) return Math.round(n * 60);
    if (u.startsWith("s")) return Math.max(1, Math.round(n / 60));
    return Math.round(n);
  }
  const n = s.match(/\d+/);
  return n ? parseInt(n[0], 10) : 30;
}

function parsePressureAtm(v: any): number {
  if (v == null) return 1;
  if (typeof v === "number") return v;
  const s = String(v).toLowerCase();
  if (s.includes("ambient") || s.includes("atm") || s.includes("rt")) return 1;
  const n = s.match(/(\d+(\.\d+)?)/);
  return n ? parseFloat(n[1]) : 1;
}
