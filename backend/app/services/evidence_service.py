import re
from datetime import datetime, timezone

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.evidence import Evidence
from app.models.source_document import SourceDocument
from app.schemas.evidence import EvidenceVerifyRequest


def _normalize_ws(value: str) -> str:
    return re.sub(r"\s+", " ", value).strip()


def _compute_location_label(source_text: str, start_offset: int, end_offset: int) -> str:
    prefix = source_text[:start_offset]
    paragraph_num = prefix.count("\n\n") + 1
    line_num = prefix.count("\n") + 1
    return f"Paragraph {paragraph_num}, Line {line_num} (chars {start_offset}-{end_offset})"


def verify_project_evidence(db: Session, project_id: str) -> list[Evidence]:
    """Verify all evidence items for a project against their source document extracted text."""
    items = db.query(Evidence).filter(Evidence.project_id == project_id).all()
    docs_by_id = {
        doc.id: doc
        for doc in db.query(SourceDocument).filter(SourceDocument.project_id == project_id).all()
    }
    now = datetime.now(timezone.utc)

    for item in items:
        doc = docs_by_id.get(item.source_document_id)
        if not doc or not doc.extracted_text:
            item.verification_status = "unsupported"
            item.location_label = "Source text unavailable"
            item.verified_at = now
            continue

        source_text = doc.extracted_text
        if 0 <= item.start_offset < item.end_offset <= len(source_text):
            slice_text = source_text[item.start_offset : item.end_offset]
            if slice_text == item.excerpt or _normalize_ws(slice_text) == _normalize_ws(item.excerpt):
                item.verification_status = "verified"
                item.location_label = _compute_location_label(source_text, item.start_offset, item.end_offset)
                item.verified_at = now
                continue

        # Fallback: check if excerpt appears elsewhere in normalized source text
        idx = source_text.find(item.excerpt)
        if idx != -1:
            item.start_offset = idx
            item.end_offset = idx + len(item.excerpt)
            item.verification_status = "needs_review"
            item.location_label = _compute_location_label(source_text, item.start_offset, item.end_offset)
            item.verified_at = now
        elif _normalize_ws(item.excerpt) and _normalize_ws(item.excerpt) in _normalize_ws(source_text):
            item.verification_status = "needs_review"
            item.location_label = "Matched after whitespace normalization"
            item.verified_at = now
        else:
            item.verification_status = "unsupported"
            item.location_label = "Excerpt not found in source document"
            item.verified_at = now

    db.commit()
    for item in items:
        db.refresh(item)
    return items


def update_evidence_verification(
    db: Session, evidence_id: str, payload: EvidenceVerifyRequest
) -> Evidence:
    item = db.query(Evidence).filter(Evidence.id == evidence_id).first()
    if not item:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Evidence not found")

    if payload.excerpt is not None:
        item.excerpt = payload.excerpt
    if payload.start_offset is not None:
        item.start_offset = payload.start_offset
    if payload.end_offset is not None:
        item.end_offset = payload.end_offset
    if item.end_offset <= item.start_offset:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="end_offset must be greater than start_offset",
        )

    item.verification_status = payload.verification_status
    if payload.location_label is not None:
        item.location_label = payload.location_label
    elif item.source_document and item.source_document.extracted_text:
        item.location_label = _compute_location_label(
            item.source_document.extracted_text, item.start_offset, item.end_offset
        )
    item.verified_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(item)
    return item
