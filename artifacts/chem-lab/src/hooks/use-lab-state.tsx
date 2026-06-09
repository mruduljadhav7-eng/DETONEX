import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import type { Chemical, ReactionRequestChemicalsItem } from '@workspace/api-client-react';
import type { CharacterizationTechnique } from '@/lib/characterization';
import { EQUIPMENT_PARAMETERS } from '@/lib/equipment';
import { clearLabRecoveryDraft, saveLabSession, getLabSession, clearLabSession } from '@/lib/formulation-storage';
import { useShell } from '@/components/shell/AppShell';

export interface SelectedChemical extends ReactionRequestChemicalsItem {
  chemicalData: Chemical;
  /** True when the amount was auto-substituted because the import / scan
   *  payload had no quantity. Cleared as soon as the user edits the amount.
   *  Surfaced in the UI as an amber "verify quantity" indicator. */
  defaulted?: boolean;
}

export interface LabEquipment {
  id: string;
  name: string;
  category: "glassware" | "instrument" | "reactor" | "separator" | "energetics" | "measurement";
  icon: string;
  description: string;
}

export type Atmosphere = "air" | "nitrogen" | "oxygen" | "argon" | "vacuum";
export type Stirring   = "none" | "low" | "medium" | "high";

/** A single step in a multi-step reaction timeline. */
export interface ReactionStep {
  id: string;
  label: string;
  /** Duration in minutes */
  duration: number;
  chemicals: SelectedChemical[];
  equipment: LabEquipment[];
  characterizations: CharacterizationTechnique[];
  temperature: number;
  /** Effective pressure in atm. For normal glassware this is fixed at 1 atm.
   *  For high-pressure equipment the user can override via Advanced Conditions. */
  pressure: number;
  atmosphere: Atmosphere;
  stirring: Stirring;
  /** Per-equipment controllable parameters: equipmentId → paramKey → value */
  equipmentParams: Record<string, Record<string, number>>;
}

function defaultEquipmentParams(eqId: string): Record<string, number> {
  const params = EQUIPMENT_PARAMETERS[eqId] ?? [];
  const out: Record<string, number> = {};
  params.forEach(p => { out[p.key] = p.defaultValue; });
  return out;
}

const DEFAULT_STEP = (): ReactionStep => ({
  id: `step_${Date.now()}`,
  label: "Step 1",
  duration: 30,
  chemicals: [],
  equipment: [],
  characterizations: [],
  temperature: 25,
  pressure: 1,
  atmosphere: "air",
  stirring: "none",
  equipmentParams: {},
});

interface LabState {
  steps: ReactionStep[];
  activeStepIndex: number;

  // Derived from the currently active step (for convenience / backwards compat)
  selectedChemicals: SelectedChemical[];
  selectedEquipment: LabEquipment[];
  selectedCharacterizations: CharacterizationTechnique[];
  temperature: number;
  pressure: number;
  atmosphere: Atmosphere;
  stirring: Stirring;
  equipmentParams: Record<string, Record<string, number>>;

  // Chemical / environment actions – all target the active step
  addChemical: (chem: Chemical, amount: number, unit: "mL" | "g" | "mol" | "L") => void;
  removeChemical: (id: string) => void;
  /** Set the absolute amount for a chemical in the active step. Clears the
   *  `defaulted` flag because the user has now confirmed / overridden it. */
  setChemicalAmount: (chemicalId: string, amount: number) => void;
  toggleEquipment: (eq: LabEquipment) => void;
  toggleCharacterization: (tech: CharacterizationTechnique) => void;
  setTemperature: (t: number) => void;
  setPressure: (p: number) => void;
  setAtmosphere: (a: Atmosphere) => void;
  setStirring: (s: Stirring) => void;
  setEquipmentParam: (equipId: string, key: string, value: number) => void;

  // Step management
  addStep: () => void;
  duplicateStep: (index: number) => void;
  deleteStep: (index: number) => void;
  setActiveStepIndex: (index: number) => void;
  setStepDuration: (index: number, duration: number) => void;
  setStepLabel: (index: number, label: string) => void;

  clearWorkspace: () => void;

  // Bulk replacement (used by route import and scan flows)
  loadSteps: (steps: ReactionStep[]) => void;
}

const LabContext = createContext<LabState | undefined>(undefined);

function updateStep(steps: ReactionStep[], index: number, patch: Partial<ReactionStep>): ReactionStep[] {
  return steps.map((s, i) => (i === index ? { ...s, ...patch } : s));
}

export function LabProvider({ children }: { children: ReactNode }) {
  const { setLastAutoSavedAt } = useShell();

  const [steps, setSteps] = useState<ReactionStep[]>(() => {
    try {
      const session = getLabSession();
      if (session?.steps && session.steps.length > 0) return session.steps as ReactionStep[];
    } catch { /* ignore */ }
    return [DEFAULT_STEP()];
  });

  const [activeStepIndex, setActiveStepIndex] = useState<number>(() => {
    try {
      const session = getLabSession();
      if (session) return session.activeStepIndex ?? 0;
    } catch { /* ignore */ }
    return 0;
  });

  const activeStep = steps[activeStepIndex] ?? steps[0];

  // Write the full workspace to sessionStorage on every change so navigation
  // away and back restores the state instantly (mirrors SS_RETRO_KEY pattern).
  useEffect(() => {
    saveLabSession({ steps, activeStepIndex });
  }, [steps, activeStepIndex]);

  // ── Derived ──────────────────────────────────────────────────────────────
  const selectedChemicals = activeStep.chemicals;
  const selectedEquipment = activeStep.equipment;
  const selectedCharacterizations = activeStep.characterizations;
  const temperature = activeStep.temperature;
  const pressure = activeStep.pressure;
  const atmosphere = activeStep.atmosphere;
  const stirring = activeStep.stirring;
  const equipmentParams = activeStep.equipmentParams;

  // ── Chemical / environment ───────────────────────────────────────────────
  const addChemical = (chem: Chemical, amount: number, unit: "mL" | "g" | "mol" | "L") => {
    setSteps(prev => {
      const step = prev[activeStepIndex];
      const existing = step.chemicals.find(c => c.chemicalId === chem.id);
      const newChemicals = existing
        ? step.chemicals.map(c => c.chemicalId === chem.id ? { ...c, amount: c.amount + amount, defaulted: false } : c)
        : [...step.chemicals, { chemicalId: chem.id, amount, unit, chemicalData: chem }];
      return updateStep(prev, activeStepIndex, { chemicals: newChemicals });
    });
  };

  const removeChemical = (id: string) => {
    setSteps(prev => updateStep(prev, activeStepIndex, {
      chemicals: prev[activeStepIndex].chemicals.filter(c => c.chemicalId !== id),
    }));
  };

  const setChemicalAmount = (chemicalId: string, amount: number) => {
    const safe = Number.isFinite(amount) && amount > 0 ? amount : 0;
    setSteps(prev => updateStep(prev, activeStepIndex, {
      chemicals: prev[activeStepIndex].chemicals.map(c => {
        if (c.chemicalId !== chemicalId) return c;
        // Only clear the "auto-defaulted" warning once the user has entered a
        // real positive amount — typing through 0 should not silently dismiss
        // the safety indicator.
        const clearFlag = safe > 0;
        return { ...c, amount: safe, defaulted: clearFlag ? false : c.defaulted };
      }),
    }));
  };

  const toggleEquipment = (eq: LabEquipment) => {
    setSteps(prev => {
      const step = prev[activeStepIndex];
      const exists = step.equipment.find(e => e.id === eq.id);
      const newEquipment = exists ? step.equipment.filter(e => e.id !== eq.id) : [...step.equipment, eq];
      // When adding, initialise default params if not already set
      const newParams = { ...step.equipmentParams };
      if (!exists && EQUIPMENT_PARAMETERS[eq.id]) {
        newParams[eq.id] = defaultEquipmentParams(eq.id);
      }
      if (exists) delete newParams[eq.id];
      return updateStep(prev, activeStepIndex, { equipment: newEquipment, equipmentParams: newParams });
    });
  };

  const toggleCharacterization = (tech: CharacterizationTechnique) => {
    setSteps(prev => {
      const step = prev[activeStepIndex];
      const exists = step.characterizations.find(t => t.id === tech.id);
      return updateStep(prev, activeStepIndex, {
        characterizations: exists
          ? step.characterizations.filter(t => t.id !== tech.id)
          : [...step.characterizations, tech],
      });
    });
  };

  const setTemperature = (t: number) => setSteps(prev => updateStep(prev, activeStepIndex, { temperature: t }));
  const setPressure    = (p: number) => setSteps(prev => updateStep(prev, activeStepIndex, { pressure: p }));
  const setAtmosphere  = (a: Atmosphere) => setSteps(prev => updateStep(prev, activeStepIndex, { atmosphere: a }));
  const setStirring    = (s: Stirring) => setSteps(prev => updateStep(prev, activeStepIndex, { stirring: s }));

  const setEquipmentParam = (equipId: string, key: string, value: number) => {
    setSteps(prev => {
      const step = prev[activeStepIndex];
      const prevParams = step.equipmentParams[equipId] ?? {};
      return updateStep(prev, activeStepIndex, {
        equipmentParams: { ...step.equipmentParams, [equipId]: { ...prevParams, [key]: value } },
      });
    });
  };

  // ── Step management ──────────────────────────────────────────────────────
  const addStep = () => {
    setSteps(prev => {
      const last = prev[prev.length - 1];
      const newStep: ReactionStep = {
        ...DEFAULT_STEP(),
        id: `step_${Date.now()}`,
        label: `Step ${prev.length + 1}`,
        temperature: last?.temperature ?? 25,
        pressure: last?.pressure ?? 1,
        atmosphere: last?.atmosphere ?? "air",
        stirring: last?.stirring ?? "none",
      };
      setActiveStepIndex(prev.length);
      return [...prev, newStep];
    });
  };

  const duplicateStep = (index: number) => {
    setSteps(prev => {
      const src = prev[index];
      const dup: ReactionStep = { ...src, id: `step_${Date.now()}`, label: `${src.label} (copy)`,
        chemicals: [...src.chemicals], equipment: [...src.equipment], characterizations: [...src.characterizations],
        equipmentParams: JSON.parse(JSON.stringify(src.equipmentParams)),
      };
      const next = [...prev.slice(0, index + 1), dup, ...prev.slice(index + 1)];
      setActiveStepIndex(index + 1);
      return next;
    });
  };

  const deleteStep = (index: number) => {
    setSteps(prev => {
      if (prev.length === 1) { setActiveStepIndex(0); return [DEFAULT_STEP()]; }
      const next = prev.filter((_, i) => i !== index);
      setActiveStepIndex(Math.min(activeStepIndex, next.length - 1));
      return next;
    });
  };

  const setStepDuration = (index: number, duration: number) =>
    setSteps(prev => updateStep(prev, index, { duration }));

  const setStepLabel = (index: number, label: string) =>
    setSteps(prev => updateStep(prev, index, { label }));

  const clearWorkspace = () => { clearLabRecoveryDraft(); clearLabSession(); setSteps([DEFAULT_STEP()]); setActiveStepIndex(0); setLastAutoSavedAt(null); history.replaceState(null, "", window.location.href); };

  const loadSteps = (incoming: ReactionStep[]) => {
    if (!incoming || incoming.length === 0) return;
    clearLabRecoveryDraft();
    setSteps(incoming);
    setActiveStepIndex(0);
  };

  return (
    <LabContext.Provider value={{
      steps, activeStepIndex,
      selectedChemicals, selectedEquipment, selectedCharacterizations,
      temperature, pressure, atmosphere, stirring, equipmentParams,
      addChemical, removeChemical, setChemicalAmount, toggleEquipment, toggleCharacterization,
      setTemperature, setPressure, setAtmosphere, setStirring, setEquipmentParam,
      addStep, duplicateStep, deleteStep, setActiveStepIndex, setStepDuration, setStepLabel,
      clearWorkspace, loadSteps,
    }}>
      {children}
    </LabContext.Provider>
  );
}

export function useLab() {
  const ctx = useContext(LabContext);
  if (!ctx) throw new Error('useLab must be used within a LabProvider');
  return ctx;
}
