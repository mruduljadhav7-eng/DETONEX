import React, { createContext, useContext, useState, ReactNode } from 'react';
import type { Chemical, ReactionRequestChemicalsItem } from '@workspace/api-client-react';
import type { CharacterizationTechnique } from '@/lib/characterization';

export interface SelectedChemical extends ReactionRequestChemicalsItem {
  chemicalData: Chemical;
}

export interface LabEquipment {
  id: string;
  name: string;
  category: "glassware" | "instrument" | "reactor" | "separator";
  icon: string;
  description: string;
}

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
  pressure: number;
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

  // Chemical / environment actions – all target the active step
  addChemical: (chem: Chemical, amount: number, unit: "mL" | "g" | "mol" | "L") => void;
  removeChemical: (id: string) => void;
  toggleEquipment: (eq: LabEquipment) => void;
  toggleCharacterization: (tech: CharacterizationTechnique) => void;
  setTemperature: (t: number) => void;
  setPressure: (p: number) => void;

  // Step management
  addStep: () => void;
  duplicateStep: (index: number) => void;
  deleteStep: (index: number) => void;
  setActiveStepIndex: (index: number) => void;
  setStepDuration: (index: number, duration: number) => void;
  setStepLabel: (index: number, label: string) => void;

  clearWorkspace: () => void;
}

const LabContext = createContext<LabState | undefined>(undefined);

/** Update one step in the array immutably. */
function updateStep(
  steps: ReactionStep[],
  index: number,
  patch: Partial<ReactionStep>
): ReactionStep[] {
  return steps.map((s, i) => (i === index ? { ...s, ...patch } : s));
}

export function LabProvider({ children }: { children: ReactNode }) {
  const [steps, setSteps] = useState<ReactionStep[]>([DEFAULT_STEP()]);
  const [activeStepIndex, setActiveStepIndex] = useState<number>(0);

  const activeStep = steps[activeStepIndex] ?? steps[0];

  // ── Derived state ────────────────────────────────────────────────────────
  const selectedChemicals = activeStep.chemicals;
  const selectedEquipment = activeStep.equipment;
  const selectedCharacterizations = activeStep.characterizations;
  const temperature = activeStep.temperature;
  const pressure = activeStep.pressure;

  // ── Chemical / environment actions ───────────────────────────────────────
  const addChemical = (chem: Chemical, amount: number, unit: "mL" | "g" | "mol" | "L") => {
    setSteps(prev => {
      const step = prev[activeStepIndex];
      const existing = step.chemicals.find(c => c.chemicalId === chem.id);
      const newChemicals = existing
        ? step.chemicals.map(c =>
            c.chemicalId === chem.id ? { ...c, amount: c.amount + amount } : c
          )
        : [...step.chemicals, { chemicalId: chem.id, amount, unit, chemicalData: chem }];
      return updateStep(prev, activeStepIndex, { chemicals: newChemicals });
    });
  };

  const removeChemical = (id: string) => {
    setSteps(prev => {
      const step = prev[activeStepIndex];
      return updateStep(prev, activeStepIndex, {
        chemicals: step.chemicals.filter(c => c.chemicalId !== id),
      });
    });
  };

  const toggleEquipment = (eq: LabEquipment) => {
    setSteps(prev => {
      const step = prev[activeStepIndex];
      const exists = step.equipment.find(e => e.id === eq.id);
      const newEquipment = exists
        ? step.equipment.filter(e => e.id !== eq.id)
        : [...step.equipment, eq];
      return updateStep(prev, activeStepIndex, { equipment: newEquipment });
    });
  };

  const toggleCharacterization = (tech: CharacterizationTechnique) => {
    setSteps(prev => {
      const step = prev[activeStepIndex];
      const exists = step.characterizations.find(t => t.id === tech.id);
      const newChar = exists
        ? step.characterizations.filter(t => t.id !== tech.id)
        : [...step.characterizations, tech];
      return updateStep(prev, activeStepIndex, { characterizations: newChar });
    });
  };

  const setTemperature = (t: number) => {
    setSteps(prev => updateStep(prev, activeStepIndex, { temperature: t }));
  };

  const setPressure = (p: number) => {
    setSteps(prev => updateStep(prev, activeStepIndex, { pressure: p }));
  };

  // ── Step management ──────────────────────────────────────────────────────
  const addStep = () => {
    setSteps(prev => {
      const newIndex = prev.length;
      const newStep: ReactionStep = {
        ...DEFAULT_STEP(),
        id: `step_${Date.now()}`,
        label: `Step ${newIndex + 1}`,
        // Inherit T and P from last step
        temperature: prev[prev.length - 1]?.temperature ?? 25,
        pressure: prev[prev.length - 1]?.pressure ?? 1,
      };
      setActiveStepIndex(newIndex);
      return [...prev, newStep];
    });
  };

  const duplicateStep = (index: number) => {
    setSteps(prev => {
      const source = prev[index];
      const dup: ReactionStep = {
        ...source,
        id: `step_${Date.now()}`,
        label: `${source.label} (copy)`,
        chemicals: [...source.chemicals],
        equipment: [...source.equipment],
        characterizations: [...source.characterizations],
      };
      const next = [...prev.slice(0, index + 1), dup, ...prev.slice(index + 1)];
      setActiveStepIndex(index + 1);
      return next;
    });
  };

  const deleteStep = (index: number) => {
    setSteps(prev => {
      if (prev.length === 1) {
        // Reset to a single empty step rather than deleting the last one
        setActiveStepIndex(0);
        return [DEFAULT_STEP()];
      }
      const next = prev.filter((_, i) => i !== index);
      setActiveStepIndex(Math.min(activeStepIndex, next.length - 1));
      return next;
    });
  };

  const setStepDuration = (index: number, duration: number) => {
    setSteps(prev => updateStep(prev, index, { duration }));
  };

  const setStepLabel = (index: number, label: string) => {
    setSteps(prev => updateStep(prev, index, { label }));
  };

  const clearWorkspace = () => {
    setSteps([DEFAULT_STEP()]);
    setActiveStepIndex(0);
  };

  return (
    <LabContext.Provider value={{
      steps,
      activeStepIndex,
      selectedChemicals,
      selectedEquipment,
      selectedCharacterizations,
      temperature,
      pressure,
      addChemical,
      removeChemical,
      toggleEquipment,
      toggleCharacterization,
      setTemperature,
      setPressure,
      addStep,
      duplicateStep,
      deleteStep,
      setActiveStepIndex,
      setStepDuration,
      setStepLabel,
      clearWorkspace,
    }}>
      {children}
    </LabContext.Provider>
  );
}

export function useLab() {
  const context = useContext(LabContext);
  if (context === undefined) {
    throw new Error('useLab must be used within a LabProvider');
  }
  return context;
}
