from fastapi import APIRouter, Depends, File, Form, Response, UploadFile, status
from fastapi.responses import FileResponse
from pathlib import Path
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.user import User
from app.schemas.voice_note import (
    PublicVoiceNoteDocumentRead,
    VoiceNoteDocumentRead,
    VoiceNoteDocumentUpdate,
    VoiceNotePublishResponse,
    VoiceNoteRead,
    VoiceNoteTaskRead,
    VoiceNoteTaskUpdate,
    VoiceNoteTranscriptUpdate,
    VoiceNoteTranslateRequest,
)
from app.services import project_service, voice_note_service

router = APIRouter()


def _ensure_project(db: Session, project_id: str, user: User) -> None:
    project_service.get_project(db, project_id, user_id=user.id, is_admin=(user.role == "ADMIN"))


@router.post("/project/{project_id}/upload", response_model=VoiceNoteRead, status_code=status.HTTP_201_CREATED)
async def upload_voice_note(
    project_id: str,
    file: UploadFile = File(...),
    duration_seconds: float | None = Form(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _ensure_project(db, project_id, current_user)
    return await voice_note_service.upload_voice_note(
        db,
        project_id=project_id,
        user_id=current_user.id,
        file=file,
        duration_seconds=duration_seconds,
    )


@router.get("/project/{project_id}", response_model=list[VoiceNoteRead])
def list_project_voice_notes(
    project_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _ensure_project(db, project_id, current_user)
    return voice_note_service.list_voice_notes(db, project_id)


@router.get("/{voice_note_id}/audio")
def get_voice_note_audio(
    voice_note_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    note = voice_note_service.get_voice_note(db, voice_note_id)
    _ensure_project(db, note.project_id, current_user)
    p = Path(note.storage_path)
    if not p.exists():
        return Response(status_code=status.HTTP_404_NOT_FOUND)
    return FileResponse(
        path=p,
        media_type=note.content_type,
        headers={
            "Accept-Ranges": "bytes",
            "Content-Disposition": f'inline; filename="{note.filename}"',
        },
    )


@router.post("/{voice_note_id}/transcribe", response_model=VoiceNoteRead)
def transcribe_voice_note(
    voice_note_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    note = voice_note_service.get_voice_note(db, voice_note_id)
    _ensure_project(db, note.project_id, current_user)
    return voice_note_service.transcribe_voice_note(db, voice_note_id)


@router.patch("/{voice_note_id}/transcript", response_model=VoiceNoteRead)
def update_voice_note_transcript(
    voice_note_id: str,
    payload: VoiceNoteTranscriptUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    note = voice_note_service.get_voice_note(db, voice_note_id)
    _ensure_project(db, note.project_id, current_user)
    return voice_note_service.update_transcript(db, voice_note_id, payload)


@router.delete("/{voice_note_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_voice_note(
    voice_note_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    note = voice_note_service.get_voice_note(db, voice_note_id)
    _ensure_project(db, note.project_id, current_user)
    voice_note_service.delete_voice_note(db, voice_note_id)


@router.post("/{voice_note_id}/generate-notes", response_model=VoiceNoteDocumentRead, status_code=status.HTTP_201_CREATED)
def generate_voice_note_document(
    voice_note_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    note = voice_note_service.get_voice_note(db, voice_note_id)
    _ensure_project(db, note.project_id, current_user)
    return voice_note_service.generate_document(db, voice_note_id)


@router.post("/{voice_note_id}/send-to-analysis")
def send_voice_note_to_analysis(
    voice_note_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    note = voice_note_service.get_voice_note(db, voice_note_id)
    _ensure_project(db, note.project_id, current_user)
    src_doc = voice_note_service.send_to_analysis(db, voice_note_id)
    return {"source_document_id": src_doc.id, "filename": src_doc.filename, "project_id": src_doc.project_id}


@router.get("/project/{project_id}/documents", response_model=list[VoiceNoteDocumentRead])
def list_project_voice_note_documents(
    project_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _ensure_project(db, project_id, current_user)
    return voice_note_service.list_project_documents(db, project_id)


@router.patch("/documents/{document_id}", response_model=VoiceNoteDocumentRead)
def update_voice_note_document(
    document_id: str,
    payload: VoiceNoteDocumentUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    doc = voice_note_service.get_document(db, document_id)
    _ensure_project(db, doc.project_id, current_user)
    return voice_note_service.update_document(db, document_id, payload)


@router.post("/documents/{document_id}/translate", response_model=VoiceNoteDocumentRead)
def translate_voice_note_document(
    document_id: str,
    payload: VoiceNoteTranslateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    doc = voice_note_service.get_document(db, document_id)
    _ensure_project(db, doc.project_id, current_user)
    return voice_note_service.translate_document(db, document_id, payload.target_language)


@router.patch("/tasks/{task_id}", response_model=VoiceNoteTaskRead)
def update_voice_note_task(
    task_id: str,
    payload: VoiceNoteTaskUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    task = db.query(voice_note_service.VoiceNoteTask).filter(voice_note_service.VoiceNoteTask.id == task_id).first()
    if task:
        _ensure_project(db, task.project_id, current_user)
    return voice_note_service.update_task(db, task_id, payload)


@router.get("/documents/{document_id}/pdf")
def export_voice_note_pdf(
    document_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    doc = voice_note_service.get_document(db, document_id)
    _ensure_project(db, doc.project_id, current_user)
    pdf_bytes, filename = voice_note_service.export_document_pdf(db, document_id)
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.post("/documents/{document_id}/publish", response_model=VoiceNotePublishResponse)
def publish_voice_note_document(
    document_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    doc = voice_note_service.get_document(db, document_id)
    _ensure_project(db, doc.project_id, current_user)
    updated, raw_token = voice_note_service.publish_document(db, document_id)
    return VoiceNotePublishResponse(
        document_id=updated.id,
        is_published=updated.is_published,
        publish_token=raw_token,
        published_at=updated.published_at,
    )


@router.post("/documents/{document_id}/revoke", response_model=VoiceNotePublishResponse)
def revoke_voice_note_document(
    document_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    doc = voice_note_service.get_document(db, document_id)
    _ensure_project(db, doc.project_id, current_user)
    updated = voice_note_service.revoke_document(db, document_id)
    return VoiceNotePublishResponse(
        document_id=updated.id,
        is_published=updated.is_published,
        publish_token=None,
        published_at=updated.published_at,
    )


@router.get("/public/{token}", response_model=PublicVoiceNoteDocumentRead)
def get_public_voice_note_document(token: str, db: Session = Depends(get_db)):
    return voice_note_service.get_published_document(db, token)
