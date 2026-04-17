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

export function matchChemical(name: string, smiles: string | null | undefined, all: Chemical[]): Chemical | null {
  if (!name && !smiles) return null;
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
}

export function convertImportToSteps(payload: RouteImportPayload, allChemicals: Chemical[]): ConvertResult {
  const unmatchedChemicals: string[] = [];
  const unmatchedEquipment: string[] = [];
  const unmatchedCharacterization: string[] = [];

  const steps: ReactionStep[] = payload.steps.map((s, idx) => {
    const chemicals: SelectedChemical[] = [];
    for (const m of s.materials ?? []) {
      const chem = matchChemical(m.name, m.smiles, allChemicals);
      if (!chem) { unmatchedChemicals.push(m.name); continue; }
      const unit = pickUnit(m.unit);
      const amount = Math.max(0, convertAmount(m.amount, m.unit));
      chemicals.push({
        chemicalId: chem.id,
        amount: amount > 0 ? amount : 1,
        unit,
        chemicalData: chem,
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

  return { steps, unmatchedChemicals, unmatchedEquipment, unmatchedCharacterization };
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
        const eqArr: string[] = Array.isArray(s?.equipment)
          ? s.equipment.map((e: any) => String(e?.name ?? e?.equipment_name ?? "")).filter(Boolean)
          : [];
        const charArr: string[] = Array.isArray(s?.characterisation_for_step)
          ? s.characterisation_for_step.map(String)
          : (Array.isArray(s?.characterization) ? s.characterization.map(String) : []);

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
