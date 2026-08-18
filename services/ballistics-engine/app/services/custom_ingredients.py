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
        "smiles": getattr(row, "smiles", None),
        "hf_kj_mol": getattr(row, "hf_kj_mol", None),
        "hf_uncertainty_kj_mol": getattr(row, "hf_uncertainty_kj_mol", None),
        "hf_source": getattr(row, "hf_source", None),
        "hf_compute_status": getattr(row, "hf_compute_status", None),
        "hf_compute_error": getattr(row, "hf_compute_error", None),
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

    formula = data.get("formula") or None
    smiles = (data.get("smiles") or "").strip() or None
    molecular_weight = _float_or_none(data.get("molecular_weight"))

    # ΔHf° (task #885): if the caller already knows a literature value, use
    # it as-is (hf_source="literature"). Otherwise, if a SMILES structure is
    # given, estimate ΔHf° via the group-contribution model — explicitly
    # labelled "computed" with its uncertainty, never presented as
    # equivalent to a literature figure. No SMILES and no manual value ->
    # leave everything None (existing "no data on file" behaviour;
    # unchanged for backward compatibility).
    hf_kj_mol = _float_or_none(data.get("hf_kj_mol"))
    hf_uncertainty_kj_mol: float | None = None
    hf_source: str | None = None
    hf_compute_status: str | None = None
    hf_compute_error: str | None = None

    if hf_kj_mol is not None:
        hf_source = "literature"
    elif smiles:
        from app.services.hf_estimation import estimate_hf_from_smiles, HfEstimationError

        try:
            est = estimate_hf_from_smiles(smiles)
            hf_kj_mol = est.hf_kj_mol
            hf_uncertainty_kj_mol = est.uncertainty_kj_mol
            hf_source = "computed"
            hf_compute_status = "ok"
            if not formula:
                formula = est.formula
            if molecular_weight is None:
                molecular_weight = est.molecular_weight
            logger.info(
                "Custom ingredient %r: ΔHf° estimated from SMILES -> %.1f ± %.0f kJ/mol",
                name, hf_kj_mol, hf_uncertainty_kj_mol,
            )
        except HfEstimationError as exc:
            # Explicit failure, never a silent zero/guess — the ingredient
            # is still created (so the engineer doesn't lose their other
            # inputs) but with hf_kj_mol left None and the error recorded.
            hf_compute_status = "error"
            hf_compute_error = str(exc)
            logger.warning(
                "Custom ingredient %r: ΔHf° estimation from SMILES failed: %s",
                name, exc,
            )

    row = CustomIngredient(
        name_common=name,
        name_short=data.get("name_short") or None,
        formula=formula,
        role_primary=(data.get("role_primary") or "fuel").strip(),
        category=data.get("category") or None,
        aliases=aliases_str,
        density_g_cm3=_float_or_none(data.get("density_g_cm3")),
        molecular_weight=molecular_weight,
        cea_species_name=(data.get("cea_species_name") or "").strip() or None,
        notes_short=(data.get("notes_short") or "").strip() or None,
        smiles=smiles,
        hf_kj_mol=hf_kj_mol,
        hf_uncertainty_kj_mol=hf_uncertainty_kj_mol,
        hf_source=hf_source,
        hf_compute_status=hf_compute_status,
        hf_compute_error=hf_compute_error,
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
