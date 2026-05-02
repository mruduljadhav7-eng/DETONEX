"""Add calibration_data_points table

Revision ID: 004
Revises: 003
Create Date: 2026-05-02
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "004"
down_revision: Union[str, None] = "003"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "calibration_data_points",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("regression_law_id", sa.Integer(), nullable=False),
        sa.Column("pressure_mpa", sa.Double(), nullable=False),
        sa.Column("burn_rate_mm_s", sa.Double(), nullable=False),
        sa.ForeignKeyConstraint(
            ["regression_law_id"],
            ["regression_laws.id"],
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        "ix_calibration_data_points_regression_law_id",
        "calibration_data_points",
        ["regression_law_id"],
    )


def downgrade() -> None:
    op.drop_index("ix_calibration_data_points_regression_law_id", table_name="calibration_data_points")
    op.drop_table("calibration_data_points")
