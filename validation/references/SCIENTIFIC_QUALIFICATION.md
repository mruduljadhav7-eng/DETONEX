# Scientific qualification contract (60B.4A)

This checkpoint defines a qualification sidecar, a future result representation,
and their pure validators. Both schema versions are `1.0.0`, independent of
comparison-context versions `1.0.0` / `1.1.0`, recorded-output versions, and
execution-record versions. Historical artifacts retain their meaning.

The exact initial profile is
`single-species-standard-state-thermochemistry-strict-v1`. It covers only
single-species standard-state thermochemistry intended for strict like-for-like
comparison. It provides no support for mixtures, reactions, energetic
formulations, detonation, rocket calculations, or cross-method comparison.
Unsupported qualification versions and profiles fail validation.

## Contract boundary

Scientific source artifacts remain authoritative: execution input and record,
recorded output, reference case, comparison context, provenance, and any
catalogue. The sidecar references their values instead of duplicating editable
scientific values. Authored reasons explain declarations; they are not values
or proof of scientific conclusions.

`validateScientificQualification(value)` and
`validateScientificQualificationResult(value)` return `{ valid, errors }` without
mutating their inputs. They perform no artifact I/O, selector dereferencing,
byte hashing, scientific value comparison, unit conversion, or numerical
calculation. They neither import nor invoke the existing comparison gate,
report builders, or public benchmark harness. There is no tolerance, model
aliasing, dataset aliasing, or accuracy claim.

Use the companion validators as well as the JSON Schemas. The schemas constrain
closed shapes and discriminators; the sidecar validator also checks unique
inventory IDs, reference bindings, roles, and evidence ownership. The result
validator checks the relationship between the declared overall status and the
supplied dimension statuses. Schema validation alone is insufficient for these
relational checks. Structural validity is never qualification or authorization.

Every contract array must be dense: each index from zero through `length - 1`
must be an own property. Both validators reject holes before inspecting array
elements, without filling or otherwise mutating the input. This applies to the
artifact inventory, every assessment's evidence references, and result
diagnostics. Dimensions, subject/reference assessments, and dimension results
are closed objects, so arrays cannot replace them. Empty arrays remain valid
only where previously allowed, such as unresolved evidence and diagnostics.

## Inventory and intended pair

Every artifact binding is closed and requires `id`, `role`, `sha256`, `format`,
`schema_version`, and `locator`. IDs follow `[a-z][a-z0-9_-]*` and must be unique.
Digests use exactly `sha256:<64 lowercase hex>`; no aliases, uppercase hex,
weak hashes, trailing text, or unhashed bindings are accepted.

Roles are `raw_execution_input`, `execution_record`, `recorded_output`,
`reference_case`, `comparison_context`, `provenance_record`, `catalogue`, and
`qualification_evidence`. This initial profile requires at least one binding of
every role except `catalogue`, which is optional. Multiple bindings per role
are permitted; the intended pair makes its selections explicitly. These role
requirements belong to this profile, not an assumption about future profiles.

Formats are `json`, `text`, and `pdf`. Execution records, recorded outputs,
reference cases, comparison contexts, provenance records, and catalogues require
JSON and a nonblank declared schema version. Raw execution input requires JSON;
its schema version may be null for an unversioned payload. Evidence may use any
of these formats. Unversioned JSON has a null schema version; text/PDF must have
a null schema version. These are declarations only: support for an artifact's
actual format/version and agreement with its bytes must be verified later.

A locator is nonblank opaque text for a later loader. It is not verified,
opened, fetched, or treated as proof of identity here. A declared digest is
syntax-checked only. Later verified hashes establish exact-byte identity only;
hashes do not establish scientific truth or original-source lineage.

The closed `assessment_pair` names:

- `execution_record_artifact_id` with role `execution_record`;
- `recorded_output` as an artifact/selector reference with role `recorded_output`;
- `reference_case_artifact_id` with role `reference_case`;
- `reference_output` as a selector in that same reference-case artifact;
- `comparison_context_artifact_id` with role `comparison_context`;
- `mode`, exactly `strict_like_for_like`.

The closed `declaration` requires nonblank `declared_by` and `reason`, plus a
real calendar date/time in `declared_at`. Its RFC3339-style syntax is
`YYYY-MM-DDTHH:mm:ss[.fraction]Z`: uppercase `T`, explicit UTC `Z`, and optional
fractional seconds containing one or more digits. Hours are 00-23, minutes and
seconds are 00-59, and leap-second 60 is not accepted. Numeric timezone offsets
remain unsupported; the previous contract was UTC-only. Both the schema pattern
and runtime syntax rule enforce these restrictions, with date-time format and
runtime calendar checks rejecting invalid dates. `declared_at` is the only
timestamp field in these contracts; the result contract has none.

For example, `2026-10-06T10:00:00Z` and `2026-10-06T10:00:00.123Z` are valid;
`2016-12-31T23:59:60Z`, timezone-free timestamps, and impossible calendar dates
are invalid. The declaration is an authored intention to assess a pair, not a
verified execution/reference association.
No `qualified`, `eligible`, `comparable`, `accuracy`, or equivalent manual
qualification override field is allowed.

No real DETONEX/reference pair or N2/NIST association is created. The current
N2/NIST comparison remains unauthorized. Existing unresolved pressure,
standard-state, entropy-reference-state, source-lineage, and NIST dataset
identity metadata remains untouched. Model or provenance names cannot supply
missing scientific definitions.

## Fixed dimensions and assessments

Both `dimensions` and `dimension_results` use these exact required keys, in this
profile's deterministic traversal order:

1. `species_identity`
2. `quantity_identity`
3. `temperature`
4. `initial_pressure`
5. `standard_pressure`
6. `standard_state`
7. `reference_state`
8. `unit`
9. `amount_basis`
10. `material_scope`
11. `sign_convention`
12. `thermochemical_dataset`
13. `scientific_model`
14. `reference_case_revision`
15. `execution_revision`
16. `provenance_record_identity`
17. `execution_reference_association`
18. `recorded_output_execution_association`
19. `qualification_evidence`

Missing or unknown dimensions fail. Each sidecar dimension contains exactly
`subject` and `reference`. Each side is a closed assessment with required
`status`, `value_ref`, `reason`, and `evidence_refs`:

| Status | value_ref | Reason | Evidence |
| --- | --- | --- | --- |
| `RESOLVED` | Non-null reference object | Nonblank | At least one applicable reference |
| `UNRESOLVED` | Null | Nonblank | May be empty |
| `NOT_APPLICABLE` | Null | Nonblank | At least one applicable reference |

`NOT_APPLICABLE` is permitted only for `sign_convention`, explicitly authored
with evidence and reason. No default applicability is assigned. Every other
dimension, including reference state and standard pressure, forbids it. Evidence
presence and ownership can be validated here; its scientific sufficiency cannot.

A `value_ref` is exactly `{ artifact_id, selector }`. Its artifact must be bound.
The selector is a nonempty, non-root JSON Pointer beginning with `/`, with `~0`
and `~1` escapes. `/` selects an empty-name field; it is not the empty root
pointer. Selectors are validated syntactically only, not executed. No scalar
scientific value, including `"unknown"`, `"unresolved"`, or `"not known"`, can
replace this object. No role-to-dimension inference or value typing occurs yet.

Each evidence reference is exactly
`{ artifact_id, selector, supported_dimension, side }`. It must name a bound
`qualification_evidence` artifact, match its owning dimension and its `subject`
or `reference` side, and use either a non-root JSON Pointer or null for the
whole evidence artifact. Evidence rules apply even to optional evidence on an
unresolved assessment.

Unresolved always blocks in the future evaluator. Unresolved on both sides never
means equal, and identical unresolved text never authorizes comparison. This
checkpoint accepts explicit unresolved structures without producing evaluation
results. A reference that later dereferences to a placeholder or an inappropriate
value cannot be detected here; 60B.4B must reject it during binding/type checking
and evaluation. A structurally valid `RESOLVED` declaration proves no truth.

Initial pressure != thermodynamic standard pressure. `standard_state` is also
separate from `standard_pressure`: it may later refer to a source definition,
not a copied pressure scalar. An unresolved pressure or reference state has
`value_ref: null` and cannot contain a 1 bar / 1 atm scalar value. Neither model
names nor source names establish pressure or reference state.

Species identity should later refer to execution-input identity on the subject
side and reference-artifact identity on the reference side. Quantity identity
must later distinguish standard entropy from reaction entropy and other
changes. `amount_basis` and `material_scope` are separate; units do not establish
amount basis. `scientific_model` and `thermochemical_dataset` are also separate,
with no aliases or inferred equivalence. All of these may remain unresolved.

## Future evaluator result

The separate closed result requires `schema_version`,
`qualification_schema_version`, `profile`, `qualification_sha256`, `status`,
`blocking_dimension`, `dimension_results`, `diagnostics`, and `evaluator_version`.
The qualification digest has the same strict representation rules as artifact
digests; its bytes are not verified here. `evaluator_version` is nonblank text,
not proof that an evaluator ran. Diagnostics are closed objects with `dimension`
(a profile key or null for a global diagnostic), nonblank `code`, and nonblank
`message`; the array may be empty.

Each required dimension result is a closed `{ status }` object. Its status is
exactly one of `RESOLVED_EQUAL`, `RESOLVED_DIFFERENT`, `UNRESOLVED`,
`JUSTIFIED_NOT_APPLICABLE`, `INVALID_BINDING`, or `MISSING_EVIDENCE`.
`JUSTIFIED_NOT_APPLICABLE` is restricted to `sign_convention`. No result may
simultaneously claim unresolved and equal; extra equality fields are rejected.

| First blocking dimension status | Required overall status |
| --- | --- |
| `INVALID_BINDING` | `BLOCKED_INVALID_BINDING` |
| `MISSING_EVIDENCE` | `BLOCKED_MISSING_EVIDENCE` |
| `UNRESOLVED` | `BLOCKED_UNRESOLVED` |
| `RESOLVED_DIFFERENT` | `BLOCKED_MISMATCH` |

The blocker is the first blocking dimension in the fixed profile order above,
regardless of object insertion order. There is no severity ranking between
statuses. A blocked result requires this non-null dimension and its matching
overall status. Other blocking results remain explicit in `dimension_results`.

`READY_FOR_STRICT_GATE` requires a null blocker and every dimension either
`RESOLVED_EQUAL` or profile-permitted `JUSTIFIED_NOT_APPLICABLE`. Any unresolved,
different, invalid-binding, or missing-evidence dimension blocks. These are
consistency checks over an already supplied result; they do not compute
scientific outcomes from a sidecar or artifacts. The validator does not prove
that an evaluator actually produced the result or that it agrees with a sidecar.

READY_FOR_STRICT_GATE != scientific accuracy. It is not final comparison
eligibility, acceptance, or permission to bypass the existing strict gate.
There are no `difference`, `percent_difference`, `tolerance`, `accuracy`, or
`pass_within_tolerance` result fields, nor numerical scientific values. Free-text
reasons and diagnostics are explanatory only, never executable authorizations.

## Follow-on work and verification

Checkpoint 60B.4B will separately implement artifact binding/loading,
exact-byte hash verification, artifact-version dispatch, selector resolution,
scientific value typing, evidence assessment, association verification, and
evaluation. No loader, evaluator, CLI, real association, or gate integration is
implemented in 60B.4A. Historical artifacts retain their meaning.

Run `node --test validation/references/scientific-qualification.test.mjs`.
Fixtures use synthetic artifact IDs, nonexistent synthetic locators, and syntax-only
digests; they do not use a real N2/NIST pair or recorded scientific values. Tests
exercise both schemas with the installed AJV draft 2020-12 validator and
`ajv-formats`, using pnpm's existing dependency links without changing manifests
or lockfiles. These are test-only dependencies; run the tests in the installed
workspace. A direct timestamp acceptance table checks schema/runtime parity,
including the original leap-second finding. Sparse-array regressions cover
`Array(1)` and first, middle, and final holes while preserving valid elements.
The runtime validators additionally enforce own indices and relational checks.
Tests also check input
immutability and that tracked files outside the six authorized additions remain
unchanged relative to the checkpoint base. This baseline check is deliberately
checkpoint-specific.
