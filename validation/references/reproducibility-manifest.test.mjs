import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

import {
  validateReproducibilityManifest,
} from "./validate-reproducibility-manifest.mjs";
import {
  compareReproducibilityManifests,
} from "./compare-reproducibility-manifests.mjs";
import {
  emitReproducibilityManifest,
} from "./emit-reproducibility-manifest.mjs";

const cliPath = fileURLToPath(
  new URL("./generate-reproducibility-manifest.mjs", import.meta.url),
);

function validManifest() {
  return {
    schema_version: "1.0.0",
    case_id: "synthetic-case",
    provenance: {
      detonex_commit: "b".repeat(40),
      declared_input_hash: "declared:synthetic-input-v1",
    },
    artifacts: {
      reference_case_sha256: "1".repeat(64),
      recorded_output_sha256: "2".repeat(64),
      input_snapshot_sha256: "3".repeat(64),
    },
  };
}

function referenceCase() {
  return {
    schema_version: "1.0.0",
    case_id: "synthetic-case",
    data_sensitivity: "public",
    source: {
      name: "Synthetic source",
      version: null,
      source_case_id: null,
      citation: "Synthetic test only",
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
    reference_outputs: [],
    comparison_status: "insufficient_metadata",
    provenance: {
      recorded_at: "2026-09-22T00:00:00Z",
      detonex_commit: "a".repeat(40),
      input_hash: "declared:synthetic-reference-input",
      reference_artifact_sha256: "0".repeat(64),
    },
  };
}

function recordedOutput() {
  return {
    schema_version: "1.0.0",
    detonex_outputs: [{
      property: "example_metric",
      value: 1,
      unit: "example-unit",
      sign_convention: null,
      reference_state: null,
    }],
    input_equivalence: {
      initial_temperature: null,
      initial_pressure: null,
      density: null,
      density_basis: null,
      case_revision: null,
      thermochemical_dataset: null,
      model_or_eos: null,
    },
    provenance: {
      recorded_at: "2026-09-22T00:00:00Z",
      detonex_commit: "b".repeat(40),
      input_hash: "declared:synthetic-input-v1",
    },
  };
}

function parentAndKey(object, path) {
  const parts = path.split(".");
  const key = parts.pop();
  const parent = parts.reduce((value, part) => value[part], object);
  return [parent, key];
}

function setField(object, path, value) {
  const [parent, key] = parentAndKey(object, path);
  parent[key] = value;
}

function assertInvalid(manifest, path) {
  const result = validateReproducibilityManifest(manifest);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((error) => error.includes(path)), result.errors);
}

test("reproducibility schema parses and defines a strict versioned contract", async () => {
  const schema = JSON.parse(await readFile(
    new URL("./schema/reproducibility-manifest.schema.json", import.meta.url),
    "utf8",
  ));
  assert.equal(schema.$schema, "https://json-schema.org/draft/2020-12/schema");
  assert.equal(schema.properties.schema_version.const, "1.0.0");
  for (const object of [
    schema, schema.properties.provenance, schema.properties.artifacts,
  ]) {
    assert.equal(object.additionalProperties, false);
    assert.deepEqual(object.required, Object.keys(object.properties));
  }
  assert.equal(schema.$defs.sha256.minLength, 64);
  assert.equal(schema.$defs.sha256.maxLength, 64);
  assert.equal(schema.$defs.sha256.pattern, "^[0-9a-f]{64}$");
  assert.equal(schema.properties.provenance.properties.detonex_commit.maxLength, 40);
});

test("valid synthetic manifest accepts an opaque declared input hash", () => {
  assert.deepEqual(
    validateReproducibilityManifest(validManifest()),
    { valid: true, errors: [] },
  );
});

test("non-object manifests are rejected", () => {
  for (const value of [null, undefined, [], "manifest", 1, true]) {
    assertInvalid(value, "manifest must be an object");
  }
});

test("all required manifest fields are enforced", () => {
  for (const path of [
    "schema_version", "case_id", "provenance", "artifacts",
    "provenance.detonex_commit", "provenance.declared_input_hash",
    "artifacts.reference_case_sha256", "artifacts.recorded_output_sha256",
    "artifacts.input_snapshot_sha256",
  ]) {
    const manifest = validManifest();
    const [parent, key] = parentAndKey(manifest, path);
    delete parent[key];
    assertInvalid(manifest, path);
  }
});

test("nested provenance and artifacts must be objects", () => {
  for (const field of ["provenance", "artifacts"]) {
    for (const value of [null, [], 1, "invalid"]) {
      const manifest = validManifest();
      manifest[field] = value;
      assertInvalid(manifest, field);
    }
  }
});

test("unexpected fields are rejected at every object level", () => {
  for (const path of ["extra", "provenance.extra", "artifacts.extra"]) {
    const manifest = validManifest();
    setField(manifest, path, true);
    assertInvalid(manifest, path);
  }
});

test("invalid schema versions are rejected", () => {
  for (const version of ["2.0.0", "", null, 1]) {
    const manifest = validManifest();
    manifest.schema_version = version;
    assertInvalid(manifest, "schema_version");
  }
});

test("commit requires exactly 40 lowercase hex characters", () => {
  for (const value of [
    "A".repeat(40), "g".repeat(40), "a".repeat(39), "a".repeat(41),
    "a".repeat(40) + "\n", null, 123,
  ]) {
    const manifest = validManifest();
    manifest.provenance.detonex_commit = value;
    assertInvalid(manifest, "provenance.detonex_commit");
  }
});

test("every artifact digest requires exactly 64 lowercase hex characters", () => {
  for (const field of Object.keys(validManifest().artifacts)) {
    for (const value of [
      "A".repeat(64), "g".repeat(64), "a".repeat(63), "a".repeat(65),
      "a".repeat(64) + "\n", "", null, 123,
    ]) {
      const manifest = validManifest();
      manifest.artifacts[field] = value;
      assertInvalid(manifest, `artifacts.${field}`);
    }
  }
});

test("case ID and declared input hash must be non-empty strings", () => {
  for (const path of ["case_id", "provenance.declared_input_hash"]) {
    for (const value of ["", " \t\n", null, 123]) {
      const manifest = validManifest();
      setField(manifest, path, value);
      assertInvalid(manifest, path);
    }
  }
});

test("equal manifest contents classify identical without mutation", () => {
  const first = validManifest();
  const second = structuredClone(first);
  assert.deepEqual(compareReproducibilityManifests(first, second), {
    status: "identical",
  });
  assert.deepEqual(first, validManifest());
  assert.deepEqual(second, validManifest());
});

// The order below is the public first-mismatch precedence.
const mismatchCases = [
  ["provenance.detonex_commit", "c".repeat(40), "commit_mismatch"],
  ["artifacts.input_snapshot_sha256", "4".repeat(64), "input_snapshot_mismatch"],
  ["artifacts.reference_case_sha256", "5".repeat(64), "reference_artifact_mismatch"],
  ["artifacts.recorded_output_sha256", "6".repeat(64), "recorded_output_mismatch"],
  ["case_id", "other-synthetic-case", "case_id_mismatch"],
  ["provenance.declared_input_hash", "other-declared-hash", "declared_input_hash_mismatch"],
];

for (const [path, value, status] of mismatchCases) {
  test(`changed ${path} classifies ${status}`, () => {
    const first = validManifest();
    const second = structuredClone(first);
    setField(second, path, value);
    assert.deepEqual(compareReproducibilityManifests(first, second), { status });
    assert.deepEqual(compareReproducibilityManifests(second, first), { status });
  });
}

test("multiple mismatches follow deterministic precedence", () => {
  for (let index = 0; index < mismatchCases.length; index += 1) {
    const changed = validManifest();
    for (const [path, value] of mismatchCases.slice(index)) {
      setField(changed, path, value);
    }
    assert.deepEqual(compareReproducibilityManifests(validManifest(), changed), {
      status: mismatchCases[index][2],
    });
  }
});

test("invalid manifests take precedence and never classify identical", () => {
  const badHash = validManifest();
  badHash.artifacts.input_snapshot_sha256 = "not-a-digest";
  const futureVersion = validManifest();
  futureVersion.schema_version = "2.0.0";
  const differentCommit = validManifest();
  differentCommit.provenance.detonex_commit = "c".repeat(40);
  for (const invalid of [null, {}, [], badHash, futureVersion]) {
    for (const [first, second] of [
      [invalid, differentCommit], [differentCommit, invalid], [invalid, invalid],
    ]) {
      assert.deepEqual(compareReproducibilityManifests(first, second), {
        status: "insufficient_or_invalid_manifest",
      });
    }
  }
});

function digest(bytes) {
  return createHash("sha256").update(bytes).digest("hex");
}

async function withArtifacts(callback) {
  const directory = await mkdtemp(join(tmpdir(), "detonex reproducibility "));
  const paths = [
    join(directory, "reference case.json"),
    join(directory, "recorded output.json"),
    join(directory, "input snapshot.bin"),
  ];
  const bytes = [
    Buffer.from(JSON.stringify(referenceCase(), null, 2) + "\r\n"),
    Buffer.from(JSON.stringify(recordedOutput()) + "\n"),
    Buffer.from('{"synthetic_input":"example"}\r\n'),
  ];

  try {
    for (let index = 0; index < paths.length; index += 1) {
      await writeFile(paths[index], bytes[index]);
    }
    return await callback({ paths, bytes });
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

function runCli(paths) {
  // Argument arrays avoid shell-specific quoting, including paths with spaces.
  return spawnSync(process.execPath, [cliPath, ...paths], { encoding: "utf8" });
}

function successfulManifest(result) {
  assert.equal(result.error, undefined);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stderr, "");
  const manifest = JSON.parse(result.stdout);
  assert.deepEqual(validateReproducibilityManifest(manifest), {
    valid: true, errors: [],
  });
  assert.equal(result.stdout, `${JSON.stringify(manifest, null, 2)}\n`);
  return manifest;
}

test("CLI hashes exact file bytes, copies recorded provenance, and preserves inputs", async () => {
  await withArtifacts(async ({ paths, bytes }) => {
    const manifest = successfulManifest(runCli(paths));
    assert.equal(manifest.case_id, referenceCase().case_id);
    assert.deepEqual(manifest.provenance, {
      detonex_commit: recordedOutput().provenance.detonex_commit,
      declared_input_hash: recordedOutput().provenance.input_hash,
    });
    assert.deepEqual(manifest.artifacts, {
      reference_case_sha256: digest(bytes[0]),
      recorded_output_sha256: digest(bytes[1]),
      input_snapshot_sha256: digest(bytes[2]),
    });
    assert.notEqual(
      manifest.artifacts.reference_case_sha256,
      referenceCase().provenance.reference_artifact_sha256,
    );
    assert.notEqual(
      manifest.provenance.declared_input_hash,
      manifest.artifacts.input_snapshot_sha256,
    );
    const repeated = successfulManifest(runCli(paths));
    assert.deepEqual(repeated, manifest);
    assert.deepEqual(compareReproducibilityManifests(manifest, repeated), {
      status: "identical",
    });
    for (let index = 0; index < paths.length; index += 1) {
      assert.deepEqual(await readFile(paths[index]), bytes[index]);
    }
  });
});

for (const [index, field, status] of [
  [0, "reference_case_sha256", "reference_artifact_mismatch"],
  [1, "recorded_output_sha256", "recorded_output_mismatch"],
]) {
  test(`JSON whitespace alone changes ${field}`, async () => {
    await withArtifacts(async ({ paths, bytes }) => {
      const before = successfulManifest(runCli(paths));
      const changedBytes = Buffer.concat([bytes[index], Buffer.from(" \r\n")]);
      await writeFile(paths[index], changedBytes);
      const after = successfulManifest(runCli(paths));
      assert.deepEqual(JSON.parse(changedBytes), JSON.parse(bytes[index]));
      assert.equal(after.artifacts[field], digest(changedBytes));
      assert.notEqual(after.artifacts[field], before.artifacts[field]);
      assert.deepEqual(compareReproducibilityManifests(before, after), { status });
    });
  });
}

test("snapshot hashing is opaque even for non-JSON, invalid UTF-8, and empty bytes", async () => {
  await withArtifacts(async ({ paths }) => {
    const before = successfulManifest(runCli(paths));
    for (const snapshot of [
      Buffer.from([0, 255, 128, 123, 13, 10]), Buffer.alloc(0),
    ]) {
      await writeFile(paths[2], snapshot);
      const after = successfulManifest(runCli(paths));
      assert.equal(after.artifacts.input_snapshot_sha256, digest(snapshot));
      assert.equal(
        after.provenance.declared_input_hash,
        before.provenance.declared_input_hash,
      );
      assert.deepEqual(compareReproducibilityManifests(before, after), {
        status: "input_snapshot_mismatch",
      });
    }
  });
});

test("missing or extra CLI arguments produce usage and no stdout", () => {
  for (const args of [[], ["a"], ["a", "b"], ["a", "b", "c", "d"]]) {
    const result = runCli(args);
    assert.equal(result.status, 2);
    assert.equal(result.stdout, "");
    assert.match(result.stderr, /Usage:/);
  }
});

for (const [index, label] of [[0, "reference case"], [1, "recorded output"]]) {
  test(`malformed ${label} JSON is rejected before stdout`, async () => {
    await withArtifacts(async ({ paths }) => {
      await writeFile(paths[index], "{ invalid JSON");
      const result = runCli(paths);
      assert.equal(result.status, 1);
      assert.equal(result.stdout, "");
      assert.ok(result.stderr.includes(`Unable to parse ${label} JSON`));
    });
  });
}

for (const [index, label] of [
  [0, "reference case"], [1, "recorded output"], [2, "input snapshot"],
]) {
  test(`unreadable ${label} is rejected before stdout`, async () => {
    await withArtifacts(async ({ paths }) => {
      paths[index] += ".missing";
      const result = runCli(paths);
      assert.equal(result.status, 1);
      assert.equal(result.stdout, "");
      assert.ok(result.stderr.includes(`Unable to read ${label}`));
    });
  });
}

for (const [index, value, diagnostic] of [
  [0, {}, "Reference case failed validation"],
  [1, {}, "Recorded output failed validation"],
  [0, { ...referenceCase(), case_id: "" }, "case_id must be a non-empty string"],
  [1, {
    ...recordedOutput(),
    provenance: { ...recordedOutput().provenance, detonex_commit: "invalid" },
  }, "provenance.detonex_commit"],
  [1, {
    ...recordedOutput(),
    provenance: { ...recordedOutput().provenance, input_hash: " " },
  }, "provenance.input_hash"],
]) {
  test(`invalid input blocks manifest: ${diagnostic}`, async () => {
    await withArtifacts(async ({ paths }) => {
      await writeFile(paths[index], JSON.stringify(value));
      const result = runCli(paths);
      assert.equal(result.status, 1);
      assert.equal(result.stdout, "");
      assert.ok(result.stderr.includes(diagnostic), result.stderr);
    });
  });
}

test("output helper emits valid pretty JSON and returns success", () => {
  const manifest = validManifest();
  let stdout = "";
  let stderr = "";

  const exitCode = emitReproducibilityManifest(manifest, {
    stdout: (text) => { stdout += text; },
    stderr: (text) => { stderr += text; },
  });

  assert.equal(exitCode, 0);
  assert.equal(stdout, `${JSON.stringify(manifest, null, 2)}\n`);
  assert.deepEqual(JSON.parse(stdout), manifest);
  assert.equal(validateReproducibilityManifest(JSON.parse(stdout)).valid, true);
  assert.equal(stderr, "");
});

test("output guard blocks malformed manifests and the CLI uses that guard", async () => {
  const manifest = validManifest();
  manifest.provenance.declared_input_hash = " \t\n";
  let stdout = "";
  let stderr = "";

  const exitCode = emitReproducibilityManifest(manifest, {
    stdout: (text) => { stdout += text; },
    stderr: (text) => { stderr += text; },
  });

  assert.equal(exitCode, 1);
  assert.equal(stdout, "");
  assert.match(stderr, /Generated reproducibility manifest failed validation/);
  assert.match(stderr, /provenance\.declared_input_hash must be a non-empty string/);

  await withArtifacts(async ({ paths }) => {
    const helperUrl = new URL("./emit-reproducibility-manifest.mjs", import.meta.url).href;
    const generatorUrl = new URL("./generate-reproducibility-manifest.mjs", import.meta.url).href;
    // A subprocess-only module wrapper corrupts the already-built manifest at
    // the output boundary. The real helper still performs validation/writes.
    // If the CLI bypasses the helper, it emits a valid manifest and this fails.
    const wrapperSource = `
      import { emitReproducibilityManifest as emit } from ${JSON.stringify(helperUrl)};
      export function emitReproducibilityManifest(manifest, ...args) {
        manifest.provenance.declared_input_hash = " ";
        return emit(manifest, ...args);
      }
    `;
    const wrapperUrl = "data:text/javascript," + encodeURIComponent(wrapperSource);
    const runner = `
      import { registerHooks } from "node:module";
      registerHooks({
        resolve(specifier, context, nextResolve) {
          if (
            context.parentURL === ${JSON.stringify(generatorUrl)} &&
            specifier === "./emit-reproducibility-manifest.mjs"
          ) {
            return { url: ${JSON.stringify(wrapperUrl)}, shortCircuit: true };
          }
          return nextResolve(specifier, context);
        },
      });
      process.argv = [
        process.execPath, ${JSON.stringify(cliPath)}, ...process.argv.slice(1),
      ];
      await import(${JSON.stringify(generatorUrl)});
    `;
    const result = spawnSync(
      process.execPath,
      ["--input-type=module", "--eval", runner, ...paths],
      { encoding: "utf8" },
    );

    assert.equal(result.error, undefined);
    assert.equal(result.status, 1);
    assert.equal(result.stdout, "");
    assert.match(result.stderr, /Generated reproducibility manifest failed validation/);
    assert.match(
      result.stderr,
      /provenance\.declared_input_hash must be a non-empty string/,
    );
  });
});
