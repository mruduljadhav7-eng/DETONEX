"""Focused contract, isolation, checkout, and safe-publication tests."""

from __future__ import annotations

import ast
import errno
import hashlib
import importlib.util
import io
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from datetime import datetime, timezone
from unittest.mock import patch


SCRIPT = Path(__file__).with_name("record-benign-n2-entropy.py")
SPEC = importlib.util.spec_from_file_location("benign_n2_recorder_test_target", SCRIPT)
assert SPEC and SPEC.loader
recorder = importlib.util.module_from_spec(SPEC)
sys.modules[SPEC.name] = recorder
SPEC.loader.exec_module(recorder)
SYNTHETIC_REVISION = "0123456789abcdef0123456789abcdef01234567"
SYNTHETIC_BRANCH = "synthetic/benign-recorder"


class FakeGit:
    def __init__(self, changes: dict[tuple[str, ...], tuple[int, str]] | None = None):
        self.root = Path("/tmp/benign-n2-git-root").resolve()
        self.revision = SYNTHETIC_REVISION
        self.branch = SYNTHETIC_BRANCH
        self.changes = changes or {}
        self.calls: list[tuple[str, ...]] = []

    def __call__(self, args, **kwargs):
        key = tuple(args[1:])
        self.calls.append(key)
        code, stdout = 0, ""
        if key == ("rev-parse", "--show-toplevel"):
            stdout = str(self.root) + "\n"
        elif key == ("rev-parse", "--verify", "HEAD^{commit}"):
            stdout = self.revision + "\n"
        elif key == ("branch", "--show-current"):
            stdout = self.branch + "\n"
        elif key == ("ls-files", "-v", "-z"):
            stdout = "H tracked.txt\0"
        elif key == ("submodule", "status", "--recursive"):
            stdout = ""
        elif key == (
            "submodule", "foreach", "--recursive", "--quiet",
            "git status --porcelain=v2 --no-branch --untracked-files=all",
        ):
            stdout = ""
        elif key == (
            "submodule", "foreach", "--recursive", "--quiet",
            "git ls-files -v -z",
        ):
            stdout = ""
        code, stdout = self.changes.get(key, (code, stdout))
        return subprocess.CompletedProcess(args, code, stdout, "")


def valid_input(temperature=300):
    return {"species": "N2", "temperature_K": temperature}


class InputContractTests(unittest.TestCase):
    def test_accepts_inclusive_endpoints_and_interior_numbers(self):
        for temperature in (200, 200.0, 300, 1000.5, 6000):
            with self.subTest(temperature=temperature):
                self.assertEqual(
                    recorder.parse_input_bytes(
                        json.dumps(valid_input(temperature)).encode()
                    )["temperature_K"],
                    temperature,
                )

    def test_rejects_non_object(self):
        for raw in (b"[]", b"null", b'"N2"', b"42"):
            with self.subTest(raw=raw), self.assertRaises(recorder.RecorderError):
                recorder.parse_input_bytes(raw)

    def test_rejects_missing_fields(self):
        for value in ({"species": "N2"}, {"temperature_K": 300}, {}):
            with self.subTest(value=value), self.assertRaises(recorder.RecorderError):
                recorder.parse_input_bytes(json.dumps(value).encode())

    def test_rejects_additional_fields(self):
        value = {**valid_input(), "pressure_Pa": 100000}
        with self.assertRaisesRegex(recorder.RecorderError, "additional keys"):
            recorder.parse_input_bytes(json.dumps(value).encode())

    def test_rejects_wrong_species(self):
        for species in ("n2", "N2 ", "O2", 2, None):
            value = {**valid_input(), "species": species}
            with self.subTest(species=species), self.assertRaises(recorder.RecorderError):
                recorder.parse_input_bytes(json.dumps(value).encode())

    def test_rejects_booleans_and_numeric_strings(self):
        for value in (True, False, "300", None, [], {}):
            raw = json.dumps({**valid_input(), "temperature_K": value}).encode()
            with self.subTest(value=value), self.assertRaisesRegex(
                recorder.RecorderError, "JSON number"
            ):
                recorder.parse_input_bytes(raw)

    def test_rejects_out_of_range_temperatures(self):
        for value in (199.999, 6000.001, -1, 1e100):
            raw = json.dumps({**valid_input(), "temperature_K": value}).encode()
            with self.subTest(value=value), self.assertRaisesRegex(
                recorder.RecorderError, "200–6000"
            ):
                recorder.parse_input_bytes(raw)

    def test_rejects_nonfinite_json_values(self):
        for raw in (
            b'{"species":"N2","temperature_K":NaN}',
            b'{"species":"N2","temperature_K":Infinity}',
            b'{"species":"N2","temperature_K":-Infinity}',
            b'{"species":"N2","temperature_K":1e9999}',
        ):
            with self.subTest(raw=raw), self.assertRaises(recorder.RecorderError):
                recorder.parse_input_bytes(raw)

    def test_rejects_duplicate_keys(self):
        for raw in (
            b'{"species":"N2","species":"N2","temperature_K":300}',
            b'{"species":"N2","temperature_K":300,"temperature_K":301}',
        ):
            with self.subTest(raw=raw), self.assertRaisesRegex(
                recorder.RecorderError, "duplicate"
            ):
                recorder.parse_input_bytes(raw)

    def test_rejects_invalid_utf8_and_malformed_json(self):
        for raw in (b"\xff", b'{"species":'):
            with self.subTest(raw=raw), self.assertRaises(recorder.RecorderError):
                recorder.parse_input_bytes(raw)


class CheckoutGuardTests(unittest.TestCase):
    def setUp(self):
        self.root = FakeGit().root
        self.root.mkdir(parents=True, exist_ok=True)

    def tearDown(self):
        # The mock does not touch files, but don't leave its shared temp root.
        try:
            self.root.rmdir()
            self.root.parent.rmdir()
        except OSError:
            pass

    def test_accepts_arbitrary_clean_revision_and_inspects_submodules_and_flags(self):
        git = FakeGit()
        git.revision = "b" * 40
        git.branch = "synthetic/another-named-branch"
        identity = recorder.inspect_clean_checkout(self.root, git)
        self.assertEqual(identity["revision"], git.revision)
        self.assertEqual(identity["branch"], git.branch)
        self.assertIn(("ls-files", "-v", "-z"), git.calls)
        self.assertIn(("submodule", "status", "--recursive"), git.calls)
        self.assertTrue(any(call[:2] == ("submodule", "foreach") for call in git.calls))

    def test_rejects_wrong_repository_root(self):
        git = FakeGit()
        root_call = ("rev-parse", "--show-toplevel")
        git.changes[root_call] = (0, "/tmp/not-the-requested-root\n")
        with self.assertRaisesRegex(recorder.RecorderError, "repository root"):
            recorder.inspect_clean_checkout(self.root, git)

    def test_rejects_malformed_head_shas(self):
        for revision in ("A" * 40, "a" * 39, "a" * 41, "g" * 40, "", "not-a-commit"):
            git = FakeGit({("rev-parse", "--verify", "HEAD^{commit}"): (0, revision)})
            with self.subTest(revision=revision), self.assertRaisesRegex(
                recorder.RecorderError, "40-character lowercase"
            ):
                recorder.inspect_clean_checkout(self.root, git)

    def test_rejects_detached_head(self):
        git = FakeGit({("branch", "--show-current"): (0, "\n")})
        with self.assertRaisesRegex(recorder.RecorderError, "named Git branch"):
            recorder.inspect_clean_checkout(self.root, git)

    def test_rejects_tracked_and_untracked_status_entries(self):
        key = ("status", "--porcelain=v2", "--no-renames", "--untracked-files=all")
        for status in ("1 .M file.txt\n", "? new.txt\n"):
            with self.subTest(status=status):
                git = FakeGit({key: (0, status)})
                with self.assertRaisesRegex(recorder.RecorderError, "not clean"):
                    recorder.inspect_clean_checkout(self.root, git)

    def test_rejects_staged_and_worktree_diff(self):
        for diff in (
            ("diff", "--quiet", "--ignore-submodules=none"),
            ("diff", "--cached", "--quiet", "--ignore-submodules=none"),
        ):
            with self.subTest(diff=diff):
                git = FakeGit({diff: (1, "")})
                with self.assertRaisesRegex(recorder.RecorderError, "contains changes"):
                    recorder.inspect_clean_checkout(self.root, git)

    def test_rejects_assume_unchanged_and_skip_worktree_index_flags(self):
        for listing in ("h hidden.txt\0", "S hidden.txt\0"):
            with self.subTest(listing=listing):
                git = FakeGit({("ls-files", "-v", "-z"): (0, listing)})
                with self.assertRaisesRegex(recorder.RecorderError, "index contains"):
                    recorder.inspect_clean_checkout(self.root, git)

    def test_rejects_submodule_assume_unchanged_and_skip_worktree(self):
        key = (
            "submodule", "foreach", "--recursive", "--quiet",
            "git ls-files -v -z",
        )
        for tag in ("h", "S", "s"):
            with self.subTest(tag=tag):
                git = FakeGit({key: (0, f"H clean.txt\0{tag} nested hidden\nfile.txt\0")})
                with self.assertRaisesRegex(recorder.RecorderError, "submodule index contains"):
                    recorder.inspect_clean_checkout(self.root, git)
                self.assertIn(key, git.calls)

    def test_accepts_clean_recursive_submodule_indexes(self):
        key = (
            "submodule", "foreach", "--recursive", "--quiet",
            "git ls-files -v -z",
        )
        git = FakeGit({
            ("submodule", "status", "--recursive"): (
                0, f" {SYNTHETIC_REVISION} child\n {SYNTHETIC_REVISION} child/nested\n"
            ),
            key: (0, "H child-file.txt\0H nested-file.txt\0"),
        })
        identity = recorder.inspect_clean_checkout(self.root, git)
        self.assertEqual(identity["revision"], SYNTHETIC_REVISION)
        self.assertIn(key, git.calls)

    def test_submodule_index_inspection_failure_is_rejected(self):
        git = FakeGit({
            ("submodule", "foreach", "--recursive", "--quiet", "git ls-files -v -z"):
                (1, "synthetic submodule inspection failure"),
        })
        with self.assertRaisesRegex(recorder.RecorderError, "submodule inspection failure"):
            recorder.inspect_clean_checkout(self.root, git)

    def test_rejects_submodule_states_and_submodule_worktree_changes(self):
        for state in ("-0123456789abcdef0123456789abcdef01234567 sub\n",
                      "+0123456789abcdef0123456789abcdef01234567 sub\n",
                      "U0123456789abcdef0123456789abcdef01234567 sub\n"):
            git = FakeGit({("submodule", "status", "--recursive"): (0, state)})
            with self.subTest(state=state), self.assertRaises(recorder.RecorderError):
                recorder.inspect_clean_checkout(self.root, git)
        dirty_key = (
            "submodule", "foreach", "--recursive", "--quiet",
            "git status --porcelain=v2 --no-branch --untracked-files=all",
        )
        git = FakeGit({dirty_key: (0, "1 .M file\n")})
        with self.assertRaisesRegex(recorder.RecorderError, "submodule worktree"):
            recorder.inspect_clean_checkout(self.root, git)


class DirectoryDurabilityTests(unittest.TestCase):
    def test_windows_directory_fsync_is_skipped(self):
        directory = Path.cwd()
        with patch.object(recorder.os, "name", "nt"):
            with patch.object(recorder.os, "open", side_effect=PermissionError) as opened:
                with patch.object(recorder.os, "fsync") as synced:
                    recorder._fsync_directory_if_supported(directory)
        opened.assert_not_called()
        synced.assert_not_called()

    def test_supported_directory_is_fsynced_and_closed(self):
        directory = Path.cwd()
        with patch.object(recorder.os, "name", "posix"):
            with patch.object(recorder.os, "open", return_value=123) as opened:
                with patch.object(recorder.os, "fsync") as synced:
                    with patch.object(recorder.os, "close") as closed:
                        recorder._fsync_directory_if_supported(directory)
        opened.assert_called_once_with(directory, os.O_RDONLY)
        synced.assert_called_once_with(123)
        closed.assert_called_once_with(123)

    def test_unsupported_directory_operations_are_tolerated(self):
        directory = Path.cwd()
        for error in (errno.EINVAL, errno.ENOSYS, errno.ENOTSUP, errno.EOPNOTSUPP):
            with self.subTest(error=error), patch.object(recorder.os, "name", "posix"):
                with patch.object(recorder.os, "open", side_effect=OSError(error, "unsupported")):
                    recorder._fsync_directory_if_supported(directory)
                with patch.object(recorder.os, "open", return_value=123):
                    with patch.object(recorder.os, "fsync", side_effect=OSError(error, "unsupported")):
                        with patch.object(recorder.os, "close") as closed:
                            recorder._fsync_directory_if_supported(directory)
                closed.assert_called_once_with(123)

    def test_directory_io_failure_is_not_suppressed(self):
        directory = Path.cwd()
        with patch.object(recorder.os, "name", "posix"):
            with patch.object(recorder.os, "open", return_value=123):
                with patch.object(recorder.os, "fsync", side_effect=OSError(errno.EIO, "I/O failure")):
                    with patch.object(recorder.os, "close") as closed:
                        with self.assertRaises(OSError):
                            recorder._fsync_directory_if_supported(directory)
        closed.assert_called_once_with(123)


class RecordAndPublicationTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.base = Path(self.temp.name)
        self.repo = self.base / "checkout"
        self.repo.mkdir()
        self.input_path = self.base / "input.json"
        self.raw = b'{ "species": "N2", "temperature_K": 300 }\n'
        self.input_path.write_bytes(self.raw)
        self.out = self.base / "outside"
        self.out.mkdir()

    def tearDown(self):
        self.temp.cleanup()

    def test_raw_input_hash_covers_exact_bytes(self):
        parsed = recorder.parse_input_bytes(self.raw)
        repository = {
            "root": str(self.repo),
            "branch": SYNTHETIC_BRANCH,
            "revision": SYNTHETIC_REVISION,
        }
        output, sidecar = recorder._build_documents(
            parsed,
            self.raw,
            repository,
            lambda species, temperature: 123.45678901234567,
            datetime(2026, 9, 24, tzinfo=timezone.utc),
        )
        expected = "sha256:" + hashlib.sha256(self.raw).hexdigest()
        self.assertEqual(output["provenance"]["input_hash"], expected)
        self.assertEqual(sidecar["input_identity"]["sha256"], expected)
        compact_raw = b'{"species":"N2","temperature_K":300}'
        self.assertEqual(recorder.parse_input_bytes(compact_raw), parsed)
        compact_output, compact_sidecar = recorder._build_documents(
            parsed, compact_raw, repository, lambda species, temperature: 123.45678901234567,
            "2026-09-24T00:00:00.000000Z",
        )
        compact_digest = "sha256:" + hashlib.sha256(compact_raw).hexdigest()
        self.assertNotEqual(compact_digest, expected)
        self.assertEqual(compact_output["provenance"]["input_hash"], compact_digest)
        self.assertEqual(compact_sidecar["input_identity"]["sha256"], compact_digest)

    def test_preserves_helper_float_unit_and_null_comparison_fields(self):
        parsed = valid_input(1234)
        repository = {
            "root": str(self.repo),
            "branch": SYNTHETIC_BRANCH,
            "revision": SYNTHETIC_REVISION,
        }
        exact = 123.45678901234567
        output, sidecar = recorder._build_documents(
            parsed,
            b"input",
            repository,
            lambda species, temperature: exact,
            datetime(2026, 9, 24, tzinfo=timezone.utc),
        )
        self.assertIs(output["detonex_outputs"][0]["value"], exact)
        self.assertEqual(output["detonex_outputs"][0]["unit"], "J/mol*K")
        self.assertIsNone(output["detonex_outputs"][0]["sign_convention"])
        self.assertIsNone(output["detonex_outputs"][0]["reference_state"])
        self.assertTrue(all(v is None for v in output["input_equivalence"].values()))
        self.assertEqual(sidecar["reference_state_metadata"]["status"], "unresolved")
        self.assertIsNone(sidecar["reference_state_metadata"]["value"])
        self.assertTrue(all(v is None for v in sidecar["comparison_metadata"].values()))

    def test_helper_is_called_once_with_species_and_temperature(self):
        calls = []

        def helper(species, temperature):
            calls.append((species, temperature))
            return 11.25

        parsed = valid_input(300)
        repository = {
            "root": str(self.repo),
            "branch": SYNTHETIC_BRANCH,
            "revision": SYNTHETIC_REVISION,
        }
        recorder._build_documents(
            parsed, self.raw, repository, helper, datetime(2026, 9, 24, tzinfo=timezone.utc)
        )
        self.assertEqual(calls, [("N2", 300.0)])

    def test_rejects_nonfinite_or_non_float_helper_results(self):
        repository = {
            "root": str(self.repo),
            "branch": SYNTHETIC_BRANCH,
            "revision": SYNTHETIC_REVISION,
        }
        for value in (float("nan"), float("inf"), 10):
            with self.subTest(value=value), self.assertRaises(recorder.RecorderError):
                recorder._build_documents(
                    valid_input(), self.raw, repository,
                    lambda species, temperature, result=value: result,
                    datetime(2026, 9, 24, tzinfo=timezone.utc),
                )

    def test_record_simulation_uses_mock_helper_and_checks_cleanliness_twice(self):
        git = FakeGit()
        git.root = self.repo.resolve()
        validator_calls = []
        execution_validator_calls = []
        destinations = recorder.record(
            self.input_path,
            self.out,
            repo_root=self.repo,
            helper=lambda species, temperature: 73.125,
            git_runner=git,
            output_validator=lambda output, root: validator_calls.append((output, root)),
            execution_validator=lambda output, root: execution_validator_calls.append((output, root)),
            now=datetime(2026, 9, 24, tzinfo=timezone.utc),
        )
        self.assertEqual(len(validator_calls), 1)
        self.assertEqual(len(execution_validator_calls), 1)
        self.assertEqual(len([c for c in git.calls if c[0] == "rev-parse"]), 4)
        self.assertEqual([p.name for p in destinations], [
            recorder.OUTPUT_NAME, recorder.EXECUTION_NAME
        ])
        result = json.loads(destinations[0].read_text())
        self.assertEqual(result["detonex_outputs"][0]["value"], 73.125)
        self.assertEqual(result["provenance"]["detonex_commit"], git.revision)
        sidecar = json.loads(destinations[1].read_text())
        self.assertEqual(sidecar["repository_identity"]["revision"], git.revision)
        self.assertEqual(sidecar["repository_identity"]["branch"], git.branch)
        self.assertEqual(len(list(self.out.glob("*.json"))), 2)

    def test_head_change_before_publication_is_rejected_without_outputs(self):
        git = FakeGit()
        git.root = self.repo.resolve()

        def synthetic_helper(species, temperature):
            git.revision = "b" * 40
            return 73.125

        with self.assertRaisesRegex(recorder.RecorderError, "identity changed before publication"):
            recorder.record(
                self.input_path, self.out, repo_root=self.repo,
                helper=synthetic_helper, git_runner=git,
                output_validator=lambda output, root: None,
                execution_validator=lambda output, root: None,
            )
        self.assertEqual(list(self.out.iterdir()), [])

    def test_companion_scientific_identity_and_documented_branch_boundary(self):
        repository = {
            "root": str(self.repo), "branch": SYNTHETIC_BRANCH,
            "revision": SYNTHETIC_REVISION,
        }
        for temperature, branch in ((200, "low"), (1000, "low"),
                                    (1000.000001, "high"), (6000, "high")):
            with self.subTest(temperature=temperature):
                output, sidecar = recorder._build_documents(
                    valid_input(temperature), self.raw, repository,
                    lambda species, temperature: 73.125,
                    "2026-09-24T00:00:00.000000Z",
                )
                self.assertEqual(sidecar["helper_identity"], {
                    "property": "entropy",
                    "quantity_description": "single-species standard-state molar entropy",
                    "unit": "J/mol*K",
                    "model": "NASA7",
                    "provenance_record_id": "n2-nasa7-g8-02",
                    "implementation_module": "app.services.thermo_nasa7",
                    "implementation_symbol": "_nasa7_s0_J_mol_K",
                    "branch_used": branch,
                    "reference_state_status": "unresolved",
                })
                self.assertIsNone(output["detonex_outputs"][0]["reference_state"])

    def test_synthetic_documents_pass_both_actual_validators(self):
        repository = {
            "root": str(recorder.REPOSITORY_ROOT), "branch": SYNTHETIC_BRANCH,
            "revision": SYNTHETIC_REVISION,
        }
        for temperature in (1000, 1000.000001):
            with self.subTest(temperature=temperature):
                output, sidecar = recorder._build_documents(
                    valid_input(temperature), self.raw, repository,
                    lambda species, temperature: 73.125,
                    "2026-09-24T00:00:00.000000Z",
                )
                recorder.validate_existing_recorded_output(output, recorder.REPOSITORY_ROOT)
                recorder.validate_execution_record(sidecar, recorder.REPOSITORY_ROOT)

    def _assert_cross_runtime_result_hash(self, value, binary64_hex):
        repository = {
            "root": str(recorder.REPOSITORY_ROOT), "branch": SYNTHETIC_BRANCH,
            "revision": SYNTHETIC_REVISION,
        }
        output, sidecar = recorder._build_documents(
            valid_input(), self.raw, repository,
            lambda species, temperature: value,
            "2026-09-24T00:00:00.000000Z",
        )
        # Fixed binary64 test vectors keep the expected bytes independent of
        # the producer's packing code; the actual Node validator checks them.
        expected = "sha256:" + hashlib.sha256(
            b"entropy\0J/mol*K\0" + bytes.fromhex(binary64_hex)
        ).hexdigest()
        self.assertEqual(sidecar["result_identity"]["sha256"], expected)
        self.assertIs(sidecar["result_identity"]["value"], value)
        self.assertIs(output["detonex_outputs"][0]["value"], value)
        recorder.validate_existing_recorded_output(output, recorder.REPOSITORY_ROOT)
        recorder.validate_execution_record(sidecar, recorder.REPOSITORY_ROOT)
        sidecar["result_identity"]["sha256"] = "sha256:" + "0" * 64
        with self.assertRaisesRegex(recorder.RecorderError, "does not match"):
            recorder.validate_execution_record(sidecar, recorder.REPOSITORY_ROOT)

    def test_result_hash_73_125_cross_runtime(self):
        self._assert_cross_runtime_result_hash(73.125, "4052480000000000")

    def test_result_hash_200_0_cross_runtime(self):
        self._assert_cross_runtime_result_hash(200.0, "4069000000000000")

    def test_result_hash_1e_minus_7_cross_runtime(self):
        self._assert_cross_runtime_result_hash(1e-7, "3e7ad7f29abcaf48")

    def test_cli_arguments_dispatch_to_mocked_record_without_scientific_execution(self):
        paths = (self.out / recorder.OUTPUT_NAME, self.out / recorder.EXECUTION_NAME)
        with patch.object(recorder, "record", return_value=paths) as mocked_record:
            with patch.object(sys, "stdout", new=io.StringIO()):
                code = recorder.main([
                    "--input", str(self.input_path), "--output-dir", str(self.out),
                ])
        self.assertEqual(code, 0)
        mocked_record.assert_called_once_with(self.input_path, self.out)

    def test_refuses_missing_or_in_repository_output_directory(self):
        with self.assertRaises(recorder.RecorderError):
            recorder.publish_pair(self.base / "missing", b"a", b"b")
        git = FakeGit()
        git.root = self.repo.resolve()
        with self.assertRaisesRegex(recorder.RecorderError, "external"):
            recorder.record(
                self.input_path, self.repo, repo_root=self.repo,
                helper=lambda species, temperature: 1.0,
                git_runner=git, output_validator=lambda output, root: None,
                execution_validator=lambda output, root: None,
            )

    def test_refuses_collision_without_overwriting(self):
        existing = self.out / recorder.OUTPUT_NAME
        existing.write_text("preserve me")
        with self.assertRaisesRegex(recorder.RecorderError, "overwrite"):
            recorder.publish_pair(self.out, b"new output", b"new sidecar")
        self.assertEqual(existing.read_text(), "preserve me")
        self.assertFalse((self.out / recorder.EXECUTION_NAME).exists())

    def test_rolls_back_first_link_if_second_link_fails(self):
        original_link = os.link
        calls = 0

        def fail_second(source, destination, **kwargs):
            nonlocal calls
            calls += 1
            if calls == 2:
                raise OSError("synthetic second-link failure")
            return original_link(source, destination, **kwargs)

        with patch.object(recorder.os, "link", side_effect=fail_second):
            with self.assertRaisesRegex(recorder.RecorderError, "publication failed"):
                recorder.publish_pair(self.out, b"first", b"second")
        self.assertEqual(list(self.out.iterdir()), [])

    def test_file_fsync_failure_is_fatal_and_leaves_no_outputs(self):
        # Unsupported file-content fsync must not inherit directory-only leniency.
        with patch.object(recorder.os, "fsync", side_effect=OSError(errno.EINVAL, "file fsync failed")):
            with self.assertRaisesRegex(recorder.RecorderError, "file fsync failed"):
                recorder.publish_pair(self.out, b"first", b"second")
        self.assertEqual(list(self.out.iterdir()), [])

    def test_directory_io_failure_rolls_back_both_links(self):
        with patch.object(
            recorder, "_fsync_directory_if_supported",
            side_effect=OSError(errno.EIO, "directory I/O failure"),
        ):
            with self.assertRaisesRegex(recorder.RecorderError, "directory I/O failure"):
                recorder.publish_pair(self.out, b"first", b"second")
        self.assertEqual(list(self.out.iterdir()), [])

    def test_submodule_concealment_added_before_publication_is_rejected(self):
        git = FakeGit()
        git.root = self.repo.resolve()

        def helper(species, temperature):
            git.changes[(
                "submodule", "foreach", "--recursive", "--quiet", "git ls-files -v -z",
            )] = (0, "h hidden.txt\0")
            return 73.125

        with self.assertRaisesRegex(recorder.RecorderError, "submodule index contains"):
            recorder.record(
                self.input_path, self.out, repo_root=self.repo,
                helper=helper, git_runner=git,
                output_validator=lambda output, root: None,
                execution_validator=lambda output, root: None,
            )
        self.assertEqual(list(self.out.iterdir()), [])

    def test_existing_output_validator_is_called_before_publication(self):
        git = FakeGit()
        git.root = self.repo.resolve()

        def reject(output, root):
            raise recorder.RecorderError("synthetic validator rejection")

        with self.assertRaisesRegex(recorder.RecorderError, "synthetic validator"):
            recorder.record(
                self.input_path, self.out, repo_root=self.repo,
                helper=lambda species, temperature: 1.0,
                git_runner=git, output_validator=reject,
                execution_validator=lambda output, root: None,
            )
        self.assertEqual(list(self.out.iterdir()), [])


class ImportIsolationTests(unittest.TestCase):
    def test_fresh_process_import_does_not_import_science_or_evaluate_helper(self):
        child = r"""
import builtins
import importlib.util
import sys
path = sys.argv[1]
original_import = builtins.__import__
def guarded(name, *args, **kwargs):
    if (name == "app" or name.startswith("app.") or name.startswith("numpy")
        or name == "fastapi" or name.startswith("fastapi.")):
        raise AssertionError("scientific service import during module import: " + name)
    return original_import(name, *args, **kwargs)
builtins.__import__ = guarded
spec = importlib.util.spec_from_file_location("fresh_benign_recorder", path)
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)
assert not any(name == "app" or name.startswith("app.") for name in sys.modules)
assert not any(name.startswith("numpy") or name.startswith("fastapi") for name in sys.modules)
assert hasattr(module, "record")
"""
        result = subprocess.run(
            [sys.executable, "-B", "-c", child, str(SCRIPT)],
            text=True,
            capture_output=True,
            check=False,
        )
        self.assertEqual(result.returncode, 0, result.stderr)

    def test_recorder_has_only_lazy_helper_import_and_no_copied_scientific_definitions(self):
        tree = ast.parse(SCRIPT.read_text(encoding="utf-8"))
        imports = [node for node in ast.walk(tree) if isinstance(node, ast.ImportFrom)
                   and node.module == "app.services.thermo_nasa7"]
        self.assertEqual(len(imports), 1)
        self.assertEqual([alias.name for alias in imports[0].names], ["_nasa7_s0_J_mol_K"])
        self.assertNotIn(imports[0], tree.body)
        helper_loader = next(node for node in tree.body
                             if isinstance(node, ast.FunctionDef)
                             and node.name == "_load_entropy_helper")
        self.assertIn(imports[0], helper_loader.body)
        self.assertFalse(any(isinstance(node, ast.FunctionDef)
                             and node.name == "_nasa7_s0_J_mol_K" for node in ast.walk(tree)))
        assigned_names = {node.id for node in ast.walk(tree)
                          if isinstance(node, ast.Name) and isinstance(node.ctx, ast.Store)}
        self.assertTrue({"_NASA7", "_R_JMK"}.isdisjoint(assigned_names))
        self.assertFalse(any(isinstance(node, ast.Pow) for node in ast.walk(tree)))
        self.assertFalse(any(isinstance(node, ast.Call)
                             and isinstance(node.func, ast.Attribute)
                             and node.func.attr == "log" for node in ast.walk(tree)))


if __name__ == "__main__":
    unittest.main(verbosity=2)
