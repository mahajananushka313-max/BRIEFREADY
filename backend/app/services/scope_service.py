from datetime import datetime, timezone

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.clarification import Clarification
from app.models.deliverable import Deliverable
from app.models.evidence import Evidence
from app.models.requirement import Requirement
from app.models.scope_issue import ScopeIssue
from app.schemas.scope import ReadinessAssessmentResponse, ReadinessCriterion

CONFLICT_PAIRS: list[tuple[set[str], set[str], str]] = [
    (
        {"offline", "no internet", "without internet", "local-only"},
        {"cloud-only", "live cloud", "always online", "requires internet"},
        "Offline capability vs. always-online cloud requirement",
    ),
    (
        {"ios only", "ios-only", "apple only"},
        {"android only", "android-only", "cross-platform"},
        "Platform exclusivity conflict (iOS-only vs. Android/cross-platform)",
    ),
    (
        {"fixed price", "fixed budget", "strictly capped"},
        {"unlimited scope", "open-ended", "flexible scope"},
        "Fixed-budget constraint vs. open-ended scope",
    ),
    (
        {"no authentication", "anonymous", "no login"},
        {"role-based", "sso", "oauth", "login required", "authentication required"},
        "Anonymous access vs. authenticated access control",
    ),
]


def _text_of(req: Requirement) -> str:
    return f"{req.title} {req.description or ''}".lower()


def analyze_project_scope(db: Session, project_id: str) -> list[ScopeIssue]:
    """Run deterministic ScopeGuard analysis over requirements, deliverables, and clarifications."""
    requirements = db.query(Requirement).filter(Requirement.project_id == project_id).all()
    deliverables = db.query(Deliverable).filter(Deliverable.project_id == project_id).all()
    clarifications = db.query(Clarification).filter(Clarification.project_id == project_id).all()

    existing = db.query(ScopeIssue).filter(ScopeIssue.project_id == project_id).all()
    resolved_keys = {
        (i.issue_type, i.related_requirement_id, i.conflicting_requirement_id, i.title)
        for i in existing
        if i.status in {"resolved", "dismissed"}
    }

    # Remove old open issues so we regenerate a clean, non-duplicated set
    for issue in existing:
        if issue.status == "open":
            db.delete(issue)
    db.flush()

    if not requirements and not deliverables and not clarifications:
        db.commit()
        return []

    detected: list[ScopeIssue] = []

    def add_issue(
        issue_type: str,
        severity: str,
        title: str,
        description: str,
        suggested_resolution: str,
        req_id: str | None = None,
        conflict_req_id: str | None = None,
        deliv_id: str | None = None,
        evidence: str | None = None,
    ) -> None:
        key = (issue_type, req_id, conflict_req_id, title)
        if key in resolved_keys:
            return
        detected.append(
            ScopeIssue(
                project_id=project_id,
                issue_type=issue_type,
                severity=severity,
                title=title,
                description=description,
                related_requirement_id=req_id,
                conflicting_requirement_id=conflict_req_id,
                related_deliverable_id=deliv_id,
                supporting_evidence=evidence,
                suggested_resolution=suggested_resolution,
                status="open",
            )
        )

    # 1. Missing & ambiguous requirements
    for req in requirements:
        if req.is_information_gap or req.status == "missing":
            add_issue(
                issue_type="missing_requirement",
                severity="high" if req.priority == "high" else "medium",
                title=f"Missing information: {req.title}",
                description=req.description or "This requirement was flagged as an information gap.",
                suggested_resolution="Send a clarification question to the client to define this requirement.",
                req_id=req.id,
            )
        elif req.status == "needs_clarification":
            add_issue(
                issue_type="ambiguous_requirement",
                severity="medium",
                title=f"Ambiguous requirement: {req.title}",
                description=req.description or "Requirement needs client clarification before implementation.",
                suggested_resolution="Clarify exact acceptance criteria and expected behavior with the client.",
                req_id=req.id,
            )

    # 2. Pairwise conflict detection
    for i in range(len(requirements)):
        for j in range(i + 1, len(requirements)):
            r1, r2 = requirements[i], requirements[j]
            t1, t2 = _text_of(r1), _text_of(r2)
            for set_a, set_b, label in CONFLICT_PAIRS:
                match_ab = any(k in t1 for k in set_a) and any(k in t2 for k in set_b)
                match_ba = any(k in t1 for k in set_b) and any(k in t2 for k in set_a)
                if match_ab or match_ba:
                    add_issue(
                        issue_type="conflict",
                        severity="critical",
                        title=f"Scope conflict: {label}",
                        description=f"'{r1.title}' conflicts with '{r2.title}'. Neither was auto-deleted so you can decide.",
                        suggested_resolution="Confirm with the client which requirement takes precedence and update the other.",
                        req_id=r1.id,
                        conflict_req_id=r2.id,
                        evidence=f"Req A: {r1.title} | Req B: {r2.title}",
                    )

    # 3. Deliverable checks
    if not deliverables:
        add_issue(
            issue_type="undefined_deliverable",
            severity="high",
            title="No project deliverables defined",
            description="At least one concrete deliverable is needed before client sign-off.",
            suggested_resolution="Define deliverables corresponding to the confirmed requirements.",
        )
    else:
        for d in deliverables:
            if not (d.description or "").strip():
                add_issue(
                    issue_type="undefined_deliverable",
                    severity="low",
                    title=f"Deliverable lacks description: {d.title}",
                    description="Deliverable has no acceptance or scope description.",
                    suggested_resolution="Add clear scope and completion criteria to this deliverable.",
                    deliv_id=d.id,
                )

    # 4. Technical constraints / acceptance criteria checks
    categories = {r.category.lower() for r in requirements}
    if requirements and not ({"constraint", "technical", "non_functional"} & categories):
        add_issue(
            issue_type="unspecified_constraint",
            severity="medium",
            title="No technical constraints or non-functional requirements",
            description="Performance, security, hosting, or compliance constraints have not been specified.",
            suggested_resolution="Confirm hosting, security, and performance expectations with the client.",
        )

    # 5. Unresolved client decisions
    open_clarifications = [c for c in clarifications if c.status == "open"]
    if open_clarifications:
        add_issue(
            issue_type="unresolved_decision",
            severity="high" if any(c.priority == "high" for c in open_clarifications) else "medium",
            title=f"{len(open_clarifications)} unresolved client clarification(s)",
            description="Open clarification questions must be answered before final brief approval.",
            suggested_resolution="Share the client portal link so the client can answer pending questions.",
        )

    # 6. Semantic contradiction detection (complementary to deterministic CONFLICT_PAIRS; non-destructive on AI failure)
    _detect_semantic_contradictions(db, requirements, detected, add_issue)

    for issue in detected:
        db.add(issue)
    db.commit()
    return db.query(ScopeIssue).filter(ScopeIssue.project_id == project_id).order_by(ScopeIssue.created_at.desc()).all()


def _detect_semantic_contradictions(
    db: Session,
    requirements: list[Requirement],
    detected: list[ScopeIssue],
    add_issue,
) -> None:
    """Detect semantic contradictions across active requirements using Gemini without failing on AI errors."""
    if len(requirements) < 2:
        return

    from app.ai.gemini_client import GeminiClient, _strip_markdown_fences, is_demo_mode
    from app.services.settings_service import get_effective_api_key, get_or_create_settings
    import json
    import logging

    app_cfg = get_or_create_settings(db)
    effective_key = get_effective_api_key(app_cfg)
    if is_demo_mode(app_cfg.ai_mode) or not effective_key:
        return

    existing_pairs = {
        tuple(sorted((i.related_requirement_id, i.conflicting_requirement_id)))
        for i in detected
        if i.issue_type == "conflict" and i.related_requirement_id and i.conflicting_requirement_id
    }
    req_by_id = {r.id: r for r in requirements}
    req_lines = "\n".join(
        f"- id={r.id} | status={r.status} | title={r.title} | desc={r.description or ''}"
        for r in requirements[:25]
    )
    prompt = (
        "Analyze these project requirements for genuine SEMANTIC CONTRADICTIONS "
        "(opposing functionality, incompatible technical constraints, conflicting deadlines, budgets, or permissions). "
        "Do NOT flag mere differences, additions, or explicitly confirmed updates as contradictions.\n\n"
        f"REQUIREMENTS:\n{req_lines}\n\n"
        "Return ONLY valid JSON array (empty [] if none): "
        '[{"req_a_id": "string", "req_b_id": "string", "severity": "high|medium", '
        '"title": "string", "description": "string", "suggested_resolution": "string"}]'
    )
    try:
        gemini = GeminiClient(api_key=effective_key, model=app_cfg.gemini_model)
        parsed = json.loads(_strip_markdown_fences(gemini.generate_text(prompt)))
        if not isinstance(parsed, list):
            return
        for item in parsed[:10]:
            a_id = str(item.get("req_a_id") or "")
            b_id = str(item.get("req_b_id") or "")
            if not a_id or not b_id or a_id == b_id or a_id not in req_by_id or b_id not in req_by_id:
                continue
            pair = tuple(sorted((a_id, b_id)))
            if pair in existing_pairs:
                continue
            existing_pairs.add(pair)
            ev_a = db.query(Evidence).filter(Evidence.requirement_id == a_id).first()
            ev_b = db.query(Evidence).filter(Evidence.requirement_id == b_id).first()
            ev_parts = [e.excerpt for e in (ev_a, ev_b) if e and e.excerpt]
            add_issue(
                issue_type="conflict",
                severity="high" if item.get("severity") == "high" else "medium",
                title=str(item.get("title") or "Semantic requirement contradiction")[:255],
                description=str(item.get("description") or "Requirements appear semantically incompatible."),
                suggested_resolution=str(
                    item.get("suggested_resolution") or "Clarify with the client which requirement takes precedence."
                ),
                req_id=a_id,
                conflict_req_id=b_id,
                evidence=" | ".join(ev_parts) if ev_parts else None,
            )
    except Exception as exc:
        logging.getLogger(__name__).warning("Semantic contradiction detection skipped: %s", type(exc).__name__)


def update_scope_issue_status(db: Session, issue_id: str, new_status: str) -> ScopeIssue:
    issue = db.query(ScopeIssue).filter(ScopeIssue.id == issue_id).first()
    if not issue:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Scope issue not found")
    issue.status = new_status
    issue.resolved_at = datetime.now(timezone.utc) if new_status in {"resolved", "dismissed"} else None
    db.commit()
    db.refresh(issue)
    return issue


def calculate_readiness(db: Session, project_id: str) -> ReadinessAssessmentResponse:
    """Deterministic, documented ReadyCheck scoring (0-100) based on actual project data."""
    requirements = db.query(Requirement).filter(Requirement.project_id == project_id).all()
    evidence_items = db.query(Evidence).filter(Evidence.project_id == project_id).all()
    clarifications = db.query(Clarification).filter(Clarification.project_id == project_id).all()
    deliverables = db.query(Deliverable).filter(Deliverable.project_id == project_id).all()
    open_issues = (
        db.query(ScopeIssue)
        .filter(ScopeIssue.project_id == project_id, ScopeIssue.status == "open")
        .all()
    )

    total_reqs = len(requirements)
    confirmed_reqs = sum(1 for r in requirements if r.status == "confirmed" and not r.is_information_gap)
    missing_reqs = sum(1 for r in requirements if r.is_information_gap or r.status == "missing")
    ambiguous_reqs = sum(1 for r in requirements if r.status == "needs_clarification")
    verified_ev = sum(1 for e in evidence_items if e.verification_status == "verified")
    unverified_ev = len(evidence_items) - verified_ev
    open_clarifs = sum(1 for c in clarifications if c.status == "open")
    open_conflicts = sum(1 for i in open_issues if i.issue_type == "conflict")
    critical_issues = sum(1 for i in open_issues if i.severity == "critical")

    deductions: list[str] = []
    blockers: list[str] = []
    actions: list[str] = []

    if total_reqs == 0:
        return ReadinessAssessmentResponse(
            project_id=project_id,
            score=0,
            category="Not Ready",
            criteria=[],
            deductions=["No requirements extracted yet (-25 pts)"],
            blockers=["No requirements defined"],
            recommended_actions=["Upload a source document and run AI analysis"],
            metrics={
                "total_requirements": 0,
                "confirmed_requirements": 0,
                "missing_requirements": 0,
                "ambiguous_requirements": 0,
                "verified_evidence": 0,
                "open_clarifications": open_clarifs,
                "open_conflicts": open_conflicts,
            },
        )

    # 1. Requirement Completeness (25 pts)
    comp_score = round(25.0 * (confirmed_reqs / total_reqs), 1)
    if missing_reqs > 0:
        deductions.append(f"{missing_reqs} missing requirement(s) / information gap(s)")
        actions.append("Resolve missing requirements via client clarifications")

    # 2. Requirement Clarity (15 pts)
    if total_reqs == 0:
        clarity_score = 0.0
    else:
        clarity_score = round(15.0 * ((total_reqs - ambiguous_reqs) / total_reqs), 1)
        if ambiguous_reqs > 0:
            deductions.append(f"{ambiguous_reqs} ambiguous requirement(s) needing clarification")

    # 3. Evidence Verification (15 pts)
    if not evidence_items:
        ev_score = 0.0 if total_reqs > 0 else 0.0
        if total_reqs > 0:
            deductions.append("No verified source evidence linked (-15 pts)")
            actions.append("Run EvidenceTrace verification on extracted requirements")
    else:
        ev_score = round(15.0 * (verified_ev / len(evidence_items)), 1)
        if unverified_ev > 0:
            deductions.append(f"{unverified_ev} unverified or unsupported evidence item(s)")

    # 4. Deliverable Definition (15 pts)
    if not deliverables:
        deliv_score = 0.0
        deductions.append("No deliverables defined (-15 pts)")
        actions.append("Add project deliverables")
    else:
        described = sum(1 for d in deliverables if (d.description or "").strip())
        deliv_score = round(15.0 * (0.6 + 0.4 * (described / len(deliverables))), 1)

    # 5. Technical Constraints & Acceptance Criteria (10 pts)
    has_constraints = any(
        r.category.lower() in {"constraint", "technical", "non_functional"} for r in requirements
    )
    const_score = 10.0 if has_constraints else 4.0 if total_reqs > 0 else 0.0
    if total_reqs > 0 and not has_constraints:
        deductions.append("No explicit technical constraints or non-functional requirements (-6 pts)")

    # 6. Open Clarifications (10 pts)
    clarif_score = max(0.0, round(10.0 - open_clarifs * 2.5, 1))
    if open_clarifs > 0:
        deductions.append(f"{open_clarifs} open clarification question(s)")
        blockers.append(f"{open_clarifs} unresolved client clarification(s)")
        actions.append("Share client portal link to collect clarification answers")

    # 7. Scope Conflicts & Critical Blockers (10 pts)
    conflict_score = max(0.0, round(10.0 - (open_conflicts * 5.0 + critical_issues * 2.5), 1))
    if open_conflicts > 0:
        deductions.append(f"{open_conflicts} unresolved scope conflict(s)")
        blockers.append(f"{open_conflicts} scope conflict(s) require owner resolution")
        actions.append("Resolve conflicting requirements in ScopeGuard")

    total_score = int(
        round(
            min(
                100.0,
                max(0.0, comp_score + clarity_score + ev_score + deliv_score + const_score + clarif_score + conflict_score),
            )
        )
    )

    if total_score >= 90 and not blockers:
        category = "Ready for Approval"
    elif total_score >= 70:
        category = "Nearly Ready"
    elif total_score >= 40:
        category = "Needs Attention"
    else:
        category = "Not Ready"

    criteria = [
        ReadinessCriterion(name="Requirement Completeness", score=comp_score, max_score=25.0, detail=f"{confirmed_reqs}/{total_reqs} confirmed"),
        ReadinessCriterion(name="Requirement Clarity", score=clarity_score, max_score=15.0, detail=f"{ambiguous_reqs} needing clarification"),
        ReadinessCriterion(name="Evidence Verification", score=ev_score, max_score=15.0, detail=f"{verified_ev}/{len(evidence_items)} verified"),
        ReadinessCriterion(name="Deliverable Definition", score=deliv_score, max_score=15.0, detail=f"{len(deliverables)} deliverable(s)"),
        ReadinessCriterion(name="Technical Constraints", score=const_score, max_score=10.0, detail="Present" if has_constraints else "Not specified"),
        ReadinessCriterion(name="Clarification Resolution", score=clarif_score, max_score=10.0, detail=f"{open_clarifs} open"),
        ReadinessCriterion(name="Scope Conflict-Free", score=conflict_score, max_score=10.0, detail=f"{open_conflicts} conflict(s)"),
    ]

    return ReadinessAssessmentResponse(
        project_id=project_id,
        score=total_score,
        category=category,
        criteria=criteria,
        deductions=deductions,
        blockers=blockers,
        recommended_actions=actions,
        metrics={
            "total_requirements": total_reqs,
            "confirmed_requirements": confirmed_reqs,
            "missing_requirements": missing_reqs,
            "ambiguous_requirements": ambiguous_reqs,
            "unverified_evidence": unverified_ev,
            "open_clarifications": open_clarifs,
            "open_conflicts": open_conflicts,
            "total_deliverables": len(deliverables),
        },
    )
