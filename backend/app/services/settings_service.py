from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.ai.gemini_client import AIAnalysisError, GeminiClient
from app.core.config import settings as env_settings
from app.core.security import decrypt_secret, encrypt_secret
from app.models.app_settings import AppSettings
from app.schemas.settings import ConnectionTestResponse, SettingsRead, SettingsUpdate

SUPPORTED_GEMINI_MODELS = [
    "gemini-3.5-flash-lite",
    "gemini-2.5-flash",
    "gemini-2.5-pro",
]


def _mask_key(key: str | None) -> str | None:
    if not key or not key.strip():
        return None
    k = key.strip()
    if len(k) <= 6:
        return "••••••"
    return f"••••••{k[-4:]}"


def get_or_create_settings(db: Session) -> AppSettings:
    row = db.query(AppSettings).filter(AppSettings.id == 1).first()
    if row:
        return row

    env_key = (env_settings.GEMINI_API_KEY or "").strip()
    if env_key == "your-gemini-api-key-here":
        env_key = ""

    initial_mode = "demo" if env_settings.DEMO_MODE or not env_key else "live"
    model = (
        env_settings.GEMINI_MODEL
        if env_settings.GEMINI_MODEL in SUPPORTED_GEMINI_MODELS
        else "gemini-3.5-flash-lite"
    )
    row = AppSettings(
        id=1,
        ai_mode=initial_mode,
        ai_provider="google_gemini",
        gemini_model=model,
        gemini_api_key=encrypt_secret(env_key) if env_key else None,
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


def get_effective_api_key(row: AppSettings) -> str | None:
    """Decrypt DB-stored key, falling back to backend environment secret."""
    db_key = decrypt_secret(row.gemini_api_key)
    if db_key and db_key.strip():
        return db_key.strip()
    env_key = (env_settings.GEMINI_API_KEY or "").strip()
    if env_key and env_key != "your-gemini-api-key-here":
        return env_key
    return None


def _to_read(row: AppSettings) -> SettingsRead:
    effective_key = get_effective_api_key(row)
    has_key = bool(effective_key)
    return SettingsRead(
        ai_mode=row.ai_mode,
        ai_provider=row.ai_provider,
        gemini_model=row.gemini_model,
        supported_models=SUPPORTED_GEMINI_MODELS,
        has_api_key=has_key,
        masked_api_key=_mask_key(effective_key),
        live_ai_ready=(row.ai_mode == "live" and has_key),
        auto_extract_deliverables=row.auto_extract_deliverables,
        strict_evidence_offsets=row.strict_evidence_offsets,
        updated_at=row.updated_at,
    )


def get_settings_read(db: Session) -> SettingsRead:
    return _to_read(get_or_create_settings(db))


def update_settings(db: Session, payload: SettingsUpdate) -> SettingsRead:
    row = get_or_create_settings(db)

    if payload.clear_api_key:
        row.gemini_api_key = None
        if row.ai_mode == "live":
            row.ai_mode = "demo"
    elif payload.api_key is not None:
        cleaned = payload.api_key.strip()
        if not cleaned:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="API key cannot be blank.",
            )
        row.gemini_api_key = encrypt_secret(cleaned)

    if payload.gemini_model is not None:
        if payload.gemini_model not in SUPPORTED_GEMINI_MODELS:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Unsupported model '{payload.gemini_model}'. Supported: {', '.join(SUPPORTED_GEMINI_MODELS)}",
            )
        row.gemini_model = payload.gemini_model

    if payload.ai_mode is not None:
        if payload.ai_mode not in {"demo", "live"}:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="ai_mode must be 'demo' or 'live'.",
            )
        if payload.ai_mode == "live" and not get_effective_api_key(row):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Cannot activate Live AI Mode without a configured Gemini API key.",
            )
        row.ai_mode = payload.ai_mode

    if payload.auto_extract_deliverables is not None:
        row.auto_extract_deliverables = payload.auto_extract_deliverables
    if payload.strict_evidence_offsets is not None:
        row.strict_evidence_offsets = payload.strict_evidence_offsets

    db.commit()
    db.refresh(row)
    return _to_read(row)


def test_gemini_connection(
    db: Session, client_override: GeminiClient | None = None
) -> ConnectionTestResponse:
    row = get_or_create_settings(db)
    effective_key = get_effective_api_key(row)
    if not client_override and not effective_key:
        return ConnectionTestResponse(
            success=False,
            model=row.gemini_model,
            message="No Gemini API key configured on the backend.",
        )

    try:
        client = client_override or GeminiClient(
            api_key=effective_key, model=row.gemini_model
        )
        client.generate_json('Return a JSON object with key "ok" set to true.')
        return ConnectionTestResponse(
            success=True,
            model=row.gemini_model,
            message=f"Successfully connected to {row.gemini_model}.",
        )
    except AIAnalysisError as exc:
        return ConnectionTestResponse(
            success=False,
            model=row.gemini_model,
            message=str(exc),
        )
