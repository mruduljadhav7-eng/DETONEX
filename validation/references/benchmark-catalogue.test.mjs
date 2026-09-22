import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtemp, readFile, rm, symlink, unlink, writeFile } from "node:fs/promises";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

import {
  isPublicReferenceCasePath,
  validateBenchmarkCatalogue,
} from "./validate-benchmark-catalogue.mjs";
import { validateReferenceCase } from "./validate-reference-case.mjs";

const referencesRoot = fileURLToPath(new URL("./", import.meta.url));
const repositoryRoot = fileURLToPath(new URL("../../", import.meta.url));
const publicRoot = join(referencesRoot, "public");
const generator = join(referencesRoot, "generate-benchmark-catalogue.mjs");
const checker = join(referencesRoot, "check-benchmark-catalogue.mjs");

function catalogue() {
  return {
    schema_version: "1.0.0",
    catalogue_scope: "public_non_sensitive",
    entries: [{
      case_id: "synthetic-alpha",
      reference_case_path: "validation/references/public/example.json",
      reference_case_sha256: "a".repeat(64),
      status: "active",
    }],
  };
}

function syntheticCase(caseId = "synthetic-alpha") {
  return {
    schema_version: "1.0.0",
    case_id: caseId,
    data_sensitivity: "public",
    source: {
      name: "Synthetic catalogue fixture",
      version: null,
      source_case_id: null,
      citation: "Benign synthetic test only",
      url: null,
      accessed_on: null,
    },
    conditions: {
      initial_temperature: { value: null, unit: null },
      initial_pressure: { value: null, unit: null },
      density: { value: null, unit: null, basis: "unknown" },
    },
    comparison_context: {
      case_revision: null,
      thermochemical_dataset: null,
      model_or_eos: null,
      sign_convention: null,
      reference_state: null,
    },
    reference_outputs: [{
      property: "example_metric",
      value: 1,
      unit: "example-unit",
      sign_convention: null,
      reference_state: null,
    }],
    comparison_status: "insufficient_metadata",
    provenance: {
      recorded_at: "2026-09-22T00:00:00Z",
      detonex_commit: null,
      input_hash: null,
      reference_artifact_sha256: "0".repeat(64),
    },
  };
}

function digest(bytes) {
  return createHash("sha256").update(bytes).digest("hex");
}

function assertInvalid(value, diagnostic) {
  const result = validateBenchmarkCatalogue(value);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((error) => error.includes(diagnostic)), result.errors);
}

test("catalogue schema parses and has a strict versioned identity-only contract", async () => {
  const schema = JSON.parse(await readFile(
    new URL("./schema/benchmark-catalogue.schema.json", import.meta.url), "utf8",
  ));
  assert.equal(schema.$schema, "https://json-schema.org/draft/2020-12/schema");
  assert.equal(schema.properties.schema_version.const, "1.0.0");
  assert.equal(schema.properties.catalogue_scope.const, "public_non_sensitive");
  assert.equal(schema.additionalProperties, false);
  assert.equal(schema.$defs.entry.additionalProperties, false);
  assert.deepEqual(schema.$defs.entry.required, [
    "case_id", "reference_case_path", "reference_case_sha256", "status",
  ]);
  assert.equal(schema.$defs.entry.properties.reference_case_sha256.maxLength, 64);
  const schemaPathPattern = new RegExp(schema.$defs.entry.properties.reference_case_path.pattern);
  for (const path of [
    catalogue().entries[0].reference_case_path,
    "validation/references/public/nested/case with spaces.json",
    ...unsafePaths,
  ]) {
    assert.equal(schemaPathPattern.test(path), isPublicReferenceCasePath(path));
  }
});

test("empty structural template is valid", async () => {
  const template = JSON.parse(await readFile(
    new URL("./public/benchmark-catalogue.template.json", import.meta.url), "utf8",
  ));
  assert.deepEqual(template, {
    schema_version: "1.0.0", catalogue_scope: "public_non_sensitive", entries: [],
  });
  assert.deepEqual(validateBenchmarkCatalogue(template), { valid: true, errors: [] });
});

test("valid active and retired entries pass", () => {
  for (const status of ["active", "retired"]) {
    const value = catalogue();
    value.entries[0].status = status;
    assert.deepEqual(validateBenchmarkCatalogue(value), { valid: true, errors: [] });
  }
});

test("non-object catalogues are rejected", () => {
  for (const value of [null, undefined, [], 1, "catalogue"]) {
    assertInvalid(value, "catalogue must be an object");
  }
});

test("all required catalogue and entry fields are enforced", () => {
  for (const key of ["schema_version", "catalogue_scope", "entries"]) {
    const value = catalogue();
    delete value[key];
    assertInvalid(value, key);
  }
  for (const key of Object.keys(catalogue().entries[0])) {
    const value = catalogue();
    delete value.entries[0][key];
    assertInvalid(value, key);
  }
});

test("wrong schema version is rejected", () => {
  assertInvalid({ ...catalogue(), schema_version: "2.0.0" }, "schema_version");
});

test("wrong catalogue scope is rejected", () => {
  assertInvalid({ ...catalogue(), catalogue_scope: "restricted_external" }, "catalogue_scope");
});

test("unexpected fields including scientific values are rejected", () => {
  assertInvalid({ ...catalogue(), threshold: 1 }, "threshold is not allowed");
  const value = catalogue();
  value.entries[0].example_metric = 1;
  assertInvalid(value, "example_metric is not allowed");
});

test("malformed entries and non-array entries are rejected", () => {
  for (const entries of [null, {}, "entries"]) {
    assertInvalid({ ...catalogue(), entries }, "entries must be an array");
  }
  for (const entry of [null, [], 1, "entry"]) {
    assertInvalid({ ...catalogue(), entries: [entry] }, "entries[0] must be an object");
  }
});

test("empty and non-string case IDs are rejected", () => {
  for (const case_id of ["", " \t\n", null, 1]) {
    const value = catalogue();
    value.entries[0].case_id = case_id;
    assertInvalid(value, "case_id");
  }
});

test("duplicate case IDs are rejected even across different paths and statuses", () => {
  const value = catalogue();
  value.entries.push({
    ...value.entries[0],
    reference_case_path: "validation/references/public/another.json",
    status: "retired",
  });
  assertInvalid(value, "duplicates");
});

test("invalid status is rejected", () => {
  const value = catalogue();
  value.entries[0].status = "accepted";
  assertInvalid(value, "status");
});

for (const [name, hash] of [
  ["short", "a".repeat(63)], ["long", "a".repeat(65)],
  ["uppercase", "A".repeat(64)], ["non-hex", "g".repeat(64)],
  ["trailing newline", "a".repeat(64) + "\n"], ["non-string", null],
]) {
  test(`${name} SHA-256 is rejected`, () => {
    const value = catalogue();
    value.entries[0].reference_case_sha256 = hash;
    assertInvalid(value, "reference_case_sha256");
  });
}

const unsafePaths = [
  "validation/references/public/a\u2028..b.json",
  "validation/references/public/a\u2029b:stream",
  "/validation/references/public/example.json",
  "C:/validation/references/public/example.json",
  "//server/share/example.json",
  "validation/references/public/../restricted/example.json",
  "validation/references/public/example..json",
  "validation\\references\\public\\example.json",
  "https://example.test/example.json",
  "file:///validation/references/public/example.json",
  "validation/references/restricted/example.json",
  "validation/references/public-other/example.json",
  "validation/references/public/",
  "validation/references/public//example.json",
  "validation/references/public/./example.json",
  "validation/references/public/subdir. /example.json",
  "validation/references/public/example.json:stream",
  "validation/references/public/example.json\n",
];

for (const path of unsafePaths) {
  test(`unsafe path rejected: ${JSON.stringify(path)}`, () => {
    const value = catalogue();
    value.entries[0].reference_case_path = path;
    assertInvalid(value, "reference_case_path");
  });
}

function run(cli, args, cwd = repositoryRoot) {
  return spawnSync(process.execPath, [cli, ...args], { encoding: "utf8", cwd });
}

function success(result) {
  assert.equal(result.error, undefined);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stderr, "");
}

function failure(result, diagnostic) {
  assert.equal(result.error, undefined);
  assert.equal(result.status, 1);
  assert.equal(result.stdout, "");
  assert.ok(result.stderr.includes(diagnostic), result.stderr);
}

async function withCases(callback) {
  const directory = await mkdtemp(join(publicRoot, ".catalogue-test-"));
  const alpha = join(directory, "case alpha.json");
  const beta = join(directory, "case beta.json");
  const alphaBytes = Buffer.from(JSON.stringify(syntheticCase(), null, 2) + "\r\n");
  const betaBytes = Buffer.from(JSON.stringify(syntheticCase("synthetic-beta")) + "\n");
  const repoPath = (path) => relative(repositoryRoot, path).split(sep).join("/");
  try {
    await writeFile(alpha, alphaBytes);
    await writeFile(beta, betaBytes);
    await callback({
      directory, alpha, beta, alphaBytes, betaBytes, repoPath,
      paths: [repoPath(alpha), repoPath(beta)],
      cataloguePath: join(directory, "catalogue.json"),
    });
  } finally {
    const localPath = relative(publicRoot, directory);
    assert.ok(localPath.startsWith(".catalogue-test-") && !localPath.includes(sep));
    await rm(directory, { recursive: true, force: true });
  }
}

function generated(paths, cwd) {
  const result = run(generator, paths, cwd);
  success(result);
  const value = JSON.parse(result.stdout);
  assert.deepEqual(validateBenchmarkCatalogue(value), { valid: true, errors: [] });
  assert.equal(result.stdout, `${JSON.stringify(value, null, 2)}\n`);
  return value;
}

test("generator indexes valid synthetic public cases with exact-byte hashes", async () => {
  await withCases(async ({ paths, alphaBytes, betaBytes, alpha, beta }) => {
    assert.equal(validateReferenceCase(JSON.parse(alphaBytes)).valid, true);
    const value = generated(paths);
    assert.deepEqual(value.entries, [
      { case_id: "synthetic-alpha", reference_case_path: paths[0],
        reference_case_sha256: digest(alphaBytes), status: "active" },
      { case_id: "synthetic-beta", reference_case_path: paths[1],
        reference_case_sha256: digest(betaBytes), status: "active" },
    ]);
    assert.notEqual(value.entries[0].reference_case_sha256, "0".repeat(64));
    assert.deepEqual(await readFile(alpha), alphaBytes);
    assert.deepEqual(await readFile(beta), betaBytes);
  });
});

test("JSON whitespace changes identity without changing parsed reference content", async () => {
  await withCases(async ({ paths, alpha, alphaBytes }) => {
    const before = generated([paths[0]]);
    const changed = Buffer.concat([alphaBytes, Buffer.from(" \r\n")]);
    await writeFile(alpha, changed);
    const after = generated([paths[0]]);
    assert.deepEqual(JSON.parse(changed), JSON.parse(alphaBytes));
    assert.equal(after.entries[0].reference_case_sha256, digest(changed));
    assert.notEqual(before.entries[0].reference_case_sha256, after.entries[0].reference_case_sha256);
  });
});

test("generator sorts by case ID independently of argument order and working directory", async () => {
  await withCases(async ({ paths, directory }) => {
    assert.deepEqual(generated([...paths].reverse(), directory), generated(paths));
  });
});

test("generator rejects duplicate case IDs before stdout", async () => {
  await withCases(async ({ paths, beta, alphaBytes }) => {
    await writeFile(beta, alphaBytes);
    failure(run(generator, paths), "case_id duplicates");
    failure(run(generator, [paths[0], paths[0]]), "case_id duplicates");
  });
});

test("generator invokes the existing validator and rejects malformed reference metadata", async () => {
  await withCases(async ({ paths, alpha }) => {
    const invalid = syntheticCase();
    invalid.source.citation = "";
    assert.equal(validateReferenceCase(invalid).valid, false);
    await writeFile(alpha, JSON.stringify(invalid));
    failure(run(generator, paths), "source.citation must be a non-empty string");
  });
});

test("generator rejects synthetic restricted_external metadata even when structurally valid", async () => {
  await withCases(async ({ paths, alpha }) => {
    const restricted = { ...syntheticCase(), data_sensitivity: "restricted_external" };
    assert.equal(validateReferenceCase(restricted).valid, true);
    await writeFile(alpha, JSON.stringify(restricted));
    failure(run(generator, paths), 'data_sensitivity "public"');
  });
});

test("generator rejects malformed JSON without partial output", async () => {
  await withCases(async ({ paths, beta }) => {
    await writeFile(beta, "{ invalid json");
    failure(run(generator, paths), "Unable to parse reference case JSON");
  });
});

test("generator rejects missing files and directories", async () => {
  await withCases(async ({ directory, repoPath }) => {
    failure(run(generator, [repoPath(join(directory, "missing.json"))]), "ENOENT");
    failure(run(generator, [repoPath(directory)]), "regular file");
  });
});

test("generator rejects every unsafe path before reading", () => {
  for (const path of unsafePaths) {
    failure(run(generator, [path]), "Unsafe reference-case path");
  }
});

test("both CLIs report usage with no stdout for missing arguments", () => {
  for (const cli of [generator, checker]) {
    const result = run(cli, []);
    assert.equal(result.status, 2);
    assert.equal(result.stdout, "");
    assert.match(result.stderr, /Usage:/);
  }
  assert.equal(run(checker, ["one", "two"]).status, 2);
});

test("checker accepts generated catalogues, including retired entries", async () => {
  await withCases(async ({ paths, cataloguePath, directory }) => {
    const value = generated(paths);
    value.entries[0].status = "retired";
    await writeFile(cataloguePath, JSON.stringify(value));
    const result = run(checker, ["catalogue.json"], directory);
    success(result);
    assert.equal(result.stdout, "OK: benchmark catalogue (2 entries checked)\n");
  });
});

test("checker labels the empty template without claiming benchmark validation", () => {
  const result = run(checker, [join(publicRoot, "benchmark-catalogue.template.json")]);
  success(result);
  assert.equal(result.stdout, "OK: empty structural catalogue template (no benchmarks validated)\n");
});

test("checker detects whitespace-only byte changes as hash mismatches", async () => {
  await withCases(async ({ paths, cataloguePath, alpha, alphaBytes }) => {
    await writeFile(cataloguePath, JSON.stringify(generated(paths)));
    await writeFile(alpha, Buffer.concat([alphaBytes, Buffer.from("\n")]));
    failure(run(checker, [cataloguePath]), "SHA-256 mismatch");
  });
});

test("checker rejects missing referenced files", async () => {
  await withCases(async ({ paths, cataloguePath }) => {
    const value = generated(paths);
    value.entries[0].reference_case_path += ".missing";
    await writeFile(cataloguePath, JSON.stringify(value));
    failure(run(checker, [cataloguePath]), "ENOENT");
  });
});

test("checker rejects catalogue and reference case ID mismatches", async () => {
  await withCases(async ({ paths, cataloguePath }) => {
    const value = generated(paths);
    value.entries[0].case_id = "other-synthetic-case";
    await writeFile(cataloguePath, JSON.stringify(value));
    failure(run(checker, [cataloguePath]), "case_id mismatch");
  });
});

for (const [name, contents, diagnostic] of [
  ["invalid reference case", JSON.stringify({}), "Reference case failed validation"],
  ["malformed reference JSON", "{ invalid json", "Unable to parse reference case JSON"],
  ["restricted_external reference", JSON.stringify({
    ...syntheticCase(), data_sensitivity: "restricted_external",
  }), 'data_sensitivity "public"'],
]) {
  test(`checker rejects ${name} even with a matching exact-byte hash`, async () => {
    await withCases(async ({ paths, cataloguePath, alpha }) => {
      const value = generated(paths);
      const bytes = Buffer.from(contents);
      await writeFile(alpha, bytes);
      value.entries[0].reference_case_sha256 = digest(bytes);
      await writeFile(cataloguePath, JSON.stringify(value));
      failure(run(checker, [cataloguePath]), diagnostic);
    });
  });
}

test("checker rejects unsafe paths through catalogue validation", async () => {
  await withCases(async ({ cataloguePath }) => {
    for (const path of unsafePaths) {
      const value = catalogue();
      value.entries[0].reference_case_path = path;
      await writeFile(cataloguePath, JSON.stringify(value));
      failure(run(checker, [cataloguePath]), "reference_case_path");
    }
  });
});

test("checker rejects unreadable, malformed, and structurally invalid catalogues", async () => {
  await withCases(async ({ cataloguePath }) => {
    failure(run(checker, [cataloguePath + ".missing"]), "Unable to read or parse catalogue");
    await writeFile(cataloguePath, "{ invalid json");
    failure(run(checker, [cataloguePath]), "Unable to read or parse catalogue");
    await writeFile(cataloguePath, JSON.stringify({}));
    failure(run(checker, [cataloguePath]), "Benchmark catalogue failed validation");
  });
});

test("generator and checker reject a public junction or symlink escaping the public directory", async () => {
  await withCases(async ({ directory, repoPath, cataloguePath }) => {
    const link = join(directory, "outside");
    // Link to existing documentation outside public; no restricted data is used.
    await symlink(referencesRoot, link, process.platform === "win32" ? "junction" : "dir");
    try {
      const path = repoPath(join(link, "README.md"));
      assert.equal(isPublicReferenceCasePath(path), true);
      failure(run(generator, [path]), "resolves outside validation/references/public/");
      const value = catalogue();
      value.entries[0].reference_case_path = path;
      await writeFile(cataloguePath, JSON.stringify(value));
      failure(run(checker, [cataloguePath]), "resolves outside validation/references/public/");
    } finally {
      await unlink(link);
    }
  });
});
