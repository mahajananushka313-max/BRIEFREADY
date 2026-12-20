# BriefReady Architecture

## Overview

BriefReady is a decoupled full-stack application for ingesting project source documents, extracting and classifying requirements, mapping evidence to exact source text spans, managing stakeholder clarifications, and generating versioned project briefs.

- **Frontend (`frontend/`)**: React 19 + TypeScript + Vite 8 + Tailwind CSS v4 + Lucide React.
- **Backend (`backend/`)**: FastAPI + SQLAlchemy 2.x + Pydantic v2 + SQLite (with WAL/foreign-key pragmas) + Google Gemini AI (`google-genai`).

## Separation of Concerns

1. **Frontend (`frontend/src/`)**:
   - `pages/`: Route-level views (`Dashboard`, `Projects`, `NewProject`, `ProjectDetails`, `Analysis`, `BriefEditor`, `NotFound`).
   - `components/`: Reusable UI modules grouped by domain (`common`, `layout`, `dashboard`, `workspace`, `requirements`, `evidence`, `clarification`, `deliverables`, `brief`).
   - `services/`: Typed HTTP client (`api.ts`) and domain API services (`projectService.ts`, `analysisService.ts`, plus document, evidence, clarification, deliverable, and brief service helpers).
   - `layouts/`: Shared application shell (`AppLayout.tsx`).

2. **Backend (`backend/app/`)**:
   - `api/routes/`: FastAPI routers for `projects`, `documents` (source document management), `analysis`, `requirements`, `evidence`, `clarifications`, `deliverables`, and `briefs`.
   - `core/`: Configuration (`config.py` via `pydantic-settings`), database session/engine & SQLite persistence (`database.py`), and security utilities (`security.py`).
   - `models/`: SQLAlchemy ORM models with explicit foreign keys, indexes, and cascade rules.
   - `schemas/`: Pydantic v2 request/response schemas.
   - `services/`: Business logic orchestration (`project_service.py`, `document_service.py`, `analysis_service.py`, `brief_service.py`).
   - `ai/`: Gemini client (`gemini_client.py`), prompt templates (`prompts.py`), extraction (`extraction.py`), classification (`classification.py`), evidence mapping (`evidence_mapping.py`), and clarification engine (`clarification_engine.py`), with clean separation between `DEMO_MODE` and Live Gemini API Mode.

## Key Architectural Guarantees

1. **Source Document Management**:
   - Uploaded files and pasted text are stored as `SourceDocument` records with file metadata (`filename`, `mime_type`, `file_size`, `checksum`), `extracted_text`, and `source_reference`.
2. **Non-Fabricated Evidence Mapping**:
   - Every `Evidence` record must reference a valid `SourceDocument` (`source_document_id`), include exact `excerpt` text, and store validated `start_offset` and `end_offset` indices against `SourceDocument.extracted_text` (`0 <= start_offset < end_offset <= len(extracted_text)`).
   - Evidence mapping verifies substring alignment before persisting; fabricated or unverified quotes are rejected.
3. **Analysis Versioning**:
   - Each analysis run creates an `AnalysisRun` record with an incrementing `version` per project, `status`, `mode` (`demo` | `gemini`), and timestamps.
   - Requirements, evidence, clarifications, and deliverables are linked to `analysis_run_id` so reanalysis preserves historical runs instead of silently overwriting previous results.
4. **Clarification Persistence & Requirement Associations**:
   - `Clarification` records persist stakeholder `answer`, `answered_at`, and `status` (`open` | `answered` | `resolved`), and optionally link to a specific `requirement_id` (`SET NULL` on requirement delete).
5. **SQLite Persistence**:
   - `DATABASE_URL=sqlite:///./briefready.db` persists to disk across backend restarts.
   - SQLite `PRAGMA foreign_keys=ON` is enforced on every connection so `ON DELETE CASCADE` and `ON DELETE SET NULL` behave reliably.
   - `Base.metadata.create_all(bind=engine)` runs at startup (via FastAPI lifespan) to ensure tables exist without manual migration steps in development.
