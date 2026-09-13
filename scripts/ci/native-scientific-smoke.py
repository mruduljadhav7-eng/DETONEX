#!/usr/bin/env python3
"""Dependency-native-v1 diagnostics; Python 3.11+ standard-library supervisor.

Execution is restricted to the approved Linux x86-64 Replit environment.
--self-test is portable and never imports monitored packages. Real probes run
only after user/mount/network namespace, read-only chroot, capability and
seccomp checks. No application imports, CEA solver calls or package managers.
Exit precedence: 2 incomplete evidence/isolation; 1 completed discrepancies or
provenance conflicts; 0 completed successful checks without conflicts.
Scientific equivalence is always unverified.

Linux constants below describe the x86-64 kernel ABI, not scientific models.
No run directory is reused, removed or automatically repaired.
"""
import argparse
import copy
import ctypes
import errno
import hashlib
import importlib
import importlib.machinery
import json
import math
import os
from pathlib import Path
import platform
import re
import signal
import stat
import struct
import subprocess
import sys
import sysconfig
import tempfile
import threading
import time
import types
import unittest
import uuid
import warnings
from unittest.mock import patch

PROFILE = "dependency-native-v1"
BASE = "6947064a27ef9dcb2e95bd6c0bb95a43f9eb7c57"
REPO = Path("/home/runner/workspace")
ENVIRONMENT = REPO / ".pythonlibs"
PYTHON = ENVIRONMENT / "bin/python3"
SITE = ENVIRONMENT / "lib/python3.11/site-packages"
PROVENANCE_HASH = "49f9c8bb904f47e9c08a7e69b70911382ef33d3dc41f493a3ddc0d01cd8c07f2"
PROVENANCE_SIZE = 7209423
ROCKET = SITE / "rocketcea/py_cea.cpython-311-x86_64-linux-gnu.so"
ROCKET_HASH = "89d5a47f3ad5a4b89d05f9b5e21564ec7e4a7ee03b9b679f4fd72d76bf2ac9de"
PROBES = ("numpy-linalg", "scipy-linalg", "scipy-optimize",
          "sklearn-gp", "rdkit", "rocketcea-binding")
MONITORED = ("numpy", "scipy", "sklearn", "rdkit", "rocketcea",
             "pandas", "pydantic", "pydantic_core")
TIMEOUT = 60
MAX_REPORT = 16 * 1024 * 1024
MAX_LOG = 1024 * 1024
MS_RDONLY, MS_NOSUID, MS_NODEV = 1, 2, 4
MS_REMOUNT, MS_BIND, MS_REC, MS_PRIVATE = 32, 4096, 16384, 1 << 18


class EvidenceError(ValueError):
    pass


def require(condition, message):
    if not condition:
        raise EvidenceError(message)


def strict_json(raw):
    require(len(raw) <= MAX_REPORT, "JSON exceeds size limit")
    def pairs(items):
        result = {}
        for key, value in items:
            require(key not in result, "duplicate JSON key: " + key)
            result[key] = value
        return result
    def invalid(value):
        raise EvidenceError("non-finite JSON value: " + value)
    try:
        def finite_float(value):
            number = float(value)
            require(math.isfinite(number), "non-finite JSON number: " + value)
            return number
        return json.loads(raw, object_pairs_hook=pairs, parse_constant=invalid,
                          parse_float=finite_float)
    except (UnicodeError, ValueError) as exc:
        raise EvidenceError("invalid JSON: " + str(exc)) from exc


def encode(value):
    return json.dumps(value, allow_nan=False, ensure_ascii=True, sort_keys=True).encode()


def text(value):
    return isinstance(value, str) and bool(value.strip())


def hex_hash(value):
    return isinstance(value, str) and re.fullmatch("[0-9a-f]{64}", value) is not None


def ordinary(path):
    """Inspect ancestry from its anchor before any following stat/open."""
    path = Path(os.path.abspath(path))
    for item in reversed((path, *path.parents)):
        try:
            info = item.lstat()
        except FileNotFoundError:
            continue
        require(not stat.S_ISLNK(info.st_mode) and
                not getattr(info, "st_file_attributes", 0) & 0x400,
                "linked/reparse path: " + str(item))
    return path


def file_hash(path):
    path = ordinary(path)
    before = path.stat()
    require(stat.S_ISREG(before.st_mode), "not a regular file: " + str(path))
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        opened = os.fstat(handle.fileno())
        require((before.st_ino, before.st_dev) == (opened.st_ino, opened.st_dev),
                "file changed before read: " + str(path))
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(chunk)
    after = path.stat()
    require((before.st_ino, before.st_size, before.st_mtime_ns) ==
            (after.st_ino, after.st_size, after.st_mtime_ns),
            "file changed while reading: " + str(path))
    return digest.hexdigest()


def bind_bytes(raw, expected_hash, expected_size):
    require(type(expected_size) is int and len(raw) == expected_size,
            "provenance size mismatch")
    require(hex_hash(expected_hash) and hashlib.sha256(raw).hexdigest() == expected_hash,
            "provenance hash mismatch")
    return strict_json(raw)


def validate_provenance(report):
    """Validate all required 03B1a evidence consumed by this fixed profile."""
    require(isinstance(report, dict), "provenance must be an object")
    require(report.get("schema_version") == 1 and report.get("mode") == "metadata-only",
            "unsupported provenance schema/mode")
    for section in ("interpreter", "metadata_collection", "environment_provenance",
                    "rdkit", "rocketcea", "native_build_provenance",
                    "scientific_validation", "integrity"):
        require(isinstance(report.get(section), dict), "provenance." + section)
    identity = report["interpreter"]
    for key in ("executable", "version", "implementation", "cache_tag", "soabi",
                "extension_suffix", "sys_platform", "platform", "machine",
                "prefix", "base_prefix"):
        require(text(identity.get(key)), "provenance.interpreter." + key)
    require(identity["executable"] == str(PYTHON) and
            identity["sys_platform"] == "linux" and identity["machine"] == "x86_64" and
            identity.get("pointer_bits") == 64 and identity["implementation"] == "CPython" and
            identity["cache_tag"] == "cpython-311" and
            identity["version"].startswith("3.11.") and
            isinstance(identity.get("sys_path"), list) and str(SITE) in identity["sys_path"],
            "unexpected provenance interpreter/package path")
    collection = report["metadata_collection"]
    require(collection.get("status") == "collected" and collection.get("complete") is True,
            "incomplete provenance collection")
    for key in ("discovery", "claim_scope"):
        require(text(collection.get(key)), "provenance.metadata_collection." + key)
    require(isinstance(collection.get("search_roots"), list), "provenance search roots")
    integrity = report["integrity"]
    require(integrity.get("errors") == [] and isinstance(integrity.get("conflicts"), list) and
            all(text(x) for x in integrity["conflicts"]), "provenance integrity errors")
    require(integrity.get("status") == ("conflict" if integrity["conflicts"] else "complete"),
            "contradictory provenance integrity")
    require(report["environment_provenance"].get("status") == "recorded" and
            report["environment_provenance"].get("scientific_reference") is False,
            "invalid provenance environment status")
    require(report["scientific_validation"] == {
        "execution": "not_run", "equivalence": "unverified", "native_libraries_loaded": False},
        "provenance contains unsupported scientific claims")
    require(report["native_build_provenance"].get("status") == "unknown" and
            text(report["native_build_provenance"].get("reason")),
            "missing native build provenance status")
    require(report["rocketcea"].get("status") == "recorded" and
            isinstance(report["rocketcea"].get("files"), list) and
            report["rocketcea"].get("compiler_provenance") == "unknown" and
            report["rocketcea"].get("build_provenance") == "unknown",
            "incomplete RocketCEA provenance")
    provenance_shape(report)
    distributions = report.get("distributions")
    require(isinstance(distributions, list) and distributions, "missing distributions")
    names, providers = set(), []
    for dist in distributions:
        require(isinstance(dist, dict), "invalid distribution")
        for key in ("id", "name", "canonical_name", "version", "install_location",
                    "dist_info_location", "wheel_generator"):
            require(text(dist.get(key)), "distribution." + key)
        name = dist["canonical_name"]
        require(name not in names, "duplicate distribution: " + name)
        names.add(name)
        require(dist["install_location"] == str(SITE) and
                Path(dist["dist_info_location"]).is_relative_to(SITE),
                "unexpected distribution location")
        files = dist.get("metadata_files")
        require(isinstance(files, dict), "distribution metadata_files")
        for filename in ("METADATA", "RECORD", "WHEEL", "INSTALLER", "direct_url.json"):
            entry = files.get(filename)
            require(isinstance(entry, dict) and text(entry.get("path")) and
                    Path(entry["path"]).parent == Path(dist["dist_info_location"]) and
                    entry.get("status") in ("present", "missing"), "metadata file: " + filename)
            if filename != "direct_url.json":
                require(entry["status"] == "present", "required metadata missing: " + filename)
        rows = dist.get("recorded_files")
        require(isinstance(rows, list) and rows, "missing recorded_files")
        for row in rows:
            require(isinstance(row, dict) and all(text(row.get(k)) for k in
                    ("path", "resolved_path", "recorded_path", "distribution", "root")) and
                    isinstance(row.get("recorded_hash"), str) and
                    (row.get("recorded_size") is None or
                     type(row["recorded_size"]) is int and row["recorded_size"] >= 0),
                    "malformed recorded file")
        if name in ("rdkit", "rdkit-pypi"):
            providers.append({"name": name, "version": dist["version"]})
    require(set(("rdkit", "rdkit-pypi", "rocketcea", "numpy", "scipy", "scikit-learn",
                 "pandas", "pydantic", "pydantic-core")) <= names, "required distribution absent")
    rdkit = report["rdkit"]
    require(set(rdkit.get("providers", [])) == {"rdkit", "rdkit-pypi"} and
            rdkit.get("status") == "ambiguous", "RDKit conflict was lost")
    for key in ("overlapping_files", "namespace_candidates", "unrecorded_files", "symlinks"):
        require(isinstance(rdkit.get(key), list), "provenance.rdkit." + key)
    require(isinstance(rdkit.get("recorded_file_sets"), dict) and
            all(isinstance(rdkit["recorded_file_sets"].get(k), list)
                for k in ("rdkit", "rdkit-pypi")) and
            text(rdkit.get("origin_status")) and rdkit.get("installer_order") == "unknown",
            "incomplete RDKit ownership evidence")
    require({p["name"]: p["version"] for p in providers} ==
            {"rdkit": "2023.9.6", "rdkit-pypi": "2022.9.5"}, "RDKit provider drift")
    artifacts = report.get("native_artifacts")
    require(isinstance(artifacts, list) and artifacts, "missing native artifacts")
    hashes = {}
    for item in artifacts:
        require(isinstance(item, dict) and text(item.get("path")) and
                Path(item["path"]).is_relative_to(SITE) and item.get("status") == "observed" and
                item.get("exists") is True and type(item.get("size")) is int and item["size"] >= 0 and
                hex_hash(item.get("sha256")) and item.get("symlink") == "" and
                isinstance(item.get("recording_distributions"), list) and
                item["recording_distributions"] and
                type(item.get("multiple_recorders")) is bool, "incomplete native artifact")
        require(item["path"] not in hashes, "duplicate native artifact")
        hashes[item["path"]] = item["sha256"]
    require(hashes.get(str(ROCKET)) == ROCKET_HASH, "RocketCEA baseline mismatch")
    conflicts = list(integrity["conflicts"])
    require(conflicts, "missing baseline ownership conflicts")
    distribution_identity = {
        dist["canonical_name"]: {key: dist[key] for key in
                                ("version", "install_location", "dist_info_location")}
        for dist in distributions}
    return {"native_hashes": hashes, "providers": providers, "conflicts": conflicts,
            "distribution_identity": distribution_identity, "provider_ambiguity": True}


def verify_native(path, hashes):
    require(str(path) in hashes, "native extension missing from baseline: " + str(path))
    require(file_hash(path) == hashes[str(path)], "native extension hash drift: " + str(path))


def linux_profile():
    require(sys.platform == "linux" and platform.machine() == "x86_64" and
            struct.calcsize("P") == 8, "execution requires Linux x86-64")
    require(sys.flags.isolated and sys.flags.dont_write_bytecode and sys.flags.no_site,
            "execution requires -I -B -S")
    require(os.path.realpath(sys.executable) == os.path.realpath(PYTHON),
            "execution requires the audited Replit interpreter")
    require(sys.implementation.cache_tag == "cpython-311", "audited Python 3.11 required")
    require(Path("/usr/bin/unshare").is_file(), "/usr/bin/unshare unavailable")


def output_path(value, tmp_root=Path("/tmp"), repository=REPO, environment=ENVIRONMENT):
    path = ordinary(value)
    require(path != tmp_root and path.is_relative_to(tmp_root),
            "output directory must be a fresh subtree beneath /tmp")
    require(not path.is_relative_to(repository) and not path.is_relative_to(environment),
            "output directory inside repository/environment")
    require(not path.exists(), "output directory already exists")
    require(path.parent.is_dir(), "output parent must already exist")
    return path


def identity():
    return {"executable": sys.executable, "version": sys.version,
            "implementation": platform.python_implementation(),
            "cache_tag": sys.implementation.cache_tag,
            "soabi": sysconfig.get_config_var("SOABI") or "unavailable",
            "extension_suffix": sysconfig.get_config_var("EXT_SUFFIX") or "unavailable",
            "platform": sys.platform, "machine": platform.machine() or "unavailable",
            "pointer_bits": struct.calcsize("P") * 8,
            "prefix": sys.prefix, "base_prefix": sys.base_prefix,
            "startup_flags": {"isolated": bool(sys.flags.isolated),
                              "no_site": bool(sys.flags.no_site),
                              "no_bytecode": bool(sys.flags.dont_write_bytecode)},
            "sys_path": list(sys.path)}


def result_template(name):
    return {"probe": name, "import_status": "not_run", "execution_status": "not_run",
            "check_status": "not_run", "completion_status": "incomplete",
            "isolation": {"verified": False}, "interpreter": {},
            "injected_paths": [], "module_origins": [], "callable_origins": [],
            "native_extensions": [], "observations": {}, "warnings": [], "errors": [],
            "timeout": False, "signal": None, "child_exit": None, "temp_paths": {},
            "log_paths": {}, "solver_execution": "not_run"}


def validate_result(result):
    require(isinstance(result, dict), "probe result must be object")
    require(result.get("probe") in PROBES, "unknown probe")
    for key in ("import_status", "execution_status", "check_status"):
        require(result.get(key) in ("not_run", "passed", "failed"), "invalid " + key)
    require(result.get("completion_status") in ("complete", "incomplete"), "completion status")
    for key in ("module_origins", "callable_origins", "native_extensions", "warnings", "errors",
                "injected_paths"):
        require(isinstance(result.get(key), list), "probe." + key)
    for key in ("isolation", "interpreter", "observations", "temp_paths", "log_paths"):
        require(isinstance(result.get(key), dict), "probe." + key)
    require(type(result.get("timeout")) is bool and
            (result.get("signal") is None or type(result["signal"]) is int) and
            (result.get("child_exit") is None or type(result["child_exit"]) is int),
            "invalid process evidence")
    require(result.get("solver_execution") == "not_run", "solver execution claim forbidden")
    for item in result["native_extensions"]:
        require(isinstance(item, dict) and text(item.get("module")) and
                text(item.get("path")) and hex_hash(item.get("sha256")) and
                text(item.get("loader")) and type(item.get("baseline_bound")) is bool,
                "malformed native extension evidence")
    for item in result["module_origins"] + result["callable_origins"]:
        require(isinstance(item, dict) and text(item.get("name")) and text(item.get("origin")),
                "malformed origin evidence")
    if result["completion_status"] == "complete":
        require(result["import_status"] == result["execution_status"] == "passed" and
                result["check_status"] in ("passed", "failed") and not result["errors"] and
                not result["timeout"] and result["signal"] is None,
                "contradictory completed probe")
        iso = result["isolation"]
        require(iso.get("verified") is True and
                all(iso.get(k) is True for k in ("namespaces_verified", "mounts_read_only",
                    "capabilities_dropped", "no_new_privs", "seccomp_verified",
                    "outside_paths_hidden", "writable_canary", "readonly_canary")),
                "missing isolation evidence")
        require(result["injected_paths"] == [str(SITE)], "unexpected injected paths")
        require(result["module_origins"] and result["callable_origins"] and
                result["native_extensions"], "completed probe lacks execution evidence")
        require(result["interpreter"].get("startup_flags") ==
                {"isolated": True, "no_site": True, "no_bytecode": True},
                "unsafe child startup")
        complete_evidence(result)
        expected = 0 if result["check_status"] == "passed" else 1
        require(result["child_exit"] == expected, "inconsistent child exit/report")
        if result["probe"] == "rocketcea-binding":
            require(result["observations"].get("native_extension_imported") is True and
                    result["observations"].get("native_binding_executed") is True,
                    "missing RocketCEA binding evidence")


def classify_report(report):
    try:
        require(isinstance(report, dict) and report.get("schema_version") == 1 and
                report.get("profile") == PROFILE, "invalid report schema/profile")
        require(report.get("application_validation") == "not_run" and
                report.get("rocketcea_solver_execution") == "not_run" and
                report.get("scientific_equivalence") == "unverified",
                "unsupported scientific validation claim")
        for key in ("run_id", "associated_base_commit", "harness_source_hash"):
            require(text(report.get(key)), "missing report." + key)
        require(hex_hash(report["harness_source_hash"]), "invalid harness hash")
        for key in ("environment", "provenance", "paths"):
            require(isinstance(report.get(key), dict), "missing report." + key)
        require(isinstance(report.get("errors"), list) and
                isinstance(report.get("provenance_conflicts"), list) and
                isinstance(report.get("providers"), list) and
                type(report.get("provider_ambiguity")) is bool, "missing conflict evidence")
        identity_shape(report["environment"], "report.environment")
        checked_shape(report["provenance"], {"path": "text", "size": int, "sha256": "text",
                                           "binding_status": "text"}, "report.provenance")
        require(report["associated_base_commit"] == BASE and
                report["provenance"]["size"] > 0 and
                hex_hash(report["provenance"]["sha256"]) and
                report["provenance"]["binding_status"] == "verified", "unbound provenance")
        checked_shape(report["paths"], {"output_dir": "text"}, "report.paths")
        checked_shape(report["providers"], [{"name": "text", "version": "text"}], "report.providers")
        provider_names = [p["name"] for p in report["providers"]]
        require(len(provider_names) == len(set(provider_names)) and
                set(provider_names) <= {"rdkit", "rdkit-pypi"}, "invalid providers")
        require(report["provider_ambiguity"] ==
                (set(provider_names) == {"rdkit", "rdkit-pypi"}), "contradictory provider ambiguity")
        require(all(text(x) for x in report["errors"] + report["provenance_conflicts"]),
                "malformed global diagnostics")
        results = report.get("probes")
        require(isinstance(results, list) and len(results) == len(PROBES) and
                {r.get("probe") for r in results if isinstance(r, dict)} == set(PROBES),
                "missing/duplicate probes")
        for result in results:
            validate_result(result)
        if report["errors"] or any(r["completion_status"] != "complete" for r in results):
            return 2
        if report["provider_ambiguity"] or report["provenance_conflicts"] or any(
                r["check_status"] == "failed" for r in results):
            return 1
        return 0
    except (EvidenceError, TypeError, KeyError):
        return 2


def report_code(report):
    code = classify_report(report)
    if isinstance(report, dict) and "exit_code" in report:
        if type(report["exit_code"]) is not int or report["exit_code"] != code:
            return 2
    return code


def inject_site(path):
    require(str(path) == str(SITE), "unaudited site-packages")
    require("site" not in sys.modules, "site initialization already executed")
    require(not any(name.split(".")[0] in MONITORED for name in sys.modules),
            "scientific module loaded before isolation")
    sys.path.append(str(path))  # Deliberately never process .pth files.


def rocket_roundtrip(module):
    setter = getattr(module, "setinpline", None)
    require(callable(setter), "RocketCEA setinpline missing")
    common = getattr(module, "cet_inp", None)
    buffer = getattr(common, "inplines", None)
    require(buffer is not None and len(buffer) > 0, "RocketCEA input buffer missing")
    setter(1, "DETONEX_NATIVE_SMOKE")
    value = buffer[0]
    if hasattr(value, "item"):
        value = value.item()
    if isinstance(value, bytes):
        value = value.decode("ascii")
    require(isinstance(value, str) and value.rstrip(" \x00") == "DETONEX_NATIVE_SMOKE",
            "RocketCEA native input buffer unchanged/incorrect")
    return {"native_extension_imported": True, "native_binding_executed": True,
            "buffer_marker": value.rstrip(" \x00")}


def perform_probe(name, result):
    """Only called by the worker after mandatory isolation."""
    def imported(module):
        return importlib.import_module(module)
    if name in ("numpy-linalg", "scipy-linalg"):
        np = imported("numpy")
        library = imported("numpy.linalg" if name == "numpy-linalg" else "scipy.linalg")
        result["import_status"] = "passed"
        a = np.array([[3., 1.], [1., 2.]], dtype=np.float64)
        b = np.array([5., 5.], dtype=np.float64)
        x = library.solve(a, b)
        error = float(np.max(np.abs(x - np.array([1., 2.]))))
        residual = float(np.max(np.abs(a @ x - b)))
        passed = bool(x.shape == (2,) and np.all(np.isfinite(x)) and
                      math.isfinite(error) and math.isfinite(residual) and
                      error <= 1e-12 and residual <= 1e-12)
        observations = {"solution": x.tolist(), "error": error, "residual": residual}
        callable_name = library.__name__ + ".solve"
        callable_origin = library.__file__
        callables = [library.solve]
    elif name == "scipy-optimize":
        np = imported("numpy")
        library = imported("scipy.optimize")
        result["import_status"] = "passed"
        def objective(x):
            return (x[0] - 1.) ** 2 + (x[1] + 2.) ** 2
        def gradient(x):
            return np.array([2. * (x[0] - 1.), 2. * (x[1] + 2.)])
        fitted = library.minimize(objective, [0., 0.], method="SLSQP", jac=gradient)
        error = float(np.max(np.abs(fitted.x - np.array([1., -2.]))))
        passed = bool(fitted.success and fitted.nfev > 0 and
                      np.all(np.isfinite(fitted.x)) and math.isfinite(float(fitted.fun)) and
                      math.isfinite(error) and error <= 1e-7 and fitted.fun <= 1e-12)
        observations = {"solution": fitted.x.tolist(), "objective": float(fitted.fun),
                        "solution_error": error, "nfev": int(fitted.nfev),
                        "success": bool(fitted.success), "message": str(fitted.message)}
        callable_name, callable_origin = "scipy.optimize.minimize", library.__file__
        callables = [library.minimize]
    elif name == "sklearn-gp":
        np = imported("numpy")
        library = imported("sklearn.gaussian_process")
        kernels = imported("sklearn.gaussian_process.kernels")
        result["import_status"] = "passed"
        gp = library.GaussianProcessRegressor(kernel=kernels.Matern(nu=1.5),
                    optimizer=None, alpha=1e-6, random_state=0)
        gp.fit(np.array([[-1.], [0.], [1.]]), np.array([1., 0., 1.]))
        mean, std = gp.predict(np.array([[-0.5], [0.5]]), return_std=True)
        factor = getattr(gp, "L_", None)
        passed = bool(factor is not None and factor.shape == (3, 3) and
                      np.all(np.isfinite(factor)) and np.all(np.diag(factor) > 0) and
                      mean.shape == std.shape == (2,) and np.all(np.isfinite(mean)) and
                      np.all(np.isfinite(std)) and np.all(std >= 0))
        observations = {"mean": mean.tolist(), "std": std.tolist(),
                        "fitted_cholesky_present": factor is not None}
        callable_name, callable_origin = "sklearn.gaussian_process.GaussianProcessRegressor.fit/predict", library.__file__
        callables = [gp.fit, gp.predict]
    elif name == "rdkit":
        library = imported("rdkit.Chem")
        result["import_status"] = "passed"
        mol = library.MolFromSmiles("O")
        require(mol is not None, "RDKit returned no molecule")
        molecule = library.AddHs(mol)
        atoms = sorted(atom.GetSymbol() for atom in molecule.GetAtoms())
        passed, observations = atoms == ["H", "H", "O"], {"atoms": atoms}
        callable_name, callable_origin = "rdkit.Chem.MolFromSmiles/AddHs", library.__file__
        callables = [library.MolFromSmiles, library.AddHs]
    elif name == "rocketcea-binding":
        require(file_hash(ROCKET) == ROCKET_HASH, "RocketCEA hash drift before import")
        library = imported("rocketcea.py_cea")
        require(isinstance(library.__spec__.loader, importlib.machinery.ExtensionFileLoader) and
                library.__spec__.origin == str(ROCKET), "unexpected RocketCEA native loader/path")
        result["import_status"] = "passed"
        observations = rocket_roundtrip(library)
        passed = True
        callable_name, callable_origin = "rocketcea.py_cea.setinpline", str(ROCKET)
        callables = [library.setinpline]
    else:
        raise EvidenceError("unknown probe")
    result.update(execution_status="passed", check_status="passed" if passed else "failed",
                  observations=observations,
                  callable_origins=[callable_evidence(fn, callable_name, callable_origin)
                                    for fn in callables])


def callable_evidence(fn, fallback_name, fallback_origin):
    require(callable(fn), "selected callable unavailable")
    owner = sys.modules.get(getattr(fn, "__module__", ""))
    origin = getattr(getattr(owner, "__spec__", None), "origin", None)
    return {"name": getattr(fn, "__qualname__", None) or fallback_name,
            "origin": origin if text(origin) else str(fallback_origin),
            "origin_kind": "defining-module" if text(origin) else "native-module-associated"}


def module_evidence(hashes):
    origins, extensions = [], []
    for name, module in sorted(tuple(sys.modules.items())):
        if module is None:
            continue
        spec = getattr(module, "__spec__", None)
        origin = getattr(spec, "origin", None)
        if not isinstance(origin, str):
            origin = "namespace/unavailable"
        origins.append({"name": name, "origin": origin})
        if isinstance(getattr(spec, "loader", None), importlib.machinery.ExtensionFileLoader):
            bound = name.split(".")[0] in MONITORED
            if bound:
                verify_native(origin, hashes)
            extensions.append({"module": name, "path": origin, "sha256": file_hash(origin),
                               "loader": type(spec.loader).__name__, "baseline_bound": bound})
    return origins, extensions



def checked_shape(value, shape, path):
    """Required nested fields are checked before evidence is consumed."""
    if isinstance(shape, dict):
        require(isinstance(value, dict), path + ": expected object")
        for key, child in shape.items():
            require(key in value, path + "." + key + ": missing")
            checked_shape(value[key], child, path + "." + key)
    elif isinstance(shape, list):
        require(isinstance(value, list), path + ": expected list")
        for index, child in enumerate(value):
            checked_shape(child, shape[0], path + "[" + str(index) + "]")
    elif shape == "text":
        require(text(value), path + ": expected nonempty text")
    else:
        require(type(value) in (shape if isinstance(shape, tuple) else (shape,)),
                path + ": invalid type")


def provenance_shape(report):
    row = dict.fromkeys(("path", "resolved_path", "recorded_path", "distribution", "root"), "text")
    row.update(recorded_hash=str, recorded_size=(int, type(None)))
    artifact = dict.fromkeys(("path", "resolved_path", "sha256", "status"), "text")
    artifact.update(exists=bool, size=(int, type(None)), symlink=str, digests=dict)
    owned = dict(artifact, recording_distributions=["text"], multiple_recorders=bool)
    shape = {
        "native_artifacts": [dict(owned, kind="text")],
        "rocketcea": {"files": [dict(owned, kind="text", recorded_hash=str)]},
        "rdkit": {
            "overlapping_files": [dict(owned, claims=[row], classification="text")],
            "namespace_candidates": ["text"], "unrecorded_files": [artifact],
            "symlinks": [{"path": "text", "link_component": "text", "status": "text"}],
            "recorded_file_sets": {"rdkit": ["text"], "rdkit-pypi": ["text"]}},
        "distributions": [{"recorded_files": [row]}]}
    checked_shape(report, shape, "provenance")


def identity_shape(value, path):
    checked_shape(value, {
        **dict.fromkeys(("executable", "version", "implementation", "cache_tag", "soabi",
                         "extension_suffix", "platform", "machine", "prefix", "base_prefix"), "text"),
        "pointer_bits": int, "sys_path": [str],
        "startup_flags": {"isolated": bool, "no_site": bool, "no_bytecode": bool}}, path)
    require(value["machine"] != "unavailable" and value["pointer_bits"] == 64 and
            value["platform"] == "linux" and value["implementation"] == "CPython",
            path + ": unsupported/unavailable runtime evidence")


def complete_evidence(result):
    identity_shape(result["interpreter"], "probe.interpreter")
    iso = result["isolation"]
    checked_shape(iso, {
        "namespaces": {k: {"parent": "text", "child": "text"} for k in ("user", "mnt", "net")},
        "mounts": [{"path": "text", "read_only": bool}],
        "capabilities": {"effective": int, "permitted": int, "inheritable": int,
                         "bounding": int, "ambient": int},
        "seccomp": {"architecture": "text", "mode": int, "socket_python_denied": bool,
                    "socket_libc_denied": bool},
        "allowed_read_roots": ["text"], "allowed_write_roots": ["text"],
        "child_environment": dict}, "probe.isolation")
    require(all(x["parent"] != x["child"] for x in iso["namespaces"].values()),
            "unchanged namespace")
    require(iso["mounts"] and all(x["read_only"] for x in iso["mounts"]),
            "writable required read-only mount")
    require(all(x == 0 for x in iso["capabilities"].values()), "retained capability")
    require(iso["seccomp"] == {"architecture": "linux-x86_64", "mode": 2,
            "socket_python_denied": True, "socket_libc_denied": True}, "unverified seccomp")
    required_native = {
        "numpy-linalg": "numpy.", "scipy-linalg": "scipy.",
        "scipy-optimize": "scipy.", "sklearn-gp": "sklearn.",
        "rdkit": "rdkit.", "rocketcea-binding": "rocketcea.py_cea"}
    require(any(x["module"].startswith(required_native[result["probe"]]) and
                x["baseline_bound"] and x["loader"] == "ExtensionFileLoader"
                for x in result["native_extensions"]), "required native extension not evidenced")
    require(all(text(x) for x in result["warnings"] + result["errors"]), "invalid diagnostic")
    for key in ("home", "tmp", "work", "cache"):
        require(text(result["temp_paths"].get(key)), "probe.temp_paths." + key)
    for key in ("stdout", "stderr"):
        require(text(result["log_paths"].get(key)), "probe.log_paths." + key)


class ImportBoundary:
    """Defense in depth; no repository directory is importable in the jail."""
    def find_spec(self, fullname, path=None, target=None):
        blocked = ("app", "alembic", "sqlalchemy", "sqlite3", "psycopg", "psycopg2",
                   "aiosqlite", "rocketcea.cea_obj", "rocketcea.cea_obj_w_units")
        if any(fullname == name or fullname.startswith(name + ".") for name in blocked):
            raise ImportError("forbidden smoke-profile import: " + fullname)
        return None


def libc_handle():
    require(sys.platform == "linux" and platform.machine() == "x86_64",
            "unsupported kernel ABI")
    return ctypes.CDLL(None, use_errno=True)


def ccall(lib, name, *args):
    ctypes.set_errno(0)
    result = getattr(lib, name)(*args)
    if result != 0:
        code = ctypes.get_errno()
        raise EvidenceError(name + ": " + os.strerror(code))
    return result


def mount(lib, source, target, flags):
    def bytes_path(value):
        return None if value is None else os.fsencode(value)
    ccall(lib, "mount", bytes_path(source), bytes_path(target), None,
          ctypes.c_ulong(flags), None)


def bind_mount(lib, source, target, readonly):
    source = ordinary(source)
    require(source.exists(), "mount source missing: " + str(source))
    if source.is_dir():
        target.mkdir(parents=True, exist_ok=True)
    else:
        target.parent.mkdir(parents=True, exist_ok=True)
        target.touch(exist_ok=False)
    mount(lib, source, target, MS_BIND)
    mount(lib, None, target, MS_REMOUNT | MS_BIND | MS_NOSUID | MS_NODEV |
          (MS_RDONLY if readonly else 0))


def namespaces(pid="self"):
    return {name: os.readlink("/proc/" + str(pid) + "/ns/" + name)
            for name in ("user", "mnt", "net")}


def no_nested_mounts(roots):
    # Bind without MS_REC must never hide an unaudited nested mount silently.
    for line in Path("/proc/self/mountinfo").read_text().splitlines():
        raw = line.split()[4]
        point = Path(re.sub(r"\\([0-7]{3})", lambda m: chr(int(m[1], 8)), raw))
        for root in roots:
            require(point == root or not point.is_relative_to(root),
                    "nested mount under export: " + str(point))


def drop_capabilities(lib, last_cap):
    class Header(ctypes.Structure):
        _fields_ = [("version", ctypes.c_uint32), ("pid", ctypes.c_int)]
    class Data(ctypes.Structure):
        _fields_ = [("effective", ctypes.c_uint32), ("permitted", ctypes.c_uint32),
                    ("inheritable", ctypes.c_uint32)]
    require(0 <= last_cap < 64, "unsupported capability ABI")
    ccall(lib, "prctl", 47, 4, 0, 0, 0)  # PR_CAP_AMBIENT_CLEAR_ALL
    for cap in range(last_cap + 1):
        ccall(lib, "prctl", 24, cap, 0, 0, 0)  # PR_CAPBSET_DROP
    header, data = Header(0x20080522, 0), (Data * 2)()
    ccall(lib, "capset", ctypes.byref(header), ctypes.byref(data))
    ccall(lib, "capget", ctypes.byref(header), ctypes.byref(data))
    result = {key: sum(int(getattr(data[i], key)) << (32 * i) for i in range(2))
              for key in ("effective", "permitted", "inheritable")}
    result["bounding"] = 0
    result["ambient"] = 0
    for cap in range(last_cap + 1):
        bounding = lib.prctl(23, cap, 0, 0, 0)  # PR_CAPBSET_READ
        ambient = lib.prctl(47, 1, cap, 0, 0)  # PR_CAP_AMBIENT_IS_SET
        require(bounding == ambient == 0, "capability drop verification failed")
    require(all(value == 0 for value in result.values()), "capabilities retained")
    ccall(lib, "prctl", 38, 1, 0, 0, 0)  # PR_SET_NO_NEW_PRIVS
    require(lib.prctl(39, 0, 0, 0, 0) == 1, "no_new_privs not set")
    return result


def install_seccomp(lib):
    """Classic BPF, fixed Linux x86-64 seccomp_data ABI; no native wrappers."""
    class Filter(ctypes.Structure):
        _fields_ = [("code", ctypes.c_ushort), ("jt", ctypes.c_ubyte),
                    ("jf", ctypes.c_ubyte), ("k", ctypes.c_uint32)]
    class Program(ctypes.Structure):
        _fields_ = [("len", ctypes.c_ushort), ("filter", ctypes.POINTER(Filter))]
    allow, kill, denied = 0x7fff0000, 0x80000000, 0x00050000 | errno.EPERM
    load, eq, bits, ret = 0x20, 0x15, 0x45, 0x06
    instructions = [
        (load, 0, 0, 4), (eq, 1, 0, 0xc000003e), (ret, 0, 0, kill),
        (load, 0, 0, 0), (bits, 0, 1, 0x40000000), (ret, 0, 0, kill)]
    # No sockets (including Unix), new namespaces/mount APIs, escape-capable
    # process APIs or io_uring bypass. Native BLAS threads remain possible.
    blocked = set(range(41, 56)) | {
        57, 58, 59, 101, 155, 161, 165, 166, 272, 288, 299, 304, 307,
        308, 310, 311, 322, 425, 426, 427, 428, 429, 430, 431, 432, 433, 438, 442}
    for number in sorted(blocked):
        instructions.extend(((eq, 0, 1, number), (ret, 0, 0, denied)))
    # clone3 -> ENOSYS lets glibc use legacy clone for pthreads; clone without
    # CLONE_THREAD is denied, so a probe cannot escape process-group supervision.
    instructions.extend(((eq, 0, 1, 435), (ret, 0, 0, 0x00050000 | errno.ENOSYS),
                         (eq, 0, 6, 56), (load, 0, 0, 16),
                         (bits, 0, 1, 0x7e020000), (ret, 0, 0, denied),
                         (bits, 1, 0, 0x10000), (ret, 0, 0, denied),
                         (ret, 0, 0, allow), (ret, 0, 0, allow)))
    array = (Filter * len(instructions))(*(Filter(*row) for row in instructions))
    program = Program(len(array), array)
    ccall(lib, "prctl", 22, 2, ctypes.byref(program), 0, 0)
    require(lib.prctl(21, 0, 0, 0, 0) == 2, "seccomp not active")


def socket_canaries(lib):
    import socket  # stdlib, loaded before scientific packages.
    for family in (socket.AF_INET, socket.AF_UNIX):
        try:
            with socket.socket(family, socket.SOCK_STREAM):
                raise EvidenceError("Python socket creation was allowed")
        except OSError as exc:
            require(exc.errno == errno.EPERM, "unexpected Python socket failure")
        ctypes.set_errno(0)
        fd = lib.socket(family, socket.SOCK_STREAM, 0)
        if fd >= 0:
            os.close(fd)
            raise EvidenceError("libc socket creation was allowed")
        require(ctypes.get_errno() == errno.EPERM, "unexpected libc socket failure")
    return {"architecture": "linux-x86_64", "mode": 2,
            "socket_python_denied": True, "socket_libc_denied": True}


def child_environment(data):
    return {"HOME": str(data / "home"), "TMPDIR": str(data / "tmp"),
            "TMP": str(data / "tmp"), "TEMP": str(data / "tmp"),
            "XDG_CACHE_HOME": str(data / "cache"), "LANG": "C.UTF-8",
            "OPENBLAS_NUM_THREADS": "1", "OMP_NUM_THREADS": "1",
            "MKL_NUM_THREADS": "1", "NUMEXPR_NUM_THREADS": "1"}


def isolate(config, report_fd):
    """Every call bootstraps isolation; no flag can bypass this function."""
    import resource
    require(sys.flags.isolated and sys.flags.no_site and sys.flags.dont_write_bytecode,
            "worker needs -I -B -S")
    require(sys.platform == "linux" and platform.machine() == "x86_64" and
            struct.calcsize("P") == 8, "unsupported worker platform")
    require(not any(k.split(".")[0] in MONITORED for k in sys.modules),
            "monitored import before isolation")
    root = ordinary(config["rootfs"])
    data = ordinary(config["data"])
    run_root = ordinary(config["run_root"])
    harness = ordinary(config["harness"])
    require(run_root.is_relative_to(Path("/tmp")) and
            root.parent.parent == run_root and data.parent == root.parent and
            root.is_dir() and data.is_dir(), "invalid bootstrap paths")
    require(harness == REPO / "scripts/ci/native-scientific-smoke.py",
            "unexpected harness location")
    parent_ns = namespaces(config["supervisor_pid"])
    current_ns = namespaces()
    require(parent_ns == config["parent_namespaces"] and
            all(parent_ns[k] != current_ns[k] for k in parent_ns),
            "required namespaces are not distinct from supervisor")
    require(os.getuid() == os.geteuid() == 0, "user namespace mapping failed")
    require(all(not stat.S_ISSOCK(os.fstat(fd).st_mode) for fd in (0, 1, 2, report_fd)),
            "inherited socket descriptor")
    last_cap = int(Path("/proc/sys/kernel/cap_last_cap").read_text().strip())
    no_nested_mounts((Path("/nix/store"), ENVIRONMENT))
    lib = libc_handle()
    # Load the remaining stdlib needed by canaries before /proc is hidden.
    import socket
    del socket
    mount(lib, None, "/", MS_REC | MS_PRIVATE)
    mount(lib, root, root, MS_BIND)
    exports = (Path("/nix/store"), ENVIRONMENT, harness)
    for source in exports:
        bind_mount(lib, source, root / str(source).lstrip("/"), True)
    bind_mount(lib, data, root / str(data).lstrip("/"), True)
    for key in ("home", "tmp", "work", "cache"):
        bind_mount(lib, data / key, root / str(data / key).lstrip("/"), False)
    bind_mount(lib, Path(config["readonly_canary"]), root / "readonly-canary", True)
    mount(lib, None, root, MS_REMOUNT | MS_BIND | MS_RDONLY | MS_NOSUID | MS_NODEV)
    # Leave no host file/directory/socket descriptors, including config.
    for entry in Path("/proc/self/fd").iterdir():
        fd = int(entry.name)
        if fd > 2 and fd != report_fd:
            try:
                os.close(fd)
            except OSError as exc:
                require(exc.errno == errno.EBADF, "failed closing inherited descriptor")
    os.chroot(root)
    os.chdir(data / "work")
    os.environ.clear()
    os.environ.update(child_environment(data))
    resource.setrlimit(resource.RLIMIT_CORE, (0, 0))
    resource.setrlimit(resource.RLIMIT_CPU, (30, 30))
    resource.setrlimit(resource.RLIMIT_FSIZE, (8 * 1024 * 1024, 8 * 1024 * 1024))
    caps = drop_capabilities(lib, last_cap)
    install_seccomp(lib)
    socket_results = socket_canaries(lib)
    canary = data / "work/write-canary"
    with canary.open("xb") as stream:
        stream.write(b"allowed temporary write\n")
    require(canary.read_bytes() == b"allowed temporary write\n", "write canary failed")
    try:
        with Path("/readonly-canary").open("ab"):
            pass
        raise EvidenceError("read-only canary accepted write")
    except OSError as exc:
        require(exc.errno == errno.EROFS, "read-only canary did not verify EROFS")
    mounts = [{"path": str(source),
               "read_only": bool(os.statvfs(source).f_flag & os.ST_RDONLY)}
              for source in (*exports, data, Path("/readonly-canary"), Path("/"))]
    require(all(item["read_only"] for item in mounts), "read-only mount verification failed")
    hidden = (Path("/proc"), Path("/run"), Path("/var/run"),
              Path(config["outside_canary"]), REPO / "pyproject.toml")
    require(all(not path.exists() for path in hidden), "host paths remained visible")
    require(file_hash(harness) == config["harness_hash"], "harness changed")
    return {"verified": True, "namespaces_verified": True, "mounts_read_only": True,
            "capabilities_dropped": True, "no_new_privs": True, "seccomp_verified": True,
            "outside_paths_hidden": True, "writable_canary": True, "readonly_canary": True,
            "namespaces": {k: {"parent": parent_ns[k], "child": current_ns[k]} for k in parent_ns},
            "mounts": mounts, "capabilities": caps, "seccomp": socket_results,
            "allowed_read_roots": [str(x) for x in exports] + [str(data), "/readonly-canary"],
            "allowed_write_roots": [str(data / k) for k in ("home", "tmp", "work", "cache")],
            "child_environment": dict(os.environ)}


def execute_guarded(name, config, report_fd, isolation=isolate, operation=perform_probe):
    result = result_template(name)
    result["temp_paths"] = {k: str(Path(config["data"]) / k)
                            for k in ("home", "tmp", "work", "cache")}
    result["log_paths"] = config["log_paths"]
    try:
        result["isolation"] = isolation(config, report_fd)
        require(result["isolation"].get("verified") is True, "isolation not verified")
        result["interpreter"] = identity()
        if config.get("isolation_only") is True:
            result["observations"] = {"isolation_canaries_only": True}
            result["child_exit"] = 0
            return result, 0
        # Reject drift before loading monitored native bytes. The mounted
        # environment is read-only to this process for the entire execution.
        for path, expected in config["native_hashes"].items():
            require(file_hash(path) == expected, "native artifact drift: " + path)
        sys.meta_path.insert(0, ImportBoundary())
        inject_site(SITE)
        result["injected_paths"] = [str(SITE)]
        with warnings.catch_warnings(record=True) as captured:
            warnings.simplefilter("always")
            operation(name, result)
        result["warnings"] = [str(item.message) or type(item.message).__name__ for item in captured]
        result["module_origins"], result["native_extensions"] = module_evidence(config["native_hashes"])
        result["completion_status"] = "complete"
        result["child_exit"] = 0 if result["check_status"] == "passed" else 1
        validate_result(result)
        complete_evidence(result)
        # Serialization is part of evidence completeness; NaN never becomes JSON.
        require(len(encode(result)) <= MAX_REPORT, "child report overflow")
        return result, result["child_exit"]
    except Exception as exc:
        result["completion_status"] = "incomplete"
        if result["import_status"] == "not_run" and result["injected_paths"]:
            result["import_status"] = "failed"
        elif result["import_status"] == "passed" and result["execution_status"] == "not_run":
            result["execution_status"] = "failed"
        result["errors"].append(type(exc).__name__ + ": " + str(exc))
        result["child_exit"] = 2
        # Failed computations can contain nonfinite observations; preserve their
        # printable evidence explicitly rather than producing invalid JSON.
        try:
            encode(result)
        except (ValueError, TypeError):
            result["observations"] = {"unserializable_evidence": repr(result["observations"])}
        return result, 2


def namespace_child(args):
    """Internal entry still must establish every isolation guarantee."""
    import fcntl
    require(args.config_fd is not None and args.report_fd is not None and
            args.config_fd > 2 and args.report_fd > 2 and args.config_fd != args.report_fd,
            "internal worker requires separate config/report descriptors")
    require(stat.S_ISREG(os.fstat(args.config_fd).st_mode), "config descriptor is not regular")
    require(stat.S_ISFIFO(os.fstat(args.report_fd).st_mode) and
            fcntl.fcntl(args.report_fd, fcntl.F_GETFL) & os.O_ACCMODE == os.O_WRONLY,
            "report descriptor is not a write-only pipe")
    with os.fdopen(args.config_fd, "rb") as stream:
        config = strict_json(stream.read(MAX_REPORT + 1))
    result, code = execute_guarded(args.probe, config, args.report_fd)
    raw = encode(result)
    require(len(raw) <= MAX_REPORT, "child report overflow")
    with os.fdopen(args.report_fd, "wb") as stream:
        stream.write(raw)
    return code


def bounded_read(stream, limit, target, overflow):
    try:
        while True:
            chunk = stream.read(65536)
            if not chunk:
                break
            remaining = max(0, limit - len(target))
            target.extend(chunk[:remaining])
            if len(chunk) > remaining:
                overflow.set()
    finally:
        stream.close()


def reconcile_child(name, raw, code, timed_out=False, overflow=False):
    try:
        result = strict_json(raw)
        require(isinstance(result, dict) and result.get("probe") == name, "wrong child probe")
        reported = result.get("child_exit")
        require(reported == code, "inconsistent child exit/report")
        validate_result(result)
        if timed_out or overflow or code < 0:
            raise EvidenceError("child timeout, output overflow or signal termination")
        return result
    except (EvidenceError, TypeError, ValueError) as exc:
        result = result_template(name)
        result["errors"] = [str(exc)]
        if timed_out:
            result["errors"].append("fixed wall-clock timeout exceeded")
        if overflow:
            result["errors"].append("bounded child output exceeded")
        result.update(timeout=timed_out, signal=-code if code < 0 else None, child_exit=code)
        return result


def supervise(command, config_path, cwd, environment, timeout=TIMEOUT):
    """Dedicated report pipe; no scientific stdout can enter report JSON."""
    read_fd, write_fd = os.pipe()
    config_fd = os.open(config_path, os.O_RDONLY)
    process = None
    buffers = [bytearray(), bytearray(), bytearray()]
    overflow = threading.Event()
    threads = []
    started = time.monotonic()
    timed_out = False
    try:
        process = subprocess.Popen(
            command + ["--config-fd", str(config_fd), "--report-fd", str(write_fd)],
            cwd=cwd, env=environment, stdin=subprocess.DEVNULL,
            stdout=subprocess.PIPE, stderr=subprocess.PIPE,
            pass_fds=(config_fd, write_fd), close_fds=True, start_new_session=True)
        os.close(write_fd)
        write_fd = None
        streams = (process.stdout, process.stderr, os.fdopen(read_fd, "rb"))
        read_fd = None
        for stream, limit, buffer in zip(streams, (MAX_LOG, MAX_LOG, MAX_REPORT), buffers):
            thread = threading.Thread(target=bounded_read,
                                      args=(stream, limit, buffer, overflow), daemon=True)
            thread.start()
            threads.append(thread)
        while process.poll() is None or any(thread.is_alive() for thread in threads):
            timed_out = time.monotonic() - started >= timeout
            if timed_out or overflow.is_set():
                try:
                    os.killpg(process.pid, signal.SIGKILL)
                except ProcessLookupError:
                    pass
                break
            time.sleep(0.02)
        process.wait(timeout=5)
        for thread in threads:
            thread.join(timeout=5)
        require(not any(thread.is_alive() for thread in threads), "child pipes did not close")
        return {"stdout": bytes(buffers[0]), "stderr": bytes(buffers[1]),
                "report": bytes(buffers[2]), "exit": process.returncode,
                "timeout": timed_out, "overflow": overflow.is_set()}
    finally:
        if process is not None and process.poll() is None:
            try:
                os.killpg(process.pid, signal.SIGKILL)
            except ProcessLookupError:
                pass
            process.wait(timeout=5)
        for fd in (read_fd, write_fd, config_fd):
            if fd is not None:
                os.close(fd)


def run_child(name, run_root, harness_hash, evidence, isolation_only=False):
    directory = run_root / name
    directory.mkdir()
    root, data = directory / "rootfs", directory / "data"
    root.mkdir()
    data.mkdir()
    for key in ("home", "tmp", "work", "cache"):
        (data / key).mkdir()
    logs = {key: str(directory / (key + ".log")) for key in ("stdout", "stderr")}
    config = {"rootfs": str(root), "data": str(data), "run_root": str(run_root),
              "harness": str(REPO / "scripts/ci/native-scientific-smoke.py"),
              "harness_hash": harness_hash, "supervisor_pid": os.getpid(),
              "parent_namespaces": namespaces(), "readonly_canary": str(run_root / "ro-canary"),
              "outside_canary": str(run_root / "host-only-canary"), "log_paths": logs,
              "native_hashes": evidence.get("native_hashes", {}),
              "isolation_only": isolation_only}
    config_path = directory / "bootstrap.json"
    with config_path.open("xb") as stream:
        stream.write(encode(config))
    command = ["/usr/bin/unshare", "--user", "--map-root-user", "--mount", "--net",
               "--fork", "--kill-child=SIGKILL", "--propagation", "private",
               str(PYTHON), "-I", "-B", "-S", config["harness"],
               "--_namespace-child", "--probe", name]
    captured = supervise(command, config_path, data / "work", child_environment(data))
    for key in ("stdout", "stderr"):
        with Path(logs[key]).open("xb") as stream:
            stream.write(captured[key])
    if isolation_only:
        child = strict_json(captured["report"])
        with (directory / "isolation-child-report.json").open("xb") as stream:
            stream.write(encode(child))
        errors = child.get("errors") if isinstance(child, dict) else None
        detail = "; ".join(error for error in errors if text(error)) if isinstance(errors, list) else ""
        require(captured["exit"] == child.get("child_exit") == 0 and
                not captured["timeout"] and not captured["overflow"] and
                child.get("isolation", {}).get("verified") is True and
                child.get("injected_paths") == [] and
                child.get("import_status") == child.get("execution_status") == "not_run" and
                child.get("errors") == [], "isolation canaries incomplete" +
                (": " + detail if detail else ""))
        return child
    result = reconcile_child(name, captured["report"], captured["exit"],
                             captured["timeout"], captured["overflow"])
    result["temp_paths"] = {k: str(data / k) for k in ("home", "tmp", "work", "cache")}
    result["log_paths"] = logs
    return result


def current_providers(expected):
    # Parse filesystem metadata only; no provider imports or import hooks.
    from email.parser import Parser
    found, observed = [], {}
    for directory in sorted(ordinary(SITE).glob("*.dist-info")):
        path = ordinary(directory / "METADATA")
        message = Parser().parsestr(path.read_text(encoding="utf-8"))
        require(not message.defects and len(message.get_all("Name", [])) == 1 and
                len(message.get_all("Version", [])) == 1, "malformed installed METADATA")
        name = re.sub(r"[-_.]+", "-", message["Name"]).lower()
        if name in expected:
            require(name not in observed, "duplicate monitored distribution metadata: " + name)
            observed[name] = {"version": message["Version"], "install_location": str(SITE),
                              "dist_info_location": str(directory)}
        if name in ("rdkit", "rdkit-pypi"):
            require(text(message["Version"]), "RDKit provider version unavailable")
            found.append({"name": name, "version": message["Version"]})
    require(observed == expected, "monitored distribution version/location drift")
    require(len(found) == len({item["name"] for item in found}), "duplicate provider metadata")
    return sorted(found, key=lambda item: item["name"])


def new_report(args, source_hash):
    return {"schema_version": 1, "profile": PROFILE, "run_id": str(uuid.uuid4()),
            "environment": identity(), "harness_source_hash": source_hash,
            "associated_base_commit": BASE,
            "provenance": {"path": getattr(args, "provenance_report", None),
                           "sha256": getattr(args, "provenance_sha256", None),
                           "size": getattr(args, "provenance_size", None),
                           "binding_status": "unverified"},
            "paths": {"output_dir": args.output_dir},
            "providers": [], "provider_ambiguity": False, "provenance_conflicts": [],
            "probes": [result_template(name) for name in PROBES], "errors": [],
            "application_validation": "not_run", "rocketcea_solver_execution": "not_run",
            "scientific_equivalence": "unverified"}


def public_run(args):
    report = new_report(args, file_hash(__file__))
    run_root = None
    try:
        linux_profile()
        require(Path(__file__).absolute() == REPO / "scripts/ci/native-scientific-smoke.py",
                "harness must run from the approved repository path")
        require(args.output_dir is not None, "--output-dir required")
        destination = output_path(args.output_dir)
        if args.isolation_self_test:
            evidence = {}
        else:
            require(args.profile == PROFILE and args.site_packages == str(SITE),
                    "exact approved profile and site-packages required")
            require(args.provenance_report == "/tmp/detonex-03b1a-master.json" and
                    args.provenance_sha256 == PROVENANCE_HASH and
                    args.provenance_size == PROVENANCE_SIZE, "approved provenance binding required")
            path = ordinary(args.provenance_report)
            require(path.is_file(), "provenance report missing")
            with path.open("rb") as stream:
                baseline = bind_bytes(stream.read(PROVENANCE_SIZE + 1),
                                      PROVENANCE_HASH, PROVENANCE_SIZE)
            evidence = validate_provenance(baseline)
            for key, value in (("executable", sys.executable),
                               ("version", sys.version), ("soabi", sysconfig.get_config_var("SOABI")),
                               ("extension_suffix", sysconfig.get_config_var("EXT_SUFFIX"))):
                require(baseline["interpreter"][key] == value,
                        "current interpreter differs from baseline: " + key)
            providers = current_providers(evidence["distribution_identity"])
            require(providers == sorted(evidence["providers"], key=lambda x: x["name"]),
                    "current RDKit metadata differs from baseline")
            report["providers"] = providers
            report["provider_ambiguity"] = evidence["provider_ambiguity"]
            report["provenance_conflicts"] = evidence["conflicts"]
            report["provenance"]["binding_status"] = "verified"
        # No output is created until platform/path/provenance preflight passes.
        destination.mkdir(mode=0o700, exist_ok=False)
        run_root = destination
        for name in ("ro-canary", "host-only-canary"):
            with (run_root / name).open("xb") as stream:
                stream.write(b"disposable isolation canary\n")
        if args.isolation_self_test:
            child = run_child("numpy-linalg", run_root, report["harness_source_hash"],
                              evidence, isolation_only=True)
            result = {"schema_version": 1, "mode": "isolation-self-test",
                      "profile": PROFILE, "run_id": report["run_id"],
                      "harness_source_hash": report["harness_source_hash"],
                      "result": child, "scientific_imports": "not_run",
                      "scientific_equivalence": "unverified", "exit_code": 0}
            with (run_root / "report.json").open("xb") as stream:
                stream.write(encode(result))
            print(encode(result).decode())
            return 0
        for index, name in enumerate(PROBES):
            try:
                report["probes"][index] = run_child(name, run_root,
                                                   report["harness_source_hash"], evidence)
            except Exception as exc:
                report["probes"][index]["errors"] = [type(exc).__name__ + ": " + str(exc)]
    except Exception as exc:
        report["errors"].append(type(exc).__name__ + ": " + str(exc))
    code = report_code(report)
    report["exit_code"] = code
    try:
        raw = encode(report)
        require(len(raw) <= MAX_REPORT, "aggregate report overflow")
    except (EvidenceError, ValueError, TypeError) as exc:
        # Preserve the six-probe contract with explicit incomplete evidence.
        for probe in report["probes"]:
            probe.update(completion_status="incomplete", observations={},
                         module_origins=[], native_extensions=[])
        report["errors"].append("report serialization: " + str(exc))
        report["exit_code"], code = 2, 2
        raw = encode(report)
        require(len(raw) <= MAX_REPORT, "failure report overflow")
    if run_root is not None:
        with (run_root / "report.json").open("xb") as stream:
            stream.write(raw)
    print(raw.decode())
    return code


def parser():
    result = argparse.ArgumentParser(description=__doc__)
    mode = result.add_mutually_exclusive_group(required=True)
    mode.add_argument("--self-test", action="store_true")
    mode.add_argument("--isolation-self-test", action="store_true")
    mode.add_argument("--run", action="store_true")
    mode.add_argument("--_namespace-child", action="store_true", help=argparse.SUPPRESS)
    result.add_argument("--output-dir")
    result.add_argument("--profile")
    result.add_argument("--site-packages")
    result.add_argument("--provenance-report")
    result.add_argument("--provenance-sha256")
    result.add_argument("--provenance-size", type=int)
    result.add_argument("--probe", choices=PROBES, help=argparse.SUPPRESS)
    result.add_argument("--config-fd", type=int, help=argparse.SUPPRESS)
    result.add_argument("--report-fd", type=int, help=argparse.SUPPRESS)
    return result


def fake_identity():
    result = dict.fromkeys(("executable", "version", "cache_tag", "soabi", "extension_suffix",
                            "machine", "prefix", "base_prefix"), "fake-evidence")
    result.update(implementation="CPython", platform="linux", pointer_bits=64,
                  startup_flags={"isolated": True, "no_site": True, "no_bytecode": True},
                  sys_path=["fake-stdlib"])
    return result


def fake_complete_report():
    names = {"numpy-linalg": "numpy._native", "scipy-linalg": "scipy._native",
             "scipy-optimize": "scipy._native", "sklearn-gp": "sklearn._native",
             "rdkit": "rdkit._native", "rocketcea-binding": "rocketcea.py_cea"}
    probes = []
    for name in PROBES:
        result = result_template(name)
        iso = dict.fromkeys(("verified", "namespaces_verified", "mounts_read_only",
                            "capabilities_dropped", "no_new_privs", "seccomp_verified",
                            "outside_paths_hidden", "writable_canary", "readonly_canary"), True)
        iso.update(namespaces={k: {"parent": "parent", "child": "child"}
                               for k in ("user", "mnt", "net")},
                   mounts=[{"path": str(SITE), "read_only": True}],
                   capabilities=dict.fromkeys(("effective", "permitted", "inheritable",
                                               "bounding", "ambient"), 0),
                   seccomp={"architecture": "linux-x86_64", "mode": 2,
                            "socket_python_denied": True, "socket_libc_denied": True},
                   allowed_read_roots=[str(SITE)], allowed_write_roots=["/tmp/fake/data"],
                   child_environment={"HOME": "/tmp/fake/data"})
        result.update(import_status="passed", execution_status="passed", check_status="passed",
                      completion_status="complete", isolation=iso, interpreter=fake_identity(),
                      injected_paths=[str(SITE)], child_exit=0,
                      module_origins=[{"name": names[name], "origin": "/fake/module.so"}],
                      callable_origins=[{"name": "fake-callable", "origin": "/fake/module.so"}],
                      native_extensions=[{"module": names[name], "path": "/fake/module.so",
                                          "sha256": "a" * 64, "loader": "ExtensionFileLoader",
                                          "baseline_bound": True}],
                      temp_paths=dict.fromkeys(("home", "tmp", "work", "cache"), "/tmp/fake"),
                      log_paths=dict.fromkeys(("stdout", "stderr"), "/tmp/fake.log"))
        if name == "rocketcea-binding":
            result["observations"] = {"native_extension_imported": True,
                                      "native_binding_executed": True}
        probes.append(result)
    return {"schema_version": 1, "profile": PROFILE, "run_id": "fake-run",
            "associated_base_commit": BASE, "harness_source_hash": "a" * 64,
            "environment": fake_identity(),
            "provenance": {"path": "/tmp/fake.json", "size": 1, "sha256": "a" * 64,
                           "binding_status": "verified"},
            "paths": {"output_dir": "/tmp/fake"}, "providers": [{"name": "rdkit", "version": "fake"}],
            "provider_ambiguity": False, "provenance_conflicts": [],
            "errors": [], "probes": probes, "application_validation": "not_run",
            "rocketcea_solver_execution": "not_run", "scientific_equivalence": "unverified"}


class SmokeTests(unittest.TestCase):
    """Portable tests use synthetic evidence/stdlib fakes, never real packages."""
    def setUp(self):
        self.report = fake_complete_report()

    def test_complete_six_probe_report(self):
        self.assertEqual(report_code(strict_json(encode(self.report))), 0)

    def test_rdkit_ambiguity(self):
        self.report.update(provider_ambiguity=True,
                           providers=[{"name": name, "version": "fake"}
                                      for name in ("rdkit", "rdkit-pypi")],
                           provenance_conflicts=["unchanged ownership conflict"])
        self.assertEqual(report_code(self.report), 1)

    def test_mathematical_check_failure(self):
        self.report["probes"][0].update(check_status="failed", child_exit=1)
        self.assertEqual(report_code(self.report), 1)

    def test_import_failure(self):
        self.report["probes"][0].update(import_status="failed", execution_status="not_run",
                                       completion_status="incomplete", child_exit=2,
                                       errors=["ImportError: fake missing dependency"])
        self.assertEqual(report_code(self.report), 2)

    def test_missing_callable(self):
        with self.assertRaisesRegex(EvidenceError, "setinpline missing"):
            rocket_roundtrip(types.SimpleNamespace())
        self.report["probes"][-1].update(execution_status="failed", completion_status="incomplete",
                                        child_exit=2, errors=["setinpline missing"])
        self.assertEqual(report_code(self.report), 2)

    def test_incomplete_execution(self):
        self.report["probes"][1]["completion_status"] = "incomplete"
        self.assertEqual(report_code(self.report), 2)

    def test_missing_probe(self):
        self.report["probes"].pop()
        self.assertEqual(report_code(self.report), 2)

    def test_duplicate_probe(self):
        self.report["probes"][-1] = copy.deepcopy(self.report["probes"][0])
        self.assertEqual(report_code(self.report), 2)

    def test_malformed_json(self):
        with self.assertRaises(EvidenceError):
            strict_json(b'{"broken":')

    def test_truncated_child_report(self):
        result = reconcile_child(PROBES[0], encode(self.report["probes"][0])[:-1], 0)
        self.assertEqual(result["completion_status"], "incomplete")

    def test_duplicate_json_keys(self):
        with self.assertRaisesRegex(EvidenceError, "duplicate"):
            strict_json(b'{"a":1,"a":2}')

    def test_nonfinite_json(self):
        for token in ("NaN", "Infinity", "-Infinity", "1e999"):
            with self.subTest(token=token), self.assertRaises(EvidenceError):
                strict_json(('{"a":' + token + '}').encode())

    def test_overflow_json(self):
        with patch.dict(globals(), MAX_REPORT=4), self.assertRaises(EvidenceError):
            strict_json(b'{"a":0}')

    def test_bounded_output_reader(self):
        import io
        data, event = bytearray(), threading.Event()
        bounded_read(io.BytesIO(b"abcdef"), 3, data, event)
        self.assertEqual(data, b"abc")
        self.assertTrue(event.is_set())

    def test_overflow_child(self):
        child = reconcile_child(PROBES[0], encode(self.report["probes"][0]), 0, overflow=True)
        self.assertEqual(child["completion_status"], "incomplete")
        self.assertTrue(any("overflow" in error or "exceeded" in error for error in child["errors"]))

    def test_contradictory_completion(self):
        self.report["probes"][0]["execution_status"] = "not_run"
        self.assertEqual(report_code(self.report), 2)

    def test_timeout(self):
        child = reconcile_child(PROBES[0], encode(self.report["probes"][0]), 0, timed_out=True)
        self.assertTrue(child["timeout"])
        self.assertEqual(child["completion_status"], "incomplete")

    def test_signal(self):
        child = reconcile_child(PROBES[0], b"", -9)
        self.assertEqual(child["signal"], 9)
        self.assertEqual(child["completion_status"], "incomplete")

    def test_child_exit_disagrees(self):
        child = reconcile_child(PROBES[0], encode(self.report["probes"][0]), 37)
        self.assertTrue(any("exit/report" in error for error in child["errors"]))

    def test_provenance_hash_mismatch(self):
        with self.assertRaisesRegex(EvidenceError, "hash mismatch"):
            bind_bytes(b"{}", "0" * 64, 2)

    def test_provenance_size_mismatch(self):
        with self.assertRaisesRegex(EvidenceError, "size mismatch"):
            bind_bytes(b"{}", hashlib.sha256(b"{}").hexdigest(), 3)

    def test_provenance_bytes_match(self):
        self.assertEqual(bind_bytes(b"{}", hashlib.sha256(b"{}").hexdigest(), 2), {})

    def test_provenance_missing_nested(self):
        with self.assertRaisesRegex(EvidenceError, "provenance.native_artifacts"):
            provenance_shape({})

    def test_native_hash_drift(self):
        with tempfile.TemporaryDirectory() as temp:
            path = Path(temp) / "fake.so"
            path.write_bytes(b"current")
            with self.assertRaisesRegex(EvidenceError, "hash drift"):
                verify_native(path, {str(path): hashlib.sha256(b"old").hexdigest()})

    def test_native_hash_uses_actual_not_record_claim(self):
        with tempfile.TemporaryDirectory() as temp:
            path = Path(temp) / "fake.so"
            path.write_bytes(b"actual")
            verify_native(path, {str(path): hashlib.sha256(b"actual").hexdigest()})

    def test_native_missing_baseline(self):
        with self.assertRaisesRegex(EvidenceError, "missing from baseline"):
            verify_native(Path("/fake.so"), {})

    def test_output_directory_invalid(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            with self.assertRaisesRegex(EvidenceError, "fresh subtree"):
                output_path(root, tmp_root=root)
            with self.assertRaisesRegex(EvidenceError, "already exists"):
                (root / "existing").mkdir()
                output_path(root / "existing", tmp_root=root)
            with self.assertRaisesRegex(EvidenceError, "inside repository"):
                output_path(root / "repo", tmp_root=root, repository=root / "repo")
            self.assertEqual(output_path(root / "new", tmp_root=root), root / "new")

    def test_linked_ancestor_fails_before_read(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            real_lstat = Path.lstat
            def mocked_lstat(path):
                if path == root:
                    return types.SimpleNamespace(st_mode=stat.S_IFLNK, st_file_attributes=0)
                return real_lstat(path)
            with patch.object(Path, "lstat", mocked_lstat), patch.object(Path, "open") as opened:
                with self.assertRaisesRegex(EvidenceError, "linked/reparse"):
                    file_hash(root / "child/native.so")
                opened.assert_not_called()

    def test_reparse_ancestor_fails_closed(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            real_lstat = Path.lstat
            def mocked_lstat(path):
                if path == root:
                    return types.SimpleNamespace(st_mode=stat.S_IFDIR, st_file_attributes=0x400)
                return real_lstat(path)
            with patch.object(Path, "lstat", mocked_lstat):
                with self.assertRaisesRegex(EvidenceError, "linked/reparse"):
                    ordinary(root / "child")

    def test_pth_never_executed(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            marker = root / "marker"
            (root / "trap.pth").write_text(
                "import pathlib; pathlib.Path(" + repr(str(marker)) + ").touch()\n",
                encoding="utf-8")
            old_path = sys.path[:]
            saved_site = sys.modules.pop("site", None)
            try:
                with patch.dict(globals(), SITE=root):
                    inject_site(root)
                self.assertEqual(sys.path, old_path + [str(root)])
                self.assertFalse(marker.exists())
            finally:
                sys.path[:] = old_path
                if saved_site is not None:
                    sys.modules["site"] = saved_site

    def test_isolation_failure_prevents_import(self):
        config = {"data": "/tmp/fake/data", "log_paths": {}}
        with patch.dict(globals(), inject_site=unittest.mock.Mock(),
                        module_evidence=unittest.mock.Mock()):
            failed_isolation = unittest.mock.Mock(side_effect=EvidenceError("isolation unavailable"))
            operation = unittest.mock.Mock()
            result, code = execute_guarded(PROBES[0], config, 99, failed_isolation, operation)
            self.assertEqual(code, 2)
            self.assertEqual(result["import_status"], "not_run")
            inject_site.assert_not_called()
            operation.assert_not_called()

    def test_isolation_only_failure_preserves_child_report(self):
        for errors, suffix in (
                (["EvidenceError: mount verification failed"], ": EvidenceError: mount verification failed"),
                (None, ""),
                ([None, {"invalid": "error shape"}, "capability drop failed"], ": capability drop failed")):
            with self.subTest(errors=errors), tempfile.TemporaryDirectory() as temp:
                destination = Path(temp) / "run"
                child = result_template(PROBES[0])
                child.update(child_exit=2, errors=errors)
                captured = {"report": encode(child), "exit": 2, "stdout": b"", "stderr": b"",
                            "timeout": False, "overflow": False}
                args = parser().parse_args(["--isolation-self-test", "--output-dir", str(destination)])
                with patch.dict(globals(), REPO=Path(__file__).absolute().parents[2],
                                linux_profile=unittest.mock.Mock(),
                                output_path=unittest.mock.Mock(return_value=destination),
                                namespaces=unittest.mock.Mock(return_value={}),
                                supervise=unittest.mock.Mock(return_value=captured),
                                inject_site=unittest.mock.Mock(), perform_probe=unittest.mock.Mock()), \
                        patch("builtins.print"):
                    self.assertEqual(public_run(args), 2)
                    inject_site.assert_not_called()
                    perform_probe.assert_not_called()
                saved = destination / PROBES[0] / "isolation-child-report.json"
                self.assertEqual(saved.read_bytes(), encode(child))
                aggregate = strict_json((destination / "report.json").read_bytes())
                self.assertEqual(aggregate["exit_code"], 2)
                self.assertEqual(aggregate["errors"], ["EvidenceError: isolation canaries incomplete" + suffix])
                self.assertEqual(strict_json(saved.read_bytes())["injected_paths"], [])
                self.assertFalse(any(name.split(".")[0] in MONITORED for name in sys.modules))

    def test_isolation_child_report_exclusive_creation(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            saved = root / PROBES[0] / "isolation-child-report.json"
            child = result_template(PROBES[0])
            child.update(child_exit=2, errors=["isolation failed"])
            def captured(*args):
                saved.write_bytes(b"existing diagnostic")
                return {"report": encode(child), "exit": 2, "stdout": b"", "stderr": b"",
                        "timeout": False, "overflow": False}
            with patch.dict(globals(), namespaces=unittest.mock.Mock(return_value={}),
                            supervise=captured):
                with self.assertRaises(FileExistsError):
                    run_child(PROBES[0], root, "a" * 64, {}, isolation_only=True)
            self.assertEqual(saved.read_bytes(), b"existing diagnostic")

    def test_unverified_isolation_prevents_import(self):
        operation = unittest.mock.Mock()
        result, code = execute_guarded(PROBES[0], {"data": "/tmp/fake", "log_paths": {}}, 99,
                                       lambda config, fd: {"verified": False}, operation)
        self.assertEqual(code, 2)
        operation.assert_not_called()
        self.assertEqual(result["injected_paths"], [])

    def test_internal_worker_has_no_bypass_flag(self):
        args = parser().parse_args(["--_namespace-child", "--probe", PROBES[0]])
        with patch.dict(globals(), namespace_child=unittest.mock.Mock()) as unused:
            del unused
            # main rejects missing channels before the OS-specific worker.
            self.assertEqual(main(["--_namespace-child", "--probe", PROBES[0]]), 2)
            namespace_child.assert_not_called()
        self.assertIsNone(args.config_fd)

    def test_rocket_roundtrip(self):
        module = types.SimpleNamespace(cet_inp=types.SimpleNamespace(inplines=[b" " * 40]))
        def setter(index, value):
            self.assertEqual(index, 1)
            module.cet_inp.inplines[0] = (value + " \x00").encode()
        module.setinpline = setter
        self.assertTrue(rocket_roundtrip(module)["native_binding_executed"])

    def test_rocket_missing_buffer(self):
        with self.assertRaisesRegex(EvidenceError, "buffer missing"):
            rocket_roundtrip(types.SimpleNamespace(setinpline=lambda index, value: None))

    def test_rocket_unchanged_buffer(self):
        module = types.SimpleNamespace(setinpline=lambda index, value: None,
                                       cet_inp=types.SimpleNamespace(inplines=[b"unchanged"]))
        with self.assertRaisesRegex(EvidenceError, "unchanged"):
            rocket_roundtrip(module)

    def test_solver_claim_rejected(self):
        self.report["rocketcea_solver_execution"] = "passed"
        self.assertEqual(report_code(self.report), 2)

    def test_child_solver_claim_rejected(self):
        self.report["probes"][-1]["solver_execution"] = "passed"
        self.assertEqual(report_code(self.report), 2)

    def test_equivalence_claim_rejected(self):
        self.report["scientific_equivalence"] = "verified"
        self.assertEqual(report_code(self.report), 2)

    def test_precedence(self):
        self.report["provenance_conflicts"] = ["conflict"]
        self.assertEqual(report_code(self.report), 1)
        self.report["probes"][0]["completion_status"] = "incomplete"
        self.assertEqual(report_code(self.report), 2)

    def test_nested_missing_fields(self):
        for field in ("namespaces", "mounts", "capabilities", "seccomp", "child_environment"):
            report = copy.deepcopy(self.report)
            del report["probes"][0]["isolation"][field]
            with self.subTest(field=field):
                self.assertEqual(report_code(report), 2)
        del self.report["environment"]["soabi"]
        self.assertEqual(report_code(self.report), 2)

    def test_distribution_version_drift(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            directory = root / "scipy-1.0.dist-info"
            directory.mkdir()
            (directory / "METADATA").write_text("Name: scipy\nVersion: 2.0\n", encoding="utf-8")
            expected = {"scipy": {"version": "1.0", "install_location": str(root),
                                  "dist_info_location": str(directory)}}
            with patch.dict(globals(), SITE=root), \
                    self.assertRaisesRegex(EvidenceError, "version/location drift"):
                current_providers(expected)

    def test_provenance_status_unverified(self):
        self.report["provenance"]["binding_status"] = "unverified"
        self.assertEqual(report_code(self.report), 2)

    def test_native_evidence_required(self):
        self.report["probes"][0]["native_extensions"][0]["baseline_bound"] = False
        self.assertEqual(report_code(self.report), 2)

    def test_ambiguity_cannot_be_cleared(self):
        self.report["providers"].append({"name": "rdkit-pypi", "version": "fake"})
        self.assertEqual(report_code(self.report), 2)

    def test_forbidden_import_boundary(self):
        guard = ImportBoundary()
        for name in ("app.main", "app.routers", "rocketcea.cea_obj", "sqlalchemy",
                     "sqlite3", "alembic.command", "psycopg"):
            with self.subTest(name=name), self.assertRaises(ImportError):
                guard.find_spec(name)
        self.assertIsNone(guard.find_spec("rocketcea.py_cea"))

    def test_environment_allowlist(self):
        env = child_environment(Path("/tmp/fake"))
        self.assertEqual(env["HOME"], str(Path("/tmp/fake/home")))
        self.assertTrue(set(env).isdisjoint(("DATABASE_URL", "PYTHONPATH", "LD_PRELOAD",
                                            "LD_LIBRARY_PATH", "PATH", "SECRET")))

    def test_unsafe_startup_rejected(self):
        self.report["probes"][0]["interpreter"]["startup_flags"]["no_site"] = False
        self.assertEqual(report_code(self.report), 2)

    def test_namespace_unchanged_rejected(self):
        self.report["probes"][0]["isolation"]["namespaces"]["net"]["child"] = "parent"
        self.assertEqual(report_code(self.report), 2)

    def test_capabilities_retained_rejected(self):
        self.report["probes"][0]["isolation"]["capabilities"]["effective"] = 1
        self.assertEqual(report_code(self.report), 2)

    def test_writable_package_mount_rejected(self):
        self.report["probes"][0]["isolation"]["mounts"][0]["read_only"] = False
        self.assertEqual(report_code(self.report), 2)

    def test_inconsistent_aggregate_exit(self):
        self.report["exit_code"] = 1
        self.assertEqual(report_code(self.report), 2)

    def test_seccomp_filter_decisions(self):
        # Inspect and interpret the generated BPF with a fake libc. No filter is
        # installed and no native scientific code is loaded on this host.
        class Filter(ctypes.Structure):
            _fields_ = [("code", ctypes.c_ushort), ("jt", ctypes.c_ubyte),
                        ("jf", ctypes.c_ubyte), ("k", ctypes.c_uint32)]
        class Program(ctypes.Structure):
            _fields_ = [("length", ctypes.c_ushort), ("filters", ctypes.POINTER(Filter))]
        instructions = []
        def fake_prctl(option, *args):
            if option == 22:
                program = ctypes.cast(args[1], ctypes.POINTER(Program)).contents
                instructions.extend((item.code, item.jt, item.jf, item.k)
                                    for item in program.filters[:program.length])
                return 0
            return 2 if option == 21 else -1
        install_seccomp(types.SimpleNamespace(prctl=fake_prctl))
        def decision(number, flags=0, architecture=0xc000003e):
            offset, accumulator = 0, 0
            data = {0: number, 4: architecture, 16: flags}
            while offset < len(instructions):
                code, yes, no, operand = instructions[offset]
                if code == 0x20:
                    accumulator = data[operand]
                elif code == 0x06:
                    return operand
                elif code in (0x15, 0x45):
                    condition = (accumulator == operand if code == 0x15 else
                                 bool(accumulator & operand))
                    offset += yes if condition else no
                else:
                    self.fail("unexpected BPF instruction")
                offset += 1
            self.fail("BPF fell through")
        self.assertEqual(decision(0), 0x7fff0000)
        self.assertEqual(decision(0, architecture=0), 0x80000000)
        self.assertEqual(decision(0x40000000), 0x80000000)
        for syscall in (41, 42, 53, 165, 166, 272, 308, 428, 432, 442, 425, 59, 322):
            with self.subTest(syscall=syscall):
                self.assertEqual(decision(syscall), 0x50000 | errno.EPERM)
        self.assertEqual(decision(56), 0x50000 | errno.EPERM)
        self.assertEqual(decision(56, 0x10000), 0x7fff0000)
        self.assertEqual(decision(56, 0x10000 | 0x10000000), 0x50000 | errno.EPERM)
        self.assertEqual(decision(435), 0x50000 | errno.ENOSYS)

    def test_supervisor_timeout_kills_group(self):
        import io
        class FakeProcess:
            pid, returncode = 123456789, None
            stdout, stderr = io.BytesIO(), io.BytesIO()
            def poll(self):
                return self.returncode
            def wait(self, timeout):
                self.returncode = -9
                return self.returncode
        process = FakeProcess()
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            config = root / "config"
            config.write_bytes(b"{}")
            with patch.object(subprocess, "Popen", return_value=process), \
                    patch.object(os, "killpg", create=True) as killed, \
                    patch.object(signal, "SIGKILL", 9, create=True), \
                    patch.object(time, "monotonic", side_effect=[0, 2]):
                captured = supervise(["fake-unshare"], config, root, {}, timeout=1)
            killed.assert_called_once_with(process.pid, 9)
            self.assertTrue(captured["timeout"])
            self.assertEqual(captured["exit"], -9)

    def test_capability_drop_commands(self):
        seen = []
        def fake_prctl(option, *args):
            seen.append((option, args))
            return 1 if option == 39 else 0
        fake_lib = types.SimpleNamespace(prctl=fake_prctl,
                                          capset=lambda *args: 0, capget=lambda *args: 0)
        self.assertEqual(set(drop_capabilities(fake_lib, 3).values()), {0})
        self.assertEqual([args[0] for option, args in seen if option == 24], [0, 1, 2, 3])
        self.assertIn((47, (4, 0, 0, 0)), seen)
        self.assertIn((38, (1, 0, 0, 0)), seen)

    def test_native_import_missing_binding_execution(self):
        self.report["probes"][-1]["observations"]["native_binding_executed"] = False
        self.assertEqual(report_code(self.report), 2)


def main(argv=None):
    args = parser().parse_args(argv)
    try:
        if args.self_test:
            require(not any(name.split(".")[0] in MONITORED for name in sys.modules),
                    "self-test environment already imported monitored packages")
            suite = unittest.defaultTestLoader.loadTestsFromTestCase(SmokeTests)
            outcome = unittest.TextTestRunner(verbosity=2).run(suite)
            imported = sorted(name for name in sys.modules if name.split(".")[0] in MONITORED)
            print("monitored scientific modules imported: " + json.dumps(imported))
            return 0 if outcome.wasSuccessful() and not outcome.skipped and not imported else 2
        if args._namespace_child:
            require(args.config_fd is not None and args.report_fd is not None and
                    args.probe in PROBES, "internal worker requires supervisor channels")
            return namespace_child(args)
        require(args.config_fd is None and args.report_fd is None and args.probe is None,
                "internal arguments cannot be mixed with public execution")
        return public_run(args)
    except Exception as exc:
        print(type(exc).__name__ + ": " + str(exc), file=sys.stderr)
        return 2


if __name__ == "__main__":
    raise SystemExit(main())
