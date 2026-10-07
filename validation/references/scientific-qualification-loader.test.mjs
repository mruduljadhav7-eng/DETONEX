import assert from "node:assert/strict";
import test from "node:test";
import fs from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { createHash } from "node:crypto";
import childProcess from "node:child_process";
import { QUALIFICATION_DIMENSIONS, QUALIFICATION_PROFILE } from "./validate-scientific-qualification.mjs";
import { readQualificationArtifacts as load, resolveQualificationPointer as pointer,
  resolveVerifiedQualificationArtifact as select, QualificationLoadError,
  MAX_QUALIFICATION_FILE_BYTES, MAX_QUALIFICATION_JSON_DEPTH } from "./read-qualification-artifacts.mjs";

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
  const root = await fs.mkdtemp(path.join(tmpdir(), "qualification-loader-"));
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
  const save = () => fs.writeFile(qpath, encoded(q));
  const declaration = r => q.artifacts.find(a => a.role === r);
  const replace = async (r, bytes) => { await fs.writeFile(files[r], bytes); declaration(r).sha256 = digest(bytes); await save(); };
  await save();
  return { root, q, qpath, files, docs, save, declaration, replace };
}
const code = expected => error => { assert.ok(error instanceof QualificationLoadError); assert.equal(error.code, expected); assert.equal(error.message, expected); return true; };
const rejected = (f, expected) => assert.rejects(load(f.qpath), code(expected));

test("LOCAL_RELATIVE_ARTIFACT_ACCEPTED / EXACT_HASH_MATCH_ACCEPTED", async t => {
  const f = await fixture(t), before = structuredClone(f.q), result = await load(f.qpath);
  assert.equal(result.artifacts.length, roles.length);
  assert.equal(result.qualification_sha256, digest(await fs.readFile(f.qpath)));
  for (const a of result.artifacts) assert.equal(a.sha256, f.declaration(a.role).sha256);
  assert.deepEqual(f.q, before);
  assert.deepEqual(result.qualification, before);
});
test("QUALIFICATION_CONTRACT_INVALID_REJECTED before artifact loading", async t => {
  const f = await fixture(t); f.q.extra = true; await f.save();
  await fs.unlink(f.files.catalogue);
  await rejected(f, "QUALIFICATION_INVALID");
});
for (const [name, locators] of [
  ["NETWORK_LOCATOR_REJECTED", ["http://example/a", "https://example/a", "file:///a", "ftp:a", "data:a", "javascript:a", "custom:a"]],
  ["ABSOLUTE_PATH_REJECTED", ["/outside/a", "C:/outside/a"]],
  ["WINDOWS_DRIVE_RELATIVE_REJECTED", ["C:foo"]], ["UNC_PATH_REJECTED", ["\\\\server\\share\\a", "//server/share/a"]],
  ["DEVICE_PATH_REJECTED", ["\\\\?\\C:\\a", "\\\\.\\a", "CON", "nul.txt"]],
  ["PARENT_TRAVERSAL_REJECTED", ["../a", "safe/../../a", "safe/../a"]],
  ["NUL_LOCATOR_REJECTED", ["a\0b"]], ["ADS_LOCATOR_REJECTED", ["a:b", "safe/a:stream"]],
  ["AMBIGUOUS_LOCATORS_REJECTED", ["", "a\\b", "a//b", "a/./b", "%2e%2e/a", "$HOME/a", "%HOME%/a", "~/a", "a. ", "a.", "a\n", "a\u2028b"]],
]) test(name, async t => {
  const f = await fixture(t);
  for (const locator of locators) {
    f.declaration("catalogue").locator = locator; await f.save();
    await rejected(f, locator === "" ? "QUALIFICATION_INVALID" : "LOCATOR_INVALID");
  }
});
test("PATH_PREFIX_ESCAPE_REJECTED / allowed root", async t => {
  const f = await fixture(t), sibling = f.root + "-evil";
  await fs.mkdir(sibling); t.after(() => fs.rm(sibling, { recursive: true, force: true }));
  await fs.copyFile(f.qpath, path.join(sibling, "qualification.json"));
  await assert.rejects(load(path.join(sibling, "qualification.json"), { allowedRoot: f.root }), code("PATH_ESCAPE"));
});
for (const type of ["symlink", "junction"]) test(type === "symlink" ? "SYMLINK_ESCAPE_REJECTED" : "JUNCTION_REPARSE_ESCAPE_REJECTED", async t => {
  if (type === "junction" && process.platform !== "win32") { t.skip("Windows junction case"); return; }
  const f = await fixture(t), outside = await fs.mkdtemp(path.join(tmpdir(), "qualification-outside-"));
  t.after(() => fs.rm(outside, { recursive: true, force: true }));
  await fs.writeFile(path.join(outside, "payload.json"), encoded(f.docs.catalogue));
  try { await fs.symlink(outside, path.join(f.root, "link"), type === "junction" ? "junction" : "dir"); }
  catch (e) { if (["EPERM", "EACCES", "ENOTSUP"].includes(e.code)) { t.skip("Platform does not permit symlink creation"); return; } throw e; }
  f.declaration("catalogue").locator = "link/payload.json"; await f.save();
  await rejected(f, "SYMLINK_REJECTED");
});
test("DIRECTORY_REJECTED / MISSING_FILE_REJECTED", async t => {
  const f = await fixture(t); await fs.mkdir(path.join(f.root, "directory"));
  f.declaration("catalogue").locator = "directory"; await f.save(); await rejected(f, "NOT_REGULAR_FILE");
  f.declaration("catalogue").locator = "missing.json"; await f.save(); await rejected(f, "READ_FAILED");
});
for (const hardlink of [false, true]) test("DUPLICATE_PHYSICAL_FILE_REJECTED " + (hardlink ? "hardlink" : "same path"), async t => {
  const f = await fixture(t), first = f.declaration("catalogue"), duplicate = { ...first, id: "zz-alias" };
  if (hardlink) { duplicate.locator = "alias.json"; await fs.link(f.files.catalogue, path.join(f.root, duplicate.locator)); }
  f.q.artifacts.push(duplicate); await f.save(); await rejected(f, "DUPLICATE_PHYSICAL_FILE");
});
test("HASH_MISMATCH_REJECTED / WHITESPACE_CHANGE_CHANGES_HASH", async t => {
  const f = await fixture(t); await fs.appendFile(f.files.catalogue, "\n"); await rejected(f, "DIGEST_MISMATCH");
  const bytes = await fs.readFile(f.files.catalogue); f.declaration("catalogue").sha256 = digest(bytes); await f.save();
  assert.equal((await load(f.qpath)).artifacts.find(a => a.role === "catalogue").sha256, digest(bytes));
});
function instrumentOpen(t, onRead) {
  const original = fs.open, reads = new Map(), closed = new Map();
  t.mock.method(fs, "open", async (...args) => {
    const handle = await original(...args), filename = args[0];
    return { stat: (...a) => handle.stat(...a),
      read: async (...a) => { reads.set(filename, (reads.get(filename) ?? 0) + 1); const result = await handle.read(...a); await onRead?.(filename, a, result); return result; },
      close: async () => { closed.set(filename, (closed.get(filename) ?? 0) + 1); await handle.close(); } };
  });
  return { reads, closed };
}
test("ARTIFACT_READ_ONCE / handles closed", async t => {
  const f = await fixture(t), counters = instrumentOpen(t); await load(f.qpath);
  assert.equal(counters.reads.size, roles.length + 1);
  for (const [filename, count] of counters.reads) { assert.equal(count, 1); assert.equal(counters.closed.get(filename), 1); }
});
test("PARSE_FROM_SAME_READ_BUFFER", async t => {
  const f = await fixture(t), replacement = encoded({ species: "N2", temperature_K: 444 });
  f.declaration("raw_execution_input").sha256 = digest(replacement); await f.save();
  const counters = instrumentOpen(t, (filename, args) => { if (filename === f.files.raw_execution_input) replacement.copy(args[0]); });
  const result = await load(f.qpath);
  assert.equal(select(result, roleId("raw_execution_input"), "/temperature_K"), 444);
  assert.equal(counters.reads.get(f.files.raw_execution_input), 1);
  assert.equal(JSON.parse(await fs.readFile(f.files.raw_execution_input, "utf8")).temperature_K, 333);
});
test("FILE_CHANGE_DURING_READ_DETECTED / handles closed on error", async t => {
  const f = await fixture(t), counters = instrumentOpen(t, async filename => { if (filename === f.files.catalogue) await fs.appendFile(filename, " "); });
  await rejected(f, "FILE_CHANGED_DURING_READ"); assert.equal(counters.closed.get(f.files.catalogue), 1);
});
for (const [name, bytes, expected] of [
  ["MALFORMED_UTF8_REJECTED", Buffer.from([0xc3, 0x28]), "UTF8_INVALID"],
  ["UTF8_BOM_POLICY_TESTED", Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), Buffer.from("{}")]), "JSON_BOM_REJECTED"],
  ["INVALID_JSON_REJECTED", Buffer.from('{"a":1,}'), "JSON_INVALID"],
  ["DUPLICATE_JSON_KEY_REJECTED", Buffer.from('{"a":1,"a":2}'), "JSON_DUPLICATE_KEY"],
  ["ESCAPED_DUPLICATE_JSON_KEY_REJECTED", Buffer.from('{"a":1,"\\u0061":2}'), "JSON_DUPLICATE_KEY"],
  ["NESTED_DUPLICATE_JSON_KEY_REJECTED", Buffer.from('{"x":[{"a":1,"a":2}]}'), "JSON_DUPLICATE_KEY"],
  ["JSON_DEPTH_LIMIT_REJECTED", Buffer.from("[".repeat(MAX_QUALIFICATION_JSON_DEPTH + 1) + "0" + "]".repeat(MAX_QUALIFICATION_JSON_DEPTH + 1)), "JSON_TOO_DEEP"],
]) test(name, async t => { const f = await fixture(t); await f.replace("catalogue", bytes); await rejected(f, expected); });
test("JSON_SIZE_LIMIT_REJECTED", async t => {
  const f = await fixture(t); await fs.truncate(f.files.catalogue, MAX_QUALIFICATION_FILE_BYTES + 1); await rejected(f, "JSON_TOO_LARGE");
});
test("QUALIFICATION_JSON_ALSO_STRICT", async t => {
  const f = await fixture(t); await fs.writeFile(f.qpath, '{"a":1,"\\u0061":2}'); await rejected(f, "JSON_DUPLICATE_KEY");
});
test("JSON_LEXICAL_BOUNDARIES / escaped strings and distinct keys", async t => {
  const f = await fixture(t);
  const reference = structuredClone(f.docs.reference_case);
  reference.comparison_notes = 'Escaped quote " and slash \\; Unicode \u03b1; literal key-like text "a":1,"a":2';
  await f.replace("reference_case", encoded(reference)); await load(f.qpath);
  for (const raw of ['[1,]', '{"a":01}', '{"a":true false}', '{"a":"\\x"}', 'null x', '{"a":1', '"unclosed', '{"a":1,"b":2}']) {
    await f.replace("catalogue", Buffer.from(raw));
    await rejected(f, raw === '{"a":1,"b":2}' ? "VERSION_UNSUPPORTED" : "JSON_INVALID");
  }
  // Depth exactly at the bound gets past the parser (then fails role version).
  await f.replace("catalogue", Buffer.from("[".repeat(MAX_QUALIFICATION_JSON_DEPTH) + "0" + "]".repeat(MAX_QUALIFICATION_JSON_DEPTH)));
  await rejected(f, "VERSION_UNSUPPORTED");
});
test("JSON_SIZE_BOUNDARY_ACCEPTED / opaque evidence bounded too", async t => {
  const f = await fixture(t), small = encoded(f.docs.catalogue);
  await f.replace("catalogue", Buffer.concat([small, Buffer.alloc(MAX_QUALIFICATION_FILE_BYTES - small.length, 32)]));
  await load(f.qpath);
  await fs.truncate(f.files.qualification_evidence, MAX_QUALIFICATION_FILE_BYTES + 1);
  await rejected(f, "JSON_TOO_LARGE");
});
for (const [name, mutate, expected] of [
  ["UNSUPPORTED_ROLE_REJECTED", a => { a.role = "other"; }, "QUALIFICATION_INVALID"],
  ["UNSUPPORTED_FORMAT_REJECTED", a => { a.format = "xml"; }, "QUALIFICATION_INVALID"],
  ["UNSUPPORTED_VERSION_REJECTED", a => { a.schema_version = "9.0.0"; }, "VERSION_UNSUPPORTED"],
  ["DECLARED_EMBEDDED_VERSION_MISMATCH_REJECTED", a => { a.schema_version = "1.0.0"; }, "VERSION_UNSUPPORTED"],
]) test(name, async t => { const f = await fixture(t); mutate(f.declaration("comparison_context")); await f.save(); await rejected(f, expected); });
for (const role of roles.filter(r => r !== "qualification_evidence")) test("ROLE_CONTRACT_VALIDATED " + role, async t => {
  const f = await fixture(t); await f.replace(role, encoded(role === "raw_execution_input" ? { species: "N2", temperature_K: true } : { schema_version: f.declaration(role).schema_version }));
  await rejected(f, "ARTIFACT_CONTRACT_INVALID");
});
test("RAW_INPUT_BOUNDARIES / unsupported species / finite numbers", async t => {
  const f = await fixture(t);
  for (const temperature_K of [200, 6000]) { await f.replace("raw_execution_input", encoded({ species: "N2", temperature_K })); await load(f.qpath); }
  for (const value of [{ species: "O2", temperature_K: 333 }, { species: "N2", temperature_K: 199 }, { species: "N2", temperature_K: 6001 }, { species: "N2", temperature_K: 333, extra: true }]) {
    await f.replace("raw_execution_input", encoded(value)); await rejected(f, "ARTIFACT_CONTRACT_INVALID");
  }
  await f.replace("raw_execution_input", Buffer.from('{"species":"N2","temperature_K":1e999}')); await rejected(f, "ARTIFACT_CONTRACT_INVALID");
});
async function evidenceFixture(f) {
  const q = f.q, evidenceId = roleId("qualification_evidence"), d = f.declaration("qualification_evidence");
  d.format = "json"; d.schema_version = "1.0.0";
  q.artifacts.push({ id: "synthetic-source", role: "qualification_evidence", format: "pdf", schema_version: null, locator: "source.pdf", sha256: digest(Buffer.from("opaque")) });
  await fs.writeFile(path.join(f.root, "source.pdf"), "opaque");
  q.dimensions.temperature.subject.evidence_refs = [{ artifact_id: evidenceId, selector: "/claim", supported_dimension: "temperature", side: "subject" }];
  const sorted = q.artifacts.slice().sort((a,b) => a.id < b.id ? -1 : 1);
  return { schema_version: "1.0.0", artifact_type: "scientific_qualification_attestation", evidence_id: evidenceId, profile: q.profile,
    qualification_identity: { qualification_schema_version: q.schema_version, profile: q.profile, declaration: q.declaration, assessment_pair: q.assessment_pair, dimensions: q.dimensions,
      source_inventory: sorted.filter(a => a.role !== "qualification_evidence").map(({ locator, ...a }) => a),
      evidence_inventory_descriptors: sorted.filter(a => a.role === "qualification_evidence").map(({ id, role, format, schema_version }) => ({ id, role, format, schema_version })) },
    dimension: "temperature", side: "subject", claim_type: "IDENTITY_ATTESTATION", target: { artifact_id: roleId("raw_execution_input"), sha256: f.declaration("raw_execution_input").sha256, selector: "/temperature_K" },
    sources: [{ artifact_id: "synthetic-source", sha256: digest(Buffer.from("opaque")), selector: null, source_identity: "Synthetic", source_revision: null, source_version: null, source_date: null, source_locator: "https://synthetic.invalid/unread", definition_id: null }],
    declared_by: "synthetic-author", declared_at: "2026-01-01T00:00:00Z", reviewed_by: "synthetic-reviewer", reviewed_at: "2026-01-01T00:00:00Z", reason: "Synthetic contract only", claim: { kind: "source_field_identity" } };
}
test("EVIDENCE_JSON_CONTRACT_VALIDATED", async t => {
  const f = await fixture(t), evidence = await evidenceFixture(f); await f.replace("qualification_evidence", encoded(evidence));
  await load(f.qpath); evidence.claim.replacement_value = "forbidden"; await f.replace("qualification_evidence", encoded(evidence));
  await rejected(f, "ARTIFACT_CONTRACT_INVALID");
});
test("UNVERSIONED_JSON_EVIDENCE_HAS_NO_GENERIC_FALLBACK", async t => {
  const f = await fixture(t); f.declaration("qualification_evidence").format = "json";
  await f.replace("qualification_evidence", Buffer.from("{}")); await rejected(f, "VERSION_UNSUPPORTED");
});
for (const format of ["text", "pdf"]) test(format.toUpperCase() + "_EVIDENCE_OPAQUE / SELECTOR_REJECTED", async t => {
  const f = await fixture(t); f.declaration("qualification_evidence").format = format;
  await f.replace("qualification_evidence", Buffer.from([0xff, 0, 0xfe, 1])); const result = await load(f.qpath);
  const opaque = select(result, roleId("qualification_evidence"), null);
  assert.equal(opaque.snapshot, null); assert.equal(opaque.byte_length, 4);
  assert.throws(() => select(result, roleId("qualification_evidence"), "/x"), code("POINTER_INVALID"));
});
test("SNAPSHOT_DEEP_FROZEN / INPUT_QUALIFICATION_NOT_MUTATED / forged load", async t => {
  const f = await fixture(t), before = await fs.readFile(f.qpath), result = await load(f.qpath);
  function frozen(v) { if (v && typeof v === "object") { assert.equal(Object.isFrozen(v), true); assert.equal(v instanceof Map || v instanceof Set || Buffer.isBuffer(v), false); for (const child of Object.values(v)) frozen(child); } }
  frozen(result); assert.deepEqual(await fs.readFile(f.qpath), before);
  assert.throws(() => { result.artifacts[0].snapshot.schema_version = "bad"; }, TypeError);
  assert.throws(() => select({ ...result, verified: true }, roleId("raw_execution_input"), "/species"), code("VERIFIED_LOAD_REQUIRED"));
});
test("JSON_POINTER_OBJECT_RESOLUTION / ARRAY_RESOLUTION / SLASH_ESCAPE / TILDE_ESCAPE", () => {
  const data = { "a/b": { "m~n": [0, { "~1": 7 }] }, "": null };
  assert.equal(pointer(data, "/a~1b/m~0n/0"), 0);
  assert.equal(pointer(data, "/a~1b/m~0n/1/~01"), 7);
  assert.equal(pointer(data, "/"), null);
});
for (const [name, selector, expected] of [
  ["BAD_ESCAPE", "/a~2", "POINTER_INVALID"], ["ROOT", "", "POINTER_INVALID"],
  ["LEADING_ZERO", "/a/01", "POINTER_INVALID"], ["DASH", "/a/-", "POINTER_INVALID"],
  ["OUT_OF_RANGE", "/a/3", "POINTER_NOT_FOUND"], ["MISSING_PROPERTY", "/b", "POINTER_NOT_FOUND"],
  ["PRIMITIVE_TRAVERSAL", "/a/0/x", "POINTER_NOT_FOUND"],
  ...["00", "-1", "+1", "1.0", "1e0", " "].map(s => ["NONCANONICAL_" + s, "/a/" + s, "POINTER_INVALID"]),
  ...["__proto__", "constructor", "prototype"].map(s => ["PROTOTYPE_TOKEN_" + s, "/a/" + s, "POINTER_INVALID"]),
]) test("JSON_POINTER_" + name + "_REJECTED", () => assert.throws(() => pointer({ a: [1] }, selector), code(expected)));
test("POINTER_NEVER_EXECUTES_GETTERS_OR_INHERITED_PROPERTIES", () => {
  let calls = 0; const data = { get x() { calls++; throw Error("not called"); } };
  assert.throws(() => pointer(data, "/x"), code("POINTER_INVALID")); assert.equal(calls, 0);
  assert.throws(() => pointer({}, "/toString"), code("POINTER_NOT_FOUND"));
});
test("DETERMINISTIC_ARTIFACT_ORDER", async t => {
  const f = await fixture(t); f.q.artifacts.reverse(); await f.save(); const result = await load(f.qpath);
  assert.deepEqual(result.artifacts.map(a => a.id), result.artifacts.map(a => a.id).sort());
  f.declaration("catalogue").sha256 = "sha256:" + "0".repeat(64); f.declaration("recorded_output").sha256 = "sha256:" + "0".repeat(64); await f.save();
  await assert.rejects(load(f.qpath), e => { assert.equal(e.artifact_id, roleId("catalogue")); return code("DIGEST_MISMATCH")(e); });
});
test("CWD_INDEPENDENCE", async t => {
  const f = await fixture(t), previous = process.cwd();
  try { process.chdir(tmpdir()); await load(f.qpath); await assert.rejects(load("qualification.json"), code("LOCATOR_INVALID")); }
  finally { process.chdir(previous); }
});
test("SIDECAR_AND_ALLOWED_ROOT_MUST_BE_ABSOLUTE_LOCAL_PATHS", async t => {
  const f = await fixture(t);
  for (const invalid of ["relative.json", "https://example.invalid/a", "\\\\server\\share\\a", "//server/share/a", "\\\\?\\C:\\a", ...(process.platform === "win32" ? ["\\rooted-without-drive", "/rooted-without-drive"] : [])]) {
    await assert.rejects(load(invalid), code("LOCATOR_INVALID"));
    await assert.rejects(load(f.qpath, { allowedRoot: invalid }), code("LOCATOR_INVALID"));
  }
});
test("NO_NETWORK / NO_SUBPROCESS / NO_SCIENTIFIC_EQUALITY_RESULT / NO_READY_RESULT", async t => {
  const f = await fixture(t);
  t.mock.method(globalThis, "fetch", () => { throw Error("network forbidden"); });
  for (const method of ["spawn", "spawnSync", "exec", "execSync", "execFile", "execFileSync", "fork"]) t.mock.method(childProcess, method, () => { throw Error("subprocess forbidden"); });
  const result = await load(f.qpath);
  assert.deepEqual(Object.keys(result).sort(), ["artifacts", "qualification", "qualification_sha256"]);
  assert.equal(result.qualification.dimensions.reference_state.subject.status, "UNRESOLVED");
  for (const key of ["status", "dimension_results", "tolerance", "difference", "accuracy", "eligible"]) assert.equal(Object.hasOwn(result, key), false);
});
test("NO_TOLERANCE / NO_NUMERICAL_COMPARISON / NO_REAL_N2_NIST_FIXTURE", async () => {
  const production = await fs.readFile(new URL("read-qualification-artifacts.mjs", import.meta.url), "utf8");
  assert.doesNotMatch(production, /evaluateComparisonGate|READY_FOR_STRICT_GATE|RESOLVED_EQUAL|RESOLVED_DIFFERENT|node:child_process|\bfetch\s*\(|\bimport\s*\(/);
  assert.equal(JSON.stringify(documents()).includes("nist-n2-"), false);
});
