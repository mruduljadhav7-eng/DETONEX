"""
Component library REST endpoints.

GET /api/ballistics/components        — search / list components
GET /api/ballistics/components/{id}   — full detail for one component
"""

from __future__ import annotations

import os
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker

router = APIRouter(prefix="/api/ballistics", tags=["components"])


# ── DB session factory ─────────────────────────────────────────────────────────

def _get_engine():
    db_url = os.environ.get("DATABASE_URL", "")
    if not db_url:
        raise RuntimeError("DATABASE_URL not set")
    return create_engine(db_url, pool_pre_ping=True)


_SessionLocal: sessionmaker | None = None


def _get_session() -> Session:
    global _SessionLocal
    if _SessionLocal is None:
        engine = _get_engine()
        _SessionLocal = sessionmaker(bind=engine, autocommit=False, autoflush=False)
    db = _SessionLocal()
    try:
        yield db
    finally:
        db.close()


# ── Endpoints ──────────────────────────────────────────────────────────────────

@router.get("/components", summary="Search component library")
def list_components(
    q: str = Query("", description="Free-text search across name, formula, aliases"),
    role: str | None = Query(None, description="Filter by role_primary (e.g. oxidiser, fuel, binder)"),
    category: str | None = Query(None, description="Filter by category label"),
    limit: int = Query(50, ge=1, le=1000),
    db: Session = Depends(_get_session),
) -> dict[str, Any]:
    from app.services.component_db import search_components, count_components
    total = count_components(db, query=q, role=role, category=category)
    results = search_components(db, query=q, role=role, category=category, limit=limit)
    return {"total": total, "count": len(results), "items": results}


@router.get("/components/{component_id}", summary="Get one component by ID")
def get_component(
    component_id: int,
    db: Session = Depends(_get_session),
) -> dict[str, Any]:
    from app.services.component_db import get_component as _get
    result = _get(db, component_id)
    if result is None:
        raise HTTPException(status_code=404, detail=f"Component {component_id} not found")
    return result
