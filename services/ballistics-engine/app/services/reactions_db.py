"""
Reactions library DB service — seed, search, and single-record fetch.
"""

from __future__ import annotations

import logging
from typing import Any

from sqlalchemy.orm import Session

logger = logging.getLogger(__name__)

_EXPECTED_COUNT: int | None = None


def _get_expected() -> int:
    global _EXPECTED_COUNT
    if _EXPECTED_COUNT is None:
        from data.reactions_data import EXPECTED_REACTION_COUNT
        _EXPECTED_COUNT = EXPECTED_REACTION_COUNT
    return _EXPECTED_COUNT


def seed_reactions_if_needed(db: Session) -> int:
    """Insert reactions when the table is empty or below the expected count."""
    from app.models.reactions import PropellantReaction
    from data.reactions_data import get_all_reactions

    count = db.query(PropellantReaction).count()
    all_rxns = get_all_reactions()
    expected = len(all_rxns)

    if count >= expected:
        logger.info("Reactions table already seeded (%d rows) — skipping.", count)
        return 0

    logger.info(
        "Seeding reactions table: %d existing vs %d expected. Reseeding…",
        count, expected,
    )
    # Truncate then re-seed
    db.query(PropellantReaction).delete()
    db.flush()

    inserted = 0
    for rxn in all_rxns:
        db.add(PropellantReaction(
            name=rxn["name"],
            reaction_type=rxn["reaction_type"],
            category=rxn["category"],
            subcategory=rxn.get("subcategory"),
            equation_text=rxn.get("equation_text"),
            reactants=rxn.get("reactants", []),
            products=rxn.get("products", []),
            delta_h_kj_mol=rxn.get("delta_h_kj_mol"),
            adiabatic_temp_k=rxn.get("adiabatic_temp_k"),
            gas_volume_l_kg=rxn.get("gas_volume_l_kg"),
            conditions=rxn.get("conditions"),
            notes=rxn.get("notes"),
            reference=rxn.get("reference"),
        ))
        inserted += 1

    db.commit()
    logger.info("Reactions seeded: %d reactions inserted.", inserted)
    return inserted


def _to_dict(row: Any) -> dict[str, Any]:
    return {
        "id": row.id,
        "name": row.name,
        "reaction_type": row.reaction_type,
        "category": row.category,
        "subcategory": row.subcategory,
        "equation_text": row.equation_text,
        "reactants": row.reactants or [],
        "products": row.products or [],
        "delta_h_kj_mol": row.delta_h_kj_mol,
        "adiabatic_temp_k": row.adiabatic_temp_k,
        "gas_volume_l_kg": row.gas_volume_l_kg,
        "conditions": row.conditions,
        "notes": row.notes,
        "reference": row.reference,
    }


def search_reactions(
    db: Session,
    q: str | None = None,
    reaction_type: str | None = None,
    category: str | None = None,
    limit: int = 50,
    offset: int = 0,
) -> list[dict[str, Any]]:
    from app.models.reactions import PropellantReaction
    from sqlalchemy import func, or_

    query = db.query(PropellantReaction)

    if q:
        q_lower = f"%{q.lower()}%"
        query = query.filter(
            or_(
                func.lower(PropellantReaction.name).like(q_lower),
                func.lower(PropellantReaction.equation_text).like(q_lower),
                func.lower(PropellantReaction.notes).like(q_lower),
            )
        )

    if reaction_type:
        query = query.filter(
            func.lower(PropellantReaction.reaction_type) == reaction_type.lower()
        )

    if category:
        query = query.filter(
            func.lower(PropellantReaction.category) == category.lower()
        )

    rows = query.order_by(PropellantReaction.id).offset(offset).limit(limit).all()
    return [_to_dict(r) for r in rows]


def get_reaction(db: Session, reaction_id: int) -> dict[str, Any] | None:
    from app.models.reactions import PropellantReaction

    row = db.query(PropellantReaction).filter(PropellantReaction.id == reaction_id).first()
    return _to_dict(row) if row else None


def reaction_stats(db: Session) -> dict[str, Any]:
    from app.models.reactions import PropellantReaction
    from sqlalchemy import func

    total = db.query(PropellantReaction).count()

    type_counts = (
        db.query(PropellantReaction.reaction_type, func.count(PropellantReaction.id))
        .group_by(PropellantReaction.reaction_type)
        .all()
    )
    cat_counts = (
        db.query(PropellantReaction.category, func.count(PropellantReaction.id))
        .group_by(PropellantReaction.category)
        .all()
    )

    return {
        "total": total,
        "by_type": {t: c for t, c in type_counts},
        "by_category": {cat: c for cat, c in cat_counts},
    }
