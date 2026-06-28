"""
desktop_init.py — SQLite schema initialisation for the Detonex desktop build.

When the engine is packaged with PyInstaller and shipped in the desktop app,
it connects to a local SQLite file instead of PostgreSQL.  Alembic migrations
target PostgreSQL-specific DDL (e.g. SERIAL, ON CONFLICT) that is not
compatible with SQLite out of the box, so this module bootstraps the tables
directly using SQLAlchemy Core, which generates valid SQLite DDL.

Usage (called automatically from app/main.py when DATABASE_URL starts with
"sqlite://"):

    from desktop_init import init_sqlite_schema
    init_sqlite_schema(engine)
"""

from sqlalchemy import (
    Column,
    Integer,
    Float,
    String,
    Text,
    Boolean,
    DateTime,
    ForeignKey,
    UniqueConstraint,
    MetaData,
    Table,
    func,
    create_engine,
    inspect,
)
from sqlalchemy.engine import Engine

metadata = MetaData()

# ── regression_laws ────────────────────────────────────────────────────────────
regression_laws = Table(
    "regression_laws",
    metadata,
    Column("id",              Integer,  primary_key=True, autoincrement=True),
    Column("name",            String(120), nullable=False, unique=True),
    Column("propellant_type", String(80),  nullable=False),
    Column("a_coeff",         Float,  nullable=False),
    Column("n_exponent",      Float,  nullable=False),
    Column("pressure_min_MPa", Float, nullable=False, default=0.0),
    Column("pressure_max_MPa", Float, nullable=False, default=500.0),
    Column("r_squared",       Float,  nullable=True),
    Column("notes",           Text,   nullable=True),
    Column("created_at",      DateTime(timezone=True), server_default=func.now()),
)

# ── calibration_data_points ────────────────────────────────────────────────────
calibration_data_points = Table(
    "calibration_data_points",
    metadata,
    Column("id",                Integer, primary_key=True, autoincrement=True),
    Column("regression_law_id", Integer, ForeignKey("regression_laws.id", ondelete="CASCADE"), nullable=False),
    Column("pressure_MPa",      Float,   nullable=False),
    Column("burn_rate_mm_s",    Float,   nullable=False),
    Column("temperature_K",     Float,   nullable=True),
    Column("source",            String(120), nullable=True),
)

# ── component_library ──────────────────────────────────────────────────────────
component_library = Table(
    "component_library",
    metadata,
    Column("id",              Integer,  primary_key=True, autoincrement=True),
    Column("name",            String(120), nullable=False, unique=True),
    Column("category",        String(60),  nullable=False),
    Column("density_kg_m3",   Float,  nullable=True),
    Column("heat_of_formation_kJ_mol", Float, nullable=True),
    Column("oxygen_balance",  Float,  nullable=True),
    Column("nitrogen_content", Float, nullable=True),
    Column("is_active",       Boolean, nullable=False, default=True),
    Column("notes",           Text,   nullable=True),
    Column("created_at",      DateTime(timezone=True), server_default=func.now()),
)

# ── ballistic_experiments ──────────────────────────────────────────────────────
ballistic_experiments = Table(
    "ballistic_experiments",
    metadata,
    Column("id",              Integer,  primary_key=True, autoincrement=True),
    Column("name",            String(120), nullable=False),
    Column("description",     Text,   nullable=True),
    Column("formulation_json", Text,  nullable=False),
    Column("results_json",    Text,   nullable=True),
    Column("created_at",      DateTime(timezone=True), server_default=func.now()),
)


def init_sqlite_schema(engine: Engine) -> None:
    """Create all tables if they don't exist. Safe to call on every startup."""
    insp = inspect(engine)
    existing = set(insp.get_table_names())
    tables_to_create = [t for t in metadata.sorted_tables if t.name not in existing]
    if tables_to_create:
        metadata.create_all(engine, tables=tables_to_create)
        print(f"[desktop_init] Created {len(tables_to_create)} SQLite table(s).")
    else:
        print("[desktop_init] Schema already initialised.")
