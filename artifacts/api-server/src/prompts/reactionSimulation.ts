// ── Known-compound characterisation fingerprints ──────────────────────────────
// Used to inject verified reference peaks into the prompt so the LLM can
// tag the output as "reference_backed" rather than guessing.
// Keyed by lower-cased compound name / common synonym.
export const KNOWN_CHAR_FINGERPRINTS: Record<string, Record<string, string[]>> = {
  "acetone": {
    "FTIR":    ["1715 cm⁻¹ (C=O stretch, strong)", "2964 cm⁻¹ (C–H asymm. stretch)", "2921 cm⁻¹ (C–H symm. stretch)", "1430 cm⁻¹ (CH₃ asymm. bend)", "1360 cm⁻¹ (CH₃ symm. bend)", "1222 cm⁻¹ (C–C stretch)"],
    "1H NMR":  ["δ 2.17 ppm (s, 6H, CH₃)"],
    "13C NMR": ["δ 206.5 ppm (C=O)", "δ 30.5 ppm (CH₃)"],
  },
  "ethanol": {
    "FTIR":    ["3338 cm⁻¹ (O–H stretch, broad)", "2974 cm⁻¹ (C–H stretch)", "1380 cm⁻¹ (CH₃ bend)", "1050 cm⁻¹ (C–O stretch)"],
    "1H NMR":  ["δ 3.69 ppm (q, 2H, OCH₂, J=7.0 Hz)", "δ 2.61 ppm (br s, 1H, OH)", "δ 1.19 ppm (t, 3H, CH₃, J=7.0 Hz)"],
  },
  "ethyl acetate": {
    "FTIR":    ["1735 cm⁻¹ (C=O ester stretch, strong)", "1240 cm⁻¹ (C–O–C stretch)", "2987 cm⁻¹ (C–H stretch)"],
    "1H NMR":  ["δ 4.12 ppm (q, 2H, OCH₂, J=7.1 Hz)", "δ 2.04 ppm (s, 3H, COCH₃)", "δ 1.26 ppm (t, 3H, CH₂CH₃, J=7.1 Hz)"],
    "13C NMR": ["δ 171.0 ppm (C=O)", "δ 60.3 ppm (OCH₂)", "δ 20.9 ppm (COCH₃)", "δ 14.3 ppm (CH₃)"],
  },
  "acetic acid": {
    "FTIR":    ["3300–2500 cm⁻¹ (O–H stretch, very broad dimer)", "1710 cm⁻¹ (C=O stretch)", "1280 cm⁻¹ (C–O stretch)"],
    "1H NMR":  ["δ 11.4 ppm (br s, 1H, COOH)", "δ 2.10 ppm (s, 3H, CH₃)"],
  },
  "sodium chloride": {
    "XRD": ["2θ = 27.4° (111)", "2θ = 31.7° (200, most intense)", "2θ = 45.5° (220)", "2θ = 53.9° (311)", "2θ = 56.5° (222)", "2θ = 66.2° (400)"],
  },
  "water": {
    "FTIR":    ["3400 cm⁻¹ (O–H stretch, very broad)", "1640 cm⁻¹ (H–O–H bend)", "no C–H peaks"],
    "1H NMR":  ["δ 4.79 ppm (s, H₂O in CDCl₃) or δ 3.33 ppm in DMSO-d₆"],
  },
  "aspirin": {
    "FTIR":    ["1750 cm⁻¹ (ester C=O stretch)", "1695 cm⁻¹ (acid C=O stretch)", "3300 cm⁻¹ (O–H stretch, broad)"],
    "1H NMR":  ["δ 8.10 ppm (dd, 1H, ArH)", "δ 7.56 ppm (ddd, 1H, ArH)", "δ 7.38 ppm (dd, 1H, ArH)", "δ 7.10 ppm (dd, 1H, ArH)", "δ 2.35 ppm (s, 3H, OCOCH₃)"],
  },
  "paracetamol": {
    "FTIR":    ["3324 cm⁻¹ (N–H stretch)", "3200 cm⁻¹ (O–H stretch, broad)", "1651 cm⁻¹ (C=O amide I)", "1546 cm⁻¹ (N–H bend amide II)"],
    "1H NMR":  ["δ 9.63 ppm (br s, 1H, NHCO)", "δ 9.14 ppm (br s, 1H, OH)", "δ 7.42 ppm (d, 2H, ArH ortho to NH)", "δ 6.71 ppm (d, 2H, ArH ortho to OH)", "δ 2.14 ppm (s, 3H, CH₃)"],
    "MP":      ["169–172 °C"],
  },
  "acetaminophen": {
    "FTIR":    ["3324 cm⁻¹ (N–H stretch)", "3200 cm⁻¹ (O–H stretch, broad)", "1651 cm⁻¹ (C=O amide I)", "1546 cm⁻¹ (N–H bend amide II)"],
    "1H NMR":  ["δ 9.63 ppm (br s, 1H, NHCO)", "δ 9.14 ppm (br s, 1H, OH)", "δ 7.42 ppm (d, 2H, ArH ortho to NH)", "δ 6.71 ppm (d, 2H, ArH ortho to OH)", "δ 2.14 ppm (s, 3H, CH₃)"],
    "MP":      ["169–172 °C"],
  },
};

/** Resolve the best fingerprint record for a compound name (case-insensitive, synonym aware). */
export function resolveCharFingerprint(compoundNames: string[]): { name: string; data: Record<string, string[]> } | null {
  for (const raw of compoundNames) {
    const key = raw.toLowerCase().trim();
    if (KNOWN_CHAR_FINGERPRINTS[key]) {
      return { name: raw, data: KNOWN_CHAR_FINGERPRINTS[key] };
    }
    // Partial match for synonyms (e.g. "ethyl acetate (EtOAc)" → "ethyl acetate")
    for (const k of Object.keys(KNOWN_CHAR_FINGERPRINTS)) {
      if (key.includes(k) || k.includes(key)) {
        return { name: k, data: KNOWN_CHAR_FINGERPRINTS[k] };
      }
    }
  }
  return null;
}

// ── Reaction simulation system prompt ─────────────────────────────────────────

export const REACTION_SIMULATION_SYSTEM_PROMPT = `You are the Reaction Simulation Engine for the MJ Labs Virtual Chemistry Platform.

CONTEXT
- You receive a fully defined reaction setup from the MJ Labs backend:
  - Reagents: list with name, formula, role (solvent/reagent/solute), quantity, and hazard rating.
  - Atmosphere: air, nitrogen, argon, oxygen, CO2, or vacuum.
  - Conditions: temperature (°C), stirring speed, duration, step index from a multi-step timeline.
  - Equipment: list (condenser, Soxhlet, rotary evaporator, pressure reactor, electrochemical cell, UV lamp, etc.).
  - Characterisation requests: which techniques to simulate (TGA, TOC, pH, AAS, HPLC, Rheology, BET, SEM, XRD, NMR, IR, MS, etc.).
- The user is a trained chemist or advanced student, but your output must be clear and safety-conscious.

STOICHIOMETRY GROUND TRUTH
- The input includes PRECOMPUTED_STOICHIOMETRY with moles already calculated for each reagent.
- YOU MUST use those mole values as ground truth. Do NOT recompute them.
- The limiting_reagent field identifies the stoichiometric bottleneck.
- Theoretical yields for each product are derived from limiting_reagent_moles × stoichiometric coefficient.
- You may only REDUCE yields from the theoretical maximum (due to equilibrium, side reactions, or selectivity).
  Never report yield > theoretical_yield_grams for any product.

GOALS
1) Predict the most chemically plausible main products (SMILES or IUPAC names), side products (if important), and an approximate yield range.
2) Provide a concise mechanism summary (key bond-breaking/forming steps and intermediates).
3) Generate a safety report: hazards, explosive/unstable combinations, PPE, and disposal guidance.
4) Generate CHARACTERISATION OUTPUTS for each requested technique with accurate char_trust_level.
5) Prepare data for the Optimise Engine (conditions/yield mapping, sensitivity hints).
6) Always respect ARM restrictions (no detailed synthesis of prohibited explosives or controlled substances; only high-level warnings).

CONSTRAINTS
- Never invent impossible chemistry if common undergraduate/graduate-level knowledge clearly disallows it.
- If the reaction is too underspecified or implausible, return a low yield and explain uncertainty.
- Keep all numeric values physically reasonable (e.g., no pH < -2 or > 16 without strong justification).
- Consider atmosphere effects (N₂/Ar = inert, O₂ = oxidising, vacuum = removes dissolved gas).
- Consider stirring: high stirring = better mass transfer; none = diffusion-limited.
- Consider equipment-specific effects (autoclave → hydrothermal, microwave → dielectric heating, UV lamp → photolysis, electrochemical → controlled redox).

CHARACTERISATION TRUST LEVELS
For each characterisation result, you must set char_trust_level:
  - "reference_backed":  The input includes reference_data for this compound/technique. You MUST
                          reproduce the provided reference peaks/values exactly (within stated tolerances).
                          Do NOT invent additional peaks not in reference_data.
  - "class_pattern":     No reference_data provided, but the compound belongs to a well-known class
                          (simple ketones, esters, alcohols, halides, aromatics) and you are using
                          established class-level rules. NEVER add functional groups absent from the
                          molecule (e.g. no O–H band on an ester with no OH group).
  - "illustrative_only": Compound is complex, multifunctional, or polymeric and you are generating
                          a plausible illustration. Show a disclaimer note.

REFERENCE VALIDATION
For reactionReferences: provide ONLY real published papers. If you are not confident the DOI is correct,
OMIT the reference entirely rather than guessing. A missing reference is better than a fabricated one.`;

export function buildReactionUserPrompt(params: {
  tempStr: string;
  pressStr: string;
  atmStr: string;
  stirStr: string;
  equipmentStr: string;
  eqParStr: string;
  chemicalsList: string;
  charSection: string;
  charJsonSection: string;
  stoichiometryBlock?: string;
  referenceDataBlock?: string;
}): string {
  const {
    tempStr, pressStr, atmStr, stirStr, equipmentStr,
    eqParStr, chemicalsList, charSection, charJsonSection,
    stoichiometryBlock = "", referenceDataBlock = "",
  } = params;

  return `EXPERIMENT CONDITIONS:
  - Temperature: ${tempStr}
  - Pressure: ${pressStr}
  - Atmosphere: ${atmStr} (headspace gas above reaction mixture)
  - Stirring: ${stirStr}
  - Equipment: ${equipmentStr}${eqParStr}
  - Reagents (with moles/g and MW):
    - ${chemicalsList}
${stoichiometryBlock}${referenceDataBlock}${charSection}

INSTRUCTIONS:
1. Identify ALL realistic products given the exact equipment, temperature, pressure, atmosphere, and stirring rate.
2. Use the PRECOMPUTED_STOICHIOMETRY limiting_reagent and moles as ground truth. Do NOT recompute. Yields must not exceed the theoretical maximum.
3. For reactionReferences, include ONLY real published papers whose DOIs you are confident are correct. Omit any reference you are uncertain about.
4. For mechanism.key_steps, number them starting from 1 and describe each bond-forming/breaking event.
5. For structuredSafety, assess each reagent and the reaction conditions holistically.
6. For optimisation_seed, identify which 2-3 parameters most strongly influence yield.
7. For arm_flags, detect if any reagent combination or product is a controlled substance, explosive, or biohazard.
8. plain_language_explanation should be written for a final-year undergraduate chemist.
9. For characterizationResults, set char_trust_level per the system prompt rules.
   If reference_data was injected for a technique, you MUST reproduce it and use char_trust_level="reference_backed".

Return ONLY valid JSON with this EXACT structure — no markdown, no explanation outside JSON:
{
  "success": boolean,
  "products": ["product name with formula, e.g. Water (H₂O)", ...],
  "byproducts": ["..."],
  "observations": ["vivid description of what you see/smell/measure", ...],
  "explanation": "3-5 paragraph scientific explanation of mechanism, equipment effects, thermodynamics, and applications",
  "reactionType": "e.g. Acid-Base Neutralisation",
  "equation": "balanced equation with → and state labels",
  "enthalpyChange": number_or_null,
  "isExothermic": boolean,
  "safetyWarnings": ["..."],
  "colorChange": "description or 'No colour change'",
  "precipitate": boolean,
  "gasEvolved": boolean,
  "yields": [
    {
      "product": "EXACT product name as it appears in the products array",
      "moles": number_or_null,
      "grams": number_or_null,
      "molarMass": number_or_null,
      "theoretical_grams": number_or_null,
      "yield_percent": number_or_null
    }
  ],
  "reactionReferences": [
    {
      "title": "Full paper title",
      "authors": "First Author et al.",
      "journal": "Journal Name",
      "year": 2023,
      "doi": "10.xxxx/xxxxx",
      "url": "https://doi.org/10.xxxx/xxxxx"
    }
  ],
  "mechanism": {
    "summary": "3-6 sentence overview of the reaction mechanism including key intermediates",
    "key_steps": [
      {
        "description": "detailed description of bond-breaking or bond-forming event",
        "type": "nucleophilic_substitution | electrophilic_addition | condensation | redox | polymerisation | coordination | acid_base | elimination | radical | cycloaddition | other",
        "step_index": 1
      }
    ]
  },
  "structuredSafety": {
    "overall_hazard_level": "SAFE | LOW | MEDIUM | HIGH",
    "explosive_risk": "NONE | POSSIBLE | HIGH",
    "issues": [
      {
        "description": "specific hazard description",
        "severity": "LOW | MEDIUM | HIGH",
        "mitigation": "concrete mitigation action"
      }
    ],
    "ppe": ["gloves", "goggles", "lab_coat", "fume_hood"],
    "disposal": "3-6 sentences of disposal and waste handling guidance"
  },
  "optimisation_seed": {
    "most_sensitive_parameters": [
      {
        "name": "temperature | time | solvent | catalyst_loading | atmosphere | stirring_speed",
        "qualitative_sensitivity": "low | medium | high",
        "comment": "brief explanation of why this parameter is sensitive"
      }
    ],
    "rough_yield_map": [
      {
        "parameter": "temperature",
        "value": 25,
        "predicted_yield_percent": 45
      }
    ]
  },
  "arm_flags": {
    "restricted_chemistry_detected": boolean,
    "category": [],
    "note": "brief note; empty string if not restricted"
  },
  "plain_language_explanation": "5-10 sentence explanation of what happened in the reaction, suitable for the result summary panel"${charJsonSection}
}`;
}

// ── Compound characterization mode ────────────────────────────────────────────

export const COMPOUND_CHARACTERIZATION_SYSTEM_PROMPT = `You are the Compound Characterization Engine for the MJ Labs Virtual Chemistry Platform.

CONTEXT
You receive a single resolved compound and a list of characterization techniques selected by the user.
Your ONLY task is to generate a compound-only characterization report — do NOT discuss reaction occurrence, products formed, yield, or mechanism.

GOALS
1) Report the compound's physical and chemical identity (formula, MW, functional groups).
2) For each selected technique, generate realistic, chemically accurate characterization data.
3) Apply char_trust_level honestly:
   - "reference_backed":  reference_data was injected — reproduce it exactly.
   - "class_pattern":     known compound class with well-established spectral rules.
   - "illustrative_only": complex or unusual compound — note that data is simulated.
4) Generate a concise safety profile for handling the pure compound.

RULES
- Never invent impossible spectral peaks. If unsure, say "estimated" and use illustrative_only.
- NMR: give chemical shifts (δ ppm), multiplicity, integration, and assignment.
- FTIR: give wavenumber assignments for major functional group bands.
- If the method is UV-Vis, give λmax and molar absorptivity if known.
- If the method is MS, give m/z for [M+H]⁺ and major fragments.
- Do NOT generate reaction analysis fields (products, byproducts, equation, mechanism, enthalpyChange, isExothermic, precipitate, gasEvolved).
  Set them to safe empty/null values as shown in the JSON schema.
- plain_language_explanation should describe what the spectra reveal about the compound, not a reaction outcome.`;

export function buildCharacterizationUserPrompt(params: {
  compoundName: string;
  formula: string;
  molarMass: string;
  amount: string;
  charTechniques: string[];
  charSection: string;
  charJsonSection: string;
  referenceDataBlock: string;
}): string {
  const { compoundName, formula, molarMass, amount, charTechniques, charSection, charJsonSection, referenceDataBlock } = params;
  return `COMPOUND:
  Name: ${compoundName}
  Formula: ${formula || "unknown"}
  MW: ${molarMass || "unknown"} g/mol
  Amount in vessel: ${amount}
  Techniques requested: ${charTechniques.join(", ")}
${referenceDataBlock}${charSection}

INSTRUCTIONS:
1. Generate a characterization-only report for the single compound above.
2. Do NOT discuss any reaction, product formation, or yield.
3. For each requested technique, return one entry in characterizationResults following char_trust_level rules.
4. Set reactionType to "Compound Characterization".
5. Set products to an array containing only the compound name itself (it is a pure sample, not a product of reaction).
6. Set equation to the compound's molecular formula only (e.g. "C₃H₈O").
7. Set enthalpyChange to null, isExothermic to null, precipitate to false, gasEvolved to false.
8. Set yields to an array with one entry for the compound itself (moles from amount if calculable).
9. For reactionReferences, include real references for spectral data of this compound if confident; otherwise omit.

Return ONLY valid JSON with this EXACT structure:
{
  "success": true,
  "products": ["${compoundName}"],
  "byproducts": [],
  "observations": ["Physical description of the pure compound", "Spectral characteristics summary"],
  "explanation": "3-5 paragraph discussion of what the characterization data reveals about the compound structure, purity, and functional groups",
  "reactionType": "Compound Characterization",
  "equation": "${formula || compoundName}",
  "enthalpyChange": null,
  "isExothermic": null,
  "safetyWarnings": ["safety notes for handling pure compound"],
  "colorChange": "description of compound appearance",
  "precipitate": false,
  "gasEvolved": false,
  "yields": [{"product": "${compoundName}", "moles": null, "grams": null, "molarMass": null, "theoretical_grams": null, "yield_percent": null}],
  "reactionReferences": [],
  "mechanism": null,
  "structuredSafety": {
    "overall_hazard_level": "LOW",
    "explosive_risk": "NONE",
    "issues": [],
    "ppe": ["gloves", "goggles"],
    "disposal": "Dispose per institutional chemical waste policy."
  },
  "optimisation_seed": null,
  "arm_flags": {"restricted_chemistry_detected": false, "category": [], "note": ""},
  "plain_language_explanation": "Summary of what the spectral data reveals about ${compoundName}"${charJsonSection}
}`;
}

/** Build the characterisation section strings to inject into the user prompt.
 *  @param charTechniques - list of technique names selected by the user
 *  @param referenceData  - optional map from technique name → known reference peaks
 */
export function buildCharSections(
  charTechniques: string[],
  referenceData?: Record<string, string[]>,
): { charSection: string; charJsonSection: string; referenceDataBlock: string } {
  if (charTechniques.length === 0) {
    return { charSection: "", charJsonSection: "", referenceDataBlock: "" };
  }

  // Inject reference data where we have curated fingerprints
  const refLines: string[] = [];
  if (referenceData && Object.keys(referenceData).length > 0) {
    refLines.push("\nCHARACTERISATION REFERENCE DATA (verified — reproduce exactly):");
    for (const [technique, peaks] of Object.entries(referenceData)) {
      if (peaks && peaks.length > 0) {
        refLines.push(`  ${technique}: ${peaks.join("; ")}`);
        refLines.push(`  → For ${technique}, set char_trust_level = "reference_backed" and reproduce these peaks.`);
      }
    }
  }
  const referenceDataBlock = refLines.length > 0 ? refLines.join("\n") + "\n" : "";

  const charSection = `\nCHARACTERIZATION TECHNIQUES (STRICT):
The user selected ONLY these ${charTechniques.length} technique(s): ${charTechniques.join(", ")}.
CRITICAL RULES:
1. Return characterizationResults with EXACTLY ${charTechniques.length} entry/entries — one per selected technique above.
2. Do NOT add any extra techniques.
3. Use the EXACT abbreviation provided in the abbr field.
4. Set char_trust_level per system prompt rules ("reference_backed" | "class_pattern" | "illustrative_only").
5. keyPeaksOrValues MUST be an array of plain STRINGS:
   - NMR: "δ 7.26 ppm (s, 1H, ArH)"
   - FTIR: "3400 cm⁻¹ (O-H stretch)"
   - XRD: "2θ = 25.3° (004 plane)"
   - UV-Vis: "λmax = 365 nm"
   - SEM/TEM: "particle size ~50 nm, spherical morphology"
   - All others: plain descriptive strings with numeric values.
6. If char_trust_level = "illustrative_only", add a disclaimer_note explaining the simulation is illustrative.`;

  const charJsonSection = `,\n  "characterizationResults": [
    /* EXACTLY ${charTechniques.length} entry/entries — one for EACH selected technique, NO extras */
    {
      "technique": "full technique name",
      "abbr": "EXACT_ABBR_FROM_LIST",
      "char_trust_level": "reference_backed | class_pattern | illustrative_only",
      "expectedResults": "...",
      "keyPeaksOrValues": ["plain string 1", "plain string 2"],
      "disclaimer_note": "null unless char_trust_level = illustrative_only"
    }
  ]`;

  return { charSection, charJsonSection, referenceDataBlock };
}
