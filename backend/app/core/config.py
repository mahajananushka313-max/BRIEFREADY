from pathlib import Path
from pydantic import model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    APP_NAME: str = "BriefReady API"
    APP_ENV: str = "development"
    DEBUG: bool = True
    DEMO_MODE: bool = True

    HOST: str = "0.0.0.0"
    PORT: int = 8000
    CORS_ORIGINS: list[str] = ["http://localhost:5173", "http://127.0.0.1:5173"]

    DATABASE_URL: str = "sqlite:///./briefready.db"
    SECRET_KEY: str = "change-me-in-production"
    ADMIN_TOKEN: str = ""
    ADMIN_EMAIL: str = ""
    ADMIN_PASSWORD: str = ""
    TRUST_PROXY_HEADERS: bool = False

    # Secure file upload settings
    UPLOAD_DIR: Path = Path("./storage/uploads")
    MAX_UPLOAD_SIZE_BYTES: int = 10 * 1024 * 1024  # 10 MB
    ALLOWED_UPLOAD_EXTENSIONS: list[str] = [".txt", ".md", ".csv", ".json", ".pdf", ".docx"]

    GEMINI_API_KEY: str = ""
    GEMINI_MODEL: str = "gemini-3.5-flash-lite"
    GEMINI_FALLBACK_MODEL: str = ""

    GOOGLE_CLIENT_ID: str = ""
    SMTP_HOST: str = ""
    SMTP_PORT: int = 587
    SMTP_USER: str = ""
    SMTP_PASSWORD: str = ""
    SMTP_FROM: str = ""
    FRONTEND_URL: str = "https://briefready-f.onrender.com"
    GOOGLE_CLIENT_SECRET: str = ""
    GOOGLE_REDIRECT_URI: str = "http://localhost:5173/login"

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    @model_validator(mode="after")
    def validate_production_settings(self) -> "Settings":
        if self.APP_ENV.strip().lower() == "production":
            if not self.SECRET_KEY or not self.SECRET_KEY.strip() or self.SECRET_KEY == "change-me-in-production":
                raise ValueError(
                    "SECRET_KEY must be configured with a non-default value when APP_ENV=production."
                )
            if self.DEBUG:
                raise ValueError("DEBUG must be False when APP_ENV=production.")
        return self


settings = Settings()
