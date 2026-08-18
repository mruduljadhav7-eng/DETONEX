"""Add SMILES + ΔHf° estimation columns to custom_ingredients (task #885)

Revision ID: 008
Revises: 007
Create Date: 2026-08-18
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "008"
down_revision: Union[str, None] = "007"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("custom_ingredients", sa.Column("smiles", sa.String(500), nullable=True))
    op.add_column("custom_ingredients", sa.Column("hf_kj_mol", sa.Double(), nullable=True))
    op.add_column("custom_ingredients", sa.Column("hf_uncertainty_kj_mol", sa.Double(), nullable=True))
    op.add_column("custom_ingredients", sa.Column("hf_source", sa.String(20), nullable=True))
    op.add_column("custom_ingredients", sa.Column("hf_compute_status", sa.String(20), nullable=True))
    op.add_column("custom_ingredients", sa.Column("hf_compute_error", sa.Text(), nullable=True))


def downgrade() -> None:
    op.drop_column("custom_ingredients", "hf_compute_error")
    op.drop_column("custom_ingredients", "hf_compute_status")
    op.drop_column("custom_ingredients", "hf_source")
    op.drop_column("custom_ingredients", "hf_uncertainty_kj_mol")
    op.drop_column("custom_ingredients", "hf_kj_mol")
    op.drop_column("custom_ingredients", "smiles")
