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
