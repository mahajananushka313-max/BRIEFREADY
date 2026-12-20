from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class BriefGenerateRequest(BaseModel):
    project_id: str
    analysis_run_id: str | None = None
    title: str | None = Field(default=None, max_length=255)


class BriefUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=255)
    content_markdown: str | None = None
    status: str | None = Field(default=None, max_length=50)


class BriefRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    project_id: str
    analysis_run_id: str | None
    title: str
    content_markdown: str
    version: int
    status: str
    updated_at: datetime
