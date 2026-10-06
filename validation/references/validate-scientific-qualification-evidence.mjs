// Representation only: no I/O, hashing, selector resolution, or evaluation.
import {
  QUALIFICATION_DIMENSIONS, QUALIFICATION_PROFILE, QUALIFICATION_SHA256_PATTERN,
  validateScientificQualification,
} from "./validate-scientific-qualification.mjs";

export const QUALIFICATION_EVIDENCE_SCHEMA_VERSION = "1.0.0";
export const QUALIFICATION_EVIDENCE_CLAIM_TYPES = Object.freeze([
  "IDENTITY_ATTESTATION", "NOT_APPLICABLE_ATTESTATION",
  "ASSOCIATION_ATTESTATION", "PROVENANCE_REVISION_ATTESTATION",
]);
export const IDENTITY_ATTESTATION_DIMENSIONS = Object.freeze([
  "species_identity", "quantity_identity", "temperature", "initial_pressure", "unit",
  "sign_convention", "thermochemical_dataset", "scientific_model",
  "reference_case_revision", "execution_revision", "recorded_output_execution_association",
]);
const ID = /^[a-z][a-z0-9_-]*(?![\s\S])/;
const POINTER = /^(?:\/(?:[^~/]|~[01])*)+(?![\s\S])/;
const COMMIT = /^[0-9a-f]{40}(?![\s\S])/;
const TIME = /^[0-9]{4}-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12][0-9]|3[01])T(?:[01][0-9]|2[0-3]):[0-5][0-9]:[0-5][0-9](?:\.[0-9]+)?Z(?![\s\S])/;
const DATE = /^[0-9]{4}-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12][0-9]|3[01])(?![\s\S])/;
const COVERAGE = QUALIFICATION_DIMENSIONS.filter((d) => d !== "qualification_evidence");
const BINDING_ROLES = ["raw_execution_input", "execution_record", "recorded_output",
  "comparison_context", "reference_case", "provenance_record"];
const hasText = (v) => typeof v === "string" && /\S/.test(v);
const matches = (v, p) => typeof v === "string" && p.test(v);
function calendarTime(v) {
  if (!matches(v, TIME)) return false;
  const milliseconds = Date.parse(v.slice(0, 19) + "Z");
  return Number.isFinite(milliseconds) && new Date(milliseconds).toISOString().slice(0, 19) === v.slice(0, 19);
}
function before(left, right) {
  if (left.slice(0, 19) !== right.slice(0, 19)) return left.slice(0, 19) < right.slice(0, 19);
  const fraction = (s) => s.includes(".") ? s.slice(20, -1) : "";
  const a = fraction(left), b = fraction(right), length = Math.max(a.length, b.length);
  return a.padEnd(length, "0") < b.padEnd(length, "0");
}

export function validateScientificQualificationEvidence(value) {
  const errors = [];
  // Inspect descriptors without invoking accessors or input iteration methods.
  // Return an owned plain-data snapshot so the unchanged qualification validator
  // receives no caller-owned arrays/objects. Invalid input is never densified.
  function json(v, path, ancestors = new Set()) {
    if (v === null || typeof v === "string" || typeof v === "boolean") return v;
    if (typeof v === "number" && Number.isFinite(v)) return v;
    if (typeof v !== "object" || ancestors.has(v)) { errors.push(path + " must be acyclic JSON data"); return null; }
    try {
      const isArray = Array.isArray(v);
      const prototype = Object.getPrototypeOf(v);
      if (isArray ? prototype !== Array.prototype : prototype !== Object.prototype && prototype !== null) {
        errors.push(path + (isArray ? " must have ordinary Array.prototype" : " must be a plain JSON object"));
        return null; // Do not inspect keys, children, methods, or getters.
      }
      const keys = Reflect.ownKeys(v);
      const descriptors = Object.create(null);
      const length = isArray ? Object.getOwnPropertyDescriptor(v, "length")?.value : 0;
      if (isArray && (!Number.isInteger(length) || length < 0 || length > 4294967295)) {
        errors.push(path + " must have a standard array length"); return null;
      }
      // Establish the entire own structure before inspecting child values.
      for (let index = 0; index < keys.length; index++) {
        const key = keys[index];
        if (isArray && key === "length") continue;
        if (typeof key !== "string" || (isArray &&
            (!/^(0|[1-9][0-9]*)$/.test(key) || Number(key) >= length))) {
          errors.push(path + " has an unsupported own property"); return null;
        }
        const descriptor = Object.getOwnPropertyDescriptor(v, key);
        if (!descriptor || !Object.hasOwn(descriptor, "value")) {
          errors.push(path + " must contain only JSON data properties"); return null;
        }
        descriptors[key] = descriptor;
      }
      if (isArray) {
        for (let index = 0; index < length; index++) {
          if (!Object.hasOwn(descriptors, index)) {
            errors.push(path + "[" + index + "] must be an own array element"); return null;
          }
        }
      }
      ancestors.add(v);
      const snapshot = isArray ? [] : Object.create(null);
      if (isArray) {
        for (let index = 0; index < length; index++) {
          snapshot[index] = json(descriptors[index].value, path + "[" + index + "]", ancestors);
        }
      } else {
        for (let index = 0; index < keys.length; index++) {
          const key = keys[index];
          snapshot[key] = json(descriptors[key].value, path + "." + key, ancestors);
        }
      }
      return snapshot;
    } catch {
      // Proxy/revoked-proxy reflection and malformed deep graphs can throw.
      // Do not expose exception text or continue traversing the rejected value.
      errors.push(path + " could not be inspected as JSON data");
      return null;
    } finally {
      ancestors.delete(v);
    }
  }
  const snapshot = json(value, "evidence");
  if (errors.length) return { valid: false, errors };
  value = snapshot;
  function object(v, fields, path) {
    if (v === null || typeof v !== "object" || Array.isArray(v)) { errors.push(path + " must be an object"); return false; }
    for (const key of fields) if (!Object.hasOwn(v, key)) errors.push(path + "." + key + " is required");
    for (const key of Object.keys(v).sort()) if (!fields.includes(key)) errors.push(path + "." + key + " is not allowed");
    return true;
  }
  function pattern(v, p, path) { if (!matches(v, p)) errors.push(path + " has invalid syntax"); }
  function text(v, path, nullable = false) { if (!(nullable && v === null) && !hasText(v)) errors.push(path + " must be nonblank text" + (nullable ? " or null" : "")); }
  function pointer(v, path, nullable = false) { if (!(nullable && v === null)) pattern(v, POINTER, path); }
  function array(v, path, minimum = 0) {
    if (!Array.isArray(v)) { errors.push(path + " must be an array"); return false; }
    if (v.length < minimum) errors.push(path + " has too few entries");
    return true;
  }
  function literal(v, expected, path) { if (v !== expected) errors.push(path + " must equal " + expected); }
  function time(v, path) { if (!calendarTime(v)) errors.push(path + " must be a real UTC timestamp with seconds 00-59"); }
  const inventory = new Map();
  const digests = new Map();
  function bound(id, sha, path, role) {
    pattern(id, ID, path + ".artifact_id");
    if (sha !== undefined) pattern(sha, QUALIFICATION_SHA256_PATTERN, path + ".sha256");
    const entry = inventory.get(id);
    if (!entry) errors.push(path + " must name an inventory artifact");
    else {
      if (role && entry.role !== role) errors.push(path + " must have role " + role);
      if (entry.sha256 !== undefined && sha !== undefined && entry.sha256 !== sha) errors.push(path + " digest differs from source inventory");
    }
    if (sha !== undefined) {
      if (digests.has(id) && digests.get(id) !== sha) errors.push(path + " has conflicting digest declarations");
      else digests.set(id, sha);
    }
    if (id === value.evidence_id && sha !== undefined) errors.push(path + " must not contain this evidence artifact's own digest");
    return entry;
  }
  function binding(v, path, role) {
    if (object(v, ["artifact_id", "sha256"], path)) bound(v.artifact_id, v.sha256, path, role);
  }
  function ref(v, path) {
    if (object(v, ["artifact_id", "selector"], path)) { pattern(v.artifact_id, ID, path + ".artifact_id"); pointer(v.selector, path + ".selector"); }
  }
  function sameRef(a, b, path) {
    if (!a || !b || a.artifact_id !== b.artifact_id || a.selector !== b.selector) errors.push(path + " differs from projected assessment pair");
  }
  const common = ["schema_version", "artifact_type", "evidence_id", "profile", "qualification_identity",
    "dimension", "side", "claim_type", "target", "sources", "declared_by", "declared_at", "reviewed_by", "reviewed_at", "reason", "claim"];
  if (!object(value, common, "evidence")) return { valid: false, errors };
  literal(value.schema_version, QUALIFICATION_EVIDENCE_SCHEMA_VERSION, "schema_version");
  literal(value.artifact_type, "scientific_qualification_attestation", "artifact_type");
  literal(value.profile, QUALIFICATION_PROFILE, "profile");
  for (const key of ["evidence_id", "declared_by", "reviewed_by"]) pattern(value[key], ID, key);
  if (!QUALIFICATION_DIMENSIONS.includes(value.dimension)) errors.push("dimension is unsupported");
  if (!["subject", "reference"].includes(value.side)) errors.push("side is unsupported");
  if (!QUALIFICATION_EVIDENCE_CLAIM_TYPES.includes(value.claim_type)) errors.push("claim_type is unsupported");
  text(value.reason, "reason");
  time(value.declared_at, "declared_at"); time(value.reviewed_at, "reviewed_at");
  if (calendarTime(value.declared_at) && calendarTime(value.reviewed_at) && before(value.reviewed_at, value.declared_at)) errors.push("reviewed_at must not precede declared_at");
  if (errors.length) return { valid: false, errors };

  const q = value.qualification_identity;
  if (object(q, ["qualification_schema_version", "profile", "declaration", "assessment_pair", "source_inventory", "evidence_inventory_descriptors", "dimensions"], "qualification_identity")) {
    const sourcesOK = array(q.source_inventory, "qualification_identity.source_inventory", 1);
    const evidenceOK = array(q.evidence_inventory_descriptors, "qualification_identity.evidence_inventory_descriptors", 1);
    if (sourcesOK && evidenceOK) {
      const groups = [q.source_inventory, q.evidence_inventory_descriptors];
      const artifacts = [];
      for (let groupIndex = 0; groupIndex < groups.length; groupIndex++) {
        const entries = groups[groupIndex], evidence = groupIndex === 1;
        let previous = null;
        for (let index = 0; index < entries.length; index++) {
          const entry = entries[index];
          // These are owned snapshots, not objects/arrays supplied by the caller.
          artifacts.push({ ...entry, sha256: entry?.sha256 ?? "sha256:" + "0".repeat(64), locator: "representation-only" });
          if (!object(entry, evidence ? ["id", "role", "format", "schema_version"] : ["id", "role", "sha256", "format", "schema_version"], "projected artifact")) continue;
          pattern(entry.id, ID, "projected artifact.id");
          if (previous !== null && typeof entry.id === "string" && entry.id <= previous) errors.push("projected inventories must be strictly ID-sorted");
          if (typeof entry.id === "string") previous = entry.id;
          if (inventory.has(entry.id)) errors.push("projected artifact ID is duplicated");
          inventory.set(entry.id, entry);
          if (evidence) literal(entry.role, "qualification_evidence", "evidence descriptor.role");
          else {
            pattern(entry.sha256, QUALIFICATION_SHA256_PATTERN, "source artifact.sha256");
            if (entry.role === "qualification_evidence") errors.push("source_inventory must exclude evidence");
          }
        }
      }
      // Pure shape adapter: placeholders satisfy fields deliberately omitted by
      // the projection. They are never hashes/locators of real artifacts.
      const projected = validateScientificQualification({
        schema_version: q.qualification_schema_version, profile: q.profile,
        declaration: q.declaration, assessment_pair: q.assessment_pair, dimensions: q.dimensions,
        artifacts,
      });
      for (let index = 0; index < projected.errors.length; index++) errors.push("qualification_identity: " + projected.errors[index]);
    }
  }
  if (errors.length) return { valid: false, errors };
  const self = inventory.get(value.evidence_id);
  if (!self || self.role !== "qualification_evidence" || self.format !== "json" || self.schema_version !== "1.0.0") errors.push("evidence_id must identify this JSON v1 evidence descriptor");
  const ownAssessment = q?.dimensions?.[value.dimension]?.[value.side];
  let selfReferenced = false;
  if (Array.isArray(ownAssessment?.evidence_refs)) {
    for (let index = 0; index < ownAssessment.evidence_refs.length; index++) {
      const ref = ownAssessment.evidence_refs[index];
      if (ref?.artifact_id === value.evidence_id && (ref.selector === null || ref.selector === "/claim")) selfReferenced = true;
    }
  }
  if (!selfReferenced) {
    errors.push("attestation must be referenced by its projected dimension and side at /claim or whole artifact");
  }
  if (object(value.target, ["artifact_id", "sha256", "selector"], "target")) {
    bound(value.target.artifact_id, value.target.sha256, "target");
    pointer(value.target.selector, "target.selector", true);
  }
  if (array(value.sources, "sources", 1)) {
    const seen = new Set();
    for (let index = 0; index < value.sources.length; index++) {
      const source = value.sources[index];
      const path = "sources[" + index + "]";
      if (!object(source, ["artifact_id", "sha256", "selector", "source_identity", "source_revision", "source_version", "source_date", "source_locator", "definition_id"], path)) continue;
      bound(source.artifact_id, source.sha256, path);
      pointer(source.selector, path + ".selector", true);
      for (const key of ["source_identity", "source_locator"]) text(source[key], path + "." + key);
      for (const key of ["source_revision", "source_version", "definition_id"]) text(source[key], path + "." + key, true);
      if (source.source_date !== null) {
        if (!matches(source.source_date, DATE) || !calendarTime(source.source_date + "T00:00:00Z")) errors.push(path + ".source_date must be a real YYYY-MM-DD date or null");
      }
      const tuple = JSON.stringify([source.artifact_id, source.sha256, source.selector]);
      if (seen.has(tuple)) errors.push(path + " duplicates a source binding");
      seen.add(tuple);
    }
  }
  const c = value.claim, pair = q?.assessment_pair;
  const selected = value.side === "subject" ? pair?.recorded_output : pair?.reference_output;
  function targetOutput() { sameRef(value.target, selected, "target"); }
  switch (value.claim_type) {
    case "IDENTITY_ATTESTATION":
      if (c?.kind === "source_field_identity") {
        object(c, ["kind"], "claim");
        if (!IDENTITY_ATTESTATION_DIMENSIONS.includes(value.dimension) ||
            (["species_identity", "quantity_identity"].includes(value.dimension) && value.side !== "subject") ||
            (value.dimension === "thermochemical_dataset" && value.side !== "reference")) errors.push("source_field_identity dimension/side is unsupported");
        if (value.target?.selector === null) errors.push("source_field_identity requires a field selector");
      } else if (c?.kind === "evidence_coverage") {
        object(c, ["kind", "entries"], "claim");
        literal(value.dimension, "qualification_evidence", "dimension");
        targetOutput();
        const coverageIDs = new Set();
        for (const side of ["subject", "reference"]) {
          const refs = q?.dimensions?.qualification_evidence?.[side]?.evidence_refs;
          if (Array.isArray(refs)) {
            for (let index = 0; index < refs.length; index++) coverageIDs.add(refs[index].artifact_id);
          }
        }
        if (array(c.entries, "claim.entries")) {
          if (c.entries.length !== COVERAGE.length) errors.push("coverage requires all other 18 dimensions");
          for (let index = 0; index < c.entries.length; index++) {
            const entry = c.entries[index];
            if (!object(entry, ["dimension", "side", "evidence_refs"], "coverage entry")) continue;
            literal(entry.dimension, COVERAGE[index], "coverage dimension/order");
            literal(entry.side, value.side, "coverage side");
            const refs = typeof entry.dimension === "string" ? q?.dimensions?.[entry.dimension]?.[value.side]?.evidence_refs : undefined;
            if (array(entry.evidence_refs, "coverage evidence_refs")) {
              if (entry.evidence_refs.length !== refs?.length) errors.push("coverage must reproduce projected evidence references");
              for (let i = 0; i < entry.evidence_refs.length; i++) {
                const r = entry.evidence_refs[i];
                if (!object(r, ["artifact_id", "sha256", "selector"], "coverage evidence binding")) continue;
                bound(r.artifact_id, r.sha256, "coverage evidence binding", "qualification_evidence");
                pointer(r.selector, "coverage selector", true);
                sameRef(r, refs?.[i], "coverage evidence binding");
                if (coverageIDs.has(r.artifact_id)) errors.push("coverage must exclude coverage attestations/self-proof");
              }
            }
          }
        }
      } else errors.push("identity claim kind is unsupported");
      break;
    case "NOT_APPLICABLE_ATTESTATION":
      literal(value.dimension, "sign_convention", "dimension");
      if (object(c, ["purpose"], "claim")) literal(c.purpose, "non_reaction_sign_convention_not_applicable", "claim.purpose");
      targetOutput();
      break;
    case "ASSOCIATION_ATTESTATION":
      literal(value.dimension, "execution_reference_association", "dimension");
      if (object(c, ["purpose", "mode", "bindings", "selected_subject_output", "selected_reference_output", "execution_revision"], "claim")) {
        literal(c.purpose, "pair_selection_only", "claim.purpose");
        literal(c.mode, "strict_like_for_like", "claim.mode");
        if (object(c.bindings, BINDING_ROLES, "claim.bindings")) {
          for (const role of BINDING_ROLES) binding(c.bindings[role], "claim.bindings." + role, role);
          for (const [role, id] of [["execution_record", pair?.execution_record_artifact_id], ["recorded_output", pair?.recorded_output?.artifact_id], ["reference_case", pair?.reference_case_artifact_id], ["comparison_context", pair?.comparison_context_artifact_id]]) {
            if (c.bindings[role]?.artifact_id !== id) errors.push("association " + role + " differs from projected pair");
          }
        }
        ref(c.selected_subject_output, "claim.selected_subject_output");
        ref(c.selected_reference_output, "claim.selected_reference_output");
        sameRef(c.selected_subject_output, pair?.recorded_output, "subject output");
        sameRef(c.selected_reference_output, pair?.reference_output, "reference output");
        pattern(c.execution_revision, COMMIT, "claim.execution_revision");
      }
      targetOutput();
      break;
    case "PROVENANCE_REVISION_ATTESTATION":
      literal(value.dimension, "provenance_record_identity", "dimension");
      if (object(c, ["relation", "execution_record", "execution_revision", "provenance_record", "provenance_record_id", "implementation_module", "implementation_symbol", "implementation_file", "branch_used", "model"], "claim")) {
        literal(c.relation, "describes_implementation_at_execution_revision", "claim.relation");
        binding(c.execution_record, "claim.execution_record", "execution_record");
        binding(c.provenance_record, "claim.provenance_record", "provenance_record");
        if (c.execution_record?.artifact_id !== pair?.execution_record_artifact_id) errors.push("provenance execution differs from projected pair");
        pattern(c.execution_revision, COMMIT, "claim.execution_revision");
        pattern(c.provenance_record_id, ID, "claim.provenance_record_id");
        for (const key of ["implementation_module", "implementation_symbol", "implementation_file", "model"]) text(c[key], "claim." + key);
        if (!["low", "high"].includes(c.branch_used)) errors.push("claim.branch_used is unsupported");
        sameRef(value.target, value.side === "subject"
          ? { artifact_id: c.execution_record?.artifact_id, selector: "/helper_identity/provenance_record_id" }
          : { artifact_id: c.provenance_record?.artifact_id, selector: "/record_id" }, "provenance target");
      }
      break;
  }
  return { valid: errors.length === 0, errors };
}
