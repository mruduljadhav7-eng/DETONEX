"""
Tests for the schema-version helpers added to main.py (task #142).

_lookup_create_date() is tested with real temp dirs (no builtins.open patching).
_read_revision_info() is tested via mocking the SQLAlchemy engine only.
health() is tested by mutating the module-level _db_schema_info cache.
"""

import os
import sys
import textwrap
import tempfile
import unittest
from unittest.mock import MagicMock, patch

_SERVICE_ROOT = os.path.normpath(os.path.join(os.path.dirname(__file__), ".."))
if _SERVICE_ROOT not in sys.path:
    sys.path.insert(0, _SERVICE_ROOT)

from app.main import _lookup_create_date, _read_revision_info, health  # noqa: E402
import app.main as _main_mod  # noqa: E402


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _write_migration(directory: str, filename: str, revision: str, create_date: str) -> None:
    content = textwrap.dedent(f'''\
        """Migration title

        Revision ID: {revision}
        Revises:
        Create Date: {create_date}
        """
        revision: str = "{revision}"
        down_revision = None
    ''')
    with open(os.path.join(directory, filename), "w") as fh:
        fh.write(content)


# ---------------------------------------------------------------------------
# _lookup_create_date
# ---------------------------------------------------------------------------

class TestLookupCreateDate(unittest.TestCase):

    def test_finds_matching_revision(self):
        with tempfile.TemporaryDirectory() as tmp:
            _write_migration(tmp, "001_init.py", "001", "2026-04-30")
            _write_migration(tmp, "002_add_col.py", "002", "2026-05-01")
            result = _lookup_create_date("002", versions_dir=tmp)
        self.assertEqual(result, "2026-05-01")

    def test_returns_none_for_unknown_revision(self):
        with tempfile.TemporaryDirectory() as tmp:
            _write_migration(tmp, "001_init.py", "001", "2026-04-30")
            result = _lookup_create_date("999", versions_dir=tmp)
        self.assertIsNone(result)

    def test_skips_dunder_py_files(self):
        with tempfile.TemporaryDirectory() as tmp:
            # Write __init__.py — should be skipped
            with open(os.path.join(tmp, "__init__.py"), "w") as fh:
                fh.write('revision: str = "001"\n# Create Date: 2026-01-01\n')
            _write_migration(tmp, "001_init.py", "001", "2026-04-30")
            result = _lookup_create_date("001", versions_dir=tmp)
        self.assertEqual(result, "2026-04-30")

    def test_missing_create_date_returns_none(self):
        with tempfile.TemporaryDirectory() as tmp:
            # File exists and matches revision but has no Create Date line
            with open(os.path.join(tmp, "001_init.py"), "w") as fh:
                fh.write('revision: str = "001"\ndown_revision = None\n')
            result = _lookup_create_date("001", versions_dir=tmp)
        self.assertIsNone(result)

    def test_nonexistent_versions_dir_returns_none(self):
        result = _lookup_create_date("001", versions_dir="/nonexistent/path/xyz")
        self.assertIsNone(result)

    def test_real_migration_004(self):
        """Smoke-test against the actual migration files shipped with the service."""
        real_versions = os.path.join(_SERVICE_ROOT, "migrations", "versions")
        result = _lookup_create_date("004", versions_dir=real_versions)
        # Should find a date string (YYYY-MM-DD or similar)
        self.assertIsNotNone(result)
        self.assertRegex(result, r"\d{4}-\d{2}-\d{2}")


# ---------------------------------------------------------------------------
# _read_revision_info
# ---------------------------------------------------------------------------

class TestReadRevisionInfo(unittest.TestCase):

    def test_no_database_url_returns_none_values(self):
        env = {k: v for k, v in os.environ.items() if k != "DATABASE_URL"}
        with patch.dict(os.environ, env, clear=True):
            result = _read_revision_info()
        self.assertIsNone(result["revision"])
        self.assertIsNone(result["migration_created_at"])
        self.assertNotIn("error", result)

    def _make_mock_engine(self, version_num):
        """Build a minimal mock engine whose connect().__enter__ returns a conn."""
        mock_row = MagicMock()
        mock_row.__getitem__ = MagicMock(side_effect=lambda i: version_num)

        mock_result = MagicMock()
        mock_result.fetchone.return_value = mock_row if version_num is not None else None

        mock_conn = MagicMock()
        mock_conn.__enter__ = lambda s: s
        mock_conn.__exit__ = MagicMock(return_value=False)
        mock_conn.execute.return_value = mock_result

        mock_engine = MagicMock()
        mock_engine.connect.return_value = mock_conn
        return mock_engine

    def test_returns_revision_and_date_on_success(self):
        mock_engine = self._make_mock_engine("004")
        with patch.dict(os.environ, {"DATABASE_URL": "postgresql://fake/db"}), \
             patch("app.main.create_engine", return_value=mock_engine), \
             patch("app.main._lookup_create_date", return_value="2026-05-02"):
            result = _read_revision_info()
        self.assertEqual(result["revision"], "004")
        self.assertEqual(result["migration_created_at"], "2026-05-02")
        self.assertNotIn("error", result)

    def test_no_alembic_version_row_returns_none_revision(self):
        mock_engine = self._make_mock_engine(None)
        with patch.dict(os.environ, {"DATABASE_URL": "postgresql://fake/db"}), \
             patch("app.main.create_engine", return_value=mock_engine):
            result = _read_revision_info()
        self.assertIsNone(result["revision"])
        self.assertIsNone(result["migration_created_at"])
        self.assertNotIn("error", result)

    def test_db_error_returns_generic_error_key(self):
        with patch.dict(os.environ, {"DATABASE_URL": "postgresql://bad/db"}), \
             patch("app.main.create_engine", side_effect=Exception("conn refused")):
            result = _read_revision_info()
        self.assertIsNone(result["revision"])
        self.assertIn("error", result)
        # Raw exception text must NOT be exposed — only a sanitized string.
        self.assertNotIn("conn refused", result["error"])
        self.assertEqual(result["error"], "database unavailable")


# ---------------------------------------------------------------------------
# health() response shape
# ---------------------------------------------------------------------------

class TestHealthResponseShape(unittest.TestCase):

    def setUp(self):
        self._original = dict(_main_mod._db_schema_info)

    def tearDown(self):
        _main_mod._db_schema_info.clear()
        _main_mod._db_schema_info.update(self._original)

    def test_db_schema_present_with_revision_and_date(self):
        _main_mod._db_schema_info.update({
            "revision": "004",
            "migration_created_at": "2026-05-02",
        })
        resp = health()
        self.assertEqual(resp["status"], "ok")
        self.assertIn("db_schema", resp)
        self.assertEqual(resp["db_schema"]["revision"], "004")
        self.assertEqual(resp["db_schema"]["migration_created_at"], "2026-05-02")
        self.assertNotIn("error", resp["db_schema"])

    def test_error_key_propagated(self):
        _main_mod._db_schema_info.update({
            "revision": None,
            "migration_created_at": None,
            "error": "conn refused",
        })
        resp = health()
        self.assertIn("error", resp["db_schema"])
        self.assertEqual(resp["db_schema"]["error"], "conn refused")

    def test_empty_cache_returns_none_values(self):
        _main_mod._db_schema_info.clear()
        resp = health()
        self.assertIsNone(resp["db_schema"]["revision"])
        self.assertIsNone(resp["db_schema"]["migration_created_at"])


if __name__ == "__main__":
    unittest.main()
