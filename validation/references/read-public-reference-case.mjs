import { createHash } from "node:crypto";
import { open, realpath } from "node:fs/promises";
import { isAbsolute, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

import { isPublicReferenceCasePath } from "./validate-benchmark-catalogue.mjs";
import { validateReferenceCase } from "./validate-reference-case.mjs";

const repositoryRoot = fileURLToPath(new URL("../../", import.meta.url));

export async function readPublicReferenceCase(path, expectedSha256) {
  if (!isPublicReferenceCasePath(path)) {
    throw new Error(`Unsafe reference-case path: ${path}`);
  }

  // Anchor to this checkout, not the caller's current working directory.
  const realRoot = await realpath(repositoryRoot);
  const publicRoot = join(realRoot, "validation", "references", "public");
  const filePath = await realpath(join(realRoot, ...path.split("/")));
  const withinPublic = relative(publicRoot, filePath);
  if (
    withinPublic === "" ||
    withinPublic === ".." ||
    withinPublic.startsWith(`..${sep}`) ||
    isAbsolute(withinPublic)
  ) {
    throw new Error(`Reference-case path resolves outside validation/references/public/: ${path}`);
  }

  // Read only regular files. Resolve links before opening so public paths
  // cannot redirect normal reads into restricted or external directories.
  const handle = await open(filePath, "r");
  let bytes;
  try {
    if (!(await handle.stat()).isFile()) {
      throw new Error(`Reference case must be a regular file: ${path}`);
    }
    bytes = await handle.readFile();
  } finally {
    await handle.close();
  }

  const sha256 = createHash("sha256").update(bytes).digest("hex");
  if (expectedSha256 !== undefined && sha256 !== expectedSha256) {
    throw new Error(`SHA-256 mismatch for reference case: ${path}`);
  }

  let referenceCase;
  try {
    referenceCase = JSON.parse(bytes.toString("utf8"));
  } catch (error) {
    throw new Error(`Unable to parse reference case JSON: ${path}\n${error.message}`);
  }

  const validation = validateReferenceCase(referenceCase);
  if (!validation.valid) {
    throw new Error(
      `Reference case failed validation: ${path}\n${validation.errors.join("\n")}`,
    );
  }
  if (referenceCase.data_sensitivity !== "public") {
    throw new Error(`Reference case must have data_sensitivity "public": ${path}`);
  }

  return { referenceCase, sha256 };
}
