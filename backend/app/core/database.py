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


def init_db() -> None:
    """Create all database tables if they do not exist and seed initial admin if configured."""
    import app.models  # noqa: F401
    from app.core.security import hash_password
    from app.models.user import User

    Base.metadata.create_all(bind=engine)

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
    """Yield a database session and ensure it is closed after use."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
