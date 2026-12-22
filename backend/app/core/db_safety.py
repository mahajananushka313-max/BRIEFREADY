from typing import Any

from app.core.config import settings


def is_production_database(url_str: str) -> bool:
    """Return True if the database URL targets Neon, PostgreSQL, or production."""
    lower = url_str.lower()
    if "neon.tech" in lower or lower.startswith("postgresql") or lower.startswith("postgres"):
        return True
    if settings.APP_ENV.lower() == "production":
        return True
    return "test_briefready.db" not in lower


def assert_safe_for_destructive_op(bind: Any, operation: str = "destructive operation") -> None:
    """Block destructive schema operations against non-test databases."""
    if bind is None:
        raise RuntimeError(f"Blocked {operation}: no database bind provided.")
    url_str = str(getattr(bind, "url", ""))
    if settings.APP_ENV.lower() != "test" or is_production_database(url_str):
        raise RuntimeError(
            f"BLOCKED {operation}: refusing to run against non-test database."
        )


def install_drop_all_guard(metadata: Any) -> None:
    """Wrap MetaData.drop_all so it can never execute against production/Neon."""
    original_drop_all = metadata.drop_all

    def guarded_drop_all(bind=None, *args, **kwargs):
        assert_safe_for_destructive_op(bind, "Base.metadata.drop_all")
        return original_drop_all(bind=bind, *args, **kwargs)

    metadata.drop_all = guarded_drop_all
