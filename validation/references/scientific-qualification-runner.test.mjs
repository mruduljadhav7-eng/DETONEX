import assert from "node:assert/strict";
import test from "node:test";
import fs from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createHash } from "node:crypto";
import childProcess from "node:child_process";
import Ajv from "../../node_modules/.pnpm/node_modules/ajv/dist/2020.js";
import { QUALIFICATION_DIMENSIONS, QUALIFICATION_PROFILE } from "./validate-scientific-qualification.mjs";
import { validateScientificQualificationResult } from "./validate-scientific-qualification-result.mjs";
import { readQualificationArtifacts } from "./read-qualification-artifacts.mjs";
import { evaluateScientificQualification } from "./evaluate-scientific-qualification.mjs";
import { runScientificQualificationFile, main } from "./run-scientific-qualification.mjs";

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
  const root = await fs.mkdtemp(path.join(tmpdir(), "qualification-runner-"));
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


const runnerURL = new URL("run-scientific-qualification.mjs", import.meta.url);
const runnerPath = fileURLToPath(runnerURL);
const schema = new Ajv({ strict: false }).compile(JSON.parse(await fs.readFile(
  new URL("schema/scientific-qualification-result.schema.json", import.meta.url), "utf8")));
function cli(args, options = {}) {
  return entryCli(runnerPath, args, options);
}
function entryCli(entry, args, options = {}) {
  const r = childProcess.spawnSync(process.execPath, [entry, ...args],
    { encoding: "utf8", timeout: 10000, ...options });
  assert.equal(r.error, undefined); assert.equal(r.signal, null); return r;
}
function successful(r) {
  assert.equal(r.status, 0); assert.equal(r.stderr, "");
  const value = JSON.parse(r.stdout);
  assert.deepEqual(validateScientificQualificationResult(value), { valid: true, errors: [] });
  assert.equal(schema(value), true, JSON.stringify(schema.errors));
  assert.equal(r.stdout, JSON.stringify(value, null, 2) + "\n");
  assert.ok(r.stdout.endsWith("\n")); assert.equal(r.stdout.includes("\r"), false);
  return value;
}
function failed(r, exit, code, f) {
  assert.equal(r.status, exit); assert.equal(r.stdout, "");
  const d = JSON.parse(r.stderr); assert.equal(d.ok, false); assert.equal(d.code, code);
  assert.equal(r.stderr, JSON.stringify(d) + "\n");
  assert.doesNotMatch(r.stderr, /Error:|at main|node:internal|stack/i);
  if (f) for (const p of [f.root, f.qpath, runnerPath]) {
    assert.equal(r.stderr.includes(p), false);
    assert.equal(r.stderr.includes(JSON.stringify(p).slice(1, -1)), false);
  }
  return d;
}
const frozen = v => {
  if (v && typeof v === "object") { assert.ok(Object.isFrozen(v)); for (const child of Object.values(v)) frozen(child); }
};

for (const flag of ["--help", "-h"]) test("CLI_HELP_" + (flag === "--help" ? "LONG" : "SHORT") + " / CLI_HELP_EXIT_ZERO / CLI_HELP_STDERR_EMPTY", () => {
  const a = cli([flag]), b = cli([flag]);
  assert.equal(a.status, 0); assert.equal(a.stderr, ""); assert.equal(a.stdout, b.stdout);
  assert.match(a.stdout, /^Usage: node validation\/references\/run-scientific-qualification\.mjs /);
  assert.equal(a.stdout.includes(path.dirname(runnerPath)), false);
  assert.equal(a.stdout.includes("\r"), false);
});
for (const [name, args] of [
  ["MISSING_ARGUMENT", []], ["EXTRA_ARGUMENT", ["one.json", "two.json"]],
  ["UNKNOWN_OPTION", ["--unknown"]], ["EMPTY_ARGUMENT", [""]],
  ["BLANK_ARGUMENT", [" "]], ["HELP_WITH_ARGUMENT", ["--help", "one.json"]],
  ["OUTPUT_OPTION", ["--output", "result.json"]], ["SHORT_OUTPUT_OPTION", ["-o"]],
]) test("CLI_" + name + "_EXIT_2 / CLI_USAGE_ERROR_DETERMINISTIC", () => {
  const a = cli(args), b = cli(args);
  failed(a, 2, "CLI_USAGE_ERROR"); assert.equal(a.stderr, b.stderr);
});

async function alternateEntry(t) {
  const root = await fs.mkdtemp(path.join(tmpdir(), "runner-junction-secret-XYZ space # %-"));
  const alias = path.join(root, "module alias # %");
  let linked = false;
  t.after(async () => {
    // Unlink only the junction/symlink itself before removing its empty parent.
    if (linked) await fs.unlink(alias);
    await fs.rmdir(root);
  });
  // On Windows actually attempt a directory junction; do not substitute the
  // privileged symlink test or silently skip failures. POSIX uses a dir symlink.
  await fs.symlink(path.dirname(runnerPath), alias, process.platform === "win32" ? "junction" : "dir");
  linked = true;
  return { root, entry: path.join(alias, path.basename(runnerPath)) };
}
function assertInertImport(entry, argvEntry, nodeFlags = []) {
  const script = `
    import assert from "node:assert/strict";
    import fs from "node:fs/promises";
    fs.open = fs.readFile = () => { throw new Error("Unexpected qualification read"); };
    globalThis.fetch = () => { throw new Error("Unexpected network"); };
    process.argv = [process.execPath];
    if (${JSON.stringify(argvEntry !== undefined)}) process.argv.push(${JSON.stringify(argvEntry) ?? "undefined"});
    process.argv[2] = "unexpected-qualification.json";
    const before = process.exitCode;
    await import(${JSON.stringify(pathToFileURL(entry).href)});
    assert.equal(process.exitCode, before);
  `;
  const r = childProcess.spawnSync(process.execPath, [...nodeFlags, "--input-type=module", "-e", script],
    { encoding: "utf8", timeout: 10000 });
  assert.equal(r.error, undefined); assert.equal(r.signal, null);
  assert.equal(r.status, 0); assert.equal(r.stdout, ""); assert.equal(r.stderr, "");
}
test("ORDINARY_IMPORT_REMAINS_INERT / IMPORT_HAS_NO_CLI_SIDE_EFFECTS", () => {
  for (const entry of [undefined, fileURLToPath(import.meta.url), path.join(tmpdir(), "missing-runner-import-entry", "absent.mjs")]) {
    assertInertImport(runnerPath, entry);
  }
});
test("IMPORT_THROUGH_JUNCTION_REMAINS_INERT", async t => {
  const a = await alternateEntry(t);
  for (const entry of [undefined, fileURLToPath(import.meta.url), path.join(a.root, "absent.mjs")]) {
    assertInertImport(a.entry, entry);
  }
  assertInertImport(a.entry, fileURLToPath(import.meta.url), ["--preserve-symlinks"]);
});
test("DIRECT_EXECUTION_VIA_JUNCTION_HELP / PATH_WITH_SPACES_SPECIAL_CHARACTERS_AND_JUNCTION", async t => {
  const a = await alternateEntry(t), ordinary = cli(["--help"]);
  const alternate = entryCli(a.entry, ["--help"]);
  assert.equal(alternate.status, 0); assert.equal(alternate.stderr, "");
  assert.match(alternate.stdout, /^Usage: node /);
  assert.equal(alternate.stdout, ordinary.stdout);
  // Also exercise an uncanonicalized module URL, not only an aliased argv path.
  const preserved = childProcess.spawnSync(process.execPath, ["--preserve-symlinks-main", a.entry, "--help"],
    { encoding: "utf8", timeout: 10000 });
  assert.equal(preserved.error, undefined); assert.equal(preserved.status, 0);
  assert.equal(preserved.stdout, ordinary.stdout); assert.equal(preserved.stderr, "");
});
test("DIRECT_EXECUTION_VIA_JUNCTION_MISSING_ARGUMENT", async t => {
  const a = await alternateEntry(t), r = entryCli(a.entry, []);
  failed(r, 2, "CLI_USAGE_ERROR", { root: a.root, qpath: a.entry });
  assert.equal(r.stderr, cli([]).stderr);
});
test("DIRECT_EXECUTION_VIA_JUNCTION_MISSING_FILE", async t => {
  const a = await alternateEntry(t), missing = path.join(a.root, "missing.json");
  const r = entryCli(a.entry, [missing]);
  assert.equal(failed(r, 3, "QUALIFICATION_LOAD_FAILED", { root: a.root, qpath: missing }).cause_code, "READ_FAILED");
  assert.equal(r.stderr, cli([missing]).stderr);
});
test("DIRECT_EXECUTION_VIA_JUNCTION_VALID_BLOCKED_RESULT / JUNCTION_AND_REAL_ENTRY_OUTPUT_IDENTICAL / ORDINARY_DIRECT_EXECUTION_UNCHANGED", async t => {
  const a = await alternateEntry(t), f = await fixture(t);
  const ordinary = cli([f.qpath]), alternate = entryCli(a.entry, [f.qpath]);
  const value = successful(alternate); successful(ordinary);
  assert.equal(value.status, "BLOCKED_UNRESOLVED");
  assert.equal(alternate.stdout, ordinary.stdout); assert.equal(alternate.stderr, ordinary.stderr);
  assert.equal(value.qualification_sha256, digest(await fs.readFile(f.qpath)));
  assert.deepEqual(value, evaluateScientificQualification(await readQualificationArtifacts(f.qpath)));
  for (let i = 0; i < 5; i++) {
    const repeated = entryCli(a.entry, [f.qpath], { cwd: i % 2 ? f.root : tmpdir() });
    successful(repeated);
    assert.equal(repeated.stdout, ordinary.stdout); assert.equal(repeated.stderr, ordinary.stderr);
  }
});
for (const [selector, expected] of [
  ["/missing", "BLOCKED_INVALID_BINDING"],
  ["/input_identity/species", "BLOCKED_MISSING_EVIDENCE"],
]) test("JUNCTION_AND_REAL_ENTRY_PRESERVE_" + expected, async t => {
  const a = await alternateEntry(t), f = await fixture(t);
  Object.assign(f.q.dimensions.species_identity.subject, { status: "RESOLVED",
    value_ref: { artifact_id: roleId("execution_record"), selector },
    evidence_refs: [{ artifact_id: roleId("qualification_evidence"), selector: null, supported_dimension: "species_identity", side: "subject" }] });
  await f.save();
  const ordinary = cli([f.qpath]), alternate = entryCli(a.entry, [f.qpath]);
  assert.equal(successful(ordinary).status, expected); assert.equal(successful(alternate).status, expected);
  assert.equal(alternate.stdout, ordinary.stdout); assert.equal(alternate.stderr, ordinary.stderr);
});
test("DIRECT_EXECUTION_VIA_JUNCTION_DIGEST_MISMATCH / JUNCTION_PATH_PRIVACY", async t => {
  const a = await alternateEntry(t), f = await fixture(t);
  await fs.appendFile(f.files.catalogue, "\n");
  const r = entryCli(a.entry, [f.qpath]);
  assert.equal(failed(r, 3, "QUALIFICATION_LOAD_FAILED", f).cause_code, "DIGEST_MISMATCH");
  for (const p of [a.root, a.entry, path.dirname(runnerPath), tmpdir(), ...Object.values(f.files)]) {
    assert.equal(r.stderr.includes(p), false);
    assert.equal(r.stderr.includes(JSON.stringify(p).slice(1, -1)), false);
  }
  assert.equal(r.stderr, cli([f.qpath]).stderr);
});

test("PROGRAMMATIC_RUNNER_USES_REAL_LOADER / RUNNER_DOES_NOT_CHANGE_EVALUATOR_STATUS / RESULT_IMMUTABLE", async t => {
  const f = await fixture(t), verified = await readQualificationArtifacts(f.qpath);
  const expected = evaluateScientificQualification(verified), result = await runScientificQualificationFile(f.qpath);
  assert.deepEqual(result, expected); frozen(result);
  assert.equal(result.status, "BLOCKED_UNRESOLVED");
  assert.equal(Object.hasOwn(result, "ok"), false); assert.equal(Object.hasOwn(result, "result"), false);
});
test("FORGED_STATE_CANNOT_BE_PASSED_TO_RUNNER_API", async t => {
  const f = await fixture(t), verified = await readQualificationArtifacts(f.qpath);
  for (const fake of [f.q, verified, { verified: true }, { artifacts: verified.artifacts },
    { qualification_sha256: verified.qualification_sha256 }, structuredClone(verified), null, undefined]) {
    await assert.rejects(runScientificQualificationFile(fake), e => e.message === "QUALIFICATION_LOAD_FAILED" && e.cause_code === "LOCATOR_INVALID");
  }
  let coerced = false;
  await assert.rejects(runScientificQualificationFile({ toString() { coerced = true; return f.qpath; } }));
  assert.equal(coerced, false);
});

test("VALID_BLOCKED_QUALIFICATION_EXIT_ZERO / BLOCKED_UNRESOLVED_PRESERVED / SUCCESS_STDERR_EMPTY / SUCCESS_STDOUT_VALID_JSON / SUCCESS_STDOUT_RESULT_CONTRACT_VALID / SUCCESS_STDOUT_ONLY_RESULT / SUCCESS_OUTPUT_FINAL_LF", async t => {
  const f = await fixture(t), r = cli([f.qpath]), value = successful(r);
  assert.equal(value.status, "BLOCKED_UNRESOLVED"); assert.equal(value.blocking_dimension, "species_identity");
  assert.deepEqual(value, evaluateScientificQualification(await readQualificationArtifacts(f.qpath)));
  assert.equal(r.stdout.includes(f.root), false);
});

for (const [name, selector, expected] of [
  ["BLOCKED_INVALID_BINDING_PRESERVED", "/missing", "BLOCKED_INVALID_BINDING"],
  ["BLOCKED_MISSING_EVIDENCE_PRESERVED", "/input_identity/species", "BLOCKED_MISSING_EVIDENCE"],
]) test(name + " / COMPLETED_BLOCKED_EVALUATION_EXIT_ZERO", async t => {
  const f = await fixture(t);
  Object.assign(f.q.dimensions.species_identity.subject, { status: "RESOLVED",
    value_ref: { artifact_id: roleId("execution_record"), selector },
    evidence_refs: [{ artifact_id: roleId("qualification_evidence"), selector: null, supported_dimension: "species_identity", side: "subject" }] });
  await f.save(); const value = successful(cli([f.qpath]));
  assert.equal(value.status, expected);
  assert.deepEqual(value, await runScientificQualificationFile(f.qpath));
});

test("REPEATED_RUN_BYTE_IDENTICAL / QUALIFICATION_SHA_MATCHES_EXACT_SIDECAR_BYTES / RUNNER_DOES_NOT_REHASH_PARSED_JSON", async t => {
  const f = await fixture(t), originalBytes = await fs.readFile(f.qpath);
  const a = cli([f.qpath]), b = cli([f.qpath]); assert.equal(a.stdout, b.stdout);
  const value = successful(a); successful(b);
  assert.equal(value.qualification_sha256, digest(originalBytes));
  assert.notEqual(value.qualification_sha256, digest(encoded(JSON.parse(originalBytes))));
  await fs.appendFile(f.qpath, "\n");
  const changed = successful(cli([f.qpath]));
  assert.notEqual(changed.qualification_sha256, value.qualification_sha256);
  const { qualification_sha256: shaA, ...logicalA } = value;
  const { qualification_sha256: shaB, ...logicalB } = changed;
  assert.deepEqual(logicalA, logicalB);
});

test("RELATIVE_QUALIFICATION_PATH_WORKS / ABSOLUTE_QUALIFICATION_PATH_WORKS / ARTIFACT_ROOT_REMAINS_SIDECAR_RELATIVE / RUN_FROM_DIFFERENT_CWD_SAME_SELECTED_SIDECAR_SAME_RESULT", async t => {
  const f = await fixture(t);
  const a = cli([f.qpath]), b = cli([path.basename(f.qpath)], { cwd: f.root });
  const c = cli([f.qpath], { cwd: tmpdir() });
  for (const r of [a, b, c]) successful(r);
  assert.equal(a.stdout, b.stdout); assert.equal(a.stdout, c.stdout);
  assert.deepEqual(await runScientificQualificationFile(path.relative(process.cwd(), f.qpath)), JSON.parse(a.stdout));
});

for (const [name, modify, cause] of [
  ["INVALID_QUALIFICATION", async f => { f.q.extra = true; await f.save(); }, "QUALIFICATION_INVALID"],
  ["MALFORMED_JSON", f => fs.writeFile(f.qpath, "{"), "JSON_INVALID"],
  ["DIGEST_MISMATCH", f => fs.appendFile(f.files.catalogue, "\n"), "DIGEST_MISMATCH"],
  ["MISSING_FILE", f => fs.unlink(f.qpath), "READ_FAILED"],
  ["MISSING_ARTIFACT", f => fs.unlink(f.files.catalogue), "READ_FAILED"],
  ["ARTIFACT_NETWORK_LOCATOR", async f => { f.declaration("catalogue").locator = "https://example.invalid/unread"; await f.save(); }, "LOCATOR_INVALID"],
]) test(name + "_EXIT_3 / LOADER_ERROR_HAS_STABLE_CODE / LOADER_ERROR_DOES_NOT_EXPOSE_ABSOLUTE_PATH / LOADER_ERROR_DOES_NOT_PRINT_STACK", async t => {
  const f = await fixture(t); await modify(f);
  const a = cli([f.qpath]), b = cli([f.qpath]);
  const d = failed(a, 3, "QUALIFICATION_LOAD_FAILED", f);
  assert.equal(d.cause_code, cause); assert.equal(a.stderr, b.stderr);
});

test("NO_STDIN_MODE", async () => {
  failed(cli(["-"], { input: '{"verified":true}' }), 2, "CLI_USAGE_ERROR");
  failed(cli([], { input: '{"verified":true}' }), 2, "CLI_USAGE_ERROR");
});
for (const filename of ["https://example.invalid/qualification.json", "file:///unread.json", "//server/share/unread.json", "\\\\server\\share\\unread.json", "C:drive-relative.json"]) {
  test("NONLOCAL_OR_AMBIGUOUS_SIDECAR_REJECTED " + filename, () => {
    assert.equal(failed(cli([filename]), 3, "QUALIFICATION_LOAD_FAILED").cause_code, "LOCATOR_INVALID");
  });
}
test("INTERNAL_ERROR_DOES_NOT_PRINT_STACK / NO_PARTIAL_RESULT", async t => {
  const f = await fixture(t); let stderr = "", writes = 0;
  const code = await main([f.qpath], {
    stdout() { writes++; throw new Error("Sensitive internal path " + f.qpath); },
    stderr(text) { stderr += text; },
  });
  assert.equal(writes, 1);
  failed({ status: code, stdout: "", stderr }, 4, "QUALIFICATION_RUNNER_INTERNAL_ERROR", f);
  assert.equal(stderr.includes("Sensitive"), false);
});
test("NO_OUTPUT_FILE_CREATED / SOURCE_ARTIFACT_BYTES_UNCHANGED / NO_STDIN_OVERRIDE", async t => {
  const f = await fixture(t), before = new Map();
  for (const name of await fs.readdir(f.root)) before.set(name, await fs.readFile(path.join(f.root, name)));
  successful(cli([f.qpath], { cwd: f.root, input: '{"status":"READY_FOR_STRICT_GATE"}' }));
  assert.deepEqual((await fs.readdir(f.root)).sort(), [...before.keys()].sort());
  for (const [name, bytes] of before) assert.deepEqual(await fs.readFile(path.join(f.root, name)), bytes);
});
test("ASYNCHRONOUS_STDOUT_FAILURE_EXIT_4_WITHOUT_STACK", async t => {
  const f = await fixture(t);
  // Only the real process output sink fails; loader/evaluator are unchanged.
  const script = "import { main } from " + JSON.stringify(runnerURL.href) + ";\n"
    + "process.stdout._write = (chunk, encoding, callback) => callback(new Error('private-output-detail'));\n"
    + "process.exitCode = await main([" + JSON.stringify(f.qpath) + "]);";
  const r = childProcess.spawnSync(process.execPath, ["--input-type=module", "-e", script], { encoding: "utf8", timeout: 10000 });
  failed(r, 4, "QUALIFICATION_RUNNER_INTERNAL_ERROR", f);
  assert.equal(r.stderr.includes("private-output-detail"), false);
});
test("UNAVAILABLE_STDERR_RETURNS_4_WITHOUT_RETHROW", async () => {
  let writes = 0;
  assert.equal(await main([], {
    stdout() { assert.fail("No successful output expected"); },
    stderr() { writes++; throw new Error("private-sink-detail"); },
  }), 4);
  assert.equal(writes, 2);
});
test("RUNNER_READS_ONLY_THROUGH_LOADER_ONCE / NO_NETWORK / NO_PRODUCTION_SUBPROCESS", async t => {
  const f = await fixture(t), originalOpen = fs.open, reads = new Map();
  t.mock.method(fs, "open", async (...args) => {
    const handle = await originalOpen(...args);
    return { stat: (...a) => handle.stat(...a), close: () => handle.close(),
      read: (...a) => { reads.set(args[0], (reads.get(args[0]) ?? 0) + 1); return handle.read(...a); } };
  });
  for (const method of ["readFile", "writeFile", "appendFile", "mkdir"]) t.mock.method(fs, method, () => { throw new Error("Unexpected runner file operation"); });
  t.mock.method(globalThis, "fetch", () => { throw new Error("Unexpected network"); });
  for (const method of ["spawn", "spawnSync", "exec", "execFile", "fork"]) t.mock.method(childProcess, method, () => { throw new Error("Unexpected subprocess"); });
  const r = await runScientificQualificationFile(f.qpath);
  assert.equal(r.status, "BLOCKED_UNRESOLVED"); assert.equal(reads.size, roles.length + 1);
  for (const n of reads.values()) assert.equal(n, 1);
  t.mock.restoreAll();
});
test("NO_DYNAMIC_IMPORT / NO_GATE_IMPORT / NO_GATE_INVOCATION / NO_SCIENTIFIC_COMPUTATION / NO_TOLERANCE / NO_ACCURACY / NO_DIFFERENCE / NO_PERCENT_DIFFERENCE / NO_UNIT_CONVERSION / NO_MODEL_ALIASING / NO_DATASET_ALIASING", async () => {
  const source = await fs.readFile(runnerURL, "utf8");
  assert.doesNotMatch(source, /node:(?:http|https|net|tls|dns|child_process|crypto)|\bfetch\s*\(|\bimport\s*\(|undici/);
  assert.deepEqual(source.match(/^import .* from "node:fs[^\"]*";/gm), ['import { realpathSync } from "node:fs";']);
  assert.doesNotMatch(source, /writeFile|appendFile|mkdir|createHash|process\.env|process\.stdin|Date\.|Math\.|localeCompare/);
  assert.doesNotMatch(source, /evaluateComparisonGate|classifyGatedComparison|buildValidationReport|generate-validation-report|run-public-benchmark-harness|thermo_nasa7/);
  assert.doesNotMatch(source, /tolerance|accuracy|percent_difference|unit_conversion|model_alias|dataset_alias|toFixed|toLowerCase|toUpperCase/);
});
test("NO_REAL_N2_NIST_ASSOCIATION / RUNNER_DOES_NOT_ADD_SCIENTIFIC_CLAIMS / CURRENT_POLICY_READY_UNREACHABLE", async t => {
  const f = await fixture(t), r = successful(cli([f.qpath]));
  assert.deepEqual(r, evaluateScientificQualification(await readQualificationArtifacts(f.qpath)));
  for (const key of ["ok", "result", "accuracy", "tolerance", "difference", "percent_difference", "approved", "safe"]) assert.equal(Object.hasOwn(r, key), false);
  for (const d of ["species_identity", "quantity_identity", "standard_pressure", "standard_state", "reference_state", "amount_basis", "material_scope", "thermochemical_dataset"]) assert.equal(r.dimension_results[d].status, "UNRESOLVED");
  const source = await fs.readFile(new URL(import.meta.url), "utf8");
  assert.doesNotMatch(source, /readFile\([^\n]*(?:public\/|recordings\/|nist-n2)/);
});
