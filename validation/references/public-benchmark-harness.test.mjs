import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtemp, readFile, rm, symlink, unlink, writeFile } from "node:fs/promises";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { runPublicBenchmarkHarness } from "./run-public-benchmark-harness.mjs";
import { validatePublicBenchmarkHarnessReport } from "./validate-public-benchmark-harness-report.mjs";
import { validatePublicBenchmarkRunManifest } from "./validate-public-benchmark-run-manifest.mjs";
import { validateBenchmarkCatalogue } from "./validate-benchmark-catalogue.mjs";
import { validateReferenceCase } from "./validate-reference-case.mjs";
import { validateRecordedOutput } from "./validate-recorded-output.mjs";
import { validateDetonexComparisonContext } from "./validate-detonex-comparison-context.mjs";

const root = fileURLToPath(new URL("./", import.meta.url));
const repo = fileURLToPath(new URL("../../", import.meta.url));
const publicRoot = join(root, "public");
const cli = join(root, "run-public-benchmark-harness.mjs");
const cataloguePath = "validation/references/public/benchmark-catalogue.json";
const digest = (bytes) => createHash("sha256").update(bytes).digest("hex");
const relativePath = (path) => relative(repo, path).split(sep).join("/");
const json = (path, value) => writeFile(path, JSON.stringify(value, null, 2) + "\n");
const keys = ["initial_temperature", "initial_pressure", "density", "density_basis", "case_revision", "thermochemical_dataset", "model_or_eos"];
function fixture(id = "synthetic-alpha") {
  const output = { property: "synthetic_metric", value: 10, unit: "synthetic-unit", sign_convention: "documented", reference_state: "synthetic-state" };
  const conditions = { initial_temperature: { value: 250, unit: "K" }, initial_pressure: { value: 2, unit: "bar" },
    density: { value: 1, unit: "synthetic-density-unit", basis: "reported_other" } };
  const context = { case_revision: "synthetic-rev", thermochemical_dataset: "synthetic-dataset", model_or_eos: "synthetic-model" };
  return {
    reference: { schema_version: "1.0.0", case_id: id, data_sensitivity: "public",
      source: { name: "Synthetic source", version: null, source_case_id: null, citation: "Benign synthetic fixture", url: null, accessed_on: null },
      conditions, comparison_context: { ...context, sign_convention: "documented", reference_state: "synthetic-state" },
      reference_outputs: [output], comparison_status: "missing_detonex",
      provenance: { recorded_at: "2026-09-23T00:00:00Z", detonex_commit: null, input_hash: null, reference_artifact_sha256: null } },
    context: { schema_version: "1.0.0", conditions: structuredClone(conditions), comparison_context: context },
    recorded: { schema_version: "1.0.0", detonex_outputs: [{ ...output, value: 12 }], input_equivalence: Object.fromEntries(keys.map((k) => [k, true])),
      provenance: { recorded_at: "2026-09-23T00:00:00Z", detonex_commit: "a".repeat(40), input_hash: "synthetic-only" } },
  };
}
async function cleanup(directory, parent) {
  const target = resolve(directory);
  assert.equal(dirname(target), resolve(parent));
  assert.ok(target.startsWith(join(resolve(parent), ".harness-test-")));
  await rm(target, { recursive: true, force: true });
}
async function withFixture(callback) {
  const directory = await mkdtemp(join(publicRoot, ".harness-test-"));
  const value = fixture();
  const files = Object.fromEntries(["reference", "recorded", "context", "catalogue", "manifest"].map((k) => [k, join(directory, k + ".json")]));
  const paths = Object.fromEntries(Object.entries(files).map(([k, v]) => [k, relativePath(v)]));
  const catalogue = { schema_version: "1.0.0", catalogue_scope: "public_non_sensitive", entries: [
    { case_id: value.reference.case_id, reference_case_path: paths.reference, reference_case_sha256: "", status: "active" },
  ] };
  const manifest = { schema_version: "1.0.0", runs: [
    { case_id: value.reference.case_id, recorded_output_path: paths.recorded, comparison_context_path: paths.context },
  ] };
  async function saveReference() {
    await json(files.reference, value.reference);
    catalogue.entries[0].reference_case_sha256 = digest(await readFile(files.reference));
    await json(files.catalogue, catalogue);
  }
  try {
    assert.equal(validateReferenceCase(value.reference).valid, true);
    assert.equal(validateRecordedOutput(value.recorded).valid, true);
    assert.equal(validateDetonexComparisonContext(value.context).valid, true);
    await saveReference();
    await json(files.recorded, value.recorded);
    await json(files.context, value.context);
    await json(files.manifest, manifest);
    await callback({ directory, value, files, paths, catalogue, manifest, saveReference,
      run: () => runPublicBenchmarkHarness(paths.catalogue, paths.manifest) });
  } finally { await cleanup(directory, publicRoot); }
}
function runCli(args = [], cwd = repo) {
  const result = spawnSync(process.execPath, [cli, ...args], { encoding: "utf8", cwd });
  assert.equal(result.error, undefined);
  return result;
}
function success(result) {
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stderr, "");
  const report = JSON.parse(result.stdout);
  assert.deepEqual(validatePublicBenchmarkHarnessReport(report), { valid: true, errors: [] });
  assert.equal(result.stdout, JSON.stringify(report, null, 2) + "\n");
  return report;
}
function failure(result, diagnostic) {
  assert.notEqual(result.status, 0);
  assert.equal(result.stdout, "");
  assert.match(result.stderr, diagnostic);
}
function invalid(report, diagnostic) {
  const result = validatePublicBenchmarkHarnessReport(report);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((error) => error.includes(diagnostic)), result.errors.join("\n"));
}
const realCatalogue = JSON.parse(await readFile(join(repo, cataloguePath), "utf8"));
const realReport = await runPublicBenchmarkHarness();

test("real catalogue validates and contains exactly four active cases", () => {
  assert.deepEqual(validateBenchmarkCatalogue(realCatalogue), { valid: true, errors: [] });
  assert.equal(realCatalogue.entries.length, 4);
  assert.ok(realCatalogue.entries.every((e) => e.status === "active"));
});
test("real no-run harness has four reference-only cases with matching identities and counts", async () => {
  assert.deepEqual(realReport.summary, { total_active_cases: 4, reference_only: 4, comparison_generated: 0, comparison_blocked: 0 });
  assert.equal(realReport.run_manifest, null);
  assert.equal(realReport.catalogue.sha256, digest(await readFile(join(repo, cataloguePath))));
  assert.deepEqual(realReport.cases.map((c) => c.case_id), [
    "nasa-cea-rp1311-example1-h2-air-eqr1-1atm-2000k",
    "nasa-cea-rp1311-example1-h2-air-eqr1-1atm-3000k",
    "nist-srd69-n2-gas-1000k", "nist-srd69-n2-gas-300k",
  ]);
  for (const c of realReport.cases) {
    assert.equal(c.benchmark_state, "reference_only");
    assert.equal(c.comparison_status, "missing_detonex");
    assert.deepEqual(Object.keys(c), ["case_id", "reference_case_path", "reference_case_sha256", "benchmark_state", "comparison_status"]);
    const entry = realCatalogue.entries.find((e) => e.case_id === c.case_id);
    assert.equal(c.reference_case_sha256, entry.reference_case_sha256);
  }
  assert.deepEqual(validatePublicBenchmarkHarnessReport(realReport), { valid: true, errors: [] });
});
test("real CLI exits zero with deterministic JSON-only stdout across repeats and working directories", () => {
  const a = runCli(), b = runCli([], publicRoot);
  success(a); success(b);
  assert.equal(a.stdout, b.stdout);
});
for (const [file, expected] of [
  ["nist-n2-300k.json", "3086854e85c164205bd510c0704d25f34c90a21665c8a140211a215929705fd7"],
  ["nist-n2-1000k.json", "59c150fec579ef510c7975ec0268dc2633e94f16b542b66802516b7bce484aa5"],
]) {
  test(file + " remains byte-identical and missing_detonex after harness execution", async () => {
    const path = join(publicRoot, file), before = await readFile(path);
    assert.equal(digest(before), expected);
    await runPublicBenchmarkHarness();
    assert.deepEqual(await readFile(path), before);
    assert.equal(JSON.parse(before).comparison_status, "missing_detonex");
  });
}
test("explicit empty manifest is allowed and its exact bytes are identified", async () => {
  await withFixture(async ({ files, paths }) => {
    await json(files.manifest, { schema_version: "1.0.0", runs: [] });
    const report = await runPublicBenchmarkHarness(paths.catalogue, paths.manifest);
    assert.equal(report.summary.reference_only, 1);
    assert.deepEqual(report.run_manifest, { path: paths.manifest, sha256: digest(await readFile(files.manifest)) });
  });
});
test("active cases are sorted independently of catalogue order; retired files are not read", async () => {
  await withFixture(async ({ value, files, paths, catalogue, directory }) => {
    const second = fixture("synthetic-zeta").reference;
    const secondPath = join(directory, "second.json");
    await json(secondPath, second);
    catalogue.entries.unshift({ case_id: second.case_id, reference_case_path: relativePath(secondPath), reference_case_sha256: digest(await readFile(secondPath)), status: "active" });
    catalogue.entries.push({ case_id: "retired", reference_case_path: paths.reference + ".missing", reference_case_sha256: "0".repeat(64), status: "retired" });
    await json(files.catalogue, catalogue);
    const report = await runPublicBenchmarkHarness(paths.catalogue);
    assert.deepEqual(report.cases.map((c) => c.case_id), [value.reference.case_id, second.case_id]);
    assert.equal(report.summary.total_active_cases, 2);
  });
});
test("empty catalogue produces a valid empty infrastructure result", async () => {
  await withFixture(async ({ files, paths, catalogue }) => {
    catalogue.entries = [];
    await json(files.catalogue, catalogue);
    const result = success(runCli([paths.catalogue]));
    assert.deepEqual(result.cases, []);
    assert.equal(result.summary.total_active_cases, 0);
  });
});

for (const [name, contents, diagnostic] of [
  ["malformed catalogue JSON", "{", /Unable to parse catalogue JSON/],
  ["invalid catalogue shape", "{}", /catalogue.*failed validation/i],
  ["unsupported catalogue version", JSON.stringify({ ...realCatalogue, schema_version: "2.0.0" }), /schema_version/],
]) {
  test(name + " fails before stdout", async () => {
    await withFixture(async ({ files, paths }) => { await writeFile(files.catalogue, contents); failure(runCli([paths.catalogue]), diagnostic); });
  });
}
test("corrupted reference bytes fail hash checking before JSON parsing", async () => {
  await withFixture(async ({ files, paths }) => {
    await writeFile(files.reference, "{");
    failure(runCli([paths.catalogue]), /SHA-256 mismatch/);
  });
});
test("whitespace-only reference change fails exact-byte integrity", async () => {
  await withFixture(async ({ files, paths }) => {
    await writeFile(files.reference, (await readFile(files.reference, "utf8")) + " ");
    failure(runCli([paths.catalogue]), /SHA-256 mismatch/);
  });
});
for (const badHash of ["0".repeat(64), "A".repeat(64), "a".repeat(63), "a".repeat(64) + "\n"]) {
  test("wrong catalogue reference SHA rejected: " + JSON.stringify(badHash), async () => {
    await withFixture(async ({ files, paths, catalogue }) => {
      catalogue.entries[0].reference_case_sha256 = badHash;
      await json(files.catalogue, catalogue);
      failure(runCli([paths.catalogue]), /SHA-256 mismatch|64 lowercase hexadecimal/);
    });
  });
}
test("missing reference file fails before stdout", async () => {
  await withFixture(async ({ files, paths, catalogue }) => {
    catalogue.entries[0].reference_case_path += ".missing";
    await json(files.catalogue, catalogue);
    failure(runCli([paths.catalogue]), /ENOENT/);
  });
});
test("hash-matching malformed reference JSON is rejected", async () => {
  await withFixture(async ({ files, paths, catalogue }) => {
    await writeFile(files.reference, "{");
    catalogue.entries[0].reference_case_sha256 = digest(await readFile(files.reference));
    await json(files.catalogue, catalogue);
    failure(runCli([paths.catalogue]), /Unable to parse reference case JSON/);
  });
});
test("hash-matching invalid reference schema is rejected", async () => {
  await withFixture(async ({ value, paths, saveReference }) => {
    value.reference.conditions = {};
    await saveReference();
    failure(runCli([paths.catalogue]), /Reference case failed validation/);
  });
});
test("catalogue and reference case ID must match", async () => {
  await withFixture(async ({ value, paths, saveReference }) => {
    value.reference.case_id = "different";
    await saveReference();
    failure(runCli([paths.catalogue]), /case_id mismatch/);
  });
});
test("non-public reference metadata is rejected even with matching hash", async () => {
  await withFixture(async ({ value, paths, saveReference }) => {
    value.reference.data_sensitivity = "restricted_external";
    await saveReference();
    failure(runCli([paths.catalogue]), /must have data_sensitivity "public"/);
  });
});
const unsafe = ["../outside.json", "/absolute.json", "C:/absolute.json", "https://example.test/a.json",
  "validation/references/public/../restricted/a.json", "validation/references/public/a.json:stream",
  "validation\\references\\public\\a.json", "validation/references/public//a.json", "validation/references/public/a.json\n"];
for (const path of unsafe) {
  test("unsafe reference and run paths rejected: " + JSON.stringify(path), async () => {
    await withFixture(async ({ files, paths, catalogue, manifest }) => {
      catalogue.entries[0].reference_case_path = path;
      await json(files.catalogue, catalogue);
      failure(runCli([paths.catalogue]), /safe repository-relative path/);
      for (const field of ["recorded_output_path", "comparison_context_path"]) {
        const m = structuredClone(manifest); m.runs[0][field] = path;
        assert.equal(validatePublicBenchmarkRunManifest(m).valid, false);
      }
      failure(runCli([path]), /Unsafe catalogue path/);
    });
  });
}
test("directories are rejected as artifact files", async () => {
  await withFixture(async ({ directory }) => failure(runCli([relativePath(directory)]), /regular file|EISDIR|EACCES|EPERM/));
});
test("public junction escapes are rejected for catalogue, reference, manifest, and run artifacts", async () => {
  const outside = await mkdtemp(join(root, ".harness-test-"));
  try {
    await withFixture(async ({ directory, files, paths, catalogue, manifest }) => {
      await json(join(outside, "external.json"), {});
      const link = join(directory, "escape");
      await symlink(outside, link, "junction");
      try {
        const escaped = relativePath(join(link, "external.json"));
        failure(runCli([escaped]), /outside validation\/references\/public/);
        catalogue.entries[0].reference_case_path = escaped;
        await json(files.catalogue, catalogue);
        failure(runCli([paths.catalogue]), /outside validation\/references\/public/);
        // Restore the valid reference path for manifest/run artifact probes.
        catalogue.entries[0].reference_case_path = paths.reference;
        await json(files.catalogue, catalogue);
        failure(runCli([paths.catalogue, escaped]), /outside validation\/references\/public/);
        for (const field of ["recorded_output_path", "comparison_context_path"]) {
          const m = structuredClone(manifest); m.runs[0][field] = escaped;
          await json(files.manifest, m);
          failure(runCli([paths.catalogue, paths.manifest]), /outside validation\/references\/public/);
        }
      } finally { await unlink(link); }
    });
  } finally { await cleanup(outside, root); }
});

test("valid synthetic run uses the existing builder and automated gate", async () => {
  await withFixture(async ({ files, paths, run }) => {
    const report = await run();
    assert.deepEqual(report.summary, { total_active_cases: 1, reference_only: 0, comparison_generated: 1, comparison_blocked: 0 });
    const c = report.cases[0], comparison = c.validation_report.comparisons[0];
    assert.equal(comparison.gate.eligible, true);
    assert.equal(comparison.difference, 2);
    assert.equal(comparison.percent_difference, 20);
    for (const [field, file] of [["recorded_output", "recorded"], ["comparison_context", "context"]]) {
      assert.deepEqual(c[field], { path: paths[file], sha256: digest(await readFile(files[file])) });
    }
    const a = runCli([paths.catalogue, paths.manifest]), b = runCli([paths.catalogue, paths.manifest]);
    assert.deepEqual(success(a), report);
    assert.equal(a.stdout, b.stdout);
  });
});
test("manual false flags cannot block otherwise equivalent metadata", async () => {
  await withFixture(async ({ value, files, run }) => {
    value.recorded.input_equivalence = Object.fromEntries(keys.map((k) => [k, false]));
    await json(files.recorded, value.recorded);
    assert.equal((await run()).summary.comparison_generated, 1);
  });
});
for (const [name, change] of [
  ["temperature", (v) => { v.context.conditions.initial_temperature.value++; }],
  ["model", (v) => { v.context.comparison_context.model_or_eos = "other-synthetic-model"; }],
  ["output unit", (v) => { v.recorded.detonex_outputs[0].unit = "other-synthetic-unit"; }],
  ["reference state", (v) => { v.recorded.detonex_outputs[0].reference_state = "other-synthetic-state"; }],
]) {
  test(name + " mismatch blocks arithmetic despite manual true flags", async () => {
    await withFixture(async ({ value, files, paths }) => {
      change(value);
      assert.equal(validateRecordedOutput(value.recorded).valid, true);
      assert.equal(validateDetonexComparisonContext(value.context).valid, true);
      await json(files.recorded, value.recorded); await json(files.context, value.context);
      const report = success(runCli([paths.catalogue, paths.manifest]));
      assert.equal(report.summary.comparison_blocked, 1);
      const c = report.cases[0].validation_report.comparisons[0];
      assert.equal(c.comparable, false);
      assert.equal(c.gate.eligible, false);
      assert.equal(Object.hasOwn(c, "difference"), false);
      assert.equal(Object.hasOwn(c, "percent_difference"), false);
    });
  });
}
test("missing recorded properties preserve missing_detonex without a harness failure", async () => {
  await withFixture(async ({ value, files, paths }) => {
    value.recorded.detonex_outputs = [];
    await json(files.recorded, value.recorded);
    const report = success(runCli([paths.catalogue, paths.manifest]));
    assert.equal(report.summary.comparison_blocked, 1);
    assert.equal(report.cases[0].validation_report.comparisons[0].status, "missing_detonex");
  });
});
test("partially blocked case retains arithmetic only for eligible properties", async () => {
  await withFixture(async ({ value, saveReference, run }) => {
    value.reference.reference_outputs.push({ ...value.reference.reference_outputs[0], property: "synthetic-missing" });
    await saveReference();
    const report = await run(), comparisons = report.cases[0].validation_report.comparisons;
    assert.equal(report.summary.comparison_blocked, 1);
    assert.equal(comparisons[0].difference, 2);
    assert.equal(comparisons[1].status, "missing_detonex");
    assert.equal(Object.hasOwn(comparisons[1], "difference"), false);
  });
});
test("empty reference outputs cannot produce a comparison_generated state", async () => {
  await withFixture(async ({ value, saveReference, run }) => {
    value.reference.reference_outputs = [];
    await saveReference();
    const report = await run();
    assert.equal(report.summary.comparison_blocked, 1);
    assert.deepEqual(report.cases[0].validation_report.comparisons, []);
  });
});
for (const [name, change, diagnostic] of [
  ["duplicate IDs", (m) => m.runs.push({ ...m.runs[0] }), /case_id duplicates/],
  ["unknown ID", (m) => { m.runs[0].case_id = "unknown-synthetic"; }, /not active in catalogue/],
  ["missing context path", (m) => { delete m.runs[0].comparison_context_path; }, /comparison_context_path is required/],
  ["unexpected values", (m) => { m.runs[0].outputs = [1]; }, /outputs is not allowed/],
  ["wrong version", (m) => { m.schema_version = "2.0.0"; }, /schema_version/],
  ["blank ID", (m) => { m.runs[0].case_id = " "; }, /case_id must be non-empty/],
]) {
  test("run manifest rejects " + name, async () => {
    await withFixture(async ({ files, paths, manifest }) => {
      change(manifest); await json(files.manifest, manifest);
      failure(runCli([paths.catalogue, paths.manifest]), diagnostic);
    });
  });
}
test("retired manifest IDs are rejected instead of ignored", async () => {
  await withFixture(async ({ files, paths, catalogue }) => {
    catalogue.entries[0].status = "retired"; await json(files.catalogue, catalogue);
    failure(runCli([paths.catalogue, paths.manifest]), /not active in catalogue/);
  });
});
for (const [file, contents, diagnostic] of [
  ["manifest", "{", /Unable to parse run manifest JSON/],
  ["recorded", "{", /Unable to parse recorded output JSON/],
  ["context", "{", /Unable to parse comparison context JSON/],
  ["manifest", "{}", /run manifest failed validation/],
  ["recorded", "{}", /Recorded output.*failed validation/],
  ["context", "{}", /Comparison context.*failed validation/],
]) {
  test(file + " artifact rejects " + contents, async () => {
    await withFixture(async ({ files, paths }) => {
      await writeFile(files[file], contents);
      failure(runCli([paths.catalogue, paths.manifest]), diagnostic);
    });
  });
}
for (const file of ["manifest", "recorded", "context"]) {
  test("explicit missing " + file + " is an error", async () => {
    await withFixture(async ({ files, paths }) => {
      await unlink(files[file]);
      failure(runCli([paths.catalogue, paths.manifest]), /ENOENT/);
    });
  });
}
test("extra or empty CLI arguments are rejected without stdout", () => {
  failure(runCli(["a", "b", "c"]), /Usage:/);
  failure(runCli([""]), /Usage:/);
});

// Intercept only a dependency imported by the harness in an isolated subprocess.
// No production hooks or source edits are needed. Removing the relevant guard
// causes stdout/success instead of the required diagnostic and fails these tests.
function wrappedCli(moduleName, exportName, body, args) {
  const harnessUrl = new URL("./run-public-benchmark-harness.mjs", import.meta.url).href;
  const sourceUrl = new URL(moduleName, import.meta.url).href;
  const wrapper = "import { " + exportName + " as original } from " + JSON.stringify(sourceUrl) + ";\n" +
    "export function " + exportName + "(value) { " + body + " }";
  const runner = `
    import { registerHooks } from "node:module";
    registerHooks({ resolve(specifier, context, nextResolve) {
      if (context.parentURL === ${JSON.stringify(harnessUrl)} && specifier === ${JSON.stringify(moduleName)}) {
        return { url: ${JSON.stringify("data:text/javascript," + encodeURIComponent(wrapper))}, shortCircuit: true };
      }
      return nextResolve(specifier, context);
    } });
    process.argv = [process.execPath, ${JSON.stringify(cli)}, ...process.argv.slice(1)];
    await import(${JSON.stringify(harnessUrl)});
  `;
  const result = spawnSync(process.execPath, ["--input-type=module", "--eval", runner, ...args], { encoding: "utf8", cwd: repo });
  assert.equal(result.error, undefined);
  return result;
}
test("malformed internally built validation report is blocked before stdout", async () => {
  await withFixture(async ({ paths }) => {
    const result = wrappedCli("./build-validation-report.mjs", "buildValidationReport",
      'const report = original(value); report.comparisons[0].difference = "invalid"; return report;',
      [paths.catalogue, paths.manifest]);
    failure(result, /Generated validation report.*failed validation/);
    assert.match(result.stderr, /difference/);
  });
});
test("historical report without gate evidence is rejected by aggregate output guard", async () => {
  await withFixture(async ({ paths }) => {
    const result = wrappedCli("./build-validation-report.mjs", "buildValidationReport",
      "const report = original(value); delete report.comparisons[0].gate; return report;",
      [paths.catalogue, paths.manifest]);
    failure(result, /Generated public benchmark harness report failed validation/);
    assert.match(result.stderr, /requires automated gate evidence/);
  });
});
test("malformed generated aggregate is blocked before stdout with specific errors", () => {
  const result = wrappedCli("./validate-public-benchmark-harness-report.mjs", "validatePublicBenchmarkHarnessReport",
    "value.summary.reference_only++; return original(value);", []);
  failure(result, /Generated public benchmark harness report failed validation/);
  assert.match(result.stderr, /summary.reference_only must match case entries/);
});

for (const field of Object.keys(realReport.summary)) {
  test("report validator rejects tampered summary." + field, () => {
    const report = structuredClone(realReport); report.summary[field]++;
    invalid(report, "summary." + field);
  });
}
for (const [name, change, diagnostic] of [
  ["duplicate IDs", (r) => { r.cases[1].case_id = r.cases[0].case_id; }, "must be unique"],
  ["reversed IDs", (r) => r.cases.reverse(), "strict code-unit lexical order"],
  ["wrong version", (r) => { r.schema_version = "2.0.0"; }, "schema_version"],
  ["unknown state", (r) => { r.cases[0].benchmark_state = "invalid_artifact"; }, "benchmark_state is not recognized"],
  ["impossible status", (r) => { r.cases[0].comparison_status = "comparable"; }, "must equal missing_detonex"],
  ["blank ID", (r) => { r.cases[0].case_id = " "; }, "case_id must be non-empty"],
  ["unsafe reference path", (r) => { r.cases[0].reference_case_path = "../private.json"; }, "safe repository-relative"],
  ["unsafe catalogue path", (r) => { r.catalogue.path = "C:/private.json"; }, "safe repository-relative"],
  ["missing manifest identity", (r) => { delete r.run_manifest; }, "run_manifest is required"],
  ["wrong cases type", (r) => { r.cases = {}; }, "cases must be an array"],
  ["wrong summary type", (r) => { r.summary = null; }, "summary must be an object"],
  ["null case", (r) => { r.cases[0] = null; }, "must be an object"],
  ["fractional count", (r) => { r.summary.reference_only = 1.5; }, "non-negative safe integer"],
  ["negative count", (r) => { r.summary.reference_only = -1; }, "non-negative safe integer"],
  ["unsafe integer", (r) => { r.summary.reference_only = Number.MAX_SAFE_INTEGER + 1; }, "non-negative safe integer"],
]) {
  test("report validator rejects " + name, () => {
    const report = structuredClone(realReport); change(report); invalid(report, diagnostic);
  });
}
for (const field of ["difference", "percent_difference", "accuracy", "tolerance", "pass", "fail"]) {
  test("reference-only and aggregate reject " + field, () => {
    const report = structuredClone(realReport); report.cases[0][field] = 0;
    invalid(report, field + " is not allowed");
    delete report.cases[0][field]; report[field] = 0;
    invalid(report, field + " is not allowed");
  });
}
for (const value of ["A".repeat(64), "a".repeat(63), "a".repeat(64) + "\n", null]) {
  test("report rejects malformed SHA " + JSON.stringify(value), () => {
    const report = structuredClone(realReport);
    report.catalogue.sha256 = value; report.cases[0].reference_case_sha256 = value;
    invalid(report, "catalogue.sha256"); invalid(report, "reference_case_sha256");
  });
}
test("recorded report cross-field validation rejects inconsistent state, identity, and evidence", async () => {
  await withFixture(async ({ run }) => {
    const report = await run();
    for (const [change, diagnostic] of [
      [(r) => { r.cases[0].validation_report.case_id = "other"; }, "must match case_id"],
      [(r) => { r.run_manifest = null; }, "requires run_manifest identity"],
      [(r) => { r.cases[0].benchmark_state = "comparison_blocked"; }, "must equal comparison_generated"],
      [(r) => { r.cases[0].validation_report.comparisons[0].difference = "wrong"; }, "difference"],
      [(r) => { delete r.cases[0].validation_report.comparisons[0].gate; }, "requires automated gate evidence"],
      [(r) => { r.cases[0].recorded_output.sha256 = "invalid"; }, "recorded_output.sha256"],
      [(r) => { r.cases[0].comparison_context.path = "../bad"; }, "comparison_context.path"],
    ]) {
      const copy = structuredClone(report); change(copy); invalid(copy, diagnostic);
    }
  });
});
function freeze(value) {
  if (value && typeof value === "object") {
    Object.values(value).forEach(freeze); Object.freeze(value);
  }
  return value;
}
test("validators are deterministic and do not mutate frozen valid or invalid input", async () => {
  await withFixture(async ({ manifest, run }) => {
    for (const report of [structuredClone(realReport), await run(), { ...structuredClone(realReport), accuracy: 1 }]) {
      const before = JSON.stringify(report); freeze(report);
      assert.deepEqual(validatePublicBenchmarkHarnessReport(report), validatePublicBenchmarkHarnessReport(report));
      assert.equal(JSON.stringify(report), before);
    }
    for (const value of [manifest, { schema_version: "2.0.0", runs: [null] }]) {
      const before = JSON.stringify(value); freeze(value);
      assert.deepEqual(validatePublicBenchmarkRunManifest(value), validatePublicBenchmarkRunManifest(value));
      assert.equal(JSON.stringify(value), before);
    }
  });
});
test("manifest validator rejects malformed shapes and missing fields without throwing", () => {
  for (const value of [null, [], {}, { schema_version: "1.0.0", runs: null },
    { schema_version: "1.0.0", runs: [null] }, { schema_version: "1.0.0", runs: [{}] },
    { schema_version: "1.0.0", runs: [], extra: true }]) {
    assert.equal(validatePublicBenchmarkRunManifest(value).valid, false);
  }
  for (const value of [null, [], {}]) assert.equal(validatePublicBenchmarkHarnessReport(value).valid, false);
});
test("new schemas parse, close object shapes, and reuse the existing complete-report contract", async () => {
  const report = JSON.parse(await readFile(join(root, "schema/public-benchmark-harness-report.schema.json"), "utf8"));
  const manifest = JSON.parse(await readFile(join(root, "schema/public-benchmark-run-manifest.schema.json"), "utf8"));
  for (const schema of [report, manifest]) {
    assert.equal(schema.$schema, "https://json-schema.org/draft/2020-12/schema");
    assert.equal(schema.additionalProperties, false);
    assert.equal(schema.properties.schema_version.const, "1.0.0");
  }
  assert.equal(report.$defs.comparison_case.properties.validation_report.allOf[0].$ref,
    "validation-report.schema.json#/$defs/complete_report");
  assert.equal(report.$defs.reference_only.additionalProperties, false);
  assert.equal(report.$defs.comparison_case.additionalProperties, false);
  assert.equal(manifest.properties.runs.items.additionalProperties, false);
});


for (const version of ["1.0.0", "1.1.0"]) {
  test(version + " known-pressure harness behavior remains unchanged", async () => {
    await withFixture(async ({ value, files, paths, run }) => {
      value.context.schema_version = version;
      await json(files.context, value.context);
      const result = await run();
      assert.equal(result.cases[0].benchmark_state, "comparison_generated");
      assert.deepEqual(success(runCli([paths.catalogue, paths.manifest])), result);
    });
  });
}
test("1.1.0 unknown pressure is structurally accepted but harness comparison remains blocked", async () => {
  await withFixture(async ({ value, files, paths, run }) => {
    value.context.schema_version = "1.1.0";
    value.context.conditions.initial_pressure = { value: null, unit: null };
    assert.deepEqual(validateDetonexComparisonContext(value.context), { valid: true, errors: [] });
    assert.ok(Object.values(value.recorded.input_equivalence).every((flag) => flag === true));
    await json(files.context, value.context);
    const result = await run();
    assert.deepEqual(success(runCli([paths.catalogue, paths.manifest])), result);
    assert.deepEqual(result.summary, { total_active_cases: 1, reference_only: 0, comparison_generated: 0, comparison_blocked: 1 });
    assert.equal(result.cases[0].benchmark_state, "comparison_blocked");
    const comparison = result.cases[0].validation_report.comparisons[0];
    assert.equal(comparison.comparable, false);
    assert.equal(comparison.status, "insufficient_metadata");
    assert.equal(comparison.missing_field, "initial_pressure");
    assert.deepEqual(comparison.gate, { eligible: false, status: "insufficient_metadata", blocking_check: "initial_pressure" });
    for (const key of ["difference", "percent_difference", "percent_difference_reason"]) assert.ok(!Object.hasOwn(comparison, key));
    // The same null pair must still be rejected under the original version.
    value.context.schema_version = "1.0.0";
    await json(files.context, value.context);
    await assert.rejects(run(), /Comparison context.*failed validation/);
    failure(runCli([paths.catalogue, paths.manifest]), /Comparison context.*failed validation/);
  });
});
