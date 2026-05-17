"""SQLAlchemy ORM model for propellant_reactions table (migration 006)."""

from __future__ import annotations

from typing import Optional

from sqlalchemy import Double, String, Text
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.models.ballistics import Base


class PropellantReaction(Base):
    __tablename__ = "propellant_reactions"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(String(300), nullable=False)
    reaction_type: Mapped[str] = mapped_column(String(60), nullable=False)
    category: Mapped[str] = mapped_column(String(100), nullable=False)
    subcategory: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    equation_text: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    reactants: Mapped[list] = mapped_column(JSONB, nullable=False, default=list)
    products: Mapped[list] = mapped_column(JSONB, nullable=False, default=list)
    delta_h_kj_mol: Mapped[Optional[float]] = mapped_column(Double, nullable=True)
    adiabatic_temp_k: Mapped[Optional[float]] = mapped_column(Double, nullable=True)
    gas_volume_l_kg: Mapped[Optional[float]] = mapped_column(Double, nullable=True)
    conditions: Mapped[Optional[str]] = mapped_column(String(200), nullable=True)
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    reference: Mapped[Optional[str]] = mapped_column(String(300), nullable=True)
