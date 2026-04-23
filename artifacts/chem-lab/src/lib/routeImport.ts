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
  /** Overall confidence score from the scan backend (0–1). */
  confidence?: number | null;
}

// ─────────────────────────────────────────────────────────────────────────────
// Pre-import validation
// ─────────────────────────────────────────────────────────────────────────────

/** The confidence threshold below which an import is considered low-confidence. */
export const IMPORT_CONFIDENCE_THRESHOLD = 0.85;

export interface ImportValidationResult {
  /** True when the import may proceed without any user override. */
  ok: boolean;
  /**
   * Hard blocks — the import MUST NOT proceed unless explicitly overridden.
   * These represent missing identity or zero steps.
   */
  hard_blocks: string[];
  /**
   * Warnings — the import CAN proceed but the user should be made aware.
   * Surfaced as a confirmation gate in the UI.
   */
  warnings: string[];
  /** True when the confidence is below the threshold (but not a hard block). */
  low_confidence: boolean;
}

/**
 * Validate a RouteImportPayload before loading it into Virtual Lab.
 *
 * Rules:
 * 1. Steps array must be non-empty.
 * 2. Every step must have at least one material.
 * 3. If target_product is present it must have at least one identity field
 *    (name, smiles, or inchikey).
 * 4. confidence (when provided) must be ≥ IMPORT_CONFIDENCE_THRESHOLD,
 *    otherwise a warning is returned.
 */
export function validateImportPayload(payload: RouteImportPayload): ImportValidationResult {
  const hard_blocks: string[] = [];
  const warnings: string[] = [];

  // 1. Steps
  if (!payload.steps || payload.steps.length === 0) {
    hard_blocks.push("No executable steps found. The import cannot be loaded into Virtual Lab.");
  } else {
    const emptySteps = payload.steps.filter(s => !s.materials || s.materials.length === 0).length;
    if (emptySteps > 0) {
      warnings.push(`${emptySteps} step${emptySteps === 1 ? "" : "s"} ${emptySteps === 1 ? "has" : "have"} no reagents — check before running.`);
    }
  }

  // 2. Product identity
  const tp = payload.target_product;
  if (tp !== undefined && tp !== null) {
    const hasIdentity = !!(tp.smiles || tp.inchikey || tp.name);
    if (!hasIdentity) {
      hard_blocks.push("Target product identity is missing (no name, SMILES, or InChIKey). The product may be misidentified after import.");
    }
  } else if (payload.source === "scan") {
    // For scan imports, missing product identity is a warning (not a hard block — older scans may not have it)
    warnings.push("Target product was not resolved to a known identity. Verify the correct product is loaded in the virtual flask.");
  }

  // 3. Confidence threshold
  const low_confidence = typeof payload.confidence === "number" && payload.confidence < IMPORT_CONFIDENCE_THRESHOLD;
  if (low_confidence) {
    const pct = Math.round((payload.confidence as number) * 100);
    warnings.push(
      `Extraction confidence is ${pct}% (threshold: ${Math.round(IMPORT_CONFIDENCE_THRESHOLD * 100)}%). ` +
      "Some reagents, quantities, or conditions may have been inferred rather than explicitly stated. " +
      "Review all highlighted fields before running the reaction."
    );
  }

  return {
    ok: hard_blocks.length === 0 && !low_confidence,
    hard_blocks,
    warnings,
    low_confidence,
  };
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
// Chemical / equipment / characterization matching
// ─────────────────────────────────────────────────────────────────────────────

function norm(s: string): string {
  return s.toLowerCase()
    .replace(/[\u00A0]/g, " ")
    .replace(/[(){}\[\]]/g, " ")
    .replace(/[^a-z0-9 ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// Note: a `smiles` parameter previously existed here but was dead code — the
// local Chemical type carries no SMILES field, so there was nothing to match
// against. Removed to avoid misleading callers. If a SMILES-based fallback is
// ever wanted, the chemical library would need a `smiles` field on every entry
// and a separate matching pass added here.
export function matchChemical(name: string, all: Chemical[]): Chemical | null {
  if (!name) return null;
  const want = norm(name || "");
  if (!want) return null;
  // 1. exact name / synonym match (case-insensitive)
  for (const c of all) {
    if (norm(c.name) === want) return c;
    for (const s of (c as any).synonyms ?? []) {
      if (norm(String(s)) === want) return c;
    }
  }
  // 2. id contains
  for (const c of all) {
    if (c.id && norm(c.id).replace(/[-_]/g, " ") === want) return c;
  }
  // 3. substring fuzzy — only if both sides are at least 3 chars to avoid noise
  if (want.length < 3) return null;
  for (const c of all) {
    const cname = norm(c.name);
    if (cname.length < 3) continue;
    if (cname.includes(want) || want.includes(cname)) return c;
  }
  return null;
}

function pickUnit(unit: string | null | undefined): ImportUnit {
  const u = (unit || "").toLowerCase().trim();
  if (u === "ml" || u === "milliliter" || u === "milliliters") return "mL";
  if (u === "l" || u === "liter" || u === "liters") return "L";
  if (u === "mol" || u === "moles" || u === "mole") return "mol";
  if (u === "mmol") return "mol";
  return "g";
}

function convertAmount(amount: number | null | undefined, unit: string | null | undefined): number {
  const a = typeof amount === "number" && Number.isFinite(amount) ? amount : 0;
  const u = (unit || "").toLowerCase().trim();
  if (u === "mmol") return a / 1000;   // mmol → mol
  if (u === "mg")   return a / 1000;   // mg → g
  if (u === "ul" || u === "μl") return a / 1000; // μL → mL
  return a;
}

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

function pickAtmosphere(s: string | null | undefined): Atmosphere {
  const v = (s || "").toLowerCase();
  if (v.includes("nitrogen") || v.includes("n2")) return "nitrogen";
  if (v.includes("argon") || v.includes("ar")) return "argon";
  if (v.includes("oxygen") || v.includes("o2")) return "oxygen";
  if (v.includes("vacuum")) return "vacuum";
  return "air";
}

function pickStirring(s: string | null | undefined): Stirring {
  const v = (s || "").toLowerCase();
  if (v.includes("vigorous") || v.includes("high")) return "high";
  if (v.includes("medium") || v.includes("moderate")) return "medium";
  if (v.includes("slow") || v.includes("gentle") || v.includes("low")) return "low";
  if (v.includes("none") || v.includes("no stir")) return "none";
  return "medium";
}

function parseTemperatureC(v: number | string | null | undefined): number {
  if (v == null) return 25;
  if (typeof v === "number") return v;
  const m = String(v).match(/-?\d+(\.\d+)?/);
  if (!m) {
    const lower = String(v).toLowerCase();
    if (lower.includes("reflux")) return 80;
    if (lower.includes("rt") || lower.includes("ambient") || lower.includes("room")) return 25;
    return 25;
  }
  return parseFloat(m[0]);
}

// ─────────────────────────────────────────────────────────────────────────────
// Conversion: payload → ReactionStep[]
// ─────────────────────────────────────────────────────────────────────────────

export interface ConvertResult {
  steps: ReactionStep[];
  unmatchedChemicals: string[];
  unmatchedEquipment: string[];
  unmatchedCharacterization: string[];
  /** Materials whose amount was missing/zero and a small benign default was
   *  substituted. Surfaced to the UI so the user knows to verify quantities. */
  defaultedAmounts: string[];
}

/** Safe defaults used when the AI returns no amount or 0 for a material.
 *  Deliberately small / benign — far below any reasonable lab quantity for
 *  hazardous reagents — so a missing value never silently loads e.g. 1 mol of
 *  pyridine. The user is warned via `defaultedAmounts` when this triggers. */
function defaultAmountForUnit(unit: ImportUnit): number {
  switch (unit) {
    case "mol": return 0.001;  // 1 mmol
    case "mL":  return 1;      // 1 mL
    case "L":   return 0.001;  // 1 mL expressed in L
    case "g":
    default:    return 0.1;    // 100 mg
  }
}

export function convertImportToSteps(payload: RouteImportPayload, allChemicals: Chemical[]): ConvertResult {
  const unmatchedChemicals: string[] = [];
  const unmatchedEquipment: string[] = [];
  const unmatchedCharacterization: string[] = [];
  const defaultedAmounts: string[] = [];

  const steps: ReactionStep[] = payload.steps.map((s, idx) => {
    const chemicals: SelectedChemical[] = [];
    for (const m of s.materials ?? []) {
      const chem = matchChemical(m.name, allChemicals);
      if (!chem) { unmatchedChemicals.push(m.name); continue; }
      const unit = pickUnit(m.unit);
      const amount = Math.max(0, convertAmount(m.amount, m.unit));
      let finalAmount: number;
      let wasDefaulted = false;
      if (amount > 0) {
        finalAmount = amount;
      } else {
        // Missing/zero amount from the AI: use a safe small default and warn.
        finalAmount = defaultAmountForUnit(unit);
        wasDefaulted = true;
        defaultedAmounts.push(`${chem.name} (${finalAmount} ${unit})`);
      }
      chemicals.push({
        chemicalId: chem.id,
        amount: finalAmount,
        unit,
        chemicalData: chem,
        defaulted: wasDefaulted,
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
      id: `step_${Date.now()}_${idx}`,
      label: s.label?.trim() || `Step ${idx + 1}`,
      duration: typeof s.duration_min === "number" && s.duration_min > 0 ? Math.round(s.duration_min) : 30,
      chemicals,
      equipment,
      characterizations,
      temperature: parseTemperatureC(s.temperature_C),
      pressure: typeof s.pressure_atm === "number" && s.pressure_atm > 0 ? s.pressure_atm : 1,
      atmosphere: pickAtmosphere(s.atmosphere),
      stirring: pickStirring(s.stirring),
      equipmentParams: {},
    };
  });

  return { steps, unmatchedChemicals, unmatchedEquipment, unmatchedCharacterization, defaultedAmounts };
}

// ─────────────────────────────────────────────────────────────────────────────
// Build payload from a Retro route
// ─────────────────────────────────────────────────────────────────────────────

export function buildImportPayloadFromRoute(route: any, targetName: string): RouteImportPayload {
  const sopSteps: any[] = Array.isArray(route?.detailed_sop?.steps) ? route.detailed_sop.steps : [];
  const fwdSteps: any[] = Array.isArray(route?.steps) ? route.steps : [];

  // Prefer SOP steps when present (richer materials/equipment), fall back to forward steps.
  const source = sopSteps.length > 0 ? sopSteps : fwdSteps;

  const steps: ImportStep[] = source.length > 0
    ? source.map((s: any, i: number): ImportStep => {
        const materials: ImportMaterial[] = Array.isArray(s.materials)
          ? s.materials.map((m: any) => ({
              name: String(m?.name ?? ""),
              smiles: m?.smiles ?? null,
              amount: typeof m?.amount === "number" ? m.amount : null,
              unit: m?.unit ?? null,
              role: m?.role ?? null,
            })).filter((m: ImportMaterial) => m.name)
          : (Array.isArray(s.reactants) ? s.reactants.map((n: any) => ({ name: String(n) })) : []);

        // For step 1, also seed with starting_materials if materials list is empty
        if (i === 0 && materials.length === 0 && Array.isArray(route?.starting_materials)) {
          for (const sm of route.starting_materials) {
            const name = typeof sm === "string" ? sm : (sm?.name ?? "");
            const smiles = typeof sm === "object" ? (sm?.smiles ?? null) : null;
            if (name) materials.push({ name, smiles });
          }
        }

        const cond = s?.conditions ?? {};
        // Equipment entries may arrive as either plain strings ("Round-Bottom Flask")
        // or objects ({name: "..."} / {equipment_name: "..."}). Handle both shapes;
        // the previous version only handled objects, so string entries were silently
        // dropped.
        const eqArr: string[] = Array.isArray(s?.equipment)
          ? s.equipment
              .map((e: any) => {
                if (typeof e === "string") return e;
                return String(e?.name ?? e?.equipment_name ?? "");
              })
              .filter((n: string) => n && n.trim().length > 0)
          : [];
        // Characterization entries may also arrive as strings or objects.
        const rawChar: any[] = Array.isArray(s?.characterisation_for_step)
          ? s.characterisation_for_step
          : (Array.isArray(s?.characterization) ? s.characterization : []);
        const charArr: string[] = rawChar
          .map((c: any) => (typeof c === "string" ? c : String(c?.technique ?? c?.name ?? "")))
          .filter((n: string) => n && n.trim().length > 0);

        return {
          label: s?.step_title ?? s?.name ?? `Step ${i + 1}`,
          duration_min: parseDurationMinutes(cond?.time ?? s?.duration ?? null),
          temperature_C: cond?.temperature_C ?? cond?.temperature ?? s?.temperature ?? null,
          pressure_atm: parsePressureAtm(cond?.pressure ?? s?.pressure ?? null),
          atmosphere: cond?.atmosphere ?? s?.atmosphere ?? null,
          stirring: s?.equipment_parameters?.stirring ?? cond?.stirring ?? null,
          materials,
          equipment_names: eqArr,
          characterization: charArr,
        };
      })
    : [{
        label: "Imported route",
        duration_min: 30,
        temperature_C: 25,
        pressure_atm: 1,
        atmosphere: "air",
        stirring: "medium",
        materials: (route?.starting_materials ?? []).map((sm: any) => ({
          name: typeof sm === "string" ? sm : (sm?.name ?? ""),
          smiles: typeof sm === "object" ? (sm?.smiles ?? null) : null,
        })).filter((m: ImportMaterial) => m.name),
        equipment_names: [],
        characterization: [],
      }];

  // Append final characterization plan to the last step
  const finalChar = Array.isArray(route?.detailed_sop?.final_characterisation_plan)
    ? route.detailed_sop.final_characterisation_plan.map((c: any) => String(c?.technique ?? c)).filter(Boolean)
    : [];
  if (finalChar.length > 0 && steps.length > 0) {
    const last = steps[steps.length - 1];
    last.characterization = Array.from(new Set([...(last.characterization ?? []), ...finalChar]));
  }

  return {
    source: "retro",
    title: `${targetName} — ${route?.label ?? "Imported route"}`,
    notes: route?.summary ?? "",
    steps,
  };
}

function parseDurationMinutes(v: any): number {
  if (v == null) return 30;
  if (typeof v === "number") return v;
  const s = String(v).toLowerCase();
  // crude: pull first number; treat "h"/"hour" → multiply 60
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
