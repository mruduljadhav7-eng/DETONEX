// Checks supplied result consistency only; does not produce a scientific result.
import {
  QUALIFICATION_DIMENSIONS, QUALIFICATION_PROFILE, QUALIFICATION_SCHEMA_VERSION,
  QUALIFICATION_SHA256_PATTERN,
} from "./validate-scientific-qualification.mjs";

export const QUALIFICATION_RESULT_SCHEMA_VERSION = "1.0.0";
export const QUALIFICATION_DIMENSION_RESULT_STATUSES = Object.freeze([
  "RESOLVED_EQUAL", "RESOLVED_DIFFERENT", "UNRESOLVED", "JUSTIFIED_NOT_APPLICABLE",
  "INVALID_BINDING", "MISSING_EVIDENCE",
]);
const BLOCKED_STATUS = Object.freeze({
  INVALID_BINDING: "BLOCKED_INVALID_BINDING",
  MISSING_EVIDENCE: "BLOCKED_MISSING_EVIDENCE",
  UNRESOLVED: "BLOCKED_UNRESOLVED",
  RESOLVED_DIFFERENT: "BLOCKED_MISMATCH",
});
const hasText = (value) => typeof value === "string" && /\S/.test(value);

export function validateScientificQualificationResult(result) {
  const errors = [];
  function denseArray(value, path) {
    if (!Array.isArray(value)) {
      errors.push(path + " must be an array");
      return false;
    }
    let dense = true;
    for (let index = 0; index < value.length; index += 1) {
      if (!Object.hasOwn(value, index)) {
        errors.push(path + "[" + index + "] must be an own array element");
        dense = false;
      }
    }
    return dense;
  }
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
  if (!object(result, ["schema_version", "qualification_schema_version", "profile",
    "qualification_sha256", "status", "blocking_dimension", "dimension_results", "diagnostics",
    "evaluator_version"], "result")) return { valid: false, errors };
  if (result.schema_version !== QUALIFICATION_RESULT_SCHEMA_VERSION) errors.push("schema_version is unsupported");
  if (result.qualification_schema_version !== QUALIFICATION_SCHEMA_VERSION) {
    errors.push("qualification_schema_version is unsupported");
  }
  if (result.profile !== QUALIFICATION_PROFILE) errors.push("profile is unsupported");
  if (typeof result.qualification_sha256 !== "string" ||
      !QUALIFICATION_SHA256_PATTERN.test(result.qualification_sha256)) {
    errors.push("qualification_sha256 must be sha256:<64 lowercase hex>");
  }
  if (!["READY_FOR_STRICT_GATE", ...Object.values(BLOCKED_STATUS)].includes(result.status)) {
    errors.push("status is unsupported");
  }
  if (result.blocking_dimension !== null && !QUALIFICATION_DIMENSIONS.includes(result.blocking_dimension)) {
    errors.push("blocking_dimension must be null or a profile dimension");
  }
  if (!hasText(result.evaluator_version)) errors.push("evaluator_version must be nonblank text");
  let firstBlocker = null;
  let expectedStatus = "READY_FOR_STRICT_GATE";
  if (object(result.dimension_results, QUALIFICATION_DIMENSIONS, "dimension_results")) {
    for (const dimension of QUALIFICATION_DIMENSIONS) {
      const entry = result.dimension_results[dimension];
      if (!object(entry, ["status"], "dimension_results." + dimension)) continue;
      if (!QUALIFICATION_DIMENSION_RESULT_STATUSES.includes(entry.status)) {
        errors.push("dimension_results." + dimension + ".status is unsupported");
      }
      if (entry.status === "JUSTIFIED_NOT_APPLICABLE" && dimension !== "sign_convention") {
        errors.push("JUSTIFIED_NOT_APPLICABLE is permitted only for sign_convention");
      }
      // This summarizes declarations already present, never source values.
      if (firstBlocker === null && typeof entry.status === "string" &&
          Object.hasOwn(BLOCKED_STATUS, entry.status)) {
        firstBlocker = dimension;
        expectedStatus = BLOCKED_STATUS[entry.status];
      }
    }
  }
  if (result.status !== expectedStatus) errors.push("status must match supplied dimension results: " + expectedStatus);
  if (result.blocking_dimension !== firstBlocker) {
    errors.push("blocking_dimension must identify the first blocking result in profile order, or null when ready");
  }
  if (denseArray(result.diagnostics, "diagnostics")) result.diagnostics.forEach((diagnostic, index) => {
    const path = "diagnostics[" + index + "]";
    if (!object(diagnostic, ["dimension", "code", "message"], path)) return;
    if (diagnostic.dimension !== null && !QUALIFICATION_DIMENSIONS.includes(diagnostic.dimension)) {
      errors.push(path + ".dimension must be null or a profile dimension");
    }
    if (!hasText(diagnostic.code)) errors.push(path + ".code must be nonblank text");
    if (!hasText(diagnostic.message)) errors.push(path + ".message must be nonblank text");
  });
  return { valid: errors.length === 0, errors };
}
