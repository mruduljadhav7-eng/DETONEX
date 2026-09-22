import {
  classifyComparison,
} from "./classify-comparability.mjs";

import {
  validateReferenceCase,
} from "./validate-reference-case.mjs";

function hasText(value) {
  return typeof value === "string" && value.trim().length > 0;
}

function buildStatusCounts(comparisons) {
  const counts = {};

  for (const comparison of comparisons) {
    counts[comparison.status] =
      (counts[comparison.status] ?? 0) + 1;
  }

  return counts;
}

function validateDetonexOutputs(outputs) {
  const errors = [];

  if (!Array.isArray(outputs)) {
    return ["detonex_outputs must be an array"];
  }

  const seenProperties = new Set();

  outputs.forEach((output, index) => {
    const path = `detonex_outputs[${index}]`;

    if (
      output === null ||
      typeof output !== "object" ||
      Array.isArray(output)
    ) {
      errors.push(`${path} must be an object`);
      return;
    }

    if (!hasText(output.property)) {
      errors.push(`${path}.property must be a non-empty string`);
      return;
    }

    if (seenProperties.has(output.property)) {
      errors.push(
        `${path}.property duplicates "${output.property}"`,
      );
    }

    seenProperties.add(output.property);
  });

  return errors;
}

export function buildValidationReport({
  referenceCase,
  detonexOutputs,
  inputEquivalence,
  detonexProvenance = null,
}) {
  const referenceValidation =
    validateReferenceCase(referenceCase);

  if (!referenceValidation.valid) {
    return {
      valid: false,
      report_status: "invalid_reference_case",
      case_id: referenceCase?.case_id ?? null,
      errors: referenceValidation.errors,
      comparisons: [],
      summary: null,
    };
  }

  const detonexErrors =
    validateDetonexOutputs(detonexOutputs);

  if (detonexErrors.length > 0) {
    return {
      valid: false,
      report_status: "invalid_detonex_outputs",
      case_id: referenceCase.case_id,
      errors: detonexErrors,
      comparisons: [],
      summary: null,
    };
  }

  const detonexByProperty = new Map(
    detonexOutputs.map((output) => [
      output.property,
      output,
    ]),
  );

  const comparisons =
    referenceCase.reference_outputs.map(
      (referenceOutput) => {
        const detonexOutput =
          detonexByProperty.get(
            referenceOutput.property,
          ) ?? {
            property: referenceOutput.property,
            value: null,
            unit: null,
            sign_convention: null,
            reference_state: null,
          };

        const classification = classifyComparison({
          detonex: {
            value: detonexOutput.value,
            unit: detonexOutput.unit,
            sign_convention:
              detonexOutput.sign_convention,
            reference_state:
              detonexOutput.reference_state,
          },
          reference: {
            value: referenceOutput.value,
            unit: referenceOutput.unit,
            sign_convention:
              referenceOutput.sign_convention,
            reference_state:
              referenceOutput.reference_state,
          },
          input_equivalence:
            inputEquivalence ?? {},
        });

        return {
          property: referenceOutput.property,
          detonex: {
            value: detonexOutput.value ?? null,
            unit: detonexOutput.unit ?? null,
          },
          reference: {
            value: referenceOutput.value ?? null,
            unit: referenceOutput.unit ?? null,
          },
          ...classification,
        };
      },
    );

  const comparableCount =
    comparisons.filter(
      (comparison) => comparison.comparable,
    ).length;

  return {
    valid: true,
    report_status: "complete",
    case_id: referenceCase.case_id,
    declared_case_status:
      referenceCase.comparison_status,
    comparisons,
    summary: {
      total: comparisons.length,
      comparable: comparableCount,
      non_comparable:
        comparisons.length - comparableCount,
      by_status: buildStatusCounts(comparisons),
    },
    provenance: {
  reference_case: {
    recorded_at:
      referenceCase.provenance.recorded_at,

    detonex_commit:
      referenceCase.provenance.detonex_commit,

    input_hash:
      referenceCase.provenance.input_hash,

    reference_artifact_sha256:
      referenceCase.provenance
        .reference_artifact_sha256,
  },

  detonex_run:
    detonexProvenance === null
      ? null
      : {
          recorded_at:
            detonexProvenance.recorded_at ??
            null,

          detonex_commit:
            detonexProvenance.detonex_commit ??
            null,

          input_hash:
            detonexProvenance.input_hash ??
            null,
        },
},
  };
}