from fastapi import APIRouter

from app.api.routes import (
    analysis,
    auth,
    briefs,
    chat,
    clarifications,
    client_portal,
    collaboration,
    deliverables,
    directory,
    discovery,
    documents,
    evidence,
    health,
    lifecycle,
    meetings,
    milestones,
    negotiator,
    notifications,
    projects,
    requirements,
    risks,
    scope,
    settings,
    traceability,
    voice_notes,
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
api_router.include_router(health.router, prefix="/health", tags=["health"])
api_router.include_router(traceability.router, prefix="/traceability", tags=["traceability"])
api_router.include_router(risks.router, prefix="/risks", tags=["risks"])
api_router.include_router(negotiator.router, prefix="/negotiator", tags=["negotiator"])
api_router.include_router(meetings.router, prefix="/meetings", tags=["meetings"])
api_router.include_router(notifications.router, prefix="/notifications", tags=["notifications"])
api_router.include_router(settings.router, prefix="/settings", tags=["settings"])
api_router.include_router(collaboration.router, tags=["collaboration"])
api_router.include_router(discovery.router, tags=["discovery"])
api_router.include_router(directory.router, tags=["directory"])
api_router.include_router(voice_notes.router, prefix="/voice-notes", tags=["voice-notes"])
api_router.include_router(milestones.router, prefix="/milestones", tags=["milestones"])
