"""Add r2 to regression_laws

Revision ID: 003
Revises: 002
Create Date: 2026-05-01
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "003"
down_revision: Union[str, None] = "002"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "regression_laws",
        sa.Column("r2", sa.Double(), nullable=True),
    )


def downgrade() -> None:
    op.drop_column("regression_laws", "r2")
