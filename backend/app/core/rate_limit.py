import threading
import time

from fastapi import Depends, HTTPException, Request, status

from app.core.config import settings
from app.core.security import get_current_user, require_admin_user
from app.models.user import User


class SlidingWindowRateLimiter:
    """Thread-safe in-memory sliding-window rate limiter."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._buckets: dict[str, list[float]] = {}

    def check(self, key: str, limit: int, window_seconds: int) -> None:
        now = time.monotonic()
        cutoff = now - window_seconds
        with self._lock:
            timestamps = [t for t in self._buckets.get(key, []) if t > cutoff]
            if len(timestamps) >= limit:
                retry_after = max(1, int(timestamps[0] + window_seconds - now))
                raise HTTPException(
                    status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                    detail="Too many attempts. Please wait before trying again.",
                    headers={"Retry-After": str(retry_after)},
                )
            timestamps.append(now)
            self._buckets[key] = timestamps

    def reset(self) -> None:
        with self._lock:
            self._buckets.clear()


rate_limiter = SlidingWindowRateLimiter()


def get_client_ip(request: Request) -> str:
    """Extract client IP safely, only trusting X-Forwarded-For when configured."""
    if settings.TRUST_PROXY_HEADERS:
        forwarded = request.headers.get("x-forwarded-for")
        if forwarded:
            first_ip = forwarded.split(",")[0].strip()
            if first_ip:
                return first_ip
    if request.client and request.client.host:
        return request.client.host
    return "unknown"


def rate_limit_login(request: Request) -> None:
    ip = get_client_ip(request)
    rate_limiter.check(f"login:{ip}", limit=5, window_seconds=15 * 60)


def rate_limit_connection_test(current_admin: User = Depends(require_admin_user)) -> None:
    rate_limiter.check(f"test_conn:{current_admin.id}", limit=5, window_seconds=15 * 60)


def rate_limit_password_change(current_user: User = Depends(get_current_user)) -> None:
    rate_limiter.check(f"change_pw:{current_user.id}", limit=5, window_seconds=60 * 60)
