from datetime import datetime
from uuid import uuid4

from sqlalchemy import CheckConstraint, DateTime, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


class Evidence(Base):
    __tablename__ = "evidence"
    __table_args__ = (
        CheckConstraint("start_offset >= 0 AND end_offset > start_offset", name="ck_evidence_valid_offsets"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid4()))
    project_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True
    )
    requirement_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("requirements.id", ondelete="CASCADE"), nullable=False, index=True
    )
    source_document_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("source_documents.id", ondelete="CASCADE"), nullable=False, index=True
    )
    excerpt: Mapped[str] = mapped_column(Text, nullable=False)
    start_offset: Mapped[int] = mapped_column(Integer, nullable=False)
    end_offset: Mapped[int] = mapped_column(Integer, nullable=False)
    relevance_score: Mapped[float | None] = mapped_column(Float, nullable=True)
    verification_status: Mapped[str] = mapped_column(String(50), nullable=False, default="unverified", index=True)
    location_label: Mapped[str | None] = mapped_column(String(255), nullable=True)
    verified_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    requirement = relationship("Requirement", back_populates="evidence_items")
    source_document = relationship("SourceDocument", back_populates="evidence_items")

    @property
    def source_filename(self) -> str | None:
        return self.source_document.filename if self.source_document else None

    @property
    def voice_note_id(self) -> str | None:
        return self.source_document.voice_note_id if self.source_document else None

    def _matched_segment(self) -> dict | None:
        if not self.source_document or not self.source_document.voice_note:
            return None
        segs = self.source_document.voice_note.transcript_segments or []
        q = (self.excerpt or "").strip().lower()
        if not q:
            return None
        for seg in segs:
            txt = str(seg.get("text") or "").strip().lower()
            if txt and (q in txt or txt in q):
                return seg
        return None

    @property
    def audio_timestamp(self) -> str | None:
        seg = self._matched_segment()
        if not seg:
            return None
        start = str(seg.get("start") or "").strip()
        end = str(seg.get("end") or "").strip()
        if start and end:
            return f"{start}-{end}"
        return start or end or None

    @property
    def original_excerpt(self) -> str | None:
        seg = self._matched_segment()
        if not seg:
            return None
        orig = seg.get("original_text")
        return str(orig).strip() if orig else None
