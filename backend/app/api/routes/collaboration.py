import hashlib
import secrets
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.collaboration import ProjectCollaborator
from app.models.project import Project
from app.models.user import User
from app.services.email_service import send_project_invitation_email

router = APIRouter()


class InviteFreelancerRequest(BaseModel):
    email: str = Field(..., min_length=3, max_length=255)


class CollaboratorRead(BaseModel):
    id: str
    project_id: str
    user_id: str | None = None
    invitee_email: str | None = None
    role: str
    status: str
    invited_at: datetime
    accepted_at: datetime | None = None
    expires_at: datetime | None = None
    freelancer_name: str | None = None


class InvitationPreview(BaseModel):
    project_name: str
    inviter_name: str
    role: str
    status: str
    expires_at: datetime | None = None


class TokenAcceptRequest(BaseModel):
    token: str = Field(..., min_length=10)


def get_accessible_project(db: Session, project_id: str, user: User) -> Project:
    """Return project if user is ADMIN, project owner, or accepted collaborator."""
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found.")
    if user.role == "ADMIN" or project.user_id == user.id:
        return project
    collab = (
        db.query(ProjectCollaborator)
        .filter(
            ProjectCollaborator.project_id == project_id,
            ProjectCollaborator.user_id == user.id,
            ProjectCollaborator.status == "accepted",
        )
        .first()
    )
    if not collab:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized to access this project.")
    return project


def _to_read(collab: ProjectCollaborator, db: Session) -> CollaboratorRead:
    target = db.query(User).filter(User.id == collab.user_id).first() if collab.user_id else None
    return CollaboratorRead(
        id=collab.id,
        project_id=collab.project_id,
        user_id=collab.user_id,
        invitee_email=collab.invitee_email,
        role=collab.role,
        status=collab.status,
        invited_at=collab.invited_at,
        accepted_at=collab.accepted_at,
        expires_at=collab.expires_at,
        freelancer_name=target.full_name if target else None,
    )


@router.post("/projects/{project_id}/invitations", response_model=CollaboratorRead, status_code=status.HTTP_201_CREATED)
def invite_collaborator(
    project_id: str,
    payload: InviteFreelancerRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if current_user.account_role not in ("client", "freelancer"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account role must be client or freelancer to invite collaborators.",
        )
    expected_target_role = "freelancer" if current_user.account_role == "client" else "client"

    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found.")
    if project.user_id != current_user.id and current_user.role != "ADMIN":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only the project owner can invite collaborators.")

    email = payload.email.strip().lower()
    if email == current_user.email.lower():
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="You cannot invite yourself.")

    target = db.query(User).filter(User.email == email).first()
    if target and target.account_role and target.account_role != expected_target_role:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Registered {expected_target_role} account not found.",
        )

    existing = (
        db.query(ProjectCollaborator)
        .filter(
            ProjectCollaborator.project_id == project_id,
            ProjectCollaborator.status.in_(["pending", "accepted"]),
        )
        .first()
    )
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Project already has a pending invitation or assigned collaborator.",
        )

    raw_token = secrets.token_urlsafe(32)
    token_hash = hashlib.sha256(raw_token.encode("utf-8")).hexdigest()
    collab = ProjectCollaborator(
        project_id=project_id,
        user_id=target.id if target else None,
        invitee_email=email,
        token_hash=token_hash,
        expires_at=datetime.now(timezone.utc) + timedelta(days=7),
        role=expected_target_role,
        status="pending",
        invited_by=current_user.id,
    )
    db.add(collab)
    db.flush()
    if collab.user_id:
        from app.services import notification_service

        notification_service.create_notification(
            db,
            project_id=project_id,
            event_type="collaboration_invited",
            title="Project collaboration invitation",
            description=f"You were invited to collaborate on {project.name}.",
            related_resource_id=collab.id,
            event_key=f"collab_inv:{collab.id}",
            actor_user_id=current_user.id,
            recipient_user_ids=[collab.user_id],
        )
    db.commit()
    db.refresh(collab)
    send_project_invitation_email(
        to_email=email,
        project_name=project.name,
        inviter_name=current_user.full_name or current_user.email,
        inviter_role=current_user.account_role,
        recipient_role=expected_target_role,
        raw_token=raw_token,
    )
    return _to_read(collab, db)


@router.post("/projects/{project_id}/invitations/{invitation_id}/resend", response_model=CollaboratorRead)
def resend_invitation(
    project_id: str,
    invitation_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found.")
    if project.user_id != current_user.id and current_user.role != "ADMIN":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only the project owner can resend invitations.")
    collab = (
        db.query(ProjectCollaborator)
        .filter(ProjectCollaborator.id == invitation_id, ProjectCollaborator.project_id == project_id)
        .first()
    )
    if not collab or collab.status != "pending":
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Only pending invitations can be resent.")
    recipient_email = collab.invitee_email
    if not recipient_email and collab.user_id:
        u = db.query(User).filter(User.id == collab.user_id).first()
        recipient_email = u.email if u else None
    if not recipient_email:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Recipient email unavailable.")

    raw_token = secrets.token_urlsafe(32)
    collab.token_hash = hashlib.sha256(raw_token.encode("utf-8")).hexdigest()
    collab.expires_at = datetime.now(timezone.utc) + timedelta(days=7)
    db.commit()
    db.refresh(collab)
    send_project_invitation_email(
        to_email=recipient_email,
        project_name=project.name,
        inviter_name=current_user.full_name or current_user.email,
        inviter_role=current_user.account_role or "owner",
        recipient_role=collab.role,
        raw_token=raw_token,
    )
    return _to_read(collab, db)


@router.get("/projects/{project_id}/invitations", response_model=list[CollaboratorRead])
def list_project_invitations(
    project_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found.")
    if project.user_id != current_user.id and current_user.role != "ADMIN":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only the project owner can view invitations.")
    rows = (
        db.query(ProjectCollaborator)
        .filter(ProjectCollaborator.project_id == project_id)
        .order_by(ProjectCollaborator.invited_at.desc())
        .all()
    )
    return [_to_read(r, db) for r in rows]


@router.post("/projects/{project_id}/invitations/{invitation_id}/revoke", response_model=CollaboratorRead)
def revoke_invitation(
    project_id: str,
    invitation_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found.")
    if project.user_id != current_user.id and current_user.role != "ADMIN":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only the project owner can revoke invitations.")
    collab = (
        db.query(ProjectCollaborator)
        .filter(ProjectCollaborator.id == invitation_id, ProjectCollaborator.project_id == project_id)
        .first()
    )
    if not collab:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Invitation not found.")
    if collab.status != "pending":
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Only pending invitations can be revoked.")
    collab.status = "revoked"
    if collab.user_id:
        from app.services import notification_service

        notification_service.create_notification(
            db,
            project_id=collab.project_id,
            event_type="collaboration_revoked",
            title="Project invitation revoked",
            description="A pending project collaboration invitation was revoked.",
            related_resource_id=collab.id,
            event_key=f"collab_rev:{collab.id}",
            actor_user_id=current_user.id,
            recipient_user_ids=[collab.user_id],
        )
    db.commit()
    db.refresh(collab)
    return _to_read(collab, db)


@router.get("/collaboration/invitations", response_model=list[CollaboratorRead])
def list_my_invitations(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if current_user.account_role not in ("client", "freelancer"):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Account role required to view invitations.")
    rows = (
        db.query(ProjectCollaborator)
        .filter(
            or_(
                ProjectCollaborator.user_id == current_user.id,
                ProjectCollaborator.invitee_email == current_user.email.lower(),
            )
        )
        .order_by(ProjectCollaborator.invited_at.desc())
        .all()
    )
    return [_to_read(r, db) for r in rows]


@router.get("/collaboration/invitations/preview", response_model=InvitationPreview)
def preview_invitation(token: str = Query(..., min_length=10), db: Session = Depends(get_db)):
    token_hash = hashlib.sha256(token.encode("utf-8")).hexdigest()
    collab = db.query(ProjectCollaborator).filter(ProjectCollaborator.token_hash == token_hash).first()
    if not collab:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Invitation not found.")
    if collab.expires_at and collab.expires_at.replace(tzinfo=timezone.utc) < datetime.now(timezone.utc):
        raise HTTPException(status_code=status.HTTP_410_GONE, detail="Invitation has expired.")
    project = db.query(Project).filter(Project.id == collab.project_id).first()
    inviter = db.query(User).filter(User.id == collab.invited_by).first()
    return InvitationPreview(
        project_name=project.name if project else "BriefReady Project",
        inviter_name=(inviter.full_name or "Project Owner") if inviter else "Project Owner",
        role=collab.role,
        status=collab.status,
        expires_at=collab.expires_at,
    )


@router.post("/collaboration/invitations/accept-by-token", response_model=CollaboratorRead)
def accept_invitation_by_token(
    payload: TokenAcceptRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    token_hash = hashlib.sha256(payload.token.encode("utf-8")).hexdigest()
    collab = db.query(ProjectCollaborator).filter(ProjectCollaborator.token_hash == token_hash).first()
    if not collab:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Invalid or already used invitation token.")
    if collab.expires_at and collab.expires_at.replace(tzinfo=timezone.utc) < datetime.now(timezone.utc):
        raise HTTPException(status_code=status.HTTP_410_GONE, detail="Invitation has expired.")
    if collab.status != "pending":
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Invitation is no longer pending.")
    if collab.invitee_email and collab.invitee_email.lower() != current_user.email.lower():
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This invitation was sent to a different email address.",
        )
    collab.user_id = current_user.id
    collab.status = "accepted"
    collab.accepted_at = datetime.now(timezone.utc)
    collab.token_hash = None
    from app.services import notification_service

    notification_service.create_notification(
        db,
        project_id=collab.project_id,
        event_type="collaboration_accepted",
        title="Collaboration invitation accepted",
        description=f"{current_user.full_name or current_user.email} accepted your project invitation.",
        related_resource_id=collab.id,
        event_key=f"collab_acc:{collab.id}",
        actor_user_id=current_user.id,
        recipient_user_ids=[collab.invited_by],
    )
    db.commit()
    db.refresh(collab)
    return _to_read(collab, db)


@router.post("/collaboration/invitations/{invitation_id}/accept", response_model=CollaboratorRead)
def accept_invitation(
    invitation_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if current_user.account_role not in ("client", "freelancer"):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Account role required to accept invitations.")
    collab = db.query(ProjectCollaborator).filter(ProjectCollaborator.id == invitation_id).first()
    is_recipient = collab and (
        collab.user_id == current_user.id
        or (
            collab.user_id is None
            and collab.invitee_email
            and collab.invitee_email.lower() == current_user.email.lower()
        )
    )
    if not is_recipient:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Invitation not found.")
    if collab.status != "pending":
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Invitation is no longer pending.")
    collab.user_id = current_user.id
    collab.status = "accepted"
    collab.accepted_at = datetime.now(timezone.utc)
    from app.services import notification_service

    notification_service.create_notification(
        db,
        project_id=collab.project_id,
        event_type="collaboration_accepted",
        title="Collaboration invitation accepted",
        description=f"{current_user.full_name or current_user.email} accepted your project invitation.",
        related_resource_id=collab.id,
        event_key=f"collab_acc:{collab.id}",
        actor_user_id=current_user.id,
        recipient_user_ids=[collab.invited_by],
    )
    db.commit()
    db.refresh(collab)
    return _to_read(collab, db)


@router.post("/collaboration/invitations/{invitation_id}/decline", response_model=CollaboratorRead)
def decline_invitation(
    invitation_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if current_user.account_role not in ("client", "freelancer"):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Account role required to decline invitations.")
    collab = db.query(ProjectCollaborator).filter(ProjectCollaborator.id == invitation_id).first()
    is_recipient = collab and (
        collab.user_id == current_user.id
        or (
            collab.user_id is None
            and collab.invitee_email
            and collab.invitee_email.lower() == current_user.email.lower()
        )
    )
    if not is_recipient:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Invitation not found.")
    if collab.status != "pending":
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Invitation is no longer pending.")
    collab.user_id = current_user.id
    collab.status = "declined"
    from app.services import notification_service

    notification_service.create_notification(
        db,
        project_id=collab.project_id,
        event_type="collaboration_declined",
        title="Collaboration invitation declined",
        description=f"{current_user.full_name or current_user.email} declined your project invitation.",
        related_resource_id=collab.id,
        event_key=f"collab_dec:{collab.id}",
        actor_user_id=current_user.id,
        recipient_user_ids=[collab.invited_by],
    )
    db.commit()
    db.refresh(collab)
    return _to_read(collab, db)
