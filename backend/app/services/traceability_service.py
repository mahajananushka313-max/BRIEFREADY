from collections import defaultdict
from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.deliverable import Deliverable
from app.models.evidence import Evidence
from app.models.lifecycle import AcceptanceCriterion, RequirementDependency
from app.models.requirement import Requirement
from app.schemas.traceability import (
    CoverageMetrics,
    GraphEdge,
    GraphNode,
    RequirementDependencyCreateRequest,
    RequirementDependencyRead,
    TraceabilityMatrixRow,
    TraceabilityResponse,
)
from app.services.lifecycle_service import log_activity


def _has_depends_on_path(db: Session, project_id: str, start_id: str, target_id: str) -> bool:
    """BFS to check if target_id is reachable from start_id via existing depends_on edges."""
    deps = (
        db.query(RequirementDependency)
        .filter(
            RequirementDependency.project_id == project_id,
            RequirementDependency.dependency_type == "depends_on",
        )
        .all()
    )
    adj: dict[str, list[str]] = defaultdict(list)
    for d in deps:
        adj[d.source_requirement_id].append(d.target_requirement_id)

    visited = set()
    stack = [start_id]
    while stack:
        curr = stack.pop()
        if curr == target_id:
            return True
        if curr in visited:
            continue
        visited.add(curr)
        stack.extend(adj.get(curr, []))
    return False


def create_dependency(
    db: Session, project_id: str, user_id: str | None, payload: RequirementDependencyCreateRequest
) -> RequirementDependency:
    if payload.source_requirement_id == payload.target_requirement_id:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="A requirement cannot depend on itself.",
        )

    src = (
        db.query(Requirement)
        .filter(Requirement.id == payload.source_requirement_id, Requirement.project_id == project_id)
        .first()
    )
    tgt = (
        db.query(Requirement)
        .filter(Requirement.id == payload.target_requirement_id, Requirement.project_id == project_id)
        .first()
    )
    if not src or not tgt:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Both requirements must exist within the same project.",
        )

    existing = (
        db.query(RequirementDependency)
        .filter(
            RequirementDependency.project_id == project_id,
            RequirementDependency.source_requirement_id == payload.source_requirement_id,
            RequirementDependency.target_requirement_id == payload.target_requirement_id,
            RequirementDependency.dependency_type == payload.dependency_type,
        )
        .first()
    )
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This requirement relationship already exists.",
        )

    if payload.dependency_type == "depends_on" and _has_depends_on_path(
        db, project_id, payload.target_requirement_id, payload.source_requirement_id
    ):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Circular dependency detected: this would create a cycle in depends_on relationships.",
        )

    dep = RequirementDependency(
        project_id=project_id,
        source_requirement_id=payload.source_requirement_id,
        target_requirement_id=payload.target_requirement_id,
        dependency_type=payload.dependency_type,
    )
    db.add(dep)
    db.flush()
    log_activity(
        db,
        project_id=project_id,
        actor_id=user_id,
        actor_type="owner",
        event_category="requirement_dependency",
        title=f"Linked '{src.title}' ({payload.dependency_type}) '{tgt.title}'",
        related_entity_type="requirement_dependency",
        related_entity_id=dep.id,
    )
    db.commit()
    db.refresh(dep)
    return dep


def delete_dependency(db: Session, dependency_id: str, user_id: str | None) -> None:
    dep = db.query(RequirementDependency).filter(RequirementDependency.id == dependency_id).first()
    if not dep:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Dependency not found")
    project_id = dep.project_id
    db.delete(dep)
    log_activity(
        db,
        project_id=project_id,
        actor_id=user_id,
        actor_type="owner",
        event_category="requirement_dependency",
        title="Removed requirement dependency",
    )
    db.commit()


def get_project_traceability(db: Session, project_id: str) -> TraceabilityResponse:
    reqs = db.query(Requirement).filter(Requirement.project_id == project_id).all()
    evs = db.query(Evidence).filter(Evidence.project_id == project_id).all()
    delivs = db.query(Deliverable).filter(Deliverable.project_id == project_id).all()
    criteria = db.query(AcceptanceCriterion).filter(AcceptanceCriterion.project_id == project_id).all()
    deps = db.query(RequirementDependency).filter(RequirementDependency.project_id == project_id).all()

    ev_by_req: dict[str, list[Evidence]] = defaultdict(list)
    for e in evs:
        ev_by_req[e.requirement_id].append(e)

    deliv_by_id = {d.id: d for d in delivs}
    crit_by_req: dict[str, list[AcceptanceCriterion]] = defaultdict(list)
    crit_by_deliv: dict[str, list[AcceptanceCriterion]] = defaultdict(list)
    for c in criteria:
        if c.requirement_id:
            crit_by_req[c.requirement_id].append(c)
        crit_by_deliv[c.deliverable_id].append(c)

    nodes: list[GraphNode] = []
    edges: list[GraphEdge] = []

    for r in reqs:
        nodes.append(GraphNode(id=f"req:{r.id}", node_type="requirement", label=r.title, status=r.status, detail=r.description))
    for e in evs:
        nodes.append(
            GraphNode(
                id=f"ev:{e.id}",
                node_type="evidence",
                label=e.excerpt[:50] + ("..." if len(e.excerpt) > 50 else ""),
                status=e.verification_status,
                detail=e.location_label,
            )
        )
        edges.append(GraphEdge(id=f"edge:ev:{e.id}", source=f"ev:{e.id}", target=f"req:{e.requirement_id}", edge_type="supports"))
    for d in delivs:
        nodes.append(GraphNode(id=f"deliv:{d.id}", node_type="deliverable", label=d.title, status=d.status, detail=d.description))
    for c in criteria:
        nodes.append(GraphNode(id=f"crit:{c.id}", node_type="criterion", label=c.title, status=c.status, detail=c.expected_outcome))
        edges.append(GraphEdge(id=f"edge:crit-deliv:{c.id}", source=f"deliv:{c.deliverable_id}", target=f"crit:{c.id}", edge_type="verified_by"))
        if c.requirement_id:
            edges.append(GraphEdge(id=f"edge:req-deliv:{c.id}", source=f"req:{c.requirement_id}", target=f"deliv:{c.deliverable_id}", edge_type="fulfilled_by"))

    for dep in deps:
        edges.append(
            GraphEdge(
                id=f"dep:{dep.id}",
                source=f"req:{dep.source_requirement_id}",
                target=f"req:{dep.target_requirement_id}",
                edge_type=dep.dependency_type,
            )
        )

    matrix: list[TraceabilityMatrixRow] = []
    reqs_with_verified_ev = 0
    reqs_with_deliv = 0
    reqs_fully_covered = 0
    unlinked_reqs = 0
    linked_deliv_ids = set()

    for r in reqs:
        r_evs = ev_by_req.get(r.id, [])
        verified_ev = sum(1 for e in r_evs if e.verification_status == "verified")
        r_crits = crit_by_req.get(r.id, [])
        deliv_ids = {c.deliverable_id for c in r_crits if c.deliverable_id in deliv_by_id}
        linked_deliv_ids.update(deliv_ids)
        deliv_titles = [deliv_by_id[did].title for did in deliv_ids]
        satisfied_crits = sum(1 for c in r_crits if c.status == "satisfied")

        if verified_ev > 0:
            reqs_with_verified_ev += 1
        if deliv_titles:
            reqs_with_deliv += 1
        if verified_ev > 0 and deliv_titles:
            reqs_fully_covered += 1
            t_status = "fully_traceable"
        elif r_evs or deliv_titles:
            t_status = "partial"
        else:
            t_status = "unlinked"
            unlinked_reqs += 1

        matrix.append(
            TraceabilityMatrixRow(
                requirement_id=r.id,
                requirement_title=r.title,
                requirement_status=r.status,
                evidence_count=len(r_evs),
                verified_evidence_count=verified_ev,
                deliverable_titles=deliv_titles,
                criteria_count=len(r_crits),
                satisfied_criteria_count=satisfied_crits,
                traceability_status=t_status,
            )
        )

    total_reqs = len(reqs)
    total_delivs = len(delivs)
    delivs_with_crit = sum(1 for d in delivs if len(crit_by_deliv.get(d.id, [])) > 0)
    orphan_delivs = sum(1 for d in delivs if d.id not in linked_deliv_ids)

    coverage = CoverageMetrics(
        total_requirements=total_reqs,
        total_deliverables=total_delivs,
        req_to_evidence_pct=int(round((reqs_with_verified_ev / total_reqs) * 100)) if total_reqs else 0,
        req_to_deliverable_pct=int(round((reqs_with_deliv / total_reqs) * 100)) if total_reqs else 0,
        deliverable_to_criteria_pct=int(round((delivs_with_crit / total_delivs) * 100)) if total_delivs else 0,
        overall_traceability_pct=int(round((reqs_fully_covered / total_reqs) * 100)) if total_reqs else 0,
        unlinked_requirements_count=unlinked_reqs,
        orphan_deliverables_count=orphan_delivs,
    )

    return TraceabilityResponse(
        project_id=project_id,
        dependencies=[RequirementDependencyRead.model_validate(d) for d in deps],
        nodes=nodes,
        edges=edges,
        matrix=matrix,
        coverage=coverage,
    )
