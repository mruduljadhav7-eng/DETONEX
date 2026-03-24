/**
 * NMR data model — used by the NMR panel and generator.
 * Supports any nucleus, multiple species (primary + side products),
 * per-peak integration, multiplicity, and color-linked chips.
 */

export type NmrNucleus = '1H' | '13C' | '19F' | '31P';

export interface NmrPeak {
  /** Chemical shift in ppm (x-axis position) */
  shift: number;
  /** Relative intensity (arbitrary units), set by integration or default */
  intensity: number;
  /** Multiplicity: s, d, t, q, m, br s, dd, dt, etc. */
  multiplicity?: string;
  /** Number of equivalent nuclei, e.g. 3 for CH₃ */
  integration?: number;
  /** Human-readable assignment, e.g. "CH₃ of ethanol" */
  assignment?: string;
  /** Which species this peak belongs to */
  speciesId: string;
}

export interface NmrSpecies {
  /** Unique id used as dataKey in chart */
  id: string;
  /** Display name, e.g. "Ethanol", "Acetaldehyde" */
  name: string;
  /** Primary compound vs side product / impurity */
  role: 'primary' | 'secondary';
  /** Hex colour for chart line and chips */
  color: string;
}

export interface NmrSpectrum {
  nucleus: NmrNucleus;
  species: NmrSpecies[];
  peaks: NmrPeak[];
  /** [max, min] ppm — reversed (high ppm on left per NMR convention) */
  xRange?: [number, number];
  /** Short notes for teaching caption */
  notes?: string[];
}

export interface NmrResult {
  spectra: NmrSpectrum[];
  /** Deuterated solvent, e.g. "CDCl₃" */
  solvent?: string;
  /** e.g. 400 */
  fieldStrengthMHz?: number;
}

/** Default color palette for NMR species */
export const NMR_SPECIES_COLORS = [
  '#34d399', // primary — emerald
  '#60a5fa', // blue
  '#f87171', // red
  '#fbbf24', // amber
  '#a78bfa', // violet
  '#fb923c', // orange
  '#4ade80', // green
];

/** Default x-axis range per nucleus [max, min] */
export const NMR_DEFAULT_RANGES: Record<NmrNucleus, [number, number]> = {
  '1H':  [12,  0],
  '13C': [220, 0],
  '19F': [0, -250],
  '31P': [50, -50],
};

/** Short multiplicity names for display */
export const MULTIPLICITY_LABELS: Record<string, string> = {
  s: 'singlet', d: 'doublet', t: 'triplet', q: 'quartet',
  m: 'multiplet', br: 'broad', 'br s': 'broad singlet',
  dd: 'doublet of doublets', dt: 'doublet of triplets',
  td: 'triplet of doublets', dq: 'doublet of quartets',
};
