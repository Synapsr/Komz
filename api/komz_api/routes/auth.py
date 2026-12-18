"""Passwordless email authentication, user profile, and personal API key management routes."""

from __future__ import annotations

import hmac
import re
import time
from datetime import UTC, datetime, timedelta
from typing import Any, Literal

from fastapi import APIRouter, Depends, Request, Response, status
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field, field_validator

from komz_api.auth import (
    SESSION_COOKIE_NAME,
    extract_client_ip,
    extract_session_token,
    generate_api_key,
    generate_login_code,
    generate_magic_token,
    generate_session_token,
    hash_ip,
    hash_secret,
    require_user_session,
)
from komz_api.config import Settings
from komz_api.db import (
    ApiKeyRecord,
    Repository,
    UsageType,
    UserRecord,
    UserSessionRecord,
    current_billing_month,
)
from komz_api.emails import EmailService
from komz_api.errors import APIError

router = APIRouter(prefix="/v1", tags=["Auth & Account"])

_EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
LocaleKind = Literal["fr", "en"]


def _coerce_legacy_locale(value: Any) -> Any:
    if isinstance(value, str):
        lowered = value.strip().lower()
        if lowered == "br" or lowered.startswith("br-") or lowered.startswith("br_"):
            return "fr"
        return lowered
    return value


class AuthRequestBody(BaseModel):
    email: str = Field(..., min_length=5, max_length=254)
    locale: LocaleKind = "fr"

    @field_validator("locale", mode="before")
    @classmethod
    def _normalize_locale(cls, value: Any) -> Any:
        return _coerce_legacy_locale(value)

    @field_validator("email")
    @classmethod
    def _validate_email(cls, value: str) -> str:
        normalized = value.strip().lower()
        if not _EMAIL_RE.match(normalized):
            raise ValueError("Invalid email address format.")
        return normalized


class AuthVerifyBody(BaseModel):
    email: str | None = Field(default=None, max_length=254)
    code: str | None = Field(default=None, max_length=32)
    token: str | None = Field(default=None, max_length=256)

    @field_validator("email")
    @classmethod
    def _normalize_email(cls, value: str | None) -> str | None:
        if value is None:
            return None
        normalized = value.strip().lower()
        if not normalized:
            return None
        if not _EMAIL_RE.match(normalized):
            raise ValueError("Invalid email address format.")
        return normalized


class UpdateMeBody(BaseModel):
    name: str | None = Field(default=None, max_length=120)
    organization: str | None = Field(default=None, max_length=160)
    usage_type: UsageType | None = None
    locale: LocaleKind | None = None
    complete_onboarding: bool = False

    @field_validator("locale", mode="before")
    @classmethod
    def _normalize_locale(cls, value: Any) -> Any:
        if value is None:
            return None
        return _coerce_legacy_locale(value)


class CreatePersonalKeyBody(BaseModel):
    name: str | None = Field(default=None, max_length=120)


def _is_https_request(request: Request) -> bool:
    forwarded_proto = request.headers.get("x-forwarded-proto", "").split(",")[0].strip().lower()
    if forwarded_proto == "https":
        return True
    return request.url.scheme == "https"


def _is_expired(expires_at_iso: str) -> bool:
    expires_dt = datetime.fromisoformat(expires_at_iso.replace("Z", "+00:00"))
    return expires_dt <= datetime.now(UTC)


def _serialize_key_with_usage(
    repo: Repository,
    key: ApiKeyRecord,
    billing_month: str,
) -> dict[str, Any]:
    usage = repo.get_key_monthly_usage(key.id, billing_month)
    return {
        **key.to_public_dict(),
        "current_month_audio_seconds": usage["audio_seconds_used"],
        "current_month_requests": usage["requests_count"],
    }


def _serialize_user_keys(repo: Repository, user_id: str) -> list[dict[str, Any]]:
    month = current_billing_month()
    keys = repo.list_user_api_keys(user_id)
    return [_serialize_key_with_usage(repo, key, month) for key in keys]


def _enforce_auth_rate_limits(
    repo: Repository,
    settings: Settings,
    *,
    email: str,
    ip_digest: str,
) -> None:
    window_seconds = 900  # 15 minutes
    email_limit = repo.consume_rate_limit(
        f"auth_email:{hash_secret(email)}",
        settings.auth_request_rate_limit_per_15m,
        window_seconds=window_seconds,
    )
    if not email_limit.allowed:
        retry_after = max(1, email_limit.reset_epoch - int(time.time()))
        raise APIError(
            429,
            f"Too many sign-in codes requested for this email. Retry after {retry_after} seconds.",
            error_type="rate_limit_error",
            code="auth_rate_limit_exceeded",
            headers={
                "Retry-After": str(retry_after),
                "X-RateLimit-Limit": str(email_limit.limit),
                "X-RateLimit-Remaining": "0",
                "X-RateLimit-Reset": str(email_limit.reset_epoch),
            },
        )

    ip_limit = repo.consume_rate_limit(
        f"auth_ip:{ip_digest}",
        settings.auth_request_ip_rate_limit_per_15m,
        window_seconds=window_seconds,
    )
    if not ip_limit.allowed:
        retry_after = max(1, ip_limit.reset_epoch - int(time.time()))
        raise APIError(
            429,
            f"Too many sign-in attempts from this IP. Retry after {retry_after} seconds.",
            error_type="rate_limit_error",
            code="auth_rate_limit_exceeded",
            headers={
                "Retry-After": str(retry_after),
                "X-RateLimit-Limit": str(ip_limit.limit),
                "X-RateLimit-Remaining": "0",
                "X-RateLimit-Reset": str(ip_limit.reset_epoch),
            },
        )


@router.post("/auth/request")
def request_passwordless_login(
    payload: AuthRequestBody,
    request: Request,
) -> dict[str, Any]:
    """Generate a 6-digit OTP + 1-click magic link and email them via Resend."""
    settings: Settings = request.app.state.settings
    repo: Repository = request.app.state.repo
    email_service: EmailService = request.app.state.email_service

    client_ip = extract_client_ip(request, trust_proxy_headers=settings.trust_proxy_headers)
    ip_digest = hash_ip(client_ip)
    _enforce_auth_rate_limits(repo, settings, email=payload.email, ip_digest=ip_digest)

    raw_code, code_hash = generate_login_code()
    raw_magic_token, magic_token_hash = generate_magic_token()

    ttl_seconds = settings.auth_challenge_ttl_seconds
    expires_at = (
        (datetime.now(UTC) + timedelta(seconds=ttl_seconds)).isoformat().replace("+00:00", "Z")
    )
    repo.create_auth_challenge(
        email=payload.email,
        code_hash=code_hash,
        magic_token_hash=magic_token_hash,
        locale=payload.locale,
        expires_at=expires_at,
    )

    console_url = settings.console_url.rstrip("/")
    magic_url = f"{console_url}/auth/verify?token={raw_magic_token}"
    email_result = email_service.send_login_code_email(
        recipient_email=payload.email,
        code=raw_code,
        magic_url=magic_url,
        locale=payload.locale,
        expires_in_minutes=max(1, ttl_seconds // 60),
    )

    return {
        "ok": True,
        "email": payload.email,
        "expires_in_seconds": ttl_seconds,
        "email_sent": email_result.sent,
    }


@router.post("/auth/verify")
def verify_passwordless_login(
    payload: AuthVerifyBody,
    request: Request,
) -> JSONResponse:
    """Verify either a 6-digit email code or a 1-click magic token and create a 30-day session."""
    settings: Settings = request.app.state.settings
    repo: Repository = request.app.state.repo

    has_token = bool(payload.token and payload.token.strip())
    has_email_code = bool(payload.email and payload.code and payload.code.strip())
    if not has_token and not has_email_code:
        raise APIError(
            400,
            "Provide either 'token' (magic link) or both 'email' and 'code'.",
            error_type="invalid_request_error",
            code="invalid_verify_payload",
        )

    challenge = None
    if has_token:
        assert payload.token is not None
        challenge = repo.get_auth_challenge_by_magic_token_hash(hash_secret(payload.token.strip()))
        if challenge is None:
            raise APIError(
                401,
                "Invalid or unknown sign-in link.",
                error_type="authentication_error",
                code="invalid_auth_token",
            )
        if challenge.consumed_at is not None:
            raise APIError(
                401,
                "This sign-in link has already been used.",
                error_type="authentication_error",
                code="auth_challenge_consumed",
            )
        if _is_expired(challenge.expires_at):
            raise APIError(
                401,
                "This sign-in link has expired. Request a new code.",
                error_type="authentication_error",
                code="auth_challenge_expired",
            )
        repo.consume_auth_challenge(challenge.id)
    else:
        assert payload.email is not None and payload.code is not None
        clean_code = re.sub(r"[\s-]+", "", payload.code)
        challenge = repo.get_latest_active_challenge_for_email(payload.email)
        if challenge is None:
            raise APIError(
                401,
                "Invalid or expired sign-in code.",
                error_type="authentication_error",
                code="invalid_auth_code",
            )
        if _is_expired(challenge.expires_at):
            raise APIError(
                401,
                "This sign-in code has expired. Request a new one.",
                error_type="authentication_error",
                code="auth_challenge_expired",
            )
        if challenge.attempts >= settings.auth_max_code_attempts:
            raise APIError(
                429,
                "Too many invalid attempts for this code. Request a new code.",
                error_type="rate_limit_error",
                code="too_many_code_attempts",
            )

        provided_hash = hash_secret(clean_code)
        if not hmac.compare_digest(provided_hash, challenge.code_hash):
            attempts = repo.increment_challenge_attempts(challenge.id)
            remaining = max(0, settings.auth_max_code_attempts - attempts)
            if remaining == 0:
                raise APIError(
                    429,
                    "Too many invalid attempts for this code. Request a new code.",
                    error_type="rate_limit_error",
                    code="too_many_code_attempts",
                )
            raise APIError(
                401,
                "Invalid sign-in code.",
                error_type="authentication_error",
                code="invalid_auth_code",
            )
        repo.consume_auth_challenge(challenge.id)

    user = repo.upsert_user(
        challenge.email,
        locale=challenge.locale,
        mark_login=True,
    )
    repo.link_keys_to_user(user.id, user.email)

    raw_session_token, session_hash = generate_session_token()
    session_ttl_seconds = settings.auth_session_ttl_days * 86400
    session_expires_at = (
        (datetime.now(UTC) + timedelta(seconds=session_ttl_seconds))
        .isoformat()
        .replace("+00:00", "Z")
    )
    repo.create_user_session(
        user_id=user.id,
        token_hash=session_hash,
        expires_at=session_expires_at,
    )

    keys = _serialize_user_keys(repo, user.id)
    needs_onboarding = user.onboarding_completed_at is None

    response = JSONResponse(
        status_code=status.HTTP_200_OK,
        content={
            "session_token": raw_session_token,
            "expires_at": session_expires_at,
            "user": user.to_dict(),
            "keys": keys,
            "needs_onboarding": needs_onboarding,
        },
    )
    response.set_cookie(
        key=SESSION_COOKIE_NAME,
        value=raw_session_token,
        max_age=session_ttl_seconds,
        httponly=True,
        samesite="lax",
        secure=_is_https_request(request),
        path="/",
    )
    return response


@router.get("/auth/me")
def get_auth_me(
    request: Request,
    auth: tuple[UserRecord, UserSessionRecord] = Depends(require_user_session),
) -> dict[str, Any]:
    """Return the authenticated user's profile, assigned API keys, and pending access requests."""
    user, _session = auth
    repo: Repository = request.app.state.repo
    settings: Settings = request.app.state.settings

    repo.link_keys_to_user(user.id, user.email)
    keys = _serialize_user_keys(repo, user.id)
    pending_requests = [
        req.to_dict() for req in repo.list_access_requests_for_email(user.email, status="pending")
    ]
    return {
        "user": user.to_dict(),
        "keys": keys,
        "pending_access_requests": pending_requests,
        "self_serve_enabled": settings.allow_self_serve_free_key,
        "self_serve_max_active_keys": settings.self_serve_max_active_keys,
        "needs_onboarding": user.onboarding_completed_at is None,
    }


@router.patch("/auth/me")
def update_auth_me(
    payload: UpdateMeBody,
    request: Request,
    auth: tuple[UserRecord, UserSessionRecord] = Depends(require_user_session),
) -> dict[str, Any]:
    """Update the authenticated user's profile fields and/or mark onboarding completed."""
    user, _session = auth
    repo: Repository = request.app.state.repo

    fields_set = payload.model_fields_set
    updated = repo.update_user(
        user.id,
        name=payload.name,
        name_set="name" in fields_set,
        organization=payload.organization,
        organization_set="organization" in fields_set,
        usage_type=payload.usage_type,
        usage_type_set="usage_type" in fields_set,
        locale=payload.locale,
        complete_onboarding=payload.complete_onboarding,
    )
    assert updated is not None
    return {
        "user": updated.to_dict(),
        "needs_onboarding": updated.onboarding_completed_at is None,
    }


@router.post("/auth/logout")
def logout_user(request: Request, response: Response) -> dict[str, Any]:
    """Revoke the current user session (if present) and clear the session cookie."""
    repo: Repository = request.app.state.repo
    raw_token = extract_session_token(request)
    if raw_token:
        session = repo.get_user_session_by_token_hash(hash_secret(raw_token))
        if session is not None and session.revoked_at is None:
            repo.revoke_user_session(session.id)

    response.delete_cookie(key=SESSION_COOKIE_NAME, path="/")
    return {"ok": True}


@router.post("/me/keys", status_code=status.HTTP_201_CREATED)
def create_personal_key(
    request: Request,
    payload: CreatePersonalKeyBody | None = None,
    auth: tuple[UserRecord, UserSessionRecord] = Depends(require_user_session),
) -> dict[str, Any]:
    """Self-serve creation of a personal community_free API key linked to the signed-in user."""
    user, _session = auth
    repo: Repository = request.app.state.repo
    settings: Settings = request.app.state.settings

    if not settings.allow_self_serve_free_key:
        raise APIError(
            403,
            "Self-serve API key creation is currently disabled.",
            error_type="permission_error",
            code="self_serve_disabled",
        )

    repo.link_keys_to_user(user.id, user.email)
    active_keys = repo.list_user_api_keys(user.id, active_only=True)
    if len(active_keys) >= settings.self_serve_max_active_keys:
        raise APIError(
            409,
            (
                f"Maximum active self-serve keys reached ({settings.self_serve_max_active_keys}). "
                "Revoke an unused key before creating a new one."
            ),
            error_type="invalid_request_error",
            code="max_active_keys_reached",
        )

    body = payload or CreatePersonalKeyBody()
    requested_name = body.name.strip() if body.name and body.name.strip() else None
    default_label = user.name or user.email.split("@", 1)[0]
    key_name = requested_name or f"{default_label} — Komz Cloud"
    if len(key_name) < 2:
        key_name = "Komz Cloud Key"

    defaults = settings.tier_defaults("community_free")
    raw_key, key_prefix, key_hash = generate_api_key()
    created_key = repo.create_api_key(
        name=key_name,
        key_prefix=key_prefix,
        key_hash=key_hash,
        tier="community_free",
        user_id=user.id,
        owner_email=user.email,
        organization=user.organization,
        rate_limit_per_hour=defaults.rate_limit_per_hour,
        monthly_audio_seconds_limit=defaults.monthly_audio_seconds_limit,
        max_file_size_mb=defaults.max_file_size_mb,
    )

    month = current_billing_month()
    return {
        "api_key": raw_key,
        "key": _serialize_key_with_usage(repo, created_key, month),
        "warning": "Store this API key securely now. It will not be shown again.",
    }


@router.delete("/me/keys/{key_id}")
def revoke_personal_key(
    key_id: str,
    request: Request,
    auth: tuple[UserRecord, UserSessionRecord] = Depends(require_user_session),
) -> dict[str, Any]:
    """Revoke an API key owned by the authenticated user (404 if absent or owned by another)."""
    user, _session = auth
    repo: Repository = request.app.state.repo

    repo.link_keys_to_user(user.id, user.email)
    existing = repo.get_api_key_by_id(key_id)
    if existing is None or existing.user_id != user.id:
        raise APIError(
            404,
            f"API key '{key_id}' not found.",
            error_type="invalid_request_error",
            code="api_key_not_found",
        )

    revoked = repo.revoke_api_key(key_id)
    assert revoked is not None
    return {
        "id": revoked.id,
        "deleted": True,
        "status": revoked.status,
        "revoked_at": revoked.revoked_at,
    }
