import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";

import { validateReferenceCase } from "./validate-reference-case.mjs";
import { validateRecordedOutput } from "./validate-recorded-output.mjs";
import {
  emitReproducibilityManifest,
} from "./emit-reproducibility-manifest.mjs";

async function readArtifact(path, label) {
  try {
    return await readFile(path);
  } catch (error) {
    throw new Error(`Unable to read ${label}: ${path}\n${error.message}`);
  }
}

function parseJson(bytes, label) {
  try {
    return JSON.parse(bytes.toString("utf8"));
  } catch (error) {
    throw new Error(`Unable to parse ${label} JSON: ${error.message}`);
  }
}

function requireValid(result, label) {
  if (!result.valid) {
    throw new Error(
      `${label} failed validation:\n${result.errors.join("\n")}`,
    );
  }
}

function sha256(bytes) {
  return createHash("sha256").update(bytes).digest("hex");
}

async function generateManifest(referencePath, recordedPath, snapshotPath) {
  // Parse and hash the same read of each artifact. Never reserialize for hashing.
  const referenceBytes = await readArtifact(referencePath, "reference case");
  const recordedBytes = await readArtifact(recordedPath, "recorded output");
  const snapshotBytes = await readArtifact(snapshotPath, "input snapshot");

  const referenceCase = parseJson(referenceBytes, "reference case");
  const recordedOutput = parseJson(recordedBytes, "recorded output");

  requireValid(validateReferenceCase(referenceCase), "Reference case");
  requireValid(validateRecordedOutput(recordedOutput), "Recorded output");

  const manifest = {
    schema_version: "1.0.0",
    case_id: referenceCase.case_id,
    provenance: {
      detonex_commit: recordedOutput.provenance.detonex_commit,
      declared_input_hash: recordedOutput.provenance.input_hash,
    },
    artifacts: {
      reference_case_sha256: sha256(referenceBytes),
      recorded_output_sha256: sha256(recordedBytes),
      // The snapshot is opaque: no decoding, JSON parsing, or interpretation.
      input_snapshot_sha256: sha256(snapshotBytes),
    },
  };

  process.exitCode = emitReproducibilityManifest(manifest);
}

const args = process.argv.slice(2);

if (args.length !== 3 || args.some((arg) => !arg)) {
  console.error(
    "Usage: node validation/references/generate-reproducibility-manifest.mjs <reference-case.json> <recorded-output.json> <input-snapshot-file>",
  );
  process.exitCode = 2;
} else {
  try {
    await generateManifest(...args);
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  }
}
