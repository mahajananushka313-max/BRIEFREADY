from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict


class RequirementDependencyCreateRequest(BaseModel):
    source_requirement_id: str
    target_requirement_id: str
    dependency_type: Literal["depends_on", "conflicts_with", "relates_to"] = "depends_on"


class RequirementDependencyRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    project_id: str
    source_requirement_id: str
    target_requirement_id: str
    dependency_type: str
    created_at: datetime


class GraphNode(BaseModel):
    id: str
    node_type: Literal["requirement", "evidence", "deliverable", "criterion"]
    label: str
    status: str
    detail: str | None = None


class GraphEdge(BaseModel):
    id: str
    source: str
    target: str
    edge_type: str


class TraceabilityMatrixRow(BaseModel):
    requirement_id: str
    requirement_title: str
    requirement_status: str
    evidence_count: int
    verified_evidence_count: int
    deliverable_titles: list[str]
    criteria_count: int
    satisfied_criteria_count: int
    traceability_status: Literal["fully_traceable", "partial", "unlinked"]


class CoverageMetrics(BaseModel):
    total_requirements: int
    total_deliverables: int
    req_to_evidence_pct: int
    req_to_deliverable_pct: int
    deliverable_to_criteria_pct: int
    overall_traceability_pct: int
    unlinked_requirements_count: int
    orphan_deliverables_count: int


class TraceabilityResponse(BaseModel):
    project_id: str
    dependencies: list[RequirementDependencyRead]
    nodes: list[GraphNode]
    edges: list[GraphEdge]
    matrix: list[TraceabilityMatrixRow]
    coverage: CoverageMetrics
