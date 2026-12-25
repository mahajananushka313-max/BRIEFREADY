from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.rate_limit import SlidingWindowRateLimiter
from app.core.security import get_current_user
from app.models.client_share import ClientShareSession
from app.models.user import User
from app.schemas.clarification import ClarificationRead
from app.schemas.client_portal import (
    ApprovalRecordRead,
    ClientShareCreateRequest,
    ClientShareCreateResponse,
    ClientShareRead,
    PublicApprovalRequest,
    PublicClarificationAnswerRequest,
    PublicClientPortalResponse,
)
from app.services import client_portal_service, project_service

router = APIRouter()
_public_limiter = SlidingWindowRateLimiter()


# --- Authenticated Owner Endpoints ---


@router.post("/shares/{project_id}", response_model=ClientShareCreateResponse, status_code=status.HTTP_201_CREATED)
def create_client_share(
    project_id: str,
    payload: ClientShareCreateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    project_service.get_project(db, project_id, user_id=current_user.id, is_admin=(current_user.role == "ADMIN"))
    return client_portal_service.create_share_session(db, project_id, current_user.id, payload)


@router.get("/shares/{project_id}", response_model=list[ClientShareRead])
def list_client_shares(
    project_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    project_service.get_project(db, project_id, user_id=current_user.id, is_admin=(current_user.role == "ADMIN"))
    return client_portal_service.list_share_sessions(db, project_id)


@router.delete("/shares/{share_id}/revoke", response_model=ClientShareRead)
def revoke_client_share(
    share_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    session = db.query(ClientShareSession).filter(ClientShareSession.id == share_id).first()
    if not session:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Share session not found")
    project_service.get_project(db, session.project_id, user_id=current_user.id, is_admin=(current_user.role == "ADMIN"))
    return client_portal_service.revoke_share_session(db, share_id)


@router.get("/approvals/{project_id}", response_model=list[ApprovalRecordRead])
def list_project_approvals(
    project_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    project_service.get_project(db, project_id, user_id=current_user.id, is_admin=(current_user.role == "ADMIN"))
    return client_portal_service.list_approvals(db, project_id)


# --- Public Client Portal Endpoints (Token-Scoped & Rate-Limited) ---


@router.get("/public/{token}", response_model=PublicClientPortalResponse)
def get_public_client_portal(
    request: Request,
    token: str,
    db: Session = Depends(get_db),
):
    client_ip = request.client.host if request.client else "unknown"
    _public_limiter.check(f"public-get:{client_ip}", limit=30, window_seconds=60)
    return client_portal_service.get_public_portal(db, token)


@router.post("/public/{token}/clarifications/{clarification_id}/answer", response_model=ClarificationRead)
def answer_public_clarification(
    request: Request,
    token: str,
    clarification_id: str,
    payload: PublicClarificationAnswerRequest,
    db: Session = Depends(get_db),
):
    client_ip = request.client.host if request.client else "unknown"
    _public_limiter.check(f"public-answer:{client_ip}", limit=20, window_seconds=60)
    return client_portal_service.submit_public_clarification_answer(db, token, clarification_id, payload)


@router.post("/public/{token}/approve", response_model=ApprovalRecordRead)
def submit_public_approval(
    request: Request,
    token: str,
    payload: PublicApprovalRequest,
    db: Session = Depends(get_db),
):
    client_ip = request.client.host if request.client else "unknown"
    _public_limiter.check(f"public-approve:{client_ip}", limit=10, window_seconds=60)
    return client_portal_service.submit_public_approval(db, token, payload)
