const INPUT_KEYS = [
  "initial_temperature",
  "initial_pressure",
  "density",
  "density_basis",
  "case_revision",
  "thermochemical_dataset",
  "model_or_eos",
];

function isFiniteNumber(value) {
  return typeof value === "number" && Number.isFinite(value);
}

function hasText(value) {
  return typeof value === "string" && value.trim().length > 0;
}

export function classifyComparison(input) {
  const detonex = input?.detonex ?? {};
  const reference = input?.reference ?? {};
  const inputEquivalence = input?.input_equivalence ?? {};

  if (!isFiniteNumber(reference.value)) {
    return result("missing_reference");
  }

  if (!isFiniteNumber(detonex.value)) {
    return result("missing_detonex");
  }

  for (const key of INPUT_KEYS) {
    if (inputEquivalence[key] === false) {
      return result("input_mismatch", {
        mismatch_field: key,
      });
    }
  }

  for (const key of INPUT_KEYS) {
    if (inputEquivalence[key] !== true) {
      return result("insufficient_metadata", {
        missing_field: `input_equivalence.${key}`,
      });
    }
  }

  if (!hasText(detonex.unit) || !hasText(reference.unit)) {
    return result("insufficient_metadata", {
      missing_field: "unit",
    });
  }

  if (detonex.unit !== reference.unit) {
    return result("unit_mismatch");
  }

  if (
    !hasText(detonex.sign_convention) ||
    !hasText(reference.sign_convention)
  ) {
    return result("insufficient_metadata", {
      missing_field: "sign_convention",
    });
  }

  if (
    detonex.sign_convention !==
    reference.sign_convention
  ) {
    return result("sign_convention_mismatch");
  }

  if (
    !hasText(detonex.reference_state) ||
    !hasText(reference.reference_state)
  ) {
    return result("insufficient_metadata", {
      missing_field: "reference_state",
    });
  }

  if (
    detonex.reference_state !==
    reference.reference_state
  ) {
    return result("reference_state_mismatch");
  }

  const difference = detonex.value - reference.value;

  if (reference.value === 0) {
    return result("comparable", {
      difference,
      percent_difference: null,
      percent_difference_reason:
        "not_defined_for_zero_reference",
    });
  }

  return result("comparable", {
    difference,
    percent_difference:
      (difference / Math.abs(reference.value)) * 100,
    percent_difference_reason: null,
  });
}

function result(status, extra = {}) {
  return {
    status,
    comparable: status === "comparable",
    ...extra,
  };
}