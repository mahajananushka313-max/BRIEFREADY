from fastapi import APIRouter, Depends, File, HTTPException, Request, UploadFile, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.rate_limit import SlidingWindowRateLimiter
from app.core.security import get_current_user
from app.models.lifecycle import ChangeRequest
from app.models.user import User
from app.schemas.negotiator import (
    ChangeRequestAnalyzePayload,
    ChangeRequestCommentCreate,
    ChangeRequestCommentRead,
    ChangeRequestDecisionPayload,
    ChangeRequestRead,
)
from app.services import client_portal_service, document_service, negotiator_service, project_service

router = APIRouter()
_public_limiter = SlidingWindowRateLimiter()


def _ensure_project_access(db: Session, project_id: str, current_user: User) -> None:
    project_service.get_project(db, project_id, user_id=current_user.id, is_admin=(current_user.role == "ADMIN"))


@router.post("/{project_id}/analyze", response_model=ChangeRequestRead, status_code=status.HTTP_201_CREATED)
def analyze_change_request(
    project_id: str,
    payload: ChangeRequestAnalyzePayload,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _ensure_project_access(db, project_id, current_user)
    return negotiator_service.analyze_change_request(db, project_id, payload, user_id=current_user.id)


@router.get("/{project_id}/requests", response_model=list[ChangeRequestRead])
def list_change_requests(
    project_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _ensure_project_access(db, project_id, current_user)
    return negotiator_service.list_change_requests(db, project_id)


@router.patch("/requests/{request_id}/decision", response_model=ChangeRequestRead)
def decide_change_request(
    request_id: str,
    payload: ChangeRequestDecisionPayload,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    cr = db.query(ChangeRequest).filter(ChangeRequest.id == request_id).first()
    if not cr:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Change request not found")
    _ensure_project_access(db, cr.project_id, current_user)
    return negotiator_service.decide_change_request(db, request_id, payload, current_user.id)


@router.post("/public/{token}/requests", response_model=ChangeRequestRead, status_code=status.HTTP_201_CREATED)
def submit_public_change_request(
    request: Request,
    token: str,
    payload: ChangeRequestAnalyzePayload,
    db: Session = Depends(get_db),
):
    client_ip = request.client.host if request.client else "unknown"
    _public_limiter.check(f"public-cr-post:{client_ip}", limit=15, window_seconds=60)
    session = client_portal_service._resolve_valid_share(db, token)
    return negotiator_service.analyze_change_request(
        db, session.project_id, payload, client_share_session_id=session.id
    )


@router.get("/public/{token}/requests", response_model=list[ChangeRequestRead])
def list_public_change_requests(
    request: Request,
    token: str,
    db: Session = Depends(get_db),
):
    client_ip = request.client.host if request.client else "unknown"
    _public_limiter.check(f"public-cr-get:{client_ip}", limit=30, window_seconds=60)
    session = client_portal_service._resolve_valid_share(db, token)
    return negotiator_service.list_change_requests(db, session.project_id)


@router.get("/requests/{request_id}/comments", response_model=list[ChangeRequestCommentRead])
def list_owner_comments(
    request_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    cr = db.query(ChangeRequest).filter(ChangeRequest.id == request_id).first()
    if not cr:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Change request not found")
    _ensure_project_access(db, cr.project_id, current_user)
    return negotiator_service.list_comments(db, request_id, include_internal=True)


@router.post("/requests/{request_id}/comments", response_model=ChangeRequestCommentRead, status_code=status.HTTP_201_CREATED)
def add_owner_comment(
    request_id: str,
    payload: ChangeRequestCommentCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    cr = db.query(ChangeRequest).filter(ChangeRequest.id == request_id).first()
    if not cr:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Change request not found")
    _ensure_project_access(db, cr.project_id, current_user)
    return negotiator_service.add_comment(db, cr, "owner", payload, user_id=current_user.id)


@router.get("/public/{token}/requests/{request_id}/comments", response_model=list[ChangeRequestCommentRead])
def list_public_comments(
    request: Request,
    token: str,
    request_id: str,
    db: Session = Depends(get_db),
):
    client_ip = request.client.host if request.client else "unknown"
    _public_limiter.check(f"public-cr-comments-get:{client_ip}", limit=30, window_seconds=60)
    session = client_portal_service._resolve_valid_share(db, token)
    cr = db.query(ChangeRequest).filter(ChangeRequest.id == request_id, ChangeRequest.project_id == session.project_id).first()
    if not cr:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Change request not found")
    return negotiator_service.list_comments(db, request_id, include_internal=False)


@router.post("/public/{token}/requests/{request_id}/comments", response_model=ChangeRequestCommentRead, status_code=status.HTTP_201_CREATED)
def add_public_comment(
    request: Request,
    token: str,
    request_id: str,
    payload: ChangeRequestCommentCreate,
    db: Session = Depends(get_db),
):
    client_ip = request.client.host if request.client else "unknown"
    _public_limiter.check(f"public-cr-comments-post:{client_ip}", limit=20, window_seconds=60)
    session = client_portal_service._resolve_valid_share(db, token)
    cr = db.query(ChangeRequest).filter(ChangeRequest.id == request_id, ChangeRequest.project_id == session.project_id).first()
    if not cr:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Change request not found")
    return negotiator_service.add_comment(db, cr, "client", payload)


@router.post("/public/{token}/requests/{request_id}/withdraw", response_model=ChangeRequestRead)
def withdraw_public_change_request(
    request: Request,
    token: str,
    request_id: str,
    db: Session = Depends(get_db),
):
    client_ip = request.client.host if request.client else "unknown"
    _public_limiter.check(f"public-cr-withdraw:{client_ip}", limit=15, window_seconds=60)
    session = client_portal_service._resolve_valid_share(db, token)
    return negotiator_service.withdraw_change_request(db, session.project_id, request_id)


@router.post("/public/{token}/requests/{request_id}/attachments", status_code=status.HTTP_201_CREATED)
async def upload_public_change_request_attachment(
    request: Request,
    token: str,
    request_id: str,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
):
    client_ip = request.client.host if request.client else "unknown"
    _public_limiter.check(f"public-cr-attach:{client_ip}", limit=10, window_seconds=60)
    session = client_portal_service._resolve_valid_share(db, token)
    cr = (
        db.query(ChangeRequest)
        .filter(ChangeRequest.id == request_id, ChangeRequest.project_id == session.project_id)
        .first()
    )
    if not cr:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Change request not found")
    content = await file.read()
    doc = document_service.upload_document(
        db,
        session.project_id,
        file.filename or "attachment.txt",
        file.content_type or "text/plain",
        content,
    )
    negotiator_service.add_comment(
        db,
        cr,
        "client",
        ChangeRequestCommentCreate(body=f"Attached supporting document: {doc.filename}", is_internal=False),
    )
    return {"id": doc.id, "filename": doc.filename}
