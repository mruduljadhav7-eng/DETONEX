"""
migrate_to_sqlite.py — Export data from PostgreSQL and import into SQLite
for the Detonex desktop offline build.

Usage:
    python migrate_to_sqlite.py \
        --source "postgresql://user:pass@host/db" \
        --dest   "sqlite:///path/to/detonex.db"

Tables migrated:
    regression_laws, calibration_data_points, component_library

Requires:
    pip install sqlalchemy psycopg[binary] aiosqlite
"""

import argparse
import sys

from sqlalchemy import create_engine, text


TABLES = [
    "regression_laws",
    "calibration_data_points",
    "component_library",
]


def migrate(source_url: str, dest_url: str) -> None:
    print(f"[migrate] Source: {source_url[:30]}…")
    print(f"[migrate] Dest:   {dest_url}")

    src_engine = create_engine(source_url)
    dst_engine = create_engine(dest_url)

    # Initialise destination schema
    from desktop_init import init_sqlite_schema  # type: ignore
    init_sqlite_schema(dst_engine)

    with src_engine.connect() as src_conn, dst_engine.connect() as dst_conn:
        for table in TABLES:
            rows = src_conn.execute(text(f"SELECT * FROM {table}")).mappings().all()
            if not rows:
                print(f"  {table}: 0 rows — skipped")
                continue

            cols = list(rows[0].keys())
            placeholders = ", ".join(f":{c}" for c in cols)
            col_list = ", ".join(cols)
            insert_sql = text(
                f"INSERT OR REPLACE INTO {table} ({col_list}) VALUES ({placeholders})"
            )

            dst_conn.execute(insert_sql, [dict(r) for r in rows])
            dst_conn.commit()
            print(f"  {table}: {len(rows)} rows migrated")

    print("[migrate] Done.")


def main() -> None:
    parser = argparse.ArgumentParser(description="Migrate ballistics data to SQLite")
    parser.add_argument(
        "--source",
        required=True,
        help="Source database URL (PostgreSQL)",
    )
    parser.add_argument(
        "--dest",
        required=True,
        help="Destination SQLite file URL (sqlite:///path/to/file.db)",
    )
    args = parser.parse_args()

    if not args.source.startswith("postgresql"):
        print("ERROR: --source must be a postgresql:// URL", file=sys.stderr)
        sys.exit(1)
    if not args.dest.startswith("sqlite"):
        print("ERROR: --dest must be a sqlite:/// URL", file=sys.stderr)
        sys.exit(1)

    migrate(args.source, args.dest)


if __name__ == "__main__":
    main()
