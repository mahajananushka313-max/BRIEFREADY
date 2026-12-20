from datetime import datetime

from pydantic import BaseModel, ConfigDict


class AnalysisRunCreate(BaseModel):
    project_id: str
    mode: str | None = None


class AnalysisRunRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    project_id: str
    version: int
    status: str
    mode: str
    error_message: str | None
    created_at: datetime
    completed_at: datetime | None
