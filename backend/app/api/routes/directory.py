import json
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.collaboration import ProjectCollaborator
from app.models.project import Project
from app.models.user import User

router = APIRouter()


class FreelancerProfileUpdate(BaseModel):
    full_name: str = Field(..., min_length=1, max_length=255)
    professional_title: str = Field(..., min_length=1, max_length=255)
    skills: list[str] = Field(default_factory=list)
    experience_level: Literal["Beginner", "Intermediate", "Experienced"] = "Intermediate"
    portfolio_url: str | None = Field(default=None, max_length=500)
    bio: str | None = Field(default=None, max_length=2000)
    availability: Literal["Available", "Limited", "Unavailable"] = "Available"
    preferred_categories: list[str] = Field(default_factory=list)
    is_discoverable: bool = False


class PublicFreelancerProfile(BaseModel):
    id: str
    full_name: str
    professional_title: str | None = None
    skills: list[str] = Field(default_factory=list)
    experience_level: str | None = None
    portfolio_url: str | None = None
    bio: str | None = None
    availability: str = "Available"
    preferred_categories: list[str] = Field(default_factory=list)
    is_discoverable: bool = False


class DirectoryInviteRequest(BaseModel):
    project_id: str


def _parse_meta(user: User) -> dict:
    if not user.profile_metadata:
        return {}
    try:
        return json.loads(user.profile_metadata) or {}
    except Exception:
        return {}


def _to_public_profile(user: User) -> PublicFreelancerProfile:
    meta = _parse_meta(user)
    return PublicFreelancerProfile(
        id=user.id,
        full_name=user.full_name or "Freelancer",
        professional_title=meta.get("professional_title"),
        skills=meta.get("skills") or [],
        experience_level=meta.get("experience_level"),
        portfolio_url=meta.get("portfolio_url"),
        bio=meta.get("bio"),
        availability=meta.get("availability") or "Available",
        preferred_categories=meta.get("preferred_categories") or [],
        is_discoverable=bool(user.is_discoverable),
    )


@router.get("/directory/me", response_model=PublicFreelancerProfile)
def get_my_freelancer_profile(current_user: User = Depends(get_current_user)):
    if current_user.account_role != "freelancer":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only freelancer accounts have a directory profile.")
    return _to_public_profile(current_user)


@router.put("/directory/me", response_model=PublicFreelancerProfile)
def update_my_freelancer_profile(
    payload: FreelancerProfileUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if current_user.account_role != "freelancer":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only freelancer accounts can edit a directory profile.")
    portfolio = (payload.portfolio_url or "").strip() or None
    if portfolio and not (portfolio.startswith("http://") or portfolio.startswith("https://")):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Portfolio URL must start with http:// or https://.")

    meta = _parse_meta(current_user)
    meta.update(
        {
            "professional_title": payload.professional_title.strip(),
            "skills": [s.strip() for s in payload.skills if s.strip()],
            "experience_level": payload.experience_level,
            "portfolio_url": portfolio,
            "bio": (payload.bio or "").strip() or None,
            "availability": payload.availability,
            "preferred_categories": [c.strip() for c in payload.preferred_categories if c.strip()],
        }
    )
    current_user.full_name = payload.full_name.strip()
    current_user.profile_metadata = json.dumps(meta)
    current_user.is_discoverable = payload.is_discoverable
    db.commit()
    db.refresh(current_user)
    return _to_public_profile(current_user)


@router.get("/directory/freelancers", response_model=list[PublicFreelancerProfile])
def list_public_freelancers(
    q: str | None = Query(default=None),
    skill: str | None = Query(default=None),
    category: str | None = Query(default=None),
    availability: str | None = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if current_user.account_role != "client" and current_user.role != "ADMIN":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only client accounts can browse the freelancer directory.")
    users = (
        db.query(User)
        .filter(User.account_role == "freelancer", User.is_discoverable.is_(True))
        .order_by(User.created_at.desc())
        .all()
    )
    profiles = [_to_public_profile(u) for u in users]
    if q and q.strip():
        term = q.strip().lower()
        profiles = [
            p for p in profiles
            if term in p.full_name.lower()
            or term in (p.professional_title or "").lower()
            or term in (p.bio or "").lower()
            or any(term in s.lower() for s in p.skills)
        ]
    if skill and skill.strip():
        s_term = skill.strip().lower()
        profiles = [p for p in profiles if any(s_term in s.lower() for s in p.skills)]
    if category and category.strip():
        c_term = category.strip().lower()
        profiles = [p for p in profiles if any(c_term in c.lower() for c in p.preferred_categories)]
    if availability and availability.strip():
        profiles = [p for p in profiles if p.availability.lower() == availability.strip().lower()]
    return profiles


@router.get("/directory/freelancers/{freelancer_id}", response_model=PublicFreelancerProfile)
def get_public_freelancer(
    freelancer_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if current_user.account_role != "client" and current_user.role != "ADMIN":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only client accounts can view directory profiles.")
    user = (
        db.query(User)
        .filter(User.id == freelancer_id, User.account_role == "freelancer", User.is_discoverable.is_(True))
        .first()
    )
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Freelancer profile not found.")
    return _to_public_profile(user)


@router.post("/directory/freelancers/{freelancer_id}/invite", status_code=status.HTTP_201_CREATED)
def invite_from_directory(
    freelancer_id: str,
    payload: DirectoryInviteRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if current_user.account_role != "client":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only client accounts can invite freelancers.")
    project = db.query(Project).filter(Project.id == payload.project_id).first()
    if not project or (project.user_id != current_user.id and current_user.role != "ADMIN"):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found.")
    target = (
        db.query(User)
        .filter(User.id == freelancer_id, User.account_role == "freelancer", User.is_discoverable.is_(True))
        .first()
    )
    if not target:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Freelancer profile not found.")
    existing = (
        db.query(ProjectCollaborator)
        .filter(ProjectCollaborator.project_id == project.id, ProjectCollaborator.status.in_(["pending", "accepted"]))
        .first()
    )
    if existing:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Project already has a pending invitation or assigned freelancer.")
    collab = ProjectCollaborator(
        project_id=project.id,
        user_id=target.id,
        role="freelancer",
        status="pending",
        invited_by=current_user.id,
    )
    db.add(collab)
    db.commit()
    db.refresh(collab)
    return {"id": collab.id, "project_id": collab.project_id, "status": collab.status}
