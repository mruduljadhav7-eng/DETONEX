// Contract validation only: no artifact I/O, dereferencing, or scientific evaluation.
export const QUALIFICATION_SCHEMA_VERSION = "1.0.0";
export const QUALIFICATION_PROFILE = "single-species-standard-state-thermochemistry-strict-v1";
export const QUALIFICATION_DIMENSIONS = Object.freeze([
  "species_identity", "quantity_identity", "temperature", "initial_pressure",
  "standard_pressure", "standard_state", "reference_state", "unit", "amount_basis",
  "material_scope", "sign_convention", "thermochemical_dataset", "scientific_model",
  "reference_case_revision", "execution_revision", "provenance_record_identity",
  "execution_reference_association", "recorded_output_execution_association",
  "qualification_evidence",
]);
export const QUALIFICATION_ARTIFACT_ROLES = Object.freeze([
  "raw_execution_input", "execution_record", "recorded_output", "reference_case",
  "comparison_context", "provenance_record", "catalogue", "qualification_evidence",
]);
export const QUALIFICATION_REQUIRED_ROLES = Object.freeze(
  QUALIFICATION_ARTIFACT_ROLES.filter((role) => role !== "catalogue"),
);
export const QUALIFICATION_SHA256_PATTERN = /^sha256:[0-9a-f]{64}(?![\s\S])/;
const ID_PATTERN = /^[a-z][a-z0-9_-]*(?![\s\S])/;
// Non-root JSON Pointer; escapes must be ~0 or ~1. No dereferencing occurs here.
const SELECTOR_PATTERN = /^(?:\/(?:[^~/]|~[01])*)+$/;
// UTC only, optional fractional seconds, and no leap seconds. Calendar validity
// is checked separately; Date.parse alone does not define the accepted syntax.
const TIMESTAMP_PATTERN = /^[0-9]{4}-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12][0-9]|3[01])T(?:[01][0-9]|2[0-3]):[0-5][0-9]:[0-5][0-9](?:\.[0-9]+)?Z(?![\s\S])/;
const STRUCTURED_ROLES = new Set([
  "execution_record", "recorded_output", "reference_case", "comparison_context",
  "provenance_record", "catalogue",
]);
const hasText = (value) => typeof value === "string" && /\S/.test(value);
const matches = (value, pattern) => typeof value === "string" && pattern.test(value);

export function validateScientificQualification(qualification) {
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
  const inventory = new Map();
  function boundArtifact(id, path, role) {
    if (!matches(id, ID_PATTERN)) errors.push(path + " must be an artifact ID");
    const artifact = inventory.get(id);
    if (!artifact) errors.push(path + " must name a bound artifact");
    else if (role && artifact.role !== role) errors.push(path + " must have role " + role);
  }
  function valueRef(value, path, role) {
    if (!object(value, ["artifact_id", "selector"], path)) return;
    boundArtifact(value.artifact_id, path + ".artifact_id", role);
    if (!matches(value.selector, SELECTOR_PATTERN)) {
      errors.push(path + ".selector must be a non-root JSON Pointer");
    }
  }
  function assessment(value, dimension, side) {
    const path = "dimensions." + dimension + "." + side;
    if (!object(value, ["status", "value_ref", "reason", "evidence_refs"], path)) return;
    if (!["RESOLVED", "UNRESOLVED", "NOT_APPLICABLE"].includes(value.status)) {
      errors.push(path + ".status is unsupported");
    }
    if (!hasText(value.reason)) errors.push(path + ".reason must be nonblank text");
    if (value.status === "RESOLVED") valueRef(value.value_ref, path + ".value_ref");
    else if (value.value_ref !== null) errors.push(path + ".value_ref must be null");
    if (value.status === "NOT_APPLICABLE" && dimension !== "sign_convention") {
      errors.push(path + ": NOT_APPLICABLE is permitted only for sign_convention");
    }
    if (!denseArray(value.evidence_refs, path + ".evidence_refs")) return;
    if (value.status !== "UNRESOLVED" && value.evidence_refs.length === 0) {
      errors.push(path + ".evidence_refs must contain evidence");
    }
    value.evidence_refs.forEach((ref, index) => {
      const refPath = path + ".evidence_refs[" + index + "]";
      if (!object(ref, ["artifact_id", "selector", "supported_dimension", "side"], refPath)) return;
      boundArtifact(ref.artifact_id, refPath + ".artifact_id", "qualification_evidence");
      if (ref.selector !== null && !matches(ref.selector, SELECTOR_PATTERN)) {
        errors.push(refPath + ".selector must be null or a non-root JSON Pointer");
      }
      if (ref.supported_dimension !== dimension) {
        errors.push(refPath + ".supported_dimension must match " + dimension);
      }
      if (ref.side !== side) errors.push(refPath + ".side must match " + side);
    });
  }
  if (!object(qualification, ["schema_version", "profile", "artifacts", "assessment_pair",
    "declaration", "dimensions"], "qualification")) return { valid: false, errors };
  if (qualification.schema_version !== QUALIFICATION_SCHEMA_VERSION) {
    errors.push('schema_version must equal "1.0.0"');
  }
  if (qualification.profile !== QUALIFICATION_PROFILE) errors.push("profile is unsupported");
  if (denseArray(qualification.artifacts, "artifacts")) {
    const roles = new Set();
    qualification.artifacts.forEach((artifact, index) => {
      const path = "artifacts[" + index + "]";
      if (!object(artifact, ["id", "role", "sha256", "format", "schema_version", "locator"], path)) return;
      if (!matches(artifact.id, ID_PATTERN)) errors.push(path + ".id must be an artifact ID");
      if (inventory.has(artifact.id)) errors.push(path + ".id is duplicated");
      else inventory.set(artifact.id, artifact);
      if (!QUALIFICATION_ARTIFACT_ROLES.includes(artifact.role)) errors.push(path + ".role is unsupported");
      roles.add(artifact.role);
      if (!matches(artifact.sha256, QUALIFICATION_SHA256_PATTERN)) {
        errors.push(path + ".sha256 must be sha256:<64 lowercase hex>");
      }
      if (!["json", "text", "pdf"].includes(artifact.format)) errors.push(path + ".format is unsupported");
      if (artifact.schema_version !== null && !hasText(artifact.schema_version)) {
        errors.push(path + ".schema_version must be nonblank text or null");
      }
      if (STRUCTURED_ROLES.has(artifact.role) &&
          (artifact.format !== "json" || !hasText(artifact.schema_version))) {
        errors.push(path + " requires JSON and a declared schema version");
      }
      if (artifact.role === "raw_execution_input" && artifact.format !== "json") {
        errors.push(path + " requires JSON");
      }
      if (artifact.format !== "json" && artifact.schema_version !== null) {
        errors.push(path + ".schema_version must be null for text/pdf");
      }
      if (!hasText(artifact.locator)) errors.push(path + ".locator must be nonblank text");
    });
    for (const role of QUALIFICATION_REQUIRED_ROLES) {
      if (!roles.has(role)) errors.push("artifacts requires role " + role);
    }
  }
  const pair = qualification.assessment_pair;
  if (object(pair, ["execution_record_artifact_id", "recorded_output", "reference_case_artifact_id",
    "reference_output", "comparison_context_artifact_id", "mode"], "assessment_pair")) {
    boundArtifact(pair.execution_record_artifact_id, "assessment_pair.execution_record_artifact_id", "execution_record");
    boundArtifact(pair.reference_case_artifact_id, "assessment_pair.reference_case_artifact_id", "reference_case");
    boundArtifact(pair.comparison_context_artifact_id, "assessment_pair.comparison_context_artifact_id", "comparison_context");
    valueRef(pair.recorded_output, "assessment_pair.recorded_output", "recorded_output");
    valueRef(pair.reference_output, "assessment_pair.reference_output", "reference_case");
    if (pair.reference_output?.artifact_id !== pair.reference_case_artifact_id) {
      errors.push("assessment_pair.reference_output must select from the declared reference case");
    }
    if (pair.mode !== "strict_like_for_like") errors.push("assessment_pair.mode must be strict_like_for_like");
  }
  if (object(qualification.declaration, ["declared_by", "declared_at", "reason"], "declaration")) {
    const declaration = qualification.declaration;
    if (!hasText(declaration.declared_by)) errors.push("declaration.declared_by must be nonblank text");
    if (!hasText(declaration.reason)) errors.push("declaration.reason must be nonblank text");
    const timestamp = declaration.declared_at;
    const parsed = matches(timestamp, TIMESTAMP_PATTERN) ? Date.parse(timestamp.slice(0, 19) + "Z") : NaN;
    if (!Number.isFinite(parsed) || new Date(parsed).toISOString().slice(0, 19) !== timestamp.slice(0, 19)) {
      errors.push("declaration.declared_at must be a real UTC timestamp YYYY-MM-DDTHH:mm:ss[.fraction]Z with seconds 00-59");
    }
  }
  if (object(qualification.dimensions, QUALIFICATION_DIMENSIONS, "dimensions")) {
    for (const dimension of QUALIFICATION_DIMENSIONS) {
      const pair = qualification.dimensions[dimension];
      if (object(pair, ["subject", "reference"], "dimensions." + dimension)) {
        for (const side of ["subject", "reference"]) assessment(pair[side], dimension, side);
      }
    }
  }
  return { valid: errors.length === 0, errors };
}
