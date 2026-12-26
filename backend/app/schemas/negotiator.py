from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class ChangeRequestAnalyzePayload(BaseModel):
    title: str = Field(..., min_length=1, max_length=255)
    request_text: str = Field(..., min_length=3, max_length=5000)
    reason: str | None = Field(default=None, max_length=2000)


class ChangeRequestDecisionPayload(BaseModel):
    decision: Literal["accepted", "rejected", "clarification_requested", "alternative_proposed", "pending"]
    owner_notes: str | None = Field(default=None, max_length=3000)


class ChangeRequestRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    project_id: str
    client_share_session_id: str | None = None
    title: str
    request_text: str
    reason: str | None = None
    ai_classification: str
    ai_confidence_note: str | None = None
    ai_analysis_json: str | None = None
    affected_requirements_json: str | None = None
    affected_deliverables_json: str | None = None
    requires_reapproval: bool
    owner_decision: str
    owner_notes: str | None = None
    status: str
    created_at: datetime
    updated_at: datetime


class ChangeRequestCommentCreate(BaseModel):
    body: str = Field(..., min_length=1, max_length=3000)
    author_name: str | None = Field(default=None, max_length=120)
    is_internal: bool = False


class ChangeRequestCommentRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    change_request_id: str
    project_id: str
    author_type: str
    author_name: str | None = None
    body: str
    is_internal: bool
    created_at: datetime
