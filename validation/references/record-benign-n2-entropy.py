#!/usr/bin/env python3
"""Record one benign N2 entropy-helper result after strict checkout checks."""

from __future__ import annotations

import argparse
import errno
import hashlib
import json
import math
import os
from pathlib import Path
import platform
import re
import struct
import subprocess
import sys
import tempfile
from datetime import datetime, timezone
from typing import Any, Callable


SCHEMA_VERSION = "1.0.0"
SPECIES = "N2"
PROPERTY = "entropy"
UNIT = "J/mol*K"
OUTPUT_NAME = "benign-n2-recorded-output.json"
EXECUTION_NAME = "benign-n2-execution-record.json"
REPOSITORY_ROOT = Path(__file__).resolve().parents[2]

_NODE_RECORDED_OUTPUT_CHECK = r"""
import { readFileSync } from "node:fs";
import { validateRecordedOutput } from "./validation/references/validate-recorded-output.mjs";
const result = validateRecordedOutput(JSON.parse(readFileSync(0, "utf8")));
if (!result.valid) {
  console.error(result.errors.join("\n"));
  process.exit(1);
}
"""

_NODE_EXECUTION_RECORD_CHECK = r"""
import { readFileSync } from "node:fs";
import { validateBenignN2ExecutionRecord } from "./validation/references/validate-benign-n2-execution-record.mjs";
const result = validateBenignN2ExecutionRecord(JSON.parse(readFileSync(0, "utf8")));
if (!result.valid) {
  console.error(result.errors.join("\n"));
  process.exit(1);
}
"""


class RecorderError(Exception):
    """An expected input, repository, validation, or publication failure."""


def _reject_constant(value: str) -> None:
    raise ValueError(f"non-finite JSON constant is not allowed: {value}")


def _object_without_duplicate_keys(pairs: list[tuple[str, Any]]) -> dict[str, Any]:
    result: dict[str, Any] = {}
    for key, value in pairs:
        if key in result:
            raise ValueError(f"duplicate JSON key: {key}")
        result[key] = value
    return result


def parse_input_bytes(raw: bytes) -> dict[str, Any]:
    """Parse and enforce the exact two-field N2 input contract."""
    try:
        text = raw.decode("utf-8")
        value = json.loads(
            text,
            object_pairs_hook=_object_without_duplicate_keys,
            parse_constant=_reject_constant,
        )
    except (UnicodeDecodeError, json.JSONDecodeError, ValueError) as exc:
        raise RecorderError(f"invalid input JSON: {exc}") from exc

    if not isinstance(value, dict):
        raise RecorderError("input must be a JSON object")
    if set(value) != {"species", "temperature_K"}:
        missing = sorted({"species", "temperature_K"} - set(value))
        extra = sorted(set(value) - {"species", "temperature_K"})
        details = []
        if missing:
            details.append("missing keys: " + ", ".join(missing))
        if extra:
            details.append("additional keys: " + ", ".join(extra))
        raise RecorderError("input must contain exactly species and temperature_K"
                            + (f" ({'; '.join(details)})" if details else ""))
    if value["species"] != SPECIES or not isinstance(value["species"], str):
        raise RecorderError('species must be exactly "N2"')

    temperature = value["temperature_K"]
    if isinstance(temperature, bool) or type(temperature) not in (int, float):
        raise RecorderError("temperature_K must be a JSON number, not a boolean or string")
    try:
        finite = math.isfinite(temperature)
    except OverflowError:
        finite = False
    if not finite:
        raise RecorderError("temperature_K must be finite")
    if not 200 <= temperature <= 6000:
        raise RecorderError("temperature_K must be within the inclusive range 200–6000 K")
    return value


def _run_git(
    args: list[str],
    repo_root: Path,
    git_runner: Callable[..., subprocess.CompletedProcess[str]] | None,
) -> subprocess.CompletedProcess[str]:
    runner = git_runner or subprocess.run
    try:
        result = runner(
            ["git", *args],
            cwd=repo_root,
            text=True,
            capture_output=True,
            check=False,
        )
    except OSError as exc:
        raise RecorderError(f"unable to run Git: {exc}") from exc
    if result.returncode != 0:
        message = result.stderr.strip() or result.stdout.strip() or "Git command failed"
        raise RecorderError(f"{' '.join(['git', *args])}: {message}")
    return result


def _reject_concealed_index_entries(listing: str, label: str) -> None:
    """Check NUL-delimited ls-files output, including concatenated submodules."""
    hidden_flags = []
    for entry in listing.split("\0"):
        if not entry:
            continue
        tag, separator, indexed_path = entry.partition(" ")
        if not separator or len(tag) != 1 or not indexed_path:
            raise RecorderError(f"unable to parse {label} flags")
        if tag.islower() or tag == "S":
            hidden_flags.append(indexed_path)
    if hidden_flags:
        raise RecorderError(
            f"{label} contains assume-unchanged or skip-worktree flags: "
            + ", ".join(hidden_flags)
        )


def inspect_clean_checkout(
    repo_root: Path,
    git_runner: Callable[..., subprocess.CompletedProcess[str]] | None = None,
) -> dict[str, str]:
    """Verify repository identity and reject any tracked, staged, or hidden dirt."""
    requested_root = repo_root.resolve(strict=True)
    git_root_text = _run_git(
        ["rev-parse", "--show-toplevel"], requested_root, git_runner
    ).stdout.strip()
    try:
        git_root = Path(git_root_text).resolve(strict=True)
    except OSError as exc:
        raise RecorderError("Git did not return a valid repository root") from exc
    if git_root != requested_root:
        raise RecorderError("the supplied directory is not the Git repository root")

    revision = _run_git(
        ["rev-parse", "--verify", "HEAD^{commit}"], git_root, git_runner
    ).stdout.strip()
    if re.fullmatch(r"[0-9a-f]{40}", revision) is None:
        raise RecorderError("HEAD must be a 40-character lowercase hexadecimal commit SHA")

    branch = _run_git(
        ["branch", "--show-current"], git_root, git_runner
    ).stdout.strip()
    if not branch:
        raise RecorderError("a named Git branch is required; detached HEAD is not accepted")

    status = _run_git(
        ["status", "--porcelain=v2", "--no-renames", "--untracked-files=all"],
        git_root,
        git_runner,
    ).stdout
    status_entries = [
        line for line in status.splitlines()
        if line and not line.startswith("#")
    ]
    if status_entries:
        raise RecorderError("Git worktree/index is not clean (tracked changes or untracked files)")

    for diff_args, label in (
        (["diff", "--quiet", "--ignore-submodules=none"], "worktree"),
        (["diff", "--cached", "--quiet", "--ignore-submodules=none"], "index"),
    ):
        diff = (git_runner or subprocess.run)(
            ["git", *diff_args],
            cwd=git_root,
            text=True,
            capture_output=True,
            check=False,
        )
        if diff.returncode == 1:
            raise RecorderError(f"Git {label} contains changes")
        if diff.returncode != 0:
            raise RecorderError(f"unable to inspect Git {label}: {diff.stderr.strip()}")

    index_listing = _run_git(
        ["ls-files", "-v", "-z"], git_root, git_runner
    ).stdout
    _reject_concealed_index_entries(index_listing, "Git index")

    submodules = _run_git(
        ["submodule", "status", "--recursive"], git_root, git_runner
    ).stdout
    for line in submodules.splitlines():
        if line and line[0] in "-+U":
            raise RecorderError("submodule is uninitialized, changed, or conflicted")
        if line and line[0] != " ":
            raise RecorderError("unable to interpret recursive submodule state")

    submodule_worktrees = _run_git(
        [
            "submodule", "foreach", "--recursive", "--quiet",
            "git status --porcelain=v2 --no-branch --untracked-files=all",
        ],
        git_root,
        git_runner,
    ).stdout
    if submodule_worktrees.strip():
        raise RecorderError("a submodule worktree or index contains changes")

    # --quiet suppresses foreach headings; each ls-files stream ends in NUL,
    # so records from every initialized submodule can share the same parser.
    submodule_indexes = _run_git(
        [
            "submodule", "foreach", "--recursive", "--quiet",
            "git ls-files -v -z",
        ],
        git_root,
        git_runner,
    ).stdout
    _reject_concealed_index_entries(submodule_indexes, "submodule index")

    return {
        "root": str(git_root),
        "branch": branch,
        "revision": revision,
    }


def _load_entropy_helper(repo_root: Path) -> Callable[[str, float], float]:
    service_root = str(repo_root / "services" / "ballistics-engine")
    if service_root not in sys.path:
        sys.path.insert(0, service_root)
    # Deliberately local: importing this recorder never imports or evaluates
    # scientific modules. This is an ordinary import of the existing helper.
    from app.services.thermo_nasa7 import _nasa7_s0_J_mol_K

    return _nasa7_s0_J_mol_K


def _utc_timestamp(now: datetime | None = None) -> str:
    value = now or datetime.now(timezone.utc)
    if value.tzinfo is None:
        raise RecorderError("execution timestamp must be timezone-aware")
    return value.astimezone(timezone.utc).isoformat(timespec="microseconds").replace(
        "+00:00", "Z"
    )


def _result_digest(value: float) -> str:
    payload = b"entropy\0J/mol*K\0" + struct.pack(">d", value)
    return "sha256:" + hashlib.sha256(payload).hexdigest()


def _build_documents(
    supplied_input: dict[str, Any],
    raw_input: bytes,
    repository: dict[str, str],
    helper: Callable[[str, float], float],
    timestamp: str,
) -> tuple[dict[str, Any], dict[str, Any]]:
    temperature = supplied_input["temperature_K"]
    try:
        value = helper(SPECIES, float(temperature))
    except Exception as exc:
        raise RecorderError(f"N2 entropy helper failed: {exc}") from exc
    if type(value) is not float or not math.isfinite(value):
        raise RecorderError("N2 entropy helper must return a finite floating-point value")

    input_digest = "sha256:" + hashlib.sha256(raw_input).hexdigest()
    output_item = {
        "property": PROPERTY,
        "value": value,
        "unit": UNIT,
        "sign_convention": None,
        "reference_state": None,
    }
    recorded_output = {
        "schema_version": SCHEMA_VERSION,
        "detonex_outputs": [output_item],
        "input_equivalence": {
            "initial_temperature": None,
            "initial_pressure": None,
            "density": None,
            "density_basis": None,
            "case_revision": None,
            "thermochemical_dataset": None,
            "model_or_eos": None,
        },
        "provenance": {
            "recorded_at": timestamp,
            "detonex_commit": repository["revision"],
            "input_hash": input_digest,
        },
    }
    result_identity = {
        "property": PROPERTY,
        "value": value,
        "unit": UNIT,
    }
    execution_record = {
        "schema_version": SCHEMA_VERSION,
        "input_identity": {
            "sha256": input_digest,
            "species": SPECIES,
            "temperature_K": temperature,
        },
        "helper_identity": {
            "property": PROPERTY,
            "quantity_description": "single-species standard-state molar entropy",
            "unit": UNIT,
            "model": "NASA7",
            "provenance_record_id": "n2-nasa7-g8-02",
            "implementation_module": "app.services.thermo_nasa7",
            "implementation_symbol": "_nasa7_s0_J_mol_K",
            "branch_used": "low" if temperature <= 1000.0 else "high",
            "reference_state_status": "unresolved",
        },
        "repository_identity": repository,
        "result_identity": {
            **result_identity,
            "sha256": _result_digest(value),
        },
        "execution_metadata": {
            "executed_at": timestamp,
            "python_implementation": platform.python_implementation(),
            "python_version": platform.python_version(),
            "recorder_version": SCHEMA_VERSION,
        },
        "reference_state_metadata": {
            "status": "unresolved",
            "value": None,
            "unit": None,
        },
        "comparison_metadata": {
            "input_equivalence": None,
            "nist_comparison": None,
            "nasa_comparison": None,
            "accuracy_claim": None,
        },
    }
    return recorded_output, execution_record


def validate_existing_recorded_output(
    recorded_output: dict[str, Any],
    repo_root: Path,
) -> None:
    try:
        result = subprocess.run(
            ["node", "--input-type=module", "-e", _NODE_RECORDED_OUTPUT_CHECK],
            cwd=repo_root,
            input=json.dumps(recorded_output, ensure_ascii=False, allow_nan=False),
            text=True,
            capture_output=True,
            check=False,
        )
    except OSError as exc:
        raise RecorderError(f"unable to run the existing recorded-output validator: {exc}") from exc
    if result.returncode != 0:
        message = result.stderr.strip() or result.stdout.strip() or "validation failed"
        raise RecorderError(f"existing recorded-output validation failed: {message}")


def validate_execution_record(
    execution_record: dict[str, Any],
    repo_root: Path,
) -> None:
    try:
        result = subprocess.run(
            ["node", "--input-type=module", "-e", _NODE_EXECUTION_RECORD_CHECK],
            cwd=repo_root,
            input=json.dumps(execution_record, ensure_ascii=False, allow_nan=False),
            text=True,
            capture_output=True,
            check=False,
        )
    except OSError as exc:
        raise RecorderError(f"unable to run the execution-record validator: {exc}") from exc
    if result.returncode != 0:
        message = result.stderr.strip() or result.stdout.strip() or "validation failed"
        raise RecorderError(f"execution-record validation failed: {message}")


def _write_temporary(directory: Path, name: str, content: bytes) -> Path:
    fd, raw_path = tempfile.mkstemp(prefix=f".{name}.", suffix=".tmp", dir=directory)
    path = Path(raw_path)
    try:
        with os.fdopen(fd, "wb") as stream:
            stream.write(content)
            stream.flush()
            os.fsync(stream.fileno())
    except Exception:
        path.unlink(missing_ok=True)
        raise
    return path


def _fsync_directory_if_supported(directory: Path) -> None:
    """Best-effort directory durability; file-content fsync remains required."""
    if os.name == "nt":
        # Windows Python cannot open/fsync directories like POSIX runtimes.
        return
    try:
        directory_fd = os.open(directory, os.O_RDONLY)
        try:
            os.fsync(directory_fd)
        finally:
            os.close(directory_fd)
    except OSError as exc:
        if exc.errno not in (errno.EINVAL, errno.ENOSYS, errno.ENOTSUP, errno.EOPNOTSUPP):
            raise


def _unlink_if_same_file(path: Path, identity: tuple[int, int]) -> None:
    try:
        current = path.stat(follow_symlinks=False)
        if (current.st_dev, current.st_ino) == identity:
            path.unlink()
    except FileNotFoundError:
        pass


def publish_pair(
    output_dir: Path,
    recorded_bytes: bytes,
    execution_bytes: bytes,
) -> tuple[Path, Path]:
    """Publish without overwriting; roll back links created by this invocation."""
    if not output_dir.exists() or not output_dir.is_dir():
        raise RecorderError("output directory must already exist")
    directory = output_dir.resolve(strict=True)
    destinations = (directory / OUTPUT_NAME, directory / EXECUTION_NAME)
    if any(path.exists() or path.is_symlink() for path in destinations):
        raise RecorderError("refusing to overwrite an existing output file")

    temporaries: list[Path] = []
    published: list[tuple[Path, tuple[int, int]]] = []
    try:
        temporaries.append(_write_temporary(directory, OUTPUT_NAME, recorded_bytes))
        temporaries.append(_write_temporary(directory, EXECUTION_NAME, execution_bytes))
        for temporary, destination in zip(temporaries, destinations, strict=True):
            os.link(temporary, destination, follow_symlinks=False)
            linked = destination.stat(follow_symlinks=False)
            published.append((destination, (linked.st_dev, linked.st_ino)))
        _fsync_directory_if_supported(directory)
        return destinations
    except Exception as exc:
        for path, identity in reversed(published):
            _unlink_if_same_file(path, identity)
        if isinstance(exc, RecorderError):
            raise
        if isinstance(exc, FileExistsError):
            raise RecorderError("refusing to overwrite an existing output file") from exc
        if isinstance(exc, OSError) and exc.errno == getattr(os, "EXDEV", 18):
            raise RecorderError("output filesystem does not support required same-directory hard links") from exc
        raise RecorderError(f"two-file publication failed: {exc}") from exc
    finally:
        for temporary in temporaries:
            temporary.unlink(missing_ok=True)


def record(
    input_path: Path,
    output_dir: Path,
    *,
    repo_root: Path | None = None,
    helper: Callable[[str, float], float] | None = None,
    git_runner: Callable[..., subprocess.CompletedProcess[str]] | None = None,
    output_validator: Callable[[dict[str, Any], Path], None] | None = None,
    execution_validator: Callable[[dict[str, Any], Path], None] | None = None,
    now: datetime | None = None,
) -> tuple[Path, Path]:
    root = (repo_root or REPOSITORY_ROOT).resolve(strict=True)
    repository = inspect_clean_checkout(root, git_runner)

    input_file = input_path.resolve(strict=True)
    if not input_file.is_file():
        raise RecorderError("input path must be a regular file")
    raw_input = input_file.read_bytes()
    supplied_input = parse_input_bytes(raw_input)

    output_path = output_dir.resolve(strict=True)
    if not output_path.is_dir():
        raise RecorderError("output directory must already exist")
    if output_path == root or root in output_path.parents:
        raise RecorderError("output directory must be external to the Git checkout")

    selected_helper = helper or _load_entropy_helper(root)
    timestamp = _utc_timestamp(now)
    recorded_output, execution_record = _build_documents(
        supplied_input,
        raw_input,
        repository,
        selected_helper,
        timestamp,
    )
    (output_validator or validate_existing_recorded_output)(recorded_output, root)
    (execution_validator or validate_execution_record)(execution_record, root)

    recorded_bytes = (
        json.dumps(recorded_output, ensure_ascii=False, indent=2, allow_nan=False) + "\n"
    ).encode("utf-8")
    execution_bytes = (
        json.dumps(execution_record, ensure_ascii=False, indent=2, allow_nan=False) + "\n"
    ).encode("utf-8")

    # Recheck after all potentially lengthy work and immediately before links
    # become visible in the external output directory.
    repository_again = inspect_clean_checkout(root, git_runner)
    if repository_again != repository:
        raise RecorderError("repository identity changed before publication")
    return publish_pair(output_path, recorded_bytes, execution_bytes)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input", required=True, type=Path)
    parser.add_argument("--output-dir", required=True, type=Path)
    args = parser.parse_args(argv)
    try:
        paths = record(args.input, args.output_dir)
    except (RecorderError, OSError) as exc:
        print(f"record-benign-n2-entropy: {exc}", file=sys.stderr)
        return 1
    for path in paths:
        print(path)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
