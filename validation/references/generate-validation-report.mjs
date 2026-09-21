import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

import {
  buildValidationReport,
} from "./build-validation-report.mjs";

const referenceCasePath = process.argv[2];
const recordedOutputsPath = process.argv[3];

if (!referenceCasePath || !recordedOutputsPath) {
  console.error(
    "Usage: node validation/references/generate-validation-report.mjs <reference-case.json> <recorded-outputs.json>",
  );

  process.exit(2);
}

async function readJson(path, label) {
  const absolutePath = resolve(process.cwd(), path);

  try {
    const raw = await readFile(absolutePath, "utf8");
    return JSON.parse(raw);
  } catch (error) {
    console.error(`Unable to read or parse ${label}: ${path}`);
    console.error(
      error instanceof Error
        ? error.message
        : String(error),
    );

    process.exit(1);
  }
}

const referenceCase = await readJson(
  referenceCasePath,
  "reference case",
);

const recordedOutputs = await readJson(
  recordedOutputsPath,
  "recorded outputs",
);

const report = buildValidationReport({
  referenceCase,
  detonexOutputs:
    recordedOutputs?.detonex_outputs,
  inputEquivalence:
    recordedOutputs?.input_equivalence,
});

process.stdout.write(
  `${JSON.stringify(report, null, 2)}\n`,
);

if (!report.valid) {
  process.exitCode = 1;
}