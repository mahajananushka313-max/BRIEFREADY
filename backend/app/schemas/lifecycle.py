from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class ScopeChangeCreateRequest(BaseModel):
    requirement_id: str | None = None
    change_type: Literal["added", "modified", "removed", "priority_changed", "client_clarification"] = "modified"
    title: str = Field(..., min_length=1, max_length=255)
    previous_value: str | None = None
    new_value: str | None = None
    reason: str | None = None


class ScopeChangeRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    project_id: str
    requirement_id: str | None = None
    change_type: str
    title: str
    previous_value: str | None = None
    new_value: str | None = None
    reason: str | None = None
    impact_level: str
    impact_summary: str | None = None
    affected_requirements_json: str | None = None
    affected_deliverables_json: str | None = None
    requires_clarification: bool
    requires_reapproval: bool
    status: str
    created_at: datetime
    resolved_at: datetime | None = None


class ScopeChangeStatusUpdateRequest(BaseModel):
    status: Literal["pending_review", "approved", "applied", "dismissed"]


class BriefDiffLine(BaseModel):
    change_type: Literal["added", "removed", "unchanged"]
    text: str


class BriefVersionComparisonResponse(BaseModel):
    project_id: str
    base_brief_id: str
    base_version: int
    base_status: str
    target_brief_id: str
    target_version: int
    target_status: str
    added_count: int
    removed_count: int
    unchanged_count: int
    diff_lines: list[BriefDiffLine]


class AcceptanceCriterionCreateRequest(BaseModel):
    deliverable_id: str
    requirement_id: str | None = None
    title: str = Field(..., min_length=1, max_length=255)
    description: str | None = None
    expected_outcome: str | None = None
    verification_method: str | None = Field(default=None, max_length=120)
    priority: Literal["low", "medium", "high"] = "medium"
    origin: Literal["ai_suggested", "user_confirmed", "client_approved"] = "user_confirmed"


class AcceptanceCriterionUpdateRequest(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=255)
    description: str | None = None
    expected_outcome: str | None = None
    verification_method: str | None = Field(default=None, max_length=120)
    status: Literal["not_started", "in_progress", "satisfied", "needs_review", "rejected"] | None = None
    priority: Literal["low", "medium", "high"] | None = None
    origin: Literal["ai_suggested", "user_confirmed", "client_approved"] | None = None


class AcceptanceCriterionRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    project_id: str
    deliverable_id: str
    requirement_id: str | None = None
    title: str
    description: str | None = None
    expected_outcome: str | None = None
    verification_method: str | None = None
    status: str
    priority: str
    origin: str
    created_at: datetime
    updated_at: datetime


class ProjectActivityEventRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    project_id: str
    actor_id: str | None = None
    actor_type: str
    event_category: str
    title: str
    description: str | None = None
    related_entity_type: str | None = None
    related_entity_id: str | None = None
    created_at: datetime
