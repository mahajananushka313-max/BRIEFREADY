from collections import defaultdict
from sqlalchemy.orm import Session

from app.models.brief import Brief
from app.models.clarification import Clarification
from app.models.client_share import ApprovalRecord
from app.models.deliverable import Deliverable
from app.models.evidence import Evidence
from app.models.lifecycle import ProjectActivityEvent, ScopeChange
from app.models.project import Project
from app.models.requirement import Requirement
from app.models.scope_issue import ScopeIssue
from app.schemas.health import (
    AttentionItem,
    HealthStatus,
    PortfolioDashboardResponse,
    PortfolioKPIs,
    ProjectHealthSummary,
    RecentActivityItem,
)
from app.services.scope_service import calculate_readiness


def _compute_health_status(
    *,
    readiness_score: int,
    total_reqs: int,
    open_conflicts: int,
    critical_issues: int,
    open_clarifications: int,
    open_scope_issues: int,
    requires_reapproval: bool,
    unverified_evidence: int,
    total_evidence: int,
) -> tuple[HealthStatus, list[str]]:
    """
    Deterministic, documented project health rules:
    - Blocked: open_conflicts > 0 OR critical_issues > 0 OR (total_reqs > 0 and readiness_score < 40)
    - At Risk: readiness_score < 70 OR open_clarifications >= 3 OR requires_reapproval OR (total_evidence > 0 and unverified_evidence / total_evidence > 0.5)
    - Needs Attention: readiness_score < 90 OR open_clarifications > 0 OR open_scope_issues > 0
    - Healthy: readiness_score >= 90 AND no open conflicts, clarifications, or scope issues
    """
    reasons: list[str] = []

    if open_conflicts > 0:
        reasons.append(f"{open_conflicts} unresolved scope conflict(s)")
    if critical_issues > 0:
        reasons.append(f"{critical_issues} critical scope issue(s)")
    if total_reqs > 0 and readiness_score < 40:
        reasons.append(f"Low ReadyCheck score ({readiness_score}/100)")
    if reasons:
        return "Blocked", reasons

    if readiness_score < 70:
        reasons.append(f"ReadyCheck score below 70 ({readiness_score}/100)")
    if open_clarifications >= 3:
        reasons.append(f"{open_clarifications} open client clarifications")
    if requires_reapproval:
        reasons.append("Scope change requires client reapproval")
    if total_evidence > 0 and (unverified_evidence / total_evidence) > 0.5:
        reasons.append(f"{unverified_evidence}/{total_evidence} evidence items unverified")
    if reasons:
        return "At Risk", reasons

    if readiness_score < 90:
        reasons.append(f"ReadyCheck score {readiness_score}/100 (target 90+)")
    if open_clarifications > 0:
        reasons.append(f"{open_clarifications} open clarification(s)")
    if open_scope_issues > 0:
        reasons.append(f"{open_scope_issues} open scope issue(s)")
    if reasons:
        return "Needs Attention", reasons

    return "Healthy", ["All readiness, evidence, and clarification checks satisfied"]


def get_project_health(db: Session, project: Project) -> ProjectHealthSummary:
    readiness = calculate_readiness(db, project.id)
    reqs = db.query(Requirement).filter(Requirement.project_id == project.id).all()
    evs = db.query(Evidence).filter(Evidence.project_id == project.id).all()
    delivs = db.query(Deliverable).filter(Deliverable.project_id == project.id).all()
    issues = db.query(ScopeIssue).filter(ScopeIssue.project_id == project.id, ScopeIssue.status == "open").all()
    changes = db.query(ScopeChange).filter(ScopeChange.project_id == project.id).all()
    latest_approval = (
        db.query(ApprovalRecord)
        .filter(ApprovalRecord.project_id == project.id)
        .order_by(ApprovalRecord.created_at.desc())
        .first()
    )

    total_reqs = len(reqs)
    confirmed_reqs = sum(1 for r in reqs if r.status == "confirmed" and not r.is_information_gap)
    req_pct = int(round((confirmed_reqs / total_reqs) * 100)) if total_reqs else 0

    total_ev = len(evs)
    verified_ev = sum(1 for e in evs if e.verification_status == "verified")
    ev_pct = int(round((verified_ev / total_ev) * 100)) if total_ev else 0

    total_deliv = len(delivs)
    completed_deliv = sum(1 for d in delivs if d.status == "completed")
    deliv_pct = int(round((completed_deliv / total_deliv) * 100)) if total_deliv else 0

    open_conflicts = sum(1 for i in issues if i.issue_type == "conflict")
    critical_issues = sum(1 for i in issues if i.severity == "critical")
    open_clarifs = readiness.metrics.get("open_clarifications", 0)
    requires_reapproval = any(c.requires_reapproval and c.status == "pending_review" for c in changes)

    health_status, reasons = _compute_health_status(
        readiness_score=readiness.score,
        total_reqs=total_reqs,
        open_conflicts=open_conflicts,
        critical_issues=critical_issues,
        open_clarifications=open_clarifs,
        open_scope_issues=len(issues),
        requires_reapproval=requires_reapproval,
        unverified_evidence=total_ev - verified_ev,
        total_evidence=total_ev,
    )

    from datetime import datetime, timedelta, timezone
    from app.models.milestone import Milestone

    milestones = db.query(Milestone).filter(Milestone.project_id == project.id).all()
    ms_count = len(milestones)
    ms_approved = sum(1 for m in milestones if m.status == "approved")
    ms_awaiting = sum(1 for m in milestones if m.status == "completed")
    now_utc = datetime.now(timezone.utc)
    soon_utc = now_utc + timedelta(days=3)
    ms_overdue = 0
    ms_upcoming = 0
    for m in milestones:
        if m.target_date and m.status != "approved":
            td = m.target_date if m.target_date.tzinfo is not None else m.target_date.replace(tzinfo=timezone.utc)
            if td < now_utc:
                ms_overdue += 1
            elif td <= soon_utc:
                ms_upcoming += 1

    if ms_overdue > 0:
        reasons.append(f"{ms_overdue} milestone(s) overdue.")
        if health_status == "Healthy":
            health_status = "At Risk" if ms_overdue >= 2 else "Needs Attention"
    if ms_awaiting > 0:
        reasons.append(f"{ms_awaiting} completed milestone(s) awaiting client approval.")
    if ms_upcoming > 0:
        reasons.append(f"{ms_upcoming} milestone deadline(s) approaching within 3 days.")

    return ProjectHealthSummary(
        project_id=project.id,
        project_name=project.name,
        project_status=project.status,
        health_status=health_status,
        health_reasons=reasons,
        readiness_score=readiness.score,
        requirement_count=total_reqs,
        confirmed_requirements=confirmed_reqs,
        requirement_completeness_pct=req_pct,
        evidence_count=total_ev,
        verified_evidence_count=verified_ev,
        evidence_verification_rate_pct=ev_pct,
        open_conflicts=open_conflicts,
        open_clarifications=open_clarifs,
        deliverable_count=total_deliv,
        completed_deliverables=completed_deliv,
        deliverable_completion_pct=deliv_pct,
        approval_status=latest_approval.status if latest_approval else "draft",
        open_scope_issues=len(issues),
        scope_changes_count=len(changes),
        requires_reapproval=requires_reapproval,
        milestone_count=ms_count,
        approved_milestones=ms_approved,
        completed_milestones_awaiting_approval=ms_awaiting,
        overdue_milestones=ms_overdue,
        upcoming_milestones=ms_upcoming,
        updated_at=project.updated_at,
    )


def get_portfolio_dashboard(
    db: Session,
    user_id: str,
    is_admin: bool = False,
    status_filter: str | None = None,
    health_filter: str | None = None,
) -> PortfolioDashboardResponse:
    q = db.query(Project)
    if not is_admin:
        q = q.filter(Project.user_id == user_id)
    if status_filter:
        q = q.filter(Project.status == status_filter)
    projects = q.order_by(Project.updated_at.desc()).all()

    if not projects:
        return PortfolioDashboardResponse(
            kpis=PortfolioKPIs(
                total_projects=0,
                active_projects=0,
                awaiting_client_decisions=0,
                average_scope_readiness=0,
                unresolved_scope_issues=0,
                pending_client_approvals=0,
                high_risk_projects=0,
                completed_deliverables=0,
                total_deliverables=0,
            ),
            health_distribution={"Healthy": 0, "Needs Attention": 0, "At Risk": 0, "Blocked": 0},
            readiness_distribution={"0-39": 0, "40-69": 0, "70-89": 0, "90-100": 0},
            projects=[],
            attention_required=[],
            recent_activity=[],
        )

    project_ids = [p.id for p in projects]
    project_map = {p.id: p for p in projects}

    # Batch queries to avoid N+1
    summaries = [get_project_health(db, p) for p in projects]
    if health_filter:
        summaries = [s for s in summaries if s.health_status == health_filter]

    health_dist = {"Healthy": 0, "Needs Attention": 0, "At Risk": 0, "Blocked": 0}
    readiness_dist = {"0-39": 0, "40-69": 0, "70-89": 0, "90-100": 0}
    attention: list[AttentionItem] = []

    for s in summaries:
        health_dist[s.health_status] = health_dist.get(s.health_status, 0) + 1
        if s.readiness_score < 40:
            readiness_dist["0-39"] += 1
        elif s.readiness_score < 70:
            readiness_dist["40-69"] += 1
        elif s.readiness_score < 90:
            readiness_dist["70-89"] += 1
        else:
            readiness_dist["90-100"] += 1

        if s.open_conflicts > 0:
            attention.append(
                AttentionItem(
                    project_id=s.project_id,
                    project_name=s.project_name,
                    category="conflict",
                    severity="critical",
                    title=f"{s.open_conflicts} unresolved scope conflict(s)",
                    action_label="Resolve Conflict",
                    target_path=f"/projects/{s.project_id}",
                )
            )
        if s.open_clarifications > 0:
            attention.append(
                AttentionItem(
                    project_id=s.project_id,
                    project_name=s.project_name,
                    category="clarification",
                    severity="high",
                    title=f"{s.open_clarifications} unanswered client clarification(s)",
                    action_label="Open Client Portal",
                    target_path=f"/projects/{s.project_id}",
                )
            )
        if s.requires_reapproval:
            attention.append(
                AttentionItem(
                    project_id=s.project_id,
                    project_name=s.project_name,
                    category="reapproval",
                    severity="high",
                    title="Scope change requires client reapproval",
                    action_label="Review Change",
                    target_path=f"/projects/{s.project_id}",
                )
            )

    events = (
        db.query(ProjectActivityEvent)
        .filter(ProjectActivityEvent.project_id.in_(project_ids))
        .order_by(ProjectActivityEvent.created_at.desc())
        .limit(15)
        .all()
    )
    recent_activity = [
        RecentActivityItem(
            id=e.id,
            project_id=e.project_id,
            project_name=project_map[e.project_id].name if e.project_id in project_map else "Project",
            actor_type=e.actor_type,
            event_category=e.event_category,
            title=e.title,
            created_at=e.created_at,
        )
        for e in events
    ]

    total_projects = len(summaries)
    avg_readiness = int(round(sum(s.readiness_score for s in summaries) / total_projects)) if total_projects else 0

    kpis = PortfolioKPIs(
        total_projects=total_projects,
        active_projects=sum(1 for s in summaries if s.project_status != "approved"),
        awaiting_client_decisions=sum(1 for s in summaries if s.open_clarifications > 0),
        average_scope_readiness=avg_readiness,
        unresolved_scope_issues=sum(s.open_scope_issues for s in summaries),
        pending_client_approvals=sum(1 for s in summaries if s.approval_status != "approved"),
        high_risk_projects=sum(1 for s in summaries if s.health_status in {"At Risk", "Blocked"}),
        completed_deliverables=sum(s.completed_deliverables for s in summaries),
        total_deliverables=sum(s.deliverable_count for s in summaries),
    )

    return PortfolioDashboardResponse(
        kpis=kpis,
        health_distribution=health_dist,
        readiness_distribution=readiness_dist,
        projects=summaries,
        attention_required=attention[:12],
        recent_activity=recent_activity,
    )
