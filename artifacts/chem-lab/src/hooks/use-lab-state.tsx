import React, { createContext, useContext, useState, ReactNode } from 'react';
import type { Chemical, ReactionRequestChemicalsItem } from '@workspace/api-client-react';

interface SelectedChemical extends ReactionRequestChemicalsItem {
  chemicalData: Chemical;
}

export interface LabEquipment {
  id: string;
  name: string;
  category: "glassware" | "instrument" | "reactor" | "separator";
  icon: string;
  description: string;
}

interface LabState {
  selectedChemicals: SelectedChemical[];
  selectedEquipment: LabEquipment[];
  temperature: number;
  pressure: number;
  addChemical: (chem: Chemical, amount: number, unit: "mL" | "g" | "mol" | "L") => void;
  removeChemical: (id: string) => void;
  toggleEquipment: (eq: LabEquipment) => void;
  setTemperature: (t: number) => void;
  setPressure: (p: number) => void;
  clearWorkspace: () => void;
}

const LabContext = createContext<LabState | undefined>(undefined);

export function LabProvider({ children }: { children: ReactNode }) {
  const [selectedChemicals, setSelectedChemicals] = useState<SelectedChemical[]>([]);
  const [selectedEquipment, setSelectedEquipment] = useState<LabEquipment[]>([]);
  const [temperature, setTemperature] = useState<number>(25);
  const [pressure, setPressure] = useState<number>(1);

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

  const toggleEquipment = (eq: LabEquipment) => {
    setSelectedEquipment(prev => {
      const exists = prev.find(e => e.id === eq.id);
      return exists ? prev.filter(e => e.id !== eq.id) : [...prev, eq];
    });
  };

  const clearWorkspace = () => {
    setSelectedChemicals([]);
    setSelectedEquipment([]);
    setTemperature(25);
    setPressure(1);
  };

  return (
    <LabContext.Provider value={{
      selectedChemicals,
      selectedEquipment,
      temperature,
      pressure,
      addChemical,
      removeChemical,
      toggleEquipment,
      setTemperature,
      setPressure,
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
