# Automated comparison equivalence gate

Comparison eligibility is not scientific accuracy. This gate establishes only
strict like-for-like metadata eligibility. Matching metadata does not prove
that two scientific models are equivalent or that a numerical result is
acceptable. Acceptance tolerances belong to later, separately reviewed work.

## Official report path

buildValidationReport() accepts referenceCase, detonexOutputs, and
detonexContext. Every reference output comparison uses the automated gate
before calculating any difference. The context describes the actual run;
manually asserted input_equivalence booleans cannot authorize or override
this decision.

The CLI accepts:

```text
node validation/references/generate-validation-report.mjs <reference-case.json> <recorded-output.json> [comparison-context.json]
```

The third argument supplies the context sidecar. The two-argument form remains
accepted, but absent context blocks numerical comparison as insufficient
metadata when both output values are present. Missing output values retain
their more specific statuses. There is no fallback to manual equivalence
assertions. An unreadable, malformed, or structurally invalid supplied sidecar
produces a stderr diagnostic and nonzero exit without a report on stdout.
Extra arguments produce a usage error. Existing invalid reference and
recorded-output report behavior remains.

Every generated report still passes validateValidationReport() before stdout.
A successfully generated complete report can contain blocked comparisons and
exit zero: this reports successful software execution, not scientific success.

## Run-context contract

schema/detonex-comparison-context.schema.json uses JSON Schema draft 2020-12,
supported schema_version values "1.0.0" and "1.1.0", required fields, and closed objects.
validate-detonex-comparison-context.mjs implements the dependency-free runtime
validation. The sidecar contains:

- conditions.initial_temperature: finite value and nonblank unit in both versions;
- conditions.initial_pressure: finite value and nonblank unit in version 1.0.0;
  version 1.1.0 additionally permits exactly paired null value and null unit;
- conditions.density: finite or null value, nonblank or null unit, and basis
  loaded_charge, theoretical_mixture, reported_other, not_applicable, or unknown;
- comparison_context.case_revision, thermochemical_dataset, and model_or_eos:
  nonblank string or null.

Version 1.0.0 retains its known-pressure-only contract. Version 1.1.0 represents
unknown pressure as `"initial_pressure": { "value": null, "unit": null }`.
Both fields remain required and the object remains closed. Mixed pairs, missing
fields, a null object, booleans, numeric strings, nonfinite values, and blank
units are rejected. Temperature cannot be null; density rules are unchanged.
Unsupported versions are rejected, and old artifacts are not reinterpreted.

Null/null means unknown, never equality or zero, even against another unknown.
A valid unknown-pressure sidecar passes structural validation but the gate's
`initial_pressure` check remains `missing`. When earlier checks pass, the result
is `insufficient_metadata`, `eligible: false`, and `blocking_check` and
`missing_field` both `initial_pressure`. No difference or percentage fields are
emitted. Existing blocker precedence and absent-context behavior remain intact;
manual equivalence flags cannot override the block. The CLI can emit a valid
blocked report and the harness classifies the case as `comparison_blocked`.

Initial pressure is not thermodynamic standard pressure. This representation
resolves neither standard-state nor entropy reference-state provenance and does
not authorize the N2/NIST comparison or any scientific comparison. Known pressure
still requires exact value/unit equality: no unit conversion, pressure conversion,
normalization, aliasing, or tolerance is introduced.

Keep unresolved output reference-state and sign metadata null. Matching ordinary
text such as `"unresolved"` is not a safe uncertainty representation because the
current gate compares nonblank strings literally. Changing that behavior is
outside this pressure-only contract change.

Null metadata represents unavailable information, not equivalence.
The sidecar contains no scientific result values. Output value, unit,
sign_convention, and reference_state remain on each recorded output.

The caller is responsible for pairing this sidecar with the actual recorded
run. The gate does not authenticate metadata or cryptographically bind the
sidecar to the recorded output. Retain the original artifacts and provenance
when auditing a report.

## Deterministic checks

evaluateComparisonGate() returns eligible, status, blocking_check, and an
ordered checks array. Each check records its identifier and one of match,
mismatch, missing, or not_applicable without duplicating raw input metadata.
Checks always run in this order:

1. reference_value
2. detonex_value
3. initial_temperature
4. initial_pressure
5. density_basis
6. density
7. case_revision
8. thermochemical_dataset
9. model_or_eos
10. output_unit
11. sign_convention
12. reference_state
13. detonex_context

The first missing or mismatching check determines the outward status and
blocking field. All checks remain available in the evaluator result.
The final context check enforces the complete sidecar structure even if
all individual comparison fields otherwise match.

Temperature and pressure require finite values, nonblank units, and exact
value and unit equality. Applicable density requires the same, together with
an exact density-basis match. loaded_charge, theoretical_mixture, and
reported_other are not interchangeable. An unknown or missing basis is
insufficient metadata. A known not_applicable basis on only one side mismatches
a known applicable basis. If both bases are not_applicable and both value/unit
pairs are null, the density checks are explicitly not applicable. Otherwise,
supplied density quantities must satisfy the normal exact comparison.

Case revision, thermochemical dataset, and model/EOS must be explicit nonblank
text and match exactly. Different datasets or model names block automatic
direct comparison under this contract; this does not assert that different
methods can never be compared under a future reviewed comparison mode.

Output units, sign conventions, and reference states must likewise be
nonblank and exactly equal. "not_applicable" is explicit text and can match
for sign convention. Whitespace is examined to detect blank text only;
strings are not trimmed or otherwise normalized for equality.

There is no unit conversion, alias normalization, density conversion,
reference-state transformation, or sign conversion. Missing metadata blocks
arithmetic. No tolerances or scientific acceptance criteria are applied.

## Status and arithmetic

Existing outward statuses are retained: missing_reference, missing_detonex,
input_mismatch, unit_mismatch, sign_convention_mismatch,
reference_state_mismatch, insufficient_metadata, and comparable.
Input mismatch and insufficient metadata identify the blocking field.

classifyGatedComparison() evaluates the gate itself. Only eligible comparisons
with finite output values reach subtraction and percentage calculation:

```text
difference = detonex value - reference value
percent_difference = difference / abs(reference value) * 100
```

For a zero reference, an eligible comparison retains difference and sets
percent_difference to null with reason not_defined_for_zero_reference.
Blocked comparisons omit difference, percent_difference, and its reason;
zero is never substituted. Arithmetic overflow is still rejected by the
existing generated-report validation guard before stdout.

Each current report comparison contains compact gate evidence: eligible,
status, and blocking_check. The report schema and validator check this
evidence against the surrounding comparison and reject arithmetic on blocked
comparisons. They do not recompute eligibility from the original sidecar,
which is not duplicated in the report.

## Validation layers

validation-report.schema.json provides structural validation and same-object
constraints expressible cleanly in standard JSON Schema draft 2020-12.
For comparable reports with numeric reference values, it also enforces the
percentage representation: exact zero requires a null percentage and
not_defined_for_zero_reference; nonzero requires a numeric percentage and
a null reason.

validateValidationReport() adds deterministic cross-field semantic consistency
checks. In particular, eligible comparisons must contain matching nonblank
DETONEX/reference output units. Portable standard JSON Schema cannot compare
these arbitrary sibling string values, so a structurally valid report with
unequal units still fails runtime validation. Schema-only validation is not
sufficient to authorize comparison arithmetic; complete DETONEX report
validation requires the runtime validator. The official CLI always invokes it
on the generated report before writing stdout.

The builder and automated gate establish eligibility from the original run
and reference metadata, including output unit, sign convention, reference
state, and run/reference context. Report quantities retain only value and
unit; they do not retain every original field needed to reconstruct all gate
checks. The report validator therefore cannot independently re-derive sign
convention or reference-state equality.

From the retained fields, the runtime validator enforces unit consistency,
gate/status/comparable/blocking-field agreement, required arithmetic for
comparable results, omitted arithmetic for blocked results, finite numeric
results, and the zero/nonzero percentage representations above. It does not
recalculate differences or apply numerical tolerances. These rules also
apply to comparable historical reports with numeric reference values; valid
reports without gate evidence remain readable.

These are software-contract checks, not evidence of scientific accuracy.
Retain the original artifacts to audit the metadata decisions.

## Compatibility and limits

Historical reports without gate evidence remain valid. Consumers requiring
checkpoint-50 evidence must require it explicitly. Current builder output
always includes evidence for every comparison.

The legacy direct classifyComparison() API remains separate and unchanged
for historical callers. The official builder and CLI use
classifyGatedComparison() instead. Existing v1 recorded-output
input_equivalence fields remain part of that artifact's contract but carry no
authority in the new path: true cannot override a mismatch, and false/null
cannot override matching actual metadata. A legacy inputEquivalence builder
argument is ignored.

The NIST 300 K and 1000 K seed files remain byte-for-byte unchanged and retain
missing_detonex. No DETONEX outputs have been invented for them. This checkpoint
changes validation infrastructure only, not scientific models or datasets.

## Verification

comparison-gate.test.mjs uses synthetic benign fixtures for gate, contract,
schema, builder, and CLI behavior, including manual-assertion bypass attempts.
It checks NIST seed hashes and missing-output behavior without inventing results.
Existing output-validation regression coverage is retained.

Run focused coverage with:

```text
node --test validation/references/comparison-gate.test.mjs
```

Run every *.test.mjs file recursively under validation/references for the full
validation suite. No separate context-checker CLI is added; the contract
validator and report CLI validate sidecars directly.
