"""REST endpoints for the propellant reactions library."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.db import get_db
from app.services.reactions_db import get_reaction, search_reactions, reaction_stats

router = APIRouter(prefix="/api/ballistics", tags=["reactions"])


@router.get("/reactions")
def list_reactions(
    q: str | None = Query(None, description="Text search across name/equation"),
    reaction_type: str | None = Query(None, alias="type"),
    category: str | None = Query(None),
    limit: int = Query(50, le=500),
    offset: int = Query(0, ge=0),
    db: Session = Depends(get_db),
):
    items = search_reactions(db, q=q, reaction_type=reaction_type,
                             category=category, limit=limit, offset=offset)
    return {"count": len(items), "items": items}


@router.get("/reactions/stats")
def reactions_stats(db: Session = Depends(get_db)):
    return reaction_stats(db)


@router.get("/reactions/{reaction_id}")
def get_one_reaction(reaction_id: int, db: Session = Depends(get_db)):
    row = get_reaction(db, reaction_id)
    if row is None:
        raise HTTPException(status_code=404, detail="Reaction not found")
    return row
