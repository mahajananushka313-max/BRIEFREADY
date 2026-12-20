from datetime import datetime, timezone

from sqlalchemy import Boolean, DateTime, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class AppSettings(Base):
    __tablename__ = "app_settings"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, default=1)
    ai_mode: Mapped[str] = mapped_column(String(20), nullable=False, default="demo")
    ai_provider: Mapped[str] = mapped_column(String(50), nullable=False, default="google_gemini")
    gemini_model: Mapped[str] = mapped_column(
        String(100), nullable=False, default="gemini-3.5-flash-lite"
    )
    gemini_api_key: Mapped[str | None] = mapped_column(Text, nullable=True)
    auto_extract_deliverables: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    strict_evidence_offsets: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
        nullable=False,
    )
