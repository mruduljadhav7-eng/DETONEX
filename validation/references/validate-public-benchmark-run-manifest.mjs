import { isPublicReferenceCasePath } from "./validate-benchmark-catalogue.mjs";

export function validatePublicBenchmarkRunManifest(manifest) {
  const errors = [];
  function object(value, fields, path) {
    if (value === null || typeof value !== "object" || Array.isArray(value)) {
      errors.push(path + " must be an object");
      return false;
    }
    for (const field of fields) {
      if (!Object.hasOwn(value, field)) errors.push(path + "." + field + " is required");
    }
    for (const field of Object.keys(value).sort()) {
      if (!fields.includes(field)) errors.push(path + "." + field + " is not allowed");
    }
    return true;
  }
  if (!object(manifest, ["schema_version", "runs"], "manifest")) return { valid: false, errors };
  if (manifest.schema_version !== "1.0.0") errors.push('schema_version must equal "1.0.0"');
  if (!Array.isArray(manifest.runs)) {
    errors.push("runs must be an array");
    return { valid: false, errors };
  }
  const ids = new Set();
  manifest.runs.forEach((run, index) => {
    const path = "runs[" + index + "]";
    if (!object(run, ["case_id", "recorded_output_path", "comparison_context_path"], path)) return;
    if (typeof run.case_id !== "string" || run.case_id.trim().length === 0) {
      errors.push(path + ".case_id must be non-empty text");
    } else if (ids.has(run.case_id)) {
      errors.push(path + ".case_id duplicates " + run.case_id);
    } else ids.add(run.case_id);
    for (const field of ["recorded_output_path", "comparison_context_path"]) {
      if (!isPublicReferenceCasePath(run[field])) {
        errors.push(path + "." + field + " must be a safe repository-relative public path");
      }
    }
  });
  return { valid: errors.length === 0, errors };
}
