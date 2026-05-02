"""
SQLAlchemy ORM models for the Ballistics Engine database.

Tables match the DDL in attached_assets/sql_ddl_1777288181460.sql.
Uses SQLAlchemy 2.0 Mapped[...] / mapped_column API throughout.
"""

from __future__ import annotations

from typing import Optional

import datetime

from sqlalchemy import DateTime, ForeignKey, Index, String, Text, UniqueConstraint, func
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship


class Base(DeclarativeBase):
    pass


class Propellant(Base):
    __tablename__ = "propellants"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(String(200), nullable=False, unique=True)
    propellant_class: Mapped[str] = mapped_column(String(100), nullable=False)
    platform: Mapped[str] = mapped_column(String(100), nullable=False)
    source_note: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    components: Mapped[list["PropellantComponent"]] = relationship(
        "PropellantComponent",
        back_populates="propellant",
        cascade="all, delete-orphan",
    )
    regression_law: Mapped[Optional["RegressionLaw"]] = relationship(
        "RegressionLaw",
        back_populates="propellant",
        uselist=False,
        cascade="all, delete-orphan",
    )


class PropellantComponent(Base):
    __tablename__ = "propellant_components"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    propellant_id: Mapped[int] = mapped_column(
        ForeignKey("propellants.id", ondelete="CASCADE"),
        nullable=False,
    )
    component_name: Mapped[str] = mapped_column(String(200), nullable=False)
    role: Mapped[str] = mapped_column(String(100), nullable=False)
    mass_fraction: Mapped[float] = mapped_column(nullable=False)
    particle_size_um: Mapped[Optional[float]] = mapped_column(nullable=True)

    propellant: Mapped["Propellant"] = relationship("Propellant", back_populates="components")


class RegressionLaw(Base):
    __tablename__ = "regression_laws"
    __table_args__ = (UniqueConstraint("propellant_id"),)

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    propellant_id: Mapped[int] = mapped_column(
        ForeignKey("propellants.id", ondelete="CASCADE"),
        nullable=False,
        unique=True,
    )
    law_form: Mapped[str] = mapped_column(String(50), nullable=False, default="r=a*p^n")
    a: Mapped[float] = mapped_column(nullable=False)
    n: Mapped[float] = mapped_column(nullable=False)
    r2: Mapped[Optional[float]] = mapped_column(nullable=True)
    pressure_min_mpa: Mapped[Optional[float]] = mapped_column(nullable=True)
    pressure_max_mpa: Mapped[Optional[float]] = mapped_column(nullable=True)
    reference: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime.datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )

    propellant: Mapped["Propellant"] = relationship("Propellant", back_populates="regression_law")
    data_points: Mapped[list["CalibrationDataPoint"]] = relationship(
        "CalibrationDataPoint",
        back_populates="regression_law",
        cascade="all, delete-orphan",
        order_by="CalibrationDataPoint.pressure_mpa",
    )


class CalibrationDataPoint(Base):
    __tablename__ = "calibration_data_points"
    __table_args__ = (
        Index("ix_calibration_data_points_regression_law_id", "regression_law_id"),
    )

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    regression_law_id: Mapped[int] = mapped_column(
        ForeignKey("regression_laws.id", ondelete="CASCADE"),
        nullable=False,
    )
    pressure_mpa: Mapped[float] = mapped_column(nullable=False)
    burn_rate_mm_s: Mapped[float] = mapped_column(nullable=False)

    regression_law: Mapped["RegressionLaw"] = relationship(
        "RegressionLaw", back_populates="data_points"
    )
