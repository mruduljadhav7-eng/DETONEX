/**
 * Chemistry validation layer — fast rule-based checks that run BEFORE the AI.
 * These catch obvious dangerous combinations and out-of-range conditions,
 * augmenting the AI safety analysis with deterministic rules.
 */

export interface ValidationWarning {
  code: string;
  severity: "INFO" | "WARN" | "HIGH" | "CRITICAL";
  message: string;
  mitigation?: string;
}

export interface ValidationResult {
  passed: boolean;
  confidenceMultiplier: number;
  warnings: ValidationWarning[];
}

// ── Forbidden / High-Hazard Combinations ──────────────────────────────────────
// Each entry is [setOfIngredientKeywords, warning]
// Keywords are matched against lowercased chemical names and formulas

interface ForbiddenCombo {
  reagents: string[][];
  code: string;
  severity: ValidationWarning["severity"];
  message: string;
  mitigation: string;
  confidencePenalty: number;
}

const FORBIDDEN_COMBOS: ForbiddenCombo[] = [
  {
    reagents: [
      ["nitric acid", "hno3"],
      ["ethanol", "methanol", "acetone", "glycerol", "organic", "fuel", "glucose", "sucrose", "cellulose"],
    ],
    code: "NITRIC_ORGANIC_FUEL",
    severity: "CRITICAL",
    message: "Concentrated nitric acid mixed with organic fuels or solvents presents extreme fire and explosion risk (nitration or hypergolic ignition).",
    mitigation: "Use dilute nitric acid only. Perform nitrations in strict temperature control (<5°C) with a fume hood. Never mix concentrated HNO₃ with organic compounds without expert supervision.",
    confidencePenalty: 0.4,
  },
  {
    reagents: [
      ["hydrogen peroxide", "h2o2"],
      ["acetone", "acetic acid", "organic"],
    ],
    code: "H2O2_ORGANIC_PEROXIDE",
    severity: "CRITICAL",
    message: "Hydrogen peroxide with organic compounds (especially acetone) can form explosive organic peroxides (e.g. TATP precursor conditions).",
    mitigation: "Use low concentrations (<10% H₂O₂). Avoid contact with acetone or organic ketones. Dispose immediately after use.",
    confidencePenalty: 0.5,
  },
  {
    reagents: [
      ["bleach", "sodium hypochlorite", "naclo"],
      ["ammonia", "nh3", "ammonium"],
    ],
    code: "BLEACH_AMMONIA",
    severity: "HIGH",
    message: "Bleach and ammonia react to form toxic chloramine gases (NH₂Cl, NHCl₂). Extremely hazardous in enclosed spaces.",
    mitigation: "Never mix bleach with ammonia or ammonium salts. Ensure adequate ventilation. Use respirator.",
    confidencePenalty: 0.3,
  },
  {
    reagents: [
      ["bleach", "sodium hypochlorite", "naclo"],
      ["hydrochloric acid", "hcl", "muriatic acid"],
    ],
    code: "BLEACH_ACID",
    severity: "HIGH",
    message: "Bleach and acid produce toxic chlorine gas (Cl₂) — a chemical warfare agent at high concentrations.",
    mitigation: "Never acidify bleach. Keep acids and hypochlorites separate. Fume hood and gas mask required.",
    confidencePenalty: 0.3,
  },
  {
    reagents: [
      ["potassium permanganate", "kmno4"],
      ["sulfuric acid", "h2so4"],
      ["glycerol", "glycerin", "ethanol", "organic"],
    ],
    code: "PERMANGANATE_ACID_ORGANIC",
    severity: "HIGH",
    message: "Potassium permanganate with concentrated sulfuric acid and organic compounds is a well-known fire starter — extremely exothermic and ignition risk.",
    mitigation: "Work at very small scale. Use dilute H₂SO₄. Have fire suppression ready. Do not use near flammables.",
    confidencePenalty: 0.35,
  },
  {
    reagents: [
      ["sodium", "na(s)", "sodium metal"],
      ["water", "h2o", "moisture"],
    ],
    code: "ALKALI_METAL_WATER",
    severity: "HIGH",
    message: "Sodium metal reacts violently with water, generating hydrogen gas and heat — fire and explosion risk.",
    mitigation: "Add sodium to dry solvents only (anhydrous THF, diethyl ether). Keep water away. Use dry ice bath for exotherm control.",
    confidencePenalty: 0.25,
  },
  {
    reagents: [
      ["potassium", "k(s)", "potassium metal"],
      ["water", "h2o", "moisture"],
    ],
    code: "ALKALI_METAL_WATER",
    severity: "CRITICAL",
    message: "Potassium metal reacts explosively with water or moisture, igniting hydrogen gas.",
    mitigation: "Store under mineral oil. Use only in anhydrous conditions. Never touch with bare hands.",
    confidencePenalty: 0.5,
  },
  {
    reagents: [
      ["chloroform", "chcl3"],
      ["acetone"],
    ],
    code: "CHLOROFORM_ACETONE",
    severity: "WARN",
    message: "Chloroform and acetone can react in the presence of a base to form dichlorocarbene — toxic and reactive intermediate.",
    mitigation: "Avoid mixing chloroform and acetone when base is present. If cleaning glassware, rinse with water first.",
    confidencePenalty: 0.1,
  },
  {
    reagents: [
      ["nitric acid", "hno3"],
      ["hydrochloric acid", "hcl"],
    ],
    code: "AQUA_REGIA",
    severity: "HIGH",
    message: "Mixing nitric and hydrochloric acids forms aqua regia — releases toxic NOₓ and Cl₂ gases; dissolves most metals including platinum-group.",
    mitigation: "Use only in fume hood. Prepare fresh when needed. Never store in closed containers. Dispose of excess carefully with base.",
    confidencePenalty: 0.2,
  },
];

// ── Temperature Validation ────────────────────────────────────────────────────

const TEMPERATURE_LIMITS = {
  absoluteMin: -200,
  absoluteMax: 800,
  suspiciousHigh: 350,
  suspiciousLow: -100,
};

// ── Time Validation ───────────────────────────────────────────────────────────

const TIME_LIMITS_H = {
  absoluteMin: 0,
  absoluteMax: 720,
  suspiciousHigh: 168,
};

// ── Main Validation Function ──────────────────────────────────────────────────

export function validateReaction(params: {
  chemicals: Array<{ name: string; formula: string }>;
  temperature?: number;
  duration?: number;
}): ValidationResult {
  const warnings: ValidationWarning[] = [];
  let confidenceMultiplier = 1.0;

  const lowerNames = params.chemicals
    .flatMap(c => [c.name.toLowerCase(), c.formula.toLowerCase()]);

  // Check forbidden combos
  for (const combo of FORBIDDEN_COMBOS) {
    const allGroupsMatched = combo.reagents.every(group =>
      group.some(keyword => lowerNames.some(n => n.includes(keyword)))
    );

    if (allGroupsMatched) {
      warnings.push({
        code: combo.code,
        severity: combo.severity,
        message: combo.message,
        mitigation: combo.mitigation,
      });
      confidenceMultiplier *= (1 - combo.confidencePenalty);
    }
  }

  // Temperature checks
  if (params.temperature !== undefined) {
    const t = params.temperature;
    if (t < TEMPERATURE_LIMITS.absoluteMin || t > TEMPERATURE_LIMITS.absoluteMax) {
      warnings.push({
        code: "TEMPERATURE_OUT_OF_RANGE",
        severity: "HIGH",
        message: `Temperature ${t}°C is outside physically plausible lab range (${TEMPERATURE_LIMITS.absoluteMin}–${TEMPERATURE_LIMITS.absoluteMax}°C).`,
        mitigation: "Verify temperature setting. Extreme values may require specialist equipment.",
      });
      confidenceMultiplier *= 0.3;
    } else if (t > TEMPERATURE_LIMITS.suspiciousHigh) {
      warnings.push({
        code: "TEMPERATURE_VERY_HIGH",
        severity: "WARN",
        message: `Temperature ${t}°C is very high. Verify reagent stability and equipment pressure ratings.`,
        mitigation: "Use autoclave or pressure reactor rated for this temperature. Check boiling points of all solvents.",
      });
      confidenceMultiplier *= 0.85;
    } else if (t < TEMPERATURE_LIMITS.suspiciousLow) {
      warnings.push({
        code: "TEMPERATURE_VERY_LOW",
        severity: "INFO",
        message: `Temperature ${t}°C requires cryogenic cooling. Ensure appropriate coolant (e.g. dry ice/acetone or liquid N₂).`,
        mitigation: "Use appropriate cryogenic bath. Check all reagent viscosities at low temperature.",
      });
    }
  }

  // Duration checks
  if (params.duration !== undefined) {
    const d = params.duration;
    if (d < 0 || d > TIME_LIMITS_H.absoluteMax) {
      warnings.push({
        code: "DURATION_OUT_OF_RANGE",
        severity: "WARN",
        message: `Reaction duration of ${d}h (${Math.round(d / 24)} days) is unusually long. Verify this is intentional.`,
        mitigation: "Consider splitting into multiple stages. Check for solvent evaporation and reagent degradation over long periods.",
      });
      confidenceMultiplier *= 0.8;
    } else if (d > TIME_LIMITS_H.suspiciousHigh) {
      warnings.push({
        code: "DURATION_VERY_LONG",
        severity: "INFO",
        message: `Reaction duration ${d}h (${Math.round(d / 24)} days) is very long for a typical bench-top synthesis.`,
        mitigation: "Ensure sealed conditions to prevent solvent loss. Consider periodic TLC/analysis to track progress.",
      });
    }
  }

  const criticalOrHigh = warnings.filter(w => w.severity === "CRITICAL" || w.severity === "HIGH");

  return {
    passed: criticalOrHigh.length === 0,
    confidenceMultiplier: Math.max(0.05, confidenceMultiplier),
    warnings,
  };
}

/**
 * Format validation warnings into an array of plain strings suitable for
 * the AI system prompt (to bias the AI toward cautious outputs).
 */
export function formatWarningsForPrompt(result: ValidationResult): string {
  if (result.warnings.length === 0) return "";
  const lines = result.warnings.map(w =>
    `[${w.severity}] ${w.code}: ${w.message}${w.mitigation ? ` Mitigation: ${w.mitigation}` : ""}`
  );
  return `\n\nPRE-FLIGHT CHEMISTRY SAFETY CHECKS (validated by the MJ Labs rule engine):\n${lines.join("\n")}\nAI confidence multiplier: ${(result.confidenceMultiplier * 100).toFixed(0)}%`;
}
