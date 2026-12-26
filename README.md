# BriefReady

**BriefReady helps clients and freelancers turn unclear project expectations into structured, evidence-backed, mutually understood project requirements before work begins.**

---

## Problem Statement & Vision

Software and creative projects frequently fail due to misaligned expectations between clients and freelancers—scattered notes, ambiguous requirements, unverified assumptions, and informal scope changes. BriefReady bridges this gap by transforming raw client notes, documents, and meeting transcripts into structured, evidence-backed requirements, actionable clarifications, and mutually approved project briefs.

## Target Users & Main User Journey

- **Clients:** Create projects, upload source materials, run AI analysis, review confirmed vs. unclear/missing requirements, answer clarifications, approve briefs/deliverables, and collaborate with freelancers or external stakeholders via the Client Portal (`/client/:token`).
- **Freelancers:** Create or join shared projects, analyze requirements, raise clarifications, assess scope/risks, submit deliverables, and track project readiness.

## Core Round 2 Commitments

1. **EvidenceTrace:** Evidence-backed requirements linked to exact source passages (`SourceDocument.filename`, character offsets `start_offset`–`end_offset`, and verification status `unverified` / `verified` / `needs_review` / `unsupported`).
2. **ScopeGuard:** Deterministic detection and explanation of missing or unclear project scope, open clarifications, and requirement conflicts.
3. **ReadyCheck:** Explainable project readiness assessment (`0–100` score, `Ready` / `Needs Attention` / `Not Ready` status, sub-scores, and critical blockers).

## Implemented Feature Inventory

- **Authentication & Role-Based Routing:** Email/password registration & login, Google Identity Services (GIS) OAuth, forgot/reset password via SMTP, `client` / `freelancer` role selection & onboarding, and `ADMIN` / `USER` RBAC.
- **Project & Document Ingestion:** Project creation (category, expected deliverables, budget range, timeline), `.txt`, `.md`, `.csv`, `.json`, `.pdf`, and `.docx` upload/text extraction.
- **AI Analysis Pipeline:** Gemini-powered (with Demo Mode fallback) extraction of requirements, deliverables, clarifications, and briefs, scoped to the latest completed `AnalysisRun` while preserving historical runs.
- **EvidenceTrace, ScopeGuard & ReadyCheck:** Source-linked evidence verification, deterministic scope-gap detection, and explainable readiness scoring.
- **Client–Freelancer Collaboration:** Project invitations (existing + unregistered email), project discovery & applications, and shared role-aware workspaces.
- **Client Portal (`/client/:token`) & Scope Negotiator:** Token-scoped, rate-limited external review portal for clarification responses, brief approvals, and change requests.
- **Supporting Intelligence & Exports:** Conversational AI Assistant (General & Project-Aware modes), Risk Intelligence, Traceability matrix, Meeting Import, Lifecycle & Version Comparison, Notifications, Freelancer Directory, and PDF Export.

## Technology Stack

- **Frontend:** React, TypeScript, Vite, Tailwind CSS, Lucide Icons
- **Backend:** FastAPI, SQLAlchemy, Pydantic, Pytest
- **Database:** Neon PostgreSQL (production) / SQLite (local/isolated testing)
- **AI:** Google Gemini (`google-genai`) with bounded retries and Demo Mode fallback

## Local Installation & Execution

### Backend
```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate | macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --reload
```

### Frontend
```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

### Required Environment Variable Names
- **Backend:** `DATABASE_URL`, `SECRET_KEY`, `APP_ENV`, `DEBUG`, `DEMO_MODE`, `CORS_ORIGINS`, `GEMINI_API_KEY`, `GEMINI_MODEL`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `GOOGLE_CLIENT_ID`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM`, `FRONTEND_URL`
- **Frontend:** `VITE_API_BASE_URL`, `VITE_GOOGLE_CLIENT_ID`

## Testing Results

- **Automated Backend Suite (`pytest -q`):** `80 passed, 2 warnings`
- **Focused EvidenceTrace Tests (`pytest tests/test_stage2_api.py -q`):** `4 passed` (including `selectinload` N+1 fix)
- **Frontend TypeScript & Build (`npx tsc --noEmit && npm run build`):** Passed
- **Live Browser Verified (`http://localhost:5174` / `http://localhost:8001` / `manual_e2e_briefready.db`):**
  - EvidenceTrace source filename (`client_notes.txt · chars ...`) and latest-run Requirements (`14` rows, no cross-run duplicates) verified.
  - Quick Actions responsive bottom clearance verified at `1280×800`, `1024×768`, and `390×844`.
  - Conversational AI (General, Project-Aware, persistence, route-switching) and Client Portal (`/client/:token` invalid token, share creation, content/privacy, revocation) verified.

## Known Limitations

- Some `NotificationBell` interactive mutations (mark-read, mark-all-read, delete) have not received live browser verification (covered by backend tests and source-level error handling).
- Client Portal failed change-request fetch interception (`page.route`) was not browser-verified in the built-in webview sandbox.
- Application acceptance/withdrawal and collaboration invitation notification triggers remain unimplemented.
- Render free-tier instances spin down after inactivity; uploaded binary files on disk are ephemeral while `extracted_text` is persisted in PostgreSQL.

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [Database Schema](docs/DATABASE_SCHEMA.md)
- [API Documentation](docs/API_DOCUMENTATION.md)
- [Development Roadmap](docs/DEVELOPMENT_ROADMAP.md)
