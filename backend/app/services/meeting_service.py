import re
from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.lifecycle import MeetingExtraction, MeetingTranscript
from app.models.requirement import Requirement
from app.schemas.meeting import MeetingExtractionReviewRequest, MeetingImportRequest
from app.services.lifecycle_service import log_activity

SPEAKER_LINE_RE = re.compile(r"^([A-Za-z][A-Za-z0-9 _.-]{1,40}):\s+(.+)$")


def _classify_statement(statement: str) -> str:
    low = statement.lower()
    if "?" in statement or any(w in low for w in ("unclear", "not decided", "tbd", "whether")):
        return "open_question"
    if any(w in low for w in ("instead", "change", "additionally", "new feature", "also want")):
        return "scope_change"
    if any(w in low for w in ("decided", "agreed", "confirmed", "approved")):
        return "decision"
    if any(w in low for w in ("action item", "todo", "will send", "follow up")):
        return "action_item"
    if any(w in low for w in ("risk", "concern", "blocker", "delay")):
        return "risk"
    if any(w in low for w in ("deliverable", "milestone", "release")):
        return "deliverable"
    if any(w in low for w in ("must not", "constraint", "budget", "deadline", "compliance")):
        return "constraint"
    return "requirement"


def _reconcile_statement(statement: str, existing_reqs: list[Requirement]) -> tuple[str, str | None]:
    low = statement.lower()
    keywords = {w.strip(".,!?") for w in low.split() if len(w.strip(".,!?")) > 3}
    for r in existing_reqs:
        r_text = f"{r.title} {r.description or ''}".lower()
        if ("offline" in low and "cloud" in r_text) or ("cloud" in low and "offline" in r_text):
            return "contradiction", r.id
        if any(k in r_text for k in keywords):
            if "instead" in low:
                return "contradiction", r.id
            return "already_known", r.id
    if any(w in low for w in ("also want", "new feature", "additionally")):
        return "scope_change", None
    return "new", None


def import_meeting_transcript(
    db: Session, project_id: str, user_id: str | None, payload: MeetingImportRequest
) -> MeetingTranscript:
    lines = [ln.strip() for ln in payload.raw_text.splitlines() if ln.strip()]
    if not lines:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Meeting transcript cannot be empty.",
        )

    existing_reqs = db.query(Requirement).filter(Requirement.project_id == project_id).all()
    speakers: set[str] = set()
    parsed_items: list[tuple[str | None, str, str]] = []

    for line in lines:
        match = SPEAKER_LINE_RE.match(line)
        if match:
            speaker, stmt = match.group(1).strip(), match.group(2).strip()
            speakers.add(speaker)
            parsed_items.append((speaker, stmt, line))
        else:
            parsed_items.append((None, line, line))

    transcript = MeetingTranscript(
        project_id=project_id,
        title=payload.title.strip(),
        raw_text=payload.raw_text,
        speaker_count=len(speakers),
        status="pending_review",
    )
    db.add(transcript)
    db.flush()

    for speaker, stmt, excerpt in parsed_items:
        cat = _classify_statement(stmt)
        recon, rel_req_id = _reconcile_statement(stmt, existing_reqs)
        db.add(
            MeetingExtraction(
                meeting_id=transcript.id,
                project_id=project_id,
                speaker=speaker,
                statement=stmt,
                excerpt=excerpt,
                category=cat,
                reconciliation_status=recon,
                related_requirement_id=rel_req_id,
                review_status="pending",
            )
        )

    log_activity(
        db,
        project_id=project_id,
        actor_id=user_id,
        actor_type="owner",
        event_category="meeting_imported",
        title=f"Imported meeting transcript: {transcript.title} ({len(parsed_items)} items)",
        related_entity_type="meeting_transcript",
        related_entity_id=transcript.id,
    )
    db.commit()
    db.refresh(transcript)
    return transcript


def list_meetings(db: Session, project_id: str) -> list[MeetingTranscript]:
    return (
        db.query(MeetingTranscript)
        .filter(MeetingTranscript.project_id == project_id)
        .order_by(MeetingTranscript.created_at.desc())
        .all()
    )


def review_extraction(
    db: Session, extraction_id: str, payload: MeetingExtractionReviewRequest, user_id: str | None
) -> MeetingExtraction:
    ext = db.query(MeetingExtraction).filter(MeetingExtraction.id == extraction_id).first()
    if not ext:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Meeting extraction not found")

    ext.review_status = payload.review_status
    if payload.statement is not None:
        ext.statement = payload.statement

    log_activity(
        db,
        project_id=ext.project_id,
        actor_id=user_id,
        actor_type="owner",
        event_category="meeting_reviewed",
        title=f"Meeting item {payload.review_status}: {ext.statement[:60]}",
        related_entity_type="meeting_extraction",
        related_entity_id=ext.id,
    )
    db.commit()
    db.refresh(ext)
    return ext
