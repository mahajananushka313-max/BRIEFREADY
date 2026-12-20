from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.schemas.analysis import AnalysisRunCreate, AnalysisRunRead
from app.services import analysis_service

router = APIRouter()


@router.post("/run", response_model=AnalysisRunRead, status_code=status.HTTP_201_CREATED)
def run_analysis(payload: AnalysisRunCreate, db: Session = Depends(get_db)):
    return analysis_service.create_analysis_run(db, payload)


@router.get("/project/{project_id}/runs", response_model=list[AnalysisRunRead])
def list_project_runs(project_id: str, db: Session = Depends(get_db)):
    return analysis_service.list_project_runs(db, project_id)


@router.get("/project/{project_id}/status")
def get_analysis_status(project_id: str, db: Session = Depends(get_db)):
    return analysis_service.get_latest_status(db, project_id)


@router.get("/runs/{run_id}", response_model=AnalysisRunRead)
def get_analysis_run(run_id: str, db: Session = Depends(get_db)):
    return analysis_service.get_analysis_run(db, run_id)
