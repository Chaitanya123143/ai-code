import uuid
from datetime import datetime

from sqlalchemy import JSON, Boolean, DateTime, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.database.base import Base


class History(Base):
    __tablename__ = "history"

    id: Mapped[str] = mapped_column(
        String,
        primary_key=True,
        default=lambda: str(uuid.uuid4()),
    )

    endpoint_used: Mapped[str] = mapped_column(String(100))

    language: Mapped[str] = mapped_column(String(50))

    task_type: Mapped[str] = mapped_column(String(100))

    user_input: Mapped[str] = mapped_column(Text)

    model_routed_to: Mapped[str] = mapped_column(String(100))

    primary_provider: Mapped[str | None] = mapped_column(
        String(100), nullable=True
    )

    fallback_provider: Mapped[str | None] = mapped_column(
        String(100), nullable=True
    )

    provider_used: Mapped[str | None] = mapped_column(
        String(100), nullable=True
    )

    fallback_triggered: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False
    )

    llm_error: Mapped[str | None] = mapped_column(Text, nullable=True)

    response_payload: Mapped[dict] = mapped_column(JSON)

    created_at: Mapped[datetime] = mapped_column(
        DateTime,
        default=datetime.utcnow,
    )
