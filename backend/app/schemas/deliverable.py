from pydantic import BaseModel, ConfigDict, Field


class DeliverableCreate(BaseModel):
    project_id: str
    analysis_run_id: str | None = None
    title: str = Field(..., min_length=1, max_length=255)
    description: str | None = None
    due_phase: str | None = Field(default=None, max_length=100)
    status: str = Field(default="planned", max_length=50)


class DeliverableUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=255)
    description: str | None = None
    due_phase: str | None = Field(default=None, max_length=100)
    status: str | None = Field(default=None, max_length=50)


class DeliverableRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    project_id: str
    analysis_run_id: str | None
    title: str
    description: str | None
    due_phase: str | None
    status: str
