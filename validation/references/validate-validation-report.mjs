const COMPARISON_STATUSES = new Set([
  "comparable",
  "missing_reference",
  "missing_detonex",
  "input_mismatch",
  "unit_mismatch",
  "sign_convention_mismatch",
  "reference_state_mismatch",
  "insufficient_metadata",
]);

const INVALID_REPORT_STATUSES = new Set([
  "invalid_reference_case",
  "invalid_detonex_outputs",
  "invalid_recorded_output",
]);

const MISMATCH_FIELDS = new Set([
  "initial_temperature",
  "initial_pressure",
  "density",
  "density_basis",
  "case_revision",
  "thermochemical_dataset",
  "model_or_eos",
]);

const MISSING_FIELDS = new Set([
  "detonex_context",
  "initial_temperature",
  "initial_pressure",
  "density",
  "density_basis",
  "case_revision",
  "thermochemical_dataset",
  "model_or_eos",
  "input_equivalence.initial_temperature",
  "input_equivalence.initial_pressure",
  "input_equivalence.density",
  "input_equivalence.density_basis",
  "input_equivalence.case_revision",
  "input_equivalence.thermochemical_dataset",
  "input_equivalence.model_or_eos",
  "unit",
  "sign_convention",
  "reference_state",
]);

const COMPARISON_FIELDS = new Set([
  "gate",
  "property",
  "detonex",
  "reference",
  "status",
  "comparable",
  "mismatch_field",
  "missing_field",
  "difference",
  "percent_difference",
  "percent_difference_reason",
]);

const QUANTITY_FIELDS = new Set([
  "value",
  "unit",
]);

const COMPLETE_REPORT_FIELDS = new Set([
  "valid",
  "report_status",
  "case_id",
  "declared_case_status",
  "comparisons",
  "summary",
  "provenance",
]);

const INVALID_REPORT_FIELDS = new Set([
  "valid",
  "report_status",
  "case_id",
  "errors",
  "comparisons",
  "summary",
]);

const SUMMARY_FIELDS = new Set([
  "total",
  "comparable",
  "non_comparable",
  "by_status",
]);

const REFERENCE_PROVENANCE_FIELDS = new Set([
  "recorded_at",
  "detonex_commit",
  "input_hash",
  "reference_artifact_sha256",
]);

const DETONEX_PROVENANCE_FIELDS = new Set([
  "recorded_at",
  "detonex_commit",
  "input_hash",
]);

function isObject(value) {
  return (
    value !== null &&
    typeof value === "object" &&
    !Array.isArray(value)
  );
}

function isNonEmptyString(value) {
  return (
    typeof value === "string" &&
    value.trim().length > 0
  );
}

function isNullableString(value) {
  return (
    value === null ||
    typeof value === "string"
  );
}

function isFiniteNumber(value) {
  return (
    typeof value === "number" &&
    Number.isFinite(value)
  );
}

function isNullableFiniteNumber(value) {
  return (
    value === null ||
    isFiniteNumber(value)
  );
}

function isNonNegativeInteger(value) {
  return (
    Number.isInteger(value) &&
    value >= 0
  );
}

function rejectUnexpectedKeys(
  value,
  allowedFields,
  path,
  errors,
) {
  for (const key of Object.keys(value)) {
    if (!allowedFields.has(key)) {
      errors.push(
        `${path}.${key} is not allowed`,
      );
    }
  }
}

function validateQuantity(
  quantity,
  path,
  errors,
) {
  if (!isObject(quantity)) {
    errors.push(`${path} must be an object`);
    return;
  }

  rejectUnexpectedKeys(
    quantity,
    QUANTITY_FIELDS,
    path,
    errors,
  );

  if (!("value" in quantity)) {
    errors.push(`${path}.value is required`);
  } else if (
    !isNullableFiniteNumber(quantity.value)
  ) {
    errors.push(
      `${path}.value must be a finite number or null`,
    );
  }

  if (!("unit" in quantity)) {
    errors.push(`${path}.unit is required`);
  } else if (
    !isNullableString(quantity.unit)
  ) {
    errors.push(
      `${path}.unit must be a string or null`,
    );
  }
}

function validateGate(comparison, path, errors) {
  const gate = comparison.gate;
  if (!isObject(gate)) {
    errors.push(path + ".gate must be an object");
    return;
  }
  const fields = ["eligible", "status", "blocking_check"];
  rejectUnexpectedKeys(gate, new Set(fields), path + ".gate", errors);
  for (const field of fields) {
    if (!Object.hasOwn(gate, field)) errors.push(path + ".gate." + field + " is required");
  }
  if (!COMPARISON_STATUSES.has(gate.status) || gate.status !== comparison.status) {
    errors.push(path + ".gate.status must be recognized and match comparison status");
  }
  if (typeof gate.eligible !== "boolean" || gate.eligible !== (gate.status === "comparable")
      || gate.eligible !== comparison.comparable) {
    errors.push(path + ".gate.eligible must match status and comparable");
  }
  const blockingChecks = {
    comparable: [null],
    missing_reference: ["reference_value"],
    missing_detonex: ["detonex_value"],
    input_mismatch: [...MISMATCH_FIELDS],
    unit_mismatch: ["output_unit"],
    sign_convention_mismatch: ["sign_convention"],
    reference_state_mismatch: ["reference_state"],
    insufficient_metadata: [...MISMATCH_FIELDS, "output_unit", "sign_convention", "reference_state", "detonex_context"],
  };
  if (!Object.hasOwn(blockingChecks, gate.status)
      || !blockingChecks[gate.status].includes(gate.blocking_check)) {
    errors.push(path + ".gate.blocking_check is not valid for gate status");
  }
  if (gate.status === "input_mismatch" && comparison.mismatch_field !== gate.blocking_check) {
    errors.push(path + ".mismatch_field must match gate.blocking_check");
  }
  if (gate.status === "insufficient_metadata"
      && comparison.missing_field !== (gate.blocking_check === "output_unit" ? "unit" : gate.blocking_check)) {
    errors.push(path + ".missing_field must match gate.blocking_check");
  }
  if (gate.eligible === true) {
    if (!isFiniteNumber(comparison.reference?.value) || !isFiniteNumber(comparison.detonex?.value)) {
      errors.push(path + ".gate eligibility requires finite result values");
    }
    if (!isNonEmptyString(comparison.reference?.unit) || !isNonEmptyString(comparison.detonex?.unit)
        || comparison.reference.unit !== comparison.detonex.unit) {
      errors.push(path + ".gate eligibility requires matching non-empty output units");
    }
  }
}

function validateComparison(
  comparison,
  index,
  errors,
) {
  const path = `comparisons[${index}]`;

  if (!isObject(comparison)) {
    errors.push(`${path} must be an object`);
    return;
  }

  rejectUnexpectedKeys(
    comparison,
    COMPARISON_FIELDS,
    path,
    errors,
  );

  if (!isNonEmptyString(comparison.property)) {
    errors.push(
      `${path}.property must be a non-empty string`,
    );
  }

  validateQuantity(
    comparison.detonex,
    `${path}.detonex`,
    errors,
  );

  validateQuantity(
    comparison.reference,
    `${path}.reference`,
    errors,
  );

  if (
    !COMPARISON_STATUSES.has(
      comparison.status,
    )
  ) {
    errors.push(
      `${path}.status is not recognized`,
    );
  }

  if (
    typeof comparison.comparable !==
    "boolean"
  ) {
    errors.push(
      `${path}.comparable must be boolean`,
    );
  } else if (
    COMPARISON_STATUSES.has(
      comparison.status,
    ) &&
    comparison.comparable !==
      (comparison.status === "comparable")
  ) {
    errors.push(
      `${path}.comparable must match status`,
    );
  }

  if ("gate" in comparison) validateGate(comparison, path, errors);

  if ("mismatch_field" in comparison) {
    if (
      !MISMATCH_FIELDS.has(
        comparison.mismatch_field,
      )
    ) {
      errors.push(
        `${path}.mismatch_field is not recognized`,
      );
    }
  }

  if ("missing_field" in comparison) {
    if (
      !MISSING_FIELDS.has(
        comparison.missing_field,
      )
    ) {
      errors.push(
        `${path}.missing_field is not recognized`,
      );
    }
  }

  if (
    comparison.status ===
      "input_mismatch" &&
    !("mismatch_field" in comparison)
  ) {
    errors.push(
      `${path}.mismatch_field is required for input_mismatch`,
    );
  }

  if (
    comparison.status ===
      "insufficient_metadata" &&
    !("missing_field" in comparison)
  ) {
    errors.push(
      `${path}.missing_field is required for insufficient_metadata`,
    );
  }

  if (
    comparison.status === "comparable"
  ) {
    if (!("difference" in comparison)) {
      errors.push(
        `${path}.difference is required for comparable status`,
      );
    } else if (
      !isFiniteNumber(
        comparison.difference,
      )
    ) {
      errors.push(
        `${path}.difference must be a finite number`,
      );
    }

    if (
      !("percent_difference" in comparison)
    ) {
      errors.push(
        `${path}.percent_difference is required for comparable status`,
      );
    } else if (
      !isNullableFiniteNumber(
        comparison.percent_difference,
      )
    ) {
      errors.push(
        `${path}.percent_difference must be a finite number or null`,
      );
    }

    if (
      !(
        "percent_difference_reason" in
        comparison
      )
    ) {
      errors.push(
        `${path}.percent_difference_reason is required for comparable status`,
      );
    } else if (
      comparison.percent_difference_reason !==
        null &&
      comparison.percent_difference_reason !==
        "not_defined_for_zero_reference"
    ) {
      errors.push(
        `${path}.percent_difference_reason is not recognized`,
      );
    }

    // Representation checks only: do not recalculate or approximate results.
    const referenceValue = comparison.reference?.value;
    if (referenceValue === 0) {
      if (comparison.percent_difference !== null) {
        errors.push(
          `${path}.percent_difference must be null for a zero reference`,
        );
      }
      if (comparison.percent_difference_reason !== "not_defined_for_zero_reference") {
        errors.push(
          `${path}.percent_difference_reason must equal "not_defined_for_zero_reference" for a zero reference`,
        );
      }
    } else if (isFiniteNumber(referenceValue)) {
      if (comparison.percent_difference === null) {
        errors.push(
          `${path}.percent_difference must be a finite number for a nonzero reference`,
        );
      }
      if (comparison.percent_difference_reason !== null) {
        errors.push(
          `${path}.percent_difference_reason must be null for a nonzero reference`,
        );
      }
    }
  } else {
    for (const field of [
      "difference",
      "percent_difference",
      "percent_difference_reason",
    ]) {
      if (field in comparison) {
        errors.push(
          `${path}.${field} is not allowed for non-comparable status`,
        );
      }
    }
  }
}

function validateSummary(
  summary,
  comparisons,
  errors,
) {
  if (!isObject(summary)) {
    errors.push(
      "summary must be an object",
    );
    return;
  }

  rejectUnexpectedKeys(
    summary,
    SUMMARY_FIELDS,
    "summary",
    errors,
  );

  for (const field of [
    "total",
    "comparable",
    "non_comparable",
  ]) {
    if (
      !isNonNegativeInteger(
        summary[field],
      )
    ) {
      errors.push(
        `summary.${field} must be a non-negative integer`,
      );
    }
  }

  if (
    isNonNegativeInteger(summary.total) &&
    summary.total !== comparisons.length
  ) {
    errors.push(
      "summary.total must equal comparisons.length",
    );
  }

  if (
    isNonNegativeInteger(
      summary.comparable,
    ) &&
    isNonNegativeInteger(
      summary.non_comparable,
    ) &&
    isNonNegativeInteger(summary.total) &&
    summary.comparable +
        summary.non_comparable !==
      summary.total
  ) {
    errors.push(
      "summary comparable counts must equal total",
    );
  }

  if (!isObject(summary.by_status)) {
    errors.push(
      "summary.by_status must be an object",
    );
    return;
  }

  let statusTotal = 0;

  for (
    const [
      status,
      count,
    ] of Object.entries(summary.by_status)
  ) {
    if (!COMPARISON_STATUSES.has(status)) {
      errors.push(
        `summary.by_status.${status} is not recognized`,
      );
      continue;
    }

    if (!isNonNegativeInteger(count)) {
      errors.push(
        `summary.by_status.${status} must be a non-negative integer`,
      );
      continue;
    }

    statusTotal += count;
  }

  if (
    isNonNegativeInteger(summary.total) &&
    statusTotal !== summary.total
  ) {
    errors.push(
      "summary.by_status counts must equal summary.total",
    );
  }

  const actualComparable =
    comparisons.filter(
      (comparison) =>
        comparison?.status === "comparable",
    ).length;

  if (
    isNonNegativeInteger(
      summary.comparable,
    ) &&
    summary.comparable !== actualComparable
  ) {
    errors.push(
      "summary.comparable must match comparable comparisons",
    );
  }
}

function validateReferenceCaseProvenance(
  provenance,
  errors,
) {
  const path = "provenance.reference_case";

  if (!isObject(provenance)) {
    errors.push(`${path} must be an object`);
    return;
  }

  rejectUnexpectedKeys(
    provenance,
    REFERENCE_PROVENANCE_FIELDS,
    path,
    errors,
  );

  if (
    !isNonEmptyString(
      provenance.recorded_at,
    )
  ) {
    errors.push(
      `${path}.recorded_at must be a non-empty string`,
    );
  }

  if (
    provenance.detonex_commit !== null &&
    (
      typeof provenance.detonex_commit !==
        "string" ||
      !/^[0-9a-f]{40}$/.test(
        provenance.detonex_commit,
      )
    )
  ) {
    errors.push(
      `${path}.detonex_commit must be null or a 40-character lowercase hexadecimal commit SHA`,
    );
  }

  if (
    !isNullableString(
      provenance.input_hash,
    )
  ) {
    errors.push(
      `${path}.input_hash must be a string or null`,
    );
  }

  if (
    provenance.reference_artifact_sha256 !==
      null &&
    (
      typeof
        provenance.reference_artifact_sha256 !==
        "string" ||
      !/^[0-9a-f]{64}$/.test(
        provenance.reference_artifact_sha256,
      )
    )
  ) {
    errors.push(
      `${path}.reference_artifact_sha256 must be null or a 64-character lowercase hexadecimal SHA-256`,
    );
  }
}

function validateDetonexRunProvenance(
  provenance,
  errors,
) {
  const path = "provenance.detonex_run";

  if (provenance === null) {
    return;
  }

  if (!isObject(provenance)) {
    errors.push(
      `${path} must be an object or null`,
    );
    return;
  }

  rejectUnexpectedKeys(
    provenance,
    DETONEX_PROVENANCE_FIELDS,
    path,
    errors,
  );

  for (const field of [
    "recorded_at",
    "input_hash",
  ]) {
    if (!(field in provenance)) {
      errors.push(
        `${path}.${field} is required`,
      );
    } else if (
      !isNullableString(
        provenance[field],
      )
    ) {
      errors.push(
        `${path}.${field} must be a string or null`,
      );
    }
  }

  if (
    !("detonex_commit" in provenance)
  ) {
    errors.push(
      `${path}.detonex_commit is required`,
    );
  } else if (
    provenance.detonex_commit !== null &&
    (
      typeof provenance.detonex_commit !==
        "string" ||
      !/^[0-9a-f]{40}$/.test(
        provenance.detonex_commit,
      )
    )
  ) {
    errors.push(
      `${path}.detonex_commit must be null or a 40-character lowercase hexadecimal commit SHA`,
    );
  }
}

function validateProvenance(
  provenance,
  errors,
) {
  if (!isObject(provenance)) {
    errors.push(
      "provenance must be an object",
    );
    return;
  }

  rejectUnexpectedKeys(
    provenance,
    new Set([
      "reference_case",
      "detonex_run",
    ]),
    "provenance",
    errors,
  );

  if (!("reference_case" in provenance)) {
    errors.push(
      "provenance.reference_case is required",
    );
  } else {
    validateReferenceCaseProvenance(
      provenance.reference_case,
      errors,
    );
  }

  if (!("detonex_run" in provenance)) {
    errors.push(
      "provenance.detonex_run is required",
    );
  } else {
    validateDetonexRunProvenance(
      provenance.detonex_run,
      errors,
    );
  }
}

function validateCompleteReport(
  report,
  errors,
) {
  rejectUnexpectedKeys(
    report,
    COMPLETE_REPORT_FIELDS,
    "report",
    errors,
  );

  if (report.valid !== true) {
    errors.push(
      "valid must equal true for a complete report",
    );
  }

  if (
    report.report_status !== "complete"
  ) {
    errors.push(
      `report_status must equal "complete"`,
    );
  }

  if (!isNonEmptyString(report.case_id)) {
    errors.push(
      "case_id must be a non-empty string",
    );
  }

  if (
    !COMPARISON_STATUSES.has(
      report.declared_case_status,
    )
  ) {
    errors.push(
      "declared_case_status is not recognized",
    );
  }

  if (!Array.isArray(report.comparisons)) {
    errors.push(
      "comparisons must be an array",
    );
  } else {
    report.comparisons.forEach(
      (comparison, index) => {
        validateComparison(
          comparison,
          index,
          errors,
        );
      },
    );

    validateSummary(
      report.summary,
      report.comparisons,
      errors,
    );
  }

  validateProvenance(
    report.provenance,
    errors,
  );
}

function validateInvalidReport(
  report,
  errors,
) {
  rejectUnexpectedKeys(
    report,
    INVALID_REPORT_FIELDS,
    "report",
    errors,
  );

  if (report.valid !== false) {
    errors.push(
      "valid must equal false for an invalid report",
    );
  }

  if (
    !INVALID_REPORT_STATUSES.has(
      report.report_status,
    )
  ) {
    errors.push(
      "report_status is not a recognized invalid-report status",
    );
  }

  if (
    report.case_id !== null &&
    typeof report.case_id !== "string"
  ) {
    errors.push(
      "case_id must be a string or null",
    );
  }

  if (
    !Array.isArray(report.errors) ||
    report.errors.length === 0
  ) {
    errors.push(
      "errors must be a non-empty array",
    );
  } else {
    report.errors.forEach(
      (error, index) => {
        if (!isNonEmptyString(error)) {
          errors.push(
            `errors[${index}] must be a non-empty string`,
          );
        }
      },
    );
  }

  if (
    !Array.isArray(report.comparisons)
  ) {
    errors.push(
      "comparisons must be an array",
    );
  } else if (
    report.comparisons.length !== 0
  ) {
    errors.push(
      "comparisons must be empty for an invalid report",
    );
  }

  if (report.summary !== null) {
    errors.push(
      "summary must be null for an invalid report",
    );
  }
}

export function validateValidationReport(
  report,
) {
  const errors = [];

  if (!isObject(report)) {
    return {
      valid: false,
      errors: [
        "Validation report must be a JSON object",
      ],
    };
  }

  if (report.valid === true) {
    validateCompleteReport(
      report,
      errors,
    );
  } else if (report.valid === false) {
    validateInvalidReport(
      report,
      errors,
    );
  } else {
    errors.push(
      "valid must be boolean",
    );
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}