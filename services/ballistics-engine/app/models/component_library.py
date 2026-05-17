"""
SQLAlchemy ORM models for the component library tables introduced in migration 005.
"""

from __future__ import annotations

from typing import Optional
import datetime

from sqlalchemy import Boolean, DateTime, Double, ForeignKey, String, Text, UniqueConstraint, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.ballistics import Base


class Component(Base):
    __tablename__ = "components"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    name_common: Mapped[str] = mapped_column(String(200), nullable=False)
    name_short: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    cas: Mapped[Optional[str]] = mapped_column(String(30), nullable=True)
    formula: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    role_primary: Mapped[str] = mapped_column(String(60), nullable=False)
    role_secondary: Mapped[Optional[str]] = mapped_column(String(300), nullable=True)
    phase_25c: Mapped[Optional[str]] = mapped_column(String(20), nullable=True)
    family: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    category: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    aliases: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    notes_short: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    density_g_cm3: Mapped[Optional[float]] = mapped_column(Double, nullable=True)
    molecular_weight: Mapped[Optional[float]] = mapped_column(Double, nullable=True)
    oxygen_balance_co2_pct: Mapped[Optional[float]] = mapped_column(Double, nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    created_at: Mapped[datetime.datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )

    thermochem: Mapped[Optional["ComponentThermochem"]] = relationship(
        "ComponentThermochem", back_populates="component", uselist=False, cascade="all, delete-orphan"
    )
    sensitivity: Mapped[Optional["ComponentSensitivity"]] = relationship(
        "ComponentSensitivity", back_populates="component", uselist=False, cascade="all, delete-orphan"
    )
    ageing: Mapped[Optional["ComponentAgeing"]] = relationship(
        "ComponentAgeing", back_populates="component", uselist=False, cascade="all, delete-orphan"
    )
    mech: Mapped[Optional["ComponentMech"]] = relationship(
        "ComponentMech", back_populates="component", uselist=False, cascade="all, delete-orphan"
    )


class ComponentThermochem(Base):
    __tablename__ = "component_thermochem"
    __table_args__ = (UniqueConstraint("component_id", name="uq_component_thermochem_component_id"),)

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    component_id: Mapped[int] = mapped_column(
        ForeignKey("components.id", ondelete="CASCADE"), nullable=False
    )
    delta_hf_kj_mol: Mapped[Optional[float]] = mapped_column(Double, nullable=True)
    delta_hf_cal_mol: Mapped[Optional[float]] = mapped_column(Double, nullable=True)
    q_explosion_kj_kg: Mapped[Optional[float]] = mapped_column(Double, nullable=True)
    density_crystal_20c: Mapped[Optional[float]] = mapped_column(Double, nullable=True)
    melting_point_c: Mapped[Optional[float]] = mapped_column(Double, nullable=True)
    decomposition_onset_c: Mapped[Optional[float]] = mapped_column(Double, nullable=True)
    cea_species_name: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    cea_formula_str: Mapped[Optional[str]] = mapped_column(String(200), nullable=True)
    gas_products_hint: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    component: Mapped["Component"] = relationship("Component", back_populates="thermochem")


class ComponentSensitivity(Base):
    __tablename__ = "component_sensitivity"
    __table_args__ = (UniqueConstraint("component_id", name="uq_component_sensitivity_component_id"),)

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    component_id: Mapped[int] = mapped_column(
        ForeignKey("components.id", ondelete="CASCADE"), nullable=False
    )
    bam_impact_j: Mapped[Optional[float]] = mapped_column(Double, nullable=True)
    bam_friction_n: Mapped[Optional[float]] = mapped_column(Double, nullable=True)
    esd_mj: Mapped[Optional[float]] = mapped_column(Double, nullable=True)
    dsc_onset_c: Mapped[Optional[float]] = mapped_column(Double, nullable=True)
    impact_class: Mapped[Optional[str]] = mapped_column(String(30), nullable=True)
    friction_class: Mapped[Optional[str]] = mapped_column(String(30), nullable=True)
    esd_class: Mapped[Optional[str]] = mapped_column(String(30), nullable=True)
    thermal_class: Mapped[Optional[str]] = mapped_column(String(30), nullable=True)
    sensitivity_family: Mapped[Optional[str]] = mapped_column(String(60), nullable=True)
    source_refs: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    component: Mapped["Component"] = relationship("Component", back_populates="sensitivity")


class ComponentAgeing(Base):
    __tablename__ = "component_ageing"
    __table_args__ = (UniqueConstraint("component_id", name="uq_component_ageing_component_id"),)

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    component_id: Mapped[int] = mapped_column(
        ForeignKey("components.id", ondelete="CASCADE"), nullable=False
    )
    ea_kj_mol: Mapped[Optional[float]] = mapped_column(Double, nullable=True)
    a_preexp_s_inv: Mapped[Optional[float]] = mapped_column(Double, nullable=True)
    lifetime_25c_years_est: Mapped[Optional[float]] = mapped_column(Double, nullable=True)
    weakest_mechanism: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    component: Mapped["Component"] = relationship("Component", back_populates="ageing")


class ComponentMech(Base):
    __tablename__ = "component_mech"
    __table_args__ = (UniqueConstraint("component_id", name="uq_component_mech_component_id"),)

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    component_id: Mapped[int] = mapped_column(
        ForeignKey("components.id", ondelete="CASCADE"), nullable=False
    )
    e_modulus_mpa: Mapped[Optional[float]] = mapped_column(Double, nullable=True)
    tg_c: Mapped[Optional[float]] = mapped_column(Double, nullable=True)
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    component: Mapped["Component"] = relationship("Component", back_populates="mech")
