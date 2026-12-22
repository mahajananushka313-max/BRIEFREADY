from fastapi import APIRouter, Depends, File, UploadFile, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.user import User
from app.schemas.source_document import SourceDocumentRead, SourceDocumentTextCreate
from app.services import document_service, project_service

router = APIRouter()


@router.get("/project/{project_id}", response_model=list[SourceDocumentRead])
def list_project_documents(
    project_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    project_service.get_project(db, project_id, user_id=current_user.id, is_admin=(current_user.role == "ADMIN"))
    return document_service.list_project_documents(db, project_id)


@router.post(
    "/project/{project_id}/upload",
    response_model=SourceDocumentRead,
    status_code=status.HTTP_201_CREATED,
)
async def upload_document(
    project_id: str,
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    project_service.get_project(db, project_id, user_id=current_user.id, is_admin=(current_user.role == "ADMIN"))
    content = await file.read()
    return document_service.upload_document(
        db=db,
        project_id=project_id,
        filename=file.filename or "",
        mime_type=file.content_type,
        content=content,
    )


@router.post(
    "/project/{project_id}/text",
    response_model=SourceDocumentRead,
    status_code=status.HTTP_201_CREATED,
)
def create_text_document(
    project_id: str,
    payload: SourceDocumentTextCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    project_service.get_project(db, project_id, user_id=current_user.id, is_admin=(current_user.role == "ADMIN"))
    return document_service.create_text_document(db, project_id, payload)


@router.get("/{document_id}", response_model=SourceDocumentRead)
def get_document(
    document_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    doc = document_service.get_document(db, document_id)
    project_service.get_project(db, doc.project_id, user_id=current_user.id, is_admin=(current_user.role == "ADMIN"))
    return doc


@router.delete("/{document_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_document(
    document_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    doc = document_service.get_document(db, document_id)
    project_service.get_project(db, doc.project_id, user_id=current_user.id, is_admin=(current_user.role == "ADMIN"))
    document_service.delete_document(db, document_id)
