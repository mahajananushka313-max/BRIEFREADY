import hashlib
import json
import logging
import secrets
from datetime import datetime, timedelta, timezone

from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Request, status
from google.auth.transport import requests as google_requests
from google.oauth2 import id_token as google_id_token
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import get_db
from app.core.rate_limit import rate_limit_login, rate_limit_password_change
from app.core.security import (
    create_access_token,
    get_current_user,
    hash_password,
    needs_rehash,
    verify_password,
)
from app.models.user import EmailVerificationToken, PasswordResetToken, User
from app.services.email_service import send_password_reset_email

router = APIRouter()
logger = logging.getLogger(__name__)


class RegisterRequest(BaseModel):
    full_name: str = Field(default="", max_length=255)
    email: str = Field(..., min_length=3, max_length=255)
    password: str = Field(..., min_length=6, max_length=128)
    confirm_password: str | None = Field(default=None, max_length=128)
    terms_accepted: bool = True


class LoginRequest(BaseModel):
    email: str = Field(..., min_length=3, max_length=255)
    password: str = Field(..., min_length=1, max_length=128)
    remember_me: bool = False


class GoogleAuthRequest(BaseModel):
    id_token: str = Field(..., min_length=10)


class ForgotPasswordRequest(BaseModel):
    email: str = Field(..., min_length=3, max_length=255)


class ResetPasswordRequest(BaseModel):
    token: str = Field(..., min_length=10)
    new_password: str = Field(..., min_length=8, max_length=128)


class ProfileUpdateRequest(BaseModel):
    full_name: str | None = Field(default=None, max_length=255)
    avatar_url: str | None = Field(default=None, max_length=500)


class ChangePasswordRequest(BaseModel):
    current_password: str = Field(..., min_length=1, max_length=128)
    new_password: str = Field(..., min_length=8, max_length=128)


class UserRead(BaseModel):
    id: str
    full_name: str
    email: str
    role: str
    account_role: str | None = None
    onboarding_completed: bool = False
    profile_metadata: dict | None = None
    avatar_url: str | None = None
    email_verified: bool = False
    created_at: datetime


class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserRead


def _to_user_read(user: User) -> UserRead:
    meta = None
    if user.profile_metadata:
        try:
            meta = json.loads(user.profile_metadata)
        except Exception:
            meta = None
    return UserRead(
        id=user.id,
        full_name=user.full_name,
        email=user.email,
        role=user.role,
        account_role=user.account_role,
        onboarding_completed=bool(user.onboarding_completed),
        profile_metadata=meta,
        avatar_url=user.avatar_url,
        email_verified=user.email_verified,
        created_at=user.created_at,
    )


@router.post("/register", response_model=AuthResponse, status_code=status.HTTP_201_CREATED)
def register(payload: RegisterRequest, db: Session = Depends(get_db)):
    if not payload.terms_accepted:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="You must accept the terms to create an account.",
        )
    if payload.confirm_password is not None and payload.password != payload.confirm_password:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Passwords do not match.",
        )
    email = payload.email.strip().lower()
    if db.query(User).filter(User.email == email).first():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )
    # Ordinary visitors can NEVER register themselves as ADMIN
    user = User(
        full_name=payload.full_name.strip(),
        email=email,
        password_hash=hash_password(payload.password),
        role="USER",
        email_verified=False,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    token = create_access_token(user.id, user.role, user.token_version)
    return AuthResponse(access_token=token, user=_to_user_read(user))


@router.post("/login", response_model=AuthResponse, dependencies=[Depends(rate_limit_login)])
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    email = payload.email.strip().lower()
    user = db.query(User).filter(User.email == email).first()
    if not user or not user.password_hash or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )
    if needs_rehash(user.password_hash):
        user.password_hash = hash_password(payload.password)
        db.commit()
        db.refresh(user)
    ttl = 7 * 86400 if payload.remember_me else 86400
    token = create_access_token(user.id, user.role, user.token_version, ttl_seconds=ttl)
    return AuthResponse(access_token=token, user=_to_user_read(user))


@router.post("/logout")
def logout(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    current_user.token_version += 1
    db.commit()
    return {"message": "Logged out successfully."}


@router.post("/demo-session")
def create_demo_session(request: Request, db: Session = Depends(get_db)):
    from app.core.rate_limit import SlidingWindowRateLimiter
    from app.services.demo_service import create_isolated_demo_session

    client_ip = request.client.host if request.client else "unknown"
    SlidingWindowRateLimiter().check(f"demo-session:{client_ip}", limit=15, window_seconds=300)
    demo_user, token, project_id = create_isolated_demo_session(db)
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": UserRead.model_validate(demo_user, from_attributes=True),
        "demo_project_id": project_id,
    }


@router.post("/google", response_model=AuthResponse)
def google_sign_in(payload: GoogleAuthRequest, db: Session = Depends(get_db)):
    client_id = (settings.GOOGLE_CLIENT_ID or "").strip()
    if not client_id:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Google Sign-In is not configured on the server.",
        )
    try:
        idinfo = google_id_token.verify_oauth2_token(
            payload.id_token,
            google_requests.Request(),
            client_id,
            clock_skew_in_seconds=10,
        )
    except Exception as exc:
        logger.warning("Google ID token verification failed: %s: %s", type(exc).__name__, str(exc))
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid Google ID token.",
        ) from exc

    if idinfo.get("iss") not in {"accounts.google.com", "https://accounts.google.com"}:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token issuer.")
    if not idinfo.get("email_verified"):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Google account email is not verified.",
        )

    sub = idinfo["sub"]
    email = idinfo["email"].strip().lower()
    name = idinfo.get("name", "")
    picture = idinfo.get("picture")

    user = db.query(User).filter(User.google_sub == sub).first()
    if not user:
        existing_by_email = db.query(User).filter(User.email == email).first()
        if existing_by_email:
            # Prevent unsafe takeover of unverified password accounts
            if existing_by_email.google_sub and existing_by_email.google_sub != sub:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail="Email is already linked to another Google account.",
                )
            existing_by_email.google_sub = sub
            existing_by_email.email_verified = True
            if not existing_by_email.avatar_url and picture:
                existing_by_email.avatar_url = picture
            user = existing_by_email
        else:
            user = User(
                full_name=name,
                email=email,
                password_hash=None,
                role="USER",
                avatar_url=picture,
                email_verified=True,
                google_sub=sub,
            )
            db.add(user)
        db.commit()
        db.refresh(user)

    token = create_access_token(user.id, user.role, user.token_version)
    return AuthResponse(access_token=token, user=_to_user_read(user))


@router.post("/forgot-password")
def forgot_password(payload: ForgotPasswordRequest, db: Session = Depends(get_db)):
    email = payload.email.strip().lower()
    user = db.query(User).filter(User.email == email).first()
    if user:
        raw_token = secrets.token_urlsafe(32)
        token_hash = hashlib.sha256(raw_token.encode("utf-8")).hexdigest()
        db.add(
            PasswordResetToken(
                user_id=user.id,
                token_hash=token_hash,
                expires_at=datetime.now(timezone.utc) + timedelta(minutes=30),
            )
        )
        db.commit()
        send_password_reset_email(user.email, raw_token)
    return {"message": "If an account exists for that email, a password reset link has been prepared."}


@router.post("/reset-password")
def reset_password(payload: ResetPasswordRequest, db: Session = Depends(get_db)):
    token_hash = hashlib.sha256(payload.token.encode("utf-8")).hexdigest()
    record = db.query(PasswordResetToken).filter(PasswordResetToken.token_hash == token_hash).first()
    now = datetime.now(timezone.utc)
    if not record or record.used_at is not None or record.expires_at.replace(tzinfo=timezone.utc) < now:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or expired password reset token.",
        )
    user = db.query(User).filter(User.id == record.user_id).first()
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found.")

    user.password_hash = hash_password(payload.new_password)
    user.token_version += 1
    record.used_at = now
    db.commit()
    return {"message": "Password has been reset successfully."}


@router.post("/verify-email")
def verify_email(token: str, db: Session = Depends(get_db)):
    token_hash = hashlib.sha256(token.encode("utf-8")).hexdigest()
    record = (
        db.query(EmailVerificationToken)
        .filter(EmailVerificationToken.token_hash == token_hash)
        .first()
    )
    now = datetime.now(timezone.utc)
    if not record or record.used_at is not None or record.expires_at.replace(tzinfo=timezone.utc) < now:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or expired verification token.",
        )
    user = db.query(User).filter(User.id == record.user_id).first()
    if user:
        user.email_verified = True
        record.used_at = now
        db.commit()
    return {"message": "Email verified successfully."}


class SelectRoleRequest(BaseModel):
    account_role: Literal["client", "freelancer"]


@router.post("/select-role", response_model=UserRead)
def select_account_role(
    payload: SelectRoleRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Persist initial account role (client or freelancer) once for the authenticated user."""
    if current_user.account_role in ("client", "freelancer"):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Account role is already set.",
        )
    current_user.account_role = payload.account_role
    db.commit()
    db.refresh(current_user)
    return _to_user_read(current_user)


class CompleteOnboardingRequest(BaseModel):
    full_name: str = Field(..., min_length=1, max_length=255)
    company_name: str | None = Field(default=None, max_length=255)
    project_categories: list[str] = Field(default_factory=list)
    hiring_needs: str | None = Field(default=None, max_length=2000)
    professional_title: str | None = Field(default=None, max_length=255)
    skills: list[str] = Field(default_factory=list)
    experience_level: Literal["Beginner", "Intermediate", "Experienced"] | None = None
    portfolio_url: str | None = Field(default=None, max_length=500)
    bio: str | None = Field(default=None, max_length=2000)


@router.post("/complete-onboarding", response_model=UserRead)
def complete_onboarding(
    payload: CompleteOnboardingRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Persist role-specific onboarding profile for the authenticated user."""
    if current_user.account_role not in ("client", "freelancer"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Account role must be selected before completing onboarding.",
        )

    full_name = payload.full_name.strip()
    if not full_name:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Full name is required.")

    if current_user.account_role == "client":
        meta = {
            "company_name": (payload.company_name or "").strip() or None,
            "project_categories": [c.strip() for c in payload.project_categories if c.strip()],
            "hiring_needs": (payload.hiring_needs or "").strip() or None,
        }
    else:
        if not (payload.professional_title or "").strip():
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Professional title is required for freelancers.",
            )
        portfolio = (payload.portfolio_url or "").strip() or None
        if portfolio and not (portfolio.startswith("http://") or portfolio.startswith("https://")):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Portfolio URL must start with http:// or https://.",
            )
        meta = {
            "professional_title": payload.professional_title.strip(),
            "skills": [s.strip() for s in payload.skills if s.strip()],
            "experience_level": payload.experience_level or "Intermediate",
            "portfolio_url": portfolio,
            "bio": (payload.bio or "").strip() or None,
        }

    current_user.full_name = full_name
    current_user.profile_metadata = json.dumps(meta)
    current_user.onboarding_completed = True
    db.commit()
    db.refresh(current_user)
    return _to_user_read(current_user)


@router.get("/me", response_model=UserRead)
def me(current_user: User = Depends(get_current_user)):
    return _to_user_read(current_user)


@router.patch("/profile", response_model=UserRead)
def update_profile(
    payload: ProfileUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if payload.full_name is not None:
        current_user.full_name = payload.full_name.strip()
    if payload.avatar_url is not None:
        current_user.avatar_url = payload.avatar_url.strip() or None
    db.commit()
    db.refresh(current_user)
    return _to_user_read(current_user)


@router.post("/change-password", dependencies=[Depends(rate_limit_password_change)])
def change_password(
    payload: ChangePasswordRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not current_user.password_hash or not verify_password(
        payload.current_password, current_user.password_hash
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Current password is incorrect.",
        )
    current_user.password_hash = hash_password(payload.new_password)
    current_user.token_version += 1
    db.commit()
    return {"message": "Password updated successfully."}


@router.delete("/account", status_code=status.HTTP_204_NO_CONTENT)
def delete_account(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    db.delete(current_user)
    db.commit()
