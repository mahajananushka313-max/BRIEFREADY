# API Documentation

Base URL: `/api/v1` (except `/health` at root)

## Health
- `GET /health` — Service health check (`status`, `demo_mode`).

## Projects (`/projects`)
- `GET /projects` — List all projects.
- `POST /projects` — Create a new project.
- `GET /projects/{project_id}` — Get project details.
- `PATCH /projects/{project_id}` — Update project metadata/status.
- `DELETE /projects/{project_id}` — Delete a project and cascade-delete child records.

## Source Documents (`/documents`)
- `GET /documents/project/{project_id}` — List source documents for a project.
- `POST /documents/project/{project_id}/upload` — Upload a source file (multipart/form-data) and extract text.
- `POST /documents/project/{project_id}/text` — Ingest raw pasted text as a source document.
- `GET /documents/{document_id}` — Get source document metadata and extracted text.
- `DELETE /documents/{document_id}` — Delete a source document (cascades to linked evidence).

## Analysis (`/analysis`)
- `POST /analysis/run` — Trigger a new versioned `AnalysisRun` (`project_id`, optional `mode`).
- `GET /analysis/project/{project_id}/runs` — List all analysis runs (versions) for a project.
- `GET /analysis/project/{project_id}/status` — Get latest analysis run status for a project.
- `GET /analysis/runs/{run_id}` — Get details for a specific analysis run.

## Requirements (`/requirements`)
- `GET /requirements/project/{project_id}` — List requirements for a project (optional `analysis_run_id` filter).
- `POST /requirements` — Create a requirement manually.
- `GET /requirements/{requirement_id}` — Get a single requirement with linked evidence.
- `PATCH /requirements/{requirement_id}` — Update requirement fields/status.
- `DELETE /requirements/{requirement_id}` — Delete a requirement.

## Evidence (`/evidence`)
- `GET /evidence/requirement/{requirement_id}` — List evidence items for a requirement.
- `GET /evidence/document/{document_id}` — List evidence items referencing a source document.
- `GET /evidence/{evidence_id}` — Get a single evidence item with source offsets.

## Clarifications (`/clarifications`)
- `GET /clarifications/project/{project_id}` — List clarifications for a project (optional `requirement_id` or `status` filter).
- `POST /clarifications` — Create a clarification question (optionally linked to `requirement_id`).
- `PATCH /clarifications/{clarification_id}` — Update a clarification.
- `POST /clarifications/{clarification_id}/answer` — Submit/persist a stakeholder answer (`answer`, updates `status` and `answered_at`).
- `DELETE /clarifications/{clarification_id}` — Delete a clarification.

## Deliverables (`/deliverables`)
- `GET /deliverables/project/{project_id}` — List deliverables for a project.
- `POST /deliverables` — Create a deliverable.
- `PATCH /deliverables/{deliverable_id}` — Update a deliverable.
- `DELETE /deliverables/{deliverable_id}` — Delete a deliverable.

## Briefs (`/briefs`)
- `GET /briefs/project/{project_id}` — List/get briefs for a project.
- `POST /briefs/generate` — Generate a new versioned brief for a project.
- `GET /briefs/{brief_id}` — Get a specific brief version.
- `PATCH /briefs/{brief_id}` — Update brief markdown content or status.
- `DELETE /briefs/{brief_id}` — Delete a brief.
