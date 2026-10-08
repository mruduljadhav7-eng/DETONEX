import assert from "node:assert/strict";
import test from "node:test";
import fs from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { createHash } from "node:crypto";
import childProcess from "node:child_process";
import Ajv from "../../node_modules/.pnpm/node_modules/ajv/dist/2020.js";
import * as handoffModule from "./prepare-scientific-qualification-handoff.mjs";
import { runScientificQualificationFile } from "./run-scientific-qualification.mjs";
import { QUALIFICATION_DIMENSIONS, QUALIFICATION_PROFILE } from "./validate-scientific-qualification.mjs";
import { validateScientificQualificationResult } from "./validate-scientific-qualification-result.mjs";
import { SCIENTIFIC_QUALIFICATION_POLICY } from "./evaluate-scientific-qualification.mjs";

// Temporary synthetic representations only; fixed N2 helper labels are required
// by the merged execution contract. No real recorded result or public pairing.
const digest = b => "sha256:" + createHash("sha256").update(b).digest("hex");
const encoded = v => Buffer.from(JSON.stringify(v));
const revision = "d".repeat(40);
const roleId = r => "synthetic-" + r;
const roles = ["raw_execution_input", "execution_record", "recorded_output", "reference_case", "comparison_context", "provenance_record", "qualification_evidence", "catalogue"];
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
async function fixture(t) {
  const root = await fs.mkdtemp(path.join(tmpdir(), "handoff-secret-path-XYZ-"));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  const docs = documents(), files = {}, artifacts = [];
  for (const role of roles) {
    const bytes = Buffer.isBuffer(docs[role]) ? docs[role] : encoded(docs[role]);
    files[role] = path.join(root, role + ".json");
    await fs.writeFile(files[role], bytes);
    artifacts.push({ id: roleId(role), role, sha256: digest(bytes), format: role === "qualification_evidence" ? "text" : "json", schema_version: ["raw_execution_input", "qualification_evidence"].includes(role) ? null : docs[role].schema_version, locator: role + ".json" });
  }
  const q = { schema_version: "1.0.0", profile: QUALIFICATION_PROFILE, artifacts,
    declaration: { declared_by: "synthetic-author", declared_at: "2026-01-01T00:00:00Z", reason: "Synthetic only" },
    assessment_pair: { execution_record_artifact_id: roleId("execution_record"), recorded_output: { artifact_id: roleId("recorded_output"), selector: "/detonex_outputs/0" }, reference_case_artifact_id: roleId("reference_case"), reference_output: { artifact_id: roleId("reference_case"), selector: "/reference_outputs/0" }, comparison_context_artifact_id: roleId("comparison_context"), mode: "strict_like_for_like" },
    dimensions: Object.fromEntries(QUALIFICATION_DIMENSIONS.map(d => [d, Object.fromEntries(["subject", "reference"].map(s => [s, { status: "UNRESOLVED", value_ref: null, reason: "Synthetic unknown", evidence_refs: [] }]))])) };
  const qpath = path.join(root, "qualification.json");
  const save = () => fs.writeFile(qpath, " \n" + JSON.stringify(q, null, 2) + "\n");
  const declaration = r => q.artifacts.find(a => a.role === r);
  const replace = async (r, bytes) => { await fs.writeFile(files[r], bytes); declaration(r).sha256 = digest(bytes); await save(); };
  await save();
  return { root, q, qpath, files, docs, save, declaration, replace };
}



const { prepareScientificQualificationHandoff: prepare } = handoffModule;
const moduleURL = new URL("./prepare-scientific-qualification-handoff.mjs", import.meta.url);
const fields = ["handoff_status", "qualification_status", "qualification_sha256", "profile",
  "qualification_schema_version", "qualification_result_schema_version", "evaluator_version"];
const failureFields = {
  name: "ScientificQualificationHandoffError",
  code: "QUALIFICATION_HANDOFF_FAILED",
  message: "Scientific qualification handoff could not be prepared.",
};
function failure(error) {
  assert.ok(error instanceof Error);
  assert.deepEqual(Object.getOwnPropertyNames(error).sort(), Object.keys(failureFields).sort());
  for (const [key, value] of Object.entries(failureFields)) assert.equal(error[key], value);
  assert.equal("cause" in error, false); assert.equal("stack" in error, false);
  return true;
}
function expected(result) {
  return {
    handoff_status: "HANDOFF_BLOCKED", qualification_status: result.status,
    qualification_sha256: result.qualification_sha256, profile: result.profile,
    qualification_schema_version: result.qualification_schema_version,
    qualification_result_schema_version: result.schema_version, evaluator_version: result.evaluator_version,
  };
}
async function checkFile(f) {
  const direct = await runScientificQualificationFile(f.qpath);
  const before = JSON.stringify(direct), handoff = await prepare(f.qpath);
  assert.deepEqual(handoff, expected(direct));
  assert.deepEqual(Object.keys(handoff), fields);
  for (const value of Object.values(handoff)) assert.equal(typeof value, "string");
  assert.equal(Object.isFrozen(handoff), true);
  assert.equal(Object.isFrozen(direct), true); assert.equal(JSON.stringify(direct), before);
  assert.notEqual(handoff, direct);
  assert.equal(handoff.qualification_sha256, digest(await fs.readFile(f.qpath)));
  return handoff;
}
async function setOutcome(f, selector) {
  Object.assign(f.q.dimensions.species_identity.subject, {
    status: "RESOLVED", value_ref: { artifact_id: roleId("execution_record"), selector },
    evidence_refs: [{ artifact_id: roleId("qualification_evidence"), selector: null,
      supported_dimension: "species_identity", side: "subject" }],
  });
  await f.save();
}
function forgedReady() {
  return { schema_version: "1.0.0", qualification_schema_version: "1.0.0",
    profile: QUALIFICATION_PROFILE, qualification_sha256: "sha256:" + "0".repeat(64),
    status: "READY_FOR_STRICT_GATE", blocking_dimension: null,
    dimension_results: Object.fromEntries(QUALIFICATION_DIMENSIONS.map(d => [d, { status: "RESOLVED_EQUAL" }])),
    diagnostics: [], evaluator_version: "caller-invented-version" };
}

test("PUBLIC_EXPORTS / NO_CALLER_SUPPLIED_RESULT_PATH_EXISTS / NO_HANDOFF_REINGESTION", async t => {
  assert.deepEqual(Object.keys(handoffModule), ["prepareScientificQualificationHandoff"]);
  const f = await fixture(t);
  await assert.rejects(prepare(await prepare(f.qpath)), failure);
});
test("HANDOFF_ACCEPTS_PRIMITIVE_STRING_PATH / REAL_RUNNER_USED / REAL_LOADER_EVALUATOR_CHAIN_USED / RUNNER_RESULT_NOT_MUTATED / SEVEN_FIELDS", async t => {
  const f = await fixture(t), h = await checkFile(f);
  assert.equal(h.qualification_status, "BLOCKED_UNRESOLVED");
  assert.equal(h.handoff_status, "HANDOFF_BLOCKED");
  assert.deepEqual(await prepare(path.relative(process.cwd(), f.qpath)), h);
});
for (const [name, value] of [
  ["PLAIN_OBJECT", {}], ["ARRAY", []], ["BOXED_STRING", new String("unused.json")],
  ["NUMBER", 123], ["BOOLEAN", true], ["NULL", null], ["UNDEFINED", undefined],
  ["FUNCTION", () => "unused.json"], ["SYMBOL", Symbol("unused")], ["BIGINT", 1n],
]) test("HANDOFF_REJECTS_" + name + "_BEFORE_RUNNER_IO", async t => {
  let inspections = 0;
  t.mock.method(fs, "lstat", () => { inspections++; throw new Error("Unexpected loader activity"); });
  await assert.rejects(prepare(value), failure);
  assert.equal(inspections, 0);
});
for (const hook of ["toString", Symbol.toPrimitive]) {
  test("HANDOFF_REJECTS_" + (typeof hook === "symbol" ? "SYMBOL_TO_PRIMITIVE" : "TOSTRING") + "_OBJECT_WITHOUT_COERCION", async () => {
    let accessed = false;
    const trap = Object.defineProperty({}, hook, { get() { accessed = true; throw new Error("private-coercion-detail"); } });
    await assert.rejects(prepare(trap), failure);
    assert.equal(accessed, false);
  });
}
test("HANDOFF_REJECTS_PARSED_QUALIFICATION_AND_RESULT_OBJECT", async t => {
  const f = await fixture(t), direct = await runScientificQualificationFile(f.qpath);
  await assert.rejects(prepare(f.q), failure);
  await assert.rejects(prepare(direct), failure);
});
test("HANDOFF_REJECTS_FORGED_READY_RESULT / SCHEMA_VALIDITY_IS_NOT_AUTHORIZATION", async () => {
  const fake = forgedReady();
  const validate = new Ajv({ strict: false }).compile(JSON.parse(await fs.readFile(
    new URL("schema/scientific-qualification-result.schema.json", import.meta.url), "utf8")));
  assert.equal(validate(fake), true);
  assert.deepEqual(validateScientificQualificationResult(fake), { valid: true, errors: [] });
  await assert.rejects(prepare(fake), failure);
});
test("EXACTLY_ONE_ARGUMENT / NO_OPTIONS_OR_INJECTION", async t => {
  const f = await fixture(t); let called = false;
  const overrides = { loader() { called = true; }, evaluator() { called = true; } };
  await assert.rejects(prepare(), failure);
  for (const extra of [undefined, overrides, "sha256:" + "0".repeat(64), forgedReady()]) {
    await assert.rejects(prepare(f.qpath, extra), failure);
  }
  assert.equal(called, false);
});
for (const [name, selector] of [
  ["BLOCKED_UNRESOLVED", null], ["BLOCKED_INVALID_BINDING", "/missing"],
  ["BLOCKED_MISSING_EVIDENCE", "/input_identity/species"],
]) test(name + "_RETURNS_HANDOFF_BLOCKED / BLOCKED_STATUS_PRESERVED_EXACTLY / BLOCKED_IS_NOT_FAILURE", async t => {
  const f = await fixture(t);
  if (selector !== null) await setOutcome(f, selector);
  const h = await checkFile(f);
  assert.equal(h.handoff_status, "HANDOFF_BLOCKED"); assert.equal(h.qualification_status, name);
});
test("QUALIFICATION_SHA_AND_PROFILE_AND_VERSIONS_PRESERVED_EXACTLY / NO_PARSED_JSON_HASH", async t => {
  const f = await fixture(t), h = await checkFile(f);
  assert.notEqual(h.qualification_sha256, digest(encoded(f.q)));
  await fs.appendFile(f.qpath, "\n");
  const changed = await checkFile(f);
  assert.notEqual(changed.qualification_sha256, h.qualification_sha256);
  assert.deepEqual({ ...changed, qualification_sha256: h.qualification_sha256 }, h);
});
test("FRESH_OBJECT / FROZEN_PRIMITIVES / FIVE_RUN_DETERMINISM", async t => {
  const f = await fixture(t), original = await prepare(f.qpath);
  for (const field of fields) {
    assert.throws(() => { original[field] = "replacement"; }, TypeError);
    assert.throws(() => { delete original[field]; }, TypeError);
  }
  assert.throws(() => { original.extra = true; }, TypeError);
  for (let i = 0; i < 5; i++) {
    const next = await prepare(f.qpath);
    assert.notEqual(next, original); assert.deepEqual(next, original);
  }
});
test("SEQUENTIAL_ISOLATION / FAILURE_DOES_NOT_PERSIST", async t => {
  const a = await fixture(t), b = await fixture(t);
  await setOutcome(b, "/missing");
  const ah = await checkFile(a), bh = await checkFile(b);
  assert.notEqual(ah.qualification_sha256, bh.qualification_sha256);
  assert.notEqual(ah.qualification_status, bh.qualification_status);
  await assert.rejects(prepare(path.join(a.root, "absent.json")), failure);
  assert.deepEqual(await prepare(a.qpath), ah);
});
test("CONCURRENT_ISOLATION", async t => {
  const a = await fixture(t), b = await fixture(t);
  await setOutcome(b, "/input_identity/species");
  const [ar, br] = await Promise.all([runScientificQualificationFile(a.qpath), runScientificQualificationFile(b.qpath)]);
  const [ah, bh] = await Promise.all([prepare(a.qpath), prepare(b.qpath)]);
  assert.deepEqual(ah, expected(ar)); assert.deepEqual(bh, expected(br));
  assert.notEqual(ah.qualification_sha256, bh.qualification_sha256);
  assert.notEqual(ah.qualification_status, bh.qualification_status);
});
for (const [name, modify] of [
  ["MISSING_FILE", f => fs.unlink(f.qpath)],
  ["DIGEST_MISMATCH", f => fs.appendFile(f.files.catalogue, "\n")],
  ["INVALID_CONTRACT", async f => { f.q.extra = "private-qualification-content"; await f.save(); }],
  ["INVALID_JSON", f => fs.writeFile(f.qpath, "private-malformed-content")],
]) test(name + "_REJECTS / FAILURE_PRIVACY / FRESH_DETERMINISTIC_ERROR", async t => {
  const f = await fixture(t); await modify(f);
  let previous;
  for (let i = 0; i < 2; i++) {
    await assert.rejects(prepare(f.qpath), e => {
      failure(e); assert.notEqual(e, previous); previous = e;
      const exposed = JSON.stringify(Object.fromEntries(Object.getOwnPropertyNames(e).map(k => [k, e[k]])));
      for (const secret of [f.root, f.qpath, tmpdir(), ...Object.values(f.files),
        "QUALIFICATION_LOAD_FAILED", "READ_FAILED", "DIGEST_MISMATCH", "private-qualification-content", "private-malformed-content"]) {
        assert.equal(exposed.includes(secret), false);
        assert.equal(exposed.includes(JSON.stringify(secret).slice(1, -1)), false);
      }
      return true;
    });
  }
});
test("INVALID_STRING_PATHS_REUSE_RUNNER_REJECTION", async () => {
  for (const input of ["", " ", "-", "https://example.invalid/x", "file:///unused", "//server/share", "C:ambiguous"]) {
    await assert.rejects(prepare(input), failure);
  }
});
test("RUNNER_CALLED_ONCE / READ_ONCE / NO_WRITES_NETWORK_SUBPROCESS", async t => {
  const f = await fixture(t), original = fs.open, opens = new Map();
  t.mock.method(fs, "open", async (...args) => {
    opens.set(args[0], (opens.get(args[0]) ?? 0) + 1);
    return original(...args);
  });
  for (const method of ["readFile", "writeFile", "appendFile", "mkdir", "rename", "copyFile"]) {
    t.mock.method(fs, method, () => { assert.fail("Unexpected direct file operation"); });
  }
  t.mock.method(globalThis, "fetch", () => { assert.fail("Unexpected network"); });
  for (const method of ["spawn", "spawnSync", "exec", "execFile", "fork"]) {
    t.mock.method(childProcess, method, () => { assert.fail("Unexpected subprocess"); });
  }
  try {
    const h = await prepare(f.qpath); assert.equal(h.handoff_status, "HANDOFF_BLOCKED");
    assert.equal(opens.size, roles.length + 1);
    for (const count of opens.values()) assert.equal(count, 1);
  } finally { t.mock.restoreAll(); }
});
test("NO_OUTPUT_FILES / SOURCE_BYTES_UNCHANGED", async t => {
  const f = await fixture(t), before = new Map();
  for (const name of await fs.readdir(f.root)) before.set(name, await fs.readFile(path.join(f.root, name)));
  await prepare(f.qpath);
  assert.deepEqual((await fs.readdir(f.root)).sort(), [...before.keys()].sort());
  for (const [name, bytes] of before) assert.deepEqual(await fs.readFile(path.join(f.root, name)), bytes);
});
test("IMPORT_INERT / NO_CLI_OR_OUTPUT", () => {
  const script = 'import assert from "node:assert/strict"; import fs from "node:fs/promises";'
    + 'fs.open = () => { throw new Error("unexpected loading"); };'
    + 'process.argv = [process.execPath, "nonexistent-handoff-entry", "--help"];'
    + 'const before = process.exitCode;await import(' + JSON.stringify(moduleURL.href) + ');'
    + 'assert.equal(process.exitCode, before);';
  const r = childProcess.spawnSync(process.execPath, ["--input-type=module", "-e", script], { encoding: "utf8", timeout: 10000 });
  assert.equal(r.error, undefined); assert.equal(r.status, 0);
  assert.equal(r.stdout, ""); assert.equal(r.stderr, "");
});
test("READY_AND_MISMATCH_STRUCTURAL_ONLY / EXACT_STATUS_MAPPING / UNKNOWN_STATUS_FAILS_CLOSED", async () => {
  const source = await fs.readFile(moduleURL, "utf8");
  const body = source.match(/switch \(result\.status\) \{([\s\S]*?)\n    \}/)?.[1];
  assert.ok(body);
  assert.deepEqual([...body.matchAll(/case "([^"]+)":/g)].map(m => m[1]), [
    "BLOCKED_INVALID_BINDING", "BLOCKED_MISSING_EVIDENCE", "BLOCKED_UNRESOLVED", "BLOCKED_MISMATCH", "READY_FOR_STRICT_GATE",
  ]);
  assert.match(body, /case "BLOCKED_INVALID_BINDING":\s*case "BLOCKED_MISSING_EVIDENCE":\s*case "BLOCKED_UNRESOLVED":\s*case "BLOCKED_MISMATCH":\s*handoffStatus = "HANDOFF_BLOCKED";\s*break;/);
  assert.match(body, /case "READY_FOR_STRICT_GATE":\s*handoffStatus = "HANDOFF_ELIGIBLE";\s*break;/);
  assert.match(body, /default:\s*throw new ScientificQualificationHandoffError\(\);/);
  assert.equal([...source.matchAll(/await runScientificQualificationFile\(path\)/g)].length, 1);
  assert.match(source, /catch \{\s*\/\/[^\n]*\n\s*throw new ScientificQualificationHandoffError\(\);/);
});
test("STATIC_IMPORTS_ONLY / NO_SCIENTIFIC_COMPUTATION_OR_EXTRA_CAPABILITIES", async () => {
  const source = await fs.readFile(moduleURL, "utf8");
  assert.deepEqual([...source.matchAll(/^import .* from "([^"]+)";/gm)].map(m => m[1]), [
    "./run-scientific-qualification.mjs", "./validate-scientific-qualification-result.mjs",
  ]);
  assert.doesNotMatch(source, /node:|writeFile|appendFile|createWriteStream|mkdir|rename|copyFile|\bfetch\b|undici|WebSocket|\bimport\s*\(|\brequire\s*\(|\beval\s*\(|\bFunction\s*\(|createHash|JSON\.|Date|performance\.|Math\.|process\.|toLowerCase|toUpperCase|toFixed/);
  assert.doesNotMatch(source, /NASA|entropy|enthalpy|heat_capacity|EOS|BKW|JWL|\bCJ\b|ballistic|propellant|tolerance|unit_conversion|percent_difference|model_alias|dataset_alias/);
});
test("PRODUCTION_DEPENDENCY_GRAPH_HAS_NO_GATE_OR_COMPARISON_EXECUTION", async () => {
  const seen = new Set();
  async function visit(url) {
    if (seen.has(url.href)) return;
    seen.add(url.href);
    const source = await fs.readFile(url, "utf8");
    assert.doesNotMatch(source, /evaluate-comparison-gate|evaluateComparisonGate|classifyGatedComparison|buildValidationReport|generate-validation-report|run-public-benchmark-harness/);
    assert.doesNotMatch(source, /\bimport\s*\(|\brequire\s*\(/);
    for (const match of source.matchAll(/^import[\s\S]*?from\s+"([^"]+)";/gm)) {
      if (match[1].startsWith(".")) await visit(new URL(match[1], url));
    }
  }
  await visit(moduleURL);
  assert.ok(seen.has(new URL("./run-scientific-qualification.mjs", moduleURL).href));
  assert.ok(seen.has(new URL("./read-qualification-artifacts.mjs", moduleURL).href));
  assert.ok(seen.has(new URL("./evaluate-scientific-qualification.mjs", moduleURL).href));
});
test("CURRENT_AUTHORITATIVE_RESTRICTIONS / NO_READY_PROMOTION / NO_REAL_N2_NIST_ASSOCIATION", async t => {
  const restricted = ["species_identity", "quantity_identity", "standard_pressure", "standard_state",
    "reference_state", "amount_basis", "material_scope", "thermochemical_dataset"];
  for (const name of restricted) {
    const p = SCIENTIFIC_QUALIFICATION_POLICY[name];
    assert.equal(p.exact, false); assert.ok(p.subject === null || p.reference === null);
    assert.equal(Object.isFrozen(p), true);
  }
  const f = await fixture(t), result = await runScientificQualificationFile(f.qpath);
  for (const name of restricted) assert.equal(result.dimension_results[name].status, "UNRESOLVED");
  assert.equal((await prepare(f.qpath)).handoff_status, "HANDOFF_BLOCKED");
});
