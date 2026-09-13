#!/usr/bin/env python3
"""Read-only, standard-library environment evidence (Python 3.11+).

Usage: python -I -B scripts/ci/check-python-environment.py --inventory
       python -I -B scripts/ci/check-python-environment.py --self-test

JSON goes to stdout; no reports, caches, or environments are written. Exit 0
means ONLY that the documented metadata checks passed, 1 means discrepancies,
and 2 means malformed/missing evidence or an incomplete report. This is not a
resolver, pip check, import smoke test, or scientific/native validation.
Version comparisons deliberately support numeric final releases and comma-
joined ==, !=, >=, <=, >, < constraints only. Other syntax fails closed.
"""

import argparse
import copy
import hashlib
import importlib.machinery
import importlib.metadata as metadata
import json
import platform
import re
import struct
import sys
import sysconfig
import tomllib
import unittest
from pathlib import Path
from unittest.mock import patch


MANIFESTS = ("pyproject.toml", "uv.lock",
             "services/ballistics-engine/requirements.txt")
NAMESPACES = dict(zip(
    "numpy pandas scipy fastapi uvicorn pydantic sqlalchemy alembic rdkit "
    "rdkit-pypi PyYAML pytest pytest-subtests httpx aiosqlite rocketcea "
    "scikit-learn psycopg psycopg-binary psycopg2-binary orjson python-dotenv".split(),
    "numpy pandas scipy fastapi uvicorn pydantic sqlalchemy alembic rdkit "
    "rdkit yaml pytest pytest_subtests httpx aiosqlite rocketcea sklearn "
    "psycopg psycopg_binary psycopg2 orjson dotenv".split()))
TEST_PREREQUISITES = {"pyyaml", "pytest", "pytest-subtests", "httpx"}
NAME = r"[A-Za-z0-9](?:[A-Za-z0-9._-]*[A-Za-z0-9])?"
# Validate metadata syntax without importing the third-party packaging library.
VERSION = re.compile(
    r"v?(?:[0-9]+!)?[0-9]+(?:\.[0-9]+)*"
    r"(?:[-_.]?(?:a|b|c|rc|alpha|beta|pre|preview)[-_.]?[0-9]*)?"
    r"(?:-[0-9]+|[-_.]?(?:post|rev|r)[-_.]?[0-9]*)?"
    r"(?:[-_.]?dev[-_.]?[0-9]*)?(?:\+[a-z0-9]+(?:[-_.][a-z0-9]+)*)?",
    re.IGNORECASE)


def canonical(name):
    if not isinstance(name, str) or not re.fullmatch(NAME, name):
        raise ValueError(f"invalid distribution name: {name!r}")
    return re.sub(r"[-_.]+", "-", name).lower()


def version_text(value):
    if not isinstance(value, str) or not VERSION.fullmatch(value):
        raise ValueError(f"invalid version metadata: {value!r}")
    return value


def release(value):
    if not isinstance(value, str) or not re.fullmatch(r"[0-9]+(?:\.[0-9]+)*", value):
        raise ValueError(f"unverified version comparison syntax: {value!r}")
    parts = list(map(int, value.split(".")))
    while len(parts) > 1 and parts[-1] == 0:
        parts.pop()
    return tuple(parts)


def satisfies(version, constraint):
    actual = release(version)
    if not isinstance(constraint, str):
        raise ValueError("constraint must be text")
    for clause in constraint.split(",") if constraint else []:
        match = re.fullmatch(r"\s*(==|!=|>=|<=|>|<)\s*([0-9]+(?:\.[0-9]+)*)\s*", clause)
        if not match:
            raise ValueError(f"unverified constraint syntax: {constraint!r}")
        operator, target = match.groups()
        expected = release(target)
        result = {"==": actual == expected, "!=": actual != expected,
                  ">=": actual >= expected, "<=": actual <= expected,
                  ">": actual > expected, "<": actual < expected}[operator]
        if not result:
            return False
    return True


def requirement(text):
    if not isinstance(text, str):
        raise ValueError("requirement must be text")
    match = re.fullmatch(rf"\s*({NAME})(?:\[([^\]]+)\])?\s*(.*?)\s*", text)
    if not match:
        raise ValueError(f"unsupported requirement: {text!r}")
    name, extras, constraint = match.groups()
    # Validate every clause, even when an earlier clause would not match.
    for clause in constraint.split(",") if constraint else []:
        satisfies("0", clause)
    return canonical(name), {"constraint": constraint,
                             "extras": sorted(canonical(x.strip()) for x in extras.split(","))
                             if extras else []}


def declarations(items):
    if not isinstance(items, list):
        raise ValueError("dependency declarations must be a list")
    result = {}
    for item in items:
        name, spec = requirement(item)
        if name in result:
            raise ValueError(f"duplicate declaration: {name}")
        result[name] = spec
    return result


def parse_manifests(blobs):
    project = tomllib.loads(blobs[MANIFESTS[0]].decode("utf-8"))["project"]
    lock = tomllib.loads(blobs[MANIFESTS[1]].decode("utf-8"))
    root = declarations(project["dependencies"])
    if project.get("optional-dependencies") or "dependency-groups" in tomllib.loads(
            blobs[MANIFESTS[0]].decode("utf-8")):
        raise ValueError("unverified optional dependency/group selection")
    service = declarations([line.strip() for line in blobs[MANIFESTS[2]].decode("utf-8").splitlines()
                            if line.strip() and not line.lstrip().startswith("#")])
    if not service or not root or lock["version"] != 1:
        raise ValueError("empty declarations or unsupported lock format")
    for constraint in (project["requires-python"], lock["requires-python"]):
        requirement("python" + constraint)
    packages = lock["package"]
    if not isinstance(packages, list) or not packages:
        raise ValueError("lock package array is empty/malformed")
    locked, virtual = {}, []
    for item in packages:
        name = canonical(item["name"])
        version = version_text(item["version"])
        source = item["source"]
        if not isinstance(source, dict) or not source:
            raise ValueError(f"missing lock source: {name}")
        if "virtual" in source:
            virtual.append(item)
        else:
            if name in locked:
                raise ValueError(f"unverified platform-dependent lock selection: {name}")
            locked[name] = version
    if len(virtual) != 1 or canonical(virtual[0]["name"]) != canonical(project["name"]):
        raise ValueError("expected one matching virtual root in uv.lock")
    root_record = virtual[0]
    root_metadata = []
    for item in root_record["metadata"]["requires-dist"]:
        if set(item) - {"name", "extras", "specifier"}:
            raise ValueError("unverified root lock requirement fields")
        extras = item.get("extras", [])
        if not isinstance(extras, list):
            raise ValueError("malformed lock extras")
        suffix = "[" + ",".join(extras) + "]" if extras else ""
        root_metadata.append(item["name"] + suffix + item.get("specifier", ""))
    for item in packages:
        edges = item.get("dependencies", [])
        if not isinstance(edges, list):
            raise ValueError("malformed lock dependency edges")
        for edge in edges:
            if canonical(edge["name"]) not in locked:
                raise ValueError(f"missing locked dependency: {edge['name']}")
    return {"root": root, "service": service, "locked": locked,
            "lock_root": declarations(root_metadata),
            "root_version": version_text(project["version"]),
            "lock_root_version": root_record["version"],
            "python": project["requires-python"], "lock_python": lock["requires-python"],
            "resolution_markers": lock.get("resolution-markers", [])}


def runtime_info():
    machine = platform.machine()
    if not isinstance(machine, str) or not machine.strip() or machine.strip().lower() in {
            "unavailable", "unknown", "unverified", "none", "null"}:
        machine = "unavailable"
    else:
        machine = machine.strip()
    return {"python_version": platform.python_version(), "full_version": sys.version,
            "executable": sys.executable, "implementation": platform.python_implementation(),
            "abi": {"cache_tag": sys.implementation.cache_tag,
                    "soabi": sysconfig.get_config_var("SOABI"),
                    "extension_suffix": sysconfig.get_config_var("EXT_SUFFIX"),
                    "abiflags": getattr(sys, "abiflags", "")},
            "platform": platform.platform(), "sys_platform": sys.platform,
            "architecture": {"machine": machine,
                             "status": "unavailable" if machine == "unavailable" else "observed",
                             "pointer_bits": struct.calcsize("P") * 8},
            "prefix": sys.prefix, "base_prefix": sys.base_prefix,
            "search_path": list(sys.path), "isolated": bool(sys.flags.isolated),
            "no_site": bool(sys.flags.no_site)}


def collect_inventory():
    rows, errors = [], []
    try:
        for dist in metadata.distributions():
            try:
                info = dist.metadata
                if len(info.get_all("Name", [])) != 1 or len(info.get_all("Version", [])) != 1:
                    raise ValueError("expected exactly one Name and Version metadata field")
                name, version = info["Name"], version_text(info["Version"])
                location = str(dist.locate_file(""))
                if not location or not Path(location).is_dir():
                    raise ValueError(f"unreadable installation location: {location}")
                rows.append({"name": name, "canonical_name": canonical(name),
                             "version": version, "location": location})
            except Exception as exc:
                errors.append(f"distribution metadata: {type(exc).__name__}: {exc}")
    except Exception as exc:
        errors.append(f"distribution enumeration: {type(exc).__name__}: {exc}")
    providers = {}
    try:
        providers = {namespace: sorted({canonical(name) for name in names})
                     for namespace, names in metadata.packages_distributions().items()}
    except Exception as exc:
        errors.append(f"namespace metadata: {type(exc).__name__}: {exc}")
    return {"status": "incomplete" if errors else "collected",
            "distributions": sorted(rows, key=lambda x: (x["canonical_name"], x["location"])),
            "namespace_providers": providers, "errors": errors,
            "scope": "Distributions visible on this interpreter's sys.path; other environments not inspected.",
            "limitations": "Namespace metadata may omit editable/custom providers; module ownership is not proven."}


def rdkit_origin():
    try:
        # FileFinder does not execute rdkit/__init__.py. Do not use dotted lookups.
        for entry in sys.path:
            finder = importlib.machinery.FileFinder(
                entry or str(Path.cwd()),
                (importlib.machinery.ExtensionFileLoader, importlib.machinery.EXTENSION_SUFFIXES),
                (importlib.machinery.SourceFileLoader, importlib.machinery.SOURCE_SUFFIXES),
                (importlib.machinery.SourcelessFileLoader, importlib.machinery.BYTECODE_SUFFIXES))
            spec = finder.find_spec("rdkit")
            if spec is not None and spec.origin:
                return {"status": "filesystem_candidate", "origin": spec.origin,
                        "limitation": "Not imported; custom finders/zip paths and actual runtime ownership unverified."}
        return {"status": "not_found", "origin": None,
                "limitation": "Filesystem lookup only; custom finders/zip paths unverified."}
    except Exception as exc:
        return {"status": "unknown", "origin": None, "limitation": str(exc)}


def build_report(blobs, inventory, runtime, origin, monitored=None, test_required=None):
    monitored = NAMESPACES if monitored is None else monitored
    test_required = TEST_PREREQUISITES if test_required is None else test_required
    errors, evidence_errors, notes = [], list(inventory["errors"]), []
    manifests = {}
    for path in MANIFESTS:
        data = blobs.get(path)
        manifests[path] = {"sha256": hashlib.sha256(data).hexdigest() if data is not None else None,
                           "status": "read" if data is not None else "missing_or_unreadable"}
        if data is None:
            evidence_errors.append(f"missing/unreadable manifest: {path}")
    parsed = None
    if all(blobs.get(path) is not None for path in MANIFESTS):
        try:
            parsed = parse_manifests(blobs)
        except (ValueError, KeyError, TypeError, AttributeError, UnicodeError) as exc:
            evidence_errors.append(f"malformed or unsupported manifest metadata: {exc}")
    installed = {}
    for row in inventory["distributions"]:
        installed.setdefault(row["canonical_name"], []).append(row)
    for name, rows in installed.items():
        if len(rows) > 1:
            errors.append(f"ambiguous duplicate installed distribution: {name}")
    packages = {}
    names = {canonical(name): namespace for name, namespace in monitored.items()}
    required = set()
    if parsed:
        required = set(parsed["root"]) | set(parsed["service"]) | set(test_required)
        if any("binary" in parsed[group].get("psycopg", {}).get("extras", [])
               for group in ("root", "service")):
            required.add("psycopg-binary")
        names.update({name: names.get(name) for name in required})
        if parsed["root"] != parsed["lock_root"] or parsed["root_version"] != parsed["lock_root_version"]:
            errors.append("pyproject and lock root metadata differ")
        if parsed["python"] != parsed["lock_python"]:
            errors.append("Python constraints differ between pyproject and lock")
        for label in ("python", "lock_python"):
            try:
                if not satisfies(runtime["python_version"], parsed[label]):
                    errors.append(f"installed Python does not satisfy {label}: {parsed[label]}")
            except ValueError as exc:
                evidence_errors.append(str(exc))
        if {"rdkit", "rdkit-pypi"} <= set(parsed["locked"]):
            errors.append("lock declares both RDKit providers; namespace ownership is ambiguous")
    for name, namespace in sorted(names.items()):
        rows = installed.get(name, [])
        providers = set(inventory["namespace_providers"].get(namespace, [])) if namespace else set()
        # Known provider mapping supplements incomplete top_level/RECORD metadata.
        providers.update(canonical(dist) for dist, ns in monitored.items()
                         if namespace and ns == namespace and canonical(dist) in installed)
        item = {"installed": rows, "status": "present" if rows else "missing",
                "required": name in required, "namespace": namespace,
                "providers": sorted(providers),
                "provider_evidence": "metadata plus known mapping; completeness unverified",
                "root": parsed["root"].get(name) if parsed else None,
                "service": parsed["service"].get(name) if parsed else None,
                "locked_version": parsed["locked"].get(name) if parsed else None}
        packages[name] = item
        if len(providers) > 1:
            errors.append(f"ambiguous namespace {namespace}: {', '.join(sorted(providers))}")
        if name in required and not rows:
            errors.append(f"missing required package: {name}")
        if not parsed:
            continue
        locked = item["locked_version"]
        if name in required and locked is None:
            errors.append(f"required package absent from lock: {name}")
        if bool(item["root"]) != bool(item["service"]):
            notes.append(f"{name}: declaration present in only one dependency profile")
        if item["root"] and item["service"] and item["root"] != item["service"]:
            notes.append(f"{name}: root and service declarations differ (see package record)")
            if item["root"]["extras"] != item["service"]["extras"]:
                errors.append(f"extras differ between root and service: {name}")
        try:
            for profile in ("root", "service"):
                spec = item[profile]
                if spec:
                    for label, version in [("locked", locked)] + [("installed", row["version"]) for row in rows]:
                        if version is not None and not satisfies(version, spec["constraint"]):
                            errors.append(f"{name}: {label} {version} violates {profile} {spec['constraint']}")
            if locked:
                for row in rows:
                    if release(row["version"]) != release(locked):
                        errors.append(f"{name}: installed {row['version']} differs from lock {locked}")
        except ValueError as exc:
            evidence_errors.append(f"{name}: {exc}")
    rdkit_rows = installed.get("rdkit", []) + installed.get("rdkit-pypi", [])
    rdkit_providers = set(inventory["namespace_providers"].get("rdkit", []))
    rdkit_providers.update(row["canonical_name"] for row in rdkit_rows)
    if len(rdkit_rows) > 1 or len(rdkit_providers) > 1:
        errors.append("duplicate RDKit providers create an ambiguous environment")
    if origin["status"] == "unknown":
        evidence_errors.append("RDKit module origin could not be inspected")
    if rdkit_rows and origin["status"] == "not_found":
        evidence_errors.append("RDKit metadata exists but module origin is unverified")
    report = {"schema_version": 1, "runtime": runtime, "inventory": inventory,
              "manifests": manifests, "manifest_comparison": parsed,
              "packages": packages,
              "rdkit": {"distributions": rdkit_rows, "providers": sorted(rdkit_providers),
                        "duplicate_provider_risk": len(rdkit_rows) > 1 or len(rdkit_providers) > 1,
                        "module_origin": origin},
              "dependency_consistency": {"status": "incomplete" if evidence_errors else "failed" if errors else "passed",
                  "scope": "Direct root/service constraints, root lock metadata, required packages, monitored locked versions and provider ambiguity.",
                  "errors": errors, "evidence_errors": evidence_errors, "profile_differences": notes,
                  "unverified": ["Transitive Requires-Dist, extras closure and platform markers are not evaluated.",
                                 "Wheel/ABI compatibility, binary integrity and actual imports are not tested.",
                                 "Other interpreters and environments are not inspected.",
                                 "Absent SOABI/cache tag values are unavailable evidence, not compatibility proof."]},
              "scientific_native_validation": {"status": "not_run", "scientific_equivalence": "unverified",
                  "reason": "Metadata inventory cannot validate algorithms, numerical outputs or native backend execution."}}
    return report


def report_errors(report):
    """Return exact field paths for invalid or unavailable report evidence."""
    errors = []
    text = lambda value: isinstance(value, str) and bool(value.strip())
    string = lambda value: isinstance(value, str)
    boolean = lambda value: type(value) is bool
    choice = lambda *values: lambda value: isinstance(value, str) and value in values
    version = lambda value: isinstance(value, str) and bool(VERSION.fullmatch(value))
    name = lambda value: isinstance(value, str) and bool(re.fullmatch(NAME, value))
    nullable = lambda schema: ("nullable", schema)
    mapping = lambda schema: ("mapping", schema)
    distribution = {"name": name, "canonical_name": name, "version": version, "location": text}
    declaration = {"constraint": string, "extras": [name]}
    package = {"installed": [distribution], "status": choice("present", "missing"),
               "required": boolean, "namespace": nullable(text), "providers": [name],
               "provider_evidence": text, "root": nullable(declaration),
               "service": nullable(declaration), "locked_version": nullable(version)}
    schema = {
        "schema_version": lambda value: type(value) is int and value == 1,
        "runtime": {
            "python_version": version, "full_version": text, "executable": text,
            "implementation": text, "platform": text, "sys_platform": text,
            "prefix": text, "base_prefix": text, "search_path": [text],
            "isolated": boolean, "no_site": boolean,
            "abi": {"cache_tag": nullable(text), "soabi": nullable(text),
                    "extension_suffix": nullable(text), "abiflags": string},
            "architecture": {"machine": text, "status": choice("observed", "unavailable"),
                             "pointer_bits": lambda value: type(value) is int and value > 0}},
        "inventory": {"status": choice("collected", "incomplete"),
                      "distributions": [distribution], "namespace_providers": mapping([name]),
                      "errors": [text], "scope": text, "limitations": text},
        "manifests": {path: {"status": choice("read", "missing_or_unreadable"),
                            "sha256": nullable(lambda value: isinstance(value, str) and
                                               bool(re.fullmatch(r"[a-f0-9]{64}", value)))}
                      for path in MANIFESTS},
        "manifest_comparison": nullable({
            "root": mapping(declaration), "service": mapping(declaration),
            "locked": mapping(version), "lock_root": mapping(declaration),
            "root_version": version, "lock_root_version": version,
            "python": text, "lock_python": text, "resolution_markers": [text]}),
        "packages": mapping(package),
        "rdkit": {"distributions": [distribution], "providers": [name],
                  "duplicate_provider_risk": boolean,
                  "module_origin": {"status": choice("filesystem_candidate", "not_found", "unknown"),
                                    "origin": nullable(text), "limitation": text}},
        "dependency_consistency": {
            "status": choice("passed", "failed", "incomplete"), "scope": text,
            "errors": [text], "evidence_errors": [text], "profile_differences": [text],
            "unverified": [text]},
        "scientific_native_validation": {
            "status": choice("not_run"), "scientific_equivalence": choice("unverified"),
            "reason": text}}

    def inspect(value, rule, path):
        if isinstance(rule, dict):
            if not isinstance(value, dict):
                errors.append(f"{path}: expected object")
                return
            for key, child in rule.items():
                child_path = f"{path}.{key}" if path else key
                if key not in value:
                    errors.append(f"{child_path}: missing required field")
                else:
                    inspect(value[key], child, child_path)
        elif isinstance(rule, list):
            if not isinstance(value, list):
                errors.append(f"{path}: expected array")
            else:
                for index, item in enumerate(value):
                    inspect(item, rule[0], f"{path}[{index}]")
        elif isinstance(rule, tuple):
            kind, child = rule
            if kind == "nullable":
                if value is not None:
                    inspect(value, child, path)
            elif not isinstance(value, dict):
                errors.append(f"{path}: expected object")
            else:
                for key, item in value.items():
                    if not text(key):
                        errors.append(f"{path}: invalid mapping key {key!r}")
                    inspect(item, child, f"{path}.{key}")
        elif not rule(value):
            errors.append(f"{path}: invalid value {value!r}")

    inspect(report, schema, "")
    if errors:
        return errors
    architecture = report["runtime"]["architecture"]
    if architecture["status"] != "observed" or architecture["machine"].lower() in {
            "unavailable", "unknown", "unverified", "none", "null"}:
        errors.append("runtime.architecture.machine: unavailable/unverified; provenance incomplete")
    for path, entry in report["manifests"].items():
        if entry["status"] != "read" or entry["sha256"] is None:
            errors.append(f"manifests.{path}.sha256: required hash unavailable")
    if not report["manifest_comparison"]:
        errors.append("manifest_comparison: required manifest evidence unavailable")
    if not report["packages"]:
        errors.append("packages: required package records unavailable")
    for index, row in enumerate(report["inventory"]["distributions"]):
        if canonical(row["name"]) != row["canonical_name"]:
            errors.append(f"inventory.distributions[{index}].canonical_name: disagrees with name")
    origin = report["rdkit"]["module_origin"]
    if origin["status"] == "unknown" or (origin["status"] == "filesystem_candidate" and
                                        origin["origin"] is None):
        errors.append("rdkit.module_origin.origin: required origin evidence unavailable")
    return errors


def report_exit(report):
    """Attach field diagnostics and fail closed without repairing invalid data."""
    errors = report_errors(report)
    if not isinstance(report, dict):
        return 2
    report["validation_errors"] = errors
    if errors:
        consistency = report.get("dependency_consistency")
        if isinstance(consistency, dict):
            consistency["status"] = "incomplete"
        return 2
    result = report["dependency_consistency"]
    if result["evidence_errors"] or result["status"] == "incomplete":
        return 2
    if report["inventory"]["status"] != "collected" or report["inventory"]["errors"]:
        return 2
    return 1 if result["errors"] or result["status"] == "failed" or report["rdkit"]["duplicate_provider_risk"] else 0


class SelfTests(unittest.TestCase):
    def setUp(self):
        self.blobs = dict(zip(MANIFESTS, [
            b'[project]\nname="example"\nversion="1.0"\nrequires-python=">=3.11"\ndependencies=["numpy>=1"]\n',
            b'version=1\nrequires-python=">=3.11"\n[[package]]\nname="numpy"\nversion="1.26.4"\nsource={registry="example"}\n[[package]]\nname="example"\nversion="1.0"\nsource={virtual="."}\n[package.metadata]\nrequires-dist=[{name="numpy",specifier=">=1"}]\n',
            b'numpy==1.26.4\n']))
        self.inventory = {"status": "collected", "errors": [], "namespace_providers": {"numpy": ["numpy"]},
                          "distributions": [{"name": "numpy", "canonical_name": "numpy", "version": "1.26.4", "location": "example"}]}
        self.inventory.update({"scope": "in-memory fixture", "limitations": "fixture metadata only"})
        self.origin = {"status": "not_found", "origin": None, "limitation": "test"}

    def report(self):
        with patch.object(platform, "machine", return_value="x86_64"):
            runtime = runtime_info()
        return build_report(self.blobs, self.inventory, runtime, self.origin,
                            monitored={"numpy": "numpy"}, test_required=set())

    def test_clean_inventory(self):
        report = self.report()
        self.assertEqual(report_exit(report), 0)
        self.assertEqual(report["scientific_native_validation"]["scientific_equivalence"], "unverified")

    def test_missing_package(self):
        self.inventory["distributions"] = []
        self.assertEqual(report_exit(self.report()), 1)

    def test_version_mismatch(self):
        self.inventory["distributions"][0]["version"] = "2.0"
        self.assertEqual(report_exit(self.report()), 1)

    def test_duplicate_provider(self):
        for name in ("rdkit", "rdkit-pypi"):
            self.inventory["distributions"].append({"name": name, "canonical_name": name, "version": "1.0", "location": "example"})
        self.origin["status"] = "filesystem_candidate"
        self.origin["origin"] = "example/rdkit/__init__.py"
        report = self.report()
        self.assertTrue(report["rdkit"]["duplicate_provider_risk"])
        self.assertEqual(report_exit(report), 1)

    def test_malformed_metadata(self):
        class BrokenDistribution:
            @property
            def metadata(self):
                raise ValueError("malformed fixture metadata")
        with patch.object(metadata, "distributions", return_value=[BrokenDistribution()]), patch.object(metadata, "packages_distributions", return_value={}):
            self.inventory = collect_inventory()
        self.assertEqual(report_exit(self.report()), 2)

    def test_missing_manifest(self):
        del self.blobs[MANIFESTS[1]]
        self.assertEqual(report_exit(self.report()), 2)

    def test_incomplete_report(self):
        original = self.report()
        for key in original:
            if key == "schema_version":
                continue
            with self.subTest(section=key):
                report = copy.deepcopy(original)
                del report[key]
                self.assertEqual(report_exit(report), 2)

    def test_empty_required_field(self):
        report = self.report()
        report["runtime"]["executable"] = ""
        self.assertEqual(report_exit(report), 2)

    def test_incomplete_nested_fields(self):
        paths = [
            ("runtime", "executable"),
            ("runtime", "abi", "soabi"),
            ("runtime", "architecture", "pointer_bits"),
            ("manifests", MANIFESTS[0], "sha256"),
            ("inventory", "distributions", 0, "version"),
            ("dependency_consistency", "evidence_errors"),
            ("rdkit", "module_origin", "origin"),
            ("scientific_native_validation", "scientific_equivalence"),
        ]
        for path in paths:
            with self.subTest(path=path):
                report = copy.deepcopy(self.report())
                parent = report
                for key in path[:-1]:
                    parent = parent[key]
                del parent[path[-1]]
                self.assertEqual(report_exit(report), 2)
                expected = ".".join(str(key) for key in path).replace(".0.", "[0].")
                self.assertIn(expected + ": missing required field", report["validation_errors"])

    def test_invalid_nested_fields(self):
        cases = [
            (("runtime", "abi"), []),
            (("runtime", "architecture", "pointer_bits"), True),
            (("runtime", "architecture", "machine"), ""),
            (("manifests", MANIFESTS[0], "sha256"), 42),
            (("inventory", "distributions", 0, "version"), "invalid-version"),
            (("inventory", "namespace_providers", "numpy"), "numpy"),
            (("dependency_consistency", "errors"), {}),
            (("rdkit", "duplicate_provider_risk"), "false"),
            (("rdkit", "module_origin", "origin"), []),
            (("scientific_native_validation", "status"), "verified"),
        ]
        for path, value in cases:
            with self.subTest(path=path):
                report = copy.deepcopy(self.report())
                parent = report
                for key in path[:-1]:
                    parent = parent[key]
                parent[path[-1]] = value
                self.assertEqual(report_exit(report), 2)
                expected = ".".join(str(key) for key in path).replace(".0.", "[0].")
                self.assertTrue(any(error.startswith(expected + ":")
                                    for error in report["validation_errors"]))

    def test_unavailable_architecture(self):
        for machine in ("", "  ", None, "unknown"):
            with self.subTest(machine=machine), patch.object(platform, "machine", return_value=machine):
                runtime = runtime_info()
                self.assertEqual(runtime["architecture"]["machine"], "unavailable")
                self.assertEqual(runtime["architecture"]["status"], "unavailable")
                report = self.report()
                report["runtime"] = runtime
                self.assertEqual(report_exit(report), 2)
                self.assertEqual(report["inventory"]["status"], "collected")
                self.assertEqual(report["dependency_consistency"]["status"], "incomplete")
                self.assertEqual(report["scientific_native_validation"]["scientific_equivalence"], "unverified")
                self.assertIn("runtime.architecture.machine: unavailable/unverified; provenance incomplete",
                              report["validation_errors"])

    def test_malformed_manifest(self):
        self.blobs[MANIFESTS[0]] = b"[project"
        self.assertEqual(report_exit(self.report()), 2)

    def test_unsupported_constraint(self):
        self.blobs[MANIFESTS[2]] = b'numpy>=1; python_version>="3.11"'
        self.assertEqual(report_exit(self.report()), 2)

    def test_unsupported_installed_version_comparison(self):
        self.inventory["distributions"][0]["version"] = "1.26.4+local"
        self.assertEqual(report_exit(self.report()), 2)

    def test_extras_discrepancy(self):
        self.blobs[MANIFESTS[2]] = b'numpy[example]==1.26.4'
        self.assertEqual(report_exit(self.report()), 1)

    def test_service_lock_mismatch(self):
        self.blobs[MANIFESTS[2]] = b'numpy==2.0'
        self.assertEqual(report_exit(self.report()), 1)

    def test_release_comparison(self):
        self.assertTrue(satisfies("1.0.0", "==1,>=1.0,<2"))
        self.assertFalse(satisfies("2.0", "<2"))
        with self.assertRaises(ValueError):
            requirement("numpy>3,~=4")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--inventory", action="store_true", help="Print read-only JSON evidence; discrepancies still fail.")
    mode.add_argument("--self-test", action="store_true", help="Run in-memory standard-library self-tests only.")
    parser.add_argument("--repo-root", type=Path, default=Path(__file__).resolve().parents[2])
    args = parser.parse_args()
    if args.self_test:
        result = unittest.TextTestRunner(verbosity=2).run(unittest.defaultTestLoader.loadTestsFromTestCase(SelfTests))
        return 0 if result.wasSuccessful() else 1
    blobs, read_errors = {}, []
    for relative in MANIFESTS:
        try:
            blobs[relative] = (args.repo_root / relative).read_bytes()
        except OSError as exc:
            read_errors.append(f"{relative}: {exc}")
    report = build_report(blobs, collect_inventory(), runtime_info(), rdkit_origin())
    report["dependency_consistency"]["evidence_errors"].extend(read_errors)
    code = report_exit(report)
    report["exit_code"] = code
    report["report_integrity"] = "incomplete_evidence" if code == 2 else "complete"
    print(json.dumps(report, indent=2, sort_keys=True))
    return code


if __name__ == "__main__":
    sys.exit(main())
