import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const SCHEMA_VERSION = "1.0.0";
const UNIT = "J/mol*K";

function isObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function exactKeys(value, expected, path, errors) {
  if (!isObject(value)) {
    errors.push(`${path} must be an object`);
    return false;
  }
  const allowed = new Set(expected);
  for (const key of Object.keys(value)) {
    if (!allowed.has(key)) errors.push(`${path}.${key} is not allowed`);
  }
  for (const key of expected) {
    if (!Object.hasOwn(value, key)) errors.push(`${path}.${key} is required`);
  }
  return true;
}

function nonEmptyString(value) {
  return typeof value === "string" && value.trim().length > 0;
}

function isSha256(value) {
  return typeof value === "string" && /^sha256:[0-9a-f]{64}$/.test(value);
}

function resultDigest(result) {
  const valueBytes = Buffer.alloc(8);
  valueBytes.writeDoubleBE(result.value);
  return `sha256:${createHash("sha256")
    .update("entropy\0J/mol*K\0", "utf8")
    .update(valueBytes)
    .digest("hex")}`;
}

function isDateTime(value) {
  if (typeof value !== "string" || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{6}Z$/.test(value)) {
    return false;
  }
  return Number.isFinite(Date.parse(value));
}

export function validateBenignN2ExecutionRecord(record) {
  const errors = [];
  const topKeys = [
    "schema_version",
    "input_identity",
    "helper_identity",
    "repository_identity",
    "result_identity",
    "execution_metadata",
    "reference_state_metadata",
    "comparison_metadata",
  ];
  if (!exactKeys(record, topKeys, "execution_record", errors)) {
    return { valid: false, errors };
  }
  if (record.schema_version !== SCHEMA_VERSION) {
    errors.push(`schema_version must equal "${SCHEMA_VERSION}"`);
  }

  const input = record.input_identity;
  if (exactKeys(input, ["sha256", "species", "temperature_K"], "input_identity", errors)) {
    if (!isSha256(input.sha256)) errors.push("input_identity.sha256 must be sha256:<64 lowercase hex>");
    if (input.species !== "N2") errors.push('input_identity.species must equal "N2"');
    if (typeof input.temperature_K !== "number" || !Number.isFinite(input.temperature_K)
      || input.temperature_K < 200 || input.temperature_K > 6000) {
      errors.push("input_identity.temperature_K must be finite and within 200–6000");
    }
  }

  const helper = record.helper_identity;
  if (exactKeys(helper, [
    "property", "quantity_description", "unit", "model", "provenance_record_id",
    "implementation_module", "implementation_symbol", "branch_used", "reference_state_status",
  ], "helper_identity", errors)) {
    if (helper.implementation_module !== "app.services.thermo_nasa7") {
      errors.push("helper_identity.implementation_module is not the required helper module");
    }
    if (helper.implementation_symbol !== "_nasa7_s0_J_mol_K") {
      errors.push("helper_identity.implementation_symbol is invalid");
    }
    if (helper.property !== "entropy") errors.push('helper_identity.property must be "entropy"');
    if (helper.unit !== UNIT) errors.push(`helper_identity.unit must equal "${UNIT}"`);
    if (helper.quantity_description !== "single-species standard-state molar entropy") {
      errors.push("helper_identity.quantity_description is invalid");
    }
    if (helper.model !== "NASA7") errors.push('helper_identity.model must be "NASA7"');
    if (helper.provenance_record_id !== "n2-nasa7-g8-02") {
      errors.push("helper_identity.provenance_record_id is invalid");
    }
    if (helper.reference_state_status !== "unresolved") {
      errors.push('helper_identity.reference_state_status must remain "unresolved"');
    }
    if (helper.branch_used !== "low" && helper.branch_used !== "high") {
      errors.push('helper_identity.branch_used must be "low" or "high"');
    } else if (isObject(input) && typeof input.temperature_K === "number"
      && Number.isFinite(input.temperature_K)
      && helper.branch_used !== (input.temperature_K <= 1000.0 ? "low" : "high")) {
      errors.push("helper_identity.branch_used is inconsistent with temperature_K");
    }
  }

  const repository = record.repository_identity;
  if (exactKeys(repository, ["root", "branch", "revision"], "repository_identity", errors)) {
    if (!nonEmptyString(repository.root)) errors.push("repository_identity.root must be non-empty");
    if (!nonEmptyString(repository.branch)) errors.push("repository_identity.branch must be non-empty");
    if (typeof repository.revision !== "string" || repository.revision.length !== 40
      || !/^[0-9a-f]{40}$/.test(repository.revision)) {
      errors.push("repository_identity.revision must be a 40-character lowercase hexadecimal commit SHA");
    }
  }

  const result = record.result_identity;
  if (exactKeys(result, ["property", "value", "unit", "sha256"], "result_identity", errors)) {
    if (result.property !== "entropy") errors.push('result_identity.property must be "entropy"');
    if (typeof result.value !== "number" || !Number.isFinite(result.value)) {
      errors.push("result_identity.value must be finite");
    }
    if (result.unit !== UNIT) errors.push(`result_identity.unit must equal "${UNIT}"`);
    if (!isSha256(result.sha256)) {
      errors.push("result_identity.sha256 must be sha256:<64 lowercase hex>");
    } else if (typeof result.value === "number" && Number.isFinite(result.value)
      && result.sha256 !== resultDigest(result)) {
      errors.push("result_identity.sha256 does not match its property, value, and unit");
    }
  }

  const execution = record.execution_metadata;
  if (exactKeys(
    execution,
    ["executed_at", "python_implementation", "python_version", "recorder_version"],
    "execution_metadata",
    errors,
  )) {
    if (!isDateTime(execution.executed_at)) {
      errors.push("execution_metadata.executed_at must be a UTC date-time with six fractional digits");
    }
    if (!nonEmptyString(execution.python_implementation)) {
      errors.push("execution_metadata.python_implementation must be non-empty");
    }
    if (!nonEmptyString(execution.python_version)) {
      errors.push("execution_metadata.python_version must be non-empty");
    }
    if (execution.recorder_version !== SCHEMA_VERSION) {
      errors.push(`execution_metadata.recorder_version must equal "${SCHEMA_VERSION}"`);
    }
  }

  const reference = record.reference_state_metadata;
  if (exactKeys(reference, ["status", "value", "unit"], "reference_state_metadata", errors)) {
    if (reference.status !== "unresolved") {
      errors.push('reference_state_metadata.status must equal "unresolved"');
    }
    if (reference.value !== null) errors.push("reference_state_metadata.value must remain null");
    if (reference.unit !== null) errors.push("reference_state_metadata.unit must remain null");
  }

  const comparison = record.comparison_metadata;
  if (exactKeys(
    comparison,
    ["input_equivalence", "nist_comparison", "nasa_comparison", "accuracy_claim"],
    "comparison_metadata",
    errors,
  )) {
    for (const field of ["input_equivalence", "nist_comparison", "nasa_comparison", "accuracy_claim"]) {
      if (comparison[field] !== null) errors.push(`comparison_metadata.${field} must remain null`);
    }
  }

  return { valid: errors.length === 0, errors };
}

async function main(argv) {
  if (argv.length !== 1) {
    console.error("Usage: node validate-benign-n2-execution-record.mjs <execution-record.json>");
    return 2;
  }
  try {
    const record = JSON.parse(await readFile(resolve(argv[0]), "utf8"));
    const result = validateBenignN2ExecutionRecord(record);
    if (!result.valid) {
      console.error(result.errors.join("\n"));
      return 1;
    }
    console.log("PASS");
    return 0;
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    return 1;
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  process.exitCode = await main(process.argv.slice(2));
}
