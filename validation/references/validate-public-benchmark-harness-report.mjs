import { isPublicReferenceCasePath } from "./validate-benchmark-catalogue.mjs";
import { validateValidationReport } from "./validate-validation-report.mjs";

const STATES = ["reference_only", "comparison_generated", "comparison_blocked"];
const hasText = (v) => typeof v === "string" && v.trim().length > 0;
const hash = (v) => typeof v === "string" && v.length === 64 && /^[0-9a-f]{64}$/.test(v);

export function validatePublicBenchmarkHarnessReport(report) {
  const errors = [];
  function object(value, fields, path) {
    if (value === null || typeof value !== "object" || Array.isArray(value)) {
      errors.push(path + " must be an object");
      return false;
    }
    for (const field of fields) {
      if (!Object.hasOwn(value, field)) errors.push(path + "." + field + " is required");
    }
    for (const field of Object.keys(value).sort()) {
      if (!fields.includes(field)) errors.push(path + "." + field + " is not allowed");
    }
    return true;
  }
  function artifact(value, path) {
    if (!object(value, ["path", "sha256"], path)) return;
    if (!isPublicReferenceCasePath(value.path)) errors.push(path + ".path must be a safe repository-relative public path");
    if (!hash(value.sha256)) errors.push(path + ".sha256 must be exactly 64 lowercase hexadecimal characters");
  }
  if (!object(report, ["schema_version", "catalogue", "run_manifest", "summary", "cases"], "report")) {
    return { valid: false, errors };
  }
  if (report.schema_version !== "1.0.0") errors.push('schema_version must equal "1.0.0"');
  artifact(report.catalogue, "catalogue");
  if (report.run_manifest !== null) artifact(report.run_manifest, "run_manifest");
  const summaryValid = object(report.summary, ["total_active_cases", ...STATES], "summary");
  if (summaryValid) {
    for (const field of ["total_active_cases", ...STATES]) {
      if (!Number.isSafeInteger(report.summary[field]) || report.summary[field] < 0) {
        errors.push("summary." + field + " must be a non-negative safe integer");
      }
    }
  }
  if (!Array.isArray(report.cases)) {
    errors.push("cases must be an array");
    return { valid: false, errors };
  }
  const counts = { reference_only: 0, comparison_generated: 0, comparison_blocked: 0 };
  const ids = new Set();
  let previous;
  report.cases.forEach((entry, index) => {
    const path = "cases[" + index + "]";
    const referenceOnly = entry?.benchmark_state === "reference_only";
    const fields = ["case_id", "reference_case_path", "reference_case_sha256", "benchmark_state",
      ...(referenceOnly ? ["comparison_status"] : ["recorded_output", "comparison_context", "validation_report"])];
    if (!object(entry, fields, path)) return;
    if (!hasText(entry.case_id)) errors.push(path + ".case_id must be non-empty text");
    else {
      if (ids.has(entry.case_id)) errors.push(path + ".case_id must be unique");
      if (previous !== undefined && previous >= entry.case_id) errors.push(path + ".case_id must be in strict code-unit lexical order");
      ids.add(entry.case_id);
      previous = entry.case_id;
    }
    if (!isPublicReferenceCasePath(entry.reference_case_path)) errors.push(path + ".reference_case_path must be a safe repository-relative public path");
    if (!hash(entry.reference_case_sha256)) errors.push(path + ".reference_case_sha256 must be exactly 64 lowercase hexadecimal characters");
    if (!STATES.includes(entry.benchmark_state)) errors.push(path + ".benchmark_state is not recognized");
    else counts[entry.benchmark_state]++;
    if (referenceOnly) {
      if (entry.comparison_status !== "missing_detonex") errors.push(path + ".comparison_status must equal missing_detonex for reference_only");
      return;
    }
    if (report.run_manifest === null) errors.push(path + " requires run_manifest identity");
    artifact(entry.recorded_output, path + ".recorded_output");
    artifact(entry.comparison_context, path + ".comparison_context");
    const validation = validateValidationReport(entry.validation_report);
    for (const error of validation.errors) errors.push(path + ".validation_report: " + error);
    const nested = entry.validation_report;
    if (!validation.valid) return;
    if (nested.valid !== true || nested.report_status !== "complete") {
      errors.push(path + ".validation_report must be a complete valid report");
      return;
    }
    if (nested.case_id !== entry.case_id) errors.push(path + ".validation_report.case_id must match case_id");
    for (const [i, comparison] of nested.comparisons.entries()) {
      if (!Object.hasOwn(comparison, "gate")) errors.push(path + ".validation_report.comparisons[" + i + "] requires automated gate evidence");
    }
    const generated = nested.comparisons.length > 0 && nested.comparisons.every((c) => c.comparable === true);
    const expected = generated ? "comparison_generated" : "comparison_blocked";
    if (entry.benchmark_state !== expected) errors.push(path + ".benchmark_state must equal " + expected + " for its comparisons");
  });
  if (summaryValid) {
    if (report.summary.total_active_cases !== report.cases.length) errors.push("summary.total_active_cases must equal cases.length");
    for (const state of STATES) {
      if (report.summary[state] !== counts[state]) errors.push("summary." + state + " must match case entries");
    }
  }
  return { valid: errors.length === 0, errors };
}
