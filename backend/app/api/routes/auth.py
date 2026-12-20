from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.rate_limit import rate_limit_login, rate_limit_password_change
from app.core.security import (
    create_access_token,
    get_current_user,
    hash_password,
    needs_rehash,
    require_admin_user,
    verify_password,
)
from app.models.user import User

router = APIRouter()


class AuthCredentials(BaseModel):
    email: str = Field(..., min_length=3, max_length=255)
    password: str = Field(..., min_length=6, max_length=128)


class UserRead(BaseModel):
    id: str
    email: str
    role: str


class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserRead


@router.post("/register", response_model=AuthResponse, status_code=status.HTTP_201_CREATED)
def register(payload: AuthCredentials, db: Session = Depends(get_db)):
    email = payload.email.strip().lower()
    if db.query(User).filter(User.email == email).first():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )
    # Ordinary visitors can NEVER register themselves as ADMIN
    user = User(email=email, password_hash=hash_password(payload.password), role="USER")
    db.add(user)
    db.commit()
    db.refresh(user)
    token = create_access_token(user.id, user.role)
    return AuthResponse(
        access_token=token,
        user=UserRead(id=user.id, email=user.email, role=user.role),
    )


@router.post("/login", response_model=AuthResponse, dependencies=[Depends(rate_limit_login)])
def login(payload: AuthCredentials, db: Session = Depends(get_db)):
    email = payload.email.strip().lower()
    user = db.query(User).filter(User.email == email).first()
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )
    if needs_rehash(user.password_hash):
        user.password_hash = hash_password(payload.password)
        db.commit()
        db.refresh(user)
    token = create_access_token(user.id, user.role)
    return AuthResponse(
        access_token=token,
        user=UserRead(id=user.id, email=user.email, role=user.role),
    )


@router.get("/me", response_model=UserRead)
def me(current_user: User = Depends(get_current_user)):
    return UserRead(id=current_user.id, email=current_user.email, role=current_user.role)


class ChangePasswordRequest(BaseModel):
    current_password: str = Field(..., min_length=1, max_length=128)
    new_password: str = Field(..., min_length=8, max_length=128)


@router.post("/change-password", dependencies=[Depends(rate_limit_password_change)])
def change_admin_password(
    payload: ChangePasswordRequest,
    current_admin: User = Depends(require_admin_user),
    db: Session = Depends(get_db),
):
    if not verify_password(payload.current_password, current_admin.password_hash):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Current password is incorrect.",
        )
    current_admin.password_hash = hash_password(payload.new_password)
    db.commit()
    return {"message": "Administrator password updated successfully."}
