"""Initial ballistics tables

Revision ID: 001
Revises:
Create Date: 2026-04-30
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "001"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "propellants",
        sa.Column("id", sa.Integer(), nullable=False, autoincrement=True),
        sa.Column("name", sa.String(200), nullable=False),
        sa.Column("propellant_class", sa.String(100), nullable=False),
        sa.Column("platform", sa.String(100), nullable=False),
        sa.Column("source_note", sa.Text(), nullable=True),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("name"),
    )
    op.create_table(
        "propellant_components",
        sa.Column("id", sa.Integer(), nullable=False, autoincrement=True),
        sa.Column("propellant_id", sa.Integer(), nullable=False),
        sa.Column("component_name", sa.String(200), nullable=False),
        sa.Column("role", sa.String(100), nullable=False),
        sa.Column("mass_fraction", sa.Double(), nullable=False),
        sa.Column("particle_size_um", sa.Double(), nullable=True),
        sa.ForeignKeyConstraint(["propellant_id"], ["propellants.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_table(
        "regression_laws",
        sa.Column("id", sa.Integer(), nullable=False, autoincrement=True),
        sa.Column("propellant_id", sa.Integer(), nullable=False),
        sa.Column("law_form", sa.String(50), nullable=False, server_default="r=a*p^n"),
        sa.Column("a", sa.Double(), nullable=False),
        sa.Column("n", sa.Double(), nullable=False),
        sa.Column("pressure_min_mpa", sa.Double(), nullable=True),
        sa.Column("pressure_max_mpa", sa.Double(), nullable=True),
        sa.Column("reference", sa.Text(), nullable=True),
        sa.ForeignKeyConstraint(["propellant_id"], ["propellants.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("propellant_id"),
    )


def downgrade() -> None:
    op.drop_table("regression_laws")
    op.drop_table("propellant_components")
    op.drop_table("propellants")
