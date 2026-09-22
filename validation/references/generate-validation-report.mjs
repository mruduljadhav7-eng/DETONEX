import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

import {
  buildValidationReport,
} from "./build-validation-report.mjs";

import {
  validateRecordedOutput,
} from "./validate-recorded-output.mjs";

const referenceCasePath = process.argv[2];
const recordedOutputsPath = process.argv[3];

if (!referenceCasePath || !recordedOutputsPath) {
  console.error(
    "Usage: node validation/references/generate-validation-report.mjs <reference-case.json> <recorded-outputs.json>",
  );

  process.exit(2);
}

async function readJson(path, label) {
  const absolutePath = resolve(
    process.cwd(),
    path,
  );

  try {
    const raw = await readFile(
      absolutePath,
      "utf8",
    );

    return JSON.parse(raw);
  } catch (error) {
    console.error(
      `Unable to read or parse ${label}: ${path}`,
    );

    console.error(
      error instanceof Error
        ? error.message
        : String(error),
    );

    process.exit(1);
  }
}

function writeReport(report) {
  process.stdout.write(
    `${JSON.stringify(report, null, 2)}\n`,
  );
}

const referenceCase = await readJson(
  referenceCasePath,
  "reference case",
);

const recordedOutputs = await readJson(
  recordedOutputsPath,
  "recorded outputs",
);

const recordedOutputValidation =
  validateRecordedOutput(
    recordedOutputs,
  );

if (!recordedOutputValidation.valid) {
  writeReport({
    valid: false,
    report_status:
      "invalid_recorded_output",

    case_id:
      typeof referenceCase?.case_id ===
      "string"
        ? referenceCase.case_id
        : null,

    errors:
      recordedOutputValidation.errors,

    comparisons: [],
    summary: null,
  });

  process.exitCode = 1;
} else {
  const report =
    buildValidationReport({
      referenceCase,

      detonexOutputs:
        recordedOutputs.detonex_outputs,

      inputEquivalence:
        recordedOutputs.input_equivalence,

      detonexProvenance:
        recordedOutputs.provenance,
    });

  writeReport(report);

  if (!report.valid) {
    process.exitCode = 1;
  }
}