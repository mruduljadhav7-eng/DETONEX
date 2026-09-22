import { readFile } from "node:fs/promises";

import { readPublicReferenceCase } from "./read-public-reference-case.mjs";
import { validateBenchmarkCatalogue } from "./validate-benchmark-catalogue.mjs";

async function checkCatalogue(path) {
  let catalogue;
  try {
    catalogue = JSON.parse(await readFile(path, "utf8"));
  } catch (error) {
    throw new Error(`Unable to read or parse catalogue: ${path}\n${error.message}`);
  }
  const validation = validateBenchmarkCatalogue(catalogue);
  if (!validation.valid) {
    throw new Error(
      `Benchmark catalogue failed validation:\n${validation.errors.join("\n")}`,
    );
  }

  // Retired entries retain identity obligations and are checked too.
  for (const entry of catalogue.entries) {
    const { referenceCase } = await readPublicReferenceCase(
      entry.reference_case_path, entry.reference_case_sha256,
    );
    if (referenceCase.case_id !== entry.case_id) {
      throw new Error(`case_id mismatch for reference case: ${entry.reference_case_path}`);
    }
  }

  process.stdout.write(
    catalogue.entries.length === 0
      ? "OK: empty structural catalogue template (no benchmarks validated)\n"
      : `OK: benchmark catalogue (${catalogue.entries.length} entries checked)\n`,
  );
}

const args = process.argv.slice(2);
if (args.length !== 1 || !args[0]) {
  console.error(
    "Usage: node validation/references/check-benchmark-catalogue.mjs <benchmark-catalogue.json>",
  );
  process.exitCode = 2;
} else {
  try {
    await checkCatalogue(args[0]);
  } catch (error) {
    console.error(`Unable to check benchmark catalogue: ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 1;
  }
}
