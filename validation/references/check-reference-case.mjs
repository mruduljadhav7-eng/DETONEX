import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

import { validateReferenceCase } from "./validate-reference-case.mjs";

const file = process.argv[2];

if (!file) {
  console.error(
    "Usage: node validation/references/check-reference-case.mjs <reference-case.json>",
  );
  process.exit(2);
}

const absolutePath = resolve(process.cwd(), file);

let parsed;

try {
  const raw = await readFile(absolutePath, "utf8");
  parsed = JSON.parse(raw);
} catch (error) {
  console.error(`Unable to read or parse ${file}`);
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
}

const result = validateReferenceCase(parsed);

if (!result.valid) {
  console.error(`INVALID: ${file}`);

  for (const error of result.errors) {
    console.error(`- ${error}`);
  }

  process.exit(1);
}

console.log(`OK: ${file}`);