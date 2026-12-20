from pydantic import BaseModel, ConfigDict, Field


class RequirementCreate(BaseModel):
    project_id: str
    analysis_run_id: str | None = None
    title: str = Field(..., min_length=1, max_length=255)
    description: str | None = None
    category: str = Field(default="functional", max_length=100)
    priority: str = Field(default="medium", max_length=50)
    status: str = Field(default="proposed", max_length=50)
    is_information_gap: bool = False
    confidence_score: float | None = Field(default=None, ge=0.0, le=1.0)


class RequirementUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=255)
    description: str | None = None
    category: str | None = Field(default=None, max_length=100)
    priority: str | None = Field(default=None, max_length=50)
    status: str | None = Field(default=None, max_length=50)
    is_information_gap: bool | None = None


class RequirementRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    project_id: str
    analysis_run_id: str | None
    title: str
    description: str | None
    category: str
    priority: str
    status: str
    is_information_gap: bool
    confidence_score: float | None
