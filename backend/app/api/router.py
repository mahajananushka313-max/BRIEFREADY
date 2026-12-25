from fastapi import APIRouter

from app.api.routes import (
    analysis,
    auth,
    briefs,
    chat,
    clarifications,
    client_portal,
    deliverables,
    documents,
    evidence,
    lifecycle,
    projects,
    requirements,
    scope,
    settings,
)

api_router = APIRouter()
api_router.include_router(auth.router, prefix="/auth", tags=["auth"])
api_router.include_router(projects.router, prefix="/projects", tags=["projects"])
api_router.include_router(documents.router, prefix="/documents", tags=["documents"])
api_router.include_router(analysis.router, prefix="/analysis", tags=["analysis"])
api_router.include_router(requirements.router, prefix="/requirements", tags=["requirements"])
api_router.include_router(evidence.router, prefix="/evidence", tags=["evidence"])
api_router.include_router(clarifications.router, prefix="/clarifications", tags=["clarifications"])
api_router.include_router(deliverables.router, prefix="/deliverables", tags=["deliverables"])
api_router.include_router(briefs.router, prefix="/briefs", tags=["briefs"])
api_router.include_router(chat.router, prefix="/chat", tags=["chat"])
api_router.include_router(client_portal.router, prefix="/client-portal", tags=["client-portal"])
api_router.include_router(scope.router, prefix="/scope", tags=["scope"])
api_router.include_router(lifecycle.router, prefix="/lifecycle", tags=["lifecycle"])
api_router.include_router(settings.router, prefix="/settings", tags=["settings"])
