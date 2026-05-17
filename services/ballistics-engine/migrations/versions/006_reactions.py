"""Add propellant reactions table

Revision ID: 006
Revises: 005
Create Date: 2026-05-17
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = "006"
down_revision: Union[str, None] = "005"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "propellant_reactions",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("name", sa.String(300), nullable=False),
        sa.Column("reaction_type", sa.String(60), nullable=False),
        sa.Column("category", sa.String(100), nullable=False),
        sa.Column("subcategory", sa.String(100), nullable=True),
        sa.Column("equation_text", sa.Text(), nullable=True),
        sa.Column(
            "reactants",
            postgresql.JSONB(astext_type=sa.Text()),
            nullable=False,
            server_default="[]",
        ),
        sa.Column(
            "products",
            postgresql.JSONB(astext_type=sa.Text()),
            nullable=False,
            server_default="[]",
        ),
        sa.Column("delta_h_kj_mol", sa.Double(), nullable=True),
        sa.Column("adiabatic_temp_k", sa.Double(), nullable=True),
        sa.Column("gas_volume_l_kg", sa.Double(), nullable=True),
        sa.Column("conditions", sa.String(200), nullable=True),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("reference", sa.String(300), nullable=True),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        "ix_propellant_reactions_type", "propellant_reactions", ["reaction_type"]
    )
    op.create_index(
        "ix_propellant_reactions_category", "propellant_reactions", ["category"]
    )


def downgrade() -> None:
    op.drop_index("ix_propellant_reactions_category", table_name="propellant_reactions")
    op.drop_index("ix_propellant_reactions_type", table_name="propellant_reactions")
    op.drop_table("propellant_reactions")
