from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class ScopeIssueRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    project_id: str
    issue_type: str
    severity: str
    title: str
    description: str
    related_requirement_id: str | None = None
    conflicting_requirement_id: str | None = None
    related_deliverable_id: str | None = None
    supporting_evidence: str | None = None
    suggested_resolution: str | None = None
    status: str
    resolved_at: datetime | None = None
    created_at: datetime


class ScopeIssueUpdateRequest(BaseModel):
    status: Literal["open", "resolved", "dismissed"]


class ReadinessCriterion(BaseModel):
    name: str
    score: float
    max_score: float
    detail: str


class ReadinessAssessmentResponse(BaseModel):
    project_id: str
    score: int = Field(..., ge=0, le=100)
    category: Literal["Not Ready", "Needs Attention", "Nearly Ready", "Ready for Approval"]
    criteria: list[ReadinessCriterion]
    deductions: list[str]
    blockers: list[str]
    recommended_actions: list[str]
    metrics: dict[str, int]
