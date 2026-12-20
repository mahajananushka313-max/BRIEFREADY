# BriefReady

BriefReady is an AI-powered requirements extraction, evidence mapping, clarification, and project brief generation platform.

## Project Structure

- `frontend/` — React + TypeScript + Vite + Tailwind CSS application
- `backend/` — FastAPI + SQLAlchemy + Pydantic + Gemini AI backend
- `docs/` — Architecture, database schema, API documentation, and development roadmap

## Quick Start

### Frontend

```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

### Backend

```bash
cd backend
python -m venv .venv
# On Windows: .venv\Scripts\activate
# On macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --reload
```

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [Database Schema](docs/DATABASE_SCHEMA.md)
- [API Documentation](docs/API_DOCUMENTATION.md)
- [Development Roadmap](docs/DEVELOPMENT_ROADMAP.md)

## Free-Tier Deployment & Database Backups

- **Database**: Configured for **Neon Free PostgreSQL** via `DATABASE_URL` (`postgresql+psycopg://...` with `pool_pre_ping=True` and `pool_recycle=300` for scale-to-zero).
- **Backup / Export**:
  ```bash
  pg_dump "$DATABASE_URL" --no-owner --no-acl -f briefready_backup.sql
  ```
- **Free-Tier Limitations**:
  - Render Free Web Services spin down after inactivity (cold-start delay on first request).
  - Uploaded files are processed in temporary storage; `extracted_text` is persisted in PostgreSQL, while original binary files on disk are ephemeral across redeploys.
  - Rate limiting is in-memory per process (suitable for a single free-tier instance).
