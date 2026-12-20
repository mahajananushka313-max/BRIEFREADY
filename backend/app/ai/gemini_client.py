import json
from typing import Any

from google import genai
from google.genai import types

from app.core.config import settings


class AIAnalysisError(Exception):
    """Raised when AI analysis fails due to API, timeout, or malformed output."""


def is_demo_mode(requested_mode: str | None = None) -> bool:
    """Return True if Demo Mode should be used instead of live Gemini."""
    if requested_mode == "demo":
        return True
    if requested_mode == "gemini":
        return False
    if settings.DEMO_MODE:
        return True
    key = (settings.GEMINI_API_KEY or "").strip()
    return not key or key == "your-gemini-api-key-here"


class GeminiClient:
    """Wrapper around the official google-genai SDK."""

    def __init__(self, api_key: str | None = None, model: str | None = None):
        self._api_key = (api_key or settings.GEMINI_API_KEY or "").strip()
        self.model = model or settings.GEMINI_MODEL
        if not self._api_key or self._api_key == "your-gemini-api-key-here":
            raise AIAnalysisError("GEMINI_API_KEY is not configured.")
        self._client = genai.Client(api_key=self._api_key)

    def generate_json(self, prompt: str, timeout_seconds: float = 45.0) -> dict[str, Any]:
        """Call Gemini and parse a structured JSON response."""
        try:
            response = self._client.models.generate_content(
                model=self.model,
                contents=prompt,
                config=types.GenerateContentConfig(
                    response_mime_type="application/json",
                    http_options=types.HttpOptions(timeout=int(timeout_seconds * 1000)),
                ),
            )
        except Exception as exc:
            msg = str(exc)
            lower = msg.lower()
            if "api_key_invalid" in lower or "401" in lower or "403" in lower or "permission" in lower:
                raise AIAnalysisError("Gemini API authentication failed: invalid or unauthorized API key.") from exc
            if "429" in lower or "resource_exhausted" in lower or "quota" in lower or "rate" in lower:
                raise AIAnalysisError("Gemini API rate limit or quota exceeded. Please try again later.") from exc
            if "timeout" in lower or "deadline" in lower:
                raise AIAnalysisError("Gemini API request timed out.") from exc
            raise AIAnalysisError(f"Gemini API request failed: {msg}") from exc

        raw_text = getattr(response, "text", None)
        if not raw_text:
            raise AIAnalysisError("Gemini returned an empty response.")

        try:
            parsed = json.loads(raw_text)
        except json.JSONDecodeError as exc:
            raise AIAnalysisError(f"Gemini returned malformed JSON: {exc}") from exc

        if not isinstance(parsed, dict):
            raise AIAnalysisError("Gemini JSON response must be an object.")
        return parsed
