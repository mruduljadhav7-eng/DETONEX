import { validateDetonexComparisonContext } from "./validate-detonex-comparison-context.mjs";

const finite = (value) => typeof value === "number" && Number.isFinite(value);
const hasText = (value) => typeof value === "string" && value.trim().length > 0;
const knownBases = new Set(["loaded_charge", "theoretical_mixture", "reported_other", "not_applicable"]);

function textCheck(left, right) {
  if (!hasText(left) || !hasText(right)) return "missing";
  return left === right ? "match" : "mismatch";
}

function quantityCheck(left, right) {
  if (!finite(left?.value) || !finite(right?.value)
      || !hasText(left?.unit) || !hasText(right?.unit)) return "missing";
  return left.value === right.value && left.unit === right.unit ? "match" : "mismatch";
}

export function evaluateComparisonGate({
  referenceCase, detonexContext, detonexOutput, referenceOutput,
} = {}) {
  const reference = referenceCase?.conditions;
  const actual = detonexContext?.conditions;
  const leftDensity = reference?.density;
  const rightDensity = actual?.density;
  const basis = !knownBases.has(leftDensity?.basis) || !knownBases.has(rightDensity?.basis)
    ? "missing" : textCheck(leftDensity.basis, rightDensity.basis);
  const bothNotApplicable = leftDensity?.basis === "not_applicable"
    && rightDensity?.basis === "not_applicable";
  const density = bothNotApplicable && leftDensity.value === null && leftDensity.unit === null
    && rightDensity.value === null && rightDensity.unit === null
    ? "not_applicable" : quantityCheck(leftDensity, rightDensity);

  // Fixed precedence: missing values first, then metadata in this order.
  // All checks are returned, even when an earlier check blocks eligibility.
  const checks = [
    { check_id: "reference_value", status: finite(referenceOutput?.value) ? "match" : "missing" },
    { check_id: "detonex_value", status: finite(detonexOutput?.value) ? "match" : "missing" },
    { check_id: "initial_temperature", status: quantityCheck(reference?.initial_temperature, actual?.initial_temperature) },
    { check_id: "initial_pressure", status: quantityCheck(reference?.initial_pressure, actual?.initial_pressure) },
    { check_id: "density_basis", status: bothNotApplicable ? "not_applicable" : basis },
    { check_id: "density", status: density },
    ...["case_revision", "thermochemical_dataset", "model_or_eos"].map((field) => ({
      check_id: field,
      status: textCheck(referenceCase?.comparison_context?.[field], detonexContext?.comparison_context?.[field]),
    })),
    { check_id: "output_unit", status: textCheck(referenceOutput?.unit, detonexOutput?.unit) },
    { check_id: "sign_convention", status: textCheck(referenceOutput?.sign_convention, detonexOutput?.sign_convention) },
    { check_id: "reference_state", status: textCheck(referenceOutput?.reference_state, detonexOutput?.reference_state) },
    // Specific missing/mismatched fields above take precedence over this
    // structural backstop (wrong version, unexpected fields, invalid types).
    { check_id: "detonex_context", status: validateDetonexComparisonContext(detonexContext).valid ? "match" : "missing" },
  ];
  const blocking = checks.find((check) => check.status === "missing" || check.status === "mismatch");
  let status = "comparable";
  if (blocking?.check_id === "reference_value") status = "missing_reference";
  else if (blocking?.check_id === "detonex_value") status = "missing_detonex";
  else if (blocking?.status === "missing") status = "insufficient_metadata";
  else if (blocking) {
    status = {
      output_unit: "unit_mismatch",
      sign_convention: "sign_convention_mismatch",
      reference_state: "reference_state_mismatch",
    }[blocking.check_id] ?? "input_mismatch";
  }
  return { eligible: !blocking, status, blocking_check: blocking?.check_id ?? null, checks };
}

// The official comparison path never consumes caller-supplied equivalence
// booleans or a precomputed eligibility flag.
export function classifyGatedComparison(input) {
  const evaluated = evaluateComparisonGate(input);
  const { eligible, status, blocking_check } = evaluated;
  const result = { status, comparable: eligible, gate: { eligible, status, blocking_check } };
  if (status === "input_mismatch") result.mismatch_field = blocking_check;
  if (status === "insufficient_metadata") {
    result.missing_field = blocking_check === "output_unit" ? "unit" : blocking_check;
  }
  if (!eligible) return result;

  const referenceValue = input.referenceOutput.value;
  const difference = input.detonexOutput.value - referenceValue;
  return {
    ...result,
    difference,
    percent_difference: referenceValue === 0 ? null : (difference / Math.abs(referenceValue)) * 100,
    percent_difference_reason: referenceValue === 0 ? "not_defined_for_zero_reference" : null,
  };
}
