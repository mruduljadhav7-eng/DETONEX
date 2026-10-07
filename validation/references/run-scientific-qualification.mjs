// File orchestration only; verification and classification remain with the loader/evaluator.
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { realpathSync } from "node:fs";
import { readQualificationArtifacts, QualificationLoadError } from "./read-qualification-artifacts.mjs";
import { evaluateScientificQualification } from "./evaluate-scientific-qualification.mjs";
import { validateScientificQualificationResult } from "./validate-scientific-qualification-result.mjs";

const HELP = "Usage: node validation/references/run-scientific-qualification.mjs <qualification-sidecar.json>\n"
  + "       node validation/references/run-scientific-qualification.mjs --help\n"
  + "Evaluate a local qualification sidecar and emit result JSON to stdout.\n"
  + "Exit codes: 0 completed (including BLOCKED_*), 2 usage, 3 loading, 4 internal failure.\n";

class FileLoadFailure extends Error {
  constructor(error) {
    super("QUALIFICATION_LOAD_FAILED");
    this.cause_code = error instanceof QualificationLoadError && /^[A-Z_]{1,64}$/.test(error.code)
      ? error.code : "LOAD_FAILED";
  }
}

function sidecarPath(value) {
  // Check the original argument before resolve can turn URL/network syntax into
  // an ordinary local-looking path. Artifact paths are exclusively loader-owned.
  if (typeof value !== "string" || !/\S/.test(value) || value === "-"
      || /[\x00-\x1f]/.test(value) || /^[\\/]{2}/.test(value)
      || (/^[A-Za-z][A-Za-z0-9+.-]*:/.test(value) && !/^[A-Za-z]:[\\/]/.test(value))) {
    throw new QualificationLoadError("LOCATOR_INVALID");
  }
  return resolve(value);
}

export async function runScientificQualificationFile(qualificationPath) {
  let verifiedLoad;
  try {
    verifiedLoad = await readQualificationArtifacts(sidecarPath(qualificationPath));
  } catch (error) {
    throw new FileLoadFailure(error);
  }
  // Pass the capability itself, without copying, enriching, or reconstructing it.
  return evaluateScientificQualification(verifiedLoad);
}

function writeText(stream, text) {
  return new Promise((done, reject) => {
    // Handle asynchronous pipe failures as well as synchronous sink exceptions.
    // On failure the error listener stays until the stream emits its error.
    stream.once("error", reject);
    stream.write(text, error => {
      if (error) reject(error);
      else { stream.removeListener("error", reject); done(); }
    });
  });
}
const standardIO = {
  stdout: text => writeText(process.stdout, text),
  stderr: text => writeText(process.stderr, text),
};
const diagnostic = (code, message) => ({ ok: false, code, message });

export async function main(args, io = standardIO) {
  try {
    if (Array.isArray(args) && args.length === 1 && ["-h", "--help"].includes(args[0])) {
      await io.stdout(HELP);
      return 0;
    }
    if (!Array.isArray(args) || args.length !== 1 || typeof args[0] !== "string"
        || !/\S/.test(args[0]) || args[0].startsWith("-")) {
      await io.stderr(JSON.stringify(diagnostic("CLI_USAGE_ERROR", "Expected exactly one local qualification-sidecar path, or --help.")) + "\n");
      return 2;
    }
    const result = await runScientificQualificationFile(args[0]);
    if (!validateScientificQualificationResult(result).valid) throw new Error("RESULT_INVALID");
    const json = JSON.stringify(result, null, 2) + "\n";
    await io.stdout(json);
    return 0; // BLOCKED_* describes qualification, not a failed CLI execution.
  } catch (error) {
    const loading = error instanceof FileLoadFailure;
    const failure = loading
      ? { ok: false, code: "QUALIFICATION_LOAD_FAILED", cause_code: error.cause_code,
        message: "Qualification artifacts could not be securely loaded." }
      : diagnostic("QUALIFICATION_RUNNER_INTERNAL_ERROR", "Qualification evaluation could not be completed.");
    try { await io.stderr(JSON.stringify(failure) + "\n"); }
    catch { return 4; } // An unavailable diagnostic sink cannot safely report itself.
    return loading ? 3 : 4;
  }
}

function isDirectExecution() {
  if (!process.argv[1]) return false;
  try {
    // Resolve both identities: argv may retain a junction/symlink entry path,
    // and Node may preserve or canonicalize the module URL depending on flags.
    return realpathSync.native(resolve(process.argv[1]))
      === realpathSync.native(fileURLToPath(import.meta.url));
  } catch {
    // An unrelated or unavailable argv entry must not make an import run CLI.
    return false;
  }
}

if (isDirectExecution()) {
  process.exitCode = await main(process.argv.slice(2));
}
