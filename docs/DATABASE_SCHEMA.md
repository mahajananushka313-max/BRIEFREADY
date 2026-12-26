# BriefReady Database Schema

## Core Models & Relationships

- **User (`users`):** Stores authentication credentials, `role` (`USER` / `ADMIN`), `account_role` (`client` / `freelancer`), onboarding profile fields, `token_version`, and password-reset tokens.
- **Project (`projects`):** Owned by `user_id` (`users.id`). Stores `name`, `description`, `category`, `expected_deliverables`, `budget_range`, `expected_timeline`, `status`, and `is_published`.
- **SourceDocument (`source_documents`):** Belongs to `project_id`; stores `filename`, `content_type`, and `extracted_text`.
- **AnalysisRun (`analysis_runs`):** Belongs to `project_id`; tracks `status` (`processing` / `completed` / `failed`), `mode`, `started_at`, `completed_at`, and `error_message`.
- **Requirement (`requirements`):** Belongs to `project_id` and optionally `analysis_run_id`; stores `title`, `description`, `category`, `priority`, `status` (`confirmed` / `needs_clarification` / `missing`), `is_information_gap`, and `confidence_score`.
- **Evidence (`evidence`):** Links `requirement_id` and `source_document_id` with `excerpt`, `start_offset`, `end_offset`, `verification_status`, `location_label`, and `verified_at`. Exposes `source_filename` via `source_document.filename`.
- **Clarification (`clarifications`):** Belongs to `project_id` (and optionally `analysis_run_id`, `requirement_id`); tracks `question`, `answer`, `status` (`open` / `answered` / `resolved`), and `priority`.
- **Deliverable (`deliverables`):** Belongs to `project_id`; tracks `title`, `description`, `due_phase`, and `status` (`planned` / `completed` / `approved`).
- **Brief (`briefs`):** Versioned project briefs (`version`, `title`, `content_markdown`, `status`).

## Collaboration, Discovery & Portal Models

- **ProjectCollaborator (`project_collaborators`):** Links `project_id` and `user_id` (or `invitee_email` with `token_hash` and `expires_at`), `role` (`client` / `freelancer`), `status` (`pending` / `accepted` / `declined` / `revoked`), and `invited_by`.
- **ProjectApplication (`project_applications`):** Freelancer applications to published projects (`project_id`, `freelancer_id`, `cover_note`, `relevant_skills`, `status`).
- **ClientShareSession (`client_share_sessions`):** External portal access (`project_id`, `token_hash`, `expires_at`, `revoked_at`, `last_accessed_at`).
- **ApprovalRecord (`approval_records`):** Client brief approval decisions (`approved` / `changes_requested`) tied to `project_id`.
- **ScopeIssue (`scope_issues`):** ScopeGuard findings (`issue_type`, `severity`, `title`, `status`, `related_requirement_id`).
- **ProjectNotification (`project_notifications`):** User-scoped notifications (`user_id`, `project_id`, `event_key`, `event_type`, `title`, `is_read`) with `UniqueConstraint("user_id", "event_key", name="uq_notification_user_event_key")`.
- **ChatConversation & ChatMessage:** User-scoped conversational AI history (`project_id` nullable for General vs. Project-Aware mode).
