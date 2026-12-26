# BriefReady Development Roadmap

## Completed (Rounds 1–3)

- **Core AI Intelligence:**
  - **EvidenceTrace:** Source-linked requirement extraction, character-offset verification, `selectinload` optimization, and `source_filename` display.
  - **ScopeGuard:** Deterministic scope-gap, missing-requirement, and conflict detection integrated into `analysis_service.py` with read-only `GET` retrieval.
  - **ReadyCheck:** Explainable deterministic readiness scoring (`0–100`) with sub-scores and critical blockers.
- **Client–Freelancer Collaboration:**
  - Role-based onboarding (`client` / `freelancer`), project discovery & applications, email-based invitations, and shared role-aware workspaces.
- **Client Portal & Approvals:**
  - Token-scoped `/client/:token` portal for clarification responses, brief approvals, and scope change requests with error/retry handling.
- **Platform Reliability:**
  - Conversational AI Assistant (General & Project-Aware context isolation), user-scoped Notifications with collaborator recipient resolution, PDF export, and Cherry Voltage UI.

## Future Roadmap (Not Yet Implemented)

- **Additional Notification Triggers:** Emit in-app notifications for application acceptances/withdrawals (`discovery_service.py`) and collaboration invitations (`collaboration.py`).
- **Real-Time Updates:** Replace polling in `NotificationBell` with WebSocket or SSE push updates.
- **Persistent Object Storage:** Move uploaded binary documents from ephemeral local disk to durable object storage (e.g., S3 / Neon Object Storage).
- **Distributed Rate Limiting:** Replace in-memory `SlidingWindowRateLimiter` with Redis/Upstash for multi-instance deployments.
