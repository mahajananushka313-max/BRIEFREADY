import json
from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.brief import Brief
from app.models.deliverable import Deliverable
from app.models.lifecycle import ChangeRequest, ChangeRequestComment, ScopeChange
from app.models.requirement import Requirement
from app.schemas.negotiator import (
    ChangeRequestAnalyzePayload,
    ChangeRequestCommentCreate,
    ChangeRequestDecisionPayload,
)
from app.services import notification_service
from app.services.lifecycle_service import log_activity


def _classify_request(request_text: str, reqs: list[Requirement], delivs: list[Deliverable], has_approved_brief: bool) -> tuple[str, str, list[dict], list[dict]]:
    text_lower = request_text.lower()
    keywords = {w.strip(".,!?") for w in text_lower.split() if len(w.strip(".,!?")) > 3}

    affected_reqs = [
        {"id": r.id, "title": r.title}
        for r in reqs
        if any(k in f"{r.title} {r.description or ''}".lower() for k in keywords)
    ][:5]
    affected_delivs = [
        {"id": d.id, "title": d.title}
        for d in delivs
        if any(k in f"{d.title} {d.description or ''}".lower() for k in keywords)
    ][:5]

    if any(w in text_lower for w in ("instead of", "replace", "remove", "offline", "contradict")):
        classification = "Conflict"
        explanation = "Request appears to conflict with or replace existing project requirements."
    elif len(text_lower.split()) < 6:
        classification = "Clarification"
        explanation = "Request is too brief to classify reliably without additional details."
    elif any(w in text_lower for w in ("ios", "android", "sso", "new module", "integration", "dashboard")):
        classification = "Out of Scope" if has_approved_brief and not affected_reqs else "Major Change"
        explanation = "Request introduces significant new functionality or platform scope."
    elif affected_reqs and not any(w in text_lower for w in ("change", "update", "modify", "add", "extend")):
        classification = "In Scope"
        explanation = "Request aligns with existing confirmed requirements in the project scope."
    elif affected_reqs:
        classification = "Minor Change"
        explanation = "Request modifies or refines existing requirement(s) with limited scope impact."
    else:
        classification = "Out of Scope"
        explanation = "Request does not match existing confirmed requirements in the project scope."

    return classification, explanation, affected_reqs, affected_delivs


def analyze_change_request(
    db: Session,
    project_id: str,
    payload: ChangeRequestAnalyzePayload,
    user_id: str | None = None,
    client_share_session_id: str | None = None,
) -> ChangeRequest:
    reqs = db.query(Requirement).filter(Requirement.project_id == project_id).all()
    delivs = db.query(Deliverable).filter(Deliverable.project_id == project_id).all()
    approved_brief = (
        db.query(Brief)
        .filter(Brief.project_id == project_id, Brief.status == "approved")
        .order_by(Brief.version.desc())
        .first()
    )
    has_approved = approved_brief is not None

    classification, explanation, affected_reqs, affected_delivs = _classify_request(
        payload.request_text, reqs, delivs, has_approved
    )

    analysis = {
        "explanation": explanation,
        "approved_brief_version": approved_brief.version if approved_brief else None,
        "clarifying_questions": [
            "Is this requested for the current release or a future phase?",
            "Does the existing timeline and budget accommodate this change?",
        ],
        "responses": {
            "professional": f"Thank you for your request ('{payload.title}'). Based on our current scope, this is classified as {classification}. Let's confirm timeline and priority before updating the brief.",
            "friendly": f"Thanks for sharing the idea for '{payload.title}'! Right now this looks like a {classification} compared to our agreed brief—let's align on whether to include it now or in phase 2.",
            "firm_polite": f"We've reviewed '{payload.title}' against the approved brief. It falls under {classification} and requires formal scope approval before implementation.",
        },
    }

    cr = ChangeRequest(
        project_id=project_id,
        client_share_session_id=client_share_session_id,
        title=payload.title,
        request_text=payload.request_text,
        reason=payload.reason,
        ai_classification=classification,
        ai_confidence_note="AI-assisted heuristic classification (not a verified guarantee)",
        ai_analysis_json=json.dumps(analysis),
        affected_requirements_json=json.dumps(affected_reqs),
        affected_deliverables_json=json.dumps(affected_delivs),
        requires_reapproval=has_approved and classification in {"Minor Change", "Major Change", "Out of Scope", "Conflict"},
        owner_decision="pending",
        status="impact_ready",
    )
    db.add(cr)
    db.flush()

    log_activity(
        db,
        project_id=project_id,
        actor_id=user_id,
        actor_type="client" if client_share_session_id else "owner",
        event_category="change_request",
        title=f"Change request analyzed ({classification}): {payload.title}",
        related_entity_type="change_request",
        related_entity_id=cr.id,
    )
    notification_service.create_notification(
        db,
        project_id=project_id,
        event_type="client_change_request_withdrawn",
        title=f"Client withdrew change request: {cr.title}",
        related_resource_id=cr.id,
        event_key=f"cr_withdraw:{cr.id}",
    )
    db.commit()
    db.refresh(cr)
    return cr


def add_comment(
    db: Session,
    cr: ChangeRequest,
    author_type: str,
    payload: ChangeRequestCommentCreate,
    user_id: str | None = None,
) -> ChangeRequestComment:
    is_internal = payload.is_internal if author_type == "owner" else False
    comment = ChangeRequestComment(
        change_request_id=cr.id,
        project_id=cr.project_id,
        author_type=author_type,
        author_name=payload.author_name,
        body=payload.body.strip(),
        is_internal=is_internal,
    )
    db.add(comment)
    db.flush()
    if not is_internal:
        log_activity(
            db,
            project_id=cr.project_id,
            actor_id=user_id,
            actor_type=author_type,
            event_category="change_request_comment",
            title=f"Comment on change request: {cr.title}",
            related_entity_type="change_request",
            related_entity_id=cr.id,
        )
        if author_type == "client":
            notification_service.create_notification(
                db,
                project_id=cr.project_id,
                event_type="client_comment",
                title=f"Client commented on: {cr.title}",
                related_resource_id=cr.id,
                event_key=f"cr_comment:{comment.id}",
            )
    db.commit()
    db.refresh(comment)
    return comment


def list_comments(db: Session, change_request_id: str, include_internal: bool = False) -> list[ChangeRequestComment]:
    q = db.query(ChangeRequestComment).filter(ChangeRequestComment.change_request_id == change_request_id)
    if not include_internal:
        q = q.filter(ChangeRequestComment.is_internal.is_(False))
    return q.order_by(ChangeRequestComment.created_at.asc()).all()


def withdraw_change_request(db: Session, project_id: str, request_id: str) -> ChangeRequest:
    cr = (
        db.query(ChangeRequest)
        .filter(ChangeRequest.id == request_id, ChangeRequest.project_id == project_id)
        .first()
    )
    if not cr:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Change request not found")
    if cr.owner_decision in {"accepted", "rejected"}:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Cannot withdraw a change request after final owner decision.",
        )
    cr.status = "withdrawn"
    log_activity(
        db,
        project_id=project_id,
        actor_type="client",
        event_category="change_request",
        title=f"Client withdrew change request: {cr.title}",
        related_entity_type="change_request",
        related_entity_id=cr.id,
    )
    notification_service.create_notification(
        db,
        project_id=project_id,
        event_type="client_change_request_withdrawn",
        title=f"Client withdrew change request: {cr.title}",
        related_resource_id=cr.id,
        event_key=f"cr_withdraw:{cr.id}",
    )
    db.commit()
    db.refresh(cr)
    return cr


def list_change_requests(db: Session, project_id: str) -> list[ChangeRequest]:
    return (
        db.query(ChangeRequest)
        .filter(ChangeRequest.project_id == project_id)
        .order_by(ChangeRequest.created_at.desc())
        .all()
    )


def decide_change_request(
    db: Session, request_id: str, payload: ChangeRequestDecisionPayload, user_id: str | None
) -> ChangeRequest:
    cr = db.query(ChangeRequest).filter(ChangeRequest.id == request_id).first()
    if not cr:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Change request not found")
    if cr.status in {"accepted", "rejected", "withdrawn"}:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Cannot transition change request from terminal status '{cr.status}'.",
        )

    cr.owner_decision = payload.decision
    if payload.owner_notes is not None:
        cr.owner_notes = payload.owner_notes

    status_map = {
        "accepted": "accepted",
        "rejected": "rejected",
        "clarification_requested": "clarification_required",
        "alternative_proposed": "awaiting_client_decision",
        "pending": "under_review",
    }
    cr.status = status_map.get(payload.decision, "under_review")

    if payload.decision == "accepted":
        db.add(
            ScopeChange(
                project_id=cr.project_id,
                change_type="added",
                title=f"Accepted Change Request: {cr.title}",
                new_value=cr.request_text,
                reason=cr.reason or cr.owner_notes,
                impact_level="critical" if cr.requires_reapproval else "moderate",
                impact_summary=f"Created from ChangeRequest ({cr.ai_classification}).",
                affected_requirements_json=cr.affected_requirements_json,
                affected_deliverables_json=cr.affected_deliverables_json,
                requires_reapproval=cr.requires_reapproval,
                status="approved",
            )
        )

    log_activity(
        db,
        project_id=cr.project_id,
        actor_id=user_id,
        actor_type="owner",
        event_category="change_request",
        title=f"Change request {payload.decision}: {cr.title}",
        related_entity_type="change_request",
        related_entity_id=cr.id,
    )
    db.commit()
    db.refresh(cr)
    return cr


def add_comment(
    db: Session,
    cr: ChangeRequest,
    author_type: str,
    payload: ChangeRequestCommentCreate,
    user_id: str | None = None,
) -> ChangeRequestComment:
    is_internal = payload.is_internal if author_type == "owner" else False
    comment = ChangeRequestComment(
        change_request_id=cr.id,
        project_id=cr.project_id,
        author_type=author_type,
        author_name=payload.author_name,
        body=payload.body.strip(),
        is_internal=is_internal,
    )
    db.add(comment)
    db.flush()
    if not is_internal:
        log_activity(
            db,
            project_id=cr.project_id,
            actor_id=user_id,
            actor_type=author_type,
            event_category="change_request_comment",
            title=f"Comment on change request: {cr.title}",
            related_entity_type="change_request",
            related_entity_id=cr.id,
        )
        if author_type == "client":
            notification_service.create_notification(
                db,
                project_id=cr.project_id,
                event_type="client_comment",
                title=f"Client commented on: {cr.title}",
                related_resource_id=cr.id,
                event_key=f"cr_comment:{comment.id}",
            )
    db.commit()
    db.refresh(comment)
    return comment


def list_comments(db: Session, change_request_id: str, include_internal: bool = False) -> list[ChangeRequestComment]:
    q = db.query(ChangeRequestComment).filter(ChangeRequestComment.change_request_id == change_request_id)
    if not include_internal:
        q = q.filter(ChangeRequestComment.is_internal.is_(False))
    return q.order_by(ChangeRequestComment.created_at.asc()).all()


def withdraw_change_request(db: Session, project_id: str, request_id: str) -> ChangeRequest:
    cr = (
        db.query(ChangeRequest)
        .filter(ChangeRequest.id == request_id, ChangeRequest.project_id == project_id)
        .first()
    )
    if not cr:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Change request not found")
    if cr.owner_decision in {"accepted", "rejected"}:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Cannot withdraw a change request after final owner decision.",
        )
    cr.status = "withdrawn"
    log_activity(
        db,
        project_id=project_id,
        actor_type="client",
        event_category="change_request",
        title=f"Client withdrew change request: {cr.title}",
        related_entity_type="change_request",
        related_entity_id=cr.id,
    )
    notification_service.create_notification(
        db,
        project_id=project_id,
        event_type="client_change_request_withdrawn",
        title=f"Client withdrew change request: {cr.title}",
        related_resource_id=cr.id,
        event_key=f"cr_withdraw:{cr.id}",
    )
    db.commit()
    db.refresh(cr)
    return cr
