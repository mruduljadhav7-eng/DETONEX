import { createHash } from "node:crypto";
import { open, realpath } from "node:fs/promises";
import { isAbsolute, join, relative, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { isPublicReferenceCasePath, validateBenchmarkCatalogue } from "./validate-benchmark-catalogue.mjs";
import { readPublicReferenceCase } from "./read-public-reference-case.mjs";
import { validateRecordedOutput } from "./validate-recorded-output.mjs";
import { validateDetonexComparisonContext } from "./validate-detonex-comparison-context.mjs";
import { buildValidationReport } from "./build-validation-report.mjs";
import { validateValidationReport } from "./validate-validation-report.mjs";
import { validatePublicBenchmarkRunManifest } from "./validate-public-benchmark-run-manifest.mjs";
import { validatePublicBenchmarkHarnessReport } from "./validate-public-benchmark-harness-report.mjs";

const repositoryRoot = fileURLToPath(new URL("../../", import.meta.url));
const DEFAULT_CATALOGUE = "validation/references/public/benchmark-catalogue.json";

function requireValid(result, label) {
  if (!result.valid) throw new Error(label + " failed validation:\n" + result.errors.join("\n"));
}

// Same public-path policy as the reference reader, for non-reference JSON.
// All reads are anchored to this checkout, including explicit CLI arguments.
async function readPublicJson(path, label) {
  if (!isPublicReferenceCasePath(path)) throw new Error("Unsafe " + label + " path: " + path);
  const root = await realpath(repositoryRoot);
  const publicRoot = join(root, "validation", "references", "public");
  const target = await realpath(join(root, ...path.split("/")));
  const local = relative(publicRoot, target);
  if (local === "" || local === ".." || local.startsWith(".." + sep) || isAbsolute(local)) {
    throw new Error(label + " resolves outside validation/references/public/: " + path);
  }
  const handle = await open(target, "r");
  let bytes;
  try {
    if (!(await handle.stat()).isFile()) throw new Error(label + " must be a regular file: " + path);
    bytes = await handle.readFile();
  } finally {
    await handle.close();
  }
  const identity = { path, sha256: createHash("sha256").update(bytes).digest("hex") };
  let value;
  try {
    value = JSON.parse(bytes.toString("utf8"));
  } catch (error) {
    throw new Error("Unable to parse " + label + " JSON: " + path + "\n" + error.message);
  }
  return { identity, value };
}

export async function runPublicBenchmarkHarness(cataloguePath = DEFAULT_CATALOGUE, manifestPath = null) {
  const catalogue = await readPublicJson(cataloguePath, "catalogue");
  requireValid(validateBenchmarkCatalogue(catalogue.value), "Public benchmark catalogue");
  const active = catalogue.value.entries.filter((entry) => entry.status === "active")
    .sort((a, b) => a.case_id < b.case_id ? -1 : a.case_id > b.case_id ? 1 : 0);
  let manifest = null;
  const runs = new Map();
  if (manifestPath !== null) {
    manifest = await readPublicJson(manifestPath, "run manifest");
    requireValid(validatePublicBenchmarkRunManifest(manifest.value), "Public benchmark run manifest");
    const activeIds = new Set(active.map((entry) => entry.case_id));
    for (const run of manifest.value.runs) {
      if (!activeIds.has(run.case_id)) throw new Error("Run manifest case_id is not active in catalogue: " + run.case_id);
      runs.set(run.case_id, run);
    }
  }
  const cases = [];
  const summary = { total_active_cases: active.length, reference_only: 0, comparison_generated: 0, comparison_blocked: 0 };
  for (const entry of active) {
    const { referenceCase, sha256 } = await readPublicReferenceCase(entry.reference_case_path, entry.reference_case_sha256);
    if (referenceCase.case_id !== entry.case_id) throw new Error("Catalogue/reference case_id mismatch: " + entry.reference_case_path);
    const identity = { case_id: entry.case_id, reference_case_path: entry.reference_case_path, reference_case_sha256: sha256 };
    const run = runs.get(entry.case_id);
    if (!run) {
      cases.push({ ...identity, benchmark_state: "reference_only", comparison_status: "missing_detonex" });
      summary.reference_only++;
      continue;
    }
    const recorded = await readPublicJson(run.recorded_output_path, "recorded output");
    requireValid(validateRecordedOutput(recorded.value), "Recorded output for " + entry.case_id);
    const context = await readPublicJson(run.comparison_context_path, "comparison context");
    requireValid(validateDetonexComparisonContext(context.value), "Comparison context for " + entry.case_id);
    const report = buildValidationReport({
      referenceCase,
      detonexOutputs: recorded.value.detonex_outputs,
      detonexContext: context.value,
      detonexProvenance: recorded.value.provenance,
    });
    requireValid(validateValidationReport(report), "Generated validation report for " + entry.case_id);
    if (report.valid !== true || report.report_status !== "complete") throw new Error("Incomplete generated validation report for " + entry.case_id);
    const generated = report.comparisons.length > 0 && report.comparisons.every((c) => c.comparable === true);
    const state = generated ? "comparison_generated" : "comparison_blocked";
    cases.push({ ...identity, benchmark_state: state, recorded_output: recorded.identity,
      comparison_context: context.identity, validation_report: report });
    summary[state]++;
  }
  const result = { schema_version: "1.0.0", catalogue: catalogue.identity,
    run_manifest: manifest?.identity ?? null, summary, cases };
  requireValid(validatePublicBenchmarkHarnessReport(result), "Generated public benchmark harness report");
  return result;
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  const args = process.argv.slice(2);
  if (args.length > 2 || args.some((arg) => !arg)) {
    console.error("Usage: node validation/references/run-public-benchmark-harness.mjs [public-catalogue.json [public-run-manifest.json]]");
    process.exitCode = 2;
  } else {
    try {
      const report = await runPublicBenchmarkHarness(args[0], args[1] ?? null);
      process.stdout.write(JSON.stringify(report, null, 2) + "\n");
    } catch (error) {
      console.error("Public benchmark harness failed: " + (error instanceof Error ? error.message : String(error)));
      process.exitCode = 1;
    }
  }
}
