# Development Roadmap

## Phase 1: Project Scaffolding (Completed)
- Initialize frontend (React 19 + TypeScript + Vite 8 + Tailwind CSS v4 + Lucide React).
- Initialize backend (FastAPI + SQLAlchemy 2.x + Pydantic v2 + Gemini AI structure).
- Configure `.env.example` templates, `.gitignore`, `render.yaml`, and documentation.

## Phase 2: Backend Core, Models & Persistence
- Enable SQLite `PRAGMA foreign_keys=ON` and startup `create_all` in `backend/app/core/database.py`.
- Implement all 8 SQLAlchemy models (`Project`, `SourceDocument`, `AnalysisRun`, `Requirement`, `Evidence`, `Clarification`, `Deliverable`, `Brief`) with relationships, indexes, and cascades.
- Implement Pydantic v2 schemas for all resources.

## Phase 3: Services, AI Pipeline & API Routes
- Implement `document_service.py` (file upload, text extraction, checksums).
- Implement `ai/` modules (`gemini_client.py`, `extraction.py`, `classification.py`, `evidence_mapping.py` with strict offset validation, `clarification_engine.py`) supporting both `DEMO_MODE` and Live Gemini API Mode.
- Implement `analysis_service.py` (versioned `AnalysisRun` execution), `project_service.py`, and `brief_service.py`.
- Implement all FastAPI routers (`projects`, `documents`, `analysis`, `requirements`, `evidence`, `clarifications`, `deliverables`, `briefs`).

## Phase 4: Frontend UI & Integration
- Build `AppLayout`, navigation, and reusable domain components.
- Implement typed API services for all endpoints.
- Build `Dashboard`, `Projects`, `NewProject`, `ProjectDetails`, `Analysis`, `BriefEditor`, and `NotFound` pages.

## Phase 5: Testing & Verification
- Expand `backend/tests/` to cover CRUD, cascade deletes, source document ingestion, offset-validated evidence mapping, clarification answer persistence, analysis versioning, and brief generation.
- Run `pytest` and `npm run build` to verify end-to-end readiness.
