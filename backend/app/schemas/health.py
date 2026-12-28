from datetime import datetime
from typing import Literal

from pydantic import BaseModel

HealthStatus = Literal["Healthy", "Needs Attention", "At Risk", "Blocked"]


class ProjectHealthSummary(BaseModel):
    project_id: str
    project_name: str
    project_status: str
    health_status: HealthStatus
    health_reasons: list[str]
    readiness_score: int
    requirement_count: int
    confirmed_requirements: int
    requirement_completeness_pct: int
    evidence_count: int
    verified_evidence_count: int
    evidence_verification_rate_pct: int
    open_conflicts: int
    open_clarifications: int
    deliverable_count: int
    completed_deliverables: int
    deliverable_completion_pct: int
    approval_status: str
    open_scope_issues: int
    scope_changes_count: int
    requires_reapproval: bool
    milestone_count: int = 0
    approved_milestones: int = 0
    completed_milestones_awaiting_approval: int = 0
    overdue_milestones: int = 0
    upcoming_milestones: int = 0
    updated_at: datetime


class AttentionItem(BaseModel):
    project_id: str
    project_name: str
    category: str
    severity: Literal["critical", "high", "medium"]
    title: str
    action_label: str
    target_path: str


class RecentActivityItem(BaseModel):
    id: str
    project_id: str
    project_name: str
    actor_type: str
    event_category: str
    title: str
    created_at: datetime


class PortfolioKPIs(BaseModel):
    total_projects: int
    active_projects: int
    awaiting_client_decisions: int
    average_scope_readiness: int
    unresolved_scope_issues: int
    pending_client_approvals: int
    high_risk_projects: int
    completed_deliverables: int
    total_deliverables: int


class PortfolioDashboardResponse(BaseModel):
    kpis: PortfolioKPIs
    health_distribution: dict[str, int]
    readiness_distribution: dict[str, int]
    projects: list[ProjectHealthSummary]
    attention_required: list[AttentionItem]
    recent_activity: list[RecentActivityItem]
