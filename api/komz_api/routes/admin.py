"""Admin management routes protected by KOMZ_API_ADMIN_TOKEN."""

from __future__ import annotations

from datetime import datetime
from typing import Any, Literal

from fastapi import APIRouter, Depends, Query, Request, status
from pydantic import BaseModel, Field

from komz_api.auth import generate_api_key, require_admin
from komz_api.config import Settings
from komz_api.db import AccessRequestStatus, Repository, TierKind, current_billing_month
from komz_api.emails import EmailSendResult, EmailService
from komz_api.errors import APIError
from komz_api.routes.access import suggested_tier_for_usage

router = APIRouter(
    prefix="/v1/admin",
    tags=["Admin"],
    dependencies=[Depends(require_admin)],
)


class ApproveAccessRequestBody(BaseModel):
    tier: TierKind | None = None
    key_name: str | None = Field(default=None, min_length=2, max_length=120)
    rate_limit_per_hour: int | None = Field(default=None, ge=1, le=1_000_000)
    monthly_audio_seconds_limit: int | None = Field(default=None, ge=1)
    unlimited_monthly_quota: bool = False
    max_file_size_mb: int | None = Field(default=None, ge=1, le=2048)
    review_note: str | None = Field(default=None, max_length=1000)
    send_email: bool = True


class RejectAccessRequestBody(BaseModel):
    review_note: str | None = Field(default=None, max_length=1000)
    send_email: bool = True


class CreateApiKeyBody(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    tier: TierKind = "community_free"
    owner_email: str | None = Field(default=None, max_length=254)
    organization: str | None = Field(default=None, max_length=160)
    rate_limit_per_hour: int | None = Field(default=None, ge=1, le=1_000_000)
    monthly_audio_seconds_limit: int | None = Field(default=None, ge=1)
    unlimited_monthly_quota: bool = False
    max_file_size_mb: int | None = Field(default=None, ge=1, le=2048)
    send_email: bool = False


def _resolve_quota_overrides(
    settings: Settings,
    tier: TierKind,
    *,
    rate_limit_per_hour: int | None,
    monthly_audio_seconds_limit: int | None,
    unlimited_monthly_quota: bool,
    max_file_size_mb: int | None,
) -> tuple[int, int | None, int]:
    defaults = settings.tier_defaults(tier)
    resolved_rate = (
        rate_limit_per_hour if rate_limit_per_hour is not None else defaults.rate_limit_per_hour
    )
    if unlimited_monthly_quota:
        resolved_monthly = None
    elif monthly_audio_seconds_limit is not None:
        resolved_monthly = monthly_audio_seconds_limit
    else:
        resolved_monthly = defaults.monthly_audio_seconds_limit
    resolved_max_mb = (
        max_file_size_mb if max_file_size_mb is not None else defaults.max_file_size_mb
    )
    return resolved_rate, resolved_monthly, resolved_max_mb


@router.get("/access-requests")
def list_access_requests(
    request: Request,
    status_filter: Literal["pending", "approved", "rejected"] | None = Query(
        default=None,
        alias="status",
    ),
    limit: int = Query(default=100, ge=1, le=500),
) -> dict[str, Any]:
    """List submitted API access requests with optional status filter."""
    repo: Repository = request.app.state.repo
    status_val: AccessRequestStatus | None = status_filter
    records = repo.list_access_requests(status=status_val, limit=limit)
    return {
        "object": "list",
        "data": [rec.to_dict() for rec in records],
    }


@router.post("/access-requests/{request_id}/approve")
def approve_access_request(
    request_id: str,
    request: Request,
    body: ApproveAccessRequestBody | None = None,
) -> dict[str, Any]:
    """Approve a pending access request, issue an API key, and return the secret ONCE."""
    repo: Repository = request.app.state.repo
    settings: Settings = request.app.state.settings
    payload = body or ApproveAccessRequestBody()

    existing = repo.get_access_request(request_id)
    if existing is None:
        raise APIError(
            404,
            f"Access request '{request_id}' not found.",
            error_type="invalid_request_error",
            code="access_request_not_found",
        )
    if existing.status != "pending":
        raise APIError(
            409,
            f"Access request '{request_id}' is already '{existing.status}'.",
            error_type="invalid_request_error",
            code="access_request_already_reviewed",
        )

    tier: TierKind = payload.tier or suggested_tier_for_usage(existing.usage_type)
    rate_limit, monthly_limit, max_mb = _resolve_quota_overrides(
        settings,
        tier,
        rate_limit_per_hour=payload.rate_limit_per_hour,
        monthly_audio_seconds_limit=payload.monthly_audio_seconds_limit,
        unlimited_monthly_quota=payload.unlimited_monthly_quota,
        max_file_size_mb=payload.max_file_size_mb,
    )

    raw_key, key_prefix, key_hash = generate_api_key()
    key_name = payload.key_name or f"{existing.name} ({existing.organization or tier})"
    linked_user = repo.upsert_user(
        existing.email,
        name=existing.name,
        organization=existing.organization,
        usage_type=existing.usage_type,
    )
    created_key = repo.create_api_key(
        name=key_name,
        key_prefix=key_prefix,
        key_hash=key_hash,
        tier=tier,
        user_id=linked_user.id,
        owner_email=existing.email,
        organization=existing.organization,
        rate_limit_per_hour=rate_limit,
        monthly_audio_seconds_limit=monthly_limit,
        max_file_size_mb=max_mb,
        access_request_id=existing.id,
    )
    repo.link_keys_to_user(linked_user.id, existing.email)

    updated_req = repo.mark_access_request_approved(
        existing.id,
        issued_key_id=created_key.id,
        review_note=payload.review_note,
    )
    assert updated_req is not None

    email_service: EmailService = request.app.state.email_service
    if payload.send_email:
        email_result = email_service.send_api_key_issued(
            recipient_email=existing.email,
            recipient_name=existing.name,
            key_record=created_key,
            raw_key=raw_key,
            review_note=payload.review_note,
        )
    else:
        email_result = EmailSendResult(sent=False, skipped=True)

    response: dict[str, Any] = {
        "access_request": updated_req.to_dict(),
        "key": created_key.to_public_dict(),
        "api_key": raw_key,
        "warning": "Store this API key securely now. It will not be shown again.",
        "email_sent": email_result.sent,
    }
    if email_result.error is not None:
        response["email_error"] = email_result.error
    return response


@router.post("/access-requests/{request_id}/reject")
def reject_access_request(
    request_id: str,
    request: Request,
    body: RejectAccessRequestBody | None = None,
) -> dict[str, Any]:
    """Reject a pending access request."""
    repo: Repository = request.app.state.repo
    payload = body or RejectAccessRequestBody()

    existing = repo.get_access_request(request_id)
    if existing is None:
        raise APIError(
            404,
            f"Access request '{request_id}' not found.",
            error_type="invalid_request_error",
            code="access_request_not_found",
        )
    if existing.status != "pending":
        raise APIError(
            409,
            f"Access request '{request_id}' is already '{existing.status}'.",
            error_type="invalid_request_error",
            code="access_request_already_reviewed",
        )

    updated = repo.mark_access_request_rejected(existing.id, review_note=payload.review_note)
    assert updated is not None

    email_service: EmailService = request.app.state.email_service
    if payload.send_email:
        email_result = email_service.send_access_request_rejected(
            updated,
            review_note=payload.review_note,
        )
    else:
        email_result = EmailSendResult(sent=False, skipped=True)

    response: dict[str, Any] = {
        "access_request": updated.to_dict(),
        "email_sent": email_result.sent,
    }
    if email_result.error is not None:
        response["email_error"] = email_result.error
    return response


@router.post("/keys", status_code=status.HTTP_201_CREATED)
def create_key(
    payload: CreateApiKeyBody,
    request: Request,
) -> dict[str, Any]:
    """Mint an API key directly and return the plaintext secret ONCE."""
    repo: Repository = request.app.state.repo
    settings: Settings = request.app.state.settings

    rate_limit, monthly_limit, max_mb = _resolve_quota_overrides(
        settings,
        payload.tier,
        rate_limit_per_hour=payload.rate_limit_per_hour,
        monthly_audio_seconds_limit=payload.monthly_audio_seconds_limit,
        unlimited_monthly_quota=payload.unlimited_monthly_quota,
        max_file_size_mb=payload.max_file_size_mb,
    )

    raw_key, key_prefix, key_hash = generate_api_key()
    normalized_owner_email = (
        payload.owner_email.strip().lower()
        if payload.owner_email and payload.owner_email.strip()
        else None
    )
    linked_user_id: str | None = None
    if normalized_owner_email:
        linked_user = repo.upsert_user(
            normalized_owner_email,
            organization=payload.organization,
        )
        linked_user_id = linked_user.id

    created_key = repo.create_api_key(
        name=payload.name,
        key_prefix=key_prefix,
        key_hash=key_hash,
        tier=payload.tier,
        user_id=linked_user_id,
        owner_email=normalized_owner_email,
        organization=payload.organization,
        rate_limit_per_hour=rate_limit,
        monthly_audio_seconds_limit=monthly_limit,
        max_file_size_mb=max_mb,
    )
    if linked_user_id and normalized_owner_email:
        repo.link_keys_to_user(linked_user_id, normalized_owner_email)

    email_service: EmailService = request.app.state.email_service
    if payload.send_email and normalized_owner_email:
        email_result = email_service.send_api_key_issued(
            recipient_email=normalized_owner_email,
            recipient_name=payload.name,
            key_record=created_key,
            raw_key=raw_key,
        )
    else:
        email_result = EmailSendResult(sent=False, skipped=True)

    response: dict[str, Any] = {
        "key": created_key.to_public_dict(),
        "api_key": raw_key,
        "warning": "Store this API key securely now. It will not be shown again.",
        "email_sent": email_result.sent,
    }
    if email_result.error is not None:
        response["email_error"] = email_result.error
    return response


@router.get("/keys")
def list_keys(request: Request) -> dict[str, Any]:
    """List all API keys (prefixes & quotas only; hashes and secrets are never exposed)."""
    repo: Repository = request.app.state.repo
    month = current_billing_month()
    keys = repo.list_api_keys()
    items: list[dict[str, Any]] = []
    for key in keys:
        usage = repo.get_key_monthly_usage(key.id, month)
        items.append(
            {
                **key.to_public_dict(),
                "current_month_audio_seconds": usage["audio_seconds_used"],
                "current_month_requests": usage["requests_count"],
            }
        )
    return {
        "object": "list",
        "billing_month": month,
        "data": items,
    }


@router.delete("/keys/{key_id}")
def revoke_key(key_id: str, request: Request) -> dict[str, Any]:
    """Revoke an API key immediately."""
    repo: Repository = request.app.state.repo
    revoked = repo.revoke_api_key(key_id)
    if revoked is None:
        raise APIError(
            404,
            f"API key '{key_id}' not found.",
            error_type="invalid_request_error",
            code="api_key_not_found",
        )
    return {
        "id": revoked.id,
        "deleted": True,
        "status": revoked.status,
        "revoked_at": revoked.revoked_at,
    }


@router.get("/usage")
def get_admin_usage(
    request: Request,
    month: str | None = Query(
        default=None,
        description="Billing month in YYYY-MM format (defaults to current UTC month).",
    ),
) -> dict[str, Any]:
    """Aggregate monthly platform usage across all keys, tiers, and models."""
    if month is not None:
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

    repo: Repository = request.app.state.repo
    return repo.get_global_usage(month)


@router.get("/users")
def list_users(request: Request) -> dict[str, Any]:
    """List registered users with their active/total API key counts and onboarding status."""
    repo: Repository = request.app.state.repo
    return {
        "object": "list",
        "data": repo.list_users_with_stats(),
    }
