# Benign N2 entropy recorder

This recorder captures the existing DETONEX N2 NASA-7 entropy helper's returned
value for one supplied temperature. It does not implement thermochemistry,
compare against NIST or NASA, or make an accuracy claim. The source helper's
reference state is unresolved, so the recorded output keeps `reference_state`
null and every equivalence/comparison field null.

## Command

```sh
python -B validation/references/record-benign-n2-entropy.py \
  --input <input.json> \
  --output-dir <existing-external-directory>
```

The input must be a UTF-8 JSON object with exactly `species` and
`temperature_K`, for example:

```json
{
  "species": "N2",
  "temperature_K": 300
}
```

`species` must be exactly `N2`. `temperature_K` must be a JSON number (not a
boolean or numeric string), finite, and within the inclusive range 200–6000 K.
Duplicate JSON keys, non-finite JSON constants, and additional keys are
rejected. The input identity is SHA-256 of the exact input file bytes, including
whitespace and the final newline.

The helper is imported only when the command runs and is called with the
validated species and temperature. Its floating-point result is serialized
without rounding or tolerance. The recorder's standardized unit token is
`J/mol*K`; this is metadata only, with no unit conversion.

The companion `result_identity.sha256` is `sha256:<64 lowercase hex>` computed
over the UTF-8 bytes `entropy\0J/mol*K\0` (each `\0` is one NUL byte), followed
by the unchanged result encoded as one IEEE-754 binary64 big-endian 8-byte
value. Python uses `struct.pack(">d", value)` and Node uses `writeDoubleBE(value)`.
No JSON reconstruction, rounding, or unit conversion participates in this
digest. This result digest is separate from the unchanged exact raw-input-byte
SHA-256 contract.

The companion record requires explicit helper identity metadata:

- `property`: `entropy`
- `quantity_description`: `single-species standard-state molar entropy`
- `unit`: `J/mol*K`
- `model`: `NASA7`
- `provenance_record_id`: `n2-nasa7-g8-02`
- `implementation_module`: `app.services.thermo_nasa7`
- `implementation_symbol`: `_nasa7_s0_J_mol_K`
- `branch_used`: `low` at temperatures up to and including 1000 K, otherwise `high`
- `reference_state_status`: `unresolved`

The branch label records the existing helper's documented rule, not a new
scientific equation. Exactly 1000 K uses `low`; 1000.000001 K uses `high`.
No pressure or reference-state value is inferred, and no reference case is
associated with the execution.

## Checkout and publication safeguards

The command requires the repository root containing this script, an actual
committed HEAD with a 40-character lowercase hexadecimal SHA, and a non-empty
named branch. There is no fixed revision or branch-name requirement. The actual
revision and branch returned by Git are recorded. It rejects
staged or unstaged tracked changes, untracked files, submodule problems, and
Git index flags that could conceal worktree edits (`assume-unchanged` or
`skip-worktree`). The same NUL-delimited `git ls-files -v -z` parser checks
the parent index and every initialized submodule index recursively, even when
`git status` reports no changes. It has no dirty-tree override.
The HEAD and cleanliness checks
are repeated immediately before publication. Publication is refused if HEAD
or the recorded repository identity has changed since the first inspection.

The output directory must already exist and resolve outside the Git checkout.
The recorder creates `benign-n2-recorded-output.json` and
`benign-n2-execution-record.json`; either existing name is a collision and is
never overwritten. Publication uses hard links created from temporary files in
the destination directory. The filesystem must support hard links within that
directory. If publication of the second file fails, the recorder attempts to
remove the first link it created.

Temporary file contents are flushed and fsynced before publication; failures
remain fatal. Directory metadata durability is best-effort and platform-dependent.
Directory-entry fsync is attempted on non-Windows runtimes, with unsupported
operations tolerated; other I/O errors still fail publication and trigger rollback.
Windows Python does not provide the same POSIX directory-open/fsync behavior,
so this directory-only step is skipped on Windows. Data-file fsync is unchanged.

Two-file publication is not atomic. The rollback handles ordinary reported
failures where possible, but cannot guarantee recovery from process termination
or power failure between the two links (or during filesystem metadata writes).

## Validation and tests

The recorded-output document is checked with the existing
`validateRecordedOutput()` implementation. The companion execution record is
checked by its closed schema and validator. The import boundaries are tested in
fresh processes; importing either recorder module does not run a scientific
calculation.

Focused checks:

```sh
python -B validation/references/record-benign-n2-entropy.test.py
node --test validation/references/benign-n2-execution-record.test.mjs
node validation/references/validate-benign-n2-execution-record.mjs <execution-record.json>
```

Cross-runtime regression tests pass Python-generated companion records with
synthetic values `73.125`, `200.0`, and `1e-7` to the actual Node validator,
and reject intentionally incorrect result digests. Publication tests cover the
normal successful path, Windows directory-fsync handling, collision refusal,
and rollback. Recursive submodule tests cover clean indexes and concealed flags.

These checks include synthetic records and mocked helper returns only. Running
the recorder command is a separate act and is not part of the test suite.
