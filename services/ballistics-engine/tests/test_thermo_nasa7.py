"""Structural preservation tests, not thermochemical accuracy evidence.

Read the pinned pre-refactor source from Git. Only its literal data and single-
species entropy helper are executed; neither legacy service is imported.
Run with python -B -m unittest discover -s tests -p test_thermo_nasa7.py -v.
"""
from __future__ import annotations

import ast
import importlib
from pathlib import Path
import subprocess
import sys
import unittest
from unittest.mock import patch


ROOT = Path(__file__).resolve().parents[3]
SERVICE = ROOT / "services/ballistics-engine"
BASELINE = "5e4d60b9565586dd586ed0cf8aee8286d890b572"
PREFIX = "services/ballistics-engine/app/services/"
MOVED = ("_R_JMK", "_SPECIES_S0", "_SPECIES_CP", "_nasa7_s0_J_mol_K")


def baseline_source(filename):
    return subprocess.check_output(
        ["git", "show", f"{BASELINE}:{PREFIX}{filename}"], cwd=ROOT
    ).decode("utf-8").replace("\r\n", "\n")


def definition(source, name):
    matches = []
    for node in ast.parse(source).body:
        names = []
        if isinstance(node, (ast.FunctionDef, ast.ClassDef)):
            names = [node.name]
        elif isinstance(node, ast.AnnAssign) and isinstance(node.target, ast.Name):
            names = [node.target.id]
        elif isinstance(node, ast.Assign):
            names = [target.id for target in node.targets if isinstance(target, ast.Name)]
        if name in names:
            matches.append(node)
    if len(matches) != 1:
        raise AssertionError(f"expected one definition of {name}, found {len(matches)}")
    return matches[0]


def source_block(source, name, leading=0):
    node = definition(source, name)
    return "".join(source.splitlines(keepends=True)[node.lineno - 1 - leading:node.end_lineno])


class ThermoNasa7Tests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.old_bkw = baseline_source("bkw_eos.py")
        cls.old_entropy = baseline_source("detonation.py")
        cls.new_bkw = (SERVICE / "app/services/bkw_eos.py").read_text(encoding="utf-8")
        cls.new_entropy = (SERVICE / "app/services/detonation.py").read_text(encoding="utf-8")
        cls.neutral_source = (SERVICE / "app/services/thermo_nasa7.py").read_text(encoding="utf-8")
        sys.path.insert(0, str(SERVICE))
        try:
            cls.neutral = importlib.import_module("app.services.thermo_nasa7")
        finally:
            sys.path.pop(0)

        # Test-only AST selection avoids database/cache initialization. The actual
        # original helper body comes from Git, never a copied equation in this test.
        nodes = [ast.ImportFrom(module="__future__", names=[ast.alias(name="annotations")], level=0)]
        nodes.append(definition(cls.old_bkw, "_NASA7"))
        nodes.extend(ast.parse("_BKW_NASA7 = _NASA7").body)
        nodes.extend(definition(cls.old_entropy, name) for name in MOVED)
        module = ast.fix_missing_locations(ast.Module(body=nodes, type_ignores=[]))
        cls.original = {}
        exec(compile(module, "<pinned-baseline-entropy-only>", "exec"), cls.original)

    def test_relocated_definitions_are_verbatim(self):
        for name in ("_NASA7", *MOVED):
            with self.subTest(symbol=name):
                before = self.old_bkw if name == "_NASA7" else self.old_entropy
                self.assertEqual(source_block(before, name), source_block(self.neutral_source, name))
                self.assertEqual(
                    ast.dump(definition(before, name)),
                    ast.dump(definition(self.neutral_source, name)),
                )

    def test_all_species_and_coefficient_order_and_values(self):
        before = ast.literal_eval(definition(self.old_bkw, "_NASA7").value)
        self.assertEqual(list(before), list(self.neutral._NASA7))
        for species in before:
            with self.subTest(species=species):
                self.assertEqual(before[species], self.neutral._NASA7[species])
                for old_tuple, new_tuple in zip(before[species], self.neutral._NASA7[species], strict=True):
                    self.assertEqual(tuple(map(float.hex, old_tuple)), tuple(map(float.hex, new_tuple)))
        self.assertIs(self.neutral._BKW_NASA7, self.neutral._NASA7)

    def test_all_14_n2_coefficients(self):
        before = ast.literal_eval(definition(self.old_bkw, "_NASA7").value)["N2"]
        self.assertEqual([len(part) for part in before], [7, 7])
        for old_tuple, new_tuple in zip(before, self.neutral._NASA7["N2"], strict=True):
            self.assertEqual(tuple(map(float.hex, old_tuple)), tuple(map(float.hex, new_tuple)))

    def test_constants_and_fallback_dictionaries(self):
        self.assertEqual(self.neutral._R_JMK, 8.314)
        self.assertEqual(ast.literal_eval(definition(self.new_bkw, "R_GAS").value), 8.31446)
        self.assertEqual(source_block(self.old_bkw, "R_GAS"), source_block(self.new_bkw, "R_GAS"))
        for name in ("_SPECIES_S0", "_SPECIES_CP"):
            self.assertEqual(ast.literal_eval(definition(self.old_entropy, name).value), getattr(self.neutral, name))

    def test_bkw_changes_are_only_table_relocation_and_import(self):
        expected = self.old_bkw.replace(source_block(self.old_bkw, "_NASA7", 3), "", 1)
        expected = expected.replace("import numpy as _np\n", "import numpy as _np\n\nfrom app.services.thermo_nasa7 import _NASA7\n", 1)
        self.assertEqual(self.new_bkw, expected)

    def test_detonation_changes_are_only_relocation_and_import(self):
        expected = self.old_entropy
        for name in MOVED:
            expected = expected.replace(source_block(self.old_entropy, name, 2 if name == "_SPECIES_S0" else 0), "", 1)
        expected = expected.replace(
            "from typing import Any\n",
            "from typing import Any\n\nfrom app.services.thermo_nasa7 import (\n"
            "    _R_JMK,\n    _SPECIES_S0,\n    _SPECIES_CP,\n    _nasa7_s0_J_mol_K,\n)\n", 1,
        )
        self.assertEqual(self.new_entropy, expected)
        for name in ("_compute_entropy_kJ_kg_K", "compute_cj"):
            self.assertEqual(source_block(self.old_entropy, name), source_block(self.new_entropy, name))
        imports = [node for node in ast.parse(self.new_entropy).body if isinstance(node, ast.ImportFrom)]
        self.assertTrue(any(node.module == "app.services.bkw_eos" and any(
            alias.name == "_NASA7" and alias.asname == "_BKW_NASA7" for alias in node.names
        ) for node in imports))

    def test_one_executable_source_for_shared_definitions(self):
        for name in ("_NASA7", *MOVED):
            locations = []
            for path in (SERVICE / "app").rglob("*.py"):
                source = path.read_text(encoding="utf-8")
                try:
                    definition(source, name)
                except AssertionError as error:
                    if "found 0" not in str(error):
                        raise
                else:
                    locations.append(path)
            self.assertEqual(locations, [SERVICE / "app/services/thermo_nasa7.py"])

    def test_import_has_only_definitions_and_no_top_level_calls(self):
        for node in ast.parse(self.neutral_source).body:
            if isinstance(node, ast.FunctionDef):
                self.assertEqual(node.name, "_nasa7_s0_J_mol_K")
                self.assertEqual(node.decorator_list, [])
                self.assertEqual(node.args.defaults, [])
                continue
            self.assertIsInstance(node, (ast.Expr, ast.ImportFrom, ast.Assign, ast.AnnAssign))
            self.assertFalse(any(isinstance(child, ast.Call) for child in ast.walk(node)))
            if isinstance(node, ast.ImportFrom):
                self.assertEqual(node.module, "__future__")

    def test_fresh_process_import_is_isolated(self):
        code = r'''
import importlib, pathlib, sys
root = pathlib.Path(sys.argv[1]).resolve()
sys.path.insert(0, str(root))
forbidden = ("numpy", "fastapi", "sqlalchemy", "sqlite3", "app.services.bkw_eos", "app.services.detonation")
def audit(event, args):
    if event == "import" and any(args[0] == name or args[0].startswith(name + ".") for name in forbidden):
        raise AssertionError("forbidden import: " + args[0])
    if event == "open":
        path = pathlib.Path(args[0])
        if path.suffix not in (".py", ".pyc") or args[2] & 3:
            raise AssertionError("unexpected file access: " + str(path))
    if event.startswith(("socket.", "subprocess.", "os.system")):
        raise AssertionError("unexpected external activity: " + event)
def profile(frame, event, arg):
    if event == "call" and frame.f_code.co_name != "<module>":
        filename = pathlib.Path(frame.f_code.co_filename)
        if filename.is_relative_to(root / "app"):
            raise AssertionError("application function ran during import: " + frame.f_code.co_name)
sys.addaudithook(audit)
sys.setprofile(profile)
module = importlib.import_module("app.services.thermo_nasa7")
sys.setprofile(None)
assert not any(name == prefix or name.startswith(prefix + ".") for name in sys.modules for prefix in forbidden)
assert {name for name in sys.modules if name == "app" or name.startswith("app.")} == {"app", "app.services", "app.services.thermo_nasa7"}
assert module._NASA7 is module._BKW_NASA7
'''
        result = subprocess.run([sys.executable, "-I", "-B", "-S", "-c", code, str(SERVICE)], capture_output=True, text=True)
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stdout, "")

    def test_strict_1000k_branch_selection(self):
        class Selected(Exception):
            pass

        class TupleSentinel:
            def __init__(self, label):
                self.label = label

            def __iter__(self):
                raise Selected(self.label)

        table = {"N2": (TupleSentinel("high"), TupleSentinel("low"))}
        with patch.object(self.neutral, "_BKW_NASA7", table):
            for temperature, expected in ((999.0, "low"), (1000.0, "low"), (1001.0, "high")):
                with self.subTest(temperature=temperature), self.assertRaisesRegex(Selected, "^" + expected + "$"):
                    self.neutral._nasa7_s0_J_mol_K("N2", temperature)

    def assert_equivalent(self, species, temperatures):
        for temperature in temperatures:
            with self.subTest(species=species, temperature=temperature):
                before = self.original["_nasa7_s0_J_mol_K"](species, temperature)
                after = self.neutral._nasa7_s0_J_mol_K(species, temperature)
                self.assertEqual(after.hex(), before.hex())

    def test_benign_equivalence_n2_below_breakpoint(self):
        self.assert_equivalent("N2", (200.0, 300.0, 999.0))

    def test_benign_equivalence_n2_at_breakpoint(self):
        self.assert_equivalent("N2", (1000.0,))

    def test_benign_equivalence_n2_above_breakpoint(self):
        self.assert_equivalent("N2", (1001.0, 1200.0))

    def test_benign_equivalence_existing_fallback(self):
        self.assertNotIn("NO2", self.neutral._NASA7)
        self.assertIn("NO2", self.neutral._SPECIES_S0)
        self.assertIn("NO2", self.neutral._SPECIES_CP)
        self.assert_equivalent("NO2", (200.0, 298.15, 400.0))

    def test_benign_equivalence_unknown_fallback(self):
        species = "unknown-test-species"
        for table in (self.neutral._NASA7, self.neutral._SPECIES_S0, self.neutral._SPECIES_CP):
            self.assertNotIn(species, table)
        self.assert_equivalent(species, (200.0, 298.15, 400.0))


if __name__ == "__main__":
    unittest.main()
