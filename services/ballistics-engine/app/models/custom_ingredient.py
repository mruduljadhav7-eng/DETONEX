"""SQLAlchemy ORM model for the custom_ingredients table (migration 007)."""

from __future__ import annotations

import datetime
from typing import Optional

from sqlalchemy import Boolean, DateTime, Double, String, Text, UniqueConstraint, func
from sqlalchemy.orm import Mapped, mapped_column

from app.models.ballistics import Base


class CustomIngredient(Base):
    __tablename__ = "custom_ingredients"
    __table_args__ = (
        UniqueConstraint("name_common", name="uq_custom_ingredients_name_common"),
    )

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    name_common: Mapped[str] = mapped_column(String(200), nullable=False)
    name_short: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    formula: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    role_primary: Mapped[str] = mapped_column(String(60), nullable=False, default="fuel")
    category: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    aliases: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    density_g_cm3: Mapped[Optional[float]] = mapped_column(Double, nullable=True)
    molecular_weight: Mapped[Optional[float]] = mapped_column(Double, nullable=True)
    cea_species_name: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    notes_short: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    # ΔHf° estimation (task #885): a custom ingredient with no published
    # literature ΔHf° can supply a SMILES structure instead; hf_kj_mol is
    # then either a user-entered literature value (hf_source="literature")
    # or a group-contribution estimate computed from the SMILES
    # (hf_source="computed", see app/services/hf_estimation.py). Computed
    # values always carry hf_uncertainty_kj_mol and are never silently
    # treated as equivalent to a literature figure.
    smiles: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    hf_kj_mol: Mapped[Optional[float]] = mapped_column(Double, nullable=True)
    hf_uncertainty_kj_mol: Mapped[Optional[float]] = mapped_column(Double, nullable=True)
    hf_source: Mapped[Optional[str]] = mapped_column(String(20), nullable=True)
    hf_compute_status: Mapped[Optional[str]] = mapped_column(String(20), nullable=True)
    hf_compute_error: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    created_at: Mapped[datetime.datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
