from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class ClarificationCreate(BaseModel):
    project_id: str
    analysis_run_id: str | None = None
    requirement_id: str | None = None
    question: str = Field(..., min_length=1)
    priority: str = Field(default="medium", max_length=50)


class ClarificationAnswer(BaseModel):
    answer: str = Field(..., min_length=1)
    status: str = Field(default="answered", max_length=50)


class ClarificationUpdate(BaseModel):
    question: str | None = Field(default=None, min_length=1)
    answer: str | None = None
    status: str | None = Field(default=None, max_length=50)
    priority: str | None = Field(default=None, max_length=50)


class ClarificationRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    project_id: str
    analysis_run_id: str | None
    requirement_id: str | None
    question: str
    answer: str | None
    status: str
    priority: str
    answered_at: datetime | None
