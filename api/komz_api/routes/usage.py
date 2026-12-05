"""Authenticated user usage and quota introspection endpoint (/v1/me/usage)."""

from __future__ import annotations

from datetime import UTC, datetime
from typing import Any

from fastapi import APIRouter, Depends, Query, Request

from komz_api.auth import require_api_key
from komz_api.db import ApiKeyRecord, Repository, current_billing_month
from komz_api.errors import APIError

router = APIRouter(prefix="/v1/me", tags=["Usage"])


def _validate_month(month: str | None) -> str:
    if month is None:
        return current_billing_month()
    try:
        datetime.strptime(month, "%Y-%m")
    except ValueError as exc:
        raise APIError(
            400,
            f"Invalid month '{month}'. Expected format YYYY-MM.",
            error_type="invalid_request_error",
            code="invalid_month",
            param="month",
        ) from exc
    return month


@router.get("/usage")
def get_my_usage(
    request: Request,
    month: str | None = Query(
        default=None,
        description="Billing month in YYYY-MM format (defaults to current UTC month).",
    ),
    api_key: ApiKeyRecord = Depends(require_api_key),
) -> dict[str, Any]:
    """Return current API key metadata, tier limits, hourly rate state, and monthly consumption."""
    repo: Repository = request.app.state.repo
    billing_month = _validate_month(month)
    monthly = repo.get_key_monthly_usage(api_key.id, billing_month)
    used_seconds = float(monthly["audio_seconds_used"])
    limit_seconds = api_key.monthly_audio_seconds_limit
    remaining_seconds = (
        None if limit_seconds is None else round(max(0.0, limit_seconds - used_seconds), 3)
    )

    hour_used, reset_epoch = repo.get_rate_limit_count(f"key:{api_key.id}")
    reset_iso = datetime.fromtimestamp(reset_epoch, tz=UTC).isoformat().replace("+00:00", "Z")

    return {
        "api_key": {
            "id": api_key.id,
            "name": api_key.name,
            "key_prefix": api_key.key_prefix,
            "tier": api_key.tier,
            "status": api_key.status,
            "created_at": api_key.created_at,
            "last_used_at": api_key.last_used_at,
        },
        "limits": {
            "rate_limit_per_hour": api_key.rate_limit_per_hour,
            "monthly_audio_seconds_limit": limit_seconds,
            "max_file_size_mb": api_key.max_file_size_mb,
        },
        "current_hour": {
            "requests_used": hour_used,
            "requests_remaining": max(0, api_key.rate_limit_per_hour - hour_used),
            "reset_at": reset_iso,
        },
        "current_month": {
            "billing_month": monthly["billing_month"],
            "requests_count": monthly["requests_count"],
            "audio_seconds_used": used_seconds,
            "audio_seconds_remaining": remaining_seconds,
            "total_file_bytes": monthly["total_file_bytes"],
        },
        "by_model": monthly["by_model"],
    }
