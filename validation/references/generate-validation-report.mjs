import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { validateDetonexComparisonContext } from "./validate-detonex-comparison-context.mjs";

import {
  buildValidationReport,
} from "./build-validation-report.mjs";

import {
  validateRecordedOutput,
} from "./validate-recorded-output.mjs";

import {
  validateValidationReport,
} from "./validate-validation-report.mjs";

const referenceCasePath = process.argv[2];
const recordedOutputsPath = process.argv[3];
const comparisonContextPath = process.argv[4];

if (!referenceCasePath || !recordedOutputsPath || process.argv.length > 5) {
  console.error(
    "Usage: node validation/references/generate-validation-report.mjs <reference-case.json> <recorded-outputs.json> [detonex-comparison-context.json]",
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
  const reportValidation =
    validateValidationReport(report);

  if (!reportValidation.valid) {
    console.error(
      "Internal error: generated validation report failed validation; report was not written to stdout.",
    );

    for (const error of reportValidation.errors) {
      console.error(`- ${error}`);
    }

    process.exitCode = 1;
    return;
  }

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
  let detonexContext = null;
  if (comparisonContextPath) {
    detonexContext = await readJson(comparisonContextPath, "DETONEX comparison context");
    const contextValidation = validateDetonexComparisonContext(detonexContext);
    if (!contextValidation.valid) {
      console.error("DETONEX comparison context failed validation:");
      for (const error of contextValidation.errors) console.error(error);
      process.exit(1);
    }
  }
  const report =
    buildValidationReport({
      referenceCase,

      detonexOutputs:
        recordedOutputs.detonex_outputs,

      detonexContext,

      detonexProvenance:
        recordedOutputs.provenance,
    });

  writeReport(report);

  if (!report.valid) {
    process.exitCode = 1;
  }
}