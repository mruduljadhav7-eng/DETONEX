import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import test from "node:test";

const root = new URL("../../../", import.meta.url);
const bkwPath = "services/ballistics-engine/app/services/bkw_eos.py";
const entropyPath = "services/ballistics-engine/app/services/detonation.py";
const neutralPath = "services/ballistics-engine/app/services/thermo_nasa7.py";
const neutral = (await readFile(new URL(neutralPath, root), "utf8")).replaceAll("\r\n", "\n");
const baseline = "5e4d60b9565586dd586ed0cf8aee8286d890b572";
const fromBaseline = (path) => execFileSync("git", ["show", baseline + ":" + path], { cwd: root, encoding: "utf8" }).replaceAll("\r\n", "\n");
const oldBkw = fromBaseline(bkwPath);
const oldEntropy = fromBaseline(entropyPath);
const registryText = await readFile(new URL("n2-nasa7-g8-02.json", import.meta.url), "utf8");
const registry = JSON.parse(registryText);
const bkwBytes = await readFile(new URL(bkwPath, root));
const entropyBytes = await readFile(new URL(entropyPath, root));
const bkw = bkwBytes.toString("utf8").replaceAll("\r\n", "\n");
const entropy = entropyBytes.toString("utf8").replaceAll("\r\n", "\n");
const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");
const evidenceBasis = "user_supplied_external_verification_checkpoint_60A_2";
const auditEvidenceBasis = "public_provenance_audit_checkpoint_60B_2";
const canteraRevision = "4a8358eb80cfeb50474386b5f9ec0b3a83519889";

// Supplied checkpoint literals, used only for identity checks, never evaluated
// as a polynomial. The separate source reader below reads the actual table.
const low = [3.53100528, -1.23660988e-4, -5.02999433e-7, 2.43530612e-9,
  -1.40881235e-12, -1.04697628e3, 2.96747038];
const high = [2.95257637, 1.39690040e-3, -4.92631603e-7, 7.86010195e-11,
  -4.60755204e-15, -9.23948688e2, 5.87188762];

function readN2Table(source) {
  // A deliberately narrow source-text reader, not a Python evaluator. Fail
  // closed if the actual table or its two literal tuples change structure.
  const tables = [...source.matchAll(/^_NASA7:[^\n]*= \{\n([\s\S]*?)^\}/gm)];
  assert.equal(tables.length, 1, "expected exactly one _NASA7 table");
  const entries = [...tables[0][1].matchAll(
    /^ {4}"N2": \(\s*\(([^()]*)\),\s*\(([^()]*)\),\s*\),$/gm,
  )];
  assert.equal(entries.length, 1, "expected exactly one literal N2 entry");
  function tuple(text) {
    const tokens = text.split(",").map((token) => token.trim());
    assert.equal(tokens.length, 7, "expected seven coefficients");
    for (const token of tokens) {
      assert.match(token, /^[+-]?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?$/);
      assert.ok(Number.isFinite(Number(token)));
    }
    return tokens.map(Number);
  }
  return { high: tuple(entries[0][1]), low: tuple(entries[0][2]) };
}

function assertMatchesSource(record, source) {
  const actual = readN2Table(source);
  assert.deepEqual(record.implementation.low_coefficients, actual.low, "low tuple differs from source");
  assert.deepEqual(record.implementation.high_coefficients, actual.high, "high tuple differs from source");
}

function functionSource(source, name) {
  const start = source.indexOf("\ndef " + name + "(");
  assert.notEqual(start, -1, "missing function " + name);
  const end = source.indexOf("\ndef ", start + 1);
  return source.slice(start, end === -1 ? undefined : end);
}

// Closed field sets at every object level keep this single record strict
// without introducing a runtime schema/validator or a general registry API.
const fields = {
  "$": ["schema_version", "record_id", "species", "scientific_quantity_family", "implementation",
    "helper_selection", "external_matches", "documentary_attributions", "standard_pressure",
    "original_source", "known_non_equivalences", "limitations"],
  "$.implementation": ["file", "symbol", "coefficient_model", "temperature_ranges", "breakpoint",
    "coefficient_order", "table_tuple_order", "low_coefficients", "high_coefficients"],
  "$.implementation.temperature_ranges": ["unit", "low", "high"],
  "$.implementation.breakpoint": ["value", "unit"],
  "$.helper_selection[]": ["file", "symbol", "high_condition", "at_breakpoint"],
  "$.external_matches[]": ["repository", "file", "species", "model", "source_note", "temperature_ranges_K",
    "match_status", "evidence_basis", "repository_revision", "notes"],
  "$.documentary_attributions[]": ["file", "repository_comment", "status"],
  "$.standard_pressure": ["status", "scope", "established_value", "established_unit", "evidence", "external_evidence_basis"],
  "$.standard_pressure.evidence[]": ["context", "statement"],
  "$.original_source": ["status", "notes"],
  "$.known_non_equivalences": ["nist_srd69_chase_1998", "cantera_nasa_gas", "nasa_glenn_2002_exact_dataset_identity"],
  "$.known_non_equivalences.nist_srd69_chase_1998": ["status", "dataset", "reference_state", "reference_molecular_weight", "case_files", "notes"],
  "$.known_non_equivalences.nist_srd69_chase_1998.reference_molecular_weight": ["value", "unit"],
  "$.known_non_equivalences.cantera_nasa_gas": ["status", "repository", "file", "species", "model", "example_discrepancy", "evidence_basis", "notes"],
  "$.known_non_equivalences.cantera_nasa_gas.example_discrepancy": ["coefficient", "detonex", "cantera_nasa_gas"],
  "$.known_non_equivalences.nasa_glenn_2002_exact_dataset_identity": ["status", "notes"],
};

function assertFields(value, path = "$") {
  if (Array.isArray(value)) value.forEach((child) => assertFields(child, path + "[]"));
  else if (value !== null && typeof value === "object") {
    assert.ok(Object.hasOwn(fields, path), "unexpected object at " + path);
    assert.deepEqual(Object.keys(value).sort(), [...fields[path]].sort(), path);
    for (const [key, child] of Object.entries(value)) assertFields(child, path + "." + key);
  }
}

function assertNoFields(pattern, value = registry) {
  if (Array.isArray(value)) value.forEach((child) => assertNoFields(pattern, child));
  else if (value !== null && typeof value === "object") {
    for (const [key, child] of Object.entries(value)) {
      assert.doesNotMatch(key, pattern);
      assertNoFields(pattern, child);
    }
  }
}

test("registry parses as a closed provenance record", () => {
  assertFields(registry);
  assert.equal(registry.record_id, "n2-nasa7-g8-02");
  assert.equal(registry.scientific_quantity_family, "single_species_standard_state_thermochemistry");
});

test("unknown fields are rejected at every object level", () => {
  for (const path of Object.keys(fields)) {
    const copy = structuredClone(registry);
    let object = copy;
    for (const segment of path.split(".").slice(1)) {
      object = segment.endsWith("[]") ? object[segment.slice(0, -2)][0] : object[segment];
    }
    object.unexpected = true;
    assert.throws(() => assertFields(copy), assert.AssertionError, path);
  }
});

test("schema version is exactly 1.0.0", () => assert.equal(registry.schema_version, "1.0.0"));
test("species is N2", () => assert.equal(registry.species, "N2"));
test("coefficient model is NASA7", () => assert.equal(registry.implementation.coefficient_model, "NASA7"));
test("low range is 200-1000 K", () => {
  assert.equal(registry.implementation.temperature_ranges.unit, "K");
  assert.deepEqual(registry.implementation.temperature_ranges.low, [200, 1000]);
});
test("high range is 1000-6000 K", () => assert.deepEqual(registry.implementation.temperature_ranges.high, [1000, 6000]));
test("table breakpoint is 1000 K", () => assert.deepEqual(registry.implementation.breakpoint, { value: 1000, unit: "K" }));
test("low tuple matches all seven supplied coefficients exactly", () => assert.deepEqual(registry.implementation.low_coefficients, low));
test("high tuple matches all seven supplied coefficients exactly", () => assert.deepEqual(registry.implementation.high_coefficients, high));

test("all 14 registry coefficients match the actual current _NASA7 N2 table", () => {
  assert.equal(registry.implementation.file, neutralPath);
  assert.equal(registry.implementation.symbol, '_NASA7["N2"]');
  assert.deepEqual(registry.implementation.coefficient_order, ["a1", "a2", "a3", "a4", "a5", "a6", "a7"]);
  assert.deepEqual(registry.implementation.table_tuple_order, ["high", "low"]);
  assertMatchesSource(registry, neutral);
  assert.match(neutral, /# Format: species → \(hi_7_coeffs, lo_7_coeffs\)/);
  assert.match(neutral, /# hi valid 1000–6000 K; lo valid 200–1000 K\./);
});

test("the coefficient guard rejects a change to each of the 14 registry coefficients", () => {
  for (const range of ["low_coefficients", "high_coefficients"]) {
    for (let index = 0; index < 7; index++) {
      const copy = structuredClone(registry);
      copy.implementation[range][index] = 0;
      assert.throws(() => assertMatchesSource(copy, neutral), /tuple differs from source/);
    }
  }
});

test("the source reader rejects absent or nonliteral N2 coefficients", () => {
  assert.throws(() => readN2Table(neutral.replace('    "N2": (', '    "absent": (')), /literal N2 entry/);
  assert.throws(() => readN2Table(neutral.replace("2.95257637", "unresolved_coefficient")), assert.AssertionError);
});

test("external match repository is exactly Cantera/cantera", () => {
  assert.equal(registry.external_matches.length, 1);
  assert.equal(registry.external_matches[0].repository, "Cantera/cantera");
});
test("external match identifies the supplied file, species, model and ranges", () => {
  const match = registry.external_matches[0];
  assert.equal(match.file, "data/SiF4_NH3_mec.yaml");
  assert.equal(match.species, "N2");
  assert.equal(match.model, "NASA7");
  assert.deepEqual(match.temperature_ranges_K, [200, 1000, 6000]);
});
test("external source note is exactly G8/02", () => assert.equal(registry.external_matches[0].source_note, "G8/02"));
test("external status is scoped to exact numerical identity", () => {
  const match = registry.external_matches[0];
  assert.equal(match.match_status, "external_exact_numerical_match");
  assert.equal(match.evidence_basis, auditEvidenceBasis);
  assert.equal(match.repository_revision, canteraRevision);
  assert.match(match.notes, /does not establish original scientific authorship/);
  assert.match(match.notes, /release v3\.2\.0/);
  assert.ok(match.notes.includes("https://github.com/Cantera/cantera/blob/" + canteraRevision + "/data/SiF4_NH3_mec.yaml"));
  assert.match(match.notes, /established by checkpoint 60B\.2 and preserved by 60B\.2A/);
});

test("original-source provenance remains unresolved", () => {
  assert.equal(registry.original_source.status, "unresolved");
  assert.match(registry.original_source.notes, /not evidence of the copy's lineage/);
});
test("DETONEX standard pressure remains unresolved with no assigned value or unit", () => {
  const pressure = registry.standard_pressure;
  assert.equal(pressure.status, "unresolved");
  assert.equal(pressure.scope, "detonex_embedded_record");
  assert.equal(pressure.established_value, null);
  assert.equal(pressure.established_unit, null);
  assert.equal(pressure.external_evidence_basis, auditEvidenceBasis);
  assert.deepEqual(pressure.evidence.map((item) => item.context), ["detonex_entropy_helper", "nasa_glenn_2002", "cantera_nasa7_yaml"]);
  assert.match(pressure.evidence[0].statement, /no explicit numerical standard-pressure metadata/);
  assert.match(pressure.evidence[1].statement, /1 bar.*cannot simply be assigned/);
  assert.match(pressure.evidence[2].statement, /1 atm.*cannot simply be assigned/);
});
test("NIST equivalence remains not established", () => {
  assert.equal(registry.known_non_equivalences.nist_srd69_chase_1998.status, "not_established");
});
test("NASA Glenn 2002 exact-dataset identity remains not established", () => {
  assert.equal(registry.known_non_equivalences.nasa_glenn_2002_exact_dataset_identity.status, "not_established");
});
test("Cantera nasa_gas identity is explicitly not equal", () => {
  const other = registry.known_non_equivalences.cantera_nasa_gas;
  assert.equal(other.status, "not_equal_to_current_record");
  assert.equal(other.repository, "Cantera/cantera");
  assert.equal(other.file, "data/nasa_gas.yaml");
  assert.equal(other.species, "N2");
  assert.equal(other.model, "NASA7");
  assert.equal(other.evidence_basis, evidenceBasis);
  assert.match(other.notes, /Neither record is asserted to be scientifically superior/);
});
test("the supplied low a7 discrepancy prevents nasa_gas relabelling", () => {
  const example = registry.known_non_equivalences.cantera_nasa_gas.example_discrepancy;
  assert.deepEqual(example, { coefficient: "low_a7", detonex: 2.96747038, cantera_nasa_gas: 2.96747468 });
  assert.equal(example.detonex, readN2Table(neutral).low[6]);
  assert.notEqual(example.detonex, example.cantera_nasa_gas);
});

test("repository source comments remain general documentary attributions", () => {
  assert.deepEqual(registry.documentary_attributions, [
    { file: neutralPath, repository_comment: "NASA-7 polynomial data (McBride & Gordon 1993; NIST-JANAF 4th ed.)", status: "documented_general_source_only" },
    { file: bkwPath, repository_comment: "McBride & Gordon (1993) NASA RP-1311-I.", status: "documented_general_source_only" },
  ]);
  for (const item of registry.documentary_attributions) assert.ok((item.file === neutralPath ? neutral : bkw).includes(item.repository_comment));
});

test("helper metadata preserves the distinct existing 1000 K branches without executing them", () => {
  assert.deepEqual(registry.helper_selection, [
    { file: neutralPath, symbol: "_nasa7_s0_J_mol_K", high_condition: "T_K > 1000.0", at_breakpoint: "low" },
    { file: bkwPath, symbol: "_gibbs_mu_ideal", high_condition: "T >= 1000.0", at_breakpoint: "high" },
    { file: bkwPath, symbol: "_h_kj_mol", high_condition: "T >= 1000.0", at_breakpoint: "high" },
  ]);
  assert.match(entropy, /_NASA7 as _BKW_NASA7,/);
  for (const helper of registry.helper_selection) {
    const body = functionSource(helper.file === bkwPath ? bkw : neutral, helper.symbol);
    assert.ok(body.includes("hi if " + helper.high_condition + " else lo"));
    assert.match(body, /hi, lo = (?:entry|lo_hi)/);
  }
});

test("registry has no tolerance fields", () => assertNoFields(/tolerance|threshold|acceptance/i));
test("registry has no scientific pass/fail fields", () => assertNoFields(/pass|fail/i));
test("registry has no accuracy fields", () => assertNoFields(/accuracy/i));
test("registry has no calculated properties, results, or comparison artifacts", () => {
  assertNoFields(/calculated|computed|result|output|comparison_context|difference|error|specific_heat|enthalpy|entropy|gibbs_energy/i);
  // Every numeric location is documentary metadata or a copied coefficient.
  const numericPaths = new Set([
    "$.implementation.temperature_ranges.low[]", "$.implementation.temperature_ranges.high[]",
    "$.implementation.breakpoint.value", "$.implementation.low_coefficients[]", "$.implementation.high_coefficients[]",
    "$.external_matches[].temperature_ranges_K[]",
    "$.known_non_equivalences.nist_srd69_chase_1998.reference_molecular_weight.value",
    "$.known_non_equivalences.cantera_nasa_gas.example_discrepancy.detonex",
    "$.known_non_equivalences.cantera_nasa_gas.example_discrepancy.cantera_nasa_gas",
  ]);
  function inspect(value, path = "$") {
    if (Array.isArray(value)) value.forEach((child) => inspect(child, path + "[]"));
    else if (value !== null && typeof value === "object") {
      for (const [key, child] of Object.entries(value)) inspect(child, path + "." + key);
    } else if (typeof value === "number") assert.ok(numericPaths.has(path), path);
  }
  inspect(registry);
});

const expectedLimitations = [
  "Provenance metadata only; no numerical comparison is authorized by this registry.",
  "No accuracy claim is made.",
  "No continuity claim is made at the coefficient-table breakpoint.",
  "Declared table ranges and individual helper branch behavior are distinct; the helpers do not enforce the declared ranges.",
  "A future adapter may document a standard-pressure interpretation only after separate review.",
  "No scientific property was evaluated and no recorded output or comparison context was generated.",
  "Complete DETONEX standard-state definition and entropy reference-state definition remain unresolved; published-record attribution does not establish standard-state pressure or entropy baseline identity.",
  "Reaction-direction / heat-release sign convention is not applicable to this single-species standard molar entropy quantity. This narrow qualification follows the documented S0(T) quantity and NASA7 entropy expression (Burcat and Ruscic introduction, revised April 2017, equation 3: https://respecth.elte.hu/burcat/Introduction%202005_.pdf); it does not resolve pressure, standard-state pressure, entropy baseline, or reference state. Recorded-output metadata is unchanged.",
  "Comparison-case association and scientific comparison eligibility remain not established. Accuracy remains unestablished; no accuracy claim is made.",
];

function assertProvenanceLimits(record) {
  assert.equal(record.original_source.status, "unresolved");
  assert.match(record.original_source.notes, /Original source lineage and DETONEX acquisition history remain unresolved\./);
  assert.match(record.original_source.notes, /published-record attribution only, not the exact original NASA release, DETONEX acquisition history, entropy baseline identity, or NIST dataset identity\./);
  assert.equal(record.standard_pressure.status, "unresolved");
  assert.equal(record.standard_pressure.established_value, null);
  assert.equal(record.standard_pressure.established_unit, null);
  assert.equal(record.known_non_equivalences.nist_srd69_chase_1998.status, "not_established");
  assert.match(record.known_non_equivalences.nist_srd69_chase_1998.notes, /comparison-case association remains not established\./);
  assert.equal(record.known_non_equivalences.nasa_glenn_2002_exact_dataset_identity.status, "not_established");
  const match = record.external_matches[0];
  assert.equal(match.match_status, "external_exact_numerical_match");
  assert.match(match.notes, /Cantera is not established as the original source\./);
  assert.match(match.notes, /Its default reference pressure is not inherited by DETONEX\./);
  assert.match(match.notes, /An exact numerical coefficient match does not establish scientific equivalence or NIST dataset identity\./);
  assert.match(record.standard_pressure.evidence[1].statement, /Neither report is established as the exact two-region NASA7 tuple source\./);
  assert.deepEqual(record.limitations, expectedLimitations);
}

test("published attribution preserves the report identity and scopes TSIV to its annotation", () => {
  const notes = registry.original_source.notes;
  for (const text of ["Burcat and Ruscic", "Third Millennium Ideal Gas and Condensed Phase Thermochemical Database for Combustion with Updates from Active Thermochemical Tables",
    "ANL-05/20 / TAE 960 (2005)", "Table 4, printed page 259", "https://publications.anl.gov/anlpubs/2005/07/53802.pdf",
    "all fourteen matching coefficients", "CAS 7727-37-9", "G 8/02", "REF=TSIV beside the formation-enthalpy statement",
    "G(L) to NASA Glenn (formerly Lewis)"]) assert.ok(notes.includes(text), text);
  const nasa = registry.standard_pressure.evidence[1].statement;
  for (const text of ["NASA TM-4513", "NASA/TP-2002-211556", "family-level standard-state and thermodynamic conventions",
    "https://ntrs.nasa.gov/api/citations/19940013151/downloads/19940013151.pdf",
    "https://ntrs.nasa.gov/api/citations/20020085330/downloads/20020085330.pdf"]) assert.ok(nasa.includes(text), text);
});

test("provenance guards preserve unresolved claims and narrow sign qualification", () => {
  assertProvenanceLimits(registry);
});

test("provenance guards reject promotion of evidence into resolved or equivalent claims", () => {
  const promotions = [
    ["original source", (r) => { r.original_source.status = "resolved"; }],
    ["acquisition history", (r) => { r.original_source.notes = r.original_source.notes.replace("history remain unresolved", "history are resolved"); }],
    ["standard pressure status", (r) => { r.standard_pressure.status = "resolved"; }],
    ["assigned standard pressure", (r) => { r.standard_pressure.established_value = 1; r.standard_pressure.established_unit = "bar"; }],
    ["standard/reference state", (r) => { r.limitations[6] = "Complete standard-state and entropy reference-state definitions are resolved."; }],
    ["sign resolves reference state", (r) => { r.limitations[7] = r.limitations[7].replace("it does not resolve", "it resolves"); }],
    ["NIST dataset", (r) => { r.known_non_equivalences.nist_srd69_chase_1998.status = "resolved"; }],
    ["NASA dataset", (r) => { r.known_non_equivalences.nasa_glenn_2002_exact_dataset_identity.status = "resolved"; }],
    ["Cantera original source", (r) => { r.external_matches[0].notes = r.external_matches[0].notes.replace("Cantera is not established", "Cantera is established"); }],
    ["Cantera pressure inheritance", (r) => { r.external_matches[0].notes = r.external_matches[0].notes.replace("is not inherited", "is inherited"); }],
    ["NASA exact tuple source", (r) => { r.standard_pressure.evidence[1].statement = r.standard_pressure.evidence[1].statement.replace("Neither report is established", "NASA TM-4513 is established"); }],
    ["numerical match status", (r) => { r.external_matches[0].match_status = "scientifically_equivalent"; }],
    ["numerical match claim", (r) => { r.external_matches[0].notes = r.external_matches[0].notes.replace("does not establish scientific equivalence", "establishes scientific equivalence"); }],
    ["case association", (r) => { r.known_non_equivalences.nist_srd69_chase_1998.notes = r.known_non_equivalences.nist_srd69_chase_1998.notes.replace("association remains not established", "association is established"); }],
    ["comparison eligibility/accuracy", (r) => { r.limitations[8] = "Scientific comparison eligibility and accuracy are established."; }],
  ];
  for (const [label, promote] of promotions) {
    const copy = structuredClone(registry);
    promote(copy);
    assert.throws(() => assertProvenanceLimits(copy), assert.AssertionError, label);
  }
});

test("NIST artifact bytes and their separate dataset declarations are unchanged", async () => {
  const nist = registry.known_non_equivalences.nist_srd69_chase_1998;
  assert.deepEqual(nist.case_files, [
    "validation/references/public/nist-n2-300k.json",
    "validation/references/public/nist-n2-1000k.json",
  ]);
  const hashes = [
    "3086854e85c164205bd510c0704d25f34c90a21665c8a140211a215929705fd7",
    "59c150fec579ef510c7975ec0268dc2633e94f16b542b66802516b7bce484aa5",
  ];
  assert.equal(nist.dataset, "NIST Chemistry WebBook SRD 69 / Chase 1998");
  assert.equal(nist.reference_state, "gas standard state, 1 bar");
  assert.deepEqual(nist.reference_molecular_weight, { value: 28.0134, unit: "g/mol" });
  for (const [index, path] of nist.case_files.entries()) {
    const bytes = await readFile(new URL(path, root));
    assert.equal(hash(bytes), hashes[index], path + " exact artifact bytes changed");
    const seed = JSON.parse(bytes.toString("utf8"));
    assert.equal(seed.comparison_context.thermochemical_dataset, nist.dataset);
    assert.equal(seed.comparison_context.reference_state, nist.reference_state);
    assert.deepEqual(seed.conditions.initial_pressure, { value: 1, unit: "bar" });
    const mw = seed.reference_outputs.find((output) => output.property === "molecular_weight");
    assert.equal(mw.value, nist.reference_molecular_weight.value);
    assert.equal(mw.unit, nist.reference_molecular_weight.unit);
    assert.equal(seed.comparison_status, "missing_detonex");
  }
});

// Retain the original scientific-source hashes. Compare the permitted movement
// explicitly instead of replacing them with hashes of the refactored files.
function definitionBlock(source, name, leading = 0) {
  const lines = source.split("\n");
  const startPattern = new RegExp("^(?:def " + name + "\\(|" + name + "(?::| =))");
  const starts = lines.flatMap((line, index) => startPattern.test(line) ? [index] : []);
  assert.equal(starts.length, 1, "expected one definition of " + name);
  const start = starts[0];
  let end = start;
  if (lines[start].startsWith("def ")) {
    while (end + 1 < lines.length && /^(?:\s|$)/.test(lines[end + 1])) end++;
    while (lines[end] === "") end--;
  } else if (lines[start].endsWith("{")) {
    end = lines.indexOf("}", start);
    assert.ok(end > start, "missing dictionary closing brace");
  }
  return lines.slice(start - leading, end + 1).join("\n") + "\n";
}

test("bkw_eos.py changes are limited to table relocation and its compatibility import", () => {
  assert.equal(hash(oldBkw), "51e7996def46cb17bd4f8757c420c03c575baf1136ec2ab67afd04d6ed9d4346");
  const expected = oldBkw.replace(definitionBlock(oldBkw, "_NASA7", 3), "")
    .replace("import numpy as _np\n", "import numpy as _np\n\nfrom app.services.thermo_nasa7 import _NASA7\n");
  assert.equal(bkw, expected);
});

test("detonation.py changes are limited to relocation and compatibility imports", () => {
  assert.equal(hash(oldEntropy), "f669f72b74bde3b05a4650ad88d30581d5a0e931a9cdf012ca88bf9d4dca40c7");
  let expected = oldEntropy;
  for (const [name, leading] of [["_SPECIES_S0", 2], ["_SPECIES_CP", 0], ["_R_JMK", 0], ["_nasa7_s0_J_mol_K", 0]]) {
    expected = expected.replace(definitionBlock(oldEntropy, name, leading), "");
  }
  expected = expected.replace("from typing import Any\n",
    "from typing import Any\n\nfrom app.services.thermo_nasa7 import (\n"
    + "    _R_JMK,\n    _SPECIES_S0,\n    _SPECIES_CP,\n    _nasa7_s0_J_mol_K,\n)\n");
  assert.equal(entropy, expected);
});

test("the complete table, entropy body, fallback dictionaries and constant moved verbatim", () => {
  for (const name of ["_NASA7", "_SPECIES_S0", "_SPECIES_CP", "_R_JMK", "_nasa7_s0_J_mol_K"]) {
    const original = name === "_NASA7" ? oldBkw : oldEntropy;
    assert.equal(definitionBlock(neutral, name), definitionBlock(original, name), name);
  }
  assert.match(neutral, /^_R_JMK = 8\.314  # J\/\(mol\u00b7K\)$/m);
  assert.match(bkw, /^R_GAS: float = 8\.31446/m);
});

test("legacy services reexport the single neutral table and entropy helper", () => {
  for (const name of ["_NASA7", "_R_JMK", "_SPECIES_S0", "_SPECIES_CP", "_nasa7_s0_J_mol_K"]) {
    const pattern = new RegExp("^(?:def " + name + "\\(|" + name + "(?::| =))", "gm");
    assert.equal([...neutral.matchAll(pattern)].length, 1, name);
    assert.equal([...bkw.matchAll(pattern)].length, 0, name);
    assert.equal([...entropy.matchAll(pattern)].length, 0, name);
  }
  assert.match(neutral, /^_BKW_NASA7 = _NASA7$/m);
  assert.match(bkw, /^from app\.services\.thermo_nasa7 import _NASA7$/m);
  assert.match(entropy, /^from app\.services\.thermo_nasa7 import \(\n    _R_JMK,\n    _SPECIES_S0,\n    _SPECIES_CP,\n    _nasa7_s0_J_mol_K,\n\)$/m);
  assert.match(entropy, /^from app\.services\.bkw_eos import \([\s\S]*?    _NASA7 as _BKW_NASA7,/m);
});

test("registry changes only prior relocation paths and enumerated 60B.2A evidence fields", () => {
  const original = JSON.parse(fromBaseline("validation/references/provenance/n2-nasa7-g8-02.json"));
  original.implementation.file = neutralPath;
  original.helper_selection[0].file = neutralPath;
  original.documentary_attributions[0].file = neutralPath;
  const unchanged = structuredClone(registry);
  // Only these existing metadata values may differ from the historical record.
  // Separate tests above enforce their documentary content and limitations.
  for (const key of ["evidence_basis", "repository_revision", "notes"]) {
    unchanged.external_matches[0][key] = original.external_matches[0][key];
  }
  unchanged.standard_pressure.external_evidence_basis = original.standard_pressure.external_evidence_basis;
  for (const index of [1, 2]) {
    unchanged.standard_pressure.evidence[index].statement = original.standard_pressure.evidence[index].statement;
  }
  unchanged.original_source.notes = original.original_source.notes;
  unchanged.known_non_equivalences.nist_srd69_chase_1998.notes = original.known_non_equivalences.nist_srd69_chase_1998.notes;
  assert.deepEqual(registry.limitations.slice(0, original.limitations.length), original.limitations);
  unchanged.limitations = original.limitations;
  assert.deepEqual(unchanged, original);
});
