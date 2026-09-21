const ALLOWED_STATUSES = new Set([
  "comparable",
  "missing_reference",
  "missing_detonex",
  "input_mismatch",
  "unit_mismatch",
  "sign_convention_mismatch",
  "reference_state_mismatch",
  "insufficient_metadata",
]);

const ALLOWED_SENSITIVITIES = new Set([
  "public",
  "restricted_external",
]);

const ALLOWED_DENSITY_BASES = new Set([
  "loaded_charge",
  "theoretical_mixture",
  "reported_other",
  "not_applicable",
  "unknown",
]);

function isObject(value) {
  return (
    value !== null &&
    typeof value === "object" &&
    !Array.isArray(value)
  );
}

function isNullableString(value) {
  return value === null || typeof value === "string";
}

function isNonEmptyString(value) {
  return typeof value === "string" && value.trim().length > 0;
}

function isNullableFiniteNumber(value) {
  return value === null ||
    (typeof value === "number" && Number.isFinite(value));
}

function validateQuantity(value, path, errors) {
  if (!isObject(value)) {
    errors.push(`${path} must be an object`);
    return;
  }

  if (!("value" in value)) {
    errors.push(`${path}.value is required`);
  } else if (!isNullableFiniteNumber(value.value)) {
    errors.push(`${path}.value must be a finite number or null`);
  }

  if (!("unit" in value)) {
    errors.push(`${path}.unit is required`);
  } else if (!isNullableString(value.unit)) {
    errors.push(`${path}.unit must be a string or null`);
  }
}

function requireComparableString(value, path, errors) {
  if (!isNonEmptyString(value)) {
    errors.push(
      `${path} must be known when comparison_status is comparable`,
    );
  }
}

function requireComparableQuantity(value, path, errors) {
  if (!isObject(value)) {
    errors.push(
      `${path} must be present when comparison_status is comparable`,
    );
    return;
  }

  if (
    typeof value.value !== "number" ||
    !Number.isFinite(value.value)
  ) {
    errors.push(
      `${path}.value must be a finite number when comparison_status is comparable`,
    );
  }

  requireComparableString(value.unit, `${path}.unit`, errors);
}

export function validateReferenceCase(referenceCase) {
  const errors = [];

  if (!isObject(referenceCase)) {
    return {
      valid: false,
      errors: ["Reference case must be a JSON object"],
    };
  }

  if (referenceCase.schema_version !== "1.0.0") {
    errors.push(`schema_version must equal "1.0.0"`);
  }

  if (!isNonEmptyString(referenceCase.case_id)) {
    errors.push("case_id must be a non-empty string");
  }

  if (!ALLOWED_SENSITIVITIES.has(referenceCase.data_sensitivity)) {
    errors.push(
      `data_sensitivity must be one of: ${[
        ...ALLOWED_SENSITIVITIES,
      ].join(", ")}`,
    );
  }

  const source = referenceCase.source;

  if (!isObject(source)) {
    errors.push("source must be an object");
  } else {
    if (!isNonEmptyString(source.name)) {
      errors.push("source.name must be a non-empty string");
    }

    if (!isNullableString(source.version)) {
      errors.push("source.version must be a string or null");
    }

    if (!isNullableString(source.source_case_id)) {
      errors.push("source.source_case_id must be a string or null");
    }

    if (!isNonEmptyString(source.citation)) {
      errors.push("source.citation must be a non-empty string");
    }

    if (!isNullableString(source.url)) {
      errors.push("source.url must be a string or null");
    }

    if (!isNullableString(source.accessed_on)) {
      errors.push("source.accessed_on must be a string or null");
    }
  }

  const conditions = referenceCase.conditions;

  if (!isObject(conditions)) {
    errors.push("conditions must be an object");
  } else {
    validateQuantity(
      conditions.initial_temperature,
      "conditions.initial_temperature",
      errors,
    );

    validateQuantity(
      conditions.initial_pressure,
      "conditions.initial_pressure",
      errors,
    );

    if (!isObject(conditions.density)) {
      errors.push("conditions.density must be an object");
    } else {
      if (!isNullableFiniteNumber(conditions.density.value)) {
        errors.push(
          "conditions.density.value must be a finite number or null",
        );
      }

      if (!isNullableString(conditions.density.unit)) {
        errors.push(
          "conditions.density.unit must be a string or null",
        );
      }

      if (
        !ALLOWED_DENSITY_BASES.has(conditions.density.basis)
      ) {
        errors.push(
          `conditions.density.basis must be one of: ${[
            ...ALLOWED_DENSITY_BASES,
          ].join(", ")}`,
        );
      }
    }
  }

  const context = referenceCase.comparison_context;

  if (!isObject(context)) {
    errors.push("comparison_context must be an object");
  } else {
    for (const field of [
      "case_revision",
      "thermochemical_dataset",
      "model_or_eos",
      "sign_convention",
      "reference_state",
    ]) {
      if (!isNullableString(context[field])) {
        errors.push(
          `comparison_context.${field} must be a string or null`,
        );
      }
    }
  }

  if (!Array.isArray(referenceCase.reference_outputs)) {
    errors.push("reference_outputs must be an array");
  } else {
    referenceCase.reference_outputs.forEach((output, index) => {
      const path = `reference_outputs[${index}]`;

      if (!isObject(output)) {
        errors.push(`${path} must be an object`);
        return;
      }

      if (!isNonEmptyString(output.property)) {
        errors.push(
          `${path}.property must be a non-empty string`,
        );
      }

      if (!isNullableFiniteNumber(output.value)) {
        errors.push(
          `${path}.value must be a finite number or null`,
        );
      }

      if (!isNullableString(output.unit)) {
        errors.push(
          `${path}.unit must be a string or null`,
        );
      }

      if (!isNullableString(output.sign_convention)) {
        errors.push(
          `${path}.sign_convention must be a string or null`,
        );
      }

      if (!isNullableString(output.reference_state)) {
        errors.push(
          `${path}.reference_state must be a string or null`,
        );
      }
    });
  }

  if (!ALLOWED_STATUSES.has(referenceCase.comparison_status)) {
    errors.push(
      `comparison_status must be one of: ${[
        ...ALLOWED_STATUSES,
      ].join(", ")}`,
    );
  }

  if (
    referenceCase.comparison_notes !== undefined &&
    !isNullableString(referenceCase.comparison_notes)
  ) {
    errors.push(
      "comparison_notes must be a string or null when present",
    );
  }

  const provenance = referenceCase.provenance;

  if (!isObject(provenance)) {
    errors.push("provenance must be an object");
  } else {
    if (
      !isNonEmptyString(provenance.recorded_at) ||
      Number.isNaN(Date.parse(provenance.recorded_at))
    ) {
      errors.push(
        "provenance.recorded_at must be a valid date-time string",
      );
    }

    if (
      provenance.detonex_commit !== null &&
      (
        typeof provenance.detonex_commit !== "string" ||
        !/^[0-9a-f]{40}$/.test(provenance.detonex_commit)
      )
    ) {
      errors.push(
        "provenance.detonex_commit must be a 40-character lowercase Git SHA or null",
      );
    }

    if (!isNullableString(provenance.input_hash)) {
      errors.push(
        "provenance.input_hash must be a string or null",
      );
    }

    if (
      provenance.reference_artifact_sha256 !== null &&
      (
        typeof provenance.reference_artifact_sha256 !== "string" ||
        !/^[0-9a-f]{64}$/.test(
          provenance.reference_artifact_sha256,
        )
      )
    ) {
      errors.push(
        "provenance.reference_artifact_sha256 must be a 64-character lowercase SHA-256 or null",
      );
    }
  }

  if (referenceCase.comparison_status === "comparable") {
    if (isObject(source)) {
      requireComparableString(
        source.version,
        "source.version",
        errors,
      );

      requireComparableString(
        source.source_case_id,
        "source.source_case_id",
        errors,
      );
    }

    if (isObject(conditions)) {
      requireComparableQuantity(
        conditions.initial_temperature,
        "conditions.initial_temperature",
        errors,
      );

      requireComparableQuantity(
        conditions.initial_pressure,
        "conditions.initial_pressure",
        errors,
      );

      if (isObject(conditions.density)) {
        if (
          typeof conditions.density.value !== "number" ||
          !Number.isFinite(conditions.density.value)
        ) {
          errors.push(
            "conditions.density.value must be known when comparison_status is comparable",
          );
        }

        requireComparableString(
          conditions.density.unit,
          "conditions.density.unit",
          errors,
        );

        if (
          conditions.density.basis === "unknown" ||
          conditions.density.basis === undefined
        ) {
          errors.push(
            "conditions.density.basis must be known when comparison_status is comparable",
          );
        }
      }
    }

    if (isObject(context)) {
      for (const field of [
        "case_revision",
        "thermochemical_dataset",
        "model_or_eos",
        "sign_convention",
        "reference_state",
      ]) {
        requireComparableString(
          context[field],
          `comparison_context.${field}`,
          errors,
        );
      }
    }

    if (
      !Array.isArray(referenceCase.reference_outputs) ||
      referenceCase.reference_outputs.length === 0
    ) {
      errors.push(
        "reference_outputs must contain at least one output when comparison_status is comparable",
      );
    } else {
      referenceCase.reference_outputs.forEach(
        (output, index) => {
          if (!isObject(output)) {
            return;
          }

          if (
            typeof output.value !== "number" ||
            !Number.isFinite(output.value)
          ) {
            errors.push(
              `reference_outputs[${index}].value must be known when comparison_status is comparable`,
            );
          }

          requireComparableString(
            output.unit,
            `reference_outputs[${index}].unit`,
            errors,
          );
        },
      );
    }

    if (isObject(provenance)) {
      requireComparableString(
        provenance.detonex_commit,
        "provenance.detonex_commit",
        errors,
      );

      requireComparableString(
        provenance.input_hash,
        "provenance.input_hash",
        errors,
      );

      requireComparableString(
        provenance.reference_artifact_sha256,
        "provenance.reference_artifact_sha256",
        errors,
      );
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}