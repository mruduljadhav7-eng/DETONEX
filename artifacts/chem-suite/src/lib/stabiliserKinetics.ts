export type KineticsConfidence = "high" | "medium" | "low";

export interface StabiliserKinetics {
  ea: number;
  lnA: number;
  confidence: KineticsConfidence;
}

// Full client-side kinetics mirror (matches ageing.py STABILISER_KINETICS)
// confidence: "high" = STANAG / validated literature; "medium" = open literature fit;
//             "low"  = estimated / structure analogy
export const CLIENT_STAB_KINETICS: Record<string, StabiliserKinetics> = {
  "dpa":                       { ea: 95_000,  lnA: Math.log(2.5e8), confidence: "high"   },
  "ec":                        { ea: 102_000, lnA: Math.log(8.0e8), confidence: "high"   },
  "akardite ii":               { ea: 108_000, lnA: Math.log(5.0e9), confidence: "high"   },
  "methyl centralite":         { ea: 100_000, lnA: Math.log(6.5e8), confidence: "high"   },
  "resorcinol":                { ea: 88_000,  lnA: Math.log(5.0e7), confidence: "medium" },
  "2-nitrodiphenylamine":      { ea: 98_000,  lnA: Math.log(4.0e8), confidence: "high"   },
  "4-nitrodiphenylamine":      { ea: 96_000,  lnA: Math.log(4.5e8), confidence: "medium" },
  "4-ndpa":                    { ea: 96_000,  lnA: Math.log(4.5e8), confidence: "medium" },
  "ndpa":                      { ea: 92_000,  lnA: Math.log(1.8e8), confidence: "medium" },
  "n-nitrosodiphenylamine":    { ea: 92_000,  lnA: Math.log(1.8e8), confidence: "medium" },
  "mna":                       { ea: 88_000,  lnA: Math.log(8.0e7), confidence: "medium" },
  "n-methyl-p-nitroaniline":   { ea: 88_000,  lnA: Math.log(8.0e7), confidence: "medium" },
  "pbn":                       { ea: 82_000,  lnA: Math.log(2.0e7), confidence: "low"    },
  "phenyl-beta-naphthylamine": { ea: 82_000,  lnA: Math.log(2.0e7), confidence: "low"    },
  "dpg":                       { ea: 85_000,  lnA: Math.log(3.5e7), confidence: "low"    },
  "diphenylguanidine":         { ea: 85_000,  lnA: Math.log(3.5e7), confidence: "low"    },
  "phenothiazine":             { ea: 80_000,  lnA: Math.log(1.5e7), confidence: "low"    },
};

export const CONFIDENCE_LABEL: Record<KineticsConfidence, string> = {
  high:   "High — STANAG / validated literature",
  medium: "Medium — open literature fit",
  low:    "Low — estimated / extrapolated",
};

export const CONFIDENCE_BADGE_CLS: Record<KineticsConfidence, string> = {
  high:   "bg-emerald-500/10 border-emerald-500/25 text-emerald-700 dark:text-emerald-400",
  medium: "bg-amber-500/10  border-amber-500/25  text-amber-700  dark:text-amber-400",
  low:    "bg-rose-500/10   border-rose-500/25   text-rose-700   dark:text-rose-400",
};

/**
 * Resolve kinetics from a stabiliser display name returned by the backend.
 * Returns null for blend names (starts with "Blend:") so they never
 * accidentally match a single-species entry by substring.
 */
export function resolveKinetics(stabName: string | null | undefined): StabiliserKinetics | null {
  if (!stabName) return null;
  const lower = stabName.toLowerCase();
  if (lower.startsWith("blend:")) return null;
  for (const [key, kin] of Object.entries(CLIENT_STAB_KINETICS)) {
    if (lower.includes(key)) return kin;
  }
  return null;
}
