"""CRUD service for user-defined custom ingredients (custom_ingredients table)."""

from __future__ import annotations

import json
import logging
from typing import Any

from sqlalchemy.orm import Session

logger = logging.getLogger(__name__)


def _row_to_dict(row: Any) -> dict[str, Any]:
    aliases_raw = row.aliases or "[]"
    try:
        aliases = json.loads(aliases_raw)
    except (ValueError, TypeError):
        aliases = [a.strip() for a in aliases_raw.split(",") if a.strip()]

    return {
        "id": row.id,
        "name_common": row.name_common,
        "name_short": row.name_short,
        "formula": row.formula,
        "role_primary": row.role_primary,
        "category": row.category or row.role_primary,
        "aliases": aliases,
        "density_g_cm3": row.density_g_cm3,
        "molecular_weight": row.molecular_weight,
        "cea_species_name": row.cea_species_name,
        "notes_short": row.notes_short,
        "is_active": row.is_active,
        "created_at": row.created_at.isoformat() if row.created_at else None,
        "is_custom": True,
    }


def create_custom_ingredient(db: Session, data: dict[str, Any]) -> dict[str, Any]:
    from app.models.custom_ingredient import CustomIngredient
    from sqlalchemy import func

    name = (data.get("name_common") or "").strip()
    if not name:
        raise ValueError("name_common is required")

    existing = (
        db.query(CustomIngredient)
        .filter(func.lower(CustomIngredient.name_common) == name.lower())
        .first()
    )
    if existing:
        raise ValueError(f"Custom ingredient '{name}' already exists (id={existing.id})")

    aliases = data.get("aliases", [])
    if isinstance(aliases, list):
        aliases_str = json.dumps(aliases)
    elif isinstance(aliases, str):
        aliases_str = aliases
    else:
        aliases_str = "[]"

    row = CustomIngredient(
        name_common=name,
        name_short=data.get("name_short") or None,
        formula=data.get("formula") or None,
        role_primary=(data.get("role_primary") or "fuel").strip(),
        category=data.get("category") or None,
        aliases=aliases_str,
        density_g_cm3=_float_or_none(data.get("density_g_cm3")),
        molecular_weight=_float_or_none(data.get("molecular_weight")),
        cea_species_name=(data.get("cea_species_name") or "").strip() or None,
        notes_short=(data.get("notes_short") or "").strip() or None,
        is_active=True,
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    logger.info("Custom ingredient created: id=%d name=%r", row.id, row.name_common)
    return _row_to_dict(row)


def delete_custom_ingredient(db: Session, ingredient_id: int) -> bool:
    from app.models.custom_ingredient import CustomIngredient

    row = db.query(CustomIngredient).filter(CustomIngredient.id == ingredient_id).first()
    if row is None:
        return False
    db.delete(row)
    db.commit()
    logger.info("Custom ingredient deleted: id=%d name=%r", ingredient_id, row.name_common)
    return True


def list_custom_ingredients(
    db: Session,
    query: str = "",
    limit: int = 500,
) -> list[dict[str, Any]]:
    from app.models.custom_ingredient import CustomIngredient
    from sqlalchemy import or_, func

    q = db.query(CustomIngredient).filter(CustomIngredient.is_active == True)  # noqa: E712
    if query.strip():
        pat = f"%{query.strip().lower()}%"
        q = q.filter(
            or_(
                func.lower(CustomIngredient.name_common).like(pat),
                func.lower(CustomIngredient.formula).like(pat),
                func.lower(CustomIngredient.aliases).like(pat),
            )
        )
    rows = q.order_by(CustomIngredient.name_common).limit(limit).all()
    return [_row_to_dict(r) for r in rows]


def count_custom_ingredients(db: Session) -> int:
    from app.models.custom_ingredient import CustomIngredient

    return db.query(CustomIngredient).filter(CustomIngredient.is_active == True).count()  # noqa: E712


def get_custom_cea_aliases(db: Session) -> dict[str, str]:
    """Return a dict mapping lower-cased custom ingredient names to their CEA species name.
    Used by the evaluate endpoint to inject custom aliases into the thermochem resolver."""
    from app.models.custom_ingredient import CustomIngredient

    rows = (
        db.query(CustomIngredient)
        .filter(
            CustomIngredient.is_active == True,  # noqa: E712
            CustomIngredient.cea_species_name.isnot(None),
        )
        .all()
    )
    result: dict[str, str] = {}
    for row in rows:
        result[row.name_common.lower().strip()] = row.cea_species_name
        if row.name_short:
            result[row.name_short.lower().strip()] = row.cea_species_name
    return result


def _float_or_none(v: Any) -> float | None:
    if v is None or v == "":
        return None
    try:
        return float(v)
    except (TypeError, ValueError):
        return None
