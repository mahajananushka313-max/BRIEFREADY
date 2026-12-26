from collections import Counter
from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.clarification import Clarification
from app.models.deliverable import Deliverable
from app.models.evidence import Evidence
from app.models.lifecycle import (
    AcceptanceCriterion,
    ProjectRisk,
    ProjectRiskEvent,
    RequirementDependency,
    ScopeChange,
)
from app.models.project import Project
from app.models.requirement import Requirement
from app.models.scope_issue import ScopeIssue
from app.schemas.risk import (
    PortfolioRiskOverviewResponse,
    ProjectRiskDashboardResponse,
    ProjectRiskEventRead,
    ProjectRiskRead,
    ProjectRiskUpdateRequest,
)
from app.services.lifecycle_service import log_activity
from app.services.scope_service import calculate_readiness


def compute_risk_score(probability: int, impact: int) -> tuple[int, str]:
    """Deterministic risk score: probability (1-5) * impact (1-5) * 4 -> 4..100."""
    p = max(1, min(5, probability))
    i = max(1, min(5, impact))
    score = p * i * 4
    if score >= 75:
        severity = "Critical"
    elif score >= 50:
        severity = "High"
    elif score >= 25:
        severity = "Moderate"
    else:
        severity = "Low"
    return score, severity


def _record_risk_event(
    db: Session,
    risk: ProjectRisk,
    event_type: str,
    previous_status: str | None,
    new_status: str | None,
    explanation: str | None,
    actor_id: str | None,
) -> None:
    db.add(
        ProjectRiskEvent(
            risk_id=risk.id,
            project_id=risk.project_id,
            event_type=event_type,
            previous_status=previous_status,
            new_status=new_status,
            explanation=explanation,
            actor_id=actor_id,
        )
    )


def assess_project_risks(db: Session, project_id: str, user_id: str | None) -> ProjectRiskDashboardResponse:
    reqs = db.query(Requirement).filter(Requirement.project_id == project_id).all()
    evs = db.query(Evidence).filter(Evidence.project_id == project_id).all()
    delivs = db.query(Deliverable).filter(Deliverable.project_id == project_id).all()
    criteria = db.query(AcceptanceCriterion).filter(AcceptanceCriterion.project_id == project_id).all()
    clarifs = db.query(Clarification).filter(Clarification.project_id == project_id).all()
    issues = db.query(ScopeIssue).filter(ScopeIssue.project_id == project_id, ScopeIssue.status == "open").all()
    changes = db.query(ScopeChange).filter(ScopeChange.project_id == project_id).all()
    deps = db.query(RequirementDependency).filter(RequirementDependency.project_id == project_id).all()
    readiness = calculate_readiness(db, project_id)

    req_by_id = {r.id: r for r in reqs}
    candidates: list[dict] = []

    open_conflicts = [i for i in issues if i.issue_type == "conflict"]
    if open_conflicts:
        candidates.append({
            "fingerprint": "scope_conflicts",
            "category": "Scope Risk",
            "title": f"{len(open_conflicts)} unresolved scope conflict(s)",
            "description": "Contradictory requirements can cause rework or delivery disputes.",
            "explanation": f"Detected {len(open_conflicts)} open conflict(s) in ScopeGuard.",
            "probability": 4,
            "impact": 5,
            "mitigation": "Review conflicting requirements with the client and confirm precedence.",
        })

    # Dependency Risk: only depends_on (incomplete prerequisite) and conflicts_with; ignore relates_to
    blocked_reqs = [
        d for d in deps
        if d.dependency_type == "depends_on"
        and d.target_requirement_id in req_by_id
        and req_by_id[d.target_requirement_id].status != "confirmed"
    ]
    conflict_deps = [d for d in deps if d.dependency_type == "conflicts_with"]
    if blocked_reqs or conflict_deps:
        p = 4 if conflict_deps or len(blocked_reqs) >= 2 else 3
        candidates.append({
            "fingerprint": "dependency_risk",
            "category": "Dependency Risk",
            "title": f"{len(blocked_reqs)} blocked dependency & {len(conflict_deps)} conflict link(s)",
            "description": "Requirements depend on unconfirmed prerequisites or have explicit conflict links.",
            "explanation": f"Found {len(blocked_reqs)} incomplete depends_on chain(s) and {len(conflict_deps)} conflicts_with link(s).",
            "probability": p,
            "impact": 4,
            "mitigation": "Confirm prerequisite requirements and resolve conflicts_with edges.",
        })

    missing_or_ambig = [r for r in reqs if r.is_information_gap or r.status in {"missing", "needs_clarification"}]
    if missing_or_ambig:
        p = 4 if len(missing_or_ambig) >= 3 else 3
        candidates.append({
            "fingerprint": "requirement_ambiguity",
            "category": "Requirement Risk",
            "title": f"{len(missing_or_ambig)} missing or ambiguous requirement(s)",
            "description": "Incomplete requirements increase the likelihood of scope misunderstanding.",
            "explanation": f"{len(missing_or_ambig)} requirement(s) are flagged as missing or needing clarification.",
            "probability": p,
            "impact": 4,
            "mitigation": "Send targeted clarification questions via the Client Portal.",
        })

    # Nuanced Evidence Risk scoring
    unsupported_evs = [e for e in evs if e.verification_status == "unsupported"]
    unverified_evs = [e for e in evs if e.verification_status != "verified"]
    if unsupported_evs:
        candidates.append({
            "fingerprint": "unverified_evidence",
            "category": "Evidence Risk",
            "title": f"{len(unsupported_evs)} unsupported & {len(unverified_evs)} unverified evidence item(s)",
            "description": "Unsupported evidence could not be matched to source documents.",
            "explanation": f"{len(unsupported_evs)} unsupported item(s) justify P=4, I=4 (High).",
            "probability": 4,
            "impact": 4,
            "mitigation": "Run EvidenceTrace verification and replace unsupported quotes.",
        })
    elif unverified_evs:
        ratio = len(unverified_evs) / len(evs)
        p, i = (3, 4) if ratio > 0.5 else (2, 3)
        candidates.append({
            "fingerprint": "unverified_evidence",
            "category": "Evidence Risk",
            "title": f"{len(unverified_evs)} unverified evidence item(s)",
            "description": "Unverified quotes have not been confirmed against source documents.",
            "explanation": f"{len(unverified_evs)}/{len(evs)} unverified ({int(ratio*100)}%) -> P={p}, I={i}.",
            "probability": p,
            "impact": i,
            "mitigation": "Run EvidenceTrace verification to confirm source passages.",
        })

    delivs_without_crit = [d for d in delivs if not any(c.deliverable_id == d.id for c in criteria)]
    if not delivs and reqs:
        candidates.append({
            "fingerprint": "missing_deliverables",
            "category": "Delivery Risk",
            "title": "No project deliverables defined",
            "description": "Requirements exist without concrete deliverables for client sign-off.",
            "explanation": f"{len(reqs)} requirement(s) defined but 0 deliverables.",
            "probability": 4,
            "impact": 4,
            "mitigation": "Define deliverables and link acceptance criteria.",
        })
    elif delivs_without_crit:
        candidates.append({
            "fingerprint": "deliverables_without_criteria",
            "category": "Delivery Risk",
            "title": f"{len(delivs_without_crit)} deliverable(s) lack acceptance criteria",
            "description": "Deliverables without measurable completion conditions risk acceptance disputes.",
            "explanation": f"{len(delivs_without_crit)} deliverable(s) have 0 acceptance criteria.",
            "probability": 3,
            "impact": 4,
            "mitigation": "Add clear acceptance criteria to each deliverable.",
        })

    open_clarifs = [c for c in clarifs if c.status == "open"]
    if open_clarifs:
        candidates.append({
            "fingerprint": "open_clarifications",
            "category": "Client Approval Risk",
            "title": f"{len(open_clarifs)} unresolved client clarification(s)",
            "description": "Brief approval is blocked until open client questions are answered.",
            "explanation": f"{len(open_clarifs)} clarification(s) remain open.",
            "probability": 3,
            "impact": 4,
            "mitigation": "Share the Client Portal link and follow up on pending questions.",
        })

    if any(c.requires_reapproval and c.status == "pending_review" for c in changes):
        candidates.append({
            "fingerprint": "pending_reapproval",
            "category": "Client Approval Risk",
            "title": "Scope change requires client reapproval",
            "description": "An approved brief has been impacted by a pending scope change.",
            "explanation": "A ScopeChange record is marked requires_reapproval=True and pending_review.",
            "probability": 4,
            "impact": 5,
            "mitigation": "Generate an updated brief version and request client reapproval.",
        })

    if reqs and readiness.score < 50:
        candidates.append({
            "fingerprint": "low_readiness",
            "category": "Technical Risk",
            "title": f"Low project readiness ({readiness.score}/100)",
            "description": "Overall ReadyCheck score indicates the project is not yet ready for build.",
            "explanation": f"ReadyCheck score is {readiness.score}/100 ({readiness.category}).",
            "probability": 4,
            "impact": 4,
            "mitigation": "Address top ReadyCheck blockers before starting implementation.",
        })

    existing_by_fp = {
        r.fingerprint: r
        for r in db.query(ProjectRisk).filter(ProjectRisk.project_id == project_id).all()
    }

    for cand in candidates:
        score, severity = compute_risk_score(cand["probability"], cand["impact"])
        fp = cand["fingerprint"]
        if fp in existing_by_fp:
            risk = existing_by_fp[fp]
            risk.title = cand["title"]
            risk.description = cand["description"]
            risk.probability = cand["probability"]
            risk.impact = cand["impact"]
            risk.risk_score = score
            risk.severity = severity
            if risk.status == "resolved":
                risk.status = "open"
                risk.explanation = f"Reopened: underlying condition returned ({cand['explanation']})"
                _record_risk_event(db, risk, "reopened", "resolved", "open", risk.explanation, user_id)
                log_activity(
                    db,
                    project_id=project_id,
                    actor_id=user_id,
                    actor_type="system",
                    event_category="risk_reopened",
                    title=f"Risk reopened: {risk.title}",
                    related_entity_type="project_risk",
                    related_entity_id=risk.id,
                )
            else:
                risk.explanation = cand["explanation"]
        else:
            risk = ProjectRisk(
                project_id=project_id,
                fingerprint=fp,
                category=cand["category"],
                title=cand["title"],
                description=cand["description"],
                explanation=cand["explanation"],
                probability=cand["probability"],
                impact=cand["impact"],
                risk_score=score,
                severity=severity,
                mitigation=cand["mitigation"],
                status="open",
            )
            db.add(risk)
            db.flush()
            _record_risk_event(db, risk, "created", None, "open", cand["explanation"], user_id)

    db.commit()
    return get_risk_dashboard(db, project_id)


def get_risk_dashboard(db: Session, project_id: str) -> ProjectRiskDashboardResponse:
    risks = (
        db.query(ProjectRisk)
        .filter(ProjectRisk.project_id == project_id)
        .order_by(ProjectRisk.risk_score.desc(), ProjectRisk.created_at.desc())
        .all()
    )
    return ProjectRiskDashboardResponse(
        project_id=project_id,
        total_open=sum(1 for r in risks if r.status != "resolved"),
        critical_and_high=sum(1 for r in risks if r.status != "resolved" and r.severity in {"Critical", "High"}),
        resolved_count=sum(1 for r in risks if r.status == "resolved"),
        risks=[ProjectRiskRead.model_validate(r) for r in risks],
    )


def get_risk_history(db: Session, risk_id: str) -> list[ProjectRiskEventRead]:
    events = (
        db.query(ProjectRiskEvent)
        .filter(ProjectRiskEvent.risk_id == risk_id)
        .order_by(ProjectRiskEvent.created_at.desc())
        .all()
    )
    return [ProjectRiskEventRead.model_validate(e) for e in events]


def update_risk(
    db: Session, risk_id: str, payload: ProjectRiskUpdateRequest, user_id: str | None
) -> ProjectRisk:
    risk = db.query(ProjectRisk).filter(ProjectRisk.id == risk_id).first()
    if not risk:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Risk not found")

    prev_status = risk.status
    if payload.status is not None and payload.status != prev_status:
        risk.status = payload.status
        _record_risk_event(db, risk, payload.status, prev_status, payload.status, f"Status changed to {payload.status}", user_id)
    if payload.mitigation is not None and payload.mitigation != risk.mitigation:
        risk.mitigation = payload.mitigation
        _record_risk_event(db, risk, "mitigation_updated", risk.status, risk.status, "Mitigation plan updated", user_id)

    log_activity(
        db,
        project_id=risk.project_id,
        actor_id=user_id,
        actor_type="owner",
        event_category="risk_updated",
        title=f"Risk {risk.status}: {risk.title}",
        related_entity_type="project_risk",
        related_entity_id=risk.id,
    )
    db.commit()
    db.refresh(risk)
    return risk


def get_portfolio_risk_overview(
    db: Session,
    user_id: str,
    is_admin: bool = False,
    severity_filter: str | None = None,
    category_filter: str | None = None,
) -> PortfolioRiskOverviewResponse:
    proj_q = db.query(Project.id)
    if not is_admin:
        proj_q = proj_q.filter(Project.user_id == user_id)
    project_ids = [row[0] for row in proj_q.all()]
    if not project_ids:
        return PortfolioRiskOverviewResponse(
            total_open=0, critical=0, high=0, moderate=0, low=0, resolved=0,
            projects_with_critical=0, projects_with_high=0, top_categories={}, risks=[],
        )

    risks = (
        db.query(ProjectRisk)
        .filter(ProjectRisk.project_id.in_(project_ids))
        .order_by(ProjectRisk.risk_score.desc())
        .all()
    )
    open_risks = [r for r in risks if r.status != "resolved"]
    filtered = [
        r for r in risks
        if (not severity_filter or r.severity == severity_filter)
        and (not category_filter or r.category == category_filter)
    ]

    return PortfolioRiskOverviewResponse(
        total_open=len(open_risks),
        critical=sum(1 for r in open_risks if r.severity == "Critical"),
        high=sum(1 for r in open_risks if r.severity == "High"),
        moderate=sum(1 for r in open_risks if r.severity == "Moderate"),
        low=sum(1 for r in open_risks if r.severity == "Low"),
        resolved=sum(1 for r in risks if r.status == "resolved"),
        projects_with_critical=len({r.project_id for r in open_risks if r.severity == "Critical"}),
        projects_with_high=len({r.project_id for r in open_risks if r.severity == "High"}),
        top_categories=dict(Counter(r.category for r in open_risks)),
        risks=[ProjectRiskRead.model_validate(r) for r in filtered[:25]],
    )
