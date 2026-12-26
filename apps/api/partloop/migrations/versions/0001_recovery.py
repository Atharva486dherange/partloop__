"""Create the independent Recovery Lab inventory and report tables."""

from alembic import op
import sqlalchemy as sa

revision = "0001_recovery"
down_revision = None
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "recovery_assets",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("scenario", sa.String(4), nullable=False),
        sa.Column("tag", sa.String(48), nullable=False),
        sa.Column("origin", sa.String(36), unique=True),
        sa.Column("active", sa.Boolean(), nullable=False),
        sa.Column("details", sa.JSON(), nullable=False),
        sa.UniqueConstraint("scenario", "tag"),
    )
    op.create_table(
        "recovery_passports",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("source_id", sa.String(36), sa.ForeignKey("recovery_assets.id"), nullable=False),
        sa.Column("asset_id", sa.String(36), sa.ForeignKey("recovery_assets.id"), nullable=False),
        sa.Column("active", sa.Boolean(), nullable=False),
        sa.Column("details", sa.JSON(), nullable=False),
        sa.Column("history", sa.JSON(), nullable=False),
    )
    op.create_index("ix_recovery_passports_asset_id", "recovery_passports", ["asset_id"])
    op.create_table(
        "recovery_plans",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("scenario", sa.String(4), nullable=False),
        sa.Column("created_at", sa.String(40), nullable=False),
        sa.Column("completed_at", sa.String(40)),
        sa.Column("payload", sa.JSON(), nullable=False),
    )


def downgrade():
    op.drop_table("recovery_plans")
    op.drop_index("ix_recovery_passports_asset_id", table_name="recovery_passports")
    op.drop_table("recovery_passports")
    op.drop_table("recovery_assets")
