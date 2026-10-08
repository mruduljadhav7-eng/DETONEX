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

## Evidence-attestation contract (60B.4C)

This additive checkpoint defines `schema/scientific-qualification-evidence.schema.json`
and the pure `validateScientificQualificationEvidence(value)` function in
`validate-scientific-qualification-evidence.mjs`. Both use evidence version
`1.0.0`, artifact type `scientific_qualification_attestation`, and the existing
`single-species-standard-state-thermochemistry-strict-v1` profile. The function
returns `{ valid, errors }` and does not mutate inputs. Existing 60B.4A sidecar
and result schemas/validators retain their meaning and remain unchanged.

This is representation validation only: no artifact loader, byte verification,
hash calculation, selector dereferencing, qualification evaluator, diagnostic
CLI, gate invocation, result generation, or numerical scientific comparison.
It neither resolves scientific metadata nor authorizes comparison. There is no
tolerance, unit conversion, model/dataset aliasing, or accuracy claim.

### Envelope and claim permissions

Every attestation has exactly `schema_version`, `artifact_type`, `evidence_id`,
`profile`, `qualification_identity`, `dimension`, `side`, `claim_type`, `target`,
`sources`, `declared_by`, `declared_at`, `reviewed_by`, `reviewed_at`, `reason`,
and `claim`. All objects are closed. Manual qualification/eligibility fields and
replacement scientific values are unsupported. Evidence and actor identifiers
use `[a-z][a-z0-9_-]*`, with no trailing characters or whitespace. Identifiers
record declarations; they confer no authority.

| Claim type / variant | Permitted dimension and side |
| --- | --- |
| `IDENTITY_ATTESTATION` / `source_field_identity` | `species_identity` and `quantity_identity`: subject only; `thermochemical_dataset`: reference only; `temperature`, `initial_pressure`, `unit`, `sign_convention`, `scientific_model`, `reference_case_revision`, `execution_revision`, `recorded_output_execution_association`: either side |
| `IDENTITY_ATTESTATION` / `evidence_coverage` | `qualification_evidence`, either side |
| `NOT_APPLICABLE_ATTESTATION` | `sign_convention`, either side |
| `ASSOCIATION_ATTESTATION` | `execution_reference_association`, either side |
| `PROVENANCE_REVISION_ATTESTATION` | `provenance_record_identity`, either side |

No other claim-type/dimension/side combination is supported. In particular,
`DEFINITION_ATTESTATION`, resolution, scientific-equivalence, and accuracy
attestations are unsupported. A source-field claim is exactly
`{ "kind": "source_field_identity" }`: it identifies reviewed source material
through its target/sources and does not copy the field value. Future software
must check the authoritative artifact role, approved field selector, actual
value type, source status, and association before processing any RESOLVED claim.
This validator does not implement that scientific selector policy.

### Targets, sources, dates, and relational checks

`target` contains exactly `artifact_id`, `sha256`, and `selector`. SHA-256 syntax
is `sha256:` followed by exactly 64 lowercase hexadecimal characters. A selector
is a non-root JSON Pointer with only `~0` and `~1` escapes. No pointer is executed.
The reusable binding shape permits a null selector for a whole artifact; active
attestation targets select a field or the selected output. Whole-artifact source
and coverage-evidence bindings may use null. Array-index resolution, prototype
protection, path containment, and byte verification belong to the future loader.

`sources` is nonempty. Each entry has exactly `artifact_id`, `sha256`, `selector`,
`source_identity`, `source_revision`, `source_version`, `source_date`,
`source_locator`, and `definition_id`. Identity and locator are nonblank text;
revision, version, and definition ID are nonblank text or null. A source date is
a real `YYYY-MM-DD` date or null. A definition ID is citation metadata, not a
new authoritative definition. Locator text may be a citation URL; it is never
fetched, opened, executed, or treated as proof.

The validator rejects duplicate source `(artifact_id, sha256, selector)` tuples,
even if prose metadata differs, and conflicting digest declarations for one ID.
Targets and sources must name projected inventory entries. Non-evidence digests
must match the projected source inventory. The current attestation cannot carry
its own digest in a target, source, or coverage binding. Evidence digests are
otherwise declarations whose bytes remain unverified.

Declaration/review timestamps use real UTC calendar times in
`YYYY-MM-DDTHH:mm:ss[.fraction]Z` form: uppercase T/Z, seconds 00-59, no offsets
or leap seconds. Review cannot precede declaration. Ordering retains all authored
fractional digits, including submillisecond differences; absent and zero-padded
zero fractions represent the same instant. The projected declaration retains
the unchanged 60B.4A declaration contract.

Every array must have an own element at every index. Sparse arrays, inherited
array elements, accessors, and cyclic/non-JSON input are rejected before
projection adaptation. Source/evidence inventories, source descriptors, nested
assessment evidence references, coverage entries, and coverage bindings are all
checked without filling holes or modifying inputs.

Runtime arrays must have exactly ordinary `Array.prototype` and only `length`
and dense canonical own indices. Custom/null prototypes, named properties, own
symbols, and accessor elements are rejected before traversing their contents;
inherited methods/getters are never used for traversal. Reflection failures
return invalid-contract diagnostics. Descriptor inspection and indexed traversal
produce an owned plain-data snapshot for subsequent validation, including reuse
of the unchanged 60B.4A validator. Inputs, including frozen inputs, are not modified.
Runtime is intentionally stricter than JSON Schema for exotic JavaScript shapes:
JSON Schema cannot express prototype restrictions. This boundary assumes a normal
JavaScript runtime; it does not guarantee isolation from arbitrary proxy-trap
side effects or a compromised runtime.

### Qualification identity and digest-cycle avoidance

`qualification_identity` is the exact authored-request projection containing:

- `qualification_schema_version`, `profile`, `declaration`, `assessment_pair`.
- `source_inventory`: non-evidence descriptors with exactly `id`, `role`,
  `sha256`, `format`, and `schema_version`.
- `evidence_inventory_descriptors`: exactly `id`, `role` (qualification_evidence),
  `format`, and `schema_version`; deliberately no digest or locator.
- `dimensions`: all 19 complete, authored, two-sided assessments, including
  status, value_ref, reason, and evidence_refs. These remain declarations,
  not evaluator results or verified scientific facts.

Both inventories must be strictly ascending by ID using exact string order.
IDs are unique across the inventories. Other authored array order is preserved.
There are no projected artifact locators, environment paths, complete sidecar
digest, mutable evaluation status, or result object. Explanatory strings are
opaque; their content is never interpreted or sanitized into scientific meaning.

The schema references existing 60B.4A definitions for the declaration, pair, and
dimensions. Consumers must register that local schema when compiling this schema;
no network schema resolution is required. The runtime validator reuses the pure
60B.4A validator through an in-memory shape adapter. Its fixed placeholder digest
and locator fill only the fields deliberately absent from the projection; they
are not asserted identities of files and are never returned as verified data.

The attestation's evidence_id must name its projected JSON v1 evidence descriptor
and be referenced by the projected assessment for the same dimension and side,
using `/claim` or whole-artifact evidence. Projection checks establish internal
consistency only. A future loader must compare this projection with the actual
sidecar; this checkpoint does not receive or verify that sidecar's bytes.

The complete evidence-file digest lives in the actual sidecar inventory. The
complete sidecar digest belongs to the later qualification result. Neither is
embedded back into this projected identity. Supporting attestations may be
hashed before coverage attestations, then the final sidecar, without requiring a
self-referential hash. Future loading must reject other dependency cycles;
individual representation validation cannot verify a graph of unseen files.

### Coverage, non-applicability, and association

An evidence-coverage claim contains exactly `kind: "evidence_coverage"` and
`entries`. There are exactly 18 entries, in the existing dimension order with
`qualification_evidence` excluded. Each contains `dimension`, `side`, and
`evidence_refs`; each binding contains `artifact_id`, `sha256`, and `selector`.
All entries belong to the envelope side and reproduce that side's projected
assessment evidence references, in authored order, with declared digests added.
An unresolved assessment may have an empty evidence list. Coverage bindings
cannot name evidence used by either qualification_evidence assessment, preventing
direct/reciprocal coverage self-proof within the projected request. The target
is the side's selected output. Coverage does not assert truth or readiness.

A non-applicability claim contains only
`purpose: "non_reaction_sign_convention_not_applicable"`. Its target is the
side's selected output and its sources record the reviewed supporting material.
Only this narrow reaction-direction/heat-release sign convention is covered.
The future evaluator requires independent evidence on both sides; a plain
`"not_applicable"` output string is insufficient. This claim resolves none of
quantity identity, reference state, standard pressure/state, or dataset identity.

An association claim contains exactly `purpose: "pair_selection_only"`,
`mode: "strict_like_for_like"`, `bindings`, `selected_subject_output`,
`selected_reference_output`, and `execution_revision`. The six closed bindings
are raw_execution_input, execution_record, recorded_output, comparison_context,
reference_case, and provenance_record, each with artifact_id and sha256.
Selected outputs contain artifact_id and selector. Execution revision is exactly
40 lowercase hexadecimal characters. Binding roles/digests, selected artifact IDs,
and output references must agree internally with the projected inventory/pair.
The target is the selected output for the envelope side.

The association binds the comparison context intentionally to this execution,
input, recorded output, and revision. Matching temperature does not establish
association. Future evaluation requires one subject-scoped and one
reference-scoped association attestation, with exactly agreeing claim objects
and appropriately differing targets. This checkpoint validates individual
attestations, not bilateral agreement or source contents. Association selects
a pair for review; it never qualifies the pair.

### Provenance applicability and unresolved scientific metadata

A provenance claim has exactly relation
`describes_implementation_at_execution_revision`, execution_record,
execution_revision, provenance_record, provenance_record_id,
implementation_module, implementation_symbol, implementation_file, branch_used,
and model. Record bindings contain artifact_id/sha256, revision is a lowercase
40-hex commit, record ID uses the stable ID syntax, branch is low/high, and helper,
file, and model declarations are nonblank text. The subject target is the selected
execution's `/helper_identity/provenance_record_id`; the reference target is the
bound provenance record's `/record_id`.

This is a reviewed applicability assertion only. It does not establish that the
registry existed at execution time, acquisition history, original scientific
source, dataset equivalence, reference state, or standard pressure. Future
verification must check a pinned supporting source snapshot, the local execution
revision, helper/model identity, and registry bytes. The external Cantera revision
must not substitute for the local execution revision; syntax alone cannot detect
that misuse without the execution artifact. Implementation_file is inert metadata,
not a path to open or execute in this validator.

Under current source contracts, these dimensions cannot be promoted merely by
this evidence contract: species_identity, quantity_identity, standard_pressure,
standard_state, reference_state, amount_basis, material_scope, and
thermochemical_dataset. Required authoritative sources remain incomplete. A
subject species/quantity or reference dataset identity attestation records only
the available side and never fills the missing counterpart. Density basis,
unit text, model names, and coefficient matches cannot manufacture missing facts.

No supplemental attestation may resolve reference_state in evidence schema v1.
Such claim/dimension combinations are rejected. Historical execution unresolved
metadata and nulls remain unchanged. A fully ready synthetic fixture is not
supported by the current source contracts; individual identity and integrity
representations can still be tested. Current N2/NIST comparison remains
unauthorized; this checkpoint creates no real association.

### Trust boundary and verification

SHA-256 can identify exact bytes. It does not prove authorship, truth, reviewer
authenticity, scientific validity, historical applicability, original-source
lineage, dataset equivalence, or accuracy. This contract does not verify bytes;
the future 60B.4B loader will do that. Actor presence != authentication: no
signatures, identity verification, or proof of reviewer independence is supplied.

`software_verified_identity` means future software verified byte identity and
structural bindings. `human_reviewed_scientific_claim` means the system records
reliance on a reviewed claim. Software does not independently prove the claim.
Neither phrase is a manual override field in this contract.

Use both the schema and companion validator. Runtime adds relational checks:
inventory ordering/uniqueness/roles, reference ownership and self-binding,
declared digest consistency, duplicate source tuples, exact review ordering,
coverage correspondence/side, and association/provenance linkage. It does not
add scientific interpretation. Schema basic shapes/types, claim permissions,
and dates are checked for parity with installed AJV in synthetic behavioral tests.

Run `node --test validation/references/scientific-qualification-evidence.test.mjs`
and the existing qualification tests. All new fixtures use synthetic identifiers,
syntax-only digests, and unread source locators. No real execution result is
copied. A checkpoint-specific scope test permits only the three new contract/test
files and this documentation change relative to the 60B.4C base.

## Verified local artifact loading (60B.4B.3)

`readQualificationArtifacts(absoluteQualificationPath, { allowedRoot }?)` in
`read-qualification-artifacts.mjs` reads the sidecar itself, rejects malformed
JSON, and calls the unchanged `validateScientificQualification` before opening
artifacts. There is no arbitrary parsed-object entry point. The returned
`qualification_sha256` hashes the exact sidecar bytes, never a reserialization.
Relative sidecar paths are rejected; the current working directory has no effect.
The artifact root is the canonical parent directory of the sidecar. An optional
absolute allowedRoot additionally confines the sidecar; it does not change the
artifact root.

Artifact locators use ASCII letters, digits, underscore, hyphen, period, and
forward-slash separators only. Empty components, dot/parent components, trailing
periods, Windows device names, absolute/drive/UNC/device paths, backslashes,
URI/ADS colons, encoding/expansion syntax, and control characters are rejected
before path construction. No URL decoding or environment expansion occurs.
Containment uses path components. Component lstat checks reject links/junctions;
realpath containment and canonical-path checks reject detectable redirection.
The sidecar ancestry is also inspected. Final targets must be regular files.
Portable Node cannot detect every Windows reparse mechanism or guarantee safety
against every hostile concurrent directory replacement. This is not a race-proof
filesystem sandbox. Only trusted local filesystem roots should be supplied.

Artifacts load in exact sorted ID order. Canonical paths and available device/inode
identities reject duplicate physical files, including hardlinks when the platform
exposes a nonzero inode. The sidecar is included in this identity tracking. Each
file handle performs one bounded content read and is closed on success or failure.
Size, device/inode, modification/change/birth metadata, and path identity are
checked around that read. Short reads fail closed. Hashing and JSON parsing use
the same retained buffer; parsing never reopens a file. Matching hashes establish
byte identity only. Undetectable concurrent rewrites remain a portable-API limit.

Every file, including opaque evidence and the sidecar, is limited to 16 MiB
(`MAX_QUALIFICATION_FILE_BYTES`). Allocation is bounded by the inspected size
plus one byte, which detects growth. JSON permits at most 64 nested containers
(`MAX_QUALIFICATION_JSON_DEPTH`). These are infrastructure resource limits, not
scientific tolerances. JSON decoding uses fatal UTF-8 and rejects UTF-8 BOMs.
A recursive lexical pass rejects decoded duplicate object keys, including escaped
equivalents, before ordinary JSON.parse. Hashing includes every original byte.

Role/version dispatch is explicit:

| Role | Supported format/version | Check |
| --- | --- | --- |
| raw_execution_input | JSON / null | Existing benign recorder input: exactly species N2 and finite numeric temperature_K in the inclusive 200–6000 range |
| execution_record | JSON / 1.0.0 | Pure validateBenignN2ExecutionRecord export; its CLI is never invoked |
| recorded_output | JSON / 1.0.0 | validateRecordedOutput |
| reference_case | JSON / 1.0.0 | validateReferenceCase |
| comparison_context | JSON / 1.0.0 or 1.1.0 | validateDetonexComparisonContext |
| catalogue | JSON / 1.0.0 | validateBenchmarkCatalogue |
| qualification_evidence | JSON / 1.0.0 | validateScientificQualificationEvidence |
| qualification_evidence | text or PDF / null | Opaque exact-byte identity only |
| provenance_record | JSON / 1.0.0 | Narrow existing-profile structural identity subset described below |

Embedded schema_version must equal the declaration. Unsupported combinations
fail; there is no generic JSON fallback. Existing validators enforce their own
finite-number requirements. The execution validator's existing binary64 digest
check is an integrity check; no scientific property is recomputed.

There is no reusable pure provenance validator. The local structural check uses
only fields already present in the controlled registry and merged binding design:
the fixed N2 record ID/species/quantity family, implementation file/symbol/model,
nonempty helper-selection descriptors with file/symbol/condition/branch fields,
and object/array containers for existing provenance metadata. It is deliberately
not a new general provenance contract or a replacement for the registry tests.
It does not check coefficient tuples, validate narrative claims, resolve source
lineage, or establish applicability to an execution. A structurally loaded record
must not be described as scientifically validated provenance.

The result contains only qualification_sha256, the frozen qualification snapshot,
and an ID-sorted frozen artifact array. Artifact descriptors expose ID, role,
format, version, digest, byte length, and deeply frozen JSON snapshot (null for
opaque evidence). No buffers, handles, Maps, or Sets escape. A module-private
WeakMap authenticates returned load objects.
`resolveVerifiedQualificationArtifact(load, artifactId, selector)` rejects forged
or copied load objects. Future evaluators must use this loader capability, never
trust a structural `verified: true` claim or treat standalone parsed data as verified.

The exported pure `resolveQualificationPointer(snapshot, pointer)` is only a
safe lookup primitive, not a byte-verification capability. Non-root pointers
decode ~0 and ~1 exactly once. Own data descriptors prevent inherited lookup and
getter execution. Prototype-sensitive tokens (__proto__, constructor, prototype)
are rejected anywhere. Arrays require canonical decimal indices, own elements,
and in-range safe integers; append tokens and leading zeros are rejected. Missing
properties, primitive traversal, and undefined never succeed. The authenticated
resolver permits null for a whole JSON snapshot or opaque descriptor, and rejects
every non-null text/PDF selector. Selectors are resolved explicitly on request;
loading alone does not assert that sidecar selectors or cross-artifact claims hold.
Authoritative scientific selector policy belongs to the future evaluator.

Failures throw QualificationLoadError with a stable code and optional artifact_id,
without OS exception dumps or absolute paths. Invalid sidecar declarations fail
QUALIFICATION_INVALID before role dispatch; supported sidecars with unsupported
artifact versions fail VERSION_UNSUPPORTED. Other codes distinguish locator/path,
physical identity/read, digest, UTF-8/BOM/JSON, artifact contract, and pointer errors.

No loader operation performs network access, subprocess execution, dynamic imports,
scientific equality, unit conversion, aliasing, or qualification evaluation. It
does not invoke the comparison gate or create readiness results. Text/PDF evidence
is never interpreted. No real N2/NIST association or comparison is authorized;
the future evaluator and diagnostic CLI remain separate checkpoints.

Run `node --test validation/references/scientific-qualification-loader.test.mjs`.
Tests create and clean synthetic OS temporary directories, instrument actual file
handles to prove read-once/same-buffer behavior and detected changes, and exercise
Windows junctions. Symlink creation is explicitly skipped when platform privileges
do not permit it; this does not weaken production rejection.

## Deterministic qualification evaluation (60B.4B.4)

`evaluateScientificQualification(verifiedLoad)` consumes only objects returned by
`readQualificationArtifacts`. It authenticates the load through the loader's
module-private capability before reading any input properties. Structural clones
and `verified: true` objects fail with `VERIFIED_LOAD_REQUIRED`; they cannot yield
a qualification result. Loader failures remain loader errors. The evaluator does
no filesystem or network I/O and uses no subprocess, runtime Git, environment,
clock, or dynamic imports. Its version is `scientific-qualification-evaluator-1`.

The frozen `SCIENTIFIC_QUALIFICATION_POLICY` explicitly owns all 19 dimensions:
value kind, subject/reference role and selector, permitted claims, exact identity
permission, and sign-only non-applicability. `$output` expands only to the pair's
selected output in the corresponding artifact role. Selected outputs must be
canonical array-element pointers. A null policy endpoint means no authoritative
source is available. Arbitrary selectors, additional reference-case fields,
case names, narratives, units, and coefficient matches cannot fill that gap.

Temperature uses execution `/input_identity/temperature_K` and reference
`/conditions/initial_temperature/value`, with the contract's Kelvin unit checked
against the reference unit. Initial pressure uses the bound comparison context
and reference run-condition `/conditions/initial_pressure/value`, with exact unit
identity. Paired unknown pressure stays unresolved; initial pressure never supplies
standard pressure. Unit/sign fields belong to the selected outputs. Model identity
uses execution `/helper_identity/model` and reference
`/comparison_context/model_or_eos`. Reference-case revision uses the context and
reference `/comparison_context/case_revision`; it is not a publication or Git
revision. Context-owned comparisons additionally require bilateral association
attestations. Execution revision compares the execution revision with recorded
output commit provenance as an integrity check, not a reference publication.

Every authored reference resolves through the authenticated loader pointer API.
JSON attestation envelopes must satisfy the merged evidence validator and match
the complete current qualification projection structurally: object key order is
irrelevant, while authored array order and exact scalar values are preserved.
Targets must match the side's approved binding. Source, target, and coverage
digests/selectors bind to loaded bytes. Dependency validation is iterative and
rejects cycles and their dependents; coverage cannot prove itself or another
coverage attestation. Opaque text/PDF bytes cannot substitute for a required JSON
claim and are never interpreted. Coverage establishes inventory completeness
only, and invalid covered bindings also block coverage.

`source_field_identity` identifies a reviewed source field; the compared value
still comes from that field. Association claims must agree bilaterally and bind
all six artifacts, both selected outputs, and the actual execution revision.
Raw input hashes/species/temperature, recorded provenance hash/commit/timestamp,
and execution result property/unit/finite binary64 value must agree exactly.
The existing loader validator has already checked the execution result digest;
the evaluator does not recalculate a scientific result. The context temperature
must also be consistent, but that agreement alone never establishes association.
Association means pair selection only and resolves no other scientific dimension.

Provenance claims check the pinned record, local execution revision, record ID,
module/helper/file/model/branch declarations and registry helper entry. Both sides'
claims must agree and must not contradict an association's provenance binding.
This records reviewed applicability only, never original-source lineage or
scientific metadata. Sources are pinned supporting snapshots; `declared_by` and
`reviewed_by` remain unauthenticated declarations without proof of independence.
Hashes establish exact byte identity only, not authorship, truth, applicability,
dataset equivalence, or accuracy.

Unknown/null values and placeholder-only strings stay blocking. Placeholder
detection recognizes blank text and case-insensitive `unknown`, `unresolved`,
`not known`, `N/A`, `not_applicable`, and `null`, including surrounding whitespace;
it never transforms a value for equality. Unexpected non-null value types or
unauthorized bindings yield `INVALID_BINDING`. Missing applicable JSON evidence
yields `MISSING_EVIDENCE`. An honest `UNRESOLVED` assessment is never promoted by
matching prose or coverage. `NOT_APPLICABLE` requires the exact non-reaction sign
claim on both sides; a one-sided justification remains blocking.

Authorized strings compare exactly, without trimming, case folding, or aliases.
Authorized finite numbers use `Object.is`, distinguishing positive and negative
zero. This is representation identity only: no numerical scientific comparison,
difference arithmetic, tolerance, rounding, unit conversion, calibration, or model
or dataset aliasing is implemented. Structured values are used only for the
explicit association, coverage, and recorded-execution integrity checks, not
generic scientific object equality.

Within a dimension, invalid bindings take precedence over missing evidence and
unresolved declarations. Across dimensions the unchanged result contract requires
the **first blocker in `QUALIFICATION_DIMENSIONS` order**, not global severity
ranking. Diagnostics follow that same order with stable codes and short messages.
The result uses the loader's exact sidecar digest, never a JSON reserialization,
is validated with `validateScientificQualificationResult`, and is deeply frozen.
Loader snapshots and authored qualifications are not modified.

`READY_FOR_STRICT_GATE` is represented only when all dimensions are equal or
validly sign-not-applicable. It means eligibility for the separate strict gate,
not scientific accuracy, acceptance, certification, safety, or validation. The
evaluator never imports or calls that gate. The current policy deliberately has
no all-ready source path: species/quantity reference identity, standard pressure,
standard state, reference state, amount basis, material scope, and subject dataset
identity remain incomplete. Authored attempts to resolve unavailable endpoints
are invalid bindings. Current N2/NIST remains unqualified and blocked; no real
association is created. Consequently an evaluator-level all-ready fixture and a
top-level mismatch fixture are not manufactured past these earlier blockers;
the existing result-contract tests cover those structural result forms.

Run `node --test validation/references/scientific-qualification-evaluator.test.mjs`.
Fixtures are synthetic local bytes passed through the real loader, including
negative cases rejected before evaluation by existing contracts. No loader,
schema, existing validator, comparison gate, or scientific file is changed.

### Binding finalization and evidence ordering (60B.4B.4A)

Local assessment processing checks every evidence reference, retains all valid
applicable claims, and remembers any binding failure before classifying the
assessment. Claims are deduplicated by verified envelope ID and processed in exact
ID order; whole-artifact and `/claim` references identify the same envelope.
An invalid reference cannot suppress later valid claims, and valid claims cannot
hide an invalid reference. Authored arrays are never sorted or mutated, and their
order supplies no evaluation precedence.

Cross-artifact and cross-claim checks precede finalization of all non-coverage
dimension outcomes. Qualification-evidence coverage is finalized afterward using
those final outcomes, including bilateral and recorded-output integrity failures.
A covered `INVALID_BINDING` propagates to coverage as `INVALID_BINDING`; ordinary
`UNRESOLVED` scientific facts do not invalidate coverage bookkeeping or become
resolved through coverage. The unchanged fixed dimension order then determines
the first blocker, top-level status, and ordered diagnostics.

Regression tests compare complete logical results and ordered diagnostics across
valid, invalid-first, invalid-last, and six three-reference permutations. Each
permutation changes the authored sidecar bytes, so its exact sidecar digest is
verified separately; every other result field must match. No digest is replaced
or canonicalized by the evaluator. Scientific policy and readiness restrictions
are unchanged.

## Controlled diagnostic runner (60B.4B.5)

Run `node validation/references/run-scientific-qualification.mjs <qualification-sidecar.json>`.
Exactly one local sidecar path is accepted, absolute or relative to the caller's
working directory. `-h` and `--help` print deterministic usage text and exit 0.
Artifact resolution remains entirely with the secure loader, relative to the
selected sidecar directory. URLs, network paths, stdin (`-`), extra arguments,
and output-file options are unsupported.

`runScientificQualificationFile(path)` calls the existing secure file loader and
passes its genuine capability directly to the existing evaluator. It accepts no
parsed qualification, artifact map, supplied digest, or verification override.
The runner never reconstructs trusted state, rereads artifacts, computes a digest,
or enriches the evaluator result. Verification belongs to the loader;
classification belongs to the evaluator. `main(args, io)` optionally accepts only
stdout/stderr sinks for output handling, not replacement loader/evaluator functions.
Importing the module does not execute the CLI.
Direct ESM execution uses filesystem-aware identity: both the entry path and
module path are canonicalized with `realpathSync.native`. Supported local
junction/symlink entry paths therefore execute the CLI; imports remain inert,
including when the importing process has no entry path or it cannot be resolved.
This check only resolves module paths; qualification contents remain loader-owned.

Completed evaluation emits only the result object as indented JSON with a final
literal LF on stdout; stderr is empty. The existing result validator checks it
before emission. Repeated runs on identical bytes produce identical output,
including the unchanged exact sidecar digest. Every completed `BLOCKED_*` result
exits 0: a scientific blocker is not a CLI transport failure.

| Exit code | Meaning |
| --- | --- |
| 0 | Evaluation completed and result emitted, or help requested |
| 2 | Incorrect CLI usage |
| 3 | Sidecar path or secure loading failed |
| 4 | Unexpected evaluator/runner or output-sink failure |

Failures emit no qualification result. Stderr contains one compact JSON diagnostic
with stable code/message and final LF. Loading diagnostics additionally preserve
the loader's safe machine cause code; raw exception messages, stack traces,
artifact contents, and absolute local paths are not emitted. An output sink that
itself fails may prevent delivery of diagnostics; the runner cannot retract bytes
already accepted by an external sink.

There are no output-file writes, stdin qualification mode, network operations,
subprocesses, dynamic imports, scientific calculations, conversions, tolerance,
or strict-gate invocation. READY means eligibility for a separate strict gate
only; it is not scientific success. Current policy keeps READY unreachable and
the current N2/NIST qualification blocked. No real pairing or scientific fixture
is added. Run `node --test validation/references/scientific-qualification-runner.test.mjs`
for temporary synthetic file/CLI tests.

## In-memory eligibility handoff (60B.4B.6)

`prepareScientificQualificationHandoff(path)` in
`prepare-scientific-qualification-handoff.mjs` accepts exactly one primitive
qualification-sidecar path string, with no coercion, options, or overrides. It
calls the real programmatic runner once, preserving the secure loader and genuine
loader-state-to-evaluator chain. Arbitrary result objects and previously returned
handoff envelopes are rejected. Result validation checks consistency only;
schema validity is not authorization.

The fresh, frozen envelope has exactly seven primitive string fields, in order:
`handoff_status`, `qualification_status`, `qualification_sha256`, `profile`,
`qualification_schema_version`, `qualification_result_schema_version`, and
`evaluator_version`. The result's `schema_version` supplies
`qualification_result_schema_version`; all other source metadata is copied
unchanged. No scientific values, artifact contents, or mutable references escape.

Each of `BLOCKED_INVALID_BINDING`, `BLOCKED_MISSING_EVIDENCE`,
`BLOCKED_UNRESOLVED`, and `BLOCKED_MISMATCH` returns `HANDOFF_BLOCKED` normally.
Only `READY_FOR_STRICT_GATE` maps to `HANDOFF_ELIGIBLE`, meaning eligibility for
consideration by a separate future strict gate. Unknown statuses fail closed.
Current authoritative-source restrictions keep READY unreachable; its mapping
and the unknown-status fallback have structural coverage, without a production
injection hook or an end-to-end READY fixture. Current N2/NIST remains blocked.

Input, loading, evaluation, and contract failures reject with a fresh error whose
public name is `ScientificQualificationHandoffError`, code is
`QUALIFICATION_HANDOFF_FAILED`, and message is
`Scientific qualification handoff could not be prepared.` The error retains no
underlying cause or exception text, and its own stack property is removed before
exposure. This does not claim that the JavaScript runtime never captured a stack
internally. A completed blocked qualification is not a processing failure.

`qualification_sha256` remains the secure loader's identity of exact sidecar
bytes. There is no new handoff digest. Neither this hash nor the frozen envelope
authenticates an authorization token or proves scientific truth or authorship.
The envelope is output-only and is not independently authenticatable. A future
gate adapter must re-establish trusted provenance internally and bind its exact
inputs to the same authenticated qualification/artifact snapshot; accepting an
arbitrary caller-supplied envelope is insufficient. This checkpoint does not
implement that adapter.

There is no CLI, file persistence, network, subprocess, environment policy,
time/randomness, gate import/invocation, or scientific computation, conversion,
tolerance, or aliasing. Run
`node --test validation/references/scientific-qualification-handoff.test.mjs`
for real-chain tests using temporary benign synthetic files.
