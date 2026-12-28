import pytest
from pydantic import ValidationError

from app.core.config import Settings


def test_production_rejects_default_secret_key():
    with pytest.raises(ValidationError, match="SECRET_KEY"):
        Settings(
            APP_ENV="production",
            DEBUG=False,
            SECRET_KEY="change-me-in-production",
        )


def test_production_rejects_empty_secret_key():
    with pytest.raises(ValidationError, match="SECRET_KEY"):
        Settings(
            APP_ENV="production",
            DEBUG=False,
            SECRET_KEY="   ",
        )


def test_production_rejects_debug_true():
    with pytest.raises(ValidationError, match="DEBUG"):
        Settings(
            APP_ENV="production",
            DEBUG=True,
            SECRET_KEY="a-strong-non-default-production-secret",
        )


def test_production_accepts_valid_config():
    s = Settings(
        APP_ENV="production",
        DEBUG=False,
        SECRET_KEY="a-strong-non-default-production-secret",
    )
    assert s.APP_ENV == "production"
    assert s.DEBUG is False


def test_development_defaults_remain_functional():
    s = Settings(APP_ENV="development")
    assert s.DEBUG is True
    assert s.SECRET_KEY == "change-me-in-production"
