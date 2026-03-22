import type { LabEquipment } from "@/hooks/use-lab-state";

export interface EquipmentParameter {
  key: string;
  label: string;
  unit: string;
  min: number;
  max: number;
  defaultValue: number;
  step?: number;
  description?: string;
}

/** Equipment IDs that trigger the Advanced Conditions / Pressure panel. */
export const HIGH_PRESSURE_EQUIPMENT_IDS = new Set([
  "autoclave",
  "flow_reactor",
  "vacuum_chamber",
  "rotary_evaporator",
]);

/** Controllable parameters per equipment id. */
export const EQUIPMENT_PARAMETERS: Record<string, EquipmentParameter[]> = {
  photocatalytic: [
    { key: "lightIntensity", label: "Light Intensity", unit: "%", min: 0, max: 100, defaultValue: 80, step: 5, description: "% of maximum lamp power" },
    { key: "wavelength", label: "Wavelength", unit: "nm", min: 200, max: 800, defaultValue: 365, step: 5, description: "Irradiation wavelength (365 = UV-A, 450 = blue visible)" },
    { key: "irradiationTime", label: "Irradiation Time", unit: "min", min: 1, max: 480, defaultValue: 60, step: 5 },
  ],
  microwave: [
    { key: "power", label: "Microwave Power", unit: "W", min: 0, max: 900, defaultValue: 300, step: 50, description: "Magnetron output power" },
    { key: "setTemp", label: "Set Temperature", unit: "°C", min: 25, max: 300, defaultValue: 120, step: 5 },
    { key: "rampTime", label: "Ramp Time", unit: "min", min: 1, max: 30, defaultValue: 5, step: 1 },
    { key: "holdTime", label: "Hold Time", unit: "min", min: 1, max: 120, defaultValue: 10, step: 1 },
  ],
  autoclave: [
    { key: "pressure", label: "Pressure", unit: "bar", min: 1, max: 250, defaultValue: 20, step: 1, description: "Vessel internal pressure" },
    { key: "rampRate", label: "Ramp Rate", unit: "°C/min", min: 1, max: 20, defaultValue: 5, step: 1 },
    { key: "dwellTime", label: "Dwell Time", unit: "h", min: 1, max: 72, defaultValue: 12, step: 1 },
  ],
  flow_reactor: [
    { key: "flowRate", label: "Flow Rate", unit: "mL/min", min: 0.01, max: 50, defaultValue: 1, step: 0.1 },
    { key: "backPressure", label: "Back Pressure", unit: "bar", min: 1, max: 100, defaultValue: 10, step: 1 },
    { key: "residenceTime", label: "Residence Time", unit: "min", min: 0.1, max: 120, defaultValue: 10, step: 0.5 },
  ],
  vacuum_chamber: [
    { key: "pressure", label: "Chamber Pressure", unit: "mbar", min: 0.001, max: 1013, defaultValue: 10, step: 0.1, description: "0.001 mbar = high vacuum" },
    { key: "pumpDownTime", label: "Pump-Down Time", unit: "min", min: 1, max: 60, defaultValue: 15, step: 1 },
  ],
  rotary_evaporator: [
    { key: "pressure", label: "Vacuum Pressure", unit: "mbar", min: 1, max: 1013, defaultValue: 100, step: 1 },
    { key: "bathTemp", label: "Bath Temperature", unit: "°C", min: 20, max: 80, defaultValue: 40, step: 5 },
    { key: "rotationSpeed", label: "Rotation Speed", unit: "rpm", min: 10, max: 200, defaultValue: 60, step: 10 },
  ],
  sonicator: [
    { key: "amplitude", label: "Amplitude", unit: "%", min: 10, max: 100, defaultValue: 50, step: 5, description: "Ultrasonic probe displacement amplitude" },
    { key: "pulseOn", label: "Pulse On", unit: "s", min: 0.5, max: 10, defaultValue: 2, step: 0.5 },
    { key: "pulseOff", label: "Pulse Off", unit: "s", min: 0.5, max: 10, defaultValue: 1, step: 0.5 },
  ],
  electrochemical: [
    { key: "voltage", label: "Applied Voltage", unit: "V", min: -5, max: 5, defaultValue: 1.5, step: 0.1 },
    { key: "currentLimit", label: "Current Limit", unit: "mA", min: 0, max: 1000, defaultValue: 100, step: 10 },
    { key: "scanRate", label: "Scan Rate (CV)", unit: "mV/s", min: 1, max: 500, defaultValue: 50, step: 5 },
  ],
  hotplate_stirrer: [
    { key: "stirSpeed", label: "Stir Speed", unit: "rpm", min: 0, max: 1600, defaultValue: 400, step: 50 },
    { key: "heatRate", label: "Ramp Rate", unit: "°C/min", min: 1, max: 30, defaultValue: 10, step: 1 },
  ],
  uv_lamp: [
    { key: "wavelength", label: "Wavelength", unit: "nm", min: 200, max: 400, defaultValue: 254, step: 1, description: "254 nm = germicidal; 365 nm = long-wave UV" },
    { key: "power", label: "Lamp Power", unit: "W", min: 4, max: 400, defaultValue: 30, step: 4 },
  ],
  tube_furnace: [
    { key: "rampRate", label: "Ramp Rate", unit: "°C/min", min: 1, max: 50, defaultValue: 10, step: 1 },
    { key: "dwellTime", label: "Dwell Time", unit: "min", min: 5, max: 1440, defaultValue: 60, step: 5 },
  ],
};

export const ALL_EQUIPMENT: LabEquipment[] = [
  // ── Glassware ─────────────────────────────────────────────────────────────
  { id: "beaker", name: "Beaker", category: "glassware", icon: "🧪", description: "General-purpose glass container for mixing and heating" },
  { id: "erlenmeyer", name: "Erlenmeyer Flask", category: "glassware", icon: "⚗️", description: "Conical flask for mixing, titration, and culturing" },
  { id: "round_flask", name: "Round-Bottom Flask", category: "glassware", icon: "⚗️", description: "Uniform heating surface; used for distillation & reflux" },
  { id: "burette", name: "Burette", category: "glassware", icon: "🧫", description: "Calibrated tube for precise volumetric delivery" },
  { id: "separatory_funnel", name: "Separatory Funnel", category: "separator", icon: "🧪", description: "Liquid–liquid extraction and phase separation" },
  { id: "reflux_condenser", name: "Reflux Condenser", category: "glassware", icon: "🌡️", description: "Returns condensed vapors; prevents solvent loss during heating" },
  { id: "condenser", name: "Liebig Condenser", category: "glassware", icon: "🌡️", description: "Straight condenser for distillate collection" },
  { id: "petri_dish", name: "Petri Dish", category: "glassware", icon: "🫙", description: "Flat shallow dish for evaporation and crystal growth" },
  // ── Instruments ───────────────────────────────────────────────────────────
  { id: "hotplate_stirrer", name: "Hot Plate & Stirrer", category: "instrument", icon: "🔥", description: "Simultaneous heating and magnetic stirring" },
  { id: "microwave", name: "Microwave Reactor", category: "instrument", icon: "📡", description: "Dielectric heating for rapid, high-yielding synthesis" },
  { id: "sonicator", name: "Ultrasonic Sonicator", category: "instrument", icon: "🔊", description: "Acoustic cavitation for dispersion, emulsification, and activation" },
  { id: "uv_lamp", name: "UV Lamp", category: "instrument", icon: "💡", description: "Broad-spectrum UV source for photochemistry and sterilization" },
  { id: "spectrophotometer", name: "Spectrophotometer", category: "instrument", icon: "🔬", description: "Absorbance/transmittance measurement; Beer–Lambert quantification" },
  { id: "ph_meter", name: "pH Meter", category: "instrument", icon: "📊", description: "Potentiometric pH electrode; high-precision H⁺ activity" },
  // ── Reactors ──────────────────────────────────────────────────────────────
  { id: "photocatalytic", name: "Photocatalytic Reactor", category: "reactor", icon: "☀️", description: "Controlled light source for TiO₂, g-C₃N₄, and semiconductor catalysis" },
  { id: "electrochemical", name: "Electrochemical Workstation", category: "reactor", icon: "⚡", description: "Potentiostat/galvanostat for CV, EIS, chronoamperometry, and electrolysis" },
  { id: "autoclave", name: "Hydrothermal Autoclave", category: "reactor", icon: "🏺", description: "Sealed high-T/P vessel for hydrothermal and solvothermal synthesis" },
  { id: "vacuum_chamber", name: "Vacuum Chamber", category: "reactor", icon: "🫙", description: "Reduced-pressure environment for vacuum drying, deposition, or degassing" },
  { id: "flow_reactor", name: "Continuous Flow Reactor", category: "reactor", icon: "🔄", description: "Precise control of reaction time and mixing via microfluidic channels" },
  { id: "tube_furnace", name: "Tube Furnace", category: "reactor", icon: "🔥", description: "High-temperature (up to 1600 °C) controlled-atmosphere calcination" },
  // ── Separation ────────────────────────────────────────────────────────────
  { id: "centrifuge", name: "Centrifuge", category: "separator", icon: "🌀", description: "High-speed (up to 15 000 rpm) particle pelleting and density fractionation" },
  { id: "rotary_evaporator", name: "Rotary Evaporator", category: "separator", icon: "💨", description: "Gentle vacuum solvent removal with rotation for thin-film evaporation" },
];

export const EQUIPMENT_CATEGORIES = [
  { id: "all", label: "All" },
  { id: "glassware", label: "Glassware" },
  { id: "instrument", label: "Instruments" },
  { id: "reactor", label: "Reactors" },
  { id: "separator", label: "Separation" },
] as const;
