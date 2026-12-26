from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class ProjectRiskEventRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    risk_id: str
    project_id: str
    event_type: str
    previous_status: str | None = None
    new_status: str | None = None
    explanation: str | None = None
    actor_id: str | None = None
    created_at: datetime


class ProjectRiskRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    project_id: str
    fingerprint: str
    category: str
    title: str
    description: str
    explanation: str | None = None
    probability: int
    impact: int
    risk_score: int
    severity: str
    mitigation: str | None = None
    status: str
    created_at: datetime
    updated_at: datetime


class ProjectRiskUpdateRequest(BaseModel):
    status: Literal["open", "reviewed", "resolved"] | None = None
    mitigation: str | None = Field(default=None, max_length=3000)


class ProjectRiskDashboardResponse(BaseModel):
    project_id: str
    total_open: int
    critical_and_high: int
    resolved_count: int
    risks: list[ProjectRiskRead]


class PortfolioRiskOverviewResponse(BaseModel):
    total_open: int
    critical: int
    high: int
    moderate: int
    low: int
    resolved: int
    projects_with_critical: int
    projects_with_high: int
    top_categories: dict[str, int]
    risks: list[ProjectRiskRead]
