import json
import logging
import random
import re
import time
from typing import Any

from google import genai
from google.genai import types

from app.core.config import settings

logger = logging.getLogger(__name__)
_FENCE_RE = re.compile(r"^```(?:json)?\s*\n?(.*?)\n?```$", re.DOTALL | re.IGNORECASE)
_TRANSIENT_CODES = {429, 500, 502, 503, 504}
_BACKOFF_SECONDS = (2.0, 4.0, 8.0)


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


def _strip_markdown_fences(text: str) -> str:
    cleaned = text.strip()
    match = _FENCE_RE.match(cleaned)
    return match.group(1).strip() if match else cleaned


def _is_transient_error(exc: Exception) -> bool:
    status_code = getattr(exc, "code", None) or getattr(exc, "status_code", None)
    if status_code in _TRANSIENT_CODES:
        return True
    msg = str(exc).lower()
    if any(str(c) in msg for c in _TRANSIENT_CODES):
        return True
    return any(
        kw in msg
        for kw in ("unavailable", "resource_exhausted", "overloaded", "timeout", "deadline")
    )


def _get_retry_after(exc: Exception) -> float | None:
    headers = getattr(exc, "headers", None) or {}
    val = headers.get("Retry-After") or headers.get("retry-after")
    if val:
        try:
            return max(0.0, float(val))
        except ValueError:
            return None
    return None


class GeminiClient:
    """Wrapper around the official google-genai SDK with retry and fallback."""

    def __init__(
        self,
        api_key: str | None = None,
        model: str | None = None,
        fallback_model: str | None = None,
    ):
        self._api_key = (api_key or settings.GEMINI_API_KEY or "").strip()
        self.model = model or settings.GEMINI_MODEL
        self.fallback_model = (
            fallback_model if fallback_model is not None else settings.GEMINI_FALLBACK_MODEL
        ).strip()
        if not self._api_key or self._api_key == "your-gemini-api-key-here":
            raise AIAnalysisError("GEMINI_API_KEY is not configured.")
        self._client = genai.Client(api_key=self._api_key)

    def _call_with_retry(
        self, model_name: str, prompt: str, config: types.GenerateContentConfig
    ) -> Any:
        for attempt in range(len(_BACKOFF_SECONDS) + 1):
            try:
                return self._client.models.generate_content(
                    model=model_name,
                    contents=prompt,
                    config=config,
                )
            except Exception as exc:
                msg = str(exc)
                lower = msg.lower()
                if "api_key_invalid" in lower or "401" in lower or "403" in lower or "permission" in lower:
                    raise AIAnalysisError(
                        "Gemini API authentication failed: invalid or unauthorized API key."
                    ) from exc

                if not _is_transient_error(exc):
                    raise AIAnalysisError(f"Gemini API request failed: {msg}") from exc

                if attempt >= len(_BACKOFF_SECONDS):
                    logger.warning(
                        "Gemini transient error exhausted retries on model=%s: %s",
                        model_name,
                        type(exc).__name__,
                    )
                    raise AIAnalysisError(
                        "Unable to process your document right now. Please try again shortly."
                    ) from exc

                delay = _get_retry_after(exc)
                if delay is None:
                    delay = _BACKOFF_SECONDS[attempt] + random.uniform(0.0, 0.5)
                logger.info(
                    "Gemini transient error on model=%s (attempt %d/%d), retrying in %.2fs",
                    model_name,
                    attempt + 1,
                    len(_BACKOFF_SECONDS) + 1,
                    delay,
                )
                time.sleep(delay)

    def generate_json(
        self,
        prompt: str,
        response_schema: Any = None,
        timeout_seconds: float = 45.0,
    ) -> dict[str, Any]:
        """Call Gemini with structured JSON output, retries, and optional fallback model."""
        config_kwargs: dict[str, Any] = {
            "response_mime_type": "application/json",
            "http_options": types.HttpOptions(timeout=int(timeout_seconds * 1000)),
        }
        if response_schema is not None:
            config_kwargs["response_schema"] = response_schema
        config = types.GenerateContentConfig(**config_kwargs)

        models_to_try = [self.model]
        if self.fallback_model and self.fallback_model != self.model:
            models_to_try.append(self.fallback_model)

        last_error: AIAnalysisError | None = None
        for model_name in models_to_try:
            for _json_attempt in range(2):
                try:
                    response = self._call_with_retry(model_name, prompt, config)
                except AIAnalysisError as exc:
                    last_error = exc
                    if "authentication failed" in str(exc).lower():
                        raise
                    break

                raw_text = getattr(response, "text", None)
                if not raw_text or not raw_text.strip():
                    last_error = AIAnalysisError("Gemini returned an empty response.")
                    continue

                cleaned = _strip_markdown_fences(raw_text)
                try:
                    parsed = json.loads(cleaned)
                except json.JSONDecodeError as exc:
                    excerpt = cleaned[max(0, exc.pos - 80) : exc.pos + 80].replace("\n", "\\n")
                    logger.warning(
                        "Gemini JSON parse error on model=%s at line %d col %d: %s | excerpt=%r",
                        model_name,
                        exc.lineno,
                        exc.colno,
                        exc.msg,
                        excerpt,
                    )
                    last_error = AIAnalysisError(f"Gemini returned malformed JSON: {exc}")
                    continue

                if not isinstance(parsed, dict):
                    last_error = AIAnalysisError("Gemini JSON response must be an object.")
                    continue

                return parsed

        raise last_error or AIAnalysisError(
            "Unable to process your document right now. Please try again shortly."
        )

    def generate_text(self, prompt: str, timeout_seconds: float = 45.0) -> str:
        """Call Gemini for plain-text conversational responses with retry and fallback."""
        config = types.GenerateContentConfig(
            http_options=types.HttpOptions(timeout=int(timeout_seconds * 1000)),
        )
        models_to_try = [self.model]
        if self.fallback_model and self.fallback_model != self.model:
            models_to_try.append(self.fallback_model)

        last_error: AIAnalysisError | None = None
        for model_name in models_to_try:
            try:
                response = self._call_with_retry(model_name, prompt, config)
            except AIAnalysisError as exc:
                last_error = exc
                if "authentication failed" in str(exc).lower():
                    raise
                continue

            raw_text = getattr(response, "text", None)
            if raw_text and raw_text.strip():
                return raw_text.strip()
            last_error = AIAnalysisError("Gemini returned an empty response.")

        raise last_error or AIAnalysisError(
            "Unable to process your request right now. Please try again shortly."
        )
