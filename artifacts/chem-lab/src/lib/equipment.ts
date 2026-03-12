import type { LabEquipment } from "@/hooks/use-lab-state";

export const ALL_EQUIPMENT: LabEquipment[] = [
  // Glassware
  { id: "beaker", name: "Beaker", category: "glassware", icon: "🧪", description: "General purpose glass container" },
  { id: "erlenmeyer", name: "Erlenmeyer Flask", category: "glassware", icon: "⚗️", description: "Conical flask for mixing" },
  { id: "round_flask", name: "Round-Bottom Flask", category: "glassware", icon: "⚗️", description: "For distillation & reflux" },
  { id: "burette", name: "Burette", category: "glassware", icon: "🧫", description: "Precise liquid volume measurement" },
  { id: "separatory_funnel", name: "Separatory Funnel", category: "glassware", icon: "🧪", description: "Liquid-liquid extraction" },
  { id: "condenser", name: "Liebig Condenser", category: "glassware", icon: "🌡️", description: "Vapor condensation in distillation" },
  { id: "reflux_condenser", name: "Reflux Condenser", category: "glassware", icon: "🌡️", description: "Prevents solvent loss during heating" },
  { id: "petri_dish", name: "Petri Dish", category: "glassware", icon: "🫙", description: "Flat dish for reactions/cultures" },
  // Instruments
  { id: "microwave", name: "Microwave Reactor", category: "instrument", icon: "📡", description: "Rapid microwave-assisted synthesis" },
  { id: "sonicator", name: "Ultrasonic Sonicator", category: "instrument", icon: "🔊", description: "Ultrasound-driven reactions & dispersion" },
  { id: "centrifuge", name: "Centrifuge", category: "separator", icon: "🌀", description: "High-speed particle separation" },
  { id: "hotplate_stirrer", name: "Hot Plate & Stirrer", category: "instrument", icon: "🔥", description: "Simultaneous heating and magnetic stirring" },
  { id: "rotary_evaporator", name: "Rotary Evaporator", category: "instrument", icon: "💨", description: "Gentle solvent removal under vacuum" },
  { id: "uv_lamp", name: "UV Lamp", category: "instrument", icon: "💡", description: "UV-driven photochemical reactions" },
  { id: "spectrophotometer", name: "Spectrophotometer", category: "instrument", icon: "🔬", description: "Absorbance measurement & characterization" },
  { id: "ph_meter", name: "pH Meter", category: "instrument", icon: "📊", description: "Precise pH measurement electrode" },
  // Reactors
  { id: "photocatalytic", name: "Photocatalytic Reactor", category: "reactor", icon: "☀️", description: "Light-driven catalytic reactions" },
  { id: "electrochemical", name: "Electrochemical Workstation", category: "reactor", icon: "⚡", description: "Voltammetry, electrolysis & electrodeposition" },
  { id: "autoclave", name: "Hydrothermal Autoclave", category: "reactor", icon: "🏺", description: "High T/P hydrothermal synthesis" },
  { id: "vacuum_chamber", name: "Vacuum Chamber", category: "reactor", icon: "🫙", description: "Reactions under reduced pressure" },
  { id: "flow_reactor", name: "Continuous Flow Reactor", category: "reactor", icon: "🔄", description: "Continuous-flow chemistry" },
  { id: "tube_furnace", name: "Tube Furnace", category: "reactor", icon: "🔥", description: "High-temperature solid-state reactions" },
];

export const EQUIPMENT_CATEGORIES = [
  { id: "all", label: "All" },
  { id: "glassware", label: "Glassware" },
  { id: "instrument", label: "Instruments" },
  { id: "reactor", label: "Reactors" },
  { id: "separator", label: "Separation" },
] as const;
