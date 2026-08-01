"""add provider failover columns to history

Revision ID: 0002
Revises: 0001
Create Date: 2026-08-01

"""
import sqlalchemy as sa
from alembic import op

revision = "0002"
down_revision = "0001"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "history",
        sa.Column("primary_provider", sa.String(length=100), nullable=True),
    )
    op.add_column(
        "history",
        sa.Column("fallback_provider", sa.String(length=100), nullable=True),
    )
    op.add_column(
        "history",
        sa.Column("provider_used", sa.String(length=100), nullable=True),
    )
    op.add_column(
        "history",
        sa.Column(
            "fallback_triggered",
            sa.Boolean(),
            nullable=False,
            server_default=sa.text("false"),
        ),
    )
    op.add_column(
        "history",
        sa.Column("llm_error", sa.Text(), nullable=True),
    )


def downgrade() -> None:
    op.drop_column("history", "llm_error")
    op.drop_column("history", "fallback_triggered")
    op.drop_column("history", "provider_used")
    op.drop_column("history", "fallback_provider")
    op.drop_column("history", "primary_provider")
