const PUBLIC_PATH_PATTERN = new RegExp("^validation/references/public/(?![\\s\\S]*\\.\\.)(?![\\s\\S]*[\\\\:\\u0000-\\u001f\\u007f<>\"|?*])(?:[^/]*[^/ .]/)*[^/]*[^/ .]$");

export function isPublicReferenceCasePath(path) {
  return typeof path === "string" && PUBLIC_PATH_PATTERN.test(path);
}

function validateObject(value, fields, path, errors) {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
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

export function validateBenchmarkCatalogue(catalogue) {
  const errors = [];
  if (!validateObject(
    catalogue, ["schema_version", "catalogue_scope", "entries"], "catalogue", errors,
  )) {
    return { valid: false, errors };
  }

  if (catalogue.schema_version !== "1.0.0") {
    errors.push('schema_version must equal "1.0.0"');
  }
  if (catalogue.catalogue_scope !== "public_non_sensitive") {
    errors.push('catalogue_scope must equal "public_non_sensitive"');
  }
  if (!Array.isArray(catalogue.entries)) {
    errors.push("entries must be an array");
    return { valid: false, errors };
  }

  const caseIds = new Set();
  catalogue.entries.forEach((entry, index) => {
    const path = `entries[${index}]`;
    if (!validateObject(
      entry, ["case_id", "reference_case_path", "reference_case_sha256", "status"],
      path, errors,
    )) {
      return;
    }

    if (typeof entry.case_id !== "string" || entry.case_id.trim().length === 0) {
      errors.push(`${path}.case_id must be a non-empty string`);
    } else if (caseIds.has(entry.case_id)) {
      errors.push(`${path}.case_id duplicates "${entry.case_id}"`);
    } else {
      caseIds.add(entry.case_id);
    }

    if (!isPublicReferenceCasePath(entry.reference_case_path)) {
      errors.push(
        `${path}.reference_case_path must be a safe repository-relative path beneath validation/references/public/`,
      );
    }
    if (
      typeof entry.reference_case_sha256 !== "string" ||
      entry.reference_case_sha256.length !== 64 ||
      !/^[0-9a-f]{64}$/.test(entry.reference_case_sha256)
    ) {
      errors.push(`${path}.reference_case_sha256 must be exactly 64 lowercase hexadecimal characters`);
    }
    if (entry.status !== "active" && entry.status !== "retired") {
      errors.push(`${path}.status must be active or retired`);
    }
  });

  return { valid: errors.length === 0, errors };
}
