import hashlib
import io
from pathlib import Path

from docx import Document as DocxDocument
from fastapi import HTTPException, status
from pypdf import PdfReader
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.security import validate_upload_file
from app.models.source_document import SourceDocument
from app.schemas.source_document import SourceDocumentTextCreate
from app.services.project_service import get_project


def extract_text_from_bytes(filename: str, content: bytes) -> str:
    """Extract plain text from supported document formats."""
    ext = Path(filename).suffix.lower()
    try:
        if ext in {".txt", ".md", ".csv", ".json"}:
            text = content.decode("utf-8")
        elif ext == ".pdf":
            reader = PdfReader(io.BytesIO(content))
            text = "\n".join(page.extract_text() or "" for page in reader.pages)
        elif ext == ".docx":
            doc = DocxDocument(io.BytesIO(content))
            text = "\n".join(p.text for p in doc.paragraphs)
        else:
            raise HTTPException(
                status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
                detail=f"Unsupported file format '{ext}'.",
            )
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Failed to extract text from '{filename}': {exc}",
        ) from exc

    cleaned = text.strip()
    if not cleaned:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="No extractable text found in document.",
        )
    return cleaned


def upload_document(
    db: Session,
    project_id: str,
    filename: str,
    mime_type: str | None,
    content: bytes,
) -> SourceDocument:
    get_project(db, project_id)
    safe_filename, checksum = validate_upload_file(filename, content)
    extracted_text = extract_text_from_bytes(filename, content)

    settings.UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
    storage_path = settings.UPLOAD_DIR / safe_filename
    storage_path.write_bytes(content)

    doc = SourceDocument(
        project_id=project_id,
        filename=filename,
        mime_type=mime_type,
        file_size=len(content),
        checksum=checksum,
        storage_path=str(storage_path),
        source_reference="uploaded_file",
        extracted_text=extracted_text,
    )
    db.add(doc)
    db.commit()
    db.refresh(doc)
    return doc


def create_text_document(
    db: Session, project_id: str, payload: SourceDocumentTextCreate
) -> SourceDocument:
    get_project(db, project_id)
    raw_bytes = payload.extracted_text.encode("utf-8")
    checksum = hashlib.sha256(raw_bytes).hexdigest()

    doc = SourceDocument(
        project_id=project_id,
        filename=payload.filename,
        mime_type="text/plain",
        file_size=len(raw_bytes),
        checksum=checksum,
        storage_path=None,
        source_reference=payload.source_reference,
        extracted_text=payload.extracted_text.strip(),
    )
    db.add(doc)
    db.commit()
    db.refresh(doc)
    return doc


def list_project_documents(db: Session, project_id: str) -> list[SourceDocument]:
    get_project(db, project_id)
    return (
        db.query(SourceDocument)
        .filter(SourceDocument.project_id == project_id)
        .order_by(SourceDocument.created_at.desc())
        .all()
    )


def get_document(db: Session, document_id: str) -> SourceDocument:
    doc = db.query(SourceDocument).filter(SourceDocument.id == document_id).first()
    if not doc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Source document not found.")
    return doc


def delete_document(db: Session, document_id: str) -> None:
    doc = get_document(db, document_id)
    if doc.storage_path:
        path = Path(doc.storage_path)
        if path.exists():
            path.unlink()
    db.delete(doc)
    db.commit()
