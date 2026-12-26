# BriefReady Architecture

## System Overview

BriefReady is a full-stack AI-powered project scoping and collaboration platform built with a **React + TypeScript** frontend, a **FastAPI + SQLAlchemy** backend, **Neon PostgreSQL** (SQLite for local/isolated testing), and **Google Gemini** for requirement extraction and conversational assistance.

## Frontend Architecture (`frontend/`)

- **Routing & Layouts:** `App.tsx` defines public routes (`/`, `/login`, `/signup`, `/forgot-password`, `/reset-password`, `/client/:token`, `/invitations/accept`), onboarding routes (`/onboarding/role`, `/onboarding/client`, `/onboarding/freelancer`), and authenticated workspace routes wrapped in `AppLayout.tsx` (with `NotificationBell`, `QuickActionDock`, and `FloatingAssistant`).
- **Role-Aware Workspaces:** `ClientDashboard.tsx` and `Dashboard.tsx` route clients and freelancers to tailored views while sharing `ProjectDetails.tsx` and `Round3IntelligencePanel.tsx` for project-level analysis.
- **Services:** Typed API clients in `frontend/src/services/` (`api.ts`, `round3Service.ts`, `chatService.ts`, `collaborationService.ts`, `discoveryService.ts`, `directoryService.ts`, etc.).

## Backend Architecture (`backend/`)

- **API Layer (`app/api/router.py`):** Modular FastAPI routers under `/api/v1` with JWT authentication (`get_current_user`) and RBAC (`ADMIN` / `USER`) + participant role checks (`client` / `freelancer`).
- **Service Layer (`app/services/`):**
  - `analysis_service.py`: Orchestrates `AnalysisRun` execution, Gemini/Demo extraction, `Evidence` span mapping, `Clarification` deduplication, `Deliverable` creation, and automatic `scope_service.analyze_project_scope()` execution on completion.
  - `evidence_service.py`: Verifies `Evidence` excerpts against `SourceDocument.extracted_text` (exact slice, whitespace-normalized fallback, or `unsupported`).
  - `scope_service.py`: Deterministic **ScopeGuard** issue detection and **ReadyCheck** (`calculate_readiness`) scoring.
  - `requirement_service.py`: Scopes default `list_project_requirements()` queries to the latest completed `AnalysisRun` (plus manual requirements) and uses `selectinload(Evidence.source_document)` to prevent N+1 queries.
  - `notification_service.py`: Resolves authorized recipients (`project.user_id` + accepted `ProjectCollaborator`s, excluding `actor_user_id`) with per-`(user_id, event_key)` deduplication.
  - `client_portal_service.py`: SHA-256 token-hashed external portal sessions with rate limiting (`SlidingWindowRateLimiter`).

## Database & AI Integration

- **PostgreSQL / SQLite:** SQLAlchemy ORM with `pool_pre_ping=True` and `pool_recycle=300` for Neon scale-to-zero resilience.
- **Gemini AI:** `GeminiClient` with bounded retries and automatic Demo Mode fallback when `ai_mode != "live"` or no API key is configured.
