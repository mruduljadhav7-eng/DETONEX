import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import test from "node:test";
// Test-only dependencies already installed by the repository's pnpm lockfile.
// No production validator imports AJV or reads schemas/artifacts.
import Ajv2020 from "../../node_modules/.pnpm/node_modules/ajv/dist/2020.js";
import addFormats from "../../node_modules/.pnpm/node_modules/ajv-formats/dist/index.js";
import {
  validateScientificQualification, QUALIFICATION_SCHEMA_VERSION, QUALIFICATION_PROFILE,
  QUALIFICATION_DIMENSIONS, QUALIFICATION_ARTIFACT_ROLES,
} from "./validate-scientific-qualification.mjs";
import { validateScientificQualificationResult } from "./validate-scientific-qualification-result.mjs";

const root = new URL("../../", import.meta.url);
const schema = JSON.parse(await readFile(new URL("schema/scientific-qualification.schema.json", import.meta.url), "utf8"));
const resultSchema = JSON.parse(await readFile(new URL("schema/scientific-qualification-result.schema.json", import.meta.url), "utf8"));
const dimensions = [
  "species_identity", "quantity_identity", "temperature", "initial_pressure",
  "standard_pressure", "standard_state", "reference_state", "unit", "amount_basis",
  "material_scope", "sign_convention", "thermochemical_dataset", "scientific_model",
  "reference_case_revision", "execution_revision", "provenance_record_identity",
  "execution_reference_association", "recorded_output_execution_association", "qualification_evidence",
];
const digest = "sha256:" + "a".repeat(64); // Syntax fixture, never a verified file digest.
const id = (role) => "synthetic-" + role;
const valueRef = (role = "raw_execution_input") => ({ artifact_id: id(role), selector: "/synthetic/value" });
const evidenceRef = (dimension, side) => ({
  artifact_id: id("qualification_evidence"), selector: null, supported_dimension: dimension, side,
});
const unresolved = () => ({ status: "UNRESOLVED", value_ref: null, reason: "Synthetic evidence not resolved.", evidence_refs: [] });
function qualification() {
  return {
    schema_version: "1.0.0", profile: QUALIFICATION_PROFILE,
    artifacts: QUALIFICATION_ARTIFACT_ROLES.map((role) => ({
      id: id(role), role, sha256: digest, format: "json",
      schema_version: ["raw_execution_input", "qualification_evidence"].includes(role) ? null : "1.0.0",
      locator: "synthetic-unread/" + role + ".json",
    })),
    assessment_pair: {
      execution_record_artifact_id: id("execution_record"), recorded_output: valueRef("recorded_output"),
      reference_case_artifact_id: id("reference_case"), reference_output: valueRef("reference_case"),
      comparison_context_artifact_id: id("comparison_context"), mode: "strict_like_for_like",
    },
    declaration: { declared_by: "synthetic-author", declared_at: "2026-01-01T00:00:00Z", reason: "Contract test only." },
    dimensions: Object.fromEntries(dimensions.map((dimension) => [dimension, { subject: unresolved(), reference: unresolved() }])),
  };
}
function resolve(q, dimension = "species_identity", side = "subject") {
  const assessment = q.dimensions[dimension][side];
  Object.assign(assessment, { status: "RESOLVED", value_ref: valueRef(side === "subject" ? "raw_execution_input" : "reference_case"), evidence_refs: [evidenceRef(dimension, side)] });
  return assessment;
}
function notApplicable(q, dimension = "sign_convention", side = "subject") {
  const assessment = q.dimensions[dimension][side];
  Object.assign(assessment, { status: "NOT_APPLICABLE", value_ref: null, reason: "Synthetic explicit applicability declaration.", evidence_refs: [evidenceRef(dimension, side)] });
  return assessment;
}
function result() {
  return {
    schema_version: "1.0.0", qualification_schema_version: "1.0.0", profile: QUALIFICATION_PROFILE,
    qualification_sha256: digest, status: "READY_FOR_STRICT_GATE", blocking_dimension: null,
    dimension_results: Object.fromEntries(dimensions.map((dimension) => [dimension, { status: "RESOLVED_EQUAL" }])),
    diagnostics: [], evaluator_version: "synthetic-contract-fixture-1",
  };
}
function block(r, dimension = "reference_state", status = "UNRESOLVED") {
  r.dimension_results[dimension].status = status;
  r.blocking_dimension = dimension;
  r.status = { UNRESOLVED: "BLOCKED_UNRESOLVED", RESOLVED_DIFFERENT: "BLOCKED_MISMATCH", INVALID_BINDING: "BLOCKED_INVALID_BINDING", MISSING_EVIDENCE: "BLOCKED_MISSING_EVIDENCE" }[status];
  return r;
}

// Use the actual draft 2020-12 validator, including date-time format checks.
// Strict mode is an AJV schema-authoring policy, not a JSON Schema assertion.
const ajv = new Ajv2020({ strict: false, allErrors: true });
addFormats(ajv);
assert.equal(ajv.validateSchema(schema), true);
assert.equal(ajv.validateSchema(resultSchema), true);
const validateQualificationSchema = ajv.compile(schema);
const validateResultSchema = ajv.compile(resultSchema);
function valid(q) {
  assert.equal(validateQualificationSchema(q), true, "qualification JSON Schema");
  assert.deepEqual(validateScientificQualification(q), { valid: true, errors: [] });
}
function invalid(q, structural = true) {
  const checked = validateScientificQualification(q);
  assert.equal(checked.valid, false);
  assert.ok(checked.errors.length > 0);
  if (structural) assert.equal(validateQualificationSchema(q), false, "qualification JSON Schema must also reject");
}
function validResult(r) {
  assert.equal(validateResultSchema(r), true, "result JSON Schema");
  assert.deepEqual(validateScientificQualificationResult(r), { valid: true, errors: [] });
}
function invalidResult(r, structural = true) {
  const checked = validateScientificQualificationResult(r);
  assert.equal(checked.valid, false);
  assert.ok(checked.errors.length > 0);
  if (structural) assert.equal(validateResultSchema(r), false, "result JSON Schema must also reject");
}
function qTest(name, mutate, structural = true) {
  test(name, () => { const q = qualification(); mutate(q); invalid(q, structural); });
}
function rTest(name, mutate, structural = true) {
  test(name, () => { const r = result(); mutate(r); invalidResult(r, structural); });
}

test("SCHEMA_VERSION_1_VALID", () => { assert.equal(QUALIFICATION_SCHEMA_VERSION, "1.0.0"); valid(qualification()); });
qTest("UNSUPPORTED_SCHEMA_VERSION_REJECTED", (q) => { q.schema_version = "1.1.0"; });
qTest("UNSUPPORTED_PROFILE_REJECTED", (q) => { q.profile = "synthetic-unsupported-profile"; });
qTest("CLOSED_TOP_LEVEL_OBJECT", (q) => { q.extra = true; });
qTest("DUPLICATE_ARTIFACT_ID_REJECTED", (q) => { q.artifacts.push(structuredClone(q.artifacts[0])); }, false);
test("INVALID_SHA256_REJECTED", () => {
  for (const sha of ["a".repeat(64), "sha256:" + "A".repeat(64), "sha256:" + "a".repeat(63), "sha256:" + "a".repeat(65), "md5:" + "a".repeat(32), "sha256:" + "g".repeat(64), digest + "\n", null, 123]) {
    const q = qualification(); q.artifacts[0].sha256 = sha; invalid(q);
    const r = result(); r.qualification_sha256 = sha; invalidResult(r);
  }
  const q = qualification(); delete q.artifacts[0].sha256; invalid(q);
});
qTest("MISSING_BOUND_ARTIFACT_REJECTED", (q) => { q.artifacts = q.artifacts.filter((a) => a.role !== "execution_record"); });
qTest("RESOLVED_REQUIRES_VALUE_REF", (q) => { resolve(q).value_ref = null; });
qTest("RESOLVED_REQUIRES_EVIDENCE", (q) => { resolve(q).evidence_refs = []; });
qTest("UNRESOLVED_REQUIRES_NULL_VALUE_REF", (q) => { q.dimensions.species_identity.subject.value_ref = valueRef(); });
qTest("UNRESOLVED_REQUIRES_REASON", (q) => { q.dimensions.species_identity.subject.reason = " \t\n"; });
test("UNRESOLVED_BOTH_SIDES_STRUCTURALLY_REPRESENTABLE", () => {
  const q = qualification(); valid(q);
  assert.equal(q.dimensions.reference_state.subject.status, "UNRESOLVED");
  assert.equal(q.dimensions.reference_state.reference.status, "UNRESOLVED");
  assert.deepEqual(Object.keys(validateScientificQualification(q)).sort(), ["errors", "valid"]);
  const r = block(result()); validResult(r);
  r.status = "READY_FOR_STRICT_GATE"; r.blocking_dimension = null; invalidResult(r);
});
test("IDENTICAL_UNKNOWN_TEXT_CANNOT_BE_RESOLVED_VALUE", () => {
  for (const value of ["unknown", "unresolved", "not known"]) {
    const q = qualification();
    for (const side of ["subject", "reference"]) resolve(q, "reference_state", side).value_ref = value;
    invalid(q);
  }
});
qTest("NOT_APPLICABLE_REQUIRES_NULL_VALUE_REF", (q) => { notApplicable(q).value_ref = valueRef(); });
qTest("NOT_APPLICABLE_REQUIRES_REASON", (q) => { notApplicable(q).reason = "  "; });
qTest("NOT_APPLICABLE_REQUIRES_EVIDENCE", (q) => { notApplicable(q).evidence_refs = []; });
qTest("REFERENCE_STATE_NOT_APPLICABLE_REJECTED", (q) => { notApplicable(q, "reference_state"); });
qTest("STANDARD_PRESSURE_NOT_APPLICABLE_REJECTED", (q) => { notApplicable(q, "standard_pressure"); });
test("SIGN_NOT_APPLICABLE_ALLOWED_WITH_EVIDENCE", () => {
  const q = qualification(); notApplicable(q); notApplicable(q, "sign_convention", "reference"); valid(q);
  const r = result(); r.dimension_results.sign_convention.status = "JUSTIFIED_NOT_APPLICABLE"; validResult(r);
});
test("INITIAL_AND_STANDARD_PRESSURE_ARE_SEPARATE_DIMENSIONS", () => {
  const q = qualification(); resolve(q, "initial_pressure"); valid(q);
  assert.equal(q.dimensions.standard_pressure.subject.value_ref, null);
  assert.equal(q.dimensions.standard_pressure.subject.status, "UNRESOLVED");
  for (const dimension of ["initial_pressure", "standard_pressure", "standard_state"]) {
    const missing = structuredClone(q); delete missing.dimensions[dimension]; invalid(missing);
  }
});
test("ALL_REQUIRED_DIMENSIONS_PRESENT", () => {
  assert.deepEqual(QUALIFICATION_DIMENSIONS, dimensions);
  for (const dimension of dimensions) {
    const q = qualification(); delete q.dimensions[dimension]; invalid(q);
    const r = result(); delete r.dimension_results[dimension]; invalidResult(r);
  }
});
qTest("UNKNOWN_DIMENSION_REJECTED", (q) => { q.dimensions.synthetic_unknown = q.dimensions.unit; });
qTest("VALUE_REF_ARTIFACT_MUST_EXIST", (q) => { resolve(q).value_ref.artifact_id = "synthetic-absent"; }, false);
qTest("EVIDENCE_REF_ARTIFACT_MUST_EXIST", (q) => { resolve(q).evidence_refs[0].artifact_id = "synthetic-absent"; }, false);
qTest("EVIDENCE_REF_ROLE_MUST_BE_QUALIFICATION_EVIDENCE", (q) => { resolve(q).evidence_refs[0].artifact_id = id("execution_record"); }, false);
qTest("EVIDENCE_DIMENSION_MUST_MATCH", (q) => { resolve(q).evidence_refs[0].supported_dimension = "unit"; }, false);
qTest("MANUAL_QUALIFIED_FIELD_REJECTED", (q) => { q.qualified = true; });
qTest("MANUAL_ELIGIBLE_FIELD_REJECTED", (q) => { q.eligible = true; });
test("RESULT_SCHEMA_VALID", () => {
  validResult(result());
  for (const status of ["UNRESOLVED", "RESOLVED_DIFFERENT", "INVALID_BINDING", "MISSING_EVIDENCE"]) validResult(block(result(), "reference_state", status));
});
rTest("READY_RESULT_HAS_NO_BLOCKER", (r) => { r.blocking_dimension = "unit"; });
rTest("BLOCKED_RESULT_REQUIRES_BLOCKER", (r) => { block(r); r.blocking_dimension = null; });
rTest("UNRESOLVED_RESULT_CANNOT_EQUAL", (r) => { block(r); r.dimension_results.reference_state.equal = true; });
rTest("READY_RESULT_CANNOT_CONTAIN_UNRESOLVED", (r) => { r.dimension_results.reference_state.status = "UNRESOLVED"; });
rTest("READY_RESULT_CANNOT_CONTAIN_DIFFERENT", (r) => { r.dimension_results.unit.status = "RESOLVED_DIFFERENT"; });
test("JUSTIFIED_NOT_APPLICABLE_PROFILE_RULE_ENFORCED", () => {
  for (const dimension of dimensions.filter((d) => d !== "sign_convention")) {
    const r = result(); r.dimension_results[dimension].status = "JUSTIFIED_NOT_APPLICABLE"; invalidResult(r);
    for (const side of ["subject", "reference"]) {
      const q = qualification(); notApplicable(q, dimension, side); invalid(q);
    }
  }
});
test("RESULT_ARITHMETIC_FIELDS_REJECTED", () => {
  for (const field of ["difference", "percent_difference", "accuracy", "equal", "value"]) {
    const r = result(); r[field] = 0; invalidResult(r);
    const nested = result(); nested.dimension_results.unit[field] = 0; invalidResult(nested);
    const diagnostic = result(); diagnostic.diagnostics.push({ dimension: "unit", code: "SYNTHETIC", message: "Fixture", [field]: 0 }); invalidResult(diagnostic);
  }
});
test("RESULT_TOLERANCE_FIELDS_REJECTED", () => {
  for (const field of ["tolerance", "pass_within_tolerance"]) {
    const r = result(); r[field] = true; invalidResult(r);
    const nested = result(); nested.dimension_results.unit[field] = true; invalidResult(nested);
  }
});
function freeze(value) {
  if (value && typeof value === "object") { Object.values(value).forEach(freeze); Object.freeze(value); }
  return value;
}
test("INPUT_IMMUTABILITY", () => {
  const q = qualification(); resolve(q); notApplicable(q);
  const bad = structuredClone(q); bad.qualified = true;
  const r = block(result());
  const badResult = structuredClone(r); badResult.status = "READY_FOR_STRICT_GATE";
  for (const [input, validator] of [[q, validateScientificQualification], [bad, validateScientificQualification], [r, validateScientificQualificationResult], [badResult, validateScientificQualificationResult]]) {
    const before = structuredClone(input); freeze(input); validator(input); assert.deepEqual(input, before);
  }
});
test("PROTECTED_60B4A_CONTRACT_GIT_IDENTITIES_UNCHANGED", () => {
  // Blob identities derived from merged 60B.4A commit
  // d7357fd00fbeafd71744f4df6e8a5f6b3fa5e004; only production contracts are pinned.
  const approved = {
    "validation/references/schema/scientific-qualification.schema.json": "1a44077c5dd2b129e7921e8e82aab58abd82bf73",
    "validation/references/validate-scientific-qualification.mjs": "0a325053401a4fe327d28853d29df7c930623b2c",
    "validation/references/schema/scientific-qualification-result.schema.json": "e9c7e1e2a85149bdc1bec3af760200b7e64f107c",
    "validation/references/validate-scientific-qualification-result.mjs": "59129d24da0d1d21968e460f358da516f50f9c81",
  };
  // Git stores canonical content; Windows may check text out as CRLF. Raw
  // working-tree hashes are not portable identities. Use Git's path-aware clean
  // filtering on the actual working file, without generic whitespace normalization.
  for (const [path, expected] of Object.entries(approved)) {
    const actual = execFileSync("git", ["hash-object", "--path=" + path, path], {
      cwd: root, encoding: "utf8",
    }).trim();
    assert.equal(actual, expected, path + " differs from its approved 60B.4A canonical Git content");
  }
});

test("ALL_RESOLVED_REFERENCE_STRUCTURES_VALID_WITHOUT_LOADING", () => {
  const q = qualification();
  for (const dimension of dimensions) for (const side of ["subject", "reference"]) resolve(q, dimension, side);
  valid(q); // Locators do not exist; selectors/bytes/scientific truth are not checked.
});
test("OPTIONAL_CATALOGUE_AND_MULTIPLE_EVIDENCE_BINDINGS", () => {
  const q = qualification(); q.artifacts = q.artifacts.filter((a) => a.role !== "catalogue");
  q.artifacts.push({ id: "synthetic-extra-evidence", role: "qualification_evidence", sha256: digest, format: "pdf", schema_version: null, locator: "synthetic-unread/source.pdf" });
  resolve(q).evidence_refs.push({ ...evidenceRef("species_identity", "subject"), artifact_id: "synthetic-extra-evidence" }); valid(q);
});
test("REQUIRED_ARTIFACT_ROLES", () => {
  for (const role of QUALIFICATION_ARTIFACT_ROLES.filter((r) => r !== "catalogue")) {
    const q = qualification(); q.artifacts = q.artifacts.filter((a) => a.role !== role); invalid(q);
  }
});
qTest("UNKNOWN_ARTIFACT_ROLE", (q) => { q.artifacts[0].role = "synthetic_other"; });
qTest("UNHASHED_BINDING_REJECTED", (q) => { delete q.artifacts[0].sha256; });
qTest("HASH_ALIAS_REJECTED", (q) => { q.artifacts[0].hash = q.artifacts[0].sha256; delete q.artifacts[0].sha256; });
qTest("STRUCTURED_ARTIFACT_NEEDS_VERSION", (q) => { q.artifacts.find((a) => a.role === "execution_record").schema_version = null; });
qTest("STRUCTURED_ARTIFACT_NEEDS_JSON", (q) => { q.artifacts.find((a) => a.role === "execution_record").format = "pdf"; });
qTest("UNKNOWN_ARTIFACT_FORMAT", (q) => { q.artifacts[0].format = "executable"; });
qTest("NON_JSON_VERSION_REJECTED", (q) => { const a = q.artifacts.find((a) => a.role === "qualification_evidence"); a.format = "pdf"; a.schema_version = "1.0.0"; });
qTest("BLANK_LOCATOR_REJECTED", (q) => { q.artifacts[0].locator = "  "; });
qTest("INVALID_ARTIFACT_ID_REJECTED", (q) => { q.artifacts[0].id += "\n"; });
qTest("ASSOCIATION_ROLE_MUST_MATCH", (q) => { q.assessment_pair.execution_record_artifact_id = id("recorded_output"); }, false);
qTest("SELECTED_OUTPUT_ROLE_MUST_MATCH", (q) => { q.assessment_pair.recorded_output.artifact_id = id("reference_case"); }, false);
qTest("REFERENCE_OUTPUT_MUST_BELONG_TO_SELECTED_CASE", (q) => {
  q.artifacts.push({ ...q.artifacts.find((a) => a.role === "reference_case"), id: "synthetic-other-case" });
  q.assessment_pair.reference_output.artifact_id = "synthetic-other-case";
}, false);
qTest("CROSS_METHOD_MODE_REJECTED", (q) => { q.assessment_pair.mode = "cross_method"; });
qTest("EVIDENCE_SIDE_MUST_MATCH", (q) => { resolve(q).evidence_refs[0].side = "reference"; }, false);
qTest("UNRESOLVED_EVIDENCE_STILL_VALIDATED", (q) => { q.dimensions.unit.subject.evidence_refs = [evidenceRef("temperature", "subject")]; }, false);
test("UNRESOLVED_WITH_OPTIONAL_EVIDENCE_VALID", () => { const q = qualification(); q.dimensions.unit.subject.evidence_refs = [evidenceRef("unit", "subject")]; valid(q); });
test("SELECTOR_SYNTAX", () => {
  for (const selector of ["", "  ", "unknown", "$.value", "/bad~2escape", null, 123]) {
    const q = qualification(); resolve(q).value_ref.selector = selector; invalid(q);
  }
  for (const selector of ["/synthetic/value", "/a~1b/~0key", "/items/0", "/"]) {
    const q = qualification(); resolve(q).value_ref.selector = selector; valid(q);
  }
});
test("CLOSED_NESTED_OBJECTS", () => {
  for (const select of [
    (q) => q.artifacts[0], (q) => q.assessment_pair, (q) => q.assessment_pair.recorded_output,
    (q) => q.declaration, (q) => q.dimensions.unit, (q) => q.dimensions.unit.subject,
    (q) => resolve(q).value_ref, (q) => resolve(q).evidence_refs[0],
  ]) {
    const q = qualification(); select(q).qualified = true; invalid(q);
  }
});
test("DECLARATION_REQUIRED_NONBLANK_AND_VALID_DATE", () => {
  for (const field of ["declared_by", "declared_at", "reason"]) {
    const q = qualification(); q.declaration[field] = " \n"; invalid(q);
    const missing = qualification(); delete missing.declaration[field]; invalid(missing);
  }
  const q = qualification(); q.declaration.declared_at = "2026-02-30T00:00:00Z"; invalid(q);
});
test("ASSESSMENT_DISCRIMINATOR_AND_REQUIRED_FIELDS", () => {
  for (const status of ["resolved", "UNKNOWN", "RESOLVED_EQUAL", null]) {
    const q = qualification(); q.dimensions.unit.subject.status = status; invalid(q);
  }
  for (const field of ["status", "value_ref", "reason", "evidence_refs"]) {
    const q = qualification(); delete q.dimensions.unit.subject[field]; invalid(q);
  }
});
test("COPIED_VALUES_AND_MANUAL_OVERRIDES_REJECTED", () => {
  for (const field of ["qualified", "eligible", "comparable", "accuracy", "tolerance", "value"]) {
    const q = qualification(); q.dimensions.standard_pressure.subject[field] = true; invalid(q);
    const r = result(); r[field] = true; invalidResult(r);
  }
});
test("RESULT_UNSUPPORTED_VERSIONS_PROFILE_STATUS", () => {
  for (const field of ["schema_version", "qualification_schema_version", "profile", "status"]) {
    const r = result(); r[field] = "synthetic-unsupported"; invalidResult(r);
  }
  const r = result(); r.dimension_results.unit.status = "EQUAL_AND_UNRESOLVED"; invalidResult(r);
});
test("RESULT_OBJECT_STATUS_REJECTED_WITHOUT_COERCION", () => {
  for (const status of [{ toString: null }, { toString: "UNRESOLVED" }, ["UNRESOLVED"]]) {
    const r = result(); r.dimension_results.unit.status = status; invalidResult(r);
  }
});
rTest("READY_RESULT_CANNOT_CONTAIN_INVALID_BINDING", (r) => { r.dimension_results.unit.status = "INVALID_BINDING"; });
rTest("READY_RESULT_CANNOT_CONTAIN_MISSING_EVIDENCE", (r) => { r.dimension_results.unit.status = "MISSING_EVIDENCE"; });
rTest("UNKNOWN_RESULT_DIMENSION_REJECTED", (r) => { r.dimension_results.synthetic_other = { status: "RESOLVED_EQUAL" }; });
rTest("BLOCKER_MUST_EXIST", (r) => { block(r); r.blocking_dimension = "synthetic-absent"; });
rTest("BLOCKER_MUST_MATCH_DIMENSION_STATUS", (r) => { block(r); r.status = "BLOCKED_MISMATCH"; }, false);
rTest("BLOCKER_CANNOT_NAME_EQUAL_DIMENSION", (r) => { block(r); r.blocking_dimension = "unit"; }, false);
rTest("BLOCKED_CANNOT_HAVE_ALL_EQUAL_RESULTS", (r) => { r.status = "BLOCKED_UNRESOLVED"; r.blocking_dimension = "unit"; }, false);
test("BLOCKER_ORDER_IS_FIXED_NOT_OBJECT_INSERTION_ORDER", () => {
  const r = block(result(), "species_identity", "UNRESOLVED");
  r.dimension_results.unit.status = "INVALID_BINDING";
  r.dimension_results = Object.fromEntries(Object.entries(r.dimension_results).reverse()); validResult(r);
  r.blocking_dimension = "unit"; r.status = "BLOCKED_INVALID_BINDING"; invalidResult(r, false);
});
test("RESULT_DIAGNOSTICS", () => {
  const r = block(result()); r.diagnostics.push({ dimension: "reference_state", code: "SYNTHETIC_UNRESOLVED", message: "Fixture only." }); validResult(r);
  for (const field of ["code", "message"]) {
    const bad = structuredClone(r); bad.diagnostics[0][field] = "  "; invalidResult(bad);
  }
  r.diagnostics[0].dimension = "synthetic-absent"; invalidResult(r);
});
test("MALFORMED_JSON_SHAPES_FAIL_WITHOUT_THROWING", () => {
  for (const input of [null, [], true, 1, "unresolved", {}]) { invalid(input); invalidResult(input); }
  for (const field of Object.keys(qualification())) {
    const q = qualification(); delete q[field]; invalid(q);
  }
  for (const field of Object.keys(result())) {
    const r = result(); delete r[field]; invalidResult(r);
  }
  for (const replacement of [null, [], 1, "bad"]) {
    const q = qualification(); q.dimensions.unit = replacement; invalid(q);
    const r = result(); r.dimension_results.unit = replacement; invalidResult(r);
  }
});
test("PRODUCTION_MODULES_HAVE_NO_LOADER_OR_GATE_DEPENDENCIES", async () => {
  const qualificationText = await readFile(new URL("validate-scientific-qualification.mjs", import.meta.url), "utf8");
  const resultText = await readFile(new URL("validate-scientific-qualification-result.mjs", import.meta.url), "utf8");
  assert.doesNotMatch(qualificationText, /\bimport\b|\brequire\s*\(/);
  assert.deepEqual([...resultText.matchAll(/from\s+"([^"]+)"/g)].map((m) => m[1]), ["./validate-scientific-qualification.mjs"]);
  for (const text of [qualificationText, resultText]) assert.doesNotMatch(text, /evaluateComparisonGate|classifyGatedComparison|buildValidationReport|generate-validation-report|run-public-benchmark-harness|\bfetch\s*\(/);
});


function insertHole(values, index) {
  const sparse = values.slice();
  sparse.splice(index, 0, undefined);
  delete sparse[index];
  return sparse;
}
function sparseCases(values) {
  return [Array(1), ...[0, Math.floor(values.length / 2), values.length].map((index) => insertHole(values, index))];
}
function rejectSparse(q, path) {
  const before = structuredClone(q);
  freeze(q);
  invalid(q);
  assert.ok(validateScientificQualification(q).errors.some((error) => error.startsWith(path + "[") && error.endsWith("must be an own array element")));
  assert.deepEqual(q, before);
}
test("SPARSE_ARTIFACT_INVENTORY_REJECTED", () => {
  // Insertion preserves every required binding, isolating hole rejection.
  for (const artifacts of sparseCases(qualification().artifacts)) {
    const q = qualification(); q.artifacts = artifacts; rejectSparse(q, "artifacts");
  }
});
test("SPARSE_EVIDENCE_REFS_REJECTED", () => {
  for (const side of ["subject", "reference"]) {
    const dense = [evidenceRef("unit", side), evidenceRef("unit", side)];
    for (const refs of sparseCases(dense)) {
      const q = qualification(); q.dimensions.unit[side].evidence_refs = refs;
      rejectSparse(q, "dimensions.unit." + side + ".evidence_refs");
    }
  }
});
test("SPARSE_RESOLVED_EVIDENCE_REJECTED", () => {
  for (const side of ["subject", "reference"]) {
    const dense = [evidenceRef("species_identity", side), evidenceRef("species_identity", side)];
    for (const refs of sparseCases(dense)) {
      const q = qualification(); resolve(q, "species_identity", side).evidence_refs = refs;
      rejectSparse(q, "dimensions.species_identity." + side + ".evidence_refs");
    }
  }
});
test("SPARSE_SIGN_NOT_APPLICABLE_EVIDENCE_REJECTED", () => {
  for (const side of ["subject", "reference"]) {
    const dense = [evidenceRef("sign_convention", side), evidenceRef("sign_convention", side)];
    for (const refs of sparseCases(dense)) {
      const q = qualification(); notApplicable(q, "sign_convention", side).evidence_refs = refs;
      rejectSparse(q, "dimensions.sign_convention." + side + ".evidence_refs");
    }
  }
});
test("SPARSE_DIAGNOSTICS_REJECTED", () => {
  const diagnostic = { dimension: null, code: "SYNTHETIC", message: "Fixture only." };
  for (const diagnostics of sparseCases([diagnostic, diagnostic])) {
    const r = result(); r.diagnostics = diagnostics;
    const before = structuredClone(r); freeze(r); invalidResult(r);
    assert.ok(validateScientificQualificationResult(r).errors.some((error) => error.startsWith("diagnostics[") && error.endsWith("must be an own array element")));
    assert.deepEqual(r, before);
  }
});
test("SPARSE_ARRAYS_CANNOT_REPLACE_ASSESSMENT_OR_DIMENSION_OBJECTS", () => {
  for (const replace of [
    (q) => { q.dimensions = Array(1); },
    (q) => { q.dimensions.unit = Array(1); },
    (q) => { q.dimensions.unit.subject = Array(1); },
  ]) { const q = qualification(); replace(q); invalid(q); }
  const r = result(); r.dimension_results = Array(1); invalidResult(r);
  const entry = result(); entry.dimension_results.unit = Array(1); invalidResult(entry);
});
test("INHERITED_ARRAY_INDEX_IS_NOT_AN_OWN_ELEMENT", () => {
  const q = qualification();
  const refs = Array(1);
  const inherited = Object.create(Array.prototype);
  inherited[0] = evidenceRef("sign_convention", "subject");
  Object.setPrototypeOf(refs, inherited);
  notApplicable(q).evidence_refs = refs;
  // AJV can consume inherited values, but this runtime contract requires own indices.
  invalid(q, false);
  assert.ok(validateScientificQualification(q).errors.includes("dimensions.sign_convention.subject.evidence_refs[0] must be an own array element"));
});
test("DENSE_ARRAY_BEHAVIOR_PRESERVED", () => {
  const q = qualification();
  resolve(q).evidence_refs.push(evidenceRef("species_identity", "subject"));
  notApplicable(q); valid(q);
  const r = result(); r.diagnostics.push({ dimension: null, code: "SYNTHETIC", message: "Fixture only." }); validResult(r);
  const emptyEvidence = qualification(); valid(emptyEvidence);
  const explicitUndefined = qualification(); resolve(explicitUndefined).evidence_refs = [undefined]; invalid(explicitUndefined);
});

// Expected acceptance is authored independently of both validators.
const timestampParityCases = [
  ["2026-10-06T10:00:00Z", true],
  ["2026-10-06T10:00:00.123Z", true],
  ["2026-10-06T10:00:00.1Z", true],
  ["2026-10-06T10:00:00.123456789Z", true],
  ["2026-10-06T23:59:59.000Z", true],
  ["2000-02-29T00:00:00Z", true],
  ["2024-02-29T00:00:00Z", true],
  ["0000-02-29T00:00:00Z", true],
  ["9999-12-31T23:59:59Z", true],
  ["2016-12-31T23:59:60Z", false],
  ["2016-12-31T23:59:60.123Z", false],
  ["2026-10-06T10:00:00", false],
  ["2026-10-06T10:00:00.123", false],
  ["", false], [" \t\n", false], [null, false], [123, false],
  ["2026-02-29T10:00:00Z", false],
  ["1900-02-29T10:00:00Z", false],
  ["2026-02-30T10:00:00Z", false],
  ["2026-04-31T10:00:00Z", false],
  ["2026-00-06T10:00:00Z", false],
  ["2026-13-06T10:00:00Z", false],
  ["2026-10-00T10:00:00Z", false],
  ["2026-10-32T10:00:00Z", false],
  ["2026-10-06T24:00:00Z", false],
  ["2026-10-06T10:60:00Z", false],
  ["2026-10-06T10:00:61Z", false],
  ["2026-10-06T10:00:00.Z", false],
  ["2026-10-06T10:00:00,123Z", false],
  ["2026-10-06T10:00:00.abcZ", false],
  ["2026-10-06T10:00:00Z\n", false],
  ["2026-10-06t10:00:00z", false],
  ["2026-10-06 10:00:00Z", false],
  ["2026-10-06T15:30:00+05:30", false], // Numeric offsets were not part of v1.
  ["2026-10-06T10:00:00+00:00", false],
  ["2026-10-06T10:00:00+5:30", false],
  ["2026-10-06T10:00:00+24:00", false],
  ["2026-10-06T10:00:00+05:60", false],
  ["2026-10-06T10:00:00+0530", false],
];
test("TIMESTAMP_SCHEMA_RUNTIME_PARITY", () => {
  for (const [timestamp, expected] of timestampParityCases) {
    const q = qualification(); q.declaration.declared_at = timestamp;
    const before = structuredClone(q); freeze(q);
    assert.equal(validateQualificationSchema(q), expected, "AJV: " + JSON.stringify(timestamp));
    assert.equal(validateScientificQualification(q).valid, expected, "runtime: " + JSON.stringify(timestamp));
    assert.deepEqual(q, before);
  }
});
test("LEAP_SECOND_REVIEW_REPRODUCTION_REJECTED_BY_BOTH", () => {
  const q = qualification(); q.declaration.declared_at = "2016-12-31T23:59:60Z";
  invalid(q);
});
