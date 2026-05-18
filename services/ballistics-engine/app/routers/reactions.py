"""REST endpoints for the propellant reactions library."""

from __future__ import annotations

import os
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker

from app.services.reactions_db import get_reaction, search_reactions, reaction_stats

router = APIRouter(prefix="/api/ballistics", tags=["reactions"])


# ── DB session factory ─────────────────────────────────────────────────────────

_SessionLocal: sessionmaker | None = None


def _get_session() -> Session:
    global _SessionLocal
    if _SessionLocal is None:
        db_url = os.environ.get("DATABASE_URL", "")
        if not db_url:
            raise RuntimeError("DATABASE_URL not set")
        engine = create_engine(db_url, pool_pre_ping=True)
        _SessionLocal = sessionmaker(bind=engine, autocommit=False, autoflush=False)
    db = _SessionLocal()
    try:
        yield db
    finally:
        db.close()


# ── Endpoints ──────────────────────────────────────────────────────────────────

@router.get("/reactions/stats")
def reactions_stats(db: Session = Depends(_get_session)):
    return reaction_stats(db)


@router.get("/reactions")
def list_reactions(
    q: str | None = Query(None, description="Text search across name/equation"),
    reaction_type: str | None = Query(None, alias="type"),
    category: str | None = Query(None),
    limit: int = Query(50, le=500),
    offset: int = Query(0, ge=0),
    db: Session = Depends(_get_session),
):
    items = search_reactions(db, q=q, reaction_type=reaction_type,
                             category=category, limit=limit, offset=offset)
    return {"count": len(items), "items": items}


@router.get("/reactions/{reaction_id}")
def get_one_reaction(reaction_id: int, db: Session = Depends(_get_session)):
    row = get_reaction(db, reaction_id)
    if row is None:
        raise HTTPException(status_code=404, detail="Reaction not found")
    return row
