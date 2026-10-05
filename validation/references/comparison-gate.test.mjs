import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

import { evaluateComparisonGate, classifyGatedComparison } from "./evaluate-comparison-gate.mjs";
import { validateDetonexComparisonContext } from "./validate-detonex-comparison-context.mjs";
import { buildValidationReport } from "./build-validation-report.mjs";
import { validateValidationReport } from "./validate-validation-report.mjs";
import { validateRecordedOutput } from "./validate-recorded-output.mjs";

const root = fileURLToPath(new URL("./", import.meta.url));
const cli = join(root, "generate-validation-report.mjs");
const manualKeys = ["initial_temperature", "initial_pressure", "density", "density_basis",
  "case_revision", "thermochemical_dataset", "model_or_eos"];
const asserted = (value = true) => Object.fromEntries(manualKeys.map((key) => [key, value]));

function input() {
  const referenceOutput = {
    property: "synthetic_metric", value: 10, unit: "synthetic-unit",
    sign_convention: "documented", reference_state: "synthetic-state",
  };
  const conditions = {
    initial_temperature: { value: 250, unit: "K" },
    initial_pressure: { value: 2, unit: "bar" },
    density: { value: 1, unit: "synthetic-density-unit", basis: "reported_other" },
  };
  const context = { case_revision: "synthetic-rev", thermochemical_dataset: "synthetic-dataset",
    model_or_eos: "synthetic-model" };
  return {
    referenceCase: {
      schema_version: "1.0.0", case_id: "synthetic-gate-case", data_sensitivity: "public",
      source: { name: "Synthetic source", version: null, source_case_id: null,
        citation: "Benign synthetic metadata", url: null, accessed_on: null },
      conditions,
      comparison_context: { ...context, sign_convention: "documented", reference_state: "synthetic-state" },
      reference_outputs: [referenceOutput],
      comparison_status: "missing_detonex",
      provenance: { recorded_at: "2026-09-23T00:00:00Z", detonex_commit: null,
        input_hash: null, reference_artifact_sha256: null },
    },
    detonexContext: { schema_version: "1.0.0", conditions: structuredClone(conditions), comparison_context: { ...context } },
    referenceOutput,
    detonexOutput: { ...referenceOutput, value: 12 },
  };
}

function report(value = input(), manual = true) {
  return buildValidationReport({
    referenceCase: value.referenceCase,
    detonexOutputs: [value.detonexOutput],
    detonexContext: value.detonexContext,
    inputEquivalence: asserted(manual),
  });
}

function blocked(value, status, field) {
  const gate = evaluateComparisonGate(value);
  assert.equal(gate.eligible, false);
  assert.equal(gate.status, status);
  assert.equal(gate.blocking_check, field);
  const comparison = classifyGatedComparison(value);
  assert.equal(comparison.status, status);
  assert.equal(comparison.comparable, false);
  assert.ok(!Object.hasOwn(comparison, "difference"));
  assert.ok(!Object.hasOwn(comparison, "percent_difference"));
  assert.ok(!Object.hasOwn(comparison, "percent_difference_reason"));
}

test("exact metadata yields a deterministic eligible gate without input mutation or raw data echo", () => {
  const value = input();
  const before = structuredClone(value);
  const gate = evaluateComparisonGate(value);
  assert.equal(gate.eligible, true);
  assert.equal(gate.status, "comparable");
  assert.equal(gate.blocking_check, null);
  assert.ok(gate.checks.every((check) => check.status === "match"));
  assert.deepEqual(gate.checks.map((check) => check.check_id), [
    "reference_value", "detonex_value", "initial_temperature", "initial_pressure",
    "density_basis", "density", "case_revision", "thermochemical_dataset", "model_or_eos",
    "output_unit", "sign_convention", "reference_state", "detonex_context",
  ]);
  assert.deepEqual(evaluateComparisonGate(value), gate);
  assert.deepEqual(value, before);
  assert.ok(!JSON.stringify(gate).includes("synthetic-dataset"));
});

// Each failure asserts both gate classification and absence of ALL arithmetic
// fields. Missing metadata is tested on each side, not just the run side.
for (const quantity of ["initial_temperature", "initial_pressure", "density"]) {
  for (const [part, replacement] of [["value", 3], ["unit", "different-unit"]]) {
    test(quantity + " " + part + " mismatch blocks arithmetic", () => {
      const value = input();
      value.detonexContext.conditions[quantity][part] = replacement;
      blocked(value, "input_mismatch", quantity);
    });
  }
  for (const side of ["referenceCase", "detonexContext"]) {
    for (const part of ["value", "unit"]) {
      test(quantity + " missing " + part + " on " + side + " blocks arithmetic", () => {
        const value = input();
        value[side].conditions[quantity][part] = null;
        blocked(value, "insufficient_metadata", quantity);
      });
    }
  }
}
for (const field of ["case_revision", "thermochemical_dataset", "model_or_eos"]) {
  test(field + " mismatch blocks arithmetic", () => {
    const value = input();
    value.detonexContext.comparison_context[field] = "different";
    blocked(value, "input_mismatch", field);
  });
  for (const side of ["referenceCase", "detonexContext"]) {
    test(field + " missing on " + side + " blocks arithmetic", () => {
      const value = input();
      value[side].comparison_context[field] = null;
      blocked(value, "insufficient_metadata", field);
    });
  }
}
for (const [field, id, status] of [
  ["unit", "output_unit", "unit_mismatch"],
  ["sign_convention", "sign_convention", "sign_convention_mismatch"],
  ["reference_state", "reference_state", "reference_state_mismatch"],
]) {
  test(field + " mismatch blocks arithmetic", () => {
    const value = input();
    value.detonexOutput[field] = "different";
    blocked(value, status, id);
  });
  for (const side of ["referenceOutput", "detonexOutput"]) {
    test(field + " missing on " + side + " blocks arithmetic", () => {
      const value = input();
      value[side][field] = " \t";
      blocked(value, "insufficient_metadata", id);
    });
  }
}

test("all distinct applicable density bases mismatch even for identical values", () => {
  for (const left of ["loaded_charge", "theoretical_mixture", "reported_other"]) {
    for (const right of ["loaded_charge", "theoretical_mixture", "reported_other"]) {
      if (left === right) continue;
      const value = input();
      value.referenceCase.conditions.density.basis = left;
      value.detonexContext.conditions.density.basis = right;
      blocked(value, "input_mismatch", "density_basis");
    }
  }
});

test("unknown or missing density basis on either side blocks", () => {
  for (const side of ["referenceCase", "detonexContext"]) {
    for (const basis of ["unknown", null, undefined]) {
      const value = input();
      value[side].conditions.density.basis = basis;
      blocked(value, "insufficient_metadata", "density_basis");
    }
  }
});

test("both explicitly not-applicable densities with null quantities pass", () => {
  const value = input();
  for (const side of ["referenceCase", "detonexContext"]) {
    value[side].conditions.density = { value: null, unit: null, basis: "not_applicable" };
  }
  const gate = evaluateComparisonGate(value);
  assert.equal(gate.eligible, true);
  assert.deepEqual(gate.checks.filter((check) => check.check_id.startsWith("density")), [
    { check_id: "density_basis", status: "not_applicable" },
    { check_id: "density", status: "not_applicable" },
  ]);
});

test("not-applicable versus applicable density blocks in both directions", () => {
  for (const side of ["referenceCase", "detonexContext"]) {
    const value = input();
    value[side].conditions.density = { value: null, unit: null, basis: "not_applicable" };
    blocked(value, "input_mismatch", "density_basis");
  }
});

test("not-applicable labels cannot hide contradictory supplied density quantities", () => {
  const value = input();
  value.referenceCase.conditions.density.basis = "not_applicable";
  value.detonexContext.conditions.density.basis = "not_applicable";
  value.detonexContext.conditions.density.value = 3;
  blocked(value, "input_mismatch", "density");
});

test("explicit not_applicable sign conventions can match", () => {
  const value = input();
  value.referenceOutput.sign_convention = "not_applicable";
  value.detonexOutput.sign_convention = "not_applicable";
  assert.equal(evaluateComparisonGate(value).eligible, true);
});

test("exact text equality performs no alias, whitespace, or case normalization", () => {
  const value = input();
  value.detonexContext.comparison_context.model_or_eos += " ";
  blocked(value, "input_mismatch", "model_or_eos");
  const units = input();
  units.detonexOutput.unit = "SYNTHETIC-UNIT";
  blocked(units, "unit_mismatch", "output_unit");
});

test("eligible finite values use the existing signed difference and absolute-reference percentage formula", () => {
  const value = input();
  const result = classifyGatedComparison(value);
  assert.equal(result.difference, 2);
  assert.equal(result.percent_difference, 20);
  assert.equal(result.percent_difference_reason, null);
  value.referenceOutput.value = -10;
  value.detonexOutput.value = -12;
  assert.equal(classifyGatedComparison(value).percent_difference, -20);
});

test("eligible zero reference retains difference with undefined percentage reason", () => {
  const value = input();
  value.referenceOutput.value = 0;
  const result = classifyGatedComparison(value);
  assert.equal(result.difference, 12);
  assert.equal(result.percent_difference, null);
  assert.equal(result.percent_difference_reason, "not_defined_for_zero_reference");
});

test("non-finite or absent result values cannot authorize arithmetic", () => {
  for (const [side, status, check] of [
    ["referenceOutput", "missing_reference", "reference_value"],
    ["detonexOutput", "missing_detonex", "detonex_value"],
  ]) {
    for (const number of [null, undefined, NaN, Infinity, -Infinity, "12"]) {
      const value = input();
      value[side].value = number;
      blocked(value, status, check);
    }
  }
});

test("multiple blocking fields have fixed precedence and preserve all checks", () => {
  const value = input();
  value.detonexContext.conditions.initial_temperature.value = 251;
  value.detonexContext.conditions.density.basis = "loaded_charge";
  value.detonexOutput.unit = null;
  blocked(value, "input_mismatch", "initial_temperature");
  assert.equal(evaluateComparisonGate(value).checks.filter((check) => check.status !== "match").length, 3);
  value.detonexContext.conditions.initial_temperature.value = null;
  blocked(value, "insufficient_metadata", "initial_temperature");
});

test("missing or structurally invalid sidecar never falls back to manual assertions", () => {
  const value = input();
  value.detonexContext = null;
  blocked(value, "insufficient_metadata", "initial_temperature");
  for (const invalid of [
    { ...input().detonexContext, schema_version: "2.0.0" },
    { ...input().detonexContext, input_equivalence: asserted() },
  ]) {
    value.detonexContext = invalid;
    blocked(value, "insufficient_metadata", "detonex_context");
  }
});

test("context schema is draft 2020-12 and the valid synthetic sidecar validates", async () => {
  const schema = JSON.parse(await readFile(join(root, "schema/detonex-comparison-context.schema.json"), "utf8"));
  assert.equal(schema.$schema, "https://json-schema.org/draft/2020-12/schema");
  assert.deepEqual(schema.properties.schema_version.enum, ["1.0.0", "1.1.0"]);
  assert.equal(schema.additionalProperties, false);
  assert.deepEqual(validateDetonexComparisonContext(input().detonexContext), { valid: true, errors: [] });
});

test("context validator rejects malformed objects, booleans, empty text, and non-finite conditions", () => {
  for (const invalid of [null, [], true, "context", {}]) {
    assert.equal(validateDetonexComparisonContext(invalid).valid, false);
  }
  for (const quantity of ["initial_temperature", "initial_pressure", "density"]) {
    for (const number of [NaN, Infinity, -Infinity, true, "1"]) {
      const value = input().detonexContext;
      value.conditions[quantity].value = number;
      assert.equal(validateDetonexComparisonContext(value).valid, false);
    }
    const value = input().detonexContext;
    value.conditions[quantity].unit = " \t";
    assert.equal(validateDetonexComparisonContext(value).valid, false);
  }
  const value = input().detonexContext;
  value.conditions.density.basis = "invented";
  assert.equal(validateDetonexComparisonContext(value).valid, false);
});

test("context requires all declared fields and rejects unexpected fields at every object level", () => {
  const locations = (value) => [
    value, value.conditions, value.conditions.initial_temperature, value.conditions.initial_pressure,
    value.conditions.density, value.comparison_context,
  ];
  locations(input().detonexContext).forEach((object, index) => {
    for (const key of Object.keys(object)) {
      const value = input().detonexContext;
      delete locations(value)[index][key];
      assert.equal(validateDetonexComparisonContext(value).valid, false, key);
    }
    const value = input().detonexContext;
    locations(value)[index].unexpected = true;
    assert.equal(validateDetonexComparisonContext(value).valid, false);
  });
});

test("nullable context identifiers and density remain structurally valid but cannot imply eligibility", () => {
  const value = input();
  value.detonexContext.comparison_context = {
    case_revision: null, thermochemical_dataset: null, model_or_eos: null,
  };
  assert.equal(validateDetonexComparisonContext(value.detonexContext).valid, true);
  blocked(value, "insufficient_metadata", "case_revision");
  value.detonexContext.conditions.density = { value: null, unit: null, basis: "unknown" };
  assert.equal(validateDetonexComparisonContext(value.detonexContext).valid, true);
  blocked(value, "insufficient_metadata", "density_basis");
});

test("report builder uses the gate for every property and reports compact evidence", () => {
  const value = input();
  value.referenceCase.reference_outputs.push({ ...value.referenceOutput, property: "missing_synthetic_metric" });
  const result = report(value);
  assert.deepEqual(result.comparisons.map((comparison) => comparison.status), ["comparable", "missing_detonex"]);
  assert.deepEqual(result.comparisons[0].gate, { eligible: true, status: "comparable", blocking_check: null });
  assert.equal(result.comparisons[0].difference, 2);
  assert.deepEqual(validateValidationReport(result), { valid: true, errors: [] });
});

for (const [name, change, blocker] of [
  ["temperature", (value) => { value.detonexContext.conditions.initial_temperature.value = 251; }, "initial_temperature"],
  ["density basis", (value) => { value.detonexContext.conditions.density.basis = "loaded_charge"; }, "density_basis"],
  ["model", (value) => { value.detonexContext.comparison_context.model_or_eos = "different"; }, "model_or_eos"],
]) {
  test("manual true cannot override " + name + " mismatch in the builder", () => {
    const value = input();
    change(value);
    const result = report(value);
    const comparison = result.comparisons[0];
    assert.equal(comparison.status, "input_mismatch");
    assert.equal(comparison.gate.blocking_check, blocker);
    assert.ok(!Object.hasOwn(comparison, "difference"));
    assert.ok(!Object.hasOwn(comparison, "percent_difference"));
    assert.deepEqual(validateValidationReport(result), { valid: true, errors: [] });
  });
}

test("manual false or null does not override eligible actual metadata", () => {
  for (const manual of [false, null]) {
    assert.equal(report(input(), manual).comparisons[0].status, "comparable");
  }
});

test("builder without actual context cannot compute a difference", () => {
  const value = input();
  delete value.detonexContext;
  const result = report(value);
  assert.equal(result.comparisons[0].status, "insufficient_metadata");
  assert.ok(!Object.hasOwn(result.comparisons[0], "difference"));
  assert.ok(!Object.hasOwn(result.comparisons[0], "percent_difference"));
  assert.deepEqual(validateValidationReport(result), { valid: true, errors: [] });
});

const reportSchema = JSON.parse(await readFile(join(root, "schema/validation-report.schema.json"), "utf8"));

// Test-only evaluation of the keywords in the comparison/gate schema fragments.
// Fail on unsupported keywords so schema assertions cannot silently skip rules.
function matches(value, rule, schema = reportSchema) {
  const keywords = new Set(["$schema", "title", "description", "$defs", "$ref", "type", "enum", "const", "required", "properties",
    "additionalProperties", "oneOf", "allOf", "anyOf", "not", "if", "then", "else", "pattern", "minLength"]);
  for (const key of Object.keys(rule)) assert.ok(keywords.has(key), "Unhandled schema keyword: " + key);
  if (rule.$ref) return matches(value, schema.$defs[rule.$ref.slice("#/$defs/".length)], schema);
  const object = value !== null && typeof value === "object" && !Array.isArray(value);
  if (Object.hasOwn(rule, "const") && value !== rule.const) return false;
  if (rule.enum && !rule.enum.includes(value)) return false;
  if (rule.type) {
    const types = Array.isArray(rule.type) ? rule.type : [rule.type];
    const actual = value === null ? "null" : Array.isArray(value) ? "array" : typeof value;
    if (!types.includes(actual) || (actual === "number" && !Number.isFinite(value))) return false;
  }
  if (object) {
    if (rule.required?.some((key) => !Object.hasOwn(value, key))) return false;
    if (rule.additionalProperties === false && Object.keys(value).some((key) => !Object.hasOwn(rule.properties, key))) return false;
    for (const [key, child] of Object.entries(rule.properties ?? {})) {
      if (Object.hasOwn(value, key) && !matches(value[key], child, schema)) return false;
    }
  }
  if (typeof value === "string") {
    if (rule.pattern && !new RegExp(rule.pattern).test(value)) return false;
    if (rule.minLength !== undefined && value.length < rule.minLength) return false;
  }
  if (rule.oneOf && rule.oneOf.filter((child) => matches(value, child, schema)).length !== 1) return false;
  if (rule.allOf && !rule.allOf.every((child) => matches(value, child, schema))) return false;
  if (rule.anyOf && !rule.anyOf.some((child) => matches(value, child, schema))) return false;
  if (rule.not && matches(value, rule.not, schema)) return false;
  if (rule.if) {
    const branch = matches(value, rule.if, schema) ? rule.then : rule.else;
    if (branch && !matches(value, branch, schema)) return false;
  }
  return true;
}


test("intentional JSON Schema sibling-unit limitation requires runtime validation", () => {
  const result = report();
  assert.deepEqual(validateValidationReport(result), { valid: true, errors: [] });
  const before = structuredClone(result);
  result.comparisons[0].detonex.unit = "different-unit";
  const expected = structuredClone(before);
  expected.comparisons[0].detonex.unit = "different-unit";
  assert.deepEqual(result, expected); // Only this unit changed.
  assert.equal(matches(result.comparisons[0], reportSchema.$defs.comparison), true);
  assert.deepEqual(validateValidationReport(result), {
    valid: false,
    errors: ["comparisons[0].gate eligibility requires matching non-empty output units"],
  });
});

test("builder percentage representations pass schema and runtime for exact zero and nonzero references", () => {
  for (const reference of [0, -0, 10, -10, Number.MIN_VALUE]) {
    const value = input();
    value.referenceOutput.value = reference;
    if (reference === Number.MIN_VALUE) value.detonexOutput.value = reference;
    const result = report(value);
    const comparison = result.comparisons[0];
    assert.equal(comparison.gate.eligible, true);
    if (reference === 0) {
      assert.equal(comparison.difference, 12);
      assert.equal(comparison.percent_difference, null);
      assert.equal(comparison.percent_difference_reason, "not_defined_for_zero_reference");
    } else {
      assert.ok(Number.isFinite(comparison.percent_difference));
      assert.equal(comparison.percent_difference_reason, null);
    }
    assert.deepEqual(validateValidationReport(result), { valid: true, errors: [] });
    assert.equal(matches(comparison, reportSchema.$defs.comparison), true);
    // Historical evidence omission does not change percentage semantics.
    delete comparison.gate;
    assert.deepEqual(validateValidationReport(result), { valid: true, errors: [] });
    assert.equal(matches(comparison, reportSchema.$defs.comparison), true);
  }
});

for (const [name, change, diagnostic] of [
  ["numeric percentage", (c) => { c.percent_difference = 25; }, "percent_difference must be null for a zero reference"],
  ["fallback zero percentage", (c) => { c.percent_difference = 0; }, "percent_difference must be null for a zero reference"],
  ["numeric percentage and null reason", (c) => { c.percent_difference = 25; c.percent_difference_reason = null; }, "percent_difference_reason must equal"],
  ["null percentage and null reason", (c) => { c.percent_difference_reason = null; }, "percent_difference_reason must equal"],
  ["incorrect reason", (c) => { c.percent_difference_reason = "incorrect"; }, "percent_difference_reason must equal"],
  ["missing reason", (c) => { delete c.percent_difference_reason; }, "percent_difference_reason is required"],
  ["missing percentage", (c) => { delete c.percent_difference; }, "percent_difference is required"],
]) {
  test("zero-reference schema and runtime reject " + name, () => {
    const value = input();
    value.referenceOutput.value = 0;
    const result = report(value);
    assert.equal(validateValidationReport(result).valid, true);
    change(result.comparisons[0]);
    const validation = validateValidationReport(result);
    assert.equal(validation.valid, false);
    assert.ok(validation.errors.some((error) => error.includes(diagnostic)), validation.errors.join("\n"));
    assert.equal(matches(result.comparisons[0], reportSchema.$defs.comparison), false);
  });
}

for (const [name, change, diagnostic] of [
  ["null percentage", (c) => { c.percent_difference = null; }, "percent_difference must be a finite number for a nonzero reference"],
  ["zero-reference reason", (c) => { c.percent_difference_reason = "not_defined_for_zero_reference"; }, "percent_difference_reason must be null for a nonzero reference"],
  ["null percentage and zero-reference reason", (c) => { c.percent_difference = null; c.percent_difference_reason = "not_defined_for_zero_reference"; }, "percent_difference must be a finite number for a nonzero reference"],
]) {
  test("nonzero-reference schema and runtime reject " + name, () => {
    const result = report();
    change(result.comparisons[0]);
    const validation = validateValidationReport(result);
    assert.equal(validation.valid, false);
    assert.ok(validation.errors.some((error) => error.includes(diagnostic)));
    assert.equal(matches(result.comparisons[0], reportSchema.$defs.comparison), false);
  });
}

test("percentage consistency errors are deterministic and do not mutate frozen reports", () => {
  const value = input();
  value.referenceOutput.value = 0;
  const result = report(value);
  result.comparisons[0].percent_difference = 25;
  result.comparisons[0].percent_difference_reason = null;
  const before = structuredClone(result);
  function freeze(object) {
    if (object !== null && typeof object === "object") {
      Object.values(object).forEach(freeze);
      Object.freeze(object);
    }
  }
  freeze(result);
  const expected = {
    valid: false,
    errors: [
      "comparisons[0].percent_difference must be null for a zero reference",
      'comparisons[0].percent_difference_reason must equal "not_defined_for_zero_reference" for a zero reference',
    ],
  };
  assert.deepEqual(validateValidationReport(result), expected);
  assert.deepEqual(validateValidationReport(result), expected);
  assert.deepEqual(result, before);
});

test("percentage checks safely handle malformed nested reference quantities", () => {
  for (const malformed of [null, undefined, [], true, "incorrect", {}, { value: null, unit: "synthetic-unit" }]) {
    const result = report();
    result.comparisons[0].reference = malformed;
    const before = structuredClone(result);
    assert.equal(validateValidationReport(result).valid, false);
    assert.deepEqual(result, before);
  }
});

test("report schema and validator accept eligible, blocked, and historical reports", () => {
  const values = [input(), input(), input(), input(), input(), input(), input(), input()];
  values[1].detonexContext.conditions.initial_temperature.value = 251;
  values[2].detonexContext.comparison_context.case_revision = null;
  values[3].detonexOutput.unit = "different";
  values[4].detonexOutput.sign_convention = "different";
  values[5].detonexOutput.reference_state = "different";
  values[6].detonexOutput.value = null;
  values[7].referenceOutput.value = null;
  for (const value of values) {
    const result = report(value);
    assert.deepEqual(validateValidationReport(result), { valid: true, errors: [] });
    assert.equal(matches(result.comparisons[0], reportSchema.$defs.comparison), true);
  }
  const historical = report();
  delete historical.comparisons[0].gate;
  assert.deepEqual(validateValidationReport(historical), { valid: true, errors: [] });
  assert.equal(matches(historical.comparisons[0], reportSchema.$defs.comparison), true);
});

for (const [name, change] of [
  ["null gate", (c) => { c.gate = null; }],
  ["missing eligible", (c) => { delete c.gate.eligible; }],
  ["missing status", (c) => { delete c.gate.status; }],
  ["missing blocker", (c) => { delete c.gate.blocking_check; }],
  ["non-boolean eligible", (c) => { c.gate.eligible = "true"; }],
  ["inconsistent eligible", (c) => { c.gate.eligible = false; }],
  ["unknown status", (c) => { c.gate.status = "accepted"; }],
  ["contradictory blocker", (c) => { c.gate.blocking_check = "initial_temperature"; }],
  ["extra field", (c) => { c.gate.extra = true; }],
]) {
  test("report schema and validator reject malformed evidence: " + name, () => {
    const result = report();
    change(result.comparisons[0]);
    const validation = validateValidationReport(result);
    assert.equal(validation.valid, false);
    assert.ok(validation.errors.some((error) => error.includes(".gate")));
    assert.equal(matches(result.comparisons[0], reportSchema.$defs.comparison), false);
  });
}

test("gate evidence cannot disagree with outward status or its blocking-field explanation", () => {
  const value = input();
  value.detonexContext.conditions.density.basis = "loaded_charge";
  const result = report(value);
  result.comparisons[0].mismatch_field = "model_or_eos";
  assert.equal(validateValidationReport(result).valid, false);
  assert.equal(matches(result.comparisons[0], reportSchema.$defs.comparison), false);
  const missing = input();
  missing.detonexOutput.unit = null;
  const missingReport = report(missing);
  missingReport.comparisons[0].missing_field = "reference_state";
  assert.equal(validateValidationReport(missingReport).valid, false);
  assert.equal(matches(missingReport.comparisons[0], reportSchema.$defs.comparison), false);
  const inconsistent = report();
  inconsistent.comparisons[0].gate = { eligible: false, status: "unit_mismatch", blocking_check: "output_unit" };
  assert.equal(validateValidationReport(inconsistent).valid, false);
  assert.equal(matches(inconsistent.comparisons[0], reportSchema.$defs.comparison), false);
});

test("blocked gate evidence forbids injected numerical differences and zero fallbacks", () => {
  const value = input();
  value.detonexContext.comparison_context.model_or_eos = "different";
  for (const field of ["difference", "percent_difference", "percent_difference_reason"]) {
    const result = report(value);
    result.comparisons[0][field] = field === "percent_difference_reason" ? null : 0;
    assert.equal(validateValidationReport(result).valid, false);
    assert.equal(matches(result.comparisons[0], reportSchema.$defs.comparison), false);
  }
});

for (const field of ["tolerance", "acceptance_threshold", "accuracy_percent", "scientific_pass", "pass_fail"]) {
  test(field + " is rejected by context and gate-evidence contracts", () => {
    const context = input().detonexContext;
    context[field] = true;
    assert.equal(validateDetonexComparisonContext(context).valid, false);
    const result = report();
    result.comparisons[0].gate[field] = true;
    assert.equal(validateValidationReport(result).valid, false);
    assert.equal(matches(result.comparisons[0], reportSchema.$defs.comparison), false);
  });
}

function recorded(value, manual = true) {
  return {
    schema_version: "1.0.0", detonex_outputs: [value.detonexOutput],
    input_equivalence: asserted(manual),
    provenance: { recorded_at: "2026-09-23T00:00:00Z", detonex_commit: "a".repeat(40), input_hash: "synthetic-only" },
  };
}

async function withArtifacts(value, callback, manual = true) {
  const directory = await mkdtemp(join(root, ".comparison-gate-test-"));
  const referencePath = join(directory, "reference.json");
  const outputPath = join(directory, "recorded.json");
  const contextPath = join(directory, "context.json");
  try {
    const output = recorded(value, manual);
    assert.equal(validateRecordedOutput(output).valid, true);
    await writeFile(referencePath, JSON.stringify(value.referenceCase));
    await writeFile(outputPath, JSON.stringify(output));
    await writeFile(contextPath, JSON.stringify(value.detonexContext));
    const run = (includeContext = true) => {
      const result = spawnSync(process.execPath, [
        cli, referencePath, outputPath, ...(includeContext ? [contextPath] : []),
      ], { encoding: "utf8" });
      assert.equal(result.error, undefined);
      return result;
    };
    await callback({ run, contextPath, directory, paths: [referencePath, outputPath, contextPath] });
  } finally {
    const target = resolve(directory);
    assert.equal(dirname(target), resolve(root));
    assert.ok(target.startsWith(join(resolve(root), ".comparison-gate-test-")));
    await rm(target, { recursive: true, force: true });
  }
}

function cliReport(result) {
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stderr, "");
  const value = JSON.parse(result.stdout);
  assert.deepEqual(validateValidationReport(value), { valid: true, errors: [] });
  assert.equal(result.stdout, JSON.stringify(value, null, 2) + "\n");
  return value;
}


test("official CLI emits the valid zero-reference percentage representation", async () => {
  const value = input();
  value.referenceOutput.value = 0;
  await withArtifacts(value, ({ run }) => {
    const comparison = cliReport(run()).comparisons[0];
    assert.equal(comparison.gate.eligible, true);
    assert.equal(comparison.difference, 12);
    assert.equal(comparison.percent_difference, null);
    assert.equal(comparison.percent_difference_reason, "not_defined_for_zero_reference");
    assert.equal(matches(comparison, reportSchema.$defs.comparison), true);
  });
});

for (const [field, status] of [
  ["unit", "unit_mismatch"],
  ["sign_convention", "sign_convention_mismatch"],
  ["reference_state", "reference_state_mismatch"],
]) {
  test("official CLI blocks arithmetic for output " + field + " mismatch", async () => {
    const value = input();
    value.detonexOutput[field] = "different";
    await withArtifacts(value, ({ run }) => {
      const comparison = cliReport(run()).comparisons[0];
      assert.equal(comparison.status, status);
      assert.equal(comparison.gate.eligible, false);
      assert.ok(!Object.hasOwn(comparison, "difference"));
      assert.ok(!Object.hasOwn(comparison, "percent_difference"));
    });
  });
}

for (const [name, mutation, diagnostic] of [
  ["zero-reference numeric percentage", "result.comparisons[0].percent_difference = 25;", /percent_difference must be null for a zero reference/],
  ["unequal eligible units", 'result.comparisons[0].detonex.unit = "different-unit";', /gate eligibility requires matching non-empty output units/],
]) {
  test("official CLI output guard blocks internally generated " + name, async () => {
    const value = input();
    value.referenceOutput.value = 0;
    await withArtifacts(value, ({ paths }) => {
      const builderUrl = new URL("./build-validation-report.mjs", import.meta.url).href;
      const generatorUrl = new URL("./generate-validation-report.mjs", import.meta.url).href;
      // Subprocess-only wrapper: the actual builder constructs the report,
      // then only the selected output field is corrupted. No production hook.
      const wrapperSource = `
        import { buildValidationReport as build } from ${JSON.stringify(builderUrl)};
        export function buildValidationReport(input) {
          const result = build(input);
          if (!result.comparisons[0]?.gate.eligible || result.comparisons[0].reference.value !== 0) {
            throw new Error("Expected an eligible zero-reference fixture");
          }
          ${mutation}
          return result;
        }
      `;
      const wrapperUrl = "data:text/javascript," + encodeURIComponent(wrapperSource);
      const runner = `
        import { registerHooks } from "node:module";
        registerHooks({
          resolve(specifier, context, nextResolve) {
            if (context.parentURL === ${JSON.stringify(generatorUrl)}
                && specifier === "./build-validation-report.mjs") {
              return { url: ${JSON.stringify(wrapperUrl)}, shortCircuit: true };
            }
            return nextResolve(specifier, context);
          },
        });
        process.argv = [process.execPath, ${JSON.stringify(cli)}, ...process.argv.slice(1)];
        await import(${JSON.stringify(generatorUrl)});
      `;
      const result = spawnSync(process.execPath, ["--input-type=module", "--eval", runner, ...paths], { encoding: "utf8" });
      assert.equal(result.error, undefined);
      assert.equal(result.status, 1);
      assert.equal(result.stdout, "");
      assert.match(result.stderr, /Internal error: generated validation report failed validation/);
      assert.match(result.stderr, diagnostic);
    });
  });
}

test("official CLI uses the sidecar and ignores historical false assertions", async () => {
  await withArtifacts(input(), ({ run }) => {
    const result = cliReport(run());
    assert.equal(result.comparisons[0].gate.eligible, true);
    assert.equal(result.comparisons[0].difference, 2);
  }, false);
});

test("two-file CLI cannot authorize arithmetic using manual true assertions", async () => {
  await withArtifacts(input(), ({ run }) => {
    const comparison = cliReport(run(false)).comparisons[0];
    assert.equal(comparison.status, "insufficient_metadata");
    assert.equal(comparison.gate.eligible, false);
    assert.ok(!Object.hasOwn(comparison, "difference"));
    assert.ok(!Object.hasOwn(comparison, "percent_difference"));
  });
});

for (const [name, change, blocker] of [
  ["temperature", (v) => { v.detonexContext.conditions.initial_temperature.value = 251; }, "initial_temperature"],
  ["density basis", (v) => { v.detonexContext.conditions.density.basis = "loaded_charge"; }, "density_basis"],
  ["model", (v) => { v.detonexContext.comparison_context.model_or_eos = "different"; }, "model_or_eos"],
]) {
  test("official CLI manual true cannot override actual " + name + " mismatch", async () => {
    const value = input();
    change(value);
    await withArtifacts(value, ({ run }) => {
      const comparison = cliReport(run()).comparisons[0];
      assert.equal(comparison.status, "input_mismatch");
      assert.equal(comparison.gate.blocking_check, blocker);
      assert.ok(!Object.hasOwn(comparison, "difference"));
      assert.ok(!Object.hasOwn(comparison, "percent_difference"));
    });
  });
}

test("official CLI rejects malformed JSON and invalid sidecars before stdout", async () => {
  await withArtifacts(input(), async ({ run, contextPath }) => {
    for (const [contents, diagnostic] of [
      ["{ malformed", /Unable to read or parse DETONEX comparison context/],
      ["{}", /DETONEX comparison context failed validation/],
      ["null", /DETONEX comparison context failed validation/],
      [JSON.stringify({ ...input().detonexContext, schema_version: "2.0.0" }), /schema_version/],
    ]) {
      await writeFile(contextPath, contents);
      const result = run();
      assert.equal(result.status, 1);
      assert.equal(result.stdout, "");
      assert.match(result.stderr, diagnostic);
    }
  });
});

for (const [file, expectedHash] of [
  ["nist-n2-300k.json", "3086854e85c164205bd510c0704d25f34c90a21665c8a140211a215929705fd7"],
  ["nist-n2-1000k.json", "59c150fec579ef510c7975ec0268dc2633e94f16b542b66802516b7bce484aa5"],
]) {
  test(file + " is byte-identical to checkpoint 45C and remains missing_detonex", async () => {
    const bytes = await readFile(join(root, "public", file));
    assert.equal(createHash("sha256").update(bytes).digest("hex"), expectedHash);
    const referenceCase = JSON.parse(bytes.toString("utf8"));
    assert.equal(referenceCase.comparison_status, "missing_detonex");
    // Empty outputs only: never fabricate a DETONEX result for these seeds.
    const result = buildValidationReport({ referenceCase, detonexOutputs: [] });
    assert.ok(result.comparisons.every((c) => c.status === "missing_detonex" && !Object.hasOwn(c, "difference")));
    assert.deepEqual(validateValidationReport(result), { valid: true, errors: [] });
  });
}


// Checkpoint 60B.3A: synthetic metadata only; no scientific service is invoked.
const contextSchema = JSON.parse(await readFile(join(root, "schema/detonex-comparison-context.schema.json"), "utf8"));
function versionedInput(version = "1.1.0", unknown = true) {
  const value = input();
  value.detonexContext.schema_version = version;
  if (unknown) value.detonexContext.conditions.initial_pressure = { value: null, unit: null };
  return value;
}
function contextAcceptance(context, expected) {
  assert.equal(matches(context, contextSchema, contextSchema), expected, "schema acceptance");
  assert.equal(validateDetonexComparisonContext(context).valid, expected, "runtime acceptance");
}
function noArithmetic(comparison) {
  assert.equal(comparison.comparable, false);
  for (const field of ["difference", "percent_difference", "percent_difference_reason"]) {
    assert.ok(!Object.hasOwn(comparison, field), field);
  }
}

test("UNKNOWN_PRESSURE_SCHEMA_VALID / UNKNOWN_PRESSURE_RUNTIME_VALID / VERSION_1_1_NULL_PRESSURE_ACCEPTED", () => {
  contextAcceptance(versionedInput().detonexContext, true);
});
test("VERSION_1_0_NULL_PRESSURE_REJECTED", () => {
  contextAcceptance(versionedInput("1.0.0").detonexContext, false);
});
test("UNSUPPORTED_VERSION_REJECTED", () => {
  for (const version of ["", "1.0", "1.2.0", "2.0.0", null, 1, true]) {
    for (const unknown of [false, true]) contextAcceptance(versionedInput(version, unknown).detonexContext, false);
  }
  const context = versionedInput().detonexContext;
  delete context.schema_version;
  contextAcceptance(context, false);
});
test("MIXED_NULL_VALUE_UNIT_REJECTED and closed pressure shape", () => {
  const invalid = [
    null, [], true, "2", {}, { value: null }, { unit: null },
    { value: null, unit: "bar" }, { value: 1, unit: null }, { value: null, unit: "" },
    { value: null, unit: null, status: "unknown" }, { value: 2, unit: "bar", extra: true },
    ...[true, false, "2", NaN, Infinity, -Infinity].map((value) => ({ value, unit: "bar" })),
    ...["", " \t\n", true, 2].map((unit) => ({ value: 2, unit })),
  ];
  for (const version of ["1.0.0", "1.1.0"]) {
    for (const pressure of invalid) {
      const context = versionedInput(version, false).detonexContext;
      context.conditions.initial_pressure = pressure;
      contextAcceptance(context, false);
    }
    const context = versionedInput(version).detonexContext;
    delete context.conditions.initial_pressure;
    contextAcceptance(context, false);
  }
});
test("NULL_TEMPERATURE_REJECTED under both versions", () => {
  for (const version of ["1.0.0", "1.1.0"]) {
    for (const temperature of [null, { value: null, unit: null }, { value: null, unit: "K" }, { value: 250, unit: null }]) {
      const context = versionedInput(version, false).detonexContext;
      context.conditions.initial_temperature = temperature;
      contextAcceptance(context, false);
    }
  }
});
test("DENSITY_BEHAVIOR_UNCHANGED and nullable identifiers retain schema/runtime parity", () => {
  for (const version of ["1.0.0", "1.1.0"]) {
    for (const basis of ["loaded_charge", "theoretical_mixture", "reported_other", "not_applicable", "unknown"]) {
      for (const value of [1, null]) for (const unit of ["synthetic-density-unit", null]) {
        const context = versionedInput(version, false).detonexContext;
        context.conditions.density = { value, unit, basis };
        contextAcceptance(context, true); // Preserve independent density nullability.
      }
    }
    const value = versionedInput(version, false);
    value.detonexContext.conditions.density = { value: null, unit: null, basis: "unknown" };
    blocked(value, "insufficient_metadata", "density_basis");
    value.detonexContext.conditions.density.basis = "invented";
    contextAcceptance(value.detonexContext, false);
    const identifiers = versionedInput(version, false);
    identifiers.detonexContext.comparison_context = { case_revision: null, thermochemical_dataset: null, model_or_eos: null };
    contextAcceptance(identifiers.detonexContext, true);
    blocked(identifiers, "insufficient_metadata", "case_revision");
  }
});
test("UNKNOWN_PRESSURE_GATE_BLOCKED / UNKNOWN_PRESSURE_NO_ARITHMETIC", () => {
  const value = versionedInput();
  blocked(value, "insufficient_metadata", "initial_pressure");
  const gate = evaluateComparisonGate(value);
  assert.deepEqual(gate.checks.find((c) => c.check_id === "initial_pressure"), { check_id: "initial_pressure", status: "missing" });
  assert.equal(gate.checks.find((c) => c.check_id === "detonex_context").status, "match");
  const result = report(value);
  assert.equal(result.report_status, "complete");
  assert.equal(result.comparisons[0].missing_field, "initial_pressure");
  noArithmetic(result.comparisons[0]);
  assert.deepEqual(validateValidationReport(result), { valid: true, errors: [] });
  assert.equal(matches(result.comparisons[0], reportSchema.$defs.comparison), true);
});
test("UNKNOWN_PRESSURE_CANNOT_MATCH_UNKNOWN / UNKNOWN_PRESSURE_NOT_ZERO", () => {
  for (const pressure of [{ value: null, unit: null }, { value: 0, unit: "bar" }]) {
    const value = versionedInput();
    value.referenceCase.conditions.initial_pressure = pressure;
    blocked(value, "insufficient_metadata", "initial_pressure");
  }
  const reverse = versionedInput("1.1.0", false);
  reverse.detonexContext.conditions.initial_pressure.value = 0;
  reverse.referenceCase.conditions.initial_pressure = { value: null, unit: null };
  blocked(reverse, "insufficient_metadata", "initial_pressure");
});
for (const version of ["1.0.0", "1.1.0"]) {
  test((version === "1.0.0" ? "KNOWN_PRESSURE_EXISTING_BEHAVIOR_PRESERVED" : "KNOWN_PRESSURE_1_1_BEHAVIOR_PRESERVED") + " / NO_TOLERANCE / NO_UNIT_CONVERSION", () => {
    const value = versionedInput(version, false);
    contextAcceptance(value.detonexContext, true);
    assert.equal(evaluateComparisonGate(value).eligible, true);
    for (const pressure of [
      { value: 2.0000000000000004, unit: "bar" },
      { value: 200000, unit: "Pa" },
      { value: 2, unit: "BAR" }, { value: 2, unit: "bar " },
    ]) {
      value.detonexContext.conditions.initial_pressure = pressure;
      contextAcceptance(value.detonexContext, true);
      blocked(value, "input_mismatch", "initial_pressure");
    }
    const forbidden = versionedInput(version, false).detonexContext;
    forbidden.tolerance = 1;
    contextAcceptance(forbidden, false);
  });
  test(version + " MODEL_MISMATCH_STILL_BLOCKED / DATASET_MISMATCH_STILL_BLOCKED", () => {
    for (const field of ["model_or_eos", "thermochemical_dataset"]) {
      for (const replacement of ["different", null]) {
        const value = versionedInput(version, false);
        value.detonexContext.comparison_context[field] = replacement;
        blocked(value, replacement === null ? "insufficient_metadata" : "input_mismatch", field);
      }
    }
  });
}
test("MANUAL_EQUIVALENCE_CANNOT_OVERRIDE_UNKNOWN / ABSENT_CONTEXT_STILL_BLOCKED through builder and CLI", async () => {
  for (const manual of [true, false, null]) {
    const value = versionedInput();
    noArithmetic(report(value, manual).comparisons[0]);
    await withArtifacts(value, ({ run }) => {
      const comparison = cliReport(run()).comparisons[0];
      assert.equal(comparison.status, "insufficient_metadata");
      assert.equal(comparison.missing_field, "initial_pressure");
      assert.equal(comparison.gate.blocking_check, "initial_pressure");
      noArithmetic(comparison);
      const absent = cliReport(run(false)).comparisons[0];
      assert.equal(absent.gate.blocking_check, "initial_temperature");
      noArithmetic(absent);
    }, manual);
  }
});
test("DETERMINISTIC_BLOCKER_PRECEDENCE with unknown pressure", () => {
  const value = versionedInput();
  value.detonexContext.comparison_context.model_or_eos = "different";
  blocked(value, "insufficient_metadata", "initial_pressure");
  value.detonexContext.conditions.initial_temperature.value = 251;
  blocked(value, "input_mismatch", "initial_temperature");
  value.detonexOutput.value = null;
  blocked(value, "missing_detonex", "detonex_value");
  value.referenceOutput.value = null;
  blocked(value, "missing_reference", "reference_value");
});
test("BLOCKED_REPORT_REJECTS_ARITHMETIC_INJECTION for unknown pressure", () => {
  for (const field of ["difference", "percent_difference", "percent_difference_reason"]) {
    const result = report(versionedInput());
    result.comparisons[0][field] = field === "percent_difference_reason" ? null : 0;
    assert.equal(validateValidationReport(result).valid, false);
    assert.equal(matches(result.comparisons[0], reportSchema.$defs.comparison), false);
  }
});
test("HISTORICAL_REPORT_COMPATIBILITY remains unchanged", () => {
  const historical = report();
  delete historical.comparisons[0].gate;
  assert.deepEqual(validateValidationReport(historical), { valid: true, errors: [] });
  assert.equal(matches(historical.comparisons[0], reportSchema.$defs.comparison), true);
});
test("INPUT_IMMUTABILITY for valid and invalid versioned pressure contexts", () => {
  function freeze(value) {
    if (value && typeof value === "object") {
      Object.values(value).forEach(freeze);
      Object.freeze(value);
    }
    return value;
  }
  for (const version of ["1.0.0", "1.1.0"]) for (const unknown of [false, true]) {
    const value = versionedInput(version, unknown);
    const before = structuredClone(value);
    freeze(value);
    const first = validateDetonexComparisonContext(value.detonexContext);
    assert.deepEqual(validateDetonexComparisonContext(value.detonexContext), first);
    assert.deepEqual(evaluateComparisonGate(value), evaluateComparisonGate(value));
    assert.deepEqual(value, before);
  }
});
