import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import { validateReferenceCase } from "./validate-reference-case.mjs";

async function loadTemplate() {
  const raw = await readFile(
    new URL(
      "./public/reference-case.template.json",
      import.meta.url,
    ),
    "utf8",
  );

  return JSON.parse(raw);
}

test("public template is structurally valid", async () => {
  const referenceCase = await loadTemplate();

  const result = validateReferenceCase(referenceCase);

  assert.equal(result.valid, true);
  assert.equal(
    referenceCase.comparison_status,
    "insufficient_metadata",
  );
});

test("empty object is rejected", () => {
  const result = validateReferenceCase({});

  assert.equal(result.valid, false);
  assert.ok(result.errors.length > 0);
});

test("template cannot be marked comparable without metadata", async () => {
  const referenceCase = await loadTemplate();

  referenceCase.comparison_status = "comparable";

  const result = validateReferenceCase(referenceCase);

  assert.equal(result.valid, false);
  assert.ok(
    result.errors.some((error) =>
      error.includes("source.version"),
    ),
  );
  assert.ok(
    result.errors.some((error) =>
      error.includes("conditions.initial_temperature"),
    ),
  );
});

test("unknown comparison status is rejected", async () => {
  const referenceCase = await loadTemplate();

  referenceCase.comparison_status = "not-a-real-status";

  const result = validateReferenceCase(referenceCase);

  assert.equal(result.valid, false);
  assert.ok(
    result.errors.some((error) =>
      error.includes("comparison_status"),
    ),
  );
});

test("complete synthetic metadata can be marked comparable", async () => {
  const referenceCase = await loadTemplate();

  referenceCase.case_id = "public-example-001";

  referenceCase.source = {
    name: "Public example source",
    version: "1.0",
    source_case_id: "example-case-001",
    citation: "Public example citation",
    url: null,
    accessed_on: "2026-09-21",
  };

  referenceCase.conditions = {
    initial_temperature: {
      value: 25,
      unit: "degC",
    },
    initial_pressure: {
      value: 101.325,
      unit: "kPa",
    },
    density: {
      value: 1,
      unit: "g/cm3",
      basis: "reported_other",
    },
  };

  referenceCase.comparison_context = {
    case_revision: "rev-a",
    thermochemical_dataset: "public-example-dataset",
    model_or_eos: "public-example-model",
    sign_convention: "documented",
    reference_state: "documented",
  };

  referenceCase.reference_outputs = [
    {
      property: "example_metric",
      value: 1,
      unit: "dimensionless",
      sign_convention: "documented",
      reference_state: "documented",
    },
  ];

  referenceCase.comparison_status = "comparable";

  referenceCase.provenance = {
    recorded_at: "2026-09-21T00:00:00Z",
    detonex_commit:
      "f19f37e890bb27927298db49dcc088b7c4751ba9",
    input_hash: "synthetic-example-input-hash",
    reference_artifact_sha256:
      "0000000000000000000000000000000000000000000000000000000000000000",
  };

  const result = validateReferenceCase(referenceCase);

  assert.deepEqual(result.errors, []);
  assert.equal(result.valid, true);
});