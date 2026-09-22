const MANIFEST_FIELDS = [
  "schema_version",
  "case_id",
  "provenance",
  "artifacts",
];

const PROVENANCE_FIELDS = [
  "detonex_commit",
  "declared_input_hash",
];

const ARTIFACT_FIELDS = [
  "reference_case_sha256",
  "recorded_output_sha256",
  "input_snapshot_sha256",
];

function validateObject(value, fields, path, errors) {
  if (
    value === null ||
    typeof value !== "object" ||
    Array.isArray(value)
  ) {
    errors.push(`${path} must be an object`);
    return false;
  }

  for (const field of fields) {
    if (!Object.hasOwn(value, field)) {
      errors.push(`${path}.${field} is required`);
    }
  }

  for (const field of Object.keys(value)) {
    if (!fields.includes(field)) {
      errors.push(`${path}.${field} is not allowed`);
    }
  }

  return true;
}

function validateText(value, path, errors) {
  if (typeof value !== "string" || value.trim().length === 0) {
    errors.push(`${path} must be a non-empty string`);
  }
}

function validateHex(value, length, path, errors) {
  if (
    typeof value !== "string" ||
    value.length !== length ||
    !/^[0-9a-f]+$/.test(value)
  ) {
    errors.push(
      `${path} must be exactly ${length} lowercase hexadecimal characters`,
    );
  }
}

export function validateReproducibilityManifest(manifest) {
  const errors = [];

  if (!validateObject(manifest, MANIFEST_FIELDS, "manifest", errors)) {
    return { valid: false, errors };
  }

  if (manifest.schema_version !== "1.0.0") {
    errors.push('schema_version must equal "1.0.0"');
  }

  validateText(manifest.case_id, "case_id", errors);

  if (
    validateObject(
      manifest.provenance, PROVENANCE_FIELDS, "provenance", errors,
    )
  ) {
    validateHex(
      manifest.provenance.detonex_commit,
      40,
      "provenance.detonex_commit",
      errors,
    );
    validateText(
      manifest.provenance.declared_input_hash,
      "provenance.declared_input_hash",
      errors,
    );
  }

  if (
    validateObject(manifest.artifacts, ARTIFACT_FIELDS, "artifacts", errors)
  ) {
    for (const field of ARTIFACT_FIELDS) {
      validateHex(manifest.artifacts[field], 64, `artifacts.${field}`, errors);
    }
  }

  return { valid: errors.length === 0, errors };
}
