import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { validateReferenceCase } from "../validate-reference-case.mjs";
import { validateBenchmarkCatalogue } from "../validate-benchmark-catalogue.mjs";
import { readPublicReferenceCase } from "../read-public-reference-case.mjs";
import { validatePublicBenchmarkHarnessReport } from "../validate-public-benchmark-harness-report.mjs";

const publicRoot = fileURLToPath(new URL("./", import.meta.url));
const referencesRoot = fileURLToPath(new URL("../", import.meta.url));
const repo = fileURLToPath(new URL("../../../", import.meta.url));
const prefix = "nasa-cea-rp1311-example1-h2-air-eqr1-1atm-";
const sourceUrl = "https://nasa.github.io/cea/examples/equilibrium/example1.html";
const properties = ["density", "enthalpy", "internal_energy", "gibbs_energy", "entropy", "molecular_weight", "specific_heat_ratio", "specific_heat_cp"];
const units = ["g/cc", "cal/g", "cal/g", "cal/g", "cal/g-K", null, "dimensionless", "cal/g-K"];
// Independent transcription of the user-supplied first two NASA columns.
// These are printed reference values, never solver targets or computed results.
const supplied = [
  { temperature: 3000, column: 1, tokens: ["9.178e-05", "663.714", "399.856", "-7974.5", "2.879", "22.594", "1.1312", "1.6816"],
    sha256: "0b6705713c81bbf03419f4b00c34e5023c26835d998c2eeecffcb62d123b65f7" },
  { temperature: 2000, column: 2, tokens: ["1.499e-04", "-203.569", "-365.131", "-5290.4", "2.543", "24.600", "1.2258", "0.4552"],
    sha256: "59f15156ed3c76fa0808fb46c5a6f2e671b91089989f3b79a7d75456ef4b57cb" },
];
const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");
const catalogue = JSON.parse(await readFile(join(publicRoot, "benchmark-catalogue.json"), "utf8"));
const expectedIds = [prefix + "2000k", prefix + "3000k", "nist-srd69-n2-gas-1000k", "nist-srd69-n2-gas-300k"];
const cases = await Promise.all(supplied.map(async (spec) => {
  const id = prefix + spec.temperature + "k";
  const path = "validation/references/public/" + id + ".json";
  const bytes = await readFile(join(repo, path));
  return { ...spec, id, path, bytes, value: JSON.parse(bytes.toString("utf8")) };
}));
function exactKeys(value, expected) {
  assert.deepEqual(Object.keys(value).sort(), [...expected].sort());
}

for (const seed of cases) {
  const { value, temperature } = seed;
  test(temperature + " K reference validates with its canonical identity", () => {
    assert.deepEqual(validateReferenceCase(value), { valid: true, errors: [] });
    assert.equal(value.schema_version, "1.0.0");
    assert.equal(value.case_id, seed.id);
  });
  test(temperature + " K is explicitly public and reference-only", () => {
    assert.equal(value.data_sensitivity, "public");
    assert.equal(value.comparison_status, "missing_detonex");
    for (const text of [
      "Public benign NASA CEA reference-only case", "assigned T/P equilibrium",
      "transcribed from the cited NASA public documentation", "DISPLAYED source precision",
      "No unit conversion, interpolation, recalculation", "No DETONEX output has been compared",
      "NOT evidence of DETONEX accuracy", "No tolerance or scientific acceptance criterion",
      "Source-print precision limits later numerical use",
    ]) assert.ok(value.comparison_notes.includes(text), text);
  });
  test(temperature + " K identifies the supplied NASA source without invented revision", () => {
    assert.deepEqual(value.source, {
      name: "NASA CEA - Example 1 from RP-1311",
      version: "NASA CEA public documentation, Example 1",
      source_case_id: "RP-1311 Example 1; TP equilibrium; H2/Air; chemical equivalence ratio 1.0; output column " + seed.column + "; 1.000 atm / " + temperature + ".000 K",
      citation: "NASA Chemical Equilibrium with Applications (CEA), Example 1 from NASA RP-1311 Part II, assigned-temperature-and-pressure equilibrium example; NASA CEA public documentation and associated repository sample Example 1.",
      url: sourceUrl,
      accessed_on: "2026-09-23",
    });
  });
  test(temperature + " K retains assigned temperature and pressure without conversion", () => {
    assert.deepEqual(value.conditions.initial_temperature, { value: temperature, unit: "K" });
    assert.deepEqual(value.conditions.initial_pressure, { value: 1, unit: "atm" });
  });
  test(temperature + " K stores density only as an output", () => {
    assert.deepEqual(value.conditions.density, { value: null, unit: null, basis: "not_applicable" });
    const density = value.reference_outputs.find((o) => o.property === "density");
    assert.equal(density.value, Number(seed.tokens[0]));
    assert.equal(density.unit, "g/cc");
  });
  test(temperature + " K revision encodes composition, equivalence ratio, pressure, and temperature", () => {
    assert.equal(value.comparison_context.case_revision, seed.id + "-v1");
    assert.equal(value.comparison_context.thermochemical_dataset,
      "Published NASA CEA Example 1 documentation and associated CEA thermochemical data context; exact database revision not supplied");
    assert.equal(value.comparison_context.model_or_eos, "NASA CEA TP chemical-equilibrium calculation");
    assert.equal(value.comparison_context.sign_convention, "source_reported_signed_value_no_transformation");
  });
  test(temperature + " K preserves source thermochemical conventions and individual signs", () => {
    const state = "NASA CEA RP-1311 Example 1; TP equilibrium; H2/Air; chemical equivalence ratio 1.0; pressure 1 atm; temperature " +
      temperature + " K; source-reported thermochemical convention (absolute reference state not independently established)";
    assert.equal(value.comparison_context.reference_state, state);
    for (const output of value.reference_outputs) {
      const suffix = output.property === "specific_heat_cp"
        ? "; NASA source label Cp_eq; equilibrium heat capacity"
        : output.property === "molecular_weight"
          ? "; NASA source label MW (not M); unit not supplied, retained as null without inference" : "";
      assert.equal(output.reference_state, state + suffix);
      assert.equal(output.sign_convention, ["enthalpy", "internal_energy", "gibbs_energy"].includes(output.property)
        ? "source_reported_signed_value_no_transformation" : "not_applicable");
    }
  });
  test(temperature + " K explicitly labels Cp_eq as equilibrium heat capacity", () => {
    const cp = value.reference_outputs.find((o) => o.property === "specific_heat_cp");
    assert.match(cp.reference_state, /NASA source label Cp_eq; equilibrium heat capacity/);
    assert.doesNotMatch(cp.reference_state, /frozen/i);
    assert.equal(cp.unit, "cal/g-K");
  });
  test(temperature + " K distinguishes MW from M and preserves its unresolved unit", () => {
    const mw = value.reference_outputs.find((o) => o.property === "molecular_weight");
    assert.equal(mw.unit, null);
    assert.match(mw.reference_state, /NASA source label MW \(not M\); unit not supplied/);
    assert.equal(value.reference_outputs.some((o) => o.property === "moles_per_mass_or_reciprocal_molecular_quantity"), false);
  });
  test(temperature + " K includes exactly the eight requested canonical properties", () => {
    assert.deepEqual(value.reference_outputs.map((o) => o.property), properties);
  });
  for (const [index, property] of properties.entries()) {
    test(temperature + " K " + property + " matches the supplied column value and unit", () => {
      const output = value.reference_outputs.find((o) => o.property === property);
      assert.equal(output.value, Number(seed.tokens[index]));
      assert.equal(output.unit, units[index]);
    });
  }
  test(temperature + " K preserves the literal displayed output precision", () => {
    const tokens = [...seed.bytes.toString("utf8").matchAll(
      /"value"\s*:\s*(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)(?=\s*[,}])/g,
    )].map((match) => match[1]);
    assert.deepEqual(tokens, [String(temperature), "1", ...seed.tokens]);
  });
  test(temperature + " K retains deterministic reference-only provenance", () => {
    assert.deepEqual(value.provenance, {
      recorded_at: "2026-09-23T00:00:00Z", detonex_commit: null,
      input_hash: null, reference_artifact_sha256: null,
    });
  });
  test(temperature + " K has only reference fields and no calculation or acceptance payload", () => {
    exactKeys(value, ["schema_version", "case_id", "data_sensitivity", "source", "conditions",
      "comparison_context", "reference_outputs", "comparison_status", "comparison_notes", "provenance"]);
    exactKeys(value.conditions, ["initial_temperature", "initial_pressure", "density"]);
    for (const name of ["initial_temperature", "initial_pressure"]) exactKeys(value.conditions[name], ["value", "unit"]);
    exactKeys(value.conditions.density, ["value", "unit", "basis"]);
    exactKeys(value.comparison_context, ["case_revision", "thermochemical_dataset", "model_or_eos", "sign_convention", "reference_state"]);
    for (const output of value.reference_outputs) exactKeys(output, ["property", "value", "unit", "sign_convention", "reference_state"]);
    function inspect(entry) {
      if (Array.isArray(entry)) entry.forEach(inspect);
      else if (entry !== null && typeof entry === "object") {
        for (const [key, child] of Object.entries(entry)) {
          assert.doesNotMatch(key, /difference|tolerance|threshold|acceptance|accuracy|^pass$|^fail$|detonex_output|recorded_output|formulation|ingredient/i);
          inspect(child);
        }
      } else if (typeof entry === "string") {
        assert.doesNotMatch(entry, /ground truth|perfect reference|validated DETONEX|NASA-certified accuracy/i);
      }
    }
    inspect(value);
  });
  test(temperature + " K required-field corruption is rejected by the existing validator", () => {
    for (const change of [
      (v) => { delete v.conditions.initial_temperature; },
      (v) => { delete v.conditions.initial_pressure.unit; },
      (v) => { delete v.reference_outputs[0].value; },
      (v) => { v.comparison_status = "invalid"; },
    ]) {
      const copy = structuredClone(value); change(copy);
      assert.equal(validateReferenceCase(copy).valid, false);
    }
  });
  test(temperature + " K exact-byte hash is pinned and verified through the existing reader", async () => {
    assert.equal(hash(seed.bytes), seed.sha256);
    const entry = catalogue.entries.find((e) => e.case_id === seed.id);
    assert.deepEqual(entry, { case_id: seed.id, reference_case_path: seed.path, reference_case_sha256: seed.sha256, status: "active" });
    const result = await readPublicReferenceCase(seed.path, seed.sha256);
    assert.equal(result.sha256, seed.sha256);
    assert.deepEqual(result.referenceCase, value);
  });
}

test("NASA columns have distinct state identities and exact supplied output vectors", () => {
  assert.equal(cases[0].column, 1);
  assert.equal(cases[1].column, 2);
  assert.notEqual(cases[0].value.comparison_context.case_revision, cases[1].value.comparison_context.case_revision);
  for (const seed of cases) {
    assert.deepEqual(seed.value.reference_outputs.map((o) => o.value), seed.tokens.map(Number));
    assert.match(seed.value.source.source_case_id, /chemical equivalence ratio 1\.0;/);
    assert.match(seed.value.source.source_case_id, /1\.000 atm/);
  }
});
test("all eight NASA property IDs already exist exactly once in unchanged parameter coverage", async () => {
  const coverage = JSON.parse(await readFile(join(referencesRoot, "parameter-coverage.json"), "utf8"));
  for (const id of properties) assert.equal(coverage.parameters.filter((p) => p.parameter_id === id).length, 1);
  const mw = coverage.parameters.find((p) => p.parameter_id === "molecular_weight");
  assert.deepEqual(mw.observed_units, []);
  assert.match(mw.unit_semantics, /unresolved/);
});
test("expanded catalogue contains exactly four active cases in lexical order", () => {
  assert.deepEqual(validateBenchmarkCatalogue(catalogue), { valid: true, errors: [] });
  assert.equal(catalogue.entries.length, 4);
  assert.ok(catalogue.entries.every((e) => e.status === "active"));
  assert.deepEqual(catalogue.entries.map((e) => e.case_id), expectedIds);
  assert.deepEqual([...expectedIds].sort(), expectedIds);
});
for (const [file, expected] of [
  ["nist-n2-300k.json", "3086854e85c164205bd510c0704d25f34c90a21665c8a140211a215929705fd7"],
  ["nist-n2-1000k.json", "59c150fec579ef510c7975ec0268dc2633e94f16b542b66802516b7bce484aa5"],
]) {
  test(file + " and its catalogue identity remain unchanged", async () => {
    const bytes = await readFile(join(publicRoot, file)), value = JSON.parse(bytes);
    assert.equal(hash(bytes), expected);
    assert.equal(catalogue.entries.find((e) => e.case_id === value.case_id).reference_case_sha256, expected);
    assert.equal(value.comparison_status, "missing_detonex");
  });
}
// Exercise real Git filters with Windows-style conversion enabled, including on
// Linux CI. These commands read bytes only; no index or object writes occur.
function gitBytes(args) {
  const result = spawnSync("git", ["-c", "core.autocrlf=true", ...args], { cwd: repo });
  assert.equal(result.error, undefined, "Git must be available for the LF portability contract: " + result.error);
  assert.equal(result.status, 0, "git " + args.join(" ") + ": " + result.stderr.toString());
  return result.stdout;
}

test("Git LF policy exists in the repository root", async () => {
  await readFile(join(repo, ".gitattributes"));
});

const nistProbe = "validation/references/public/nist-n2-300k.json";
for (const path of [nistProbe, "validation/references/public/nist-n2-1000k.json", ...cases.map((seed) => seed.path)]) {
  test("Git LF policy preserves exact catalogue bytes for " + path, async () => {
    const attributes = gitBytes(["check-attr", "-z", "text", "eol", "filter", "--", path]).toString("utf8").split("\0");
    assert.deepEqual(attributes, [path, "text", "set", path, "eol", "lf", path, "filter", "unspecified", ""]);

    const rawId = gitBytes(["hash-object", "--no-filters", path]);
    const cleanId = gitBytes(["hash-object", "--path=" + path, path]);
    assert.deepEqual(cleanId, rawId, "clean filtering must preserve canonical working-tree bytes");

    // NASA artifacts can still be untracked: probe their destination rules
    // using a known tracked LF blob, rather than writing NASA Git objects.
    const source = path.includes("/nist-") ? path : nistProbe;
    const blob = gitBytes(["cat-file", "blob", "HEAD:" + source]);
    assert.ok(blob.includes(10), "probe must contain LF line endings");
    assert.equal(blob.includes(13), false, "probe must have canonical LF bytes");
    const checkout = gitBytes(["cat-file", "--filters", "--path=" + path, "HEAD:" + source]);
    assert.deepEqual(checkout, blob, "checkout filtering must preserve LF despite core.autocrlf=true");

    const bytes = await readFile(join(repo, path));
    assert.equal(bytes.includes(13), false, "reference artifact must retain LF bytes");
    const entry = catalogue.entries.find((candidate) => candidate.reference_case_path === path);
    assert.ok(entry, "reference artifact must be present in the catalogue");
    assert.equal(hash(bytes), entry.reference_case_sha256);
  });
}

test("real no-manifest CLI emits four reference-only cases with deterministic raw stdout", async () => {
  const cli = join(referencesRoot, "run-public-benchmark-harness.mjs");
  const first = spawnSync(process.execPath, [cli], { cwd: repo });
  const second = spawnSync(process.execPath, [cli], { cwd: publicRoot });
  for (const result of [first, second]) {
    assert.equal(result.error, undefined);
    assert.equal(result.status, 0, result.stderr.toString());
    assert.equal(result.stderr.length, 0);
  }
  assert.ok(first.stdout.equals(second.stdout));
  const report = JSON.parse(first.stdout);
  assert.deepEqual(validatePublicBenchmarkHarnessReport(report), { valid: true, errors: [] });
  assert.deepEqual(report.summary, { total_active_cases: 4, reference_only: 4, comparison_generated: 0, comparison_blocked: 0 });
  assert.equal(report.run_manifest, null);
  assert.deepEqual(report.cases.map((c) => c.case_id), expectedIds);
  assert.equal(first.stdout.toString(), JSON.stringify(report, null, 2) + "\n");
  for (const c of report.cases) {
    exactKeys(c, ["case_id", "reference_case_path", "reference_case_sha256", "benchmark_state", "comparison_status"]);
    assert.equal(c.benchmark_state, "reference_only");
    assert.equal(c.comparison_status, "missing_detonex");
  }
  // The harness is a reader; both NASA files retain their original exact bytes.
  for (const seed of cases) assert.deepEqual(await readFile(join(repo, seed.path)), seed.bytes);
});
