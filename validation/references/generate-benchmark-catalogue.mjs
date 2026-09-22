import { readPublicReferenceCase } from "./read-public-reference-case.mjs";
import { validateBenchmarkCatalogue } from "./validate-benchmark-catalogue.mjs";

async function generateCatalogue(paths) {
  const entries = [];
  for (const path of paths) {
    const { referenceCase, sha256 } = await readPublicReferenceCase(path);
    entries.push({
      case_id: referenceCase.case_id,
      reference_case_path: path,
      reference_case_sha256: sha256,
      status: "active",
    });
  }

  // Code-unit lexical ordering is independent of locale and argument order.
  entries.sort((left, right) =>
    left.case_id < right.case_id ? -1 : left.case_id > right.case_id ? 1 : 0,
  );
  const catalogue = {
    schema_version: "1.0.0",
    catalogue_scope: "public_non_sensitive",
    entries,
  };
  const validation = validateBenchmarkCatalogue(catalogue);
  if (!validation.valid) {
    throw new Error(
      `Generated benchmark catalogue failed validation:\n${validation.errors.join("\n")}`,
    );
  }
  process.stdout.write(`${JSON.stringify(catalogue, null, 2)}\n`);
}

const paths = process.argv.slice(2);
if (paths.length === 0) {
  console.error(
    "Usage: node validation/references/generate-benchmark-catalogue.mjs <public-reference-case.json> [more-public-reference-cases.json ...]",
  );
  process.exitCode = 2;
} else {
  try {
    await generateCatalogue(paths);
  } catch (error) {
    console.error(`Unable to generate benchmark catalogue: ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 1;
  }
}
