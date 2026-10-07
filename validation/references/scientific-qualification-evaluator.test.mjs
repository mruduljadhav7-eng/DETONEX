import assert from "node:assert/strict";
import test from "node:test";
import fs from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { createHash } from "node:crypto";
import { QUALIFICATION_DIMENSIONS, QUALIFICATION_PROFILE } from "./validate-scientific-qualification.mjs";
import { validateScientificQualificationResult } from "./validate-scientific-qualification-result.mjs";
import { validateScientificQualificationEvidence } from "./validate-scientific-qualification-evidence.mjs";
import { readQualificationArtifacts as load } from "./read-qualification-artifacts.mjs";
import { evaluateScientificQualification as evaluate, SCIENTIFIC_QUALIFICATION_POLICY as policy } from "./evaluate-scientific-qualification.mjs";

// Synthetic byte fixtures only. Fixed helper labels satisfy the existing recorder contract.
const digest = b => "sha256:" + createHash("sha256").update(b).digest("hex");
const encoded = v => Buffer.from(JSON.stringify(v));
const revision = "d".repeat(40);
const roleId = r => "synthetic-" + r;
const output = { property: "synthetic_metric", value: 12, unit: "synthetic-unit", sign_convention: null, reference_state: null };
const conditions = { initial_temperature: { value: 333, unit: "K" }, initial_pressure: { value: null, unit: null }, density: { value: null, unit: null, basis: "unknown" } };
const context = { case_revision: null, thermochemical_dataset: null, model_or_eos: null };
function documents() {
  const resultBytes = Buffer.alloc(8); resultBytes.writeDoubleBE(17.25);
  const resultHash = "sha256:" + createHash("sha256").update("entropy\0J/mol*K\0").update(resultBytes).digest("hex");
  return {
    raw_execution_input: { species: "N2", temperature_K: 333 },
    execution_record: {
      schema_version: "1.0.0", input_identity: { sha256: "sha256:" + "a".repeat(64), species: "N2", temperature_K: 333 },
      helper_identity: { property: "entropy", quantity_description: "single-species standard-state molar entropy", unit: "J/mol*K", model: "NASA7", provenance_record_id: "n2-nasa7-g8-02", implementation_module: "app.services.thermo_nasa7", implementation_symbol: "_nasa7_s0_J_mol_K", branch_used: "low", reference_state_status: "unresolved" },
      repository_identity: { root: "synthetic-unread", branch: "synthetic-test", revision },
      result_identity: { property: "entropy", value: 17.25, unit: "J/mol*K", sha256: resultHash },
      execution_metadata: { executed_at: "2026-01-01T00:00:00.000000Z", python_implementation: "synthetic", python_version: "synthetic", recorder_version: "1.0.0" },
      reference_state_metadata: { status: "unresolved", value: null, unit: null },
      comparison_metadata: { input_equivalence: null, nist_comparison: null, nasa_comparison: null, accuracy_claim: null },
    },
    recorded_output: { schema_version: "1.0.0", detonex_outputs: [output],
      input_equivalence: Object.fromEntries(["initial_temperature", "initial_pressure", "density", "density_basis", "case_revision", "thermochemical_dataset", "model_or_eos"].map(k => [k, null])),
      provenance: { recorded_at: "2026-01-01T00:00:00Z", detonex_commit: revision, input_hash: "synthetic-unverified-input" } },
    reference_case: { schema_version: "1.0.0", case_id: "synthetic-loader-case", data_sensitivity: "public",
      source: { name: "Synthetic", version: null, source_case_id: null, citation: "Synthetic only", url: null, accessed_on: null },
      conditions, comparison_context: { ...context, sign_convention: null, reference_state: null }, reference_outputs: [output], comparison_status: "insufficient_metadata",
      comparison_notes: "Synthetic only", provenance: { recorded_at: "2026-01-01T00:00:00Z", detonex_commit: null, input_hash: null, reference_artifact_sha256: null } },
    comparison_context: { schema_version: "1.1.0", conditions, comparison_context: context },
    // Structural identity fixture only: no real coefficients or public reference.
    provenance_record: { schema_version: "1.0.0", record_id: "n2-nasa7-g8-02", species: "N2", scientific_quantity_family: "single_species_standard_state_thermochemistry",
      implementation: { file: "synthetic-unread.py", symbol: "synthetic", coefficient_model: "NASA7" }, helper_selection: [{ file: "synthetic-unread.py", symbol: "synthetic", high_condition: "synthetic", at_breakpoint: "low" }],
      standard_pressure: {}, original_source: {}, known_non_equivalences: {}, external_matches: [], documentary_attributions: [], limitations: [] },
    qualification_evidence: Buffer.from("Opaque synthetic evidence"),
    catalogue: { schema_version: "1.0.0", catalogue_scope: "public_non_sensitive", entries: [] },
  };
}

const sides = ["subject", "reference"];
const ref = (role, selector) => ({ artifact_id: roleId(role), selector });
const evidenceRef = (id, dimension, side) => ({ artifact_id: id, selector: "/claim", supported_dimension: dimension, side });
function project(q) {
  const entries = q.artifacts.slice().sort((a, b) => a.id < b.id ? -1 : 1);
  return { qualification_schema_version: q.schema_version, profile: q.profile, declaration: structuredClone(q.declaration),
    assessment_pair: structuredClone(q.assessment_pair), dimensions: structuredClone(q.dimensions),
    source_inventory: entries.filter(a => a.role !== "qualification_evidence").map(({ id, role, sha256, format, schema_version }) => ({ id, role, sha256, format, schema_version })),
    evidence_inventory_descriptors: entries.filter(a => a.role === "qualification_evidence").map(({ id, role, format, schema_version }) => ({ id, role, format, schema_version })),
  };
}
async function fixture(t) {
  const root = await fs.mkdtemp(path.join(tmpdir(), "qualification-evaluator-"));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  const docs = Object.fromEntries(Object.entries(documents()).map(([role, value]) => [role, Buffer.isBuffer(value) ? Buffer.from(value) : structuredClone(value)]));
  delete docs.catalogue;
  docs.recorded_output.detonex_outputs[0] = { property: "entropy", value: 17.25, unit: "J/mol*K", sign_convention: null, reference_state: null };
  docs.recorded_output.provenance.recorded_at = docs.execution_record.execution_metadata.executed_at;
  docs.provenance_record.implementation = { file: "synthetic-unread.py", symbol: "synthetic-table", coefficient_model: "NASA7" };
  docs.provenance_record.helper_selection[0].symbol = docs.execution_record.helper_identity.implementation_symbol;
  const q = { schema_version: "1.0.0", profile: QUALIFICATION_PROFILE, artifacts: [],
    declaration: { declared_by: "synthetic-author", declared_at: "2026-01-01T00:00:00Z", reason: "Synthetic test only" },
    assessment_pair: { execution_record_artifact_id: roleId("execution_record"), recorded_output: ref("recorded_output", "/detonex_outputs/0"), reference_case_artifact_id: roleId("reference_case"), reference_output: ref("reference_case", "/reference_outputs/0"), comparison_context_artifact_id: roleId("comparison_context"), mode: "strict_like_for_like" },
    dimensions: Object.fromEntries(QUALIFICATION_DIMENSIONS.map(d => [d, Object.fromEntries(sides.map(s => [s, { status: "UNRESOLVED", value_ref: null, reason: "Synthetic unknown", evidence_refs: [] }]))])) };
  const specs = [], qpath = path.join(root, "qualification.json");
  const selected = side => side === "subject" ? q.assessment_pair.recorded_output : q.assessment_pair.reference_output;
  const owner = (d, side) => {
    const p = policy[d][side]; assert.ok(p, "no supported owner for " + d + "/" + side);
    const output = p.role === "recorded_output" ? q.assessment_pair.recorded_output : q.assessment_pair.reference_output;
    return ref(p.role, p.selector.replace("$output", output.selector));
  };
  function add(d, side, kind = "identity") {
    const id = "e-" + d + "-" + side, a = q.dimensions[d][side];
    a.status = kind === "na" ? "NOT_APPLICABLE" : "RESOLVED";
    a.value_ref = kind === "na" ? null : owner(d, side);
    a.evidence_refs = [evidenceRef(id, d, side)];
    specs.push({ id, d, side, kind }); return a;
  }
  const both = (d, kind) => sides.forEach(s => add(d, s, kind));
  let mutateEvidence = () => {}, mutateDocuments = () => {};
  async function save() {
    q.artifacts = [];
    // Keep genuine byte bindings coherent by default; individual tests can break them.
    docs.execution_record.input_identity.sha256 = digest(encoded(docs.raw_execution_input));
    docs.recorded_output.provenance.input_hash = docs.execution_record.input_identity.sha256;
    mutateDocuments(docs);
    for (const [role, document] of Object.entries(docs)) {
      const bytes = Buffer.isBuffer(document) ? document : encoded(document);
      const locator = role + ".json";
      await fs.writeFile(path.join(root, locator), bytes);
      q.artifacts.push({ id: roleId(role), role, sha256: digest(bytes), format: Buffer.isBuffer(document) ? "text" : "json", schema_version: Buffer.isBuffer(document) || role === "raw_execution_input" ? null : document.schema_version, locator });
    }
    for (const spec of specs) q.artifacts.push({ id: spec.id, role: "qualification_evidence", sha256: "sha256:" + "0".repeat(64), format: "json", schema_version: "1.0.0", locator: spec.id + ".json" });
    const bind = role => { const a = q.artifacts.find(a => a.id === roleId(role)); return { artifact_id: a.id, sha256: a.sha256 }; };
    const envelopes = new Map();
    // Coverage comes last, after all supporting bytes have been bound.
    for (const spec of [...specs.filter(s => s.kind !== "coverage"), ...specs.filter(s => s.kind === "coverage")]) {
      const { id, d, side, kind } = spec;
      let claim_type = "IDENTITY_ATTESTATION", claim = { kind: "source_field_identity" };
      let target = kind === "na" || kind === "association" || kind === "coverage" ? selected(side) : owner(d, side);
      if (kind === "na") { claim_type = "NOT_APPLICABLE_ATTESTATION"; claim = { purpose: "non_reaction_sign_convention_not_applicable" }; }
      if (kind === "association") {
        claim_type = "ASSOCIATION_ATTESTATION";
        claim = { purpose: "pair_selection_only", mode: "strict_like_for_like", bindings: Object.fromEntries(["raw_execution_input", "execution_record", "recorded_output", "comparison_context", "reference_case", "provenance_record"].map(r => [r, bind(r)])),
          selected_subject_output: { ...q.assessment_pair.recorded_output }, selected_reference_output: { ...q.assessment_pair.reference_output }, execution_revision: revision };
      }
      if (kind === "provenance") {
        claim_type = "PROVENANCE_REVISION_ATTESTATION";
        const h = docs.execution_record.helper_identity;
        claim = { relation: "describes_implementation_at_execution_revision", execution_record: bind("execution_record"), execution_revision: revision, provenance_record: bind("provenance_record"), provenance_record_id: h.provenance_record_id,
          implementation_module: h.implementation_module, implementation_symbol: h.implementation_symbol, implementation_file: docs.provenance_record.implementation.file, branch_used: h.branch_used, model: h.model };
      }
      if (kind === "coverage") claim = { kind: "evidence_coverage", entries: QUALIFICATION_DIMENSIONS.filter(d => d !== "qualification_evidence").map(d => ({ dimension: d, side, evidence_refs: q.dimensions[d][side].evidence_refs.map(r => ({ artifact_id: r.artifact_id, sha256: q.artifacts.find(a => a.id === r.artifact_id).sha256, selector: r.selector })) })) };
      const e = { schema_version: "1.0.0", artifact_type: "scientific_qualification_attestation", evidence_id: id, profile: QUALIFICATION_PROFILE,
        qualification_identity: project(q), dimension: d, side, claim_type,
        target: { ...target, sha256: q.artifacts.find(a => a.id === target.artifact_id).sha256 },
        sources: [{ ...bind("qualification_evidence"), selector: null, source_identity: "Synthetic supporting document", source_revision: null, source_version: null, source_date: null, source_locator: "synthetic-unread", definition_id: null }],
        declared_by: "synthetic-author", reviewed_by: "synthetic-reviewer", declared_at: "2026-01-01T00:00:00Z", reviewed_at: "2026-01-02T00:00:00Z", reason: "Synthetic reviewed declaration only", claim };
      mutateEvidence(e);
      envelopes.set(id, e);
      const a = q.artifacts.find(a => a.id === id), bytes = encoded(e);
      a.sha256 = digest(bytes); await fs.writeFile(path.join(root, a.locator), bytes);
    }
    await fs.writeFile(qpath, " \n" + JSON.stringify(q, null, 2) + "\n");
    return envelopes;
  }
  return { q, docs, qpath, root, add, both, save, owner,
    mutateEvidence(fn) { mutateEvidence = fn; }, mutateDocuments(fn) { mutateDocuments = fn; },
    async run() { await save(); return evaluate(await load(qpath)); } };
}
const state = (r, d) => r.dimension_results[d].status;
const isValid = r => assert.deepEqual(validateScientificQualificationResult(r), { valid: true, errors: [] });
const frozen = o => { if (o && typeof o === "object") { assert.ok(Object.isFrozen(o)); for (const v of Object.values(o)) frozen(v); } };

test("LOADER_VERIFIED_INPUT_REQUIRED / FORGED_VERIFIED_OBJECT_REJECTED", () => {
  let reads = 0;
  for (const fake of [null, {}, { verified: true }, { get qualification() { reads++; throw new Error("getter"); } }]) {
    assert.throws(() => evaluate(fake), e => e.code === "VERIFIED_LOAD_REQUIRED");
  }
  assert.equal(reads, 0);
});
test("QUALIFICATION_SHA_FROM_EXACT_LOADED_BYTES / JSON_STRINGIFY_DIGEST_NOT_USED", async t => {
  const f = await fixture(t); await f.save(); const v = await load(f.qpath), result = evaluate(v);
  assert.equal(result.qualification_sha256, digest(await fs.readFile(f.qpath)));
  assert.notEqual(result.qualification_sha256, digest(encoded(v.qualification)));
  assert.throws(() => evaluate(structuredClone(v)), e => e.code === "VERIFIED_LOAD_REQUIRED"); isValid(result);
});
test("RESULT_INPUT_NOT_MUTATED / FROZEN_INPUT_ACCEPTED / RESULT_DETERMINISTIC", async t => {
  const f = await fixture(t); f.both("temperature"); await f.save();
  const v = await load(f.qpath), before = structuredClone(v); frozen(v);
  const a = evaluate(v), b = evaluate(v); frozen(a); assert.deepEqual(v, before); assert.deepEqual(a, b);
  assert.equal(JSON.stringify(a), JSON.stringify(b)); assert.throws(() => { a.dimension_results.temperature.status = "invalid"; }); isValid(a);
});
test("PROFILE_POLICY_TABLE / CURRENT_MISSING_AUTHORITATIVE_DIMENSIONS_CANNOT_BE_SYNTHETICALLY_PROMOTED", async t => {
  assert.deepEqual(Object.keys(policy), QUALIFICATION_DIMENSIONS); frozen(policy);
  for (const d of ["species_identity", "quantity_identity", "standard_pressure", "standard_state", "reference_state", "amount_basis", "material_scope", "thermochemical_dataset"]) {
    assert.equal(policy[d].exact, false); assert.ok(policy[d].subject === null || policy[d].reference === null);
  }
  const f = await fixture(t), r = await f.run();
  assert.equal(r.status, "BLOCKED_UNRESOLVED"); assert.equal(r.blocking_dimension, "species_identity");
});
test("INVALID_BINDING_MISSING_ARTIFACT rejected at loader boundary", async t => {
  const f = await fixture(t); f.add("temperature", "subject").value_ref.artifact_id = "absent"; await f.save();
  await assert.rejects(load(f.qpath), e => e.code === "QUALIFICATION_INVALID");
});
for (const [name, change] of [
  ["BAD_SELECTOR", a => { a.value_ref.selector = "/missing"; }],
  ["WRONG_ROLE", a => { a.value_ref = ref("raw_execution_input", "/temperature_K"); }],
  ["WRONG_VALID_SELECTOR", a => { a.value_ref.selector = "/result_identity/value"; }],
]) test("INVALID_BINDING_" + name, async t => {
  const f = await fixture(t); const a = f.add("temperature", "subject"); change(a);
  assert.equal(state(await f.run(), "temperature"), "INVALID_BINDING");
});
test("INVALID_BINDING_EVIDENCE_IDENTITY_MISMATCH / QUALIFICATION_IDENTITY_MISMATCH_REJECTED", async t => {
  const f = await fixture(t); f.both("temperature");
  f.mutateEvidence(e => { e.qualification_identity.declaration.reason = "Different authored request"; });
  assert.equal(state(await f.run(), "temperature"), "INVALID_BINDING");
});
test("QUALIFICATION_IDENTITY_OBJECT_KEY_ORDER_IGNORED", async t => {
  const f = await fixture(t); f.both("temperature");
  f.mutateEvidence(e => { e.qualification_identity.declaration = Object.fromEntries(Object.entries(e.qualification_identity.declaration).reverse()); });
  assert.equal(state(await f.run(), "temperature"), "RESOLVED_EQUAL");
});
for (const side of sides) test("MISSING_EVIDENCE_FOR_RESOLVED_" + side.toUpperCase(), async t => {
  const f = await fixture(t); f.both("temperature");
  f.q.dimensions.temperature[side].evidence_refs.push({ artifact_id: roleId("qualification_evidence"), selector: null, supported_dimension: "temperature", side });
  // Keep the JSON evidence in the projection valid but select only opaque bytes
  // in a separate dimension, where no applicable claim exists.
  const a = f.q.dimensions.unit[side]; a.status = "RESOLVED"; a.value_ref = f.owner("unit", side);
  a.evidence_refs = [{ artifact_id: roleId("qualification_evidence"), selector: null, supported_dimension: "unit", side }];
  assert.equal(state(await f.run(), "unit"), "MISSING_EVIDENCE");
});
for (const side of sides) test("UNRESOLVED_" + side.toUpperCase() + "_BLOCKS", async t => {
  const f = await fixture(t); f.both("temperature");
  Object.assign(f.q.dimensions.temperature[side], { status: "UNRESOLVED", value_ref: null });
  assert.equal(state(await f.run(), "temperature"), "UNRESOLVED");
});
test("BOTH_UNRESOLVED_NOT_EQUAL / UNRESOLVED_TOP_LEVEL_STATUS", async t => {
  const f = await fixture(t), r = await f.run(); assert.equal(state(r, "temperature"), "UNRESOLVED"); assert.equal(r.status, "BLOCKED_UNRESOLVED");
});
for (const unknown of [null, "unknown", "unresolved", "not known", " N/A ", "UNKNOWN"]) test("UNKNOWN_TEXT_NOT_EQUAL / NULL_NULL_NOT_EQUAL " + unknown, async t => {
  const f = await fixture(t); f.both("unit");
  f.docs.recorded_output.detonex_outputs[0].unit = unknown; f.docs.reference_case.reference_outputs[0].unit = unknown;
  assert.equal(state(await f.run(), "unit"), "UNRESOLVED");
});
for (const [a, b, expected, name] of [
  ["synthetic-unit", "synthetic-unit", "RESOLVED_EQUAL", "STRICT_STRING_EQUAL"],
  ["synthetic-A", "synthetic-B", "RESOLVED_DIFFERENT", "STRICT_STRING_DIFFERENT"],
  ["Pa", "pa", "RESOLVED_DIFFERENT", "STRING_CASE_NOT_NORMALIZED"],
  ["Pa", " Pa", "RESOLVED_DIFFERENT", "STRING_NOT_TRIMMED"],
  ["J/mol*K", "kJ/mol*K", "RESOLVED_DIFFERENT", "NO_UNIT_CONVERSION"],
]) test(name, async t => {
  const f = await fixture(t); f.both("unit"); f.docs.recorded_output.detonex_outputs[0].unit = a; f.docs.reference_case.reference_outputs[0].unit = b;
  const result = await f.run(); assert.equal(state(result, "unit"), expected); isValid(result);
});
for (const [value, expected, name] of [
  [333, "RESOLVED_EQUAL", "STRICT_NUMBER_EQUAL"], [334, "RESOLVED_DIFFERENT", "STRICT_NUMBER_DIFFERENT"],
  [333.00000000000006, "RESOLVED_DIFFERENT", "NO_NUMERIC_TOLERANCE / NO_ROUNDING"],
]) test(name, async t => {
  const f = await fixture(t); f.both("temperature"); f.docs.reference_case.conditions.initial_temperature.value = value;
  assert.equal(state(await f.run(), "temperature"), expected);
});
test("NUMERIC_STRING_NOT_EQUAL_OR_INVALID_AS_APPROPRIATE", async t => {
  const f = await fixture(t); f.both("temperature"); f.docs.reference_case.conditions.initial_temperature.value = "333";
  await f.save(); await assert.rejects(load(f.qpath), e => e.code === "ARTIFACT_CONTRACT_INVALID");
});
test("TEMPERATURE_UNIT_NOT_CONVERTED", async t => {
  const f = await fixture(t); f.both("temperature"); f.docs.reference_case.conditions.initial_temperature.unit = "degC";
  assert.equal(state(await f.run(), "temperature"), "RESOLVED_DIFFERENT");
});
test("SIGN_NOT_APPLICABLE_WITH_VALID_EVIDENCE", async t => {
  const f = await fixture(t); f.both("sign_convention", "na"); assert.equal(state(await f.run(), "sign_convention"), "JUSTIFIED_NOT_APPLICABLE");
});
test("SIGN_NOT_APPLICABLE_WITHOUT_EVIDENCE_BLOCKS", async t => {
  const f = await fixture(t);
  for (const side of sides) Object.assign(f.q.dimensions.sign_convention[side], { status: "NOT_APPLICABLE", evidence_refs: [{ artifact_id: roleId("qualification_evidence"), selector: null, supported_dimension: "sign_convention", side }] });
  assert.equal(state(await f.run(), "sign_convention"), "MISSING_EVIDENCE");
});
test("ONE_SIDED_NOT_APPLICABLE_BLOCKS", async t => {
  const f = await fixture(t); f.add("sign_convention", "subject", "na"); f.add("sign_convention", "reference");
  f.docs.reference_case.reference_outputs[0].sign_convention = "synthetic-direction";
  assert.equal(state(await f.run(), "sign_convention"), "UNRESOLVED");
});
test("NOT_APPLICABLE_OTHER_DIMENSION_REJECTED", async t => {
  const f = await fixture(t); f.q.dimensions.reference_state.subject.status = "NOT_APPLICABLE"; await f.save();
  await assert.rejects(load(f.qpath), e => e.code === "QUALIFICATION_INVALID");
});
test("ASSOCIATION_PAIR_SELECTION_ONLY / ASSOCIATION_DOES_NOT_RESOLVE_OTHER_DIMENSIONS", async t => {
  const f = await fixture(t); f.both("execution_reference_association", "association");
  const r = await f.run(); assert.equal(state(r, "execution_reference_association"), "RESOLVED_EQUAL");
  for (const d of ["species_identity", "reference_state", "thermochemical_dataset"]) assert.equal(state(r, d), "UNRESOLVED");
});
for (const [name, change] of [
  ["EXECUTION_REVISION", e => { if (e.claim_type === "ASSOCIATION_ATTESTATION") e.claim.execution_revision = "e".repeat(40); }],
  ["BILATERAL", e => { if (e.claim_type === "ASSOCIATION_ATTESTATION" && e.side === "reference") e.claim.execution_revision = "e".repeat(40); }],
]) test("INVALID_BINDING_ASSOCIATION_MISMATCH " + name, async t => {
  const f = await fixture(t); f.both("execution_reference_association", "association"); f.mutateEvidence(change);
  assert.equal(state(await f.run(), "execution_reference_association"), "INVALID_BINDING");
});
for (const [name, change] of [
  ["RAW_HASH", d => { d.recorded_output.provenance.input_hash = "sha256:" + "f".repeat(64); }],
  ["TIMESTAMP", d => { d.recorded_output.provenance.recorded_at = "2026-01-02T00:00:00.000000Z"; }],
  ["RESULT", d => { d.recorded_output.detonex_outputs[0].value = 17.250000000000004; }],
  ["UNIT", d => { d.recorded_output.detonex_outputs[0].unit = "other"; }],
  ["COMMIT", d => { d.recorded_output.provenance.detonex_commit = "f".repeat(40); }],
  ["CONTEXT", d => { d.comparison_context.conditions.initial_temperature = { value: 444, unit: "K" }; }],
]) test("INVALID_BINDING_ASSOCIATION_" + name, async t => {
  const f = await fixture(t); f.both("execution_reference_association", "association"); f.mutateDocuments(change);
  assert.equal(state(await f.run(), "execution_reference_association"), "INVALID_BINDING");
});
test("RECORDED_OUTPUT_EXECUTION_INTEGRITY", async t => {
  const f = await fixture(t); f.both("recorded_output_execution_association");
  assert.equal(state(await f.run(), "recorded_output_execution_association"), "RESOLVED_EQUAL");
  f.mutateDocuments(d => { d.recorded_output.detonex_outputs[0].value = 19; });
  assert.equal(state(await f.run(), "recorded_output_execution_association"), "INVALID_BINDING");
});
test("PROVENANCE_ONLY_SUPPORTS_PROVENANCE_DIMENSION / PROVENANCE_DOES_NOT_RESOLVE_DATASET", async t => {
  const f = await fixture(t); f.both("provenance_record_identity", "provenance");
  const r = await f.run(); assert.equal(state(r, "provenance_record_identity"), "RESOLVED_EQUAL");
  assert.equal(state(r, "thermochemical_dataset"), "UNRESOLVED"); assert.equal(state(r, "reference_state"), "UNRESOLVED");
});
for (const field of ["execution_revision", "implementation_module", "implementation_symbol", "implementation_file", "model", "provenance_record_id", "branch_used"]) test("INVALID_BINDING_PROVENANCE_MISMATCH " + field, async t => {
  const f = await fixture(t); f.both("provenance_record_identity", "provenance");
  f.mutateEvidence(e => { e.claim[field] = field === "execution_revision" ? "e".repeat(40) : field === "branch_used" ? "high" : "synthetic-other"; });
  assert.equal(state(await f.run(), "provenance_record_identity"), "INVALID_BINDING");
});
test("COVERAGE_DOES_NOT_PROVE_SCIENTIFIC_DIMENSIONS", async t => {
  const f = await fixture(t); f.both("temperature"); f.both("qualification_evidence", "coverage");
  const r = await f.run(); assert.equal(state(r, "qualification_evidence"), "RESOLVED_EQUAL"); assert.equal(state(r, "species_identity"), "UNRESOLVED");
});
test("COVERAGE_VERIFIES_SUPPORTING_DIGESTS", async t => {
  const f = await fixture(t); f.both("temperature"); f.both("qualification_evidence", "coverage");
  f.mutateEvidence(e => { if (e.claim.kind === "evidence_coverage") e.claim.entries.find(e => e.dimension === "temperature").evidence_refs[0].sha256 = "sha256:" + "a".repeat(64); });
  assert.equal(state(await f.run(), "qualification_evidence"), "INVALID_BINDING");
});
test("EVIDENCE_SELF_PROOF_REJECTED", async t => {
  const f = await fixture(t); f.both("qualification_evidence", "coverage");
  f.mutateEvidence(e => { e.sources[0].artifact_id = e.evidence_id; });
  await f.save(); await assert.rejects(load(f.qpath), e => e.code === "ARTIFACT_CONTRACT_INVALID");
});
test("EVIDENCE_SOURCE_SELECTOR_FAILURE", async t => {
  const f = await fixture(t); f.both("temperature");
  f.mutateEvidence(e => { e.sources[0].selector = "/not-json"; });
  assert.equal(state(await f.run(), "temperature"), "INVALID_BINDING");
});
test("FIRST_BLOCKER_USES_FIXED_DIMENSION_ORDER / OBJECT_INSERTION_ORDER_DOES_NOT_CHANGE_BLOCKER", async t => {
  const f = await fixture(t); f.add("temperature", "subject").value_ref.selector = "/absent";
  f.q.dimensions = Object.fromEntries(Object.entries(f.q.dimensions).reverse());
  const r = await f.run(); assert.equal(r.blocking_dimension, "species_identity"); assert.equal(r.status, "BLOCKED_UNRESOLVED");
  assert.equal(state(r, "temperature"), "INVALID_BINDING"); isValid(r);
});
test("INVALID_BINDING_TOP_LEVEL_STATUS", async t => {
  const f = await fixture(t); f.add("species_identity", "subject").value_ref.selector = "/missing";
  const r = await f.run(); assert.equal(r.status, "BLOCKED_INVALID_BINDING"); assert.equal(r.blocking_dimension, "species_identity");
});
test("MISSING_EVIDENCE_TOP_LEVEL_STATUS", async t => {
  const f = await fixture(t); Object.assign(f.q.dimensions.species_identity.subject, { status: "RESOLVED", value_ref: f.owner("species_identity", "subject"), evidence_refs: [{ artifact_id: roleId("qualification_evidence"), selector: null, supported_dimension: "species_identity", side: "subject" }] });
  assert.equal((await f.run()).status, "BLOCKED_MISSING_EVIDENCE");
});
test("MISMATCH_TOP_LEVEL_STATUS remains unreachable while first authoritative dimensions block", async t => {
  const f = await fixture(t); f.both("scientific_model"); f.docs.reference_case.comparison_context.model_or_eos = "synthetic-other-model";
  const r = await f.run(); assert.equal(state(r, "scientific_model"), "RESOLVED_DIFFERENT"); assert.equal(r.status, "BLOCKED_UNRESOLVED"); isValid(r);
});
test("READY_ONLY_WHEN_ALL_DIMENSIONS_ELIGIBLE / no invented all-READY fixture", async t => {
  const f = await fixture(t);
  for (const d of ["temperature", "unit", "scientific_model", "execution_revision", "recorded_output_execution_association"]) f.both(d);
  f.docs.reference_case.comparison_context.model_or_eos = "NASA7";
  f.docs.reference_case.reference_outputs[0].unit = "J/mol*K";
  f.both("sign_convention", "na"); f.both("provenance_record_identity", "provenance");
  f.both("execution_reference_association", "association"); f.both("qualification_evidence", "coverage");
  const r = await f.run(); assert.equal(r.status, "BLOCKED_UNRESOLVED"); isValid(r);
  for (const d of ["species_identity", "quantity_identity", "standard_pressure", "standard_state", "reference_state", "amount_basis", "material_scope", "thermochemical_dataset"]) assert.equal(state(r, d), "UNRESOLVED");
});
test("NO_NETWORK / NO_FILESYSTEM_IO_IN_EVALUATOR / NO_SUBPROCESS / NO_DYNAMIC_IMPORT / NO_COMPARISON_GATE_IMPORT", async t => {
  const source = await fs.readFile(new URL("evaluate-scientific-qualification.mjs", import.meta.url), "utf8");
  assert.doesNotMatch(source, /from\s+["']node:(?:fs|path|http|https|net|tls|dns|child_process)/);
  assert.doesNotMatch(source, /\b(?:fetch|eval|Function)\s*\(|import\s*\(|process\.|Date\.|new Date|Math\.random|randomUUID|localeCompare/);
  assert.doesNotMatch(source, /evaluateComparisonGate|classifyGatedComparison|buildValidationReport|generate-validation-report|run-public-benchmark-harness/);
  assert.doesNotMatch(source, /Math\.abs|toFixed|Math\.round|toLowerCase|toUpperCase|\.trim\(/);
  const f = await fixture(t); await f.save(); const verified = await load(f.qpath);
  for (const method of ["open", "readFile", "stat", "lstat", "realpath"]) t.mock.method(fs, method, () => { throw new Error("unexpected filesystem access"); });
  isValid(evaluate(verified)); t.mock.restoreAll();
});
test("READY_DOES_NOT_INVOKE_STRICT_GATE / READY_DOES_NOT_CLAIM_ACCURACY / NO_OUTPUT_ARITHMETIC_FIELDS", async t => {
  const f = await fixture(t), r = await f.run();
  for (const key of ["tolerance", "accuracy", "difference", "percent_difference", "unit_conversion", "model_aliases", "dataset_aliases"]) assert.equal(Object.hasOwn(r, key), false);
  assert.deepEqual(Object.keys(r).sort(), ["schema_version", "qualification_schema_version", "profile", "qualification_sha256", "status", "blocking_dimension", "dimension_results", "diagnostics", "evaluator_version"].sort()); isValid(r);
});

for (const [name, dimension, selector] of [
  ["SPECIES_FROM_CASE_ID", "species_identity", "/case_id"],
  ["QUANTITY_FROM_PROPERTY", "quantity_identity", "/reference_outputs/0/property"],
  ["STANDARD_PRESSURE_FROM_RUN_PRESSURE", "standard_pressure", "/conditions/initial_pressure/value"],
  ["STANDARD_STATE_FROM_MODEL", "standard_state", "/comparison_context/model_or_eos"],
  ["REFERENCE_STATE_FROM_OUTPUT", "reference_state", "/reference_outputs/0/reference_state"],
  ["BASIS_FROM_UNIT", "amount_basis", "/reference_outputs/0/unit"],
  ["SCOPE_FROM_NARRATIVE", "material_scope", "/comparison_notes"],
]) test("NO_SYNTHETIC_PROMOTION_" + name, async t => {
  const f = await fixture(t);
  Object.assign(f.q.dimensions[dimension].reference, { status: "RESOLVED", value_ref: ref("reference_case", selector),
    evidence_refs: [{ artifact_id: roleId("qualification_evidence"), selector: null, supported_dimension: dimension, side: "reference" }] });
  assert.equal(state(await f.run(), dimension), "INVALID_BINDING");
});
test("NO_DATASET_ALIASING_OR_PROVENANCE_SUBSTITUTION", async t => {
  const f = await fixture(t); f.add("thermochemical_dataset", "reference"); f.docs.reference_case.comparison_context.thermochemical_dataset = "synthetic-dataset";
  Object.assign(f.q.dimensions.thermochemical_dataset.subject, { status: "RESOLVED", value_ref: ref("provenance_record", "/record_id"),
    evidence_refs: [{ artifact_id: roleId("qualification_evidence"), selector: null, supported_dimension: "thermochemical_dataset", side: "subject" }] });
  assert.equal(state(await f.run(), "thermochemical_dataset"), "INVALID_BINDING");
});
for (const [name, subject, referencePressure, expected] of [
  ["KNOWN_EQUAL", { value: 2, unit: "Pa" }, { value: 2, unit: "Pa" }, "RESOLVED_EQUAL"],
  ["KNOWN_DIFFERENT", { value: 2, unit: "Pa" }, { value: 3, unit: "Pa" }, "RESOLVED_DIFFERENT"],
  ["UNIT_IDENTITY", { value: 2, unit: "Pa" }, { value: 2, unit: "bar" }, "RESOLVED_DIFFERENT"],
  ["UNKNOWN_BOTH", { value: null, unit: null }, { value: null, unit: null }, "UNRESOLVED"],
]) test("INITIAL_PRESSURE_" + name, async t => {
  const f = await fixture(t); f.both("initial_pressure"); f.both("execution_reference_association", "association");
  f.docs.comparison_context.conditions.initial_pressure = subject; f.docs.reference_case.conditions.initial_pressure = referencePressure;
  assert.equal(state(await f.run(), "initial_pressure"), expected);
});
test("CONTEXT_DIMENSIONS_REQUIRE_ASSOCIATION_NOT_MATCHING_TEMPERATURE", async t => {
  const f = await fixture(t); f.both("initial_pressure"); f.both("reference_case_revision");
  for (const role of ["comparison_context", "reference_case"]) {
    f.docs[role].conditions.initial_pressure = { value: 2, unit: "Pa" };
    f.docs[role].comparison_context.case_revision = "synthetic-r1";
  }
  const r = await f.run();
  for (const d of ["initial_pressure", "reference_case_revision"]) assert.equal(state(r, d), "MISSING_EVIDENCE");
  f.both("execution_reference_association", "association");
  const bound = await f.run(); assert.equal(state(bound, "reference_case_revision"), "RESOLVED_EQUAL");
});
test("WRONG_SELECTED_OUTPUT_AND_MISSING_SELECTOR_BLOCK", async t => {
  const f = await fixture(t); f.q.assessment_pair.recorded_output.selector = "/provenance";
  const r = await f.run(); assert.equal(r.status, "BLOCKED_INVALID_BINDING");
  assert.ok(QUALIFICATION_DIMENSIONS.every(d => state(r, d) === "INVALID_BINDING"));
});
test("UNEXPECTED_VALUE_OBJECT_INVALID_NOT_MISMATCH", async t => {
  const f = await fixture(t); f.both("scientific_model"); f.docs.reference_case.comparison_context.model_or_eos = {};
  await f.save(); await assert.rejects(load(f.qpath), e => e.code === "ARTIFACT_CONTRACT_INVALID");
});
test("EVIDENCE_TARGET_MUST_MATCH_AUTHORED_VALUE", async t => {
  const f = await fixture(t); f.both("temperature");
  f.mutateEvidence(e => { if (e.side === "subject") e.target.selector = "/result_identity/value"; });
  assert.equal(state(await f.run(), "temperature"), "INVALID_BINDING");
});
test("COVERAGE_INVALID_SUPPORT_REJECTED", async t => {
  const f = await fixture(t); f.both("temperature"); f.both("qualification_evidence", "coverage");
  f.mutateEvidence(e => { if (e.dimension === "temperature" && e.side === "subject") e.target.selector = "/result_identity/value"; });
  assert.equal(state(await f.run(), "qualification_evidence"), "INVALID_BINDING");
});
test("RECIPROCAL_COVERAGE_SELF_PROOF_REJECTED", async t => {
  const f = await fixture(t); f.both("qualification_evidence", "coverage");
  f.q.dimensions.temperature.subject.evidence_refs = [evidenceRef("e-qualification_evidence-reference", "temperature", "subject")];
  await f.save(); await assert.rejects(load(f.qpath), e => e.code === "ARTIFACT_CONTRACT_INVALID");
});
test("CYCLIC_EVIDENCE_CANNOT_MANUFACTURE_TRUST", async t => {
  const f = await fixture(t); f.both("temperature");
  f.mutateEvidence(e => {
    e.sources[0].artifact_id = "e-temperature-" + (e.side === "subject" ? "reference" : "subject");
    // Digest declarations cannot close a mutually dependent byte hash cycle.
    e.sources[0].sha256 = "sha256:" + "f".repeat(64);
  });
  const envelopes = await f.save();
  for (const e of envelopes.values()) assert.equal(validateScientificQualificationEvidence(e).valid, true);
  const r = evaluate(await load(f.qpath)); assert.equal(state(r, "temperature"), "INVALID_BINDING");
});
test("NO_REAL_N2_NIST_ASSOCIATION", async () => {
  const source = await fs.readFile(new URL("scientific-qualification-evaluator.test.mjs", import.meta.url), "utf8");
  // Fixtures are constructed in memory and never read public cases or recordings.
  assert.doesNotMatch(source, /readFile\([^\n]*(?:public\/|recordings\/|nist-n2)/);
});

// Sidecar permutations change exact bytes and therefore the required digest.
// Verify it separately, then compare EVERY remaining result field, not just status.
async function checkedLogicalResult(verified, qpath) {
  const result = evaluate(verified);
  isValid(result); frozen(result);
  assert.equal(result.qualification_sha256, digest(await fs.readFile(qpath)));
  const { qualification_sha256, ...logical } = result;
  return logical;
}

test("COVERAGE_USES_FINAL_BINDING_OUTCOMES", async t => {
  const f = await fixture(t);
  f.both("recorded_output_execution_association"); f.both("qualification_evidence", "coverage");
  f.mutateDocuments(d => { d.recorded_output.detonex_outputs[0].value = 19; });
  const envelopes = await f.save();
  for (const e of envelopes.values()) assert.equal(validateScientificQualificationEvidence(e).valid, true);
  const verified = await load(f.qpath), before = structuredClone(verified);
  const r = await checkedLogicalResult(verified, f.qpath);
  assert.equal(state(r, "recorded_output_execution_association"), "INVALID_BINDING");
  assert.equal(state(r, "qualification_evidence"), "INVALID_BINDING");
  assert.equal(r.status, "BLOCKED_UNRESOLVED"); assert.equal(r.blocking_dimension, "species_identity");
  assert.deepEqual(await checkedLogicalResult(verified, f.qpath), r);
  assert.deepEqual(verified, before);
});

// Build the review's conflicting association/provenance fixture with a second
// valid attestation. All evidence projections and bytes go through the real loader.
async function orderedEvidenceFixture(t, order, conflicting = true) {
  const f = await fixture(t);
  f.both("execution_reference_association", "association");
  f.both("provenance_record_identity", "provenance");
  const envelopes = await f.save();
  const original = f.q.artifacts.find(a => a.role === "provenance_record");
  const alternate = { ...original, id: "alternate-provenance", locator: "alternate-provenance.json" };
  await fs.writeFile(path.join(f.root, alternate.locator), await fs.readFile(path.join(f.root, original.locator)));
  f.q.artifacts.push(alternate);
  for (const side of sides) {
    const id = "e-execution_reference_association-" + side, extraID = id + "-extra";
    const extra = structuredClone(envelopes.get(id)); extra.evidence_id = extraID;
    envelopes.set(extraID, extra);
    f.q.artifacts.push({ ...f.q.artifacts.find(a => a.id === id), id: extraID, locator: extraID + ".json" });
    const valid = evidenceRef(id, "execution_reference_association", side);
    const refs = [valid, { ...valid, selector: "/sources/0" }, evidenceRef(extraID, "execution_reference_association", side)];
    f.q.dimensions.execution_reference_association[side].evidence_refs = order.map(i => refs[i]);
  }
  for (const e of envelopes.values()) {
    e.qualification_identity = project(f.q);
    if (conflicting && e.claim_type === "ASSOCIATION_ATTESTATION") e.claim.bindings.provenance_record = { artifact_id: alternate.id, sha256: alternate.sha256 };
    assert.equal(validateScientificQualificationEvidence(e).valid, true);
    const a = f.q.artifacts.find(a => a.id === e.evidence_id), bytes = encoded(e);
    a.sha256 = digest(bytes); await fs.writeFile(path.join(f.root, a.locator), bytes);
  }
  await fs.writeFile(f.qpath, encoded(f.q));
  const verified = await load(f.qpath), before = structuredClone(verified);
  const logical = await checkedLogicalResult(verified, f.qpath);
  assert.deepEqual(verified, before);
  return logical;
}

test("EVIDENCE_REFERENCE_ORDER_DOES_NOT_CHANGE_CLASSIFICATION / NO_SHORT_CIRCUIT", async t => {
  // Two valid applicable attestations plus a disallowed selector in different positions.
  const validFirst = await orderedEvidenceFixture(t, [0, 2, 1]);
  const invalidFirst = await orderedEvidenceFixture(t, [1, 0, 2]);
  for (const r of [validFirst, invalidFirst]) {
    assert.equal(state(r, "execution_reference_association"), "INVALID_BINDING");
    // This contradiction is found only if the later valid claims were retained.
    assert.equal(state(r, "provenance_record_identity"), "INVALID_BINDING");
    assert.equal(r.status, "BLOCKED_UNRESOLVED"); assert.equal(r.blocking_dimension, "species_identity");
  }
  assert.deepEqual(validFirst.diagnostics, invalidFirst.diagnostics);
  assert.deepEqual(validFirst, invalidFirst);
});

test("THREE_REFERENCE_PERMUTATIONS_HAVE_IDENTICAL_FULL_LOGICAL_RESULTS", async t => {
  const permutations = [[0, 1, 2], [2, 0, 1], [1, 2, 0], [2, 1, 0], [1, 0, 2], [0, 2, 1]];
  const results = [];
  for (const order of permutations) results.push(await orderedEvidenceFixture(t, order));
  for (const result of results) {
    assert.equal(state(result, "provenance_record_identity"), "INVALID_BINDING");
    assert.deepEqual(result.diagnostics, results[0].diagnostics);
    assert.deepEqual(result, results[0]);
  }
});

test("VALID_MULTIPLE_ATTESTATION_ORDER_DOES_NOT_MATTER", async t => {
  const a = await orderedEvidenceFixture(t, [0, 2], false);
  const b = await orderedEvidenceFixture(t, [2, 0], false);
  assert.equal(state(a, "execution_reference_association"), "RESOLVED_EQUAL");
  assert.equal(state(a, "provenance_record_identity"), "RESOLVED_EQUAL");
  assert.deepEqual(a.diagnostics, b.diagnostics); assert.deepEqual(a, b);
});

test("INVALID_REFERENCE_NOT_HIDDEN_BY_VALID_CLAIMS", async t => {
  const a = await orderedEvidenceFixture(t, [0, 2, 1], false);
  const b = await orderedEvidenceFixture(t, [1, 2, 0], false);
  assert.equal(state(a, "execution_reference_association"), "INVALID_BINDING");
  assert.equal(state(a, "provenance_record_identity"), "RESOLVED_EQUAL");
  assert.deepEqual(a, b);
});

for (const [dimension, kind] of [["execution_reference_association", "association"], ["provenance_record_identity", "provenance"]]) {
  test("COVERAGE_WAITS_FOR_CROSS_BINDING_" + dimension, async t => {
    const f = await fixture(t); f.both(dimension, kind); f.both("qualification_evidence", "coverage");
    f.mutateEvidence(e => { if (e.dimension === dimension) e.claim.execution_revision = "e".repeat(40); });
    const envelopes = await f.save();
    for (const e of envelopes.values()) assert.equal(validateScientificQualificationEvidence(e).valid, true);
    const result = await checkedLogicalResult(await load(f.qpath), f.qpath);
    assert.equal(state(result, dimension), "INVALID_BINDING");
    assert.equal(state(result, "qualification_evidence"), "INVALID_BINDING");
    assert.equal(result.status, "BLOCKED_UNRESOLVED"); assert.equal(result.blocking_dimension, "species_identity");
  });
}

test("UNRESOLVED_SCIENCE_DOES_NOT_INVALIDATE_COVERAGE", async t => {
  const f = await fixture(t); f.both("qualification_evidence", "coverage");
  const r = await f.run(); isValid(r);
  assert.equal(state(r, "qualification_evidence"), "RESOLVED_EQUAL");
  for (const d of QUALIFICATION_DIMENSIONS.filter(d => d !== "qualification_evidence")) assert.equal(state(r, d), "UNRESOLVED");
  assert.equal(r.status, "BLOCKED_UNRESOLVED");
});
