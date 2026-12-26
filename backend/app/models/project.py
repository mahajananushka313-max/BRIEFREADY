from datetime import datetime, timezone
from uuid import uuid4

from sqlalchemy import Boolean, DateTime, ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Project(Base):
    __tablename__ = "projects"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid4()))
    user_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=True, index=True
    )
    name: Mapped[str] = mapped_column(String(255), nullable=False, index=True)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    client_name: Mapped[str | None] = mapped_column(String(255), nullable=True)
    category: Mapped[str | None] = mapped_column(String(120), nullable=True)
    expected_deliverables: Mapped[str | None] = mapped_column(Text, nullable=True)
    budget_range: Mapped[str | None] = mapped_column(String(120), nullable=True)
    expected_timeline: Mapped[str | None] = mapped_column(String(120), nullable=True)
    status: Mapped[str] = mapped_column(String(50), nullable=False, default="draft", index=True)
    is_published: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False, index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False
    )

    owner = relationship("User", back_populates="projects")
    source_documents = relationship(
        "SourceDocument", back_populates="project", cascade="all, delete-orphan", passive_deletes=True
    )
    analysis_runs = relationship(
        "AnalysisRun", back_populates="project", cascade="all, delete-orphan", passive_deletes=True
    )
    requirements = relationship(
        "Requirement", back_populates="project", cascade="all, delete-orphan", passive_deletes=True
    )
    clarifications = relationship(
        "Clarification", back_populates="project", cascade="all, delete-orphan", passive_deletes=True
    )
    deliverables = relationship(
        "Deliverable", back_populates="project", cascade="all, delete-orphan", passive_deletes=True
    )
    briefs = relationship(
        "Brief", back_populates="project", cascade="all, delete-orphan", passive_deletes=True
    )
    client_share_sessions = relationship(
        "ClientShareSession", back_populates="project", cascade="all, delete-orphan", passive_deletes=True
    )
    approval_records = relationship(
        "ApprovalRecord", back_populates="project", cascade="all, delete-orphan", passive_deletes=True
    )
    scope_issues = relationship(
        "ScopeIssue", back_populates="project", cascade="all, delete-orphan", passive_deletes=True
    )
    scope_changes = relationship(
        "ScopeChange", back_populates="project", cascade="all, delete-orphan", passive_deletes=True
    )
    acceptance_criteria = relationship(
        "AcceptanceCriterion", back_populates="project", cascade="all, delete-orphan", passive_deletes=True
    )
    activity_events = relationship(
        "ProjectActivityEvent", back_populates="project", cascade="all, delete-orphan", passive_deletes=True
    )
    requirement_dependencies = relationship(
        "RequirementDependency", back_populates="project", cascade="all, delete-orphan", passive_deletes=True
    )
    project_risks = relationship(
        "ProjectRisk", back_populates="project", cascade="all, delete-orphan", passive_deletes=True
    )
    change_requests = relationship(
        "ChangeRequest", back_populates="project", cascade="all, delete-orphan", passive_deletes=True
    )
    meeting_transcripts = relationship(
        "MeetingTranscript", back_populates="project", cascade="all, delete-orphan", passive_deletes=True
    )
