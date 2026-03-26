/**
 * Synthetic spectral data generator for characterization technique graphs.
 * Generates plausible spectra from key peak/value strings returned by the AI.
 */

export interface DataPoint {
  x: number;
  y: number;
}

/** Add a Gaussian peak to a data array (modifies in place). */
function addGaussian(
  data: DataPoint[],
  center: number,
  amplitude: number,
  width: number,
  invert = false
) {
  for (const pt of data) {
    const contribution = amplitude * Math.exp(-((pt.x - center) ** 2) / (2 * width ** 2));
    pt.y += invert ? -contribution : contribution;
  }
}

/** Clamp a value between min and max. */
function clamp(v: number, min: number, max: number) {
  return Math.max(min, Math.min(max, v));
}

/**
 * Robustly converts any peak value (string, number, or AI-generated object)
 * into a human-readable string.
 * Handles all known NMR object shapes:
 *   { nucleus, peak, units, multiplicity, integration, J, assignment }
 *   { shift_ppm, multiplicity, integration, J_Hz, assignment }
 *   { nucleus, peak_ppm, linewidth_Hz_estimate, assignment }
 *   { nucleus, compound, peaks: [...] }    — nested array
 */
export function peakToString(v: any): string {
  if (v == null) return "";
  if (typeof v === "string") return v.trim();
  if (typeof v === "number") return String(v);
  if (Array.isArray(v)) return v.map(peakToString).filter(Boolean).join("; ");
  if (typeof v === "object") {
    // Nested peaks array (e.g. { nucleus, compound, peaks: [...] })
    if (Array.isArray(v.peaks)) {
      const header = [v.nucleus, v.compound].filter(Boolean).join(" ");
      const inner = v.peaks.map(peakToString).join("; ");
      return header ? `${header}: ${inner}` : inner;
    }
    const parts: string[] = [];
    // nucleus / compound label
    if (v.nucleus) parts.push(String(v.nucleus));
    // chemical shift — several field names in use
    const shift = v.peak ?? v.shift_ppm ?? v.peak_ppm ?? v["shift (ppm)"];
    const unit = v.units ?? "ppm";
    if (shift != null) parts.push(`δ ${shift} ${unit}`);
    // multiplicity
    if (v.multiplicity) parts.push(`(${v.multiplicity})`);
    // integration
    const integ = v.integration ?? v["integration (H)"];
    if (integ != null) parts.push(`${integ}H`);
    // coupling constant — J or J_Hz
    const J = v.J ?? v.J_Hz ?? v["J (Hz)"];
    if (J != null) parts.push(`J=${J} Hz`);
    // assignment / other notes
    if (v.assignment) parts.push(String(v.assignment));
    if (v.linewidth_Hz_estimate) parts.push(`lw=${v.linewidth_Hz_estimate} Hz`);
    if (parts.length > 0) return parts.join(", ");
    // Generic fallback
    return Object.entries(v)
      .filter(([, val]) => val != null && val !== "")
      .map(([k, val]) => `${k}: ${val}`)
      .join("; ");
  }
  return String(v);
}

/**
 * Extract numeric values from key peak strings like
 * "FTIR: 3400 cm⁻¹ O-H stretch" or "NMR: δ 7.2 ppm"
 * Also handles object peaks gracefully.
 */
function extractNumbers(peakStrings: any[]): number[] {
  const nums: number[] = [];
  for (const raw of peakStrings) {
    const s = peakToString(raw);
    const matches = s.match(/(\d+\.?\d*)/g);
    if (matches) nums.push(...matches.map(Number));
  }
  return nums;
}

// ── FTIR ─────────────────────────────────────────────────────────────────────
/**
 * Generate FTIR-style transmittance (%) vs wavenumber (cm⁻¹) data.
 * High wavenumber → left (4000), low → right (400).
 * Peaks appear as transmittance dips (absorption).
 */
export function generateFTIR(keyPeaks: string[]): DataPoint[] {
  const n = 200;
  const data: DataPoint[] = Array.from({ length: n }, (_, i) => ({
    x: Math.round(4000 - (i / (n - 1)) * 3600),
    y: 92, // baseline transmittance
  }));

  // Parse peak positions from string; fall back to defaults
  const nums = extractNumbers(keyPeaks).filter(v => v >= 400 && v <= 4000);
  const peaks = nums.length > 0 ? nums : [3400, 1720, 1200, 2950];

  for (const pos of peaks) {
    // Narrow peaks for sharp functional group bands
    const amp = 18 + Math.random() * 22;
    const w = 40 + Math.random() * 60;
    addGaussian(data, pos, amp, w, true); // invert = absorption
  }

  // Add broad O-H / N-H envelope if peaks suggest it
  const hasOH = keyPeaks.some(p => /O-H|OH|3[2-5]\d{2}/i.test(p));
  if (hasOH) {
    addGaussian(data, 3350, 25, 200, true);
  }

  // Clamp to 0-100 %T
  for (const pt of data) pt.y = clamp(pt.y, 5, 100);
  return data;
}

// ── UV-Vis ───────────────────────────────────────────────────────────────────
/**
 * Absorbance vs wavelength (nm) 200–800 nm.
 */
export function generateUVVis(keyPeaks: string[]): DataPoint[] {
  const n = 150;
  const data: DataPoint[] = Array.from({ length: n }, (_, i) => ({
    x: Math.round(200 + (i / (n - 1)) * 600),
    y: 0.02,
  }));

  const nums = extractNumbers(keyPeaks).filter(v => v >= 200 && v <= 800);
  const peaks = nums.length > 0 ? nums : [254, 400];

  for (const pos of peaks) {
    const amp = 0.4 + Math.random() * 0.8;
    const w = 15 + Math.random() * 25;
    addGaussian(data, pos, amp, w);
  }

  for (const pt of data) pt.y = clamp(pt.y, 0, 2.5);
  return data;
}

// ── XRD / Electron Diffraction ───────────────────────────────────────────────
/**
 * Intensity vs 2θ (degrees) 5–80°.
 */
export function generateXRD(keyPeaks: string[]): DataPoint[] {
  const n = 200;
  const data: DataPoint[] = Array.from({ length: n }, (_, i) => ({
    x: parseFloat((5 + (i / (n - 1)) * 75).toFixed(2)),
    y: 50 + Math.random() * 15, // noise baseline
  }));

  const nums = extractNumbers(keyPeaks).filter(v => v >= 5 && v <= 80);
  const peaks = nums.length > 0 ? nums : [28.4, 47.3, 56.2];

  for (const pos of peaks) {
    const amp = 1200 + Math.random() * 2000;
    const w = 0.3 + Math.random() * 0.5; // sharp XRD peaks
    addGaussian(data, pos, amp, w);
  }

  for (const pt of data) pt.y = clamp(pt.y, 0, 5000);
  return data;
}

// ── NMR ──────────────────────────────────────────────────────────────────────
/**
 * NMR: intensity vs chemical shift (ppm) 10 → 0 ppm (reversed x-axis).
 */
export function generateNMR(keyPeaks: string[]): DataPoint[] {
  const n = 200;
  const data: DataPoint[] = Array.from({ length: n }, (_, i) => ({
    x: parseFloat((10 - (i / (n - 1)) * 10).toFixed(3)),
    y: 0,
  }));

  const nums = extractNumbers(keyPeaks).filter(v => v >= 0 && v <= 12);
  const peaks = nums.length > 0 ? nums : [7.2, 3.7, 1.2];

  for (const pos of peaks) {
    const amp = 0.6 + Math.random() * 1.2;
    const w = 0.05 + Math.random() * 0.1;
    addGaussian(data, pos, amp, w);
  }

  // TMS reference at 0 ppm
  addGaussian(data, 0, 1.0, 0.03);

  for (const pt of data) pt.y = clamp(pt.y, 0, 4);
  return data;
}

// ── Raman ─────────────────────────────────────────────────────────────────────
/** Intensity vs Raman shift (cm⁻¹) 100–3500 */
export function generateRaman(keyPeaks: string[]): DataPoint[] {
  const n = 200;
  const data: DataPoint[] = Array.from({ length: n }, (_, i) => ({
    x: Math.round(100 + (i / (n - 1)) * 3400),
    y: 80 + Math.random() * 30,
  }));

  const nums = extractNumbers(keyPeaks).filter(v => v >= 100 && v <= 3500);
  const peaks = nums.length > 0 ? nums : [1000, 1600, 2950];

  for (const pos of peaks) {
    const amp = 800 + Math.random() * 1200;
    const w = 15 + Math.random() * 20;
    addGaussian(data, pos, amp, w);
  }

  for (const pt of data) pt.y = clamp(pt.y, 0, 4000);
  return data;
}

// ── TGA ──────────────────────────────────────────────────────────────────────
/** Weight % vs temperature (°C) */
export function generateTGA(keyPeaks: string[]): DataPoint[] {
  const n = 200;
  const temps = Array.from({ length: n }, (_, i) => Math.round(25 + (i / (n - 1)) * 975));
  const data: DataPoint[] = temps.map(x => ({ x, y: 100 }));

  // Parse decomposition temperatures from peaks
  const nums = extractNumbers(keyPeaks).filter(v => v >= 25 && v <= 1000);
  const decompTemps = nums.length > 0 ? nums : [300, 550];

  for (const dt of decompTemps) {
    // Sigmoid drop at each decomp temperature
    for (const pt of data) {
      const drop = 25 / (1 + Math.exp(-0.05 * (pt.x - dt)));
      pt.y -= drop;
    }
  }

  for (const pt of data) pt.y = clamp(pt.y, 0, 100);
  return data;
}

// ── DSC / DTA ────────────────────────────────────────────────────────────────
/** Heat flow (mW/mg) vs temperature (°C) */
export function generateDSC(keyPeaks: string[]): DataPoint[] {
  const n = 200;
  const data: DataPoint[] = Array.from({ length: n }, (_, i) => ({
    x: Math.round(25 + (i / (n - 1)) * 475),
    y: 0,
  }));

  const nums = extractNumbers(keyPeaks).filter(v => v >= 25 && v <= 500);
  const peaks = nums.length > 0 ? nums : [130, 280];

  for (let k = 0; k < peaks.length; k++) {
    const pos = peaks[k];
    const amp = k % 2 === 0 ? -1.5 - Math.random() : 0.8 + Math.random();
    addGaussian(data, pos, amp, 10 + Math.random() * 10);
  }

  for (const pt of data) pt.y = clamp(pt.y, -4, 4);
  return data;
}

// ── XPS ──────────────────────────────────────────────────────────────────────
/** Intensity vs Binding Energy (eV) */
export function generateXPS(keyPeaks: string[]): DataPoint[] {
  const n = 200;
  const data: DataPoint[] = Array.from({ length: n }, (_, i) => ({
    x: Math.round(1400 - (i / (n - 1)) * 1350),
    y: 200 + Math.random() * 50,
  }));

  const nums = extractNumbers(keyPeaks).filter(v => v >= 0 && v <= 1400);
  const peaks = nums.length > 0 ? nums : [285, 532, 103];

  for (const pos of peaks) {
    const amp = 2000 + Math.random() * 4000;
    const w = 1.5 + Math.random() * 2;
    addGaussian(data, pos, amp, w);
  }

  for (const pt of data) pt.y = clamp(pt.y, 0, 8000);
  return data;
}

// ── Mass Spectrometry ─────────────────────────────────────────────────────────
/** Relative intensity (%) vs m/z */
export function generateMS(keyPeaks: string[]): DataPoint[] {
  const nums = extractNumbers(keyPeaks).filter(v => v >= 1 && v <= 600);
  const mzValues = nums.length > 0 ? nums : [18, 44, 100, 120];
  const maxMZ = Math.max(...mzValues) + 30;

  const n = Math.max(100, maxMZ);
  const data: DataPoint[] = Array.from({ length: Math.min(n, 300) }, (_, i) => ({
    x: Math.round(1 + (i / (n - 1)) * maxMZ),
    y: 0,
  }));

  // Molecular ion peak (last/largest = 100%)
  const basePeak = mzValues[mzValues.length - 1];
  for (const pos of mzValues) {
    const amp = pos === basePeak ? 100 : 5 + Math.random() * 60;
    addGaussian(data, pos, amp, 0.8);
  }

  for (const pt of data) pt.y = clamp(pt.y, 0, 110);
  return data;
}

// ── DLS ──────────────────────────────────────────────────────────────────────
/** Intensity % vs diameter (nm) */
export function generateDLS(keyPeaks: string[]): DataPoint[] {
  const n = 100;
  const data: DataPoint[] = Array.from({ length: n }, (_, i) => ({
    x: Math.round(1 + (i / (n - 1)) * 999),
    y: 0,
  }));

  const nums = extractNumbers(keyPeaks).filter(v => v >= 1 && v <= 1000);
  const peaks = nums.length > 0 ? nums : [150];

  for (const pos of peaks) {
    const amp = 20 + Math.random() * 30;
    const w = 20 + Math.random() * 40;
    addGaussian(data, pos, amp, w);
  }

  for (const pt of data) pt.y = clamp(pt.y, 0, 100);
  return data;
}

// ── CV (Cyclic Voltammetry) ───────────────────────────────────────────────────
/** Current (μA) vs Potential (V) */
export function generateCV(keyPeaks: string[]): DataPoint[] {
  // Generate a typical CV curve: scan forward then backward
  const n = 200;
  const scanRange = 1.5;
  const data: DataPoint[] = [];

  // Forward scan (−scanRange → +scanRange)
  for (let i = 0; i < n; i++) {
    const E = -scanRange + (i / (n - 1)) * (2 * scanRange);
    let I = 2 * Math.sin(E * 1.5) * 5 + Math.random() * 2;
    data.push({ x: parseFloat(E.toFixed(3)), y: I });
  }

  // Extract peak potentials
  const nums = extractNumbers(keyPeaks).filter(v => v >= -3 && v <= 3);
  const peaks = nums.length > 0 ? nums : [0.3, -0.4];
  for (const pos of peaks) {
    for (const pt of data) {
      pt.y += 20 * Math.exp(-((pt.x - pos) ** 2) / (2 * 0.04 ** 2));
      pt.y -= 20 * Math.exp(-((pt.x - (pos - 0.15)) ** 2) / (2 * 0.04 ** 2));
    }
  }

  for (const pt of data) pt.y = clamp(pt.y, -50, 50);
  return data;
}

// ── BET (N₂ adsorption isotherm) ─────────────────────────────────────────────
/**
 * Generates a Type IV N₂ adsorption–desorption isotherm (IUPAC 2015).
 * X = relative pressure P/P₀ (0 → 1)
 * Y = volume adsorbed at STP (cm³/g)
 *
 * Curve shape:
 *   1. BET multilayer region  (0 → 0.35)  — BET equation: V = Vm·C·x / ((1−x)·(1+(C−1)·x))
 *   2. Mesopore condensation  (0.4 → 0.8) — steep rise (capillary condensation)
 *   3. Saturation plateau     (0.8 → 1.0) — near-flat
 * Desorption branch sits slightly above adsorption → hysteresis loop (H2 type).
 *
 * Vm (monolayer volume) and C (BET constant) are inferred from keyPeaks:
 *   - surface area value (m²/g) → Vm ≈ SA / 4.35
 *   - pore volume (cm³/g)
 *   - max adsorbed volume if stated
 */
/** Shared BET isotherm parameters derived from keyPeaks strings. */
function betParams(keyPeaks: string[]): { Vm: number; C: number; Vmax: number } {
  const nums = extractNumbers(keyPeaks);
  let Vm = 30;   // cm³/g monolayer volume
  let C  = 120;  // BET constant
  for (const n of nums) {
    if (n >= 0.1 && n <= 3)      { Vm = n * 450; break; }   // pore vol (cm³/g)
    if (n > 10   && n < 3000)    { Vm = n / 4.35; break; }  // surface area (m²/g)
    if (n >= 3000)               { Vm = n / 4.35; break; }
  }
  Vm = clamp(Vm, 15, 400);
  C  = clamp(C, 50, 300);
  return { Vm, C, Vmax: Vm * 10 };
}

/** BET adsorption branch: P/P₀ (0 → 1) vs V adsorbed (cm³/g). */
export function generateBET(keyPeaks: string[]): DataPoint[] {
  const { Vm, C, Vmax } = betParams(keyPeaks);
  const nPts = 80;
  const out: DataPoint[] = [];
  for (let i = 0; i <= nPts; i++) {
    const x = i / nPts;
    if (x < 1e-4) { out.push({ x: 0, y: 0 }); continue; }
    let V: number;
    if (x < 0.35) {
      V = (Vm * C * x) / ((1 - x) * (1 + (C - 1) * x));
    } else if (x < 0.85) {
      const Vlow = (Vm * C * 0.35) / (0.65 * (1 + (C - 1) * 0.35));
      const sigmoid = 1 / (1 + Math.exp(-18 * (x - 0.60)));
      V = Vlow + (Vmax - Vlow) * sigmoid;
    } else {
      V = Vmax * (0.92 + 0.08 * ((x - 0.85) / 0.15));
    }
    const noise = (Math.random() - 0.5) * Vm * 0.012;
    out.push({ x: parseFloat(x.toFixed(4)), y: parseFloat(Math.max(0, V + noise).toFixed(2)) });
  }
  return out;
}

/** BET desorption branch: P/P₀ (0 → 1) vs V adsorbed (cm³/g) — H2 hysteresis. */
export function generateBETDesorption(keyPeaks: string[]): DataPoint[] {
  const { Vm, C, Vmax } = betParams(keyPeaks);
  const nPts = 80;
  const out: DataPoint[] = [];
  for (let i = 0; i <= nPts; i++) {
    const x = i / nPts;
    if (x < 1e-4) { out.push({ x: 0, y: 0 }); continue; }
    let V: number;
    if (x < 0.35) {
      V = (Vm * C * x) / ((1 - x) * (1 + (C - 1) * x));
    } else if (x < 0.85) {
      const Vlow = (Vm * C * 0.35) / (0.65 * (1 + (C - 1) * 0.35));
      const sigmoid = 1 / (1 + Math.exp(-18 * (x - 0.60)));
      V = Vlow + (Vmax - Vlow) * sigmoid;
    } else {
      V = Vmax * (0.92 + 0.08 * ((x - 0.85) / 0.15));
    }
    // Desorption lies ABOVE adsorption in the hysteresis window (0.42 → 0.80)
    if (x >= 0.42 && x <= 0.82) {
      const hyst = Vmax * 0.11 * Math.sin(Math.PI * ((x - 0.42) / 0.40));
      V += hyst;
    }
    const noise = (Math.random() - 0.5) * Vm * 0.012;
    out.push({ x: parseFloat(x.toFixed(4)), y: parseFloat(Math.max(0, V + noise).toFixed(2)) });
  }
  return out;
}

// ── TGA (with DTG secondary) ──────────────────────────────────────────────────
/** Derivative TGA: %/°C vs temperature — peaks at max mass-loss rates. */
export function generateDTG(massCurve: DataPoint[]): DataPoint[] {
  const dtg: DataPoint[] = [];
  for (let i = 1; i < massCurve.length - 1; i++) {
    const dx = massCurve[i + 1].x - massCurve[i - 1].x;
    const dy = massCurve[i + 1].y - massCurve[i - 1].y;
    dtg.push({ x: massCurve[i].x, y: parseFloat((-dy / dx).toFixed(4)) });
  }
  return dtg;
}

// ── HPLC ──────────────────────────────────────────────────────────────────────
/** Absorbance (mAU) vs Retention Time (min) 0–15 min */
export function generateHPLC(keyPeaks: string[]): DataPoint[] {
  const n = 200;
  const data: DataPoint[] = Array.from({ length: n }, (_, i) => ({
    x: parseFloat((0 + (i / (n - 1)) * 15).toFixed(3)),
    y: parseFloat((Math.random() * 2).toFixed(2)), // baseline noise
  }));

  // Solvent front ~0.8–1.2 min
  addGaussian(data, 1.0, 15, 0.08);

  // Parse retention times from peaks
  const rtNums = extractNumbers(keyPeaks).filter(v => v > 0 && v <= 15);
  const peaks = rtNums.length > 0 ? rtNums : [5.2];

  for (const rt of peaks) {
    const amp = 200 + Math.random() * 400;
    const w = 0.08 + Math.random() * 0.12; // sharp HPLC peak
    addGaussian(data, rt, amp, w);
  }

  for (const pt of data) pt.y = clamp(pt.y, 0, 1000);
  return data;
}

// ── TOC (TC/TIC/TOC bar) ──────────────────────────────────────────────────────
/** Returns 3 bar points: x=0 TC, x=1 TIC, x=2 TOC */
export function generateTOC(keyPeaks: string[]): DataPoint[] {
  const nums = extractNumbers(keyPeaks).filter(v => v >= 0 && v <= 500);
  const tc  = nums.find(n => n > 0) ?? 10.2;
  const tic = parseFloat((tc * (0.02 + Math.random() * 0.05)).toFixed(2));
  const toc = parseFloat((tc - tic).toFixed(2));
  return [
    { x: 0, y: tc },
    { x: 1, y: tic },
    { x: 2, y: toc },
  ];
}

// ── pH Calibration ────────────────────────────────────────────────────────────
/** mV vs pH calibration curve (3-point: pH 4, 7, 10) — Nernst slope ≈ −59 mV/pH */
export function generatePHCalibration(keyPeaks: string[]): DataPoint[] {
  const buffers = [4.0, 7.0, 10.0];
  // Parse actual slope from peaks, default to ~98% of ideal
  const slopePercent = (() => {
    const nums = extractNumbers(keyPeaks).filter(v => v >= 80 && v <= 110);
    return nums[0] ?? 98.5;
  })();
  const slope = -(59.16 * slopePercent) / 100; // mV/pH
  const offset = 12 + (Math.random() - 0.5) * 6; // mV @ pH 7

  return buffers.map(ph => ({
    x: ph,
    y: parseFloat((offset + slope * (ph - 7)).toFixed(2)),
  }));
}

// ── pH Time Series ────────────────────────────────────────────────────────────
/** pH vs Time (min) — stable monitoring with slight drift */
export function generatePHTimeSeries(keyPeaks: string[]): DataPoint[] {
  const nums = extractNumbers(keyPeaks).filter(v => v >= 0 && v <= 14);
  const basePH = nums[0] ?? 7.01;
  const n = 30; // 30 min
  return Array.from({ length: n }, (_, i) => ({
    x: i,
    y: parseFloat((basePH + (Math.random() - 0.5) * 0.015).toFixed(3)),
  }));
}

// ── Rheology ──────────────────────────────────────────────────────────────────
/** Viscosity (Pa·s) vs Shear Rate (s⁻¹) — shear-thinning power law */
export function generateRheology(keyPeaks: string[]): DataPoint[] {
  const nums = extractNumbers(keyPeaks).filter(v => v > 0 && v <= 1e6);
  const eta0 = nums[0] ?? 10; // zero-shear viscosity Pa·s
  const n = 0.5; // power law index (shear thinning)
  const pts = 60;
  return Array.from({ length: pts }, (_, i) => {
    const gamma = Math.pow(10, -2 + (i / (pts - 1)) * 5); // 0.01 → 1000 s⁻¹
    const eta = eta0 * Math.pow(1 + gamma / 1.0, n - 1) + (Math.random() - 0.5) * eta0 * 0.02;
    return { x: parseFloat(gamma.toFixed(4)), y: parseFloat(Math.max(0, eta).toFixed(6)) };
  });
}

// ── Electrodeposition (i-t chronoamperometry) ─────────────────────────────────
/** Current (mA) vs Time (s) — exponential decay after nucleation spike */
export function generateElectrodeposition(keyPeaks: string[]): DataPoint[] {
  const nums = extractNumbers(keyPeaks).filter(v => v > 0 && v <= 10000);
  const tmax = nums.find(v => v > 10) ?? 300;
  const i0 = nums.find(v => v <= 10) ?? 8; // peak current mA
  const iSS = i0 * 0.06 + Math.random() * 0.5; // steady-state mA
  const n = 120;
  return Array.from({ length: n }, (_, k) => {
    const t = (k / (n - 1)) * tmax;
    // Cottrell-like decay: i = i0 * exp(-t/τ) + i_ss
    const tau = tmax / 8;
    const current = iSS + (i0 - iSS) * Math.exp(-t / tau) + (Math.random() - 0.5) * 0.1;
    return { x: parseFloat(t.toFixed(1)), y: parseFloat(Math.max(0, current).toFixed(3)) };
  });
}

// ── AAS Calibration Curve ─────────────────────────────────────────────────────
/** Absorbance vs Concentration (ppm) — linear range up to ~1 AU */
export function generateAAS(keyPeaks: string[]): DataPoint[] {
  const nums = extractNumbers(keyPeaks).filter(v => v > 0 && v <= 100);
  const maxConc = nums.find(v => v <= 20) ?? 10; // ppm
  const slope = 0.065 + Math.random() * 0.025; // AU/ppm
  const pts = 7;
  return Array.from({ length: pts }, (_, i) => {
    const conc = (i / (pts - 1)) * maxConc;
    const abs = slope * conc + (Math.random() - 0.5) * 0.005;
    return { x: parseFloat(conc.toFixed(3)), y: parseFloat(Math.max(0, abs).toFixed(4)) };
  });
}

// ── Generic / fallback ────────────────────────────────────────────────────────
export function generateGeneric(keyPeaks: string[], xLabel = "Parameter"): DataPoint[] {
  const n = 100;
  const data: DataPoint[] = Array.from({ length: n }, (_, i) => ({
    x: i,
    y: 10 + Math.random() * 20,
  }));

  const nums = extractNumbers(keyPeaks);
  const peaks = nums.slice(0, 5);
  for (const pos of peaks) {
    const scaledPos = (pos / (Math.max(...nums) || 100)) * 100;
    const amp = 30 + Math.random() * 40;
    addGaussian(data, scaledPos, amp, 5);
  }

  for (const pt of data) pt.y = clamp(pt.y, 0, 100);
  return data;
}

// ── Dispatcher ────────────────────────────────────────────────────────────────
export interface GraphSpec {
  data: DataPoint[];
  /** Optional second data series (e.g. BET desorption branch) */
  data2?: DataPoint[];
  /** Label for data2 legend */
  data2Label?: string;
  xLabel: string;
  yLabel: string;
  xUnit: string;
  yUnit: string;
  color: string;
  /** Colour for data2 series */
  color2?: string;
  /** Whether to display the x-axis in reverse (e.g. NMR, FTIR) */
  reverseX?: boolean;
}

export function getGraphSpec(abbr: string, keyPeaks: string[]): GraphSpec | null {
  const a = abbr.toUpperCase();

  if (a === "FTIR") return {
    data: generateFTIR(keyPeaks),
    xLabel: "Wavenumber", yLabel: "Transmittance",
    xUnit: "cm⁻¹", yUnit: "%",
    color: "#00d4ff", reverseX: true,
  };
  if (a === "UV-VIS" || a === "UV" || a.includes("UV")) return {
    data: generateUVVis(keyPeaks),
    xLabel: "Wavelength", yLabel: "Absorbance",
    xUnit: "nm", yUnit: "AU",
    color: "#a78bfa",
  };
  if (a === "XRD") return {
    data: generateXRD(keyPeaks),
    xLabel: "2θ", yLabel: "Intensity",
    xUnit: "°", yUnit: "a.u.",
    color: "#f97316",
  };
  if (a === "NMR" || a.includes("NMR")) return {
    data: generateNMR(keyPeaks),
    xLabel: "Chemical Shift", yLabel: "Intensity",
    xUnit: "ppm", yUnit: "a.u.",
    color: "#34d399", reverseX: true,
  };
  if (a === "RAMAN") return {
    data: generateRaman(keyPeaks),
    xLabel: "Raman Shift", yLabel: "Intensity",
    xUnit: "cm⁻¹", yUnit: "a.u.",
    color: "#fbbf24",
  };
  if (a === "DSC" || a === "DTA") return {
    data: generateDSC(keyPeaks),
    xLabel: "Temperature", yLabel: "Heat Flow",
    xUnit: "°C", yUnit: "mW/mg",
    color: "#f97316",
  };
  if (a === "XPS") return {
    data: generateXPS(keyPeaks),
    xLabel: "Binding Energy", yLabel: "Intensity",
    xUnit: "eV", yUnit: "a.u.",
    color: "#e879f9",
  };
  if (a === "MS" || a === "GC-MS") return {
    data: generateMS(keyPeaks),
    xLabel: "m/z", yLabel: "Relative Intensity",
    xUnit: "Da", yUnit: "%",
    color: "#38bdf8",
  };
  if (a === "DLS" || a === "PSA") return {
    data: generateDLS(keyPeaks),
    xLabel: "Diameter", yLabel: "Intensity",
    xUnit: "nm", yUnit: "%",
    color: "#86efac",
  };
  if (a === "CV") return {
    data: generateCV(keyPeaks),
    xLabel: "Potential", yLabel: "Current",
    xUnit: "V", yUnit: "μA",
    color: "#22d3ee",
  };
  if (a === "BET" || a.includes("BET")) return {
    data:   generateBET(keyPeaks),
    data2:  generateBETDesorption(keyPeaks),
    data2Label: "Desorption",
    xLabel: "Relative Pressure (P/P₀)", yLabel: "Volume Adsorbed at STP",
    xUnit: "", yUnit: "cm³/g",
    color:  "#60a5fa",
    color2: "#f87171",
  };
  if (a === "TGA") {
    const massCurve = generateTGA(keyPeaks);
    return {
      data: massCurve,
      data2: generateDTG(massCurve),
      data2Label: "DTG",
      xLabel: "Temperature", yLabel: "Mass",
      xUnit: "°C", yUnit: "%",
      color: "#ef4444",
      color2: "#fbbf24",
    };
  }
  if (a === "HPLC") return {
    data: generateHPLC(keyPeaks),
    xLabel: "Retention Time", yLabel: "Absorbance",
    xUnit: "min", yUnit: "mAU",
    color: "#06b6d4",
  };
  if (a === "TOC") return {
    data: generateTOC(keyPeaks),
    xLabel: "Fraction", yLabel: "Carbon",
    xUnit: "", yUnit: "ppm C",
    color: "#22c55e",
  };
  if (a === "PH" || a === "PH METER" || a === "PH-METER") return {
    data: generatePHCalibration(keyPeaks),
    data2: generatePHTimeSeries(keyPeaks),
    data2Label: "Stability",
    xLabel: "pH", yLabel: "mV",
    xUnit: "", yUnit: "mV",
    color: "#818cf8",
    color2: "#4ade80",
  };
  if (a === "AAS") return {
    data: generateAAS(keyPeaks),
    xLabel: "Concentration", yLabel: "Absorbance",
    xUnit: "ppm", yUnit: "AU",
    color: "#f97316",
  };
  if (a === "RHEOLOGY") return {
    data: generateRheology(keyPeaks),
    xLabel: "Shear Rate", yLabel: "Viscosity",
    xUnit: "s⁻¹", yUnit: "Pa·s",
    color: "#a78bfa",
  };
  if (a === "EC-DEP" || a.includes("EC-DEP") || a.includes("ELECTRODEP")) return {
    data: generateElectrodeposition(keyPeaks),
    xLabel: "Time", yLabel: "Current",
    xUnit: "s", yUnit: "mA",
    color: "#22d3ee",
  };
  // ED, ND, EPMA, SEM, TEM, AFM, OM, EDS, XRF, MÖSS → generic
  return {
    data: generateGeneric(keyPeaks),
    xLabel: "Parameter", yLabel: "Intensity",
    xUnit: "", yUnit: "a.u.",
    color: "#94a3b8",
  };
}
