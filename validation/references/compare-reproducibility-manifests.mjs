import {
  validateReproducibilityManifest,
} from "./validate-reproducibility-manifest.mjs";

// First mismatch wins, in this order:
// invalid manifest > commit > input snapshot > reference artifact >
// recorded output > case ID > declared input hash > identical.
// Identifier/declared-hash checks prevent inconsistent metadata from being
// called identical even when all computed artifact hashes match.
// This compares manifest claims only; it does not rerun or assess the solver.
export function compareReproducibilityManifests(first, second) {
  if (
    !validateReproducibilityManifest(first).valid ||
    !validateReproducibilityManifest(second).valid
  ) {
    return { status: "insufficient_or_invalid_manifest" };
  }

  const comparisons = [
    [
      first.provenance.detonex_commit,
      second.provenance.detonex_commit,
      "commit_mismatch",
    ],
    [
      first.artifacts.input_snapshot_sha256,
      second.artifacts.input_snapshot_sha256,
      "input_snapshot_mismatch",
    ],
    [
      first.artifacts.reference_case_sha256,
      second.artifacts.reference_case_sha256,
      "reference_artifact_mismatch",
    ],
    [
      first.artifacts.recorded_output_sha256,
      second.artifacts.recorded_output_sha256,
      "recorded_output_mismatch",
    ],
    [first.case_id, second.case_id, "case_id_mismatch"],
    [
      first.provenance.declared_input_hash,
      second.provenance.declared_input_hash,
      "declared_input_hash_mismatch",
    ],
  ];

  for (const [left, right, status] of comparisons) {
    if (left !== right) {
      return { status };
    }
  }

  return { status: "identical" };
}
