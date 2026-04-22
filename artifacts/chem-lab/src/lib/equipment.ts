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
  // ── Reactors ──────────────────────────────────────────────────────────────
  { id: "photocatalytic", name: "Photocatalytic Reactor", category: "reactor", icon: "☀️", description: "Controlled light source for TiO₂, g-C₃N₄, and semiconductor catalysis" },
  { id: "electrochemical", name: "Electrochemical Workstation", category: "reactor", icon: "⚡", description: "Potentiostat/galvanostat for CV, CA, CC, EIS, and electrodeposition — 3-electrode cell (WE/CE/RE), ±10 mA, ±2 V" },
  { id: "autoclave", name: "Hydrothermal Autoclave", category: "reactor", icon: "🏺", description: "Sealed high-T/P vessel for hydrothermal and solvothermal synthesis" },
  { id: "flow_reactor", name: "Continuous Flow Reactor", category: "reactor", icon: "🔄", description: "Precise control of reaction time and mixing via microfluidic channels" },
  { id: "tube_furnace", name: "Tube Furnace", category: "reactor", icon: "🔥", description: "High-temperature (up to 1600 °C) controlled-atmosphere calcination" },
  // ── Separation ────────────────────────────────────────────────────────────
  { id: "centrifuge", name: "Centrifuge", category: "separator", icon: "🌀", description: "High-speed (up to 15 000 rpm) particle pelleting and density fractionation" },
  { id: "rotary_evaporator", name: "Rotary Evaporator", category: "separator", icon: "💨", description: "Gentle vacuum solvent removal with rotation for thin-film evaporation" },
  { id: "nutsche_filter", name: "Nutsche Filter", category: "separator", icon: "🧱", description: "Large-scale pressure/vacuum filtration for slurries; used in propellant and API manufacturing" },
  { id: "freeze_dryer", name: "Freeze Dryer (Lyophiliser)", category: "separator", icon: "❄️", description: "Sublimation drying under high vacuum for heat-sensitive materials and biologics" },
  { id: "buchner_funnel", name: "Büchner Funnel & Vacuum Flask", category: "separator", icon: "🫙", description: "Vacuum-assisted gravity filtration; standard for isolating crystalline solids" },
  // ── Glassware (additional) ─────────────────────────────────────────────
  { id: "schlenk_flask", name: "Schlenk Flask", category: "glassware", icon: "⚗️", description: "Dual-manifold flask for air/moisture-sensitive work under inert atmosphere or vacuum" },
  { id: "parr_bomb", name: "Parr Bomb (High-Pressure Reactor)", category: "reactor", icon: "💣", description: "Sealed stainless-steel pressure vessel for oxidative digestion and high-pressure reactions up to 200 bar / 350 °C" },
  { id: "pressure_reactor", name: "Pressure Reactor / Autoclave (SS)", category: "reactor", icon: "🔩", description: "Stainless-steel autoclave for hydrogenation, amination, and other pressurised reactions up to 100 bar" },
  // ── Instruments (additional) ───────────────────────────────────────────
  { id: "overhead_stirrer", name: "Overhead Stirrer", category: "instrument", icon: "🌀", description: "Mechanical top-drive stirrer for viscous media, large volumes, or where magnetic stirring fails" },
  { id: "moisture_analyser", name: "Moisture Analyser (Karl Fischer)", category: "measurement", icon: "💧", description: "Coulometric or volumetric Karl Fischer titrator for trace water determination in energetic materials" },
  { id: "analytical_balance", name: "Analytical Balance (0.01 mg)", category: "measurement", icon: "⚖️", description: "4-place analytical balance for precise mass measurement; essential for stoichiometry and formulation" },
  { id: "ph_meter_lab", name: "pH Meter / Ion-Selective Electrode", category: "measurement", icon: "🧪", description: "Calibrated pH electrode with temperature compensation; ISE variants for NH₄⁺, NO₃⁻, F⁻, etc." },
  { id: "conductivity_meter", name: "Conductivity Meter", category: "measurement", icon: "⚡", description: "Measures ionic conductivity (µS/cm – mS/cm) for purity checks of wash solvents and aqueous products" },
  // ── Energetics / Defence ────────────────────────────────────────────────
  { id: "closed_bomb", name: "Closed Bomb Calorimeter", category: "energetics", icon: "💥", description: "Sealed combustion vessel for measuring heat of explosion and propellant burn characteristics; outputs Qv (J/g)" },
  { id: "strand_burner", name: "Strand Burner", category: "energetics", icon: "🔥", description: "Crawford-type strand burner measures linear burning rate (mm/s) of solid propellant strands at known pressures" },
  { id: "impact_tester", name: "Impact Sensitivity Tester (BAM/Fall Hammer)", category: "energetics", icon: "🔨", description: "BAM fall-hammer apparatus determines impact sensitivity (J) per UN/BAM protocols for energetic materials" },
  { id: "friction_tester", name: "Friction Sensitivity Tester (BAM)", category: "energetics", icon: "🔧", description: "BAM friction tester measures sensitivity to sliding friction (N) using a porcelain peg on porcelain plate" },
  { id: "esd_tester", name: "Electrostatic Discharge (ESD) Sensitivity Tester", category: "energetics", icon: "⚡", description: "Tests ignition threshold (mJ) under controlled electrostatic discharge; STANAG / UN Test Series 3(f) compliant" },
  { id: "ballistic_gun", name: "Test Barrel / Ballistic Gun System", category: "energetics", icon: "🎯", description: "Instrumented gun barrel with pressure transducer and chronograph for propellant muzzle-velocity and Pmax measurement" },
  { id: "fragmentation_chamber", name: "Fragmentation Chamber", category: "energetics", icon: "🛡️", description: "Blast-contained chamber for detonation tests; fitted with Arena fragment collectors and high-speed cameras" },
  { id: "highspeed_camera", name: "High-Speed Camera (≥ 100 000 fps)", category: "energetics", icon: "📷", description: "Ultra-high-speed imaging for detonation front, fragmentation, and deflagration-to-detonation transition studies" },
  { id: "pressure_transducer", name: "Pressure Transducer System", category: "energetics", icon: "📊", description: "Piezoelectric pressure probes with data acquisition for transient pressure measurement in guns and vessels (0–1 GPa)" },
  { id: "vod_probe", name: "Velocity of Detonation (VoD) Probe", category: "energetics", icon: "⚡", description: "Fibre-optic or ionisation-pin probe for measuring detonation wave velocity (m/s) in explosive columns" },
];

export const EQUIPMENT_CATEGORIES = [
  { id: "all", label: "All" },
  { id: "glassware", label: "Glassware" },
  { id: "instrument", label: "Instruments" },
  { id: "reactor", label: "Reactors" },
  { id: "separator", label: "Separation" },
  { id: "energetics", label: "Energetics" },
  { id: "measurement", label: "Measurement" },
] as const;
