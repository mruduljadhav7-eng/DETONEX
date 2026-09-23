import { readFile } from "node:fs/promises";

import { validateParameterCoverage } from "./validate-parameter-coverage.mjs";

async function checkCoverage(path) {
  let specification;
  try {
    specification = JSON.parse(await readFile(path, "utf8"));
  } catch (error) {
    throw new Error("Unable to read or parse parameter coverage: " + path + "\n" + error.message);
  }
  const validation = validateParameterCoverage(specification);
  if (!validation.valid) {
    throw new Error("Parameter coverage failed validation:\n" + validation.errors.join("\n"));
  }
  process.stdout.write([
    "OK: parameter coverage specification valid",
    "Parameters: " + specification.parameters.length,
    "Structured outputs: " + specification.structured_outputs.length,
    "Visualizations: " + specification.visualizations.length,
    "Source families: " + specification.source_families.length,
    "",
  ].join("\n"));
}

const args = process.argv.slice(2);
if (args.length !== 1 || !args[0]) {
  console.error("Usage: node validation/references/check-parameter-coverage.mjs <parameter-coverage.json>");
  process.exitCode = 2;
} else {
  try {
    await checkCoverage(args[0]);
  } catch (error) {
    console.error("Unable to check parameter coverage: " + (error instanceof Error ? error.message : String(error)));
    process.exitCode = 1;
  }
}
