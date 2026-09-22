import assert from "node:assert/strict";
import {
  mkdtemp,
  rm,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  fileURLToPath,
} from "node:url";
import {
  spawnSync,
} from "node:child_process";
import test from "node:test";

const cliPath = fileURLToPath(
  new URL(
    "./generate-validation-report.mjs",
    import.meta.url,
  ),
);

function referenceCase() {
  return {
    schema_version: "1.0.0",
    case_id: "synthetic-cli-example",
    data_sensitivity: "public",

    source: {
      name: "Synthetic CLI test source",
      version: "1.0",
      source_case_id: "synthetic-001",
      citation: "Synthetic test data only",
      url: null,
      accessed_on: "2026-09-21",
    },

    conditions: {
      initial_temperature: {
        value: 1,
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
      case_revision: "synthetic-rev-a",
      thermochemical_dataset:
        "synthetic-dataset",
      model_or_eos: "synthetic-model",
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
      "Synthetic CLI test only.",

    provenance: {
      recorded_at:
        "2026-09-21T00:00:00Z",

      detonex_commit:
        "1f08b4c496538210eddb8444c922e9eb6f5439d8",

      input_hash:
        "synthetic-cli-input-hash",

      reference_artifact_sha256:
        "0000000000000000000000000000000000000000000000000000000000000000",
    },
  };
}

function recordedOutputs() {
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
        "143653d202841bc3c1af4cab24857f79a9f06ccd",

      input_hash:
        "synthetic-cli-recorded-input-hash",
    },
  };
}
async function withTempDirectory(callback) {
  const directory = await mkdtemp(
    join(tmpdir(), "detonex-validation-"),
  );

  try {
    return await callback(directory);
  } finally {
    await rm(directory, {
      recursive: true,
      force: true,
    });
  }
}

test(
  "CLI emits a structured JSON validation report",
  async () => {
    await withTempDirectory(async (directory) => {
      const referencePath =
        join(directory, "reference.json");

      const outputsPath =
        join(directory, "outputs.json");

      await writeFile(
        referencePath,
        JSON.stringify(referenceCase()),
        "utf8",
      );

      await writeFile(
        outputsPath,
        JSON.stringify(recordedOutputs()),
        "utf8",
      );

      const result = spawnSync(
        process.execPath,
        [
          cliPath,
          referencePath,
          outputsPath,
        ],
        {
          encoding: "utf8",
        },
      );

      assert.equal(result.status, 0);
      assert.equal(result.stderr, "");

      const report =
        JSON.parse(result.stdout);

      assert.equal(report.valid, true);

      assert.equal(
        report.report_status,
        "complete",
      );

      assert.equal(
        report.case_id,
        "synthetic-cli-example",
      );

      assert.equal(
        report.comparisons[0].status,
        "comparable",
      );

      assert.equal(
        report.summary.comparable,
        1,
      );
      assert.equal(
  report.provenance
    .reference_case
    .detonex_commit,
  "1f08b4c496538210eddb8444c922e9eb6f5439d8",
);

assert.equal(
  report.provenance
    .detonex_run
    .detonex_commit,
  "143653d202841bc3c1af4cab24857f79a9f06ccd",
);

assert.equal(
  report.provenance
    .detonex_run
    .input_hash,
  "synthetic-cli-recorded-input-hash",
);
    });
  },
);

test(
  "CLI exits with failure for invalid reference metadata",
  async () => {
    await withTempDirectory(async (directory) => {
      const invalidReference =
        referenceCase();

      invalidReference.case_id = "";

      const referencePath =
        join(directory, "reference.json");

      const outputsPath =
        join(directory, "outputs.json");

      await writeFile(
        referencePath,
        JSON.stringify(invalidReference),
        "utf8",
      );

      await writeFile(
        outputsPath,
        JSON.stringify(recordedOutputs()),
        "utf8",
      );

      const result = spawnSync(
        process.execPath,
        [
          cliPath,
          referencePath,
          outputsPath,
        ],
        {
          encoding: "utf8",
        },
      );

      assert.equal(result.status, 1);

      const report =
        JSON.parse(result.stdout);

      assert.equal(report.valid, false);

      assert.equal(
        report.report_status,
        "invalid_reference_case",
      );
    });
  },
);
test(
  "CLI rejects invalid recorded output metadata",
  async () => {
    await withTempDirectory(
      async (directory) => {
        const referencePath =
          join(
            directory,
            "reference.json",
          );

        const outputsPath =
          join(
            directory,
            "outputs.json",
          );

        const invalidOutputs =
          recordedOutputs();

        delete invalidOutputs
          .input_equivalence
          .density_basis;

        await writeFile(
          referencePath,
          JSON.stringify(
            referenceCase(),
          ),
          "utf8",
        );

        await writeFile(
          outputsPath,
          JSON.stringify(
            invalidOutputs,
          ),
          "utf8",
        );

        const result = spawnSync(
          process.execPath,
          [
            cliPath,
            referencePath,
            outputsPath,
          ],
          {
            encoding: "utf8",
          },
        );

        assert.equal(
          result.status,
          1,
        );

        assert.equal(
          result.stderr,
          "",
        );

        const report =
          JSON.parse(
            result.stdout,
          );

        assert.equal(
          report.valid,
          false,
        );

        assert.equal(
          report.report_status,
          "invalid_recorded_output",
        );

        assert.equal(
          report.case_id,
          "synthetic-cli-example",
        );

        assert.deepEqual(
          report.comparisons,
          [],
        );

        assert.equal(
          report.summary,
          null,
        );

        assert.ok(
          report.errors.some(
            (error) =>
              error.includes(
                "input_equivalence.density_basis is required",
              ),
          ),
        );
      },
    );
  },
);
test(
  "CLI rejects malformed JSON input",
  async () => {
    await withTempDirectory(async (directory) => {
      const referencePath =
        join(directory, "reference.json");

      const outputsPath =
        join(directory, "outputs.json");

      await writeFile(
        referencePath,
        "{ invalid json",
        "utf8",
      );

      await writeFile(
        outputsPath,
        JSON.stringify(recordedOutputs()),
        "utf8",
      );

      const result = spawnSync(
        process.execPath,
        [
          cliPath,
          referencePath,
          outputsPath,
        ],
        {
          encoding: "utf8",
        },
      );

      assert.equal(result.status, 1);

      assert.match(
        result.stderr,
        /Unable to read or parse reference case/,
      );
    });
  },
);

test(
  "CLI requires both input paths",
  () => {
    const result = spawnSync(
      process.execPath,
      [cliPath],
      {
        encoding: "utf8",
      },
    );

    assert.equal(result.status, 2);

    assert.match(
      result.stderr,
      /Usage:/,
    );
  },
);