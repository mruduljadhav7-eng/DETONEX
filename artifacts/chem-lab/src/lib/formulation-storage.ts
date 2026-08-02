/**
 * formulation-storage.ts
 *
 * Shared types and localStorage helpers for saving / loading formulation
 * snapshots from the Ballistics Designer.  Imported by both AppShell (types)
 * and BallisticsPage (read + write) and MenuBar (read + delete).
 */

// ── Storage keys ──────────────────────────────────────────────────────────────

export const LS_SAVED_KEY         = "mj_saved_formulations";
export const LS_RECENT_KEY        = "mj_recent_formulations";
/** Written by AppShell whenever lastAutoSavedAt changes; read on startup to restore the tooltip. */
export const LS_LAST_AUTOSAVE_KEY = "mj_last_autosave_at";

const MAX_RECENT = 5;
const MAX_SAVED  = 50;

// ── Snapshot type ─────────────────────────────────────────────────────────────

export interface FormulationSnapshot {
  version: 1;
  /** Stable identifier — ISO timestamp at first save. */
  id: string;
  /** Human-readable name set by the user. */
  name: string;
  /** ISO 8601 timestamp of the most recent save. */
  savedAt: string;

  // ── Designer form fields ──────────────────────────────────────────────────
  designerMode: string;
  platform: string;
  objective: string;
  customObjective: string;
  constraints: string;
  notes: string;
  compositionRows: Array<{
    component: string;
    role: string;
    mass_fraction: string;
    tradeNameUsed?: string;
    tradeNameSupplier?: string;
  }>;
  useExistingComp: boolean;
  showAdvanced: boolean;
  showOperatingTemp: boolean;

  // ── Advanced physics settings ─────────────────────────────────────────────
  chamberPressureMpa: string;
  nozzleExpansionRatio: string;
  altitudeKm: string;
  propellantClass: string;
  ofMin: string;
  ofMax: string;

  // ── Grain geometry ────────────────────────────────────────────────────────
  grainGeom: {
    geometry_type: string;
    outer_diameter_mm: string;
    port_diameter_mm: string;
    segment_length_mm: string;
    n_segments: string;
    n_fins: string;
    n_star_points: string;
    star_half_angle_deg: string;
  };
  motorPropMassKg: string;

  // ── Gun / mortar parameters ───────────────────────────────────────────────
  gunParams: {
    bore_diameter_mm: string;
    barrel_length_mm: string;
    projectile_mass_g: string;
  };

  // ── Custom JWL overrides ──────────────────────────────────────────────────
  customJwlEntries: Array<{
    compound: string;
    A: string;
    B: string;
    R1: string;
    R2: string;
    omega: string;
    E0: string;
    rho0: string;
  }>;
}

// ── Helpers ───────────────────────────────────────────────────────────────────

export function getSaved(): FormulationSnapshot[] {
  try {
    const raw = localStorage.getItem(LS_SAVED_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as FormulationSnapshot[]) : [];
  } catch {
    return [];
  }
}

/**
 * Upsert a snapshot by name (case-insensitive match).
 * Automatically updates the recent list and caps total stored formulations.
 */
export function saveFormulation(snapshot: FormulationSnapshot): void {
  try {
    const existing = getSaved();
    const idx = existing.findIndex(
      s => s.name.toLowerCase() === snapshot.name.toLowerCase()
    );
    if (idx >= 0) {
      existing[idx] = snapshot;
    } else {
      existing.push(snapshot);
    }
    // Cap total stored entries
    const trimmed = existing.slice(-MAX_SAVED);
    localStorage.setItem(LS_SAVED_KEY, JSON.stringify(trimmed));
    addToRecent(snapshot.name);
  } catch {
    // ignore quota / private-mode errors
  }
}

/** Remove a saved formulation by exact name and prune it from the recent list. */
export function deleteFormulation(name: string): void {
  try {
    const remaining = getSaved().filter(s => s.name !== name);
    localStorage.setItem(LS_SAVED_KEY, JSON.stringify(remaining));
    const recent = getRecent().filter(r => r !== name);
    localStorage.setItem(LS_RECENT_KEY, JSON.stringify(recent));
  } catch {
    // ignore
  }
}

export function getRecent(): string[] {
  try {
    return JSON.parse(localStorage.getItem(LS_RECENT_KEY) ?? "[]") as string[];
  } catch {
    return [];
  }
}

export function addToRecent(name: string): void {
  try {
    const deduped = getRecent().filter(r => r !== name);
    localStorage.setItem(
      LS_RECENT_KEY,
      JSON.stringify([name, ...deduped].slice(0, MAX_RECENT))
    );
  } catch {
    // ignore
  }
}

// ── Recovery draft ─────────────────────────────────────────────────────────────
// A single unnamed slot that is written automatically while the user works.
// It is intentionally separate from named saves and never appears in File > Open.

export const LS_RECOVERY_KEY = "mj_recovery_draft";

/** All form fields, plus the timestamp when the draft was last auto-saved. */
export type RecoveryDraft = Omit<FormulationSnapshot, "version" | "id" | "name">;

export function saveRecoveryDraft(draft: RecoveryDraft): void {
  try {
    localStorage.setItem(LS_RECOVERY_KEY, JSON.stringify(draft));
  } catch {
    // ignore quota / private-mode errors
  }
}

export function getRecoveryDraft(): RecoveryDraft | null {
  try {
    const raw = localStorage.getItem(LS_RECOVERY_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as RecoveryDraft;
  } catch {
    return null;
  }
}

export function clearRecoveryDraft(): void {
  try {
    localStorage.removeItem(LS_RECOVERY_KEY);
    localStorage.removeItem(LS_LAST_AUTOSAVE_KEY);
  } catch {
    // ignore
  }
}

// ── Lab page recovery draft ───────────────────────────────────────────────────
// Stores the Virtual Chemistry Lab workspace (reaction steps) between sessions.

export const LS_LAB_RECOVERY_KEY = "mj_recovery_lab";

export interface LabRecoveryDraft {
  savedAt: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  steps: any[];
  activeStepIndex: number;
}

export function saveLabRecoveryDraft(draft: LabRecoveryDraft): void {
  try {
    localStorage.setItem(LS_LAB_RECOVERY_KEY, JSON.stringify(draft));
  } catch {
    // ignore quota / private-mode errors
  }
}

export function getLabRecoveryDraft(): LabRecoveryDraft | null {
  try {
    const raw = localStorage.getItem(LS_LAB_RECOVERY_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as LabRecoveryDraft;
  } catch {
    return null;
  }
}

export function clearLabRecoveryDraft(): void {
  try {
    localStorage.removeItem(LS_LAB_RECOVERY_KEY);
    localStorage.removeItem(LS_LAST_AUTOSAVE_KEY);
  } catch {
    // ignore
  }
}

// ── Lab page sessionStorage session ──────────────────────────────────────────
// Mirrors the SS_RETRO_KEY pattern: written on every steps change so navigation
// away and back restores the workspace instantly without the recovery banner.

export const SS_LAB_SESSION_KEY = "mj_lab_session";

export interface LabSession {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  steps: any[];
  activeStepIndex: number;
}

export function saveLabSession(session: LabSession): void {
  try {
    sessionStorage.setItem(SS_LAB_SESSION_KEY, JSON.stringify(session));
  } catch {
    // ignore quota / private-mode errors
  }
}

export function getLabSession(): LabSession | null {
  try {
    const raw = sessionStorage.getItem(SS_LAB_SESSION_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as LabSession;
  } catch {
    return null;
  }
}

export function clearLabSession(): void {
  try {
    sessionStorage.removeItem(SS_LAB_SESSION_KEY);
  } catch {
    // ignore
  }
}

// ── Retrosynthesis page recovery draft ───────────────────────────────────────
// Stores the target query and search settings between sessions.

export const LS_RETRO_RECOVERY_KEY = "mj_recovery_retro";

export interface RetroRecoveryDraft {
  savedAt: string;
  resolvedQuery: string;
  context: string;
  mode: "STANDARD" | "TEACHING_DETAILED" | "QUICK_OVERVIEW";
  scale: "lab" | "pilot" | "production";
  maxSteps: number;
  amount: string;
  amountUnit: string;
  avoidFlags: string[];
  avoidReagents: string;
}

export function saveRetroRecoveryDraft(draft: RetroRecoveryDraft): void {
  try {
    localStorage.setItem(LS_RETRO_RECOVERY_KEY, JSON.stringify(draft));
  } catch {
    // ignore quota / private-mode errors
  }
}

export function getRetroRecoveryDraft(): RetroRecoveryDraft | null {
  try {
    const raw = localStorage.getItem(LS_RETRO_RECOVERY_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as RetroRecoveryDraft;
  } catch {
    return null;
  }
}

export function clearRetroRecoveryDraft(): void {
  try {
    localStorage.removeItem(LS_RETRO_RECOVERY_KEY);
    localStorage.removeItem(LS_LAST_AUTOSAVE_KEY);
  } catch {
    // ignore
  }
}
