import assert from "node:assert/strict";
import test from "node:test";

import {
  buildValidationReport,
} from "./build-validation-report.mjs";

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

function referenceCase() {
  return {
    schema_version: "1.0.0",
    case_id: "synthetic-example-001",
    data_sensitivity: "public",

    source: {
      name: "Synthetic public example",
      version: "1.0",
      source_case_id: "example-001",
      citation: "Synthetic validation test data",
      url: null,
      accessed_on: "2026-09-21",
    },

    conditions: {
      initial_temperature: {
        value: 25,
        unit: "example-temperature-unit",
      },
      initial_pressure: {
        value: 1,
        unit: "example-pressure-unit",
      },
      density: {
        value: 1,
        unit: "example-density-unit",
        basis: "reported_other",
      },
    },

    comparison_context: {
      case_revision: "rev-a",
      thermochemical_dataset:
        "synthetic-example-dataset",
      model_or_eos: "synthetic-example-model",
      sign_convention: "documented",
      reference_state: "documented",
    },

    reference_outputs: [
      {
        property: "example_metric",
        value: 100,
        unit: "example-unit",
        sign_convention: "documented",
        reference_state: "documented",
      },
    ],

    comparison_status: "comparable",

    comparison_notes:
      "Synthetic test metadata only.",

    provenance: {
      recorded_at: "2026-09-21T00:00:00Z",
      detonex_commit:
        "7f839bd54f7a60f426c6c43b5c0430682b2d8a52",
      input_hash: "synthetic-input-hash",
      reference_artifact_sha256:
        "0000000000000000000000000000000000000000000000000000000000000000",
    },
  };
}

function detonexContext() {
  const reference = referenceCase();
  const { case_revision, thermochemical_dataset, model_or_eos } = reference.comparison_context;
  return {
    schema_version: "1.0.0",
    conditions: reference.conditions,
    comparison_context: { case_revision, thermochemical_dataset, model_or_eos },
  };
}

function detonexOutputs() {
  return [
    {
      property: "example_metric",
      value: 102,
      unit: "example-unit",
      sign_convention: "documented",
      reference_state: "documented",
    },
  ];
}

function detonexProvenance() {
  return {
    recorded_at:
      "2026-09-21T01:00:00Z",

    detonex_commit:
      "1b52b8f9c3636c6247c01002dac64b5536565820",

    input_hash:
      "synthetic-recorded-output-input-hash",
  };
}
test("builds a comparable structured report", () => {
  const report = buildValidationReport({
    referenceCase: referenceCase(),
    detonexContext: detonexContext(),
    detonexOutputs: detonexOutputs(),
    inputEquivalence: equivalentInputs(),
  });

  assert.equal(report.valid, true);
  assert.equal(report.report_status, "complete");
  assert.equal(report.comparisons.length, 1);

  assert.equal(
    report.comparisons[0].status,
    "comparable",
  );

  assert.equal(
    report.comparisons[0].percent_difference,
    2,
  );

  assert.deepEqual(report.summary, {
    total: 1,
    comparable: 1,
    non_comparable: 0,
    by_status: {
      comparable: 1,
    },
  });
});

test("missing DETONEX property is reported", () => {
  const report = buildValidationReport({
    referenceCase: referenceCase(),
    detonexContext: detonexContext(),
    detonexOutputs: [],
    inputEquivalence: equivalentInputs(),
  });

  assert.equal(report.valid, true);

  assert.equal(
    report.comparisons[0].status,
    "missing_detonex",
  );

  assert.equal(report.summary.comparable, 0);
  assert.equal(report.summary.non_comparable, 1);
});

test("unit mismatch remains non-comparable", () => {
  const outputs = detonexOutputs();
  outputs[0].unit = "different-unit";

  const report = buildValidationReport({
    referenceCase: referenceCase(),
    detonexContext: detonexContext(),
    detonexOutputs: outputs,
    inputEquivalence: equivalentInputs(),
  });

  assert.equal(
    report.comparisons[0].status,
    "unit_mismatch",
  );

  assert.equal(
    Object.hasOwn(
      report.comparisons[0],
      "percent_difference",
    ),
    false,
  );
});

test("input mismatch propagates into report", () => {
  const inputs = equivalentInputs();
  inputs.density_basis = true;
  const context = detonexContext();
  context.conditions.density.basis = "loaded_charge";

  const report = buildValidationReport({
    referenceCase: referenceCase(),
    detonexContext: context,
    detonexOutputs: detonexOutputs(),
    inputEquivalence: inputs,
  });

  assert.equal(
    report.comparisons[0].status,
    "input_mismatch",
  );

  assert.equal(
    report.comparisons[0].mismatch_field,
    "density_basis",
  );
});

test("invalid reference case fails report generation", () => {
  const invalid = referenceCase();
  invalid.case_id = "";

  const report = buildValidationReport({
    referenceCase: invalid,
    detonexOutputs: detonexOutputs(),
    inputEquivalence: equivalentInputs(),
  });

  assert.equal(report.valid, false);

  assert.equal(
    report.report_status,
    "invalid_reference_case",
  );

  assert.ok(report.errors.length > 0);
  assert.deepEqual(report.comparisons, []);
});

test("duplicate DETONEX properties are rejected", () => {
  const duplicate = detonexOutputs();

  duplicate.push({
    ...duplicate[0],
  });

  const report = buildValidationReport({
    referenceCase: referenceCase(),
    detonexContext: detonexContext(),
    detonexOutputs: duplicate,
    inputEquivalence: equivalentInputs(),
  });

  assert.equal(report.valid, false);

  assert.equal(
    report.report_status,
    "invalid_detonex_outputs",
  );

  assert.ok(
    report.errors.some((error) =>
      error.includes("duplicates"),
    ),
  );
});

test(
  "keeps reference-case and DETONEX-run provenance separate",
  () => {
    const report =
      buildValidationReport({
        referenceCase: referenceCase(),
        detonexContext: detonexContext(),

        detonexOutputs:
          detonexOutputs(),

        inputEquivalence:
          equivalentInputs(),

        detonexProvenance:
          detonexProvenance(),
      });

    assert.equal(report.valid, true);

    assert.deepEqual(
      report.provenance,
      {
        reference_case: {
          recorded_at:
            "2026-09-21T00:00:00Z",

          detonex_commit:
            "7f839bd54f7a60f426c6c43b5c0430682b2d8a52",

          input_hash:
            "synthetic-input-hash",

          reference_artifact_sha256:
            "0000000000000000000000000000000000000000000000000000000000000000",
        },

        detonex_run: {
          recorded_at:
            "2026-09-21T01:00:00Z",

          detonex_commit:
            "1b52b8f9c3636c6247c01002dac64b5536565820",

          input_hash:
            "synthetic-recorded-output-input-hash",
        },
      },
    );
  },
);