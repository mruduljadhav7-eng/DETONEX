import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtemp, readFile, realpath, rm, writeFile } from "node:fs/promises";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

import { validateReferenceCase } from "../validate-reference-case.mjs";
import {
  isPublicReferenceCasePath,
  validateBenchmarkCatalogue,
} from "../validate-benchmark-catalogue.mjs";
import { readPublicReferenceCase } from "../read-public-reference-case.mjs";

const publicRoot = fileURLToPath(new URL("./", import.meta.url));
const referencesRoot = fileURLToPath(new URL("../", import.meta.url));
const repositoryRoot = fileURLToPath(new URL("../../../", import.meta.url));
const generator = join(referencesRoot, "generate-benchmark-catalogue.mjs");
const checker = join(referencesRoot, "check-benchmark-catalogue.mjs");
const cataloguePath = join(publicRoot, "benchmark-catalogue.json");
const propertyIds = ["molecular_weight", "specific_heat_cp", "entropy"];

// These literals are the supplied public reference values, never acceptance
// targets for a solver. No DETONEX result or scientific calculation is used.
const seeds = [
  { filename: "nist-n2-300k.json", caseId: "nist-srd69-n2-gas-300k",
    temperature: 300, values: [28.0134, 29.12, 191.8],
    valueTokens: ["300", "1", "28.0134", "29.12", "191.8"] },
  { filename: "nist-n2-1000k.json", caseId: "nist-srd69-n2-gas-1000k",
    temperature: 1000, values: [28.0134, 32.69, 228.2],
    valueTokens: ["1000", "1", "28.0134", "32.69", "228.2"] },
];
const casePaths = [
  ...seeds.map((seed) => "validation/references/public/" + seed.filename),
  "validation/references/public/nasa-cea-rp1311-example1-h2-air-eqr1-1atm-2000k.json",
  "validation/references/public/nasa-cea-rp1311-example1-h2-air-eqr1-1atm-3000k.json",
];

async function loadCase(seed) {
  const bytes = await readFile(join(publicRoot, seed.filename));
  return { bytes, value: JSON.parse(bytes.toString("utf8")) };
}

async function loadCatalogue() {
  return JSON.parse(await readFile(cataloguePath, "utf8"));
}

function digest(bytes) {
  return createHash("sha256").update(bytes).digest("hex");
}

function run(cli, args) {
  const result = spawnSync(process.execPath, [cli, ...args], {
    encoding: "utf8", cwd: repositoryRoot,
  });
  assert.equal(result.error, undefined);
  return result;
}

function success(result) {
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stderr, "");
}

for (const seed of seeds) {
  test(seed.filename + " parses with the expected case identity", async () => {
    const { value } = await loadCase(seed);
    assert.equal(value.schema_version, "1.0.0");
    assert.equal(value.case_id, seed.caseId);
  });

  test(seed.filename + " passes the existing reference-case validator", async () => {
    const { value } = await loadCase(seed);
    assert.deepEqual(validateReferenceCase(value), { valid: true, errors: [] });
  });

  test(seed.filename + " remains a public reference-only seed", async () => {
    const { value } = await loadCase(seed);
    assert.equal(value.data_sensitivity, "public");
    assert.equal(value.comparison_status, "missing_detonex");
    assert.match(value.comparison_notes, /Public benign reference seed/);
    assert.match(value.comparison_notes, /transcribed from the cited public NIST table/);
    assert.match(value.comparison_notes, /source information supplied for checkpoint 45C/);
    assert.match(value.comparison_notes, /No DETONEX output has been compared yet/);
    assert.match(value.comparison_notes, /NOT evidence of DETONEX accuracy/);
  });

  test(seed.filename + " contains exactly the three canonical reference properties", async () => {
    const { value } = await loadCase(seed);
    assert.deepEqual(value.reference_outputs.map((output) => output.property).sort(), [...propertyIds].sort());
  });

  test(seed.filename + " preserves supplied conditions without inferred density", async () => {
    const { value } = await loadCase(seed);
    assert.deepEqual(value.conditions, {
      initial_temperature: { value: seed.temperature, unit: "K" },
      initial_pressure: { value: 1, unit: "bar" },
      density: { value: null, unit: null, basis: "not_applicable" },
    });
  });

  test(seed.filename + " preserves the supplied values, units, and printed precision", async () => {
    const { value, bytes } = await loadCase(seed);
    for (const [index, property] of propertyIds.entries()) {
      const output = value.reference_outputs.find((entry) => entry.property === property);
      assert.equal(output.value, seed.values[index]);
      assert.equal(output.unit, index === 0 ? "g/mol" : "J/mol*K");
      assert.ok(output.unit.trim().length > 0);
    }
    // Compare numeric value tokens too: parsing alone would hide added trailing
    // zeros or extra digits that round to the same JavaScript number.
    const tokens = [...bytes.toString("utf8").matchAll(
      /"value"\s*:\s*(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)(?=\s*[,}])/g,
    )].map((match) => match[1]);
    assert.deepEqual(tokens.sort(), [...seed.valueTokens].sort());
  });

  test(seed.filename + " identifies the supplied source without inventing a URL", async () => {
    const { value } = await loadCase(seed);
    assert.deepEqual(value.source, {
      name: "NIST Chemistry WebBook, SRD 69",
      version: "SRD 69",
      source_case_id: "N2 gas standard-state table row at " + seed.temperature + " K",
      citation: "NIST Chemistry WebBook, Standard Reference Database 69; Nitrogen (molecular nitrogen, N2; CAS Registry Number 7727-37-9). Chase, M.W., Jr., NIST-JANAF Thermochemical Tables, Fourth Edition, J. Phys. Chem. Ref. Data, Monograph 9, 1998.",
      url: null,
      accessed_on: "2026-09-23",
    });
  });

  test(seed.filename + " keeps explicit conventions and reference states", async () => {
    const { value } = await loadCase(seed);
    assert.deepEqual(value.comparison_context, {
      case_revision: seed.caseId,
      thermochemical_dataset: "NIST Chemistry WebBook SRD 69 / Chase 1998",
      model_or_eos: "standard-state gas thermochemistry table",
      sign_convention: "not_applicable",
      reference_state: "gas standard state, 1 bar",
    });
    for (const output of value.reference_outputs) {
      assert.equal(output.sign_convention, "not_applicable");
      assert.equal(output.reference_state, output.property === "molecular_weight"
        ? "molecular nitrogen (N2); molecular-weight entry"
        : "gas standard state, 1 bar; " + seed.temperature + " K");
    }
  });

  test(seed.filename + " retains fixed capture provenance and null run/artifact claims", async () => {
    const { value } = await loadCase(seed);
    assert.deepEqual(value.provenance, {
      recorded_at: "2026-09-23T00:00:00Z",
      detonex_commit: null,
      input_hash: null,
      reference_artifact_sha256: null,
    });
  });

  test(seed.filename + " has no result, acceptance, formulation, or restricted-data additions", async () => {
    const { value } = await loadCase(seed);
    // Exact seed field sets complement the existing validator without
    // reimplementing it. They prevent unrelated payloads in these two artifacts.
    assert.deepEqual(Object.keys(value).sort(), [
      "schema_version", "case_id", "data_sensitivity", "source", "conditions",
      "comparison_context", "reference_outputs", "comparison_status", "comparison_notes", "provenance",
    ].sort());
    for (const output of value.reference_outputs) {
      assert.deepEqual(Object.keys(output).sort(), [
        "property", "value", "unit", "sign_convention", "reference_state",
      ].sort());
    }
    function inspect(entry) {
      if (Array.isArray(entry)) entry.forEach(inspect);
      else if (entry !== null && typeof entry === "object") {
        for (const [key, child] of Object.entries(entry)) {
          assert.doesNotMatch(key, /tolerance|threshold|acceptance|target|accuracy|uncertainty|detonex_output|detonex_result|recorded_output|difference|formulation|composition|ingredient|propellant|explosive|energetic/i);
          inspect(child);
        }
      } else if (typeof entry === "string") {
        assert.doesNotMatch(entry, /restricted_external|propellant|explosive|energetic|formulation|recipe/i);
      }
    }
    inspect(value);
  });
}

test("all three reference property IDs already exist in parameter coverage", async () => {
  const coverage = JSON.parse(await readFile(join(referencesRoot, "parameter-coverage.json"), "utf8"));
  for (const property of propertyIds) {
    assert.equal(coverage.parameters.filter((parameter) => parameter.parameter_id === property).length, 1);
  }
});

test("real public catalogue passes the existing catalogue validator", async () => {
  const catalogue = await loadCatalogue();
  assert.deepEqual(validateBenchmarkCatalogue(catalogue), { valid: true, errors: [] });
  assert.equal(catalogue.schema_version, "1.0.0");
  assert.equal(catalogue.catalogue_scope, "public_non_sensitive");
});

test("catalogue contains exactly the four expected active cases in generator order", async () => {
  const catalogue = await loadCatalogue();
  assert.equal(catalogue.entries.length, 4);
  assert.deepEqual(catalogue.entries.map((entry) => entry.case_id), [
    "nasa-cea-rp1311-example1-h2-air-eqr1-1atm-2000k",
    "nasa-cea-rp1311-example1-h2-air-eqr1-1atm-3000k",
    "nist-srd69-n2-gas-1000k", "nist-srd69-n2-gas-300k",
  ]);
  assert.ok(catalogue.entries.every((entry) => entry.status === "active"));
  for (const seed of seeds) {
    const entry = catalogue.entries.find((item) => item.case_id === seed.caseId);
    assert.equal(entry.reference_case_path, "validation/references/public/" + seed.filename);
  }
});

test("catalogue hashes match exact case bytes independently of internal provenance", async () => {
  const catalogue = await loadCatalogue();
  for (const entry of catalogue.entries) {
    const bytes = await readFile(join(repositoryRoot, ...entry.reference_case_path.split("/")));
    assert.equal(entry.reference_case_sha256, digest(bytes));
    const { referenceCase, sha256 } = await readPublicReferenceCase(
      entry.reference_case_path, entry.reference_case_sha256,
    );
    assert.equal(referenceCase.case_id, entry.case_id);
    assert.equal(referenceCase.provenance.reference_artifact_sha256, null);
    assert.equal(sha256, entry.reference_case_sha256);
  }
});

test("catalogue paths remain within the public directory including resolved paths", async () => {
  const catalogue = await loadCatalogue();
  const realPublic = await realpath(publicRoot);
  for (const entry of catalogue.entries) {
    assert.equal(isPublicReferenceCasePath(entry.reference_case_path), true);
    const resolved = await realpath(join(repositoryRoot, ...entry.reference_case_path.split("/")));
    const local = relative(realPublic, resolved);
    assert.ok(local !== "" && local !== ".." && !local.startsWith(".." + sep) && !isAbsolute(local));
  }
});

test("existing catalogue checker accepts the real public catalogue", () => {
  const result = run(checker, [cataloguePath]);
  success(result);
  assert.equal(result.stdout, "OK: benchmark catalogue (4 entries checked)\n");
});

test("existing generator reproduces the catalogue regardless of input order", async () => {
  const expected = await loadCatalogue();
  for (const paths of [casePaths, [...casePaths].reverse()]) {
    const result = run(generator, paths);
    success(result);
    assert.deepEqual(JSON.parse(result.stdout), expected);
  }
});

test("one whitespace-byte change in a temporary copy fails exact-byte checking", async () => {
  const directory = await mkdtemp(join(publicRoot, ".public-benchmark-seed-test-"));
  const copiedPath = join(directory, "case.json");
  const temporaryCataloguePath = join(directory, "catalogue.json");
  try {
    const { bytes, value } = await loadCase(seeds[0]);
    const committedCatalogue = await loadCatalogue();
    const entry = committedCatalogue.entries.find((item) => item.case_id === value.case_id);
    const relativeCopy = relative(repositoryRoot, copiedPath).split(sep).join("/");
    const temporaryCatalogue = {
      ...committedCatalogue,
      entries: [{ ...entry, reference_case_path: relativeCopy }],
    };
    await writeFile(copiedPath, bytes);
    await writeFile(temporaryCataloguePath, JSON.stringify(temporaryCatalogue));
    // Establish success with identical copied bytes before exercising failure.
    success(run(checker, [temporaryCataloguePath]));

    const changedBytes = Buffer.from(bytes);
    const whitespaceIndex = changedBytes.indexOf(0x20);
    assert.ok(whitespaceIndex >= 0);
    changedBytes[whitespaceIndex] = 0x09;
    assert.equal(changedBytes.length, bytes.length);
    assert.equal([...bytes].filter((byte, index) => byte !== changedBytes[index]).length, 1);
    assert.deepEqual(JSON.parse(changedBytes.toString("utf8")), value);
    assert.equal(validateReferenceCase(JSON.parse(changedBytes.toString("utf8"))).valid, true);
    assert.notEqual(digest(changedBytes), entry.reference_case_sha256);
    await writeFile(copiedPath, changedBytes);

    await assert.rejects(
      readPublicReferenceCase(relativeCopy, entry.reference_case_sha256), /SHA-256 mismatch/,
    );
    const result = run(checker, [temporaryCataloguePath]);
    assert.equal(result.status, 1);
    assert.equal(result.stdout, "");
    assert.match(result.stderr, /SHA-256 mismatch/);
    // Only the temporary copy was changed.
    assert.deepEqual(await readFile(join(publicRoot, seeds[0].filename)), bytes);
  } finally {
    const cleanupTarget = resolve(directory);
    assert.equal(dirname(cleanupTarget), resolve(publicRoot));
    assert.ok(cleanupTarget.startsWith(join(resolve(publicRoot), ".public-benchmark-seed-test-")));
    await rm(cleanupTarget, { recursive: true, force: true });
  }
});
