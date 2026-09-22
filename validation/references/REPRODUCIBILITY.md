# Reproducibility manifests

Generate a manifest using three existing local files:

```text
node validation/references/generate-reproducibility-manifest.mjs <reference-case.json> <recorded-output.json> <input-snapshot-file>
```

The CLI validates both JSON artifacts with the existing validators and validates
the manifest before writing pretty JSON to stdout. It exits 0 on success,
1 on read/parse/validation failure, and 2 on incorrect arguments. Diagnostics go
to stderr. It does not write to the input files.

The version 1.0.0 contract contains:

- `case_id`: the reference case identifier.
- `provenance.detonex_commit`: the recorded output's declared 40-character
  lowercase commit SHA, not the current checkout's commit.
- `provenance.declared_input_hash`: the recorded output's original
  `provenance.input_hash`, copied verbatim. Its algorithm is unspecified.
- `artifacts.reference_case_sha256`, `artifacts.recorded_output_sha256`,
  and `artifacts.input_snapshot_sha256`: independently computed, 64-character
  lowercase SHA-256 digests.

All artifact hashes cover exact file bytes. Whitespace, line endings, and
trailing newlines affect identity. Parsing the two JSON files does not alter
the buffers used for hashing. The snapshot is opaque and may contain arbitrary
bytes; it is never parsed. The declared input hash is not compared to the
snapshot digest or treated as a SHA-256 value. The reference case's existing
declared artifact hash is not substituted for the computed reference-file hash.

Import `compareReproducibilityManifests(first, second)` from
`compare-reproducibility-manifests.mjs` to compare two manifests. It validates
both inputs and returns `{ status }`. The first applicable status wins:

1. `insufficient_or_invalid_manifest`
2. `commit_mismatch`
3. `input_snapshot_mismatch`
4. `reference_artifact_mismatch`
5. `recorded_output_mismatch`
6. `case_id_mismatch`
7. `declared_input_hash_mismatch`
8. `identical`

This records artifact identity and compares declared software provenance. It
does not authenticate the declared commit, prove that a commit executed, or
establish that the supplied snapshot generated the recorded output. Those
claims require a trusted recording process. No solver is run and no scientific
cause or accuracy is inferred from a mismatch.
