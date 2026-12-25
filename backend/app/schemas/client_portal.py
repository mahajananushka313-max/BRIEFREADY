from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class ClientShareCreateRequest(BaseModel):
    label: str | None = Field(default=None, max_length=255)
    expires_in_days: int = Field(default=7, ge=1, le=90)


class ClientShareRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    project_id: str
    label: str | None = None
    expires_at: datetime
    revoked_at: datetime | None = None
    last_accessed_at: datetime | None = None
    created_at: datetime


class ClientShareCreateResponse(ClientShareRead):
    share_token: str


class PublicProjectInfo(BaseModel):
    id: str
    name: str
    description: str | None = None
    client_name: str | None = None
    status: str


class PublicRequirementItem(BaseModel):
    id: str
    title: str
    description: str | None = None
    category: str
    priority: str
    status: str
    is_information_gap: bool


class PublicClarificationItem(BaseModel):
    id: str
    requirement_id: str | None = None
    question: str
    answer: str | None = None
    status: str
    priority: str
    answered_at: datetime | None = None


class PublicDeliverableItem(BaseModel):
    id: str
    title: str
    description: str | None = None
    status: str


class PublicBriefItem(BaseModel):
    id: str
    title: str
    content_markdown: str
    version: int
    status: str
    updated_at: datetime


class ApprovalRecordRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    project_id: str
    brief_id: str | None = None
    brief_version: int
    status: str
    client_name: str | None = None
    client_email: str | None = None
    notes: str | None = None
    approved_at: datetime | None = None
    created_at: datetime


class PublicClientPortalResponse(BaseModel):
    project: PublicProjectInfo
    requirements: list[PublicRequirementItem]
    clarifications: list[PublicClarificationItem]
    deliverables: list[PublicDeliverableItem]
    latest_brief: PublicBriefItem | None = None
    approval_status: str
    latest_approval: ApprovalRecordRead | None = None
    open_clarifications_count: int
    answered_clarifications_count: int


class PublicClarificationAnswerRequest(BaseModel):
    answer: str = Field(..., min_length=1, max_length=5000)
    client_name: str | None = Field(default=None, max_length=255)


class PublicApprovalRequest(BaseModel):
    decision: Literal["approved", "changes_requested"]
    client_name: str | None = Field(default=None, max_length=255)
    client_email: str | None = Field(default=None, max_length=255)
    notes: str | None = Field(default=None, max_length=3000)
