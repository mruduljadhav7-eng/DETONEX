"""Add custom_ingredients table

Revision ID: 007
Revises: 006
Create Date: 2026-05-20
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "007"
down_revision: Union[str, None] = "006"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "custom_ingredients",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("name_common", sa.String(200), nullable=False),
        sa.Column("name_short", sa.String(50), nullable=True),
        sa.Column("formula", sa.String(100), nullable=True),
        sa.Column("role_primary", sa.String(60), nullable=False, server_default="fuel"),
        sa.Column("category", sa.String(100), nullable=True),
        sa.Column("aliases", sa.Text(), nullable=True),
        sa.Column("density_g_cm3", sa.Double(), nullable=True),
        sa.Column("molecular_weight", sa.Double(), nullable=True),
        sa.Column("cea_species_name", sa.String(100), nullable=True),
        sa.Column("notes_short", sa.Text(), nullable=True),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default="true"),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("NOW()"),
            nullable=False,
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("name_common", name="uq_custom_ingredients_name_common"),
    )


def downgrade() -> None:
    op.drop_table("custom_ingredients")
