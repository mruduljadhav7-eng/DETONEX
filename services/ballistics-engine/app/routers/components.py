"""
Component library REST endpoints.

GET    /api/ballistics/components           — search / list (built-in + custom)
GET    /api/ballistics/components/{id}      — full detail for one built-in component
POST   /api/ballistics/components/custom    — create a custom ingredient
DELETE /api/ballistics/components/custom/{id} — delete a custom ingredient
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

@router.get("/components", summary="Search component library (built-in + custom)")
def list_components(
    q: str = Query("", description="Free-text search across name, formula, aliases"),
    role: str | None = Query(None, description="Filter by role_primary (e.g. oxidiser, fuel, binder)"),
    category: str | None = Query(None, description="Filter by category label"),
    limit: int = Query(50, ge=1, le=1000),
    db: Session = Depends(_get_session),
) -> dict[str, Any]:
    from app.services.component_db import search_components, count_components
    from app.services.custom_ingredients import (
        list_custom_ingredients,
        count_custom_ingredients,
    )

    builtin_total = count_components(db, query=q, role=role, category=category)
    builtin_items = search_components(db, query=q, role=role, category=category, limit=limit)

    custom_items = list_custom_ingredients(db, query=q, limit=limit)
    if role:
        custom_items = [c for c in custom_items if c["role_primary"] == role]
    if category:
        custom_items = [c for c in custom_items if (c.get("category") or "").lower() == category.lower()]

    custom_total = count_custom_ingredients(db)
    all_items = builtin_items + custom_items

    return {
        "total": builtin_total + custom_total,
        "count": len(all_items),
        "items": all_items,
    }


@router.get("/components/{component_id}", summary="Get one built-in component by ID")
def get_component(
    component_id: int,
    db: Session = Depends(_get_session),
) -> dict[str, Any]:
    from app.services.component_db import get_component as _get
    result = _get(db, component_id)
    if result is None:
        raise HTTPException(status_code=404, detail=f"Component {component_id} not found")
    return result


@router.post("/components/custom", summary="Create a custom ingredient", status_code=201)
def create_custom_ingredient(
    body: dict[str, Any],
    db: Session = Depends(_get_session),
) -> dict[str, Any]:
    from app.services.custom_ingredients import create_custom_ingredient as _create
    try:
        return _create(db, body)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@router.delete(
    "/components/custom/{ingredient_id}",
    summary="Delete a custom ingredient",
    status_code=200,
)
def delete_custom_ingredient(
    ingredient_id: int,
    db: Session = Depends(_get_session),
) -> dict[str, Any]:
    from app.services.custom_ingredients import delete_custom_ingredient as _delete
    deleted = _delete(db, ingredient_id)
    if not deleted:
        raise HTTPException(status_code=404, detail=f"Custom ingredient {ingredient_id} not found")
    return {"deleted": True, "id": ingredient_id}
