from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.rate_limit import rate_limit_connection_test
from app.core.security import require_admin_user
from app.schemas.settings import ConnectionTestResponse, SettingsRead, SettingsUpdate
from app.services import settings_service

router = APIRouter()


@router.get("", response_model=SettingsRead, dependencies=[Depends(require_admin_user)])
def get_settings(db: Session = Depends(get_db)):
    return settings_service.get_settings_read(db)


@router.patch("", response_model=SettingsRead, dependencies=[Depends(require_admin_user)])
def update_settings(payload: SettingsUpdate, db: Session = Depends(get_db)):
    return settings_service.update_settings(db, payload)


@router.post(
    "/test-connection",
    response_model=ConnectionTestResponse,
    dependencies=[Depends(require_admin_user), Depends(rate_limit_connection_test)],
)
def test_connection(db: Session = Depends(get_db)):
    return settings_service.test_gemini_connection(db)
