import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import test from "node:test";
import Ajv2020 from "../../node_modules/.pnpm/node_modules/ajv/dist/2020.js";
import addFormats from "../../node_modules/.pnpm/node_modules/ajv-formats/dist/index.js";
import { QUALIFICATION_DIMENSIONS as dimensions, QUALIFICATION_PROFILE as profile } from "./validate-scientific-qualification.mjs";
import { validateScientificQualificationEvidence as validate, QUALIFICATION_EVIDENCE_SCHEMA_VERSION } from "./validate-scientific-qualification-evidence.mjs";

const base = JSON.parse(await readFile(new URL("schema/scientific-qualification.schema.json", import.meta.url), "utf8"));
const schema = JSON.parse(await readFile(new URL("schema/scientific-qualification-evidence.schema.json", import.meta.url), "utf8"));
const ajv = new Ajv2020({ strict: false, allErrors: true });
addFormats(ajv);
ajv.addSchema(base);
assert.equal(ajv.validateSchema(schema), true);
const schemaValid = ajv.compile(schema);
const digest = "sha256:" + "a".repeat(64); // Syntax only; no artifact bytes exist.
const evidenceDigest = "sha256:" + "b".repeat(64);
const roles = ["raw_execution_input", "execution_record", "recorded_output", "comparison_context", "reference_case", "provenance_record"];
const id = (role) => "synthetic-" + role;
const binding = (role) => ({ artifact_id: id(role), sha256: digest });
const reference = (role, selector) => ({ artifact_id: id(role), selector });
const evidenceRef = (dimension, side, artifact_id = "synthetic-attestation") => ({ artifact_id, selector: "/claim", supported_dimension: dimension, side });
function fixture(kind = "identity", side = "subject") {
  const dimension = { identity: "temperature", na: "sign_convention", association: "execution_reference_association", provenance: "provenance_record_identity", coverage: "qualification_evidence" }[kind];
  const pair = {
    execution_record_artifact_id: id("execution_record"), recorded_output: reference("recorded_output", "/detonex_outputs/0"),
    reference_case_artifact_id: id("reference_case"), reference_output: reference("reference_case", "/reference_outputs/0"),
    comparison_context_artifact_id: id("comparison_context"), mode: "strict_like_for_like",
  };
  const q = {
    qualification_schema_version: "1.0.0", profile,
    declaration: { declared_by: "synthetic-author", declared_at: "2026-01-01T00:00:00Z", reason: "Synthetic request identity only." },
    assessment_pair: pair,
    source_inventory: roles.map((role) => ({ id: id(role), role, sha256: digest, format: "json", schema_version: role === "raw_execution_input" ? null : "1.0.0" })).sort((a, b) => a.id < b.id ? -1 : 1),
    evidence_inventory_descriptors: [
      { id: "synthetic-attestation", role: "qualification_evidence", format: "json", schema_version: "1.0.0" },
      { id: "synthetic-document", role: "qualification_evidence", format: "pdf", schema_version: null },
      { id: "synthetic-unit-evidence", role: "qualification_evidence", format: "json", schema_version: "1.0.0" },
    ],
    dimensions: Object.fromEntries(dimensions.map((d) => [d, Object.fromEntries(["subject", "reference"].map((s) => [s, { status: "UNRESOLVED", value_ref: null, reason: "Synthetic unknown; not a scientific assertion.", evidence_refs: [] }]))])),
  };
  q.dimensions[dimension][side].evidence_refs = [evidenceRef(dimension, side)];
  const output = side === "subject" ? pair.recorded_output : pair.reference_output;
  let target = { ...binding("execution_record"), selector: "/input_identity/temperature_K" };
  let claim_type = "IDENTITY_ATTESTATION", claim = { kind: "source_field_identity" };
  if (kind === "na") {
    claim_type = "NOT_APPLICABLE_ATTESTATION";
    claim = { purpose: "non_reaction_sign_convention_not_applicable" };
    target = { ...output, sha256: digest };
  } else if (kind === "association") {
    claim_type = "ASSOCIATION_ATTESTATION";
    claim = { purpose: "pair_selection_only", mode: "strict_like_for_like", bindings: Object.fromEntries(roles.map((r) => [r, binding(r)])), selected_subject_output: { ...pair.recorded_output }, selected_reference_output: { ...pair.reference_output }, execution_revision: "c".repeat(40) };
    target = { ...output, sha256: digest };
  } else if (kind === "provenance") {
    claim_type = "PROVENANCE_REVISION_ATTESTATION";
    claim = { relation: "describes_implementation_at_execution_revision", execution_record: binding("execution_record"), execution_revision: "c".repeat(40), provenance_record: binding("provenance_record"), provenance_record_id: "synthetic-record", implementation_module: "synthetic.module", implementation_symbol: "synthetic_helper", implementation_file: "synthetic-unread/helper.py", branch_used: "low", model: "synthetic-model" };
    target = side === "subject" ? { ...binding("execution_record"), selector: "/helper_identity/provenance_record_id" } : { ...binding("provenance_record"), selector: "/record_id" };
  } else if (kind === "coverage") {
    q.dimensions.unit[side].evidence_refs = [evidenceRef("unit", side, "synthetic-unit-evidence")];
    claim = { kind: "evidence_coverage", entries: dimensions.filter((d) => d !== "qualification_evidence").map((d) => ({ dimension: d, side, evidence_refs: q.dimensions[d][side].evidence_refs.map((r) => ({ artifact_id: r.artifact_id, sha256: evidenceDigest, selector: r.selector })) })) };
    target = { ...output, sha256: digest };
  }
  return {
    schema_version: "1.0.0", artifact_type: "scientific_qualification_attestation", evidence_id: "synthetic-attestation", profile,
    qualification_identity: q, dimension, side, claim_type, target,
    sources: [{ artifact_id: "synthetic-document", sha256: evidenceDigest, selector: null, source_identity: "Synthetic reviewed source", source_revision: null, source_version: null, source_date: "2026-01-01", source_locator: "https://synthetic.invalid/never-fetch.pdf", definition_id: null }],
    declared_by: "synthetic-author", declared_at: "2026-01-01T00:00:00Z", reviewed_by: "synthetic-reviewer", reviewed_at: "2026-01-02T00:00:00Z", reason: "Contract fixture only.", claim,
  };
}
function valid(v) {
  assert.equal(schemaValid(v), true, JSON.stringify(schemaValid.errors));
  assert.deepEqual(validate(v), { valid: true, errors: [] });
}
function invalid(v, structural = true) {
  const result = validate(v);
  assert.equal(result.valid, false, "runtime must reject");
  assert.ok(result.errors.length);
  if (structural) assert.equal(schemaValid(v), false, "schema must reject basic shape/type/claim restriction");
}
function rejection(name, mutate, kind = "identity", structural = true) {
  test(name, () => { const v = fixture(kind); mutate(v); invalid(v, structural); });
}
function freeze(v) { if (v && typeof v === "object") { for (const child of Object.values(v)) freeze(child); Object.freeze(v); } return v; }

test("EVIDENCE_SCHEMA_VERSION_VALID", () => {
  assert.equal(QUALIFICATION_EVIDENCE_SCHEMA_VERSION, "1.0.0");
  for (const kind of ["identity", "na", "association", "provenance", "coverage"]) for (const side of ["subject", "reference"]) valid(fixture(kind, side));
});
rejection("UNSUPPORTED_EVIDENCE_VERSION_REJECTED", v => { v.schema_version = "2.0.0"; });
rejection("UNSUPPORTED_PROFILE_REJECTED", v => { v.profile = "other"; });
rejection("UNSUPPORTED_ARTIFACT_TYPE_REJECTED", v => { v.artifact_type = "other"; });
rejection("CLOSED_EVIDENCE_OBJECT", v => { v.extra = true; });
test("INVALID_EVIDENCE_ID_REJECTED", () => {
  for (const value of ["", " ", "../source", "/source", "https://invalid", "arbitrary prose", "synthetic-attestation\n", null]) { const v = fixture(); v.evidence_id = value; invalid(v); }
});
test("INVALID_SHA256_REJECTED", () => {
  for (const sha of ["a".repeat(64), "sha256:" + "A".repeat(64), "sha256:a", digest + "\n", null]) {
    for (const select of [v => v.target, v => v.sources[0], v => v.qualification_identity.source_inventory[0]]) { const v = fixture(); select(v).sha256 = sha; invalid(v); }
  }
});
rejection("UNKNOWN_DIMENSION_REJECTED", v => { v.dimension = "other"; });
rejection("UNKNOWN_SIDE_REJECTED", v => { v.side = "other"; });
rejection("UNKNOWN_CLAIM_TYPE_REJECTED", v => { v.claim_type = "RESOLUTION_ATTESTATION"; });
rejection("DEFINITION_ATTESTATION_REJECTED", v => { v.claim_type = "DEFINITION_ATTESTATION"; });
test("NOT_APPLICABLE_ONLY_SIGN", () => {
  valid(fixture("na"));
  for (const dimension of dimensions.filter(d => d !== "sign_convention")) { const v = fixture("na"); v.dimension = dimension; invalid(v); }
});
for (const dimension of ["reference_state", "standard_pressure", "standard_state"]) {
  rejection("NOT_APPLICABLE_" + dimension.toUpperCase() + "_REJECTED", v => { v.dimension = dimension; }, "na");
}
test("ASSOCIATION_ONLY_ASSOCIATION_DIMENSION", () => {
  for (const dimension of dimensions.filter(d => d !== "execution_reference_association")) { const v = fixture("association"); v.dimension = dimension; invalid(v); }
});
test("PROVENANCE_ATTESTATION_ONLY_PROVENANCE_DIMENSION", () => {
  for (const dimension of dimensions.filter(d => d !== "provenance_record_identity")) { const v = fixture("provenance"); v.dimension = dimension; invalid(v); }
});
test("IDENTITY_PROFILE_PERMISSIONS", () => {
  for (const dimension of ["standard_pressure", "standard_state", "reference_state", "amount_basis", "material_scope", "provenance_record_identity", "execution_reference_association", "qualification_evidence"]) {
    const v = fixture(); v.dimension = dimension; invalid(v);
  }
  for (const [dimension, side] of [["species_identity", "reference"], ["quantity_identity", "reference"], ["thermochemical_dataset", "subject"]]) {
    const v = fixture(); v.dimension = dimension; v.side = side; invalid(v);
  }
});
for (const [name, select] of [
  ["TARGET_CLOSED", v => v.target], ["SOURCE_DESCRIPTOR_CLOSED", v => v.sources[0]],
  ["QUALIFICATION_IDENTITY_CLOSED", v => v.qualification_identity],
]) rejection(name, v => { select(v).extra = true; });
rejection("NO_COMPLETE_SIDECAR_DIGEST_IN_IDENTITY", v => { v.qualification_identity.qualification_sha256 = digest; });
rejection("NO_EVIDENCE_SELF_DIGEST_IN_PROJECTED_IDENTITY", v => { v.qualification_identity.evidence_inventory_descriptors[0].sha256 = evidenceDigest; });
rejection("NO_LOCATORS_IN_PROJECTED_IDENTITY", v => { v.qualification_identity.source_inventory[0].locator = "synthetic-unread.json"; });
rejection("ASSOCIATION_BINDINGS_CLOSED", v => { v.claim.bindings.extra = binding("execution_record"); }, "association");
rejection("ASSOCIATION_HAS_NO_NUMERICAL_RESULT", v => { v.claim.value = 123; }, "association");
rejection("ASSOCIATION_MEANS_PAIR_SELECTION_ONLY", v => { v.claim.purpose = "scientific_equivalence"; }, "association");
rejection("PROVENANCE_CLAIM_CLOSED", v => { v.claim.original_source = "synthetic"; }, "provenance");
rejection("PROVENANCE_CLAIM_DOES_NOT_RESOLVE_SCIENTIFIC_STATE", v => { v.claim.reference_state = "resolved"; }, "provenance");
rejection("EVIDENCE_COVERAGE_EXCLUDES_SELF", v => { v.claim.entries[0].dimension = "qualification_evidence"; }, "coverage");
rejection("IDENTITY_CLAIM_HAS_NO_REPLACEMENT_VALUE", v => { v.claim.replacement_value = "synthetic"; });
for (const [name, field] of [["MANUAL_QUALIFIED_FIELD_REJECTED", "qualified"], ["MANUAL_ELIGIBLE_FIELD_REJECTED", "eligible"], ["TOLERANCE_FIELD_REJECTED", "tolerance"], ["ACCURACY_FIELD_REJECTED", "accuracy"]]) rejection(name, v => { v[field] = true; });
test("ALL_OVERRIDE_EQUIVALENTS_REJECTED", () => {
  for (const field of ["comparable", "approved", "accepted", "pass", "scientifically_valid", "resolved_value", "scientific_equivalence", "accuracy", "tolerance"]) {
    for (const kind of ["identity", "coverage", "na", "association", "provenance"]) { const v = fixture(kind); v.claim[field] = true; invalid(v); }
  }
});

function holes(values) {
  return [Array(1), ...[0, Math.floor(values.length / 2), values.length].map(index => { const a = values.slice(); a.splice(index, 0, undefined); delete a[index]; return a; })];
}
for (const [name, kind, get, set] of [
  ["SPARSE_SOURCES_REJECTED", "identity", v => v.sources, (v, a) => { v.sources = a; }],
  ["SPARSE_SOURCE_INVENTORY_REJECTED", "identity", v => v.qualification_identity.source_inventory, (v, a) => { v.qualification_identity.source_inventory = a; }],
  ["SPARSE_EVIDENCE_INVENTORY_REJECTED", "identity", v => v.qualification_identity.evidence_inventory_descriptors, (v, a) => { v.qualification_identity.evidence_inventory_descriptors = a; }],
  ["SPARSE_COVERAGE_REJECTED", "coverage", v => v.claim.entries, (v, a) => { v.claim.entries = a; }],
  ["SPARSE_COVERAGE_BINDINGS_REJECTED", "coverage", v => v.claim.entries.find(e => e.dimension === "unit").evidence_refs, (v, a) => { v.claim.entries.find(e => e.dimension === "unit").evidence_refs = a; }],
  ["SPARSE_PROJECTED_ASSESSMENT_EVIDENCE_REJECTED", "identity", v => v.qualification_identity.dimensions.temperature.subject.evidence_refs, (v, a) => { v.qualification_identity.dimensions.temperature.subject.evidence_refs = a; }],
]) test(name, () => {
  for (const sparse of holes(get(fixture(kind)))) {
    const v = fixture(kind); set(v, sparse); const before = structuredClone(v); freeze(v); invalid(v);
    assert.ok(validate(v).errors.some(e => e.includes("must be an own array element"))); assert.deepEqual(v, before);
  }
});
test("INHERITED_ARRAY_INDEX_REJECTED", () => {
  const v = fixture(); const array = Array(1); const prototype = Object.create(Array.prototype); prototype[0] = v.sources[0]; Object.setPrototypeOf(array, prototype); v.sources = array;
  invalid(v, false);
});
test("CUSTOM_INHERITED_ENTRIES_CANNOT_HIDE_INVALID_SOURCE", () => {
  const v = fixture(); v.sources = [{ unexpected: true }];
  let calls = 0;
  const prototype = Object.create(Array.prototype);
  Object.defineProperty(prototype, "entries", { value() { calls++; return [][Symbol.iterator](); } });
  Object.setPrototypeOf(v.sources, prototype);
  assert.equal(schemaValid(v), false);
  invalid(v, false);
  assert.equal(calls, 0);
  assert.ok(validate(v).errors.includes("evidence.sources must have ordinary Array.prototype"));
});
test("CUSTOM_INHERITED_ITERATOR_CANNOT_MUTATE_INPUT", () => {
  const v = fixture(); const before = structuredClone(v); let calls = 0;
  const prototype = Object.create(Array.prototype);
  Object.defineProperty(prototype, Symbol.iterator, { value: function* () { calls++; v.reason = "mutated"; yield* []; } });
  Object.setPrototypeOf(v.qualification_identity.source_inventory, prototype);
  assert.equal(validate(v).valid, false);
  assert.equal(calls, 0);
  assert.deepEqual(structuredClone(v), before);
  assert.equal(Object.getPrototypeOf(v.qualification_identity.source_inventory), prototype);
});
test("INHERITED_ITERATION_GETTERS_NEVER_EXECUTE", () => {
  for (const key of ["entries", Symbol.iterator]) {
    const v = fixture(); let calls = 0;
    const prototype = Object.create(Array.prototype);
    Object.defineProperty(prototype, key, { get() { calls++; throw new Error("must not execute"); } });
    Object.setPrototypeOf(v.sources, prototype);
    assert.doesNotThrow(() => invalid(v, false)); assert.equal(calls, 0);
  }
});
test("FROZEN_EXOTIC_INPUT_REJECTED_WITHOUT_EXECUTION_OR_MUTATION", () => {
  for (const key of ["entries", Symbol.iterator]) {
    const v = fixture("coverage"); const before = structuredClone(v); let calls = 0;
    const prototype = Object.create(Array.prototype);
    Object.defineProperty(prototype, key, { get() { calls++; v.reason = "mutated"; throw new Error("must not execute"); } });
    Object.setPrototypeOf(v.claim.entries, prototype); freeze(v);
    assert.doesNotThrow(() => invalid(v, false)); assert.equal(calls, 0);
    assert.deepEqual(structuredClone(v), before); assert.equal(Object.getPrototypeOf(v.claim.entries), prototype);
  }
});
test("OWN_ARRAY_METHODS_AND_SYMBOLS_REJECTED_WITHOUT_EXECUTION", () => {
  for (const key of ["entries", "values", "keys", "forEach", "map", "filter", "every", "some", "reduce", "custom", "foo", Symbol.iterator, Symbol("other")]) {
    for (const getter of [false, true]) {
      const v = fixture(); let calls = 0;
      Object.defineProperty(v.sources, key, getter
        ? { get() { calls++; throw new Error("must not execute"); } }
        : { value() { calls++; throw new Error("must not execute"); } });
      assert.equal(Object.getPrototypeOf(v.sources), Array.prototype);
      assert.doesNotThrow(() => invalid(v, false)); assert.equal(calls, 0);
      assert.ok(validate(v).errors.includes("evidence.sources has an unsupported own property"));
    }
  }
});
test("ARRAY_PROTOTYPE_REJECTED_BEFORE_CHILD_DESCRIPTOR_INSPECTION", () => {
  const v = fixture(); let calls = 0;
  Object.setPrototypeOf(v.sources, Object.create(Array.prototype));
  Object.defineProperty(v.sources, "0", { get() { calls++; throw new Error("child must not be inspected"); } });
  assert.doesNotThrow(() => invalid(v, false)); assert.equal(calls, 0);
  assert.deepEqual(validate(v).errors, ["evidence.sources must have ordinary Array.prototype"]);
});
test("NULL_ARRAY_PROTOTYPE_REJECTED", () => {
  const v = fixture(); Object.setPrototypeOf(v.sources, null);
  assert.doesNotThrow(() => invalid(v, false));
});
test("NONCANONICAL_OR_OUT_OF_RANGE_OWN_ARRAY_KEYS_REJECTED", () => {
  for (const key of ["01", "-1", "1.0", "4294967295", "9007199254740992"]) {
    const v = fixture(); Object.defineProperty(v.sources, key, { value: "not an array index" });
    invalid(v, false);
  }
});
test("OWN_INDEX_ACCESSOR_REJECTED_WITHOUT_EXECUTION", () => {
  const v = fixture(); let calls = 0;
  Object.defineProperty(v.sources, "0", { get() { calls++; throw new Error("must not execute"); } });
  assert.doesNotThrow(() => invalid(v, false)); assert.equal(calls, 0);
});
test("REFLECTIVE_INSPECTION_FAILURE_RETURNS_INVALID", () => {
  for (const operation of ["getPrototypeOf", "ownKeys", "getOwnPropertyDescriptor"]) {
    const v = fixture(); let calls = 0;
    v.sources = new Proxy(v.sources, { [operation]() { calls++; throw new Error("do not expose trap message"); } });
    let result; assert.doesNotThrow(() => { result = validate(v); });
    assert.equal(result.valid, false); assert.equal(calls, 1);
    assert.deepEqual(result.errors, ["evidence.sources could not be inspected as JSON data"]);
  }
  const v = fixture(); const proxy = Proxy.revocable([], {}); proxy.revoke(); v.sources = proxy.proxy;
  assert.doesNotThrow(() => invalid(v, false));
});
test("EXOTIC_PROTOTYPES_REJECTED_AT_EVERY_NESTED_ARRAY", () => {
  function locations(v, path = []) {
    if (!v || typeof v !== "object") return [];
    return [...(Array.isArray(v) ? [path] : []), ...Object.keys(v).flatMap(key => locations(v[key], [...path, key]))];
  }
  for (const kind of ["identity", "coverage", "na", "association", "provenance"]) {
    for (const path of locations(fixture(kind))) {
      const v = fixture(kind); let array = v;
      for (const key of path) array = array[key];
      let calls = 0; const prototype = Object.create(Array.prototype);
      for (const key of ["entries", Symbol.iterator]) Object.defineProperty(prototype, key, { get() { calls++; throw new Error("must not execute"); } });
      Object.setPrototypeOf(array, prototype);
      assert.doesNotThrow(() => invalid(v, false)); assert.equal(calls, 0);
    }
  }
});
test("ORDINARY_DENSE_AND_JSON_PARSED_INPUTS_REMAIN_VALID", () => {
  for (const kind of ["identity", "coverage", "na", "association", "provenance"]) {
    const v = fixture(kind);
    v.sources.push({ ...v.sources[0], selector: "/second-source-section" });
    assert.equal(Object.getPrototypeOf(v.sources), Array.prototype); valid(freeze(v));
    valid(freeze(JSON.parse(JSON.stringify(v))));
  }
});
test("INHERITED_OBJECT_FIELDS_CANNOT_SATISFY_CONTRACT", () => {
  const v = fixture(); delete v.target.sha256;
  Object.setPrototypeOf(v.target, { sha256: digest }); invalid(v, false);
  const plain = fixture(); Object.setPrototypeOf(plain.target, null); valid(plain);
});
test("DENSE_ARRAYS_PRESERVED", () => { for (const kind of ["identity", "coverage", "association"]) { const v = fixture(kind); const before = structuredClone(v); valid(v); assert.deepEqual(v, before); } });
test("INPUT_IMMUTABILITY", () => {
  for (const kind of ["identity", "na", "association", "provenance", "coverage"]) {
    const v = fixture(kind); const before = structuredClone(v); freeze(v); valid(v); assert.deepEqual(v, before);
    const bad = structuredClone(v); bad.claim.override = true; const badBefore = structuredClone(bad); freeze(bad); invalid(bad); assert.deepEqual(bad, badBefore);
  }
});

const timeCases = [
  ["0000-02-29T00:00:00Z", true], ["2000-02-29T00:00:00Z", true], ["2024-02-29T23:59:59.123456789Z", true],
  ["2026-10-06T10:00:00Z", true], ["9999-12-31T23:59:59.1Z", true],
  ["1900-02-29T00:00:00Z", false], ["2026-02-29T00:00:00Z", false], ["2026-04-31T00:00:00Z", false],
  ["2016-12-31T23:59:60Z", false], ["2026-01-01T00:00:00+00:00", false], ["2026-01-01T05:30:00+05:30", false],
  ["2026-01-01t00:00:00z", false], ["2026-01-01 00:00:00Z", false], ["2026-01-01T24:00:00Z", false],
  ["2026-01-01T00:60:00Z", false], ["2026-01-01T00:00:00.Z", false], ["2026-01-01T00:00:00Z\n", false],
  ["2026-01-01T00:00:00", false], ["", false], [null, false], [123, false],
];
test("TIMESTAMP_SCHEMA_RUNTIME_PARITY", () => {
  for (const [timestamp, expected] of timeCases) {
    const v = fixture(); v.declared_at = timestamp; v.reviewed_at = timestamp;
    assert.equal(schemaValid(v), expected, "schema " + timestamp); assert.equal(validate(v).valid, expected, "runtime " + timestamp);
    const q = fixture(); q.qualification_identity.declaration.declared_at = timestamp;
    assert.equal(schemaValid(q), expected); assert.equal(validate(q).valid, expected);
  }
});
rejection("LEAP_SECOND_REJECTED", v => { v.reviewed_at = "2016-12-31T23:59:60Z"; });
rejection("NUMERIC_OFFSET_REJECTED", v => { v.reviewed_at = "2026-01-02T00:00:00+00:00"; });
rejection("REVIEW_BEFORE_DECLARATION_REJECTED", v => { v.reviewed_at = "2025-12-31T23:59:59Z"; }, "identity", false);
test("REVIEW_ORDER_PRESERVES_SUBMILLISECOND_PRECISION", () => {
  const v = fixture(); v.declared_at = "2026-01-01T00:00:00.123456789Z"; v.reviewed_at = "2026-01-01T00:00:00.123456788Z"; invalid(v, false);
  v.reviewed_at = "2026-01-01T00:00:00.1234567890Z"; valid(v);
  v.declared_at = "2026-01-01T00:00:00Z"; v.reviewed_at = "2026-01-01T00:00:00.0000Z"; valid(v);
});
test("SOURCE_DATE_PARITY", () => {
  for (const [date, expected] of [[null, true], ["2000-02-29", true], ["0000-02-29", true], ["2026-02-30", false], ["1900-02-29", false], ["2026-01-01T00:00:00Z", false], ["2026-01-01\n", false]]) {
    const v = fixture(); v.sources[0].source_date = date; assert.equal(schemaValid(v), expected); assert.equal(validate(v).valid, expected);
  }
});
rejection("DUPLICATE_SOURCE_BINDING_REJECTED", v => { v.sources.push({ ...v.sources[0], source_identity: "Different prose cannot disambiguate same binding" }); }, "identity", false);
rejection("CONFLICTING_DIGEST_DECLARATIONS_REJECTED", v => { v.sources.push({ ...v.sources[0], sha256: digest, selector: "/other" }); }, "identity", false);
rejection("SOURCE_INVENTORY_DIGEST_MISMATCH_REJECTED", v => { v.target.sha256 = evidenceDigest; }, "identity", false);
rejection("SELF_DIGEST_OUTSIDE_PROJECTION_REJECTED", v => { v.sources[0].artifact_id = v.evidence_id; }, "identity", false);
rejection("DUPLICATE_PROJECTED_ID_REJECTED", v => { v.qualification_identity.evidence_inventory_descriptors.push({ ...v.qualification_identity.evidence_inventory_descriptors[0] }); }, "identity", false);
rejection("UNSORTED_INVENTORY_REJECTED", v => { v.qualification_identity.source_inventory.reverse(); }, "identity", false);
rejection("ASSOCIATION_ROLE_MISMATCH_REJECTED", v => { v.claim.bindings.raw_execution_input = binding("recorded_output"); }, "association", false);
rejection("ASSOCIATION_SELECTED_OUTPUT_MISMATCH_REJECTED", v => { v.claim.selected_subject_output.selector = "/detonex_outputs/1"; }, "association", false);
rejection("ASSOCIATION_WRONG_SIDE_TARGET_REJECTED", v => { v.target = { ...v.qualification_identity.assessment_pair.reference_output, sha256: digest }; }, "association", false);
rejection("COVERAGE_WRONG_SIDE_REJECTED", v => { v.claim.entries[0].side = "reference"; }, "coverage", false);
rejection("COVERAGE_MISSING_PROJECTED_EVIDENCE_REJECTED", v => { v.claim.entries.find(e => e.dimension === "unit").evidence_refs = []; }, "coverage", false);
rejection("COVERAGE_RECURSIVE_BINDING_REJECTED", v => { const r = v.claim.entries.find(e => e.dimension === "unit").evidence_refs[0]; r.artifact_id = v.evidence_id; }, "coverage", false);
test("SELECTOR_SYNTAX_PARITY", () => {
  for (const selector of ["", "$.value", "/bad~2", null, 42]) { const v = fixture(); v.target.selector = selector; invalid(v); }
  for (const selector of ["/a~1b/~0key", "/", "/items/0"]) { const v = fixture(); v.target.selector = selector; valid(v); }
});
test("SCHEMA_RUNTIME_PARITY", () => {
  for (const kind of ["identity", "na", "association", "provenance", "coverage"]) {
    const original = fixture(kind);
    for (const field of Object.keys(original)) { const v = structuredClone(original); delete v[field]; invalid(v); }
    for (const select of [v => v.target, v => v.sources[0], v => v.qualification_identity, v => v.claim]) {
      for (const key of Object.keys(select(original))) { const v = fixture(kind); delete select(v)[key]; invalid(v); }
    }
    for (const replacement of [null, [], 12, true, "bad"]) {
      for (const key of ["qualification_identity", "target", "sources", "claim"]) { const v = fixture(kind); v[key] = replacement; invalid(v); }
    }
  }
});
test("MALFORMED_NESTED_DATA_NEVER_THROWS_OR_BYPASSES_SCHEMA", () => {
  function paths(v, path = []) {
    if (!v || typeof v !== "object") return [];
    return Object.keys(v).flatMap(key => [[...path, key], ...paths(v[key], [...path, key])]);
  }
  for (const kind of ["identity", "coverage", "association", "provenance", "na"]) {
    const original = fixture(kind);
    for (const path of paths(original)) {
      for (const replacement of [null, [], {}, { toString: null }, 7, "", false]) {
        const v = structuredClone(original);
        let parent = v;
        for (const key of path.slice(0, -1)) parent = parent[key];
        parent[path.at(-1)] = replacement;
        const result = validate(v);
        if (!schemaValid(v)) assert.equal(result.valid, false, kind + ": " + path.join("."));
      }
    }
  }
});
test("NO_NETWORK_BEHAVIOR", async () => {
  const previous = globalThis.fetch; globalThis.fetch = () => { throw new Error("Network must not be used"); };
  try { valid(fixture()); } finally { globalThis.fetch = previous; }
  const source = await readFile(new URL("validate-scientific-qualification-evidence.mjs", import.meta.url), "utf8");
  assert.deepEqual([...source.matchAll(/from\s+"([^"]+)"/g)].map(m => m[1]), ["./validate-scientific-qualification.mjs"]);
  assert.doesNotMatch(source, /\bfetch\s*\(|\bimport\s*\(|\brequire\s*\(|evaluateComparisonGate|classifyGatedComparison|buildValidationReport|generate-validation-report|run-public-benchmark-harness/);
  assert.doesNotMatch(source, /node:(fs|http|https|child_process|crypto)/);
});
test("PROTECTED_60B4C_EVIDENCE_CONTRACT_GIT_IDENTITIES_UNCHANGED", () => {
  const root = new URL("../../", import.meta.url);
  // Blob identities derived from merged 60B.4C commit
  // 338d7cec6710d4c9375587d783c0f26178bd14d5; only production contracts are pinned.
  const approved = {
    "validation/references/schema/scientific-qualification-evidence.schema.json": "faca73e0be10277a53a005dc61154af114918470",
    "validation/references/validate-scientific-qualification-evidence.mjs": "5cd1f295b74cc41c549164c437c77ba4ea7c4bb0",
  };
  // Git stores canonical content; Windows may check text out as CRLF. Raw
  // working-tree hashes are not portable identities. Use Git's path-aware clean
  // filtering on the actual working file, without generic whitespace normalization.
  for (const [path, expected] of Object.entries(approved)) {
    const actual = execFileSync("git", ["hash-object", "--path=" + path, path], {
      cwd: root, encoding: "utf8",
    }).trim();
    assert.equal(actual, expected, path + " differs from its approved 60B.4C canonical Git content");
  }
});
