import assert from "node:assert/strict";
import {
  readFile,
} from "node:fs/promises";
import {
  fileURLToPath,
} from "node:url";
import test from "node:test";

import {
  validateRecordedOutput,
} from "./validate-recorded-output.mjs";

const schemaPath = fileURLToPath(
  new URL(
    "./schema/recorded-output.schema.json",
    import.meta.url,
  ),
);

function validRecordedOutput() {
  return {
    schema_version: "1.0.0",

    detonex_outputs: [
      {
        property: "example_metric",
        value: 102,
        unit: "example-unit",
        sign_convention: "documented",
        reference_state: "documented",
      },
    ],

    input_equivalence: {
      initial_temperature: true,
      initial_pressure: true,
      density: true,
      density_basis: true,
      case_revision: true,
      thermochemical_dataset: true,
      model_or_eos: true,
    },

    provenance: {
      recorded_at:
        "2026-09-21T00:00:00Z",

      detonex_commit:
        "acd66656525362ae9b0fbf4d029ae24db54153ed",

      input_hash:
        "synthetic-recorded-input-hash",
    },
  };
}

test(
  "recorded-output JSON schema is parseable and versioned",
  async () => {
    const raw = await readFile(
      schemaPath,
      "utf8",
    );

    const schema = JSON.parse(raw);

    assert.equal(
      schema.$schema,
      "https://json-schema.org/draft/2020-12/schema",
    );

    assert.equal(
      schema.properties.schema_version.const,
      "1.0.0",
    );
  },
);

test(
  "complete synthetic recorded output is valid",
  () => {
    const result =
      validateRecordedOutput(
        validRecordedOutput(),
      );

    assert.equal(result.valid, true);
    assert.deepEqual(result.errors, []);
  },
);

test(
  "empty object is rejected",
  () => {
    const result =
      validateRecordedOutput({});

    assert.equal(result.valid, false);
    assert.ok(result.errors.length > 0);
  },
);

test(
  "duplicate output property is rejected",
  () => {
    const input =
      validRecordedOutput();

    input.detonex_outputs.push({
      ...input.detonex_outputs[0],
    });

    const result =
      validateRecordedOutput(input);

    assert.equal(result.valid, false);

    assert.ok(
      result.errors.some((error) =>
        error.includes("duplicates"),
      ),
    );
  },
);

test(
  "non-finite recorded value is rejected",
  () => {
    const input =
      validRecordedOutput();

    input.detonex_outputs[0].value =
      Number.NaN;

    const result =
      validateRecordedOutput(input);

    assert.equal(result.valid, false);

    assert.ok(
      result.errors.some((error) =>
        error.includes(
          "finite number or null",
        ),
      ),
    );
  },
);

test(
  "missing equivalence field is rejected",
  () => {
    const input =
      validRecordedOutput();

    delete input.input_equivalence
      .density_basis;

    const result =
      validateRecordedOutput(input);

    assert.equal(result.valid, false);

    assert.ok(
      result.errors.some((error) =>
        error.includes(
          "input_equivalence.density_basis is required",
        ),
      ),
    );
  },
);

test(
  "unknown metadata may be represented by null",
  () => {
    const input =
      validRecordedOutput();

    input.detonex_outputs[0].value =
      null;

    input.detonex_outputs[0].unit =
      null;

    input.detonex_outputs[0]
      .sign_convention = null;

    input.detonex_outputs[0]
      .reference_state = null;

    input.input_equivalence
      .model_or_eos = null;

    const result =
      validateRecordedOutput(input);

    assert.equal(result.valid, true);
  },
);

test(
  "invalid commit provenance is rejected",
  () => {
    const input =
      validRecordedOutput();

    input.provenance.detonex_commit =
      "not-a-commit";

    const result =
      validateRecordedOutput(input);

    assert.equal(result.valid, false);

    assert.ok(
      result.errors.some((error) =>
        error.includes(
          "40-character lowercase hexadecimal",
        ),
      ),
    );
  },
);