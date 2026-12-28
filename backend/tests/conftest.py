import os

import pytest

# Force isolated local SQLite test database before any app module is imported.
os.environ["APP_ENV"] = "test"
os.environ["DATABASE_URL"] = "sqlite:///./test_briefready.db"


@pytest.fixture(scope="session", autouse=True)
def verify_isolated_test_database():
    """Guard against pytest ever connecting to or dropping tables on a production DB."""
    from app.core.database import engine

    url_str = str(engine.url)
    if engine.dialect.name != "sqlite" or "test_briefready.db" not in url_str:
        raise RuntimeError(
            f"Refusing to run tests against non-isolated database: {engine.dialect.name}"
        )


@pytest.fixture()
def db_session():
    """Provide an isolated SQLite database session for unit tests."""
    from app.core.database import Base, SessionLocal, engine

    Base.metadata.create_all(bind=engine)
    session = SessionLocal()
    try:
        yield session
    finally:
        session.rollback()
        session.close()
