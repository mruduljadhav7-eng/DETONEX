/**
 * Shared SOP step schema — imported by retrosynthesis.ts and optimisation.ts so
 * that both engines produce step-compatible SOP output. Any change to the SOP
 * step structure should be made here only.
 *
 * Schema version: 2.0  (materials + procedure + safety + workup per step)
 */

/** JSON-schema string that appears verbatim inside both prompt templates. */
export const DETAILED_SOP_STEP_SCHEMA = `
    {
      "step_number": 1,
      "step_title": "string — concise step name (e.g. 'Acylation of amine')",
      "transformation": "string — IUPAC transformation class or brief description",
      "transformation_type": "acylation | alkylation | condensation | oxidation | reduction | coupling | cyclisation | protection | deprotection | rearrangement | other",
      "target_intermediate_name": "string",
      "target_intermediate_smiles": "string or null",
      "scale_basis": {
        "limiting_reagent": {"name":"string","amount":6.2,"unit":"g","mmol":66.1,"equiv":1.0}
      },
      "materials": [
        {"name":"string","role":"substrate","amount":6.2,"unit":"g","mmol":66.1,"equiv":1.0,"concentration_or_grade":""},
        {"name":"string","role":"reagent","amount":4.6,"unit":"mL","mmol":null,"equiv":1.1,"concentration_or_grade":"concentrated"}
      ],
      "equipment": [
        {"name":"250 mL round-bottom flask","required":true},
        {"name":"Ice bath","required":true}
      ],
      "equipment_parameters": {
        "stirring": "medium",
        "temperature_setpoint_C": "0-5",
        "addition_rate": "slow dropwise over 20 min"
      },
      "conditions": {
        "temperature_C": "0-5 during addition, then 25",
        "time": "30 min addition + 1 h stir",
        "atmosphere": "air",
        "pressure": "ambient",
        "light_sensitive": false,
        "moisture_sensitive": false
      },
      "procedure": ["Step 1 instruction.", "Step 2 instruction.", "Step 3 instruction."],
      "monitoring": ["Monitor temperature.", "Observe colour change."],
      "quench_and_workup": ["Pour onto ice.", "Filter under vacuum.", "Wash with cold water."],
      "purification": ["Recrystallise from ethanol/water if needed."],
      "expected_step_yield_percent": 70,
      "safety_notes": ["Exothermic — control temperature.", "Use acid-resistant PPE."],
      "waste_notes": ["Collect acidic waste separately."],
      "characterisation_for_step": ["Melting point","FTIR"],
      "literature_links": []
    }`;

/** The complete detailed_sop JSON block template embedded in prompts. */
export const DETAILED_SOP_BLOCK_SCHEMA = `
    "detailed_sop": {
      "sop_status": "AVAILABLE | RESTRICTED",
      "title": "Detailed SOP for Route R1",
      "basis_of_scaling": {
        "target_product_amount": 10,
        "target_product_unit": "g",
        "estimated_product_mmol": 66.1
      },
      "general_requirements": {
        "fume_hood_required": true,
        "dry_glassware_required": false,
        "inert_atmosphere_required": false,
        "special_handling_notes": ["string"]
      },
      "route_level_equipment": [
        {"equipment_name":"Round-bottom flask","size":"250 mL","purpose":"reaction vessel"},
        {"equipment_name":"Magnetic stirrer","settings":"medium stirring"}
      ],
      "steps": [${DETAILED_SOP_STEP_SCHEMA}
      ],
      "final_product_handling": {
        "drying": "Dry under vacuum at 40 C",
        "storage": "Store in labeled amber vial"
      },
      "final_characterisation_plan": [
        {"technique":"1H NMR","purpose":"confirm structure"},
        {"technique":"FTIR","purpose":"confirm functional groups"},
        {"technique":"HPLC","purpose":"purity"}
      ]
    }`;

/** Condensed SOP step schema for the optimisation endpoint.
 *  Structurally identical to DETAILED_SOP_STEP_SCHEMA — the optimiser should
 *  produce step-compatible output so SOP steps from an optimised route can be
 *  directly compared to the retrosynthesis SOP.
 *
 *  Key difference from the old optimiser sop_draft: each step now carries
 *  full materials, conditions, and procedure arrays (not just instruction strings).
 */
export const OPTIMISER_SOP_SCHEMA = `
  "sop_draft": {
    "title": "string — SOP title matching best_conditions reaction",
    "basis_of_scaling": {
      "target_product_amount": 10,
      "target_product_unit": "g"
    },
    "general_requirements": {
      "fume_hood_required": boolean,
      "inert_atmosphere_required": boolean,
      "special_handling_notes": ["string"]
    },
    "steps": [
      {
        "step_number": 1,
        "step_title": "string",
        "materials": [
          {"name":"string","role":"substrate | reagent | solvent | catalyst","amount":number,"unit":"string","mmol":number | null,"equiv":number | null}
        ],
        "equipment": ["string"],
        "conditions": {
          "temperature_C": "number or range string",
          "time": "string",
          "atmosphere": "string",
          "stirring": "none | low | medium | high"
        },
        "procedure": ["string — numbered instruction"],
        "safety_notes": ["string"],
        "quench_and_workup": ["string"],
        "characterisation_for_step": ["string"]
      }
    ],
    "characterisation_sequence": ["string"]
  }`;
