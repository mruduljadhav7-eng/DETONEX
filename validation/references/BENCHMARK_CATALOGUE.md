# Public benchmark catalogue infrastructure

Checkpoint 45A indexes public, non-sensitive reference-case artifacts for
traceability and controlled selection. It performs no scientific calculations,
prediction tuning, threshold checks, or acceptance decisions. Reference values
and model settings remain exclusively in the referenced reference-case files.

## Contract and commands

The draft 2020-12 schema uses `schema_version: "1.0.0"`,
`catalogue_scope: "public_non_sensitive"`, and an `entries` array.
Each entry has only `case_id`, `reference_case_path`,
`reference_case_sha256`, and `status` (`active` or `retired`).
Case IDs must be unique; the dependency-free validator enforces this constraint
across entries in addition to the schema's structural constraints.

```text
node validation/references/generate-benchmark-catalogue.mjs validation/references/public/case-a.json validation/references/public/case-b.json
node validation/references/check-benchmark-catalogue.mjs <benchmark-catalogue.json>
```

These filenames illustrate usage; no real benchmark cases are supplied.
The generator accepts one or more explicit paths, validates each case using the
existing reference-case validator, requires `data_sensitivity: "public"`,
and emits active entries sorted lexically by case ID. It validates the entire
catalogue before writing pretty JSON plus a newline to stdout. It creates no
catalogue file automatically.

The checker validates the catalogue, then checks every referenced file,
including retired entries, for exact hash, reference-case validity, matching
case ID, and public sensitivity. Success is reported only after all checks
pass. Failures produce diagnostics on stderr, empty stdout, and exit code 1.
Missing/incorrect argument counts produce usage and exit code 2.

## Paths and artifact identity

Reference paths are repository-relative and anchored to the checkout containing
these scripts, regardless of the current working directory or catalogue file
location. They must use forward slashes and lie beneath
`validation/references/public/`. Absolute paths, URLs, backslashes, any
`..`, empty path components, trailing dots/spaces in components, control
characters, and Windows-special characters are rejected. Filesystem real paths
are checked as well, rejecting symlink/junction escapes before reading. Only
regular files are read. The catalogue argument itself may be a local absolute
path or a path relative to the current working directory.

Hashes are lowercase, 64-character SHA-256 digests of the exact reference-case
file bytes. Whitespace, key order, encoding, and line endings are not normalized.
The same bytes are subsequently parsed and validated. A catalogue digest is
independent of `referenceCase.provenance.reference_artifact_sha256`; the two
are neither substituted for each other nor required to match.

## Scope and limitations

Do not place restricted, proprietary, classified, organization-sensitive,
or other non-public datasets here. A `restricted_external` metadata label
does not authorize storing its underlying dataset; such cases are rejected
from this public catalogue.

The empty template is structurally valid but contains no validated benchmarks.
The checker explicitly identifies it as an empty structural template. It does
not establish 45% scientific validation.

Catalogue identity does not establish scientific accuracy, solver equivalence,
EXPLO5 equivalence, NASA CEA equivalence, experimental validation, or
authenticated scientific truth. Later acceptance criteria are a separate
checkpoint. Public sensitivity is declared metadata, not an automated
classification of file contents; public/non-sensitive suitability still needs
review. Use stable local artifacts during checking: this CLI is not a sandbox
against another process concurrently replacing files or filesystem links.
