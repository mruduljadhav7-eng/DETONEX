import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import test from "node:test";

import {
  validateBenignN2ExecutionRecord,
} from "./validate-benign-n2-execution-record.mjs";

const here = fileURLToPath(new URL(".", import.meta.url));
const schemaPath = join(here, "schema", "benign-n2-execution-record.schema.json");
const validatorPath = join(here, "validate-benign-n2-execution-record.mjs");
const revision = "0123456789abcdef0123456789abcdef01234567";

function resultDigest(value) {
  const bytes = Buffer.alloc(8);
  bytes.writeDoubleBE(value);
  return `sha256:${createHash("sha256")
    .update("entropy\0J/mol*K\0", "utf8")
    .update(bytes)
    .digest("hex")}`;
}

function record() {
  const result = { property: "entropy", value: 123.45678901234567, unit: "J/mol*K" };
  return {
    schema_version: "1.0.0",
    input_identity: {
      sha256: `sha256:${"a".repeat(64)}`,
      species: "N2",
      temperature_K: 300,
    },
    helper_identity: {
      property: "entropy",
      quantity_description: "single-species standard-state molar entropy",
      unit: "J/mol*K",
      model: "NASA7",
      provenance_record_id: "n2-nasa7-g8-02",
      implementation_module: "app.services.thermo_nasa7",
      implementation_symbol: "_nasa7_s0_J_mol_K",
      branch_used: "low",
      reference_state_status: "unresolved",
    },
    repository_identity: {
      root: "/workspace",
      branch: "synthetic/benign-recorder",
      revision,
    },
    result_identity: {
      ...result,
      sha256: resultDigest(result.value),
    },
    execution_metadata: {
      executed_at: "2026-09-24T00:00:00.000000Z",
      python_implementation: "CPython",
      python_version: "3.11.0",
      recorder_version: "1.0.0",
    },
    reference_state_metadata: {
      status: "unresolved",
      value: null,
      unit: null,
    },
    comparison_metadata: {
      input_equivalence: null,
      nist_comparison: null,
      nasa_comparison: null,
      accuracy_claim: null,
    },
  };
}

test("execution-record schema is versioned and closed at every object level", async () => {
  const schema = JSON.parse(await readFile(schemaPath, "utf8"));
  assert.equal(schema.$schema, "https://json-schema.org/draft/2020-12/schema");
  assert.equal(schema.properties.schema_version.const, "1.0.0");
  const inspect = (node, path = "$") => {
    if (node.type === "object") {
      assert.equal(node.additionalProperties, false, `${path} must be closed`);
      for (const [name, child] of Object.entries(node.properties ?? {})) inspect(child, `${path}.${name}`);
    }
  };
  inspect(schema);
});

test("complete synthetic execution record is valid", () => {
  const result = validateBenignN2ExecutionRecord(record());
  assert.deepEqual(result, { valid: true, errors: [] });
});

test("top-level non-object and missing documents are rejected", () => {
  for (const invalid of [null, [], "record", {}]) {
    const result = validateBenignN2ExecutionRecord(invalid);
    assert.equal(result.valid, false);
    assert.ok(result.errors.length > 0);
  }
});

test("unknown top-level and nested keys are rejected", () => {
  const extraTop = record();
  extraTop.unreviewed = true;
  assert.match(validateBenignN2ExecutionRecord(extraTop).errors.join("\n"), /unreviewed is not allowed/);

  const extraNested = record();
  extraNested.helper_identity.comment = "not allowed";
  assert.match(validateBenignN2ExecutionRecord(extraNested).errors.join("\n"), /comment is not allowed/);
});

test("input identity enforces exact N2, prefixed digest, and inclusive finite range", () => {
  for (const [field, value] of [
    ["species", "n2"],
    ["species", "O2"],
    ["sha256", "A".repeat(64)],
    ["sha256", "sha256:abc"],
    ["temperature_K", true],
    ["temperature_K", "300"],
    ["temperature_K", 199.99],
    ["temperature_K", 6000.01],
    ["temperature_K", Number.POSITIVE_INFINITY],
    ["temperature_K", Number.NaN],
  ]) {
    const invalid = record();
    invalid.input_identity[field] = value;
    assert.equal(validateBenignN2ExecutionRecord(invalid).valid, false, `${field}: ${value}`);
  }
  for (const temperature of [200, 200.5, 6000]) {
    const valid = record();
    valid.input_identity.temperature_K = temperature;
    valid.helper_identity.branch_used = temperature <= 1000 ? "low" : "high";
    assert.equal(validateBenignN2ExecutionRecord(valid).valid, true);
  }
});

test("helper identity cannot drift from the sole approved helper and unit", () => {
  for (const [field, value] of [
    ["implementation_module", "different.module"],
    ["implementation_symbol", "different_helper"],
    ["property", "specific_heat"],
    ["unit", "wrong-unit"],
    ["quantity_description", "different quantity"],
    ["model", "different-model"],
    ["provenance_record_id", "different-provenance"],
    ["reference_state_status", "documented"],
  ]) {
    const invalid = record();
    invalid.helper_identity[field] = value;
    assert.equal(validateBenignN2ExecutionRecord(invalid).valid, false);
  }
});

test("repository identity accepts arbitrary valid revisions and named branches", () => {
  for (const commit of ["a".repeat(40), "f".repeat(40), revision]) {
    const valid = record();
    valid.repository_identity.revision = commit;
    valid.repository_identity.branch = "synthetic/another-branch";
    assert.equal(validateBenignN2ExecutionRecord(valid).valid, true);
  }
  for (const field of ["root", "branch"]) {
    const invalid = record();
    invalid.repository_identity[field] = "";
    assert.equal(validateBenignN2ExecutionRecord(invalid).valid, false);
  }
});

for (const [label, commit] of [
  ["uppercase", "A".repeat(40)], ["short", "a".repeat(39)],
  ["long", "a".repeat(41)], ["non-hex", "g".repeat(40)],
  ["empty", ""], ["null", null], ["number", 42],
  ["trailing-newline", `${"a".repeat(40)}\n`],
]) {
  test(`repository identity rejects ${label} revision`, () => {
    const invalid = record();
    invalid.repository_identity.revision = commit;
    assert.match(
      validateBenignN2ExecutionRecord(invalid).errors.join("\n"),
      /repository_identity.revision/,
    );
  });
}

test("branch_used follows the documented boundary and inconsistent labels are rejected", () => {
  for (const [temperature, branch] of [
    [200, "low"], [1000, "low"], [1000.000001, "high"], [6000, "high"],
  ]) {
    const valid = record();
    valid.input_identity.temperature_K = temperature;
    valid.helper_identity.branch_used = branch;
    assert.equal(validateBenignN2ExecutionRecord(valid).valid, true);
    valid.helper_identity.branch_used = branch === "low" ? "high" : "low";
    assert.match(validateBenignN2ExecutionRecord(valid).errors.join("\n"), /inconsistent/);
  }
  const invalid = record();
  invalid.helper_identity.branch_used = "unknown";
  assert.equal(validateBenignN2ExecutionRecord(invalid).valid, false);
});

test("schema requires the explicit identity fields and the same branch and revision constraints", async () => {
  const schema = JSON.parse(await readFile(schemaPath, "utf8"));
  const helper = schema.properties.helper_identity;
  for (const [field, value] of Object.entries(record().helper_identity)) {
    assert.ok(helper.required.includes(field), `${field} must be required`);
    if (field !== "branch_used") assert.equal(helper.properties[field].const, value);
  }
  assert.deepEqual(helper.properties.branch_used.enum, ["low", "high"]);
  const commit = schema.properties.repository_identity.properties.revision;
  assert.equal(commit.minLength, 40);
  assert.equal(commit.maxLength, 40);
  assert.equal(commit.pattern, "^[0-9a-f]{40}$");
  assert.equal(Object.hasOwn(commit, "const"), false);
  const rule = schema.allOf[0];
  assert.equal(rule.if.properties.input_identity.properties.temperature_K.maximum, 1000);
  assert.equal(rule.then.properties.helper_identity.properties.branch_used.const, "low");
  assert.equal(rule.else.properties.helper_identity.properties.branch_used.const, "high");
});

test("all closed record groups reject missing required fields and unexpected fields", async () => {
  const schema = JSON.parse(await readFile(schemaPath, "utf8"));
  for (const field of schema.required) {
    const invalid = record();
    delete invalid[field];
    assert.equal(validateBenignN2ExecutionRecord(invalid).valid, false, field);
  }
  for (const [group, definition] of Object.entries(schema.properties)) {
    if (definition.type !== "object") continue;
    for (const field of definition.required) {
      const invalid = record();
      delete invalid[group][field];
      assert.equal(validateBenignN2ExecutionRecord(invalid).valid, false, `${group}.${field}`);
    }
    const unexpected = record();
    unexpected[group].unexpected = true;
    assert.equal(validateBenignN2ExecutionRecord(unexpected).valid, false, group);
  }
});

test("result must be finite and its digest binds value, property, and unit", () => {
  for (const value of [null, "1", true, Number.NaN, Number.POSITIVE_INFINITY]) {
    const invalid = record();
    invalid.result_identity.value = value;
    assert.equal(validateBenignN2ExecutionRecord(invalid).valid, false);
  }
  const mismatch = record();
  mismatch.result_identity.value += 1;
  assert.match(validateBenignN2ExecutionRecord(mismatch).errors.join("\n"), /does not match/);
});

for (const value of [73.125, 200.0, 1e-7]) {
  test(`binary64 result digest accepts ${value} and rejects an incorrect digest`, () => {
    const valid = record();
    valid.result_identity.value = value;
    valid.result_identity.sha256 = resultDigest(value);
    assert.deepEqual(validateBenignN2ExecutionRecord(valid), { valid: true, errors: [] });

    valid.result_identity.sha256 = `sha256:${"0".repeat(64)}`;
    assert.match(validateBenignN2ExecutionRecord(valid).errors.join("\n"), /does not match/);
  });
}

test("JSON-based result digests are rejected and property/unit remain fixed", () => {
  const invalid = record();
  const { property, unit, value } = invalid.result_identity;
  invalid.result_identity.sha256 = `sha256:${createHash("sha256")
    .update(JSON.stringify({ property, unit, value }), "utf8").digest("hex")}`;
  assert.match(validateBenignN2ExecutionRecord(invalid).errors.join("\n"), /does not match/);
  for (const field of ["property", "unit"]) {
    const changed = record();
    changed.result_identity[field] = "wrong";
    assert.equal(validateBenignN2ExecutionRecord(changed).valid, false);
  }
});

test("execution metadata is present, UTC, and versioned", () => {
  for (const [field, value] of [
    ["executed_at", "not-a-date"],
    ["executed_at", "2026-09-24T00:00:00Z"],
    ["python_implementation", ""],
    ["python_version", ""],
    ["recorder_version", "2.0.0"],
  ]) {
    const invalid = record();
    invalid.execution_metadata[field] = value;
    assert.equal(validateBenignN2ExecutionRecord(invalid).valid, false);
  }
});

test("reference-state and comparison claims must remain unresolved or null", () => {
  const reference = record();
  reference.reference_state_metadata.value = "invented-state";
  assert.match(validateBenignN2ExecutionRecord(reference).errors.join("\n"), /must remain null/);
  for (const field of ["input_equivalence", "nist_comparison", "nasa_comparison", "accuracy_claim"]) {
    const invalid = record();
    invalid.comparison_metadata[field] = false;
    assert.equal(validateBenignN2ExecutionRecord(invalid).valid, false, field);
  }
  const claimed = record();
  claimed.reference_state_metadata.status = "documented";
  assert.equal(validateBenignN2ExecutionRecord(claimed).valid, false);
});

test("CLI validates a JSON file and returns a failure for invalid data", async () => {
  const directory = await mkdtemp(join(tmpdir(), "benign-n2-validator-"));
  try {
    const goodPath = join(directory, "good.json");
    const badPath = join(directory, "bad.json");
    await writeFile(goodPath, JSON.stringify(record()));
    const good = spawnSync(process.execPath, [validatorPath, goodPath], { encoding: "utf8" });
    assert.equal(good.status, 0, good.stderr);
    assert.match(good.stdout, /PASS/);

    const badRecord = record();
    badRecord.comparison_metadata.nist_comparison = "compared";
    await writeFile(badPath, JSON.stringify(badRecord));
    const bad = spawnSync(process.execPath, [validatorPath, badPath], { encoding: "utf8" });
    assert.equal(bad.status, 1);
    assert.match(bad.stderr, /must remain null/);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("fresh-process module import does not spawn a scientific process or evaluate anything", () => {
  const script = `
    import childProcess from "node:child_process";
    childProcess.spawn = () => { throw new Error("spawned during import"); };
    childProcess.exec = () => { throw new Error("executed during import"); };
    childProcess.execFile = () => { throw new Error("executed during import"); };
    await import(${JSON.stringify(new URL("./validate-benign-n2-execution-record.mjs", import.meta.url).href)});
  `;
  const result = spawnSync(process.execPath, ["--input-type=module", "-e", script], {
    cwd: resolve(here, "../../.."),
    encoding: "utf8",
  });
  assert.equal(result.status, 0, result.stderr);
});
