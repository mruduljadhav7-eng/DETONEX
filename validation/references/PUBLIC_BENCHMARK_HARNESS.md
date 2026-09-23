# Public benign thermochemistry benchmark harness

Checkpoint 55A provides an offline, read-only workflow for the controlled public/non-sensitive benchmark catalogue. It does not run the DETONEX solver or fetch data. Synthetic benign fixtures exercise recorded-run handling; the catalogue now contains two NIST nitrogen cases and two NASA CEA Example 1 cases, all reference-only.

Infrastructure success means the inputs and generated artifact passed their validation checks. It does not establish scientific accuracy, agreement, or acceptance. Missing DETONEX evidence is not scientific failure. The harness adds no unit conversions, tolerances, acceptance thresholds, accuracy scores, rankings, or scientific pass/fail decisions.

## Invocation

From any working directory, invoke the script using its appropriate filesystem location:

```sh
node validation/references/run-public-benchmark-harness.mjs
node validation/references/run-public-benchmark-harness.mjs validation/references/public/benchmark-catalogue.json
node validation/references/run-public-benchmark-harness.mjs validation/references/public/benchmark-catalogue.json validation/references/public/my-run-manifest.json
```

The last example requires a separately supplied public run manifest. No run artifacts are included for any of the four public reference cases.

All explicit input arguments are repository-relative forward-slash paths beneath `validation/references/public/`, resolved against this script's checkout, independently of the working directory. This includes the catalogue and manifest arguments: the harness deliberately confines them too, even where an existing standalone checker permits a wider CLI input location.

Success writes one JSON object, indented with two spaces and ending in a single LF, to stdout and exits 0. Invalid catalogue, identity, reference, manifest, recorded output, context, or generated report writes a diagnostic to stderr, exits nonzero, and writes nothing to stdout. No partial aggregate is emitted. Invalid arguments return usage on stderr and exit 2.

Normal execution requires no writes, network access, external packages, or solver invocation.

## Catalogue and reference integrity

The default source of truth is `public/benchmark-catalogue.json`. The existing catalogue validator checks the whole catalogue. Only active entries are processed, in ascending JavaScript code-unit lexical `case_id` order; locale and original catalogue order do not control processing order. No discovery scan is performed.

For every active entry, the existing public reference reader:

1. checks lexical path safety and resolved public-root confinement;
2. reads a regular file once;
3. hashes its exact bytes using SHA256 and compares the catalogue's expected identity before parsing JSON;
4. parses and invokes the existing reference-case validator;
5. requires public sensitivity metadata.

The harness also requires the reference's `case_id` to equal the catalogue entry's ID. Any mismatch fails the invocation. Retired entries must still satisfy catalogue structure but their files are not read by this harness. The standalone catalogue checker retains its existing behavior.

All artifact paths use the existing public path rules. Absolute paths, URLs, traversal, backslashes, ambiguous trailing dots/spaces, control characters, and alternate-stream syntax are rejected. Resolved symlinks/junctions escaping the checkout's public root are rejected; regular files reached through paths remaining inside that root are permitted. As with the existing reader, this assumes a stable checkout during execution, not adversarial concurrent filesystem replacement.

## Optional run manifest

`schema/public-benchmark-run-manifest.schema.json` and `validate-public-benchmark-run-manifest.mjs` define the closed version 1.0.0 contract. An empty explicit manifest is valid:

```json
{
  "schema_version": "1.0.0",
  "runs": []
}
```

Each run entry requires exactly `case_id`, `recorded_output_path`, and `comparison_context_path`. Both paths must identify public, repository-relative artifacts. Output values and manual equivalence flags do not belong in the manifest. Duplicate IDs are invalid. IDs absent from the active catalogue, including retired IDs, fail the invocation.

Omitting the manifest is allowed; supplying a path to a missing manifest is an error. Active cases absent from a supplied manifest remain reference-only. A listed run requires both files; a missing or invalid listed artifact is an error rather than an implicit reference-only fallback.

Recorded artifacts pass the existing recorded-output validator. Context artifacts pass the existing comparison-context validator. The harness calls the existing `buildValidationReport()`, which invokes the existing automated comparison gate for each reference property. Recorded `input_equivalence` flags remain subject to their upstream contract but are not passed as comparison authority. Neither true nor false manual flags override the gate.

The resulting validation report must pass `validateValidationReport()` and be a complete report. The aggregate validator additionally requires automated gate evidence on every nested comparison; historical reports without gate evidence cannot enter this harness output. Arithmetic is entirely delegated to the existing builder/gate.

## Aggregate report

`schema/public-benchmark-harness-report.schema.json` uses JSON Schema draft 2020-12. The version 1.0.0 report has exactly:

- `schema_version`;
- `catalogue`: path and exact-byte SHA256 identity;
- `run_manifest`: null if omitted, otherwise path and exact-byte SHA256 identity;
- `summary`: non-negative safe-integer counts for total active cases and the three workflow states;
- `cases`: results in strict lexical case-ID order.

Each case records its ID, reference path, verified reference SHA256, and one workflow state:

| State | Meaning |
| --- | --- |
| `reference_only` | No run association. Contains `comparison_status: "missing_detonex"`; no nested report, differences, percentages, tolerance, or acceptance fields. |
| `comparison_generated` | A supplied run yields at least one comparison, and every comparison is comparable according to the existing gate. |
| `comparison_blocked` | A supplied run yields no comparisons or at least one non-comparable property. Its existing per-property statuses explain the result. |

Both run states include recorded-output and comparison-context byte identities and the validated complete `validation_report`. A partially blocked case may retain arithmetic for individually eligible properties; blocked properties have no arithmetic. Empty recorded outputs can preserve `missing_detonex` in nested comparisons without failing the harness. Empty reference outputs cannot qualify as `comparison_generated`.

There is no invalid-artifact row or count: invalid artifacts fail the entire invocation before stdout. Workflow counts do not summarize scientific acceptance.

## Validation, determinism, and provenance limits

The dependency-free runtime report validator is mandatory alongside the schema. It checks closed shapes, version, safe paths, exact lowercase SHA256 syntax, unique and strictly sorted case IDs, non-negative safe-integer counts, recomputed summary totals, state/report consistency, matching nested case IDs, and nested report/gate validity. It does not mutate input and produces errors in deterministic order. The harness validates the complete aggregate before returning it for the CLI's sole stdout write.

The schema reuses the existing complete validation-report definition. Runtime checks supply cross-field semantics that are not fully expressible in the structural schema. Report validation alone does not reread referenced files.

Reference identities are verified against catalogue expectations. Catalogue, manifest, recorded-output, and comparison-context identities record SHA256 of the exact bytes consumed; they are computed evidence, not authenticated expectations or signatures. Manifest association is an explicit caller assertion. A context sidecar is not cryptographically bound to the recorded run by this checkpoint.

Identical repository bytes and explicit inputs yield byte-for-byte identical stdout. Sorting uses code units, not locale; serialization uses fixed field insertion order, indentation, and newline. No current time, random identifier, machine path, hostname, or username is introduced. Existing provenance from inputs is preserved. Byte changes such as whitespace in inputs deliberately change their recorded identities.

## Current public result and extension

The checkpoint-55B catalogue yields four active reference-only cases, zero comparison-generated cases, and zero comparison-blocked cases, in this order:

- `nasa-cea-rp1311-example1-h2-air-eqr1-1atm-2000k`: `59f15156ed3c76fa0808fb46c5a6f2e671b91089989f3b79a7d75456ef4b57cb`
- `nasa-cea-rp1311-example1-h2-air-eqr1-1atm-3000k`: `0b6705713c81bbf03419f4b00c34e5023c26835d998c2eeecffcb62d123b65f7`
- `nist-srd69-n2-gas-1000k`: `59c150fec579ef510c7975ec0268dc2633e94f16b542b66802516b7bce484aa5`
- `nist-srd69-n2-gas-300k`: `3086854e85c164205bd510c0704d25f34c90a21665c8a140211a215929705fd7`

No numerical difference is produced for any case. This demonstrates the workflow only, not DETONEX agreement with NIST or NASA CEA. All four remain `missing_detonex`.

Checkpoint 55B adds only the supplied public NASA CEA RP-1311 Example 1 TP-equilibrium columns for H2/Air, chemical equivalence ratio 1.0, 1 atm, at 3000 K and 2000 K. Values retain displayed source precision; neither NASA CEA nor DETONEX is executed and no network data is fetched. Source mapping, MW's unresolved unit, equilibrium Cp metadata, and provenance limits are documented in [the public reference README](public/README.md). The NIST files are unchanged.

Future reviewed public benign reference cases enter through the catalogue and its exact-byte identities, without source-specific harness code. Numerical comparison still requires recorded DETONEX output, comparison context, and automated gate eligibility. Tolerances and acceptance require later qualification work. Source suitability and public/non-sensitive classification still require review. This expansion adds no energetic, rocket/nozzle, shock, or detonation benchmark data and changes no scientific solver equations, constants, models, datasets, formulations, or performance calculations.

## Verification

```sh
node --test validation/references/public-benchmark-harness.test.mjs
```

Tests cover the real reference-only workflow, unchanged seed hashes, deterministic output, synthetic run associations, automated-gate decisions, invalid artifacts, exact-byte corruption, public path/junction confinement, generated-report output guards, summary consistency, strict contracts, and validator immutability. Subprocess-only module wrappers exercise malformed internal reports without production test hooks.
