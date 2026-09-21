import assert from "node:assert/strict";
import test from "node:test";

import {
  classifyComparison,
} from "./classify-comparability.mjs";

function equivalentInputs() {
  return {
    initial_temperature: true,
    initial_pressure: true,
    density: true,
    density_basis: true,
    case_revision: true,
    thermochemical_dataset: true,
    model_or_eos: true,
  };
}

function baseCase() {
  return {
    detonex: {
      value: 102,
      unit: "example-unit",
      sign_convention: "documented-convention",
      reference_state: "documented-state",
    },
    reference: {
      value: 100,
      unit: "example-unit",
      sign_convention: "documented-convention",
      reference_state: "documented-state",
    },
    input_equivalence: equivalentInputs(),
  };
}

test("matching metadata is comparable", () => {
  const result = classifyComparison(baseCase());

  assert.equal(result.status, "comparable");
  assert.equal(result.comparable, true);
  assert.equal(result.difference, 2);
  assert.equal(result.percent_difference, 2);
});

test("missing reference value is classified", () => {
  const input = baseCase();
  input.reference.value = null;

  const result = classifyComparison(input);

  assert.equal(result.status, "missing_reference");
  assert.equal(result.comparable, false);
});

test("missing DETONEX value is classified", () => {
  const input = baseCase();
  input.detonex.value = null;

  const result = classifyComparison(input);

  assert.equal(result.status, "missing_detonex");
  assert.equal(result.comparable, false);
});

test("input mismatch prevents comparison", () => {
  const input = baseCase();
  input.input_equivalence.density_basis = false;

  const result = classifyComparison(input);

  assert.equal(result.status, "input_mismatch");
  assert.equal(
    result.mismatch_field,
    "density_basis",
  );
});

test("unknown input equivalence is insufficient metadata", () => {
  const input = baseCase();
  input.input_equivalence.case_revision = null;

  const result = classifyComparison(input);

  assert.equal(result.status, "insufficient_metadata");
});

test("unit mismatch prevents percentage comparison", () => {
  const input = baseCase();
  input.reference.unit = "different-unit";

  const result = classifyComparison(input);

  assert.equal(result.status, "unit_mismatch");
  assert.equal(result.comparable, false);
  assert.equal(
    Object.hasOwn(result, "percent_difference"),
    false,
  );
});

test("sign convention mismatch is classified", () => {
  const input = baseCase();
  input.reference.sign_convention =
    "different-convention";

  const result = classifyComparison(input);

  assert.equal(
    result.status,
    "sign_convention_mismatch",
  );
});

test("reference state mismatch is classified", () => {
  const input = baseCase();
  input.reference.reference_state =
    "different-state";

  const result = classifyComparison(input);

  assert.equal(
    result.status,
    "reference_state_mismatch",
  );
});

test("zero reference remains comparable without percentage", () => {
  const input = baseCase();

  input.detonex.value = 1;
  input.reference.value = 0;

  const result = classifyComparison(input);

  assert.equal(result.status, "comparable");
  assert.equal(result.difference, 1);
  assert.equal(result.percent_difference, null);
  assert.equal(
    result.percent_difference_reason,
    "not_defined_for_zero_reference",
  );
});