from fastapi import APIRouter, Depends, File, UploadFile, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.schemas.source_document import SourceDocumentRead, SourceDocumentTextCreate
from app.services import document_service

router = APIRouter()


@router.get("/project/{project_id}", response_model=list[SourceDocumentRead])
def list_project_documents(project_id: str, db: Session = Depends(get_db)):
    return document_service.list_project_documents(db, project_id)


@router.post(
    "/project/{project_id}/upload",
    response_model=SourceDocumentRead,
    status_code=status.HTTP_201_CREATED,
)
async def upload_document(
    project_id: str,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
):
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
    db: Session = Depends(get_db),
):
    return document_service.create_text_document(db, project_id, payload)


@router.get("/{document_id}", response_model=SourceDocumentRead)
def get_document(document_id: str, db: Session = Depends(get_db)):
    return document_service.get_document(db, document_id)


@router.delete("/{document_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_document(document_id: str, db: Session = Depends(get_db)):
    document_service.delete_document(db, document_id)
