import React, { createContext, useContext, useState, ReactNode } from 'react';
import type { Chemical, ReactionRequestChemicalsItem } from '@workspace/api-client-react';

interface SelectedChemical extends ReactionRequestChemicalsItem {
  chemicalData: Chemical;
}

interface LabState {
  selectedChemicals: SelectedChemical[];
  temperature: number;
  pressure: number;
  hypothesis: string;
  addChemical: (chem: Chemical, amount: number, unit: "mL" | "g" | "mol" | "L") => void;
  removeChemical: (id: string) => void;
  setTemperature: (t: number) => void;
  setPressure: (p: number) => void;
  setHypothesis: (h: string) => void;
  clearWorkspace: () => void;
}

const LabContext = createContext<LabState | undefined>(undefined);

export function LabProvider({ children }: { children: ReactNode }) {
  const [selectedChemicals, setSelectedChemicals] = useState<SelectedChemical[]>([]);
  const [temperature, setTemperature] = useState<number>(25); // Standard room temp C
  const [pressure, setPressure] = useState<number>(1); // Standard 1 atm
  const [hypothesis, setHypothesis] = useState<string>("");

  const addChemical = (chem: Chemical, amount: number, unit: "mL" | "g" | "mol" | "L") => {
    setSelectedChemicals(prev => {
      const existing = prev.find(c => c.chemicalId === chem.id);
      if (existing) {
        return prev.map(c => 
          c.chemicalId === chem.id 
            ? { ...c, amount: c.amount + amount }
            : c
        );
      }
      return [...prev, { chemicalId: chem.id, amount, unit, chemicalData: chem }];
    });
  };

  const removeChemical = (id: string) => {
    setSelectedChemicals(prev => prev.filter(c => c.chemicalId !== id));
  };

  const clearWorkspace = () => {
    setSelectedChemicals([]);
    setTemperature(25);
    setPressure(1);
    setHypothesis("");
  };

  return (
    <LabContext.Provider value={{
      selectedChemicals,
      temperature,
      pressure,
      hypothesis,
      addChemical,
      removeChemical,
      setTemperature,
      setPressure,
      setHypothesis,
      clearWorkspace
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
