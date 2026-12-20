from datetime import datetime

from pydantic import BaseModel, ConfigDict


class SettingsRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    ai_mode: str
    ai_provider: str
    gemini_model: str
    supported_models: list[str]
    has_api_key: bool
    masked_api_key: str | None
    live_ai_ready: bool
    auto_extract_deliverables: bool
    strict_evidence_offsets: bool
    updated_at: datetime


class SettingsUpdate(BaseModel):
    ai_mode: str | None = None
    gemini_model: str | None = None
    api_key: str | None = None
    clear_api_key: bool = False
    auto_extract_deliverables: bool | None = None
    strict_evidence_offsets: bool | None = None


class ConnectionTestResponse(BaseModel):
    success: bool
    model: str
    message: str
