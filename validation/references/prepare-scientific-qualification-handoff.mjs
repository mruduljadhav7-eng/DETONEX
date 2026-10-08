// In-memory eligibility preparation only; the envelope is not an authorization token.
import { runScientificQualificationFile } from "./run-scientific-qualification.mjs";
import { validateScientificQualificationResult } from "./validate-scientific-qualification-result.mjs";

class ScientificQualificationHandoffError extends Error {
  constructor() {
    super("Scientific qualification handoff could not be prepared.");
    this.name = "ScientificQualificationHandoffError";
    this.code = "QUALIFICATION_HANDOFF_FAILED";
    // Expose only the stable public fields, never a cause or local stack paths.
    delete this.stack;
  }
}

export async function prepareScientificQualificationHandoff(path) {
  try {
    if (arguments.length !== 1 || typeof path !== "string") throw new ScientificQualificationHandoffError();
    const result = await runScientificQualificationFile(path);
    // Consistency only. Origin comes from the real runner call above.
    if (!validateScientificQualificationResult(result).valid) throw new ScientificQualificationHandoffError();
    for (const field of ["status", "qualification_sha256", "profile", "qualification_schema_version",
      "schema_version", "evaluator_version"]) {
      if (typeof result[field] !== "string") throw new ScientificQualificationHandoffError();
    }
    let handoffStatus;
    switch (result.status) {
      case "BLOCKED_INVALID_BINDING":
      case "BLOCKED_MISSING_EVIDENCE":
      case "BLOCKED_UNRESOLVED":
      case "BLOCKED_MISMATCH":
        handoffStatus = "HANDOFF_BLOCKED";
        break;
      case "READY_FOR_STRICT_GATE":
        handoffStatus = "HANDOFF_ELIGIBLE";
        break;
      default:
        throw new ScientificQualificationHandoffError();
    }
    return Object.freeze({
      handoff_status: handoffStatus,
      qualification_status: result.status,
      qualification_sha256: result.qualification_sha256,
      profile: result.profile,
      qualification_schema_version: result.qualification_schema_version,
      qualification_result_schema_version: result.schema_version,
      evaluator_version: result.evaluator_version,
    });
  } catch {
    // Processing failures never become ordinary blocked outcomes.
    throw new ScientificQualificationHandoffError();
  }
}
