from collections.abc import Generator

from sqlalchemy import create_engine, event
from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session, declarative_base, sessionmaker

from app.core.config import settings

def _normalize_database_url(url: str) -> str:
    if url.startswith("postgres://"):
        return url.replace("postgres://", "postgresql+psycopg://", 1)
    if url.startswith("postgresql://"):
        return url.replace("postgresql://", "postgresql+psycopg://", 1)
    return url


_db_url = _normalize_database_url(settings.DATABASE_URL)
_is_sqlite = _db_url.startswith("sqlite")

if _is_sqlite:
    engine = create_engine(_db_url, connect_args={"check_same_thread": False})
else:
    engine = create_engine(
        _db_url,
        pool_pre_ping=True,
        pool_recycle=300,
        pool_size=5,
        max_overflow=5,
    )


@event.listens_for(Engine, "connect")
def set_sqlite_pragma(dbapi_connection, _connection_record):
    """Enforce foreign-key constraints on every SQLite connection."""
    if settings.DATABASE_URL.startswith("sqlite"):
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()


SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()

from app.core.db_safety import install_drop_all_guard  # noqa: E402

install_drop_all_guard(Base.metadata)


def _apply_safe_migrations() -> None:
    """Add new columns to existing tables without deleting user data."""
    from sqlalchemy import inspect, text

    inspector = inspect(engine)
    with engine.begin() as conn:
        if "users" in inspector.get_table_names():
            cols = {c["name"] for c in inspector.get_columns("users")}
            if "full_name" not in cols:
                conn.execute(text("ALTER TABLE users ADD COLUMN full_name VARCHAR(255) DEFAULT '' NOT NULL"))
            if "avatar_url" not in cols:
                conn.execute(text("ALTER TABLE users ADD COLUMN avatar_url VARCHAR(500)"))
            if "account_role" not in cols:
                conn.execute(text("ALTER TABLE users ADD COLUMN account_role VARCHAR(32)"))
            if "onboarding_completed" not in cols:
                conn.execute(text("ALTER TABLE users ADD COLUMN onboarding_completed BOOLEAN DEFAULT FALSE NOT NULL"))
            if "is_discoverable" not in cols:
                conn.execute(text("ALTER TABLE users ADD COLUMN is_discoverable BOOLEAN DEFAULT FALSE NOT NULL"))
            if "profile_metadata" not in cols:
                conn.execute(text("ALTER TABLE users ADD COLUMN profile_metadata TEXT"))
        if "projects" in inspector.get_table_names():
            pcols = {c["name"] for c in inspector.get_columns("projects")}
            if "category" not in pcols:
                conn.execute(text("ALTER TABLE projects ADD COLUMN category VARCHAR(120)"))
            if "expected_deliverables" not in pcols:
                conn.execute(text("ALTER TABLE projects ADD COLUMN expected_deliverables TEXT"))
            if "budget_range" not in pcols:
                conn.execute(text("ALTER TABLE projects ADD COLUMN budget_range VARCHAR(120)"))
            if "expected_timeline" not in pcols:
                conn.execute(text("ALTER TABLE projects ADD COLUMN expected_timeline VARCHAR(120)"))
            if "is_published" not in pcols:
                conn.execute(text("ALTER TABLE projects ADD COLUMN is_published BOOLEAN DEFAULT FALSE NOT NULL"))
        if "project_collaborators" in inspector.get_table_names():
            ccols = {c["name"] for c in inspector.get_columns("project_collaborators")}
            if "invitee_email" not in ccols:
                conn.execute(text("ALTER TABLE project_collaborators ADD COLUMN invitee_email VARCHAR(255)"))
            if "token_hash" not in ccols:
                conn.execute(text("ALTER TABLE project_collaborators ADD COLUMN token_hash VARCHAR(64)"))
            if "expires_at" not in ccols:
                conn.execute(text("ALTER TABLE project_collaborators ADD COLUMN expires_at TIMESTAMP"))
            if _is_sqlite:
                info = conn.execute(text("PRAGMA table_info(project_collaborators)")).fetchall()
                user_col = next((row for row in info if row[1] == "user_id"), None)
                if user_col and user_col[3] == 1:
                    conn.execute(
                        text(
                            "CREATE TABLE project_collaborators_new ("
                            "id VARCHAR(36) PRIMARY KEY, "
                            "project_id VARCHAR(36) NOT NULL REFERENCES projects(id) ON DELETE CASCADE, "
                            "user_id VARCHAR(36) REFERENCES users(id) ON DELETE CASCADE, "
                            "invitee_email VARCHAR(255), "
                            "token_hash VARCHAR(64) UNIQUE, "
                            "expires_at TIMESTAMP, "
                            "role VARCHAR(32) NOT NULL, "
                            "status VARCHAR(32) NOT NULL, "
                            "invited_by VARCHAR(36) NOT NULL REFERENCES users(id) ON DELETE CASCADE, "
                            "invited_at TIMESTAMP NOT NULL, "
                            "accepted_at TIMESTAMP)"
                        )
                    )
                    conn.execute(
                        text(
                            "INSERT INTO project_collaborators_new "
                            "(id, project_id, user_id, invitee_email, token_hash, expires_at, role, status, invited_by, invited_at, accepted_at) "
                            "SELECT id, project_id, user_id, invitee_email, token_hash, expires_at, role, status, invited_by, invited_at, accepted_at "
                            "FROM project_collaborators"
                        )
                    )
                    conn.execute(text("DROP TABLE project_collaborators"))
                    conn.execute(text("ALTER TABLE project_collaborators_new RENAME TO project_collaborators"))
            else:
                conn.execute(text("ALTER TABLE project_collaborators ALTER COLUMN user_id DROP NOT NULL"))
            if "email_verified" not in cols:
                conn.execute(text("ALTER TABLE users ADD COLUMN email_verified BOOLEAN DEFAULT FALSE NOT NULL"))
            if "google_sub" not in cols:
                conn.execute(text("ALTER TABLE users ADD COLUMN google_sub VARCHAR(255)"))
            if "token_version" not in cols:
                conn.execute(text("ALTER TABLE users ADD COLUMN token_version INTEGER DEFAULT 0 NOT NULL"))

        if "projects" in inspector.get_table_names():
            pcols = {c["name"] for c in inspector.get_columns("projects")}
            if "user_id" not in pcols:
                conn.execute(text("ALTER TABLE projects ADD COLUMN user_id VARCHAR(36)"))

        if "evidence" in inspector.get_table_names():
            ecols = {c["name"] for c in inspector.get_columns("evidence")}
            if "verification_status" not in ecols:
                conn.execute(
                    text("ALTER TABLE evidence ADD COLUMN verification_status VARCHAR(50) DEFAULT 'unverified' NOT NULL")
                )
            if "location_label" not in ecols:
                conn.execute(text("ALTER TABLE evidence ADD COLUMN location_label VARCHAR(255)"))
            if "verified_at" not in ecols:
                conn.execute(text("ALTER TABLE evidence ADD COLUMN verified_at TIMESTAMP WITH TIME ZONE"))
        if "voice_notes" in inspector.get_table_names():
            vncols = {c["name"] for c in inspector.get_columns("voice_notes")}
            if "original_transcript_text" not in vncols:
                conn.execute(text("ALTER TABLE voice_notes ADD COLUMN original_transcript_text TEXT"))
        if "source_documents" in inspector.get_table_names():
            sdcols = {c["name"] for c in inspector.get_columns("source_documents")}
            if "voice_note_id" not in sdcols:
                conn.execute(text("ALTER TABLE source_documents ADD COLUMN voice_note_id VARCHAR(36)"))
        if "deliverables" in inspector.get_table_names():
            dcols = {c["name"] for c in inspector.get_columns("deliverables")}
            if "milestone_id" not in dcols:
                conn.execute(text("ALTER TABLE deliverables ADD COLUMN milestone_id VARCHAR(36)"))
        if "voice_note_documents" in inspector.get_table_names():
            vcols = {c["name"] for c in inspector.get_columns("voice_note_documents")}
            if "language" not in vcols:
                conn.execute(text("ALTER TABLE voice_note_documents ADD COLUMN language VARCHAR(64) DEFAULT 'Original' NOT NULL"))
            if "translations" not in vcols:
                conn.execute(text("ALTER TABLE voice_note_documents ADD COLUMN translations JSON DEFAULT '{}' NOT NULL"))


def init_db() -> None:
    """Create all database tables if they do not exist and seed initial admin if configured."""
    import app.models  # noqa: F401
    from app.core.security import hash_password
    from app.models.user import User

    Base.metadata.create_all(bind=engine)
    _apply_safe_migrations()

    admin_email = (settings.ADMIN_EMAIL or "").strip().lower()
    admin_pw = (settings.ADMIN_PASSWORD or "").strip()
    if admin_email and admin_pw:
        db = SessionLocal()
        try:
            if not db.query(User).filter(User.email == admin_email).first():
                db.add(
                    User(
                        email=admin_email,
                        password_hash=hash_password(admin_pw),
                        role="ADMIN",
                    )
                )
                db.commit()
        finally:
            db.close()


def get_db() -> Generator[Session, None, None]:
    """Yield a database session, rolling back on error and closing after use."""
    db = SessionLocal()
    try:
        yield db
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()
