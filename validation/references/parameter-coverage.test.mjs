import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

import { validateParameterCoverage } from "./validate-parameter-coverage.mjs";

const referencesRoot = fileURLToPath(new URL("./", import.meta.url));
const checker = join(referencesRoot, "check-parameter-coverage.mjs");
const specificationPath = join(referencesRoot, "parameter-coverage.json");
const specification = JSON.parse(await readFile(specificationPath, "utf8"));
const schema = JSON.parse(await readFile(
  new URL("./schema/parameter-coverage.schema.json", import.meta.url), "utf8",
));

function fixture() {
  return {
    schema_version: "1.0.0",
    specification_scope: "minimum_output_coverage",
    specification_status: "target_only",
    source_families: [{
      source_family_id: "synthetic_source",
      display_name: "Synthetic format",
      evidence_scope: "observed_output_structure_only",
      notes: "Benign metadata only.",
    }],
    parameters: [{
      parameter_id: "example_metric",
      display_name: "Example metric",
      category: "product_properties",
      data_shape: "scalar",
      requirement: "required_when_applicable",
      source_families: ["synthetic_source"],
      source_concepts: [{ source_family_id: "synthetic_source", concept_id: "example_metric" }],
      contexts: ["example_context"],
      observed_labels: ["Example label"],
      observed_units: ["example-unit"],
      unit_semantics: "Synthetic unit metadata only.",
      presentation: ["table"],
      notes: "Synthetic coverage only.",
    }],
    structured_outputs: [{
      structured_output_id: "example_series",
      display_name: "Example series",
      data_shape: "species_series",
      requirement: "required_when_applicable",
      source_families: ["synthetic_source"],
      dimensions: ["species"],
      dynamic_species: true,
      columns: [{
        column_id: "species_identifier",
        display_name: "Species identifier",
        observed_units: [],
        unit_semantics: "Text identifier.",
      }],
      related_parameter_ids: ["example_metric"],
      notes: "No fixed species or numerical examples.",
    }],
    visualizations: [{
      visualization_id: "example_visualization",
      display_name: "Example visualization",
      requirement: "required_when_applicable",
      source_or_requirement_origin: "synthetic_source",
      related_parameter_ids: ["example_metric"],
      related_structured_output_ids: ["example_series"],
      notes: "Presentation requirement only.",
    }],
  };
}

function invalid(value, diagnostic) {
  const result = validateParameterCoverage(value);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((error) => error.includes(diagnostic)), result.errors.join("\n"));
}

test("schema parses as draft 2020-12 and uses only the locally implemented keyword subset", () => {
  assert.equal(schema.$schema, "https://json-schema.org/draft/2020-12/schema");
  assert.equal(schema.properties.schema_version.const, "1.0.0");
  assert.equal(schema.properties.specification_scope.const, "minimum_output_coverage");
  assert.equal(schema.properties.specification_status.const, "target_only");
  const keywords = new Set([
    "$schema", "title", "description", "$defs", "$ref", "type", "const", "enum",
    "properties", "required", "additionalProperties", "items", "minItems", "uniqueItems", "pattern",
  ]);
  function visit(rule) {
    for (const key of Object.keys(rule)) assert.ok(keywords.has(key), "Unsupported keyword: " + key);
    if (rule.$ref) {
      assert.match(rule.$ref, /^#\/\$defs\/[a-zA-Z]+$/);
      assert.ok(Object.hasOwn(schema.$defs, rule.$ref.slice("#/$defs/".length)));
      assert.deepEqual(Object.keys(rule), ["$ref"]);
    }
    if (rule.type) assert.ok(["object", "array", "string", "boolean"].includes(rule.type));
    if (rule.type === "object") {
      assert.equal(rule.additionalProperties, false);
      assert.deepEqual(rule.required, Object.keys(rule.properties));
      Object.values(rule.properties).forEach(visit);
    }
    if (rule.type === "array") {
      assert.ok(Number.isInteger(rule.minItems) && rule.minItems >= 0);
      if (rule.uniqueItems) {
        const itemRule = rule.items.$ref ? schema.$defs[rule.items.$ref.slice("#/$defs/".length)] : rule.items;
        assert.equal(itemRule.type, "string", "Unique arrays must contain strings");
      }
      visit(rule.items);
    }
    if (rule.$defs) Object.values(rule.$defs).forEach(visit);
  }
  visit(schema);
});

test("repository specification validates", () => {
  assert.deepEqual(validateParameterCoverage(specification), { valid: true, errors: [] });
});

test("correct version and scope and a future synthetic source family pass", () => {
  assert.deepEqual(validateParameterCoverage(fixture()), { valid: true, errors: [] });
});

test("non-object specifications fail safely", () => {
  for (const value of [null, undefined, [], "metadata", true, 1]) invalid(value, "must be an object");
});

for (const [name, mutate, diagnostic] of [
  ["wrong version", (v) => { v.schema_version = "2.0.0"; }, "schema_version"],
  ["wrong scope", (v) => { v.specification_scope = "validation_result"; }, "specification_scope"],
  ["wrong target status", (v) => { v.specification_status = "validated"; }, "specification_status"],
  ["unexpected top-level field", (v) => { v.extra = "unexpected"; }, "extra is not allowed"],
  ["duplicate source ID", (v) => { v.source_families.push({ ...v.source_families[0] }); }, "source_family_id duplicates"],
  ["duplicate parameter ID", (v) => { v.parameters.push(structuredClone(v.parameters[0])); }, "parameter_id duplicates"],
  ["blank parameter ID", (v) => { v.parameters[0].parameter_id = " \t"; }, "parameter_id"],
  ["non-snake-case parameter ID", (v) => { v.parameters[0].parameter_id = "Bad-ID"; }, "parameter_id"],
  ["blank display name", (v) => { v.parameters[0].display_name = " \n"; }, "display_name"],
  ["invalid category", (v) => { v.parameters[0].category = "unknown"; }, "category"],
  ["invalid data shape", (v) => { v.parameters[0].data_shape = "unknown"; }, "data_shape"],
  ["invalid requirement", (v) => { v.parameters[0].requirement = "validated"; }, "requirement"],
  ["unknown parameter source", (v) => { v.parameters[0].source_families = ["missing_source"]; }, "references unknown ID"],
  ["empty observed label", (v) => { v.parameters[0].observed_labels = [""]; }, "observed_labels[0]"],
  ["empty observed unit", (v) => { v.parameters[0].observed_units = [" \t\n"]; }, "observed_units[0]"],
  ["invalid presentation", (v) => { v.parameters[0].presentation = ["unknown"]; }, "presentation[0]"],
  ["duplicate structured-output ID", (v) => { v.structured_outputs.push(structuredClone(v.structured_outputs[0])); }, "structured_output_id duplicates"],
  ["unknown structured-output parameter reference", (v) => { v.structured_outputs[0].related_parameter_ids = ["missing"]; }, "related_parameter_ids[0] references unknown ID"],
  ["unknown structured-output source", (v) => { v.structured_outputs[0].source_families = ["missing"]; }, "source_families[0] references unknown ID"],
  ["duplicate column ID", (v) => { v.structured_outputs[0].columns.push({ ...v.structured_outputs[0].columns[0] }); }, "column_id duplicates"],
  ["fixed species series", (v) => { v.structured_outputs[0].dynamic_species = false; }, "dynamic_species must be true"],
  ["dynamic provenance", (v) => { v.structured_outputs[0].data_shape = "provenance_record"; }, "dynamic_species must be true"],
  ["duplicate visualization ID", (v) => { v.visualizations.push(structuredClone(v.visualizations[0])); }, "visualization_id duplicates"],
  ["unknown visualization parameter reference", (v) => { v.visualizations[0].related_parameter_ids = ["missing"]; }, "related_parameter_ids[0] references unknown ID"],
  ["unknown visualization output reference", (v) => { v.visualizations[0].related_structured_output_ids = ["missing"]; }, "related_structured_output_ids[0] references unknown ID"],
  ["unknown visualization origin", (v) => { v.visualizations[0].source_or_requirement_origin = "missing"; }, "source_or_requirement_origin"],
  ["source concept attributed outside parameter sources", (v) => { v.parameters[0].source_concepts[0].source_family_id = "missing"; }, "must occur in this parameter's source_families"],
  ["duplicate source concept", (v) => { v.parameters[0].source_concepts.push({ ...v.parameters[0].source_concepts[0] }); }, "duplicates source concept"],
  ["missing source concept attribution", (v) => {
    v.source_families.push({ ...v.source_families[0], source_family_id: "other_source" });
    v.parameters[0].source_families.push("other_source");
  }, "missing attribution"],
]) {
  test(name + " is rejected", () => {
    const value = fixture();
    mutate(value);
    invalid(value, diagnostic);
  });
}

function metadataObjects(value) {
  return [
    value, value.source_families[0], value.parameters[0], value.parameters[0].source_concepts[0],
    value.structured_outputs[0], value.structured_outputs[0].columns[0], value.visualizations[0],
  ];
}

for (const field of ["tolerance", "expected_value", "target_value", "accuracy_percent", "validated"]) {
  test(field + " is rejected at every object level", () => {
    for (let index = 0; index < metadataObjects(fixture()).length; index++) {
      const value = fixture();
      metadataObjects(value)[index][field] = "forbidden synthetic metadata";
      invalid(value, field + " is not allowed");
    }
  });
}

test("every field in each contract object is required", () => {
  metadataObjects(fixture()).forEach((object, index) => {
    for (const key of Object.keys(object)) {
      const value = fixture();
      delete metadataObjects(value)[index][key];
      invalid(value, key + " is required");
    }
  });
});

test("required collections reject empty and non-array values", () => {
  for (const key of ["source_families", "parameters", "structured_outputs", "visualizations"]) {
    for (const replacement of [[], null, {}, "entries"]) invalid({ ...fixture(), [key]: replacement }, key);
  }
});

test("malformed nested objects are rejected without throwing", () => {
  for (const key of ["source_families", "parameters", "structured_outputs", "visualizations"]) {
    for (const entry of [null, [], "entry", 1]) invalid({ ...fixture(), [key]: [entry] }, key + "[0] must be an object");
  }
  const value = fixture();
  value.parameters[0].source_concepts = [null];
  invalid(value, "source_concepts[0] must be an object");
  value.parameters[0].source_concepts = fixture().parameters[0].source_concepts;
  value.structured_outputs[0].columns = [null];
  invalid(value, "columns[0] must be an object");
});

test("identifier grammar rejects whitespace, trailing newline, punctuation, and empty segments", () => {
  for (const id of ["", " ", "example_metric\n", "two__parts", "_leading", "trailing_", "1metric", "metric-name", "mé trique"]) {
    const value = fixture();
    value.parameters[0].parameter_id = id;
    invalid(value, "parameter_id");
  }
});

test("metadata primitive types and duplicate string-list entries are enforced", () => {
  for (const [field, replacement] of [
    ["display_name", false], ["observed_labels", [null]], ["observed_units", [1]],
    ["contexts", [""]], ["presentation", []], ["notes", " "], ["unit_semantics", ""],
    ["source_families", ["synthetic_source", "synthetic_source"]],
  ]) {
    const value = fixture();
    value.parameters[0][field] = replacement;
    invalid(value, field);
  }
  const value = fixture();
  value.structured_outputs[0].dynamic_species = "true";
  invalid(value, "must be a boolean");
});

test("unprovided literal labels and units may remain empty arrays with explicit semantics", () => {
  const value = fixture();
  value.parameters[0].observed_labels = [];
  value.parameters[0].observed_units = [];
  value.parameters[0].unit_semantics = "Unresolved: exact unit not supplied.";
  assert.equal(validateParameterCoverage(value).valid, true);
});

test("validation error order is stable even when unexpected keys have different insertion order", () => {
  const left = { ...fixture(), z_unexpected: "z", a_unexpected: "a" };
  const right = { a_unexpected: "a", ...fixture(), z_unexpected: "z" };
  left.parameters[0].display_name = "";
  right.parameters[0].display_name = "";
  const result = validateParameterCoverage(left);
  assert.deepEqual(result, validateParameterCoverage(right));
  assert.deepEqual(result.errors, [
    "specification.a_unexpected is not allowed",
    "specification.z_unexpected is not allowed",
    "specification.parameters[0].display_name must be nonblank text",
  ]);
});

function run(args, cwd = referencesRoot) {
  const result = spawnSync(process.execPath, [checker, ...args], { encoding: "utf8", cwd });
  assert.equal(result.error, undefined);
  return result;
}

function assertFailure(result, diagnostic) {
  assert.equal(result.status, 1);
  assert.equal(result.stdout, "");
  assert.ok(result.stderr.includes(diagnostic), result.stderr);
}

async function withInput(contents, callback) {
  const directory = await mkdtemp(join(referencesRoot, ".parameter-coverage-test-"));
  const path = join(directory, "input.json");
  try {
    await writeFile(path, contents);
    await callback(path, directory);
  } finally {
    assert.equal(dirname(resolve(directory)), resolve(referencesRoot));
    assert.ok(directory.startsWith(join(referencesRoot, ".parameter-coverage-test-")));
    await rm(directory, { recursive: true, force: true });
  }
}

test("checker accepts repository specification with deterministic exact array counts", () => {
  const result = run([specificationPath]);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stderr, "");
  assert.equal(result.stdout, [
    "OK: parameter coverage specification valid",
    "Parameters: " + specification.parameters.length,
    "Structured outputs: " + specification.structured_outputs.length,
    "Visualizations: " + specification.visualizations.length,
    "Source families: " + specification.source_families.length,
    "",
  ].join("\n"));
});

test("checker rejects malformed JSON with no stdout", async () => {
  await withInput("{ malformed", (path) => assertFailure(run([path]), "Unable to read or parse parameter coverage"));
});

test("checker rejects invalid specification with the specific validation diagnostic", async () => {
  const value = fixture();
  value.parameters[0].display_name = "";
  await withInput(JSON.stringify(value), (path) => {
    const result = run([path]);
    assertFailure(result, "Parameter coverage failed validation");
    assert.match(result.stderr, /parameters\[0\]\.display_name must be nonblank text/);
  });
});

test("checker reports unreadable input without success stdout", async () => {
  await withInput("{}", (path) => assertFailure(run([path + ".missing"]), "Unable to read or parse parameter coverage"));
});

test("checker reports usage for missing or excess arguments", () => {
  for (const args of [[], ["one", "two"], [""]]) {
    const result = run(args);
    assert.equal(result.status, 2);
    assert.equal(result.stdout, "");
    assert.match(result.stderr, /Usage:/);
  }
});

test("checker resolves input relative to caller and loads contract independently of cwd", async () => {
  await withInput(JSON.stringify(fixture()), (_path, directory) => {
    const result = run(["input.json"], directory);
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stderr, "");
    assert.equal(result.stdout, "OK: parameter coverage specification valid\nParameters: 1\nStructured outputs: 1\nVisualizations: 1\nSource families: 1\n");
  });
});

const ceaConcepts = [
  "pressure", "temperature", "density", "enthalpy", "internal_energy", "gibbs_energy", "entropy",
  "moles_per_mass_or_reciprocal_molecular_quantity", "molecular_weight",
  "log_volume_pressure_derivative_at_constant_temperature",
  "log_volume_temperature_derivative_at_constant_pressure", "specific_heat_cp", "specific_heat_ratio",
  "sound_velocity", "mach_number", "pressure_ratio", "viscosity", "equilibrium_specific_heat_cp",
  "equilibrium_thermal_conductivity", "equilibrium_prandtl_number", "frozen_specific_heat_cp",
  "frozen_thermal_conductivity", "frozen_prandtl_number", "area_ratio", "characteristic_velocity",
  "thrust_coefficient", "vacuum_impulse_velocity", "specific_impulse_velocity_form",
];
const exploConcepts = [
  "reactant_molecular_weight", "reactant_density", "initial_pressure", "oxygen_balance",
  "enthalpy_of_formation", "energy_of_formation", "heat_of_detonation", "detonation_temperature",
  "detonation_pressure", "detonation_velocity", "particle_velocity", "sound_velocity", "product_density",
  "product_specific_volume", "detonation_gamma", "gaseous_product_amount", "condensed_product_amount",
  "gas_volume_at_stp", "mean_molecular_mass_gaseous_products", "mean_molecular_mass_condensed_products",
  "mean_molecular_mass_all_products", "product_entropy", "product_internal_energy_mass_basis",
  "product_internal_energy_volume_basis", "compression_energy_mass_basis", "compression_energy_volume_basis",
];

test("all supplied concepts are covered exactly once with no invented source-family claims", () => {
  assert.deepEqual(specification.source_families.map((s) => s.source_family_id), [
    "nasa_cea_example", "explo5_example",
  ]);
  for (const [source, expected] of [["nasa_cea_example", ceaConcepts], ["explo5_example", exploConcepts]]) {
    const actual = specification.parameters.flatMap((p) => p.source_concepts)
      .filter((c) => c.source_family_id === source).map((c) => c.concept_id);
    assert.deepEqual(actual.sort(), [...expected].sort());
  }
  assert.equal(specification.parameters.length, 49);
  assert.equal(specification.structured_outputs.length, 8);
  assert.equal(specification.visualizations.length, 10);
  const definitions = [...specification.parameters, ...specification.structured_outputs];
  assert.equal(definitions.filter((d) => d.source_families.includes("nasa_cea_example")).length, 30);
  assert.equal(definitions.filter((d) => d.source_families.includes("explo5_example")).length, 33);
  assert.equal(definitions.filter((d) => d.source_families.length === 2).length, 6);
});

test("shared canonical quantities retain station and CJ contexts without alias duplicates", () => {
  const aliases = {
    detonation_temperature: "temperature", detonation_pressure: "pressure",
    product_density: "density", product_entropy: "entropy", sound_velocity: "sound_velocity",
  };
  for (const [concept, id] of Object.entries(aliases)) {
    const entry = specification.parameters.find((p) => p.parameter_id === id);
    assert.deepEqual(entry.contexts, ["chamber", "throat", "exit", "cj"]);
    assert.ok(entry.source_concepts.some((c) => c.source_family_id === "explo5_example" && c.concept_id === concept));
    if (concept !== id) assert.ok(!specification.parameters.some((p) => p.parameter_id === concept));
  }
  for (const station of ["chamber", "throat", "exit", "cj"]) {
    assert.ok(!specification.parameters.some((p) => p.parameter_id === station));
  }
  for (const id of ["internal_energy", "product_internal_energy_mass_basis", "product_internal_energy_volume_basis",
    "compression_energy_mass_basis", "compression_energy_volume_basis"]) {
    assert.ok(specification.parameters.some((p) => p.parameter_id === id));
  }
});

test("CEA literal labels, reaction assumptions, and unresolved velocity-form Isp semantics are retained", () => {
  for (const [id, label] of [
    ["pressure", "P"], ["temperature", "T"], ["density", "RHO"], ["enthalpy", "H"],
    ["internal_energy", "U"], ["gibbs_energy", "G"], ["entropy", "S"],
    ["moles_per_mass_or_reciprocal_molecular_quantity", "M, (1/n)"], ["molecular_weight", "MW"],
    ["molecular_weight", "MOL WT"], ["log_volume_pressure_derivative_at_constant_temperature", "(dLV/dLP)t"],
    ["log_volume_temperature_derivative_at_constant_pressure", "(dLV/dLT)p"], ["specific_heat_cp", "Cp"],
    ["specific_heat_ratio", "GAMMAs"], ["sound_velocity", "SON VEL"], ["mach_number", "MACH NUMBER"],
    ["pressure_ratio", "Pinf/P"], ["viscosity", "VISC"], ["area_ratio", "Ae/At"],
    ["characteristic_velocity", "CSTAR"], ["thrust_coefficient", "CF"],
    ["vacuum_impulse_velocity", "Ivac"], ["specific_impulse_velocity_form", "Isp"],
  ]) assert.ok(specification.parameters.find((p) => p.parameter_id === id).observed_labels.includes(label));
  for (const p of specification.parameters.filter((p) => p.parameter_id.startsWith("equilibrium_"))) {
    assert.match(p.notes, /WITH EQUILIBRIUM REACTIONS/);
  }
  for (const p of specification.parameters.filter((p) => p.parameter_id.startsWith("frozen_"))) {
    assert.match(p.notes, /WITH FROZEN REACTIONS/);
  }
  const isp = specification.parameters.find((p) => p.parameter_id === "specific_impulse_velocity_form");
  assert.match(isp.unit_semantics, /Velocity form/);
  assert.match(isp.unit_semantics, /exact velocity unit unresolved/);
  assert.match(isp.unit_semantics, /Do not reinterpret or convert Isp to seconds/);
  assert.ok(specification.parameters.every((p) => p.observed_units.length === 0));
});

test("species rows are dynamic and retain composition column bases without species lists", () => {
  const outputs = specification.structured_outputs.filter((o) => o.data_shape === "species_series");
  assert.deepEqual(outputs.map((o) => o.structured_output_id), ["species_mole_fractions", "detonation_product_composition"]);
  assert.ok(outputs.every((o) => o.dynamic_species === true && o.dimensions.includes("species")));
  assert.ok(outputs[0].dimensions.includes("station"));
  assert.deepEqual(outputs[1].columns.map((c) => c.column_id), [
    "species_identifier", "mol_per_mol_source", "mol_per_mass_source", "mole_percent", "mass_percent",
  ]);
  assert.deepEqual(outputs[1].columns[1].observed_units, ["mol/mol explosive"]);
  assert.deepEqual(outputs[1].columns[2].observed_units, ["mol/kg source"]);
  assert.match(outputs[1].notes, /excluded\/not-considered species/);
  assert.match(outputs[1].notes, /without treating them as zero/);
});

test("all provenance and warning concepts are present without prescribing settings or constants", () => {
  for (const id of [
    "thermochemical_database_identifier", "equation_of_state_identifier", "model_or_activity_identifier",
    "model_constant_set_identifier", "convergence_settings",
  ]) {
    const output = specification.structured_outputs.find((o) => o.structured_output_id === id);
    assert.equal(output.data_shape, "provenance_record");
    assert.equal(output.requirement, "context_metadata");
  }
  const warnings = specification.structured_outputs.find((o) => o.structured_output_id === "calculation_warnings");
  assert.equal(warnings.requirement, "diagnostic_metadata");
  for (const text of ["convergence", "throat", "species-limit", "excluded/not-considered", "must not become zero"]) {
    assert.ok(warnings.notes.includes(text));
  }
});

test("all target visualization families exist and curves require a validated supporting model", () => {
  assert.deepEqual(specification.visualizations.map((v) => v.visualization_id), [
    "thermodynamic_station_comparison", "transport_station_comparison", "rocket_performance_summary",
    "species_composition", "cj_detonation_summary", "detonation_product_composition",
    "reference_value_comparison", "validation_difference", "shock_adiabat_curve", "expansion_isentrope_curve",
  ]);
  for (const v of specification.visualizations.slice(-4)) {
    assert.equal(v.source_or_requirement_origin, "user_requirement");
  }
  for (const v of specification.visualizations.slice(-2)) {
    assert.equal(v.requirement, "required_when_supported_by_validated_model");
  }
});

test("repository metadata contains no numeric results, targets, tolerances, or hard-coded species fields", () => {
  const forbidden = new Set([
    "value", "values", "result", "results", "expected_value", "reference_value", "target_value",
    "tolerance", "accuracy_percent", "validated", "composition", "formulation", "species_list", "constants",
  ]);
  function visit(value) {
    assert.notEqual(typeof value, "number", "Coverage metadata must not contain numerical examples");
    if (Array.isArray(value)) value.forEach(visit);
    else if (value !== null && typeof value === "object") {
      for (const [key, entry] of Object.entries(value)) {
        assert.ok(!forbidden.has(key), "Forbidden result/data field: " + key);
        visit(entry);
      }
    }
  }
  visit(specification);
});

test("Markdown parameter matrix exactly agrees with every JSON row and column", async () => {
  const document = await readFile(new URL("./PARAMETER_COVERAGE.md", import.meta.url), "utf8");
  const start = "<!-- parameter-matrix:start -->";
  const end = "<!-- parameter-matrix:end -->";
  assert.equal(document.split(start).length, 2);
  assert.equal(document.split(end).length, 2);
  const expected = [
    "| Canonical ID | Display name | Category | CEA example | EXPLO5 example | Observed units | Presentation | Requirement |",
    "| --- | --- | --- | --- | --- | --- | --- | --- | --- |",
    ...specification.parameters.map((p) => "| " + [
      p.parameter_id, p.display_name, p.category,
      p.source_families.includes("nasa_cea_example") ? "yes" : "—",
      p.source_families.includes("explo5_example") ? "yes" : "—",
      p.observed_units.length ? p.observed_units.join(", ") : "unresolved",
      p.presentation.join(", "), p.requirement,
    ].join(" | ") + " |"),
  ].join("\n");
  assert.equal(document.split(start)[1].split(end)[0].trim().replaceAll("\r\n", "\n"), expected);
  for (const output of specification.structured_outputs) {
    assert.ok(document.includes("| " + [output.structured_output_id, output.data_shape,
      output.source_families.join(", "), output.requirement].join(" | ") + " |"));
  }
  for (const visualization of specification.visualizations) {
    assert.ok(document.includes("| " + [visualization.visualization_id,
      visualization.source_or_requirement_origin, visualization.requirement].join(" | ") + " |"));
  }
});
