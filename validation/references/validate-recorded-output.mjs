const EQUIVALENCE_FIELDS = [
  "initial_temperature",
  "initial_pressure",
  "density",
  "density_basis",
  "case_revision",
  "thermochemical_dataset",
  "model_or_eos",
];

const TOP_LEVEL_FIELDS = new Set([
  "schema_version",
  "detonex_outputs",
  "input_equivalence",
  "provenance",
]);

const OUTPUT_FIELDS = new Set([
  "property",
  "value",
  "unit",
  "sign_convention",
  "reference_state",
]);

const PROVENANCE_FIELDS = new Set([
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

function isNullableFiniteNumber(value) {
  return (
    value === null ||
    (
      typeof value === "number" &&
      Number.isFinite(value)
    )
  );
}

function isNullableBoolean(value) {
  return (
    value === null ||
    typeof value === "boolean"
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

export function validateRecordedOutput(
  recordedOutput,
) {
  const errors = [];

  if (!isObject(recordedOutput)) {
    return {
      valid: false,
      errors: [
        "Recorded output must be a JSON object",
      ],
    };
  }

  rejectUnexpectedKeys(
    recordedOutput,
    TOP_LEVEL_FIELDS,
    "recorded_output",
    errors,
  );

  if (
    recordedOutput.schema_version !== "1.0.0"
  ) {
    errors.push(
      `schema_version must equal "1.0.0"`,
    );
  }

  const outputs =
    recordedOutput.detonex_outputs;

  if (!Array.isArray(outputs)) {
    errors.push(
      "detonex_outputs must be an array",
    );
  } else {
    const seenProperties = new Set();

    outputs.forEach((output, index) => {
      const path =
        `detonex_outputs[${index}]`;

      if (!isObject(output)) {
        errors.push(
          `${path} must be an object`,
        );
        return;
      }

      rejectUnexpectedKeys(
        output,
        OUTPUT_FIELDS,
        path,
        errors,
      );

      if (
        !isNonEmptyString(output.property)
      ) {
        errors.push(
          `${path}.property must be a non-empty string`,
        );
      } else if (
        seenProperties.has(output.property)
      ) {
        errors.push(
          `${path}.property duplicates "${output.property}"`,
        );
      } else {
        seenProperties.add(output.property);
      }

      if (!("value" in output)) {
        errors.push(
          `${path}.value is required`,
        );
      } else if (
        !isNullableFiniteNumber(
          output.value,
        )
      ) {
        errors.push(
          `${path}.value must be a finite number or null`,
        );
      }

      for (const field of [
        "unit",
        "sign_convention",
        "reference_state",
      ]) {
        if (!(field in output)) {
          errors.push(
            `${path}.${field} is required`,
          );
        } else if (
          !isNullableString(output[field])
        ) {
          errors.push(
            `${path}.${field} must be a string or null`,
          );
        }
      }
    });
  }

  const equivalence =
    recordedOutput.input_equivalence;

  if (!isObject(equivalence)) {
    errors.push(
      "input_equivalence must be an object",
    );
  } else {
    rejectUnexpectedKeys(
      equivalence,
      new Set(EQUIVALENCE_FIELDS),
      "input_equivalence",
      errors,
    );

    for (
      const field of EQUIVALENCE_FIELDS
    ) {
      if (!(field in equivalence)) {
        errors.push(
          `input_equivalence.${field} is required`,
        );
      } else if (
        !isNullableBoolean(
          equivalence[field],
        )
      ) {
        errors.push(
          `input_equivalence.${field} must be boolean or null`,
        );
      }
    }
  }

  const provenance =
    recordedOutput.provenance;

  if (!isObject(provenance)) {
    errors.push(
      "provenance must be an object",
    );
  } else {
    rejectUnexpectedKeys(
      provenance,
      PROVENANCE_FIELDS,
      "provenance",
      errors,
    );

    if (
      !isNonEmptyString(
        provenance.recorded_at,
      )
    ) {
      errors.push(
        "provenance.recorded_at must be a non-empty string",
      );
    }

    if (
      typeof provenance.detonex_commit !==
        "string" ||
      !/^[0-9a-f]{40}$/.test(
        provenance.detonex_commit,
      )
    ) {
      errors.push(
        "provenance.detonex_commit must be a 40-character lowercase hexadecimal commit SHA",
      );
    }

    if (
      !isNonEmptyString(
        provenance.input_hash,
      )
    ) {
      errors.push(
        "provenance.input_hash must be a non-empty string",
      );
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}