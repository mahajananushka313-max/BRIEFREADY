from types import SimpleNamespace

import pytest

from app.core.database import Base, engine
from app.core.db_safety import assert_safe_for_destructive_op, is_production_database


def test_production_database_detection():
    assert is_production_database("postgresql+psycopg://user:pw@ep-x.neon.tech/briefready_fresh")
    assert is_production_database("postgresql://localhost/prod")
    assert not is_production_database("sqlite:///./test_briefready.db")


def test_drop_all_blocked_on_neon_engine():
    fake_neon = SimpleNamespace(url="postgresql+psycopg://u:p@ep-silent.neon.tech/briefready_fresh")
    with pytest.raises(RuntimeError, match="BLOCKED"):
        Base.metadata.drop_all(bind=fake_neon)

    with pytest.raises(RuntimeError, match="BLOCKED"):
        assert_safe_for_destructive_op(fake_neon, "TRUNCATE")


def test_sqlite_test_db_allowed():
    assert engine.dialect.name == "sqlite"
    assert "test_briefready.db" in str(engine.url)
    assert_safe_for_destructive_op(engine, "test_op")
