"""
MJ Labs Ballistics Engine — FastAPI microservice.

Provides physics-grounded ballistics evaluation endpoints:
  GET  /health
  POST /api/ballistics/fit-regression
  POST /api/ballistics/evaluate
"""

import logging
import os
import re
from contextlib import asynccontextmanager

from alembic import command
from alembic.config import Config
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import create_engine, text as sa_text

from app.routers.ballistics import router as ballistics_router
from app.routers.components import router as components_router
from app.routers.reactions import router as reactions_router
from app.routers.reactants import router as reactants_router

logger = logging.getLogger(__name__)

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)

# Populated at startup; served verbatim by /health.
_db_schema_info: dict = {}


def _read_revision_info() -> dict:
    """Query alembic_version and look up the matching migration Create Date.

    Returns a dict with keys: revision, migration_created_at, error (optional).
    Designed to be called once at startup — not on every request.
    """
    db_url = os.environ.get("DATABASE_URL", "")
    if not db_url:
        return {"revision": None, "migration_created_at": None}

    revision: str | None = None
    try:
        engine = create_engine(db_url, pool_pre_ping=False)
        with engine.connect() as conn:
            row = conn.execute(
                sa_text("SELECT version_num FROM alembic_version LIMIT 1")
            ).fetchone()
            revision = row[0] if row else None
        engine.dispose()
    except Exception as exc:
        # Log full details (may include connection string) only to the server log.
        # Return only a generic string so internal DB config is never exposed publicly.
        logger.warning("Could not read alembic_version: %s", exc)
        return {"revision": None, "migration_created_at": None, "error": "database unavailable"}

    create_date: str | None = None
    if revision is not None:
        create_date = _lookup_create_date(revision)

    return {"revision": revision, "migration_created_at": create_date}


def _lookup_create_date(revision: str, versions_dir: str | None = None) -> str | None:
    """Scan the migrations/versions directory for the matching file and parse its
    'Create Date' header from the module docstring.

    The optional *versions_dir* argument is used only in tests; production code
    always relies on the default (derived from __file__).
    """
    if versions_dir is None:
        service_dir = os.path.normpath(os.path.join(os.path.dirname(__file__), ".."))
        versions_dir = os.path.join(service_dir, "migrations", "versions")
    try:
        filenames = os.listdir(versions_dir)
    except OSError:
        return None

    for fname in sorted(filenames):
        if not fname.endswith(".py") or fname.startswith("__"):
            continue
        fpath = os.path.join(versions_dir, fname)
        try:
            with open(fpath, encoding="utf-8") as fh:
                content = fh.read()
        except OSError:
            continue
        # Match  revision: str = "004"  or  revision = "004"  or  revision = '004'
        if re.search(
            r"""revision\s*(?::\s*str)?\s*=\s*['"]""" + re.escape(revision) + r"""['"]""",
            content,
        ):
            m = re.search(r"Create Date:\s*(.+)", content)
            if m:
                return m.group(1).strip()
    return None


_migration_failed: bool = False


def _run_migrations() -> None:
    """Run Alembic migrations to head before accepting requests."""
    service_dir = os.path.normpath(os.path.join(os.path.dirname(__file__), ".."))
    ini_path = os.path.join(service_dir, "alembic.ini")
    alembic_cfg = Config(ini_path)
    alembic_cfg.set_main_option("script_location", os.path.join(service_dir, "migrations"))
    logger.info("Running database migrations…")
    command.upgrade(alembic_cfg, "head")
    logger.info("Database migrations complete.")

    # Cache schema version for the /health endpoint (one-time DB round-trip).
    info = _read_revision_info()
    _db_schema_info.update(info)
    logger.info(
        "Schema version: revision=%s created_at=%s",
        info.get("revision"),
        info.get("migration_created_at"),
    )


def _seed_components() -> None:
    """Seed the component library if empty or below expected count. Runs once after migrations."""
    db_url = os.environ.get("DATABASE_URL", "")
    if not db_url:
        logger.warning("DATABASE_URL not set — skipping component seed.")
        return
    from sqlalchemy.orm import sessionmaker
    import app.models.component_library  # noqa: F401
    engine = create_engine(db_url, pool_pre_ping=True)
    SessionLocal = sessionmaker(bind=engine, autocommit=False, autoflush=False)
    db = SessionLocal()
    try:
        from app.services.component_db import seed_if_empty
        n = seed_if_empty(db)
        if n:
            logger.info("Component library: seeded %d components.", n)
    except Exception as exc:
        logger.error("Component seed failed (non-fatal): %s", exc)
    finally:
        db.close()
        engine.dispose()


def _seed_reactions() -> None:
    """Seed the reactions library if empty or below expected count. Runs once after migrations."""
    db_url = os.environ.get("DATABASE_URL", "")
    if not db_url:
        logger.warning("DATABASE_URL not set — skipping reactions seed.")
        return
    from sqlalchemy.orm import sessionmaker
    import app.models.reactions  # noqa: F401
    engine = create_engine(db_url, pool_pre_ping=True)
    SessionLocal = sessionmaker(bind=engine, autocommit=False, autoflush=False)
    db = SessionLocal()
    try:
        from app.services.reactions_db import seed_reactions_if_needed
        n = seed_reactions_if_needed(db)
        if n:
            logger.info("Reactions library: seeded %d reactions.", n)
    except Exception as exc:
        logger.error("Reactions seed failed (non-fatal): %s", exc)
    finally:
        db.close()
        engine.dispose()


@asynccontextmanager
async def lifespan(app: FastAPI):
    global _migration_failed
    try:
        _run_migrations()
    except Exception as exc:
        _migration_failed = True
        logger.error(
            "Database migration failed — check DATABASE_URL and connectivity. "
            "Original error: %s",
            exc,
        )
        raise
    _seed_components()
    _seed_reactions()
    # Pre-warm the reactant database cache so first request isn't cold
    try:
        from app.routers.reactants import _load_reactants
        n = len(_load_reactants())
        logger.info("Reactant database: pre-loaded %d entries.", n)
    except Exception as exc:
        logger.warning("Reactant database pre-load skipped: %s", exc)
    yield


app = FastAPI(
    title="MJ Labs Ballistics Engine",
    version="1.0.0",
    description=(
        "Physics-grounded propellant ballistics microservice. "
        "Provides RocketCEA thermochemistry (with heuristic fallback), "
        "Vieille regression fitting, 0-D Noble-Abel interior ballistics, "
        "and sensitivity heuristics."
    ),
    docs_url="/docs",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(ballistics_router)
app.include_router(components_router)
app.include_router(reactions_router)
app.include_router(reactants_router)


@app.get("/health")
def health():
    if _migration_failed:
        return {
            "status": "degraded",
            "service": "ballistics-engine",
            "version": "1.0.0",
            "detail": "Database migration failed — check DATABASE_URL and connectivity",
        }
    return {
        "status": "ok",
        "service": "ballistics-engine",
        "version": "1.0.0",
        "db_schema": {
            "revision": _db_schema_info.get("revision"),
            "migration_created_at": _db_schema_info.get("migration_created_at"),
            **({} if "error" not in _db_schema_info else {"error": _db_schema_info["error"]}),
        },
    }


if __name__ == "__main__":
    import uvicorn

    port = int(os.environ.get("PORT", 8001))
    uvicorn.run("app.main:app", host="0.0.0.0", port=port, reload=False)
