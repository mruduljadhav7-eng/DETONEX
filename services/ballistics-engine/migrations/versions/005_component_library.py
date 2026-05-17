"""Add component library tables

Revision ID: 005
Revises: 004
Create Date: 2026-05-17
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "005"
down_revision: Union[str, None] = "004"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "components",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("name_common", sa.String(200), nullable=False),
        sa.Column("name_short", sa.String(50), nullable=True),
        sa.Column("cas", sa.String(30), nullable=True),
        sa.Column("formula", sa.String(100), nullable=True),
        sa.Column("role_primary", sa.String(60), nullable=False),
        sa.Column("role_secondary", sa.String(300), nullable=True),
        sa.Column("phase_25c", sa.String(20), nullable=True),
        sa.Column("family", sa.String(100), nullable=True),
        sa.Column("category", sa.String(100), nullable=True),
        sa.Column("aliases", sa.Text(), nullable=True),
        sa.Column("notes_short", sa.Text(), nullable=True),
        sa.Column("density_g_cm3", sa.Double(), nullable=True),
        sa.Column("molecular_weight", sa.Double(), nullable=True),
        sa.Column("oxygen_balance_co2_pct", sa.Double(), nullable=True),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default="true"),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_components_name_common", "components", ["name_common"])
    op.create_index("ix_components_role_primary", "components", ["role_primary"])
    op.create_index("ix_components_category", "components", ["category"])

    op.create_table(
        "component_thermochem",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("component_id", sa.Integer(), nullable=False),
        sa.Column("delta_hf_kj_mol", sa.Double(), nullable=True),
        sa.Column("delta_hf_cal_mol", sa.Double(), nullable=True),
        sa.Column("q_explosion_kj_kg", sa.Double(), nullable=True),
        sa.Column("density_crystal_20c", sa.Double(), nullable=True),
        sa.Column("melting_point_c", sa.Double(), nullable=True),
        sa.Column("decomposition_onset_c", sa.Double(), nullable=True),
        sa.Column("cea_species_name", sa.String(100), nullable=True),
        sa.Column("cea_formula_str", sa.String(200), nullable=True),
        sa.Column("gas_products_hint", sa.Text(), nullable=True),
        sa.ForeignKeyConstraint(["component_id"], ["components.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("component_id", name="uq_component_thermochem_component_id"),
    )
    op.create_index(
        "ix_component_thermochem_component_id",
        "component_thermochem",
        ["component_id"],
    )

    op.create_table(
        "component_sensitivity",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("component_id", sa.Integer(), nullable=False),
        sa.Column("bam_impact_j", sa.Double(), nullable=True),
        sa.Column("bam_friction_n", sa.Double(), nullable=True),
        sa.Column("esd_mj", sa.Double(), nullable=True),
        sa.Column("dsc_onset_c", sa.Double(), nullable=True),
        sa.Column("impact_class", sa.String(30), nullable=True),
        sa.Column("friction_class", sa.String(30), nullable=True),
        sa.Column("esd_class", sa.String(30), nullable=True),
        sa.Column("thermal_class", sa.String(30), nullable=True),
        sa.Column("sensitivity_family", sa.String(60), nullable=True),
        sa.Column("source_refs", sa.Text(), nullable=True),
        sa.ForeignKeyConstraint(["component_id"], ["components.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("component_id", name="uq_component_sensitivity_component_id"),
    )
    op.create_index(
        "ix_component_sensitivity_component_id",
        "component_sensitivity",
        ["component_id"],
    )

    op.create_table(
        "component_ageing",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("component_id", sa.Integer(), nullable=False),
        sa.Column("ea_kj_mol", sa.Double(), nullable=True),
        sa.Column("a_preexp_s_inv", sa.Double(), nullable=True),
        sa.Column("lifetime_25c_years_est", sa.Double(), nullable=True),
        sa.Column("weakest_mechanism", sa.Text(), nullable=True),
        sa.ForeignKeyConstraint(["component_id"], ["components.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("component_id", name="uq_component_ageing_component_id"),
    )

    op.create_table(
        "component_mech",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("component_id", sa.Integer(), nullable=False),
        sa.Column("e_modulus_mpa", sa.Double(), nullable=True),
        sa.Column("tg_c", sa.Double(), nullable=True),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.ForeignKeyConstraint(["component_id"], ["components.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("component_id", name="uq_component_mech_component_id"),
    )


def downgrade() -> None:
    op.drop_table("component_mech")
    op.drop_table("component_ageing")
    op.drop_index("ix_component_sensitivity_component_id", table_name="component_sensitivity")
    op.drop_table("component_sensitivity")
    op.drop_index("ix_component_thermochem_component_id", table_name="component_thermochem")
    op.drop_table("component_thermochem")
    op.drop_index("ix_components_category", table_name="components")
    op.drop_index("ix_components_role_primary", table_name="components")
    op.drop_index("ix_components_name_common", table_name="components")
    op.drop_table("components")
