"""Hourly rate limits, monthly audio-second quotas, and HTTP quota headers."""

from __future__ import annotations

import math
import time
from dataclasses import dataclass
from datetime import UTC, datetime

from komz_api.db import ApiKeyRecord, RateLimitResult, Repository, current_billing_month
from komz_api.errors import APIError


def seconds_until_next_month(now: datetime | None = None) -> int:
    """Return integer seconds until 00:00:00 UTC on the first day of next month."""
    dt = now or datetime.now(UTC)
    if dt.month == 12:
        next_month = datetime(dt.year + 1, 1, 1, tzinfo=UTC)
    else:
        next_month = datetime(dt.year, dt.month + 1, 1, tzinfo=UTC)
    return max(1, int(math.ceil((next_month - dt).total_seconds())))


@dataclass(frozen=True)
class QuotaSnapshot:
    """Current rate-limit and monthly quota state for response headers."""

    rate_limit: int
    rate_remaining: int
    rate_reset_epoch: int
    quota_seconds_limit: int | None
    quota_seconds_used: float

    def to_headers(self, *, retry_after: int | None = None) -> dict[str, str]:
        headers = {
            "X-RateLimit-Limit": str(self.rate_limit),
            "X-RateLimit-Remaining": str(max(0, self.rate_remaining)),
            "X-RateLimit-Reset": str(self.rate_reset_epoch),
            "X-Quota-Seconds-Limit": (
                "unlimited"
                if self.quota_seconds_limit is None
                else str(self.quota_seconds_limit)
            ),
            "X-Quota-Seconds-Used": f"{self.quota_seconds_used:.2f}",
        }
        if retry_after is not None:
            headers["Retry-After"] = str(max(1, int(retry_after)))
        return headers


def enforce_transcription_preflight(
    repo: Repository,
    api_key: ApiKeyRecord,
    *,
    now_ts: float | None = None,
) -> QuotaSnapshot:
    """Enforce monthly quota exhaustion and hourly rate limit before decoding audio."""
    month = current_billing_month()
    usage = repo.get_key_monthly_usage(api_key.id, month)
    used_seconds = float(usage["audio_seconds_used"])

    # Check monthly quota before consuming a rate-limit slot if already exhausted.
    if (
        api_key.monthly_audio_seconds_limit is not None
        and used_seconds >= api_key.monthly_audio_seconds_limit
    ):
        count, reset_epoch = repo.get_rate_limit_count(f"key:{api_key.id}", now_ts=now_ts)
        snapshot = QuotaSnapshot(
            rate_limit=api_key.rate_limit_per_hour,
            rate_remaining=max(0, api_key.rate_limit_per_hour - count),
            rate_reset_epoch=reset_epoch,
            quota_seconds_limit=api_key.monthly_audio_seconds_limit,
            quota_seconds_used=used_seconds,
        )
        raise APIError(
            429,
            (
                f"Monthly audio quota exceeded ({used_seconds:.1f}s / "
                f"{api_key.monthly_audio_seconds_limit}s for {month}). "
                "Upgrade or request a higher quota at https://komz.bzh."
            ),
            error_type="rate_limit_error",
            code="monthly_quota_exceeded",
            headers=snapshot.to_headers(retry_after=seconds_until_next_month()),
        )

    rl: RateLimitResult = repo.consume_rate_limit(
        f"key:{api_key.id}",
        api_key.rate_limit_per_hour,
        now_ts=now_ts,
    )
    snapshot = QuotaSnapshot(
        rate_limit=rl.limit,
        rate_remaining=rl.remaining,
        rate_reset_epoch=rl.reset_epoch,
        quota_seconds_limit=api_key.monthly_audio_seconds_limit,
        quota_seconds_used=used_seconds,
    )
    if not rl.allowed:
        now = int(now_ts if now_ts is not None else time.time())
        retry_after = max(1, rl.reset_epoch - now)
        raise APIError(
            429,
            (
                f"Hourly rate limit exceeded ({rl.limit} requests/hour). "
                f"Retry after {retry_after} seconds."
            ),
            error_type="rate_limit_error",
            code="rate_limit_exceeded",
            headers=snapshot.to_headers(retry_after=retry_after),
        )

    return snapshot


def enforce_audio_duration_quota(
    api_key: ApiKeyRecord,
    snapshot: QuotaSnapshot,
    audio_duration_seconds: float,
) -> QuotaSnapshot:
    """Verify the decoded audio clip fits within the key's remaining monthly audio quota."""
    limit = api_key.monthly_audio_seconds_limit
    projected = snapshot.quota_seconds_used + audio_duration_seconds
    if limit is not None and projected > limit:
        raise APIError(
            429,
            (
                f"Audio clip ({audio_duration_seconds:.1f}s) would exceed monthly quota "
                f"({snapshot.quota_seconds_used:.1f}s used of {limit}s limit)."
            ),
            error_type="rate_limit_error",
            code="monthly_quota_exceeded",
            headers=snapshot.to_headers(retry_after=seconds_until_next_month()),
        )
    return QuotaSnapshot(
        rate_limit=snapshot.rate_limit,
        rate_remaining=snapshot.rate_remaining,
        rate_reset_epoch=snapshot.rate_reset_epoch,
        quota_seconds_limit=snapshot.quota_seconds_limit,
        quota_seconds_used=projected,
    )


def enforce_public_ip_rate_limit(
    repo: Repository,
    *,
    ip_hash: str,
    limit_per_hour: int,
    now_ts: float | None = None,
) -> RateLimitResult:
    """Anti-spam hourly rate limit for public endpoints such as /v1/access-requests."""
    result = repo.consume_rate_limit(
        f"ip:{ip_hash}",
        limit_per_hour,
        now_ts=now_ts,
    )
    if not result.allowed:
        now = int(now_ts if now_ts is not None else time.time())
        retry_after = max(1, result.reset_epoch - now)
        raise APIError(
            429,
            f"Too many access requests from this IP. Retry after {retry_after} seconds.",
            error_type="rate_limit_error",
            code="access_request_rate_limit_exceeded",
            headers={
                "Retry-After": str(retry_after),
                "X-RateLimit-Limit": str(result.limit),
                "X-RateLimit-Remaining": "0",
                "X-RateLimit-Reset": str(result.reset_epoch),
            },
        )
    return result


def enforce_translation_rate_limit(
    repo: Repository,
    api_key: ApiKeyRecord,
    *,
    now_ts: float | None = None,
) -> dict[str, str]:
    """Enforce the API key's hourly rate limit on POST /v1/translate."""
    rl: RateLimitResult = repo.consume_rate_limit(
        f"key:{api_key.id}",
        api_key.rate_limit_per_hour,
        now_ts=now_ts,
        window_seconds=3600,
    )
    headers = {
        "X-RateLimit-Limit": str(rl.limit),
        "X-RateLimit-Remaining": str(max(0, rl.remaining)),
        "X-RateLimit-Reset": str(rl.reset_epoch),
    }
    if not rl.allowed:
        now = int(now_ts if now_ts is not None else time.time())
        retry_after = max(1, rl.reset_epoch - now)
        headers["Retry-After"] = str(retry_after)
        raise APIError(
            429,
            (
                f"Hourly rate limit exceeded ({rl.limit} requests/hour). "
                f"Retry after {retry_after} seconds."
            ),
            error_type="rate_limit_error",
            code="rate_limit_exceeded",
            headers=headers,
        )
    return headers


def enforce_public_translate_rate_limit(
    repo: Repository,
    *,
    ip_hash: str,
    limit_per_min: int,
    limit_per_day: int,
    now_ts: float | None = None,
) -> dict[str, str]:
    """Enforce strict per-minute and per-day IP rate limits on POST /v1/public/translate."""
    now = int(now_ts if now_ts is not None else time.time())

    # Check daily budget first so an exhausted daily IP does not burn minute slots.
    daily_used, daily_reset = repo.get_rate_limit_count(
        f"pub_tr_day:{ip_hash}",
        now_ts=now_ts,
        window_seconds=86400,
    )
    if daily_used >= limit_per_day:
        retry_after = max(1, daily_reset - now)
        raise APIError(
            429,
            (
                f"Daily public translation limit exceeded ({limit_per_day} requests/day). "
                "Create a free API key at https://console.komz.bzh for higher quotas."
            ),
            error_type="rate_limit_error",
            code="public_translate_daily_limit_exceeded",
            headers={
                "Retry-After": str(retry_after),
                "X-RateLimit-Limit": str(limit_per_min),
                "X-RateLimit-Remaining": "0",
                "X-RateLimit-Reset": str(daily_reset),
                "X-RateLimit-Daily-Limit": str(limit_per_day),
                "X-RateLimit-Daily-Remaining": "0",
                "X-RateLimit-Daily-Reset": str(daily_reset),
            },
        )

    minute_rl = repo.consume_rate_limit(
        f"pub_tr_min:{ip_hash}",
        limit_per_min,
        now_ts=now_ts,
        window_seconds=60,
    )
    if not minute_rl.allowed:
        retry_after = max(1, minute_rl.reset_epoch - now)
        raise APIError(
            429,
            (
                f"Public translation rate limit exceeded ({limit_per_min} requests/minute). "
                f"Retry after {retry_after} seconds."
            ),
            error_type="rate_limit_error",
            code="public_translate_rate_limit_exceeded",
            headers={
                "Retry-After": str(retry_after),
                "X-RateLimit-Limit": str(minute_rl.limit),
                "X-RateLimit-Remaining": "0",
                "X-RateLimit-Reset": str(minute_rl.reset_epoch),
                "X-RateLimit-Daily-Limit": str(limit_per_day),
                "X-RateLimit-Daily-Remaining": str(max(0, limit_per_day - daily_used)),
                "X-RateLimit-Daily-Reset": str(daily_reset),
            },
        )

    daily_rl = repo.consume_rate_limit(
        f"pub_tr_day:{ip_hash}",
        limit_per_day,
        now_ts=now_ts,
        window_seconds=86400,
    )
    if not daily_rl.allowed:
        retry_after = max(1, daily_rl.reset_epoch - now)
        raise APIError(
            429,
            (
                f"Daily public translation limit exceeded ({limit_per_day} requests/day). "
                "Create a free API key at https://console.komz.bzh for higher quotas."
            ),
            error_type="rate_limit_error",
            code="public_translate_daily_limit_exceeded",
            headers={
                "Retry-After": str(retry_after),
                "X-RateLimit-Limit": str(minute_rl.limit),
                "X-RateLimit-Remaining": str(max(0, minute_rl.remaining)),
                "X-RateLimit-Reset": str(minute_rl.reset_epoch),
                "X-RateLimit-Daily-Limit": str(daily_rl.limit),
                "X-RateLimit-Daily-Remaining": "0",
                "X-RateLimit-Daily-Reset": str(daily_rl.reset_epoch),
            },
        )

    return {
        "X-RateLimit-Limit": str(minute_rl.limit),
        "X-RateLimit-Remaining": str(max(0, minute_rl.remaining)),
        "X-RateLimit-Reset": str(minute_rl.reset_epoch),
        "X-RateLimit-Daily-Limit": str(daily_rl.limit),
        "X-RateLimit-Daily-Remaining": str(max(0, daily_rl.remaining)),
        "X-RateLimit-Daily-Reset": str(daily_rl.reset_epoch),
    }


def enforce_public_transcribe_rate_limit(
    repo: Repository,
    *,
    ip_hash: str,
    limit_per_min: int,
    limit_per_day: int,
    now_ts: float | None = None,
) -> dict[str, str]:
    """Enforce per-minute and per-day IP rate limits on POST /v1/public/transcribe."""
    now = int(now_ts if now_ts is not None else time.time())

    # Check daily budget first so an exhausted daily IP does not burn minute slots.
    daily_used, daily_reset = repo.get_rate_limit_count(
        f"pub_stt_day:{ip_hash}",
        now_ts=now_ts,
        window_seconds=86400,
    )
    if daily_used >= limit_per_day:
        retry_after = max(1, daily_reset - now)
        raise APIError(
            429,
            (
                f"Daily public transcription limit exceeded ({limit_per_day} requests/day). "
                "Install the free offline Komz app for unlimited local transcription."
            ),
            error_type="rate_limit_error",
            code="public_transcribe_daily_limit_exceeded",
            headers={
                "Retry-After": str(retry_after),
                "X-RateLimit-Limit": str(limit_per_min),
                "X-RateLimit-Remaining": "0",
                "X-RateLimit-Reset": str(daily_reset),
                "X-RateLimit-Daily-Limit": str(limit_per_day),
                "X-RateLimit-Daily-Remaining": "0",
                "X-RateLimit-Daily-Reset": str(daily_reset),
            },
        )

    minute_rl = repo.consume_rate_limit(
        f"pub_stt_min:{ip_hash}",
        limit_per_min,
        now_ts=now_ts,
        window_seconds=60,
    )
    if not minute_rl.allowed:
        retry_after = max(1, minute_rl.reset_epoch - now)
        raise APIError(
            429,
            (
                f"Public transcription rate limit exceeded ({limit_per_min} requests/minute). "
                f"Retry after {retry_after} seconds."
            ),
            error_type="rate_limit_error",
            code="public_transcribe_rate_limit_exceeded",
            headers={
                "Retry-After": str(retry_after),
                "X-RateLimit-Limit": str(minute_rl.limit),
                "X-RateLimit-Remaining": "0",
                "X-RateLimit-Reset": str(minute_rl.reset_epoch),
                "X-RateLimit-Daily-Limit": str(limit_per_day),
                "X-RateLimit-Daily-Remaining": str(max(0, limit_per_day - daily_used)),
                "X-RateLimit-Daily-Reset": str(daily_reset),
            },
        )

    daily_rl = repo.consume_rate_limit(
        f"pub_stt_day:{ip_hash}",
        limit_per_day,
        now_ts=now_ts,
        window_seconds=86400,
    )
    if not daily_rl.allowed:
        retry_after = max(1, daily_rl.reset_epoch - now)
        raise APIError(
            429,
            (
                f"Daily public transcription limit exceeded ({limit_per_day} requests/day). "
                "Install the free offline Komz app for unlimited local transcription."
            ),
            error_type="rate_limit_error",
            code="public_transcribe_daily_limit_exceeded",
            headers={
                "Retry-After": str(retry_after),
                "X-RateLimit-Limit": str(minute_rl.limit),
                "X-RateLimit-Remaining": str(max(0, minute_rl.remaining)),
                "X-RateLimit-Reset": str(minute_rl.reset_epoch),
                "X-RateLimit-Daily-Limit": str(daily_rl.limit),
                "X-RateLimit-Daily-Remaining": "0",
                "X-RateLimit-Daily-Reset": str(daily_rl.reset_epoch),
            },
        )

    return {
        "X-RateLimit-Limit": str(minute_rl.limit),
        "X-RateLimit-Remaining": str(max(0, minute_rl.remaining)),
        "X-RateLimit-Reset": str(minute_rl.reset_epoch),
        "X-RateLimit-Daily-Limit": str(daily_rl.limit),
        "X-RateLimit-Daily-Remaining": str(max(0, daily_rl.remaining)),
        "X-RateLimit-Daily-Reset": str(daily_rl.reset_epoch),
    }


def enforce_study_response_rate_limit(
    repo: Repository,
    *,
    ip_hash: str,
    limit_per_hour: int,
    now_ts: float | None = None,
) -> dict[str, str]:
    """Anti-spam hourly IP rate limit for POST /v1/public/study/responses."""
    result = repo.consume_rate_limit(
        f"study_resp:{ip_hash}",
        limit_per_hour,
        now_ts=now_ts,
        window_seconds=3600,
    )
    headers = {
        "X-RateLimit-Limit": str(result.limit),
        "X-RateLimit-Remaining": str(max(0, result.remaining)),
        "X-RateLimit-Reset": str(result.reset_epoch),
    }
    if not result.allowed:
        now = int(now_ts if now_ts is not None else time.time())
        retry_after = max(1, result.reset_epoch - now)
        headers["Retry-After"] = str(retry_after)
        raise APIError(
            429,
            f"Too many study responses from this IP. Retry after {retry_after} seconds.",
            error_type="rate_limit_error",
            code="study_response_rate_limit_exceeded",
            headers=headers,
        )
    return headers
