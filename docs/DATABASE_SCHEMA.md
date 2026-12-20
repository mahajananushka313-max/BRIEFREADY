# Database Schema

## Entity-Relationship Overview

```text
Project (1) ──< SourceDocument (N)
Project (1) ──< AnalysisRun (N)
Project (1) ──< Requirement (N)
Project (1) ──< Clarification (N)
Project (1) ──< Deliverable (N)
Project (1) ──< Brief (N)

AnalysisRun (1) ──< Requirement (N)
AnalysisRun (1) ──< Clarification (N)
AnalysisRun (1) ──< Deliverable (N)

Requirement (1) ──< Evidence (N)
SourceDocument (1) ──< Evidence (N)
Requirement (1) ──< Clarification (N) [optional]
```

## Entities, Foreign Keys, Indexes & Deletion Behavior

### 1. `projects`
- `id`: `String` (UUID PK)
- `name`: `String(255)` (indexed, not null)
- `description`: `Text`
- `client_name`: `String(255)`
- `status`: `String(50)` (default `"draft"`, indexed)
- `created_at`, `updated_at`: `DateTime(timezone=True)`
- **Cascades**: Deleting a `Project` cascades (`all, delete-orphan`, `ON DELETE CASCADE`) to `source_documents`, `analysis_runs`, `requirements`, `clarifications`, `deliverables`, and `briefs`.

### 2. `source_documents`
- `id`: `String` (UUID PK)
- `project_id`: `String` FK -> `projects.id` (`ON DELETE CASCADE`, indexed, not null)
- `filename`: `String(255)` (not null)
- `mime_type`: `String(100)`
- `file_size`: `Integer`
- `checksum`: `String(64)` (indexed)
- `source_reference`: `String(500)` (e.g., file path, URL, or `"pasted_text"`)
- `extracted_text`: `Text` (not null)
- `created_at`: `DateTime(timezone=True)`

### 3. `analysis_runs`
- `id`: `String` (UUID PK)
- `project_id`: `String` FK -> `projects.id` (`ON DELETE CASCADE`, indexed, not null)
- `version`: `Integer` (not null; unique constraint on `(project_id, version)`)
- `status`: `String(50)` (`"pending"` | `"running"` | `"completed"` | `"failed"`, indexed)
- `mode`: `String(20)` (`"demo"` | `"gemini"`)
- `error_message`: `Text` (nullable)
- `created_at`, `completed_at`: `DateTime(timezone=True)`

### 4. `requirements`
- `id`: `String` (UUID PK)
- `project_id`: `String` FK -> `projects.id` (`ON DELETE CASCADE`, indexed, not null)
- `analysis_run_id`: `String` FK -> `analysis_runs.id` (`ON DELETE SET NULL`, indexed, nullable)
- `title`: `String(255)` (not null)
- `description`: `Text`
- `category`: `String(100)` (indexed)
- `priority`: `String(50)` (`"low"` | `"medium"` | `"high"` | `"critical"`)
- `status`: `String(50)` (`"proposed"` | `"confirmed"` | `"rejected"`)
- `confidence_score`: `Float`

### 5. `evidence`
- `id`: `String` (UUID PK)
- `project_id`: `String` FK -> `projects.id` (`ON DELETE CASCADE`, indexed, not null)
- `requirement_id`: `String` FK -> `requirements.id` (`ON DELETE CASCADE`, indexed, not null)
- `source_document_id`: `String` FK -> `source_documents.id` (`ON DELETE CASCADE`, indexed, not null)
- `excerpt`: `Text` (not null — exact substring from `source_document.extracted_text`)
- `start_offset`: `Integer` (not null, `>= 0`)
- `end_offset`: `Integer` (not null, `> start_offset`)
- `relevance_score`: `Float`

### 6. `clarifications`
- `id`: `String` (UUID PK)
- `project_id`: `String` FK -> `projects.id` (`ON DELETE CASCADE`, indexed, not null)
- `analysis_run_id`: `String` FK -> `analysis_runs.id` (`ON DELETE SET NULL`, indexed, nullable)
- `requirement_id`: `String` FK -> `requirements.id` (`ON DELETE SET NULL`, indexed, nullable)
- `question`: `Text` (not null)
- `answer`: `Text` (nullable)
- `status`: `String(50)` (`"open"` | `"answered"` | `"resolved"`, indexed)
- `priority`: `String(50)` (`"low"` | `"medium"` | `"high"`)
- `answered_at`: `DateTime(timezone=True)` (nullable)

### 7. `deliverables`
- `id`: `String` (UUID PK)
- `project_id`: `String` FK -> `projects.id` (`ON DELETE CASCADE`, indexed, not null)
- `analysis_run_id`: `String` FK -> `analysis_runs.id` (`ON DELETE SET NULL`, indexed, nullable)
- `title`: `String(255)` (not null)
- `description`: `Text`
- `due_phase`: `String(100)`
- `status`: `String(50)` (`"planned"` | `"in_progress"` | `"completed"`)

### 8. `briefs`
- `id`: `String` (UUID PK)
- `project_id`: `String` FK -> `projects.id` (`ON DELETE CASCADE`, indexed, not null)
- `analysis_run_id`: `String` FK -> `analysis_runs.id` (`ON DELETE SET NULL`, indexed, nullable)
- `title`: `String(255)` (not null)
- `content_markdown`: `Text` (not null)
- `version`: `Integer` (not null, default `1`)
- `status`: `String(50)` (`"draft"` | `"final"`)
- `updated_at`: `DateTime(timezone=True)`
