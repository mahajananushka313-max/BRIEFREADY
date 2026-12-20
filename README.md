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
