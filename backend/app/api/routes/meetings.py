from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.lifecycle import MeetingExtraction
from app.models.user import User
from app.schemas.meeting import (
    MeetingExtractionRead,
    MeetingExtractionReviewRequest,
    MeetingImportRequest,
    MeetingTranscriptRead,
)
from app.services import document_service, meeting_service, project_service

router = APIRouter()


def _ensure_project_access(db: Session, project_id: str, current_user: User) -> None:
    project_service.get_project(db, project_id, user_id=current_user.id, is_admin=(current_user.role == "ADMIN"))


@router.post("/{project_id}/import", response_model=MeetingTranscriptRead, status_code=status.HTTP_201_CREATED)
def import_meeting(
    project_id: str,
    payload: MeetingImportRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _ensure_project_access(db, project_id, current_user)
    return meeting_service.import_meeting_transcript(db, project_id, current_user.id, payload)


@router.post("/{project_id}/import-file", response_model=MeetingTranscriptRead, status_code=status.HTTP_201_CREATED)
async def import_meeting_file(
    project_id: str,
    title: str = Form(...),
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _ensure_project_access(db, project_id, current_user)
    content = await file.read()
    doc = document_service.upload_document(
        db,
        project_id,
        file.filename or "meeting.txt",
        file.content_type or "text/plain",
        content,
    )
    if not (doc.extracted_text or "").strip():
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Uploaded file contained no extractable text.",
        )
    return meeting_service.import_meeting_transcript(
        db,
        project_id,
        current_user.id,
        MeetingImportRequest(title=title, raw_text=doc.extracted_text),
    )


@router.get("/{project_id}", response_model=list[MeetingTranscriptRead])
def list_meetings(
    project_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _ensure_project_access(db, project_id, current_user)
    return meeting_service.list_meetings(db, project_id)


@router.patch("/extractions/{extraction_id}", response_model=MeetingExtractionRead)
def review_extraction(
    extraction_id: str,
    payload: MeetingExtractionReviewRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    ext = db.query(MeetingExtraction).filter(MeetingExtraction.id == extraction_id).first()
    if not ext:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Meeting extraction not found")
    _ensure_project_access(db, ext.project_id, current_user)
    return meeting_service.review_extraction(db, extraction_id, payload, current_user.id)
