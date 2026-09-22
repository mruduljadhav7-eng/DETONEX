import assert from "node:assert/strict";
import {
  readFile,
} from "node:fs/promises";
import {
  fileURLToPath,
} from "node:url";
import test from "node:test";

import {
  validateValidationReport,
} from "./validate-validation-report.mjs";

const schemaPath = fileURLToPath(
  new URL(
    "./schema/validation-report.schema.json",
    import.meta.url,
  ),
);

function validCompleteReport() {
  return {
    valid: true,
    report_status: "complete",
    case_id: "synthetic-report-example",
    declared_case_status: "comparable",

    comparisons: [
      {
        property: "example_metric",

        detonex: {
          value: 102,
          unit: "example-unit",
        },

        reference: {
          value: 100,
          unit: "example-unit",
        },

        status: "comparable",
        comparable: true,
        difference: 2,
        percent_difference: 2,
        percent_difference_reason: null,
      },
    ],

    summary: {
      total: 1,
      comparable: 1,
      non_comparable: 0,

      by_status: {
        comparable: 1,
      },
    },

    provenance: {
      reference_case: {
        recorded_at:
          "2026-09-21T00:00:00Z",

        detonex_commit:
          "1b52b8f9c3636c6247c01002dac64b5536565820",

        input_hash:
          "synthetic-reference-input-hash",

        reference_artifact_sha256:
          "0000000000000000000000000000000000000000000000000000000000000000",
      },

      detonex_run: {
        recorded_at:
          "2026-09-21T01:00:00Z",

        detonex_commit:
          "347f82af84c87f8b3822f84bc150df76b18abf05",

        input_hash:
          "synthetic-run-input-hash",
      },
    },
  };
}

function validInvalidReport() {
  return {
    valid: false,
    report_status:
      "invalid_recorded_output",
    case_id:
      "synthetic-report-example",

    errors: [
      "synthetic validation error",
    ],

    comparisons: [],
    summary: null,
  };
}

test(
  "validation-report JSON schema is parseable",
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
      schema.$id,
      "https://detonex.local/validation/validation-report.schema.json",
    );
  },
);

test(
  "complete synthetic validation report is valid",
  () => {
    const result =
      validateValidationReport(
        validCompleteReport(),
      );

    assert.equal(result.valid, true);
    assert.deepEqual(result.errors, []);
  },
);

test(
  "invalid-report form is valid",
  () => {
    const result =
      validateValidationReport(
        validInvalidReport(),
      );

    assert.equal(result.valid, true);
    assert.deepEqual(result.errors, []);
  },
);

test(
  "empty object is rejected",
  () => {
    const result =
      validateValidationReport({});

    assert.equal(result.valid, false);

    assert.ok(
      result.errors.some((error) =>
        error.includes(
          "valid must be boolean",
        ),
      ),
    );
  },
);

test(
  "summary total must match comparisons",
  () => {
    const report =
      validCompleteReport();

    report.summary.total = 2;

    const result =
      validateValidationReport(report);

    assert.equal(result.valid, false);

    assert.ok(
      result.errors.some((error) =>
        error.includes(
          "summary.total must equal comparisons.length",
        ),
      ),
    );
  },
);

test(
  "comparison status and comparable flag must agree",
  () => {
    const report =
      validCompleteReport();

    report.comparisons[0].comparable =
      false;

    const result =
      validateValidationReport(report);

    assert.equal(result.valid, false);

    assert.ok(
      result.errors.some((error) =>
        error.includes(
          "comparable must match status",
        ),
      ),
    );
  },
);

test(
  "non-finite comparison difference is rejected",
  () => {
    const report =
      validCompleteReport();

    report.comparisons[0].difference =
      Number.NaN;

    const result =
      validateValidationReport(report);

    assert.equal(result.valid, false);

    assert.ok(
      result.errors.some((error) =>
        error.includes(
          "difference must be a finite number",
        ),
      ),
    );
  },
);

test(
  "invalid DETONEX-run commit provenance is rejected",
  () => {
    const report =
      validCompleteReport();

    report.provenance
      .detonex_run
      .detonex_commit =
        "not-a-commit";

    const result =
      validateValidationReport(report);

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

test(
  "unexpected report field is rejected",
  () => {
    const report =
      validCompleteReport();

    report.unexpected_field = true;

    const result =
      validateValidationReport(report);

    assert.equal(result.valid, false);

    assert.ok(
      result.errors.some((error) =>
        error.includes(
          "report.unexpected_field is not allowed",
        ),
      ),
    );
  },
);