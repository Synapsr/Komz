"""API key & passwordless session generation, SHA-256 hashing, and FastAPI auth dependencies."""

from __future__ import annotations

import hashlib
import hmac
import secrets
from datetime import UTC, datetime

from fastapi import Request

from komz_api.db import ApiKeyRecord, Repository, UserRecord, UserSessionRecord
from komz_api.errors import APIError

KEY_PREFIX_TAG = "kmz_live_"
SESSION_PREFIX_TAG = "kmz_sess_"
SESSION_COOKIE_NAME = "komz_session"


def hash_secret(raw_value: str) -> str:
    """Compute the SHA-256 hex digest of a secret (API key, session token, OTP, or magic token)."""
    return hashlib.sha256(raw_value.encode("utf-8")).hexdigest()


def generate_api_key() -> tuple[str, str, str]:
    """Generate a new API key and return (plaintext_key, key_prefix, sha256_hash).

    Format: kmz_live_<32 urlsafe characters>.
    Only key_prefix and sha256_hash should ever be stored in the database.
    """
    # 24 random bytes -> 32 URL-safe base64 characters with no padding.
    random_part = secrets.token_urlsafe(24)
    raw_key = f"{KEY_PREFIX_TAG}{random_part}"
    key_prefix = raw_key[: len(KEY_PREFIX_TAG) + 8]
    key_hash = hash_api_key(raw_key)
    return raw_key, key_prefix, key_hash


def generate_session_token() -> tuple[str, str]:
    """Generate a new user session token and return (raw_token, sha256_hash)."""
    raw_token = f"{SESSION_PREFIX_TAG}{secrets.token_urlsafe(32)}"
    return raw_token, hash_secret(raw_token)


def generate_login_code() -> tuple[str, str]:
    """Generate a 6-digit numeric OTP login code and return (code, sha256_hash)."""
    code = f"{secrets.randbelow(1_000_000):06d}"
    return code, hash_secret(code)


def generate_magic_token() -> tuple[str, str]:
    """Generate a high-entropy magic-link token and return (token, sha256_hash)."""
    token = secrets.token_urlsafe(32)
    return token, hash_secret(token)


def hash_api_key(raw_key: str) -> str:
    """Compute the SHA-256 hex digest of an API key."""
    return hash_secret(raw_key)


def hash_ip(ip_address: str, *, salt: str = "") -> str:
    """Hash a client IP address with SHA-256 (optional salt) for privacy-preserving rate limits."""
    normalized = ip_address.strip()
    payload = f"{salt}:{normalized}" if salt else normalized
    return hashlib.sha256(payload.encode("utf-8")).hexdigest()[:32]


def extract_client_ip(request: Request, *, trust_proxy_headers: bool = True) -> str:
    """Resolve client IP, respecting X-Forwarded-For when behind a trusted proxy."""
    if trust_proxy_headers:
        xff = request.headers.get("x-forwarded-for")
        if xff:
            first = xff.split(",")[0].strip()
            if first:
                return first
        real_ip = request.headers.get("x-real-ip")
        if real_ip and real_ip.strip():
            return real_ip.strip()
    if request.client and request.client.host:
        return request.client.host
    return "unknown"


def _extract_bearer_token(request: Request) -> str | None:
    auth_header = request.headers.get("authorization")
    if not auth_header:
        return None
    parts = auth_header.strip().split(" ", 1)
    if len(parts) == 2 and parts[0].lower() == "bearer":
        token = parts[1].strip()
        return token or None
    return None


def extract_api_key(request: Request) -> str | None:
    """Extract an API key from Authorization: Bearer or X-API-Key headers."""
    bearer = _extract_bearer_token(request)
    if bearer and not bearer.startswith(SESSION_PREFIX_TAG):
        return bearer
    x_api_key = request.headers.get("x-api-key")
    if x_api_key and x_api_key.strip():
        return x_api_key.strip()
    return None


def extract_session_token(request: Request) -> str | None:
    """Extract a passwordless session token from Bearer kmz_sess_... or komz_session cookie."""
    bearer = _extract_bearer_token(request)
    if bearer and bearer.startswith(SESSION_PREFIX_TAG):
        return bearer
    cookie = request.cookies.get(SESSION_COOKIE_NAME)
    if cookie and cookie.strip():
        return cookie.strip()
    return None


def _is_iso_expired(expires_at_iso: str) -> bool:
    expires_dt = datetime.fromisoformat(expires_at_iso.replace("Z", "+00:00"))
    return expires_dt <= datetime.now(UTC)


def resolve_user_session(request: Request, raw_token: str) -> tuple[UserRecord, UserSessionRecord]:
    """Validate a raw session token against SQLite and return (user, session)."""
    repo: Repository = request.app.state.repo
    session = repo.get_user_session_by_token_hash(hash_secret(raw_token))
    if session is None:
        raise APIError(
            401,
            "Invalid or unknown session.",
            error_type="authentication_error",
            code="invalid_session",
        )
    if session.revoked_at is not None:
        raise APIError(
            401,
            "This session has been signed out.",
            error_type="authentication_error",
            code="revoked_session",
        )
    if _is_iso_expired(session.expires_at):
        raise APIError(
            401,
            "This session has expired. Please sign in again.",
            error_type="authentication_error",
            code="expired_session",
        )
    user = repo.get_user_by_id(session.user_id)
    if user is None:
        raise APIError(
            401,
            "Account associated with this session no longer exists.",
            error_type="authentication_error",
            code="invalid_session",
        )
    repo.touch_user_session(session.id)
    return user, session


def require_user_session(request: Request) -> tuple[UserRecord, UserSessionRecord]:
    """FastAPI dependency requiring an authenticated passwordless user session."""
    raw_token = extract_session_token(request)
    if not raw_token:
        raise APIError(
            401,
            "Authentication required. Sign in with your email to access this resource.",
            error_type="authentication_error",
            code="missing_session",
        )
    return resolve_user_session(request, raw_token)


def _resolve_active_key_for_user(
    request: Request,
    user: UserRecord,
) -> ApiKeyRecord:
    """Resolve an active API key owned by the authenticated user (or X-Komz-Key-Id)."""
    repo: Repository = request.app.state.repo
    repo.link_keys_to_user(user.id, user.email)

    requested_key_id = request.headers.get("x-komz-key-id")
    if requested_key_id and requested_key_id.strip():
        key_id = requested_key_id.strip()
        key_record = repo.get_api_key_by_id(key_id)
        if key_record is None or key_record.user_id != user.id:
            raise APIError(
                404,
                f"API key '{key_id}' not found for this account.",
                error_type="invalid_request_error",
                code="api_key_not_found",
            )
        if key_record.status != "active":
            raise APIError(
                403,
                "The selected API key has been revoked.",
                error_type="permission_error",
                code="revoked_api_key",
            )
        return key_record

    active_keys = repo.list_user_api_keys(user.id, active_only=True)
    if not active_keys:
        raise APIError(
            403,
            "No active API key is assigned to your account. Create one in the Console first.",
            error_type="permission_error",
            code="no_active_api_key",
        )
    return active_keys[0]


def require_api_key(request: Request) -> ApiKeyRecord:
    """FastAPI dependency accepting an API key (kmz_live_...) or a user session."""
    raw_key = extract_api_key(request)
    if raw_key:
        repo: Repository = request.app.state.repo
        key_record = repo.get_api_key_by_hash(hash_api_key(raw_key))
        if key_record is None:
            raise APIError(
                401,
                "Invalid API key.",
                error_type="authentication_error",
                code="invalid_api_key",
            )
        if key_record.status != "active":
            raise APIError(
                401,
                "This API key has been revoked.",
                error_type="authentication_error",
                code="revoked_api_key",
            )
        return key_record

    session_token = extract_session_token(request)
    if session_token:
        user, _session = resolve_user_session(request, session_token)
        return _resolve_active_key_for_user(request, user)

    raise APIError(
        401,
        "Missing API key. Provide 'Authorization: Bearer kmz_live_...' or 'X-API-Key'.",
        error_type="authentication_error",
        code="missing_api_key",
    )


def require_admin(request: Request) -> None:
    """FastAPI dependency validating KOMZ_API_ADMIN_TOKEN with constant-time comparison."""
    configured_token: str = request.app.state.settings.admin_token
    if not configured_token:
        raise APIError(
            503,
            "Admin API is disabled because KOMZ_API_ADMIN_TOKEN is not configured.",
            error_type="server_error",
            code="admin_not_configured",
        )

    provided = _extract_bearer_token(request) or request.headers.get("x-admin-token")
    if not provided:
        raise APIError(
            401,
            "Missing admin credentials. Provide 'Authorization: Bearer <token>' "
            "or 'X-Admin-Token'.",
            error_type="authentication_error",
            code="missing_admin_token",
        )

    if not hmac.compare_digest(provided.strip().encode("utf-8"), configured_token.encode("utf-8")):
        raise APIError(
            403,
            "Invalid admin token.",
            error_type="authentication_error",
            code="invalid_admin_token",
        )


def require_study_admin(request: Request) -> None:
    """Validate researcher/admin access for /v1/admin/study/* endpoints.

    Accepts Authorization: Bearer <token> or X-Study-Token: <token>, matching either
    KOMZ_STUDY_ADMIN_TOKEN or KOMZ_API_ADMIN_TOKEN / KOMZ_ADMIN_TOKEN.
    """
    settings = request.app.state.settings
    valid_tokens = [tok for tok in (settings.study_admin_token, settings.admin_token) if tok]
    if not valid_tokens:
        raise APIError(
            503,
            (
                "Study admin API is disabled because neither KOMZ_STUDY_ADMIN_TOKEN "
                "nor KOMZ_API_ADMIN_TOKEN is configured."
            ),
            error_type="server_error",
            code="study_admin_not_configured",
        )

    provided = _extract_bearer_token(request) or request.headers.get("x-study-token")
    if not provided or not provided.strip():
        raise APIError(
            401,
            (
                "Missing study admin credentials. Provide 'Authorization: Bearer <token>' "
                "or 'X-Study-Token'."
            ),
            error_type="authentication_error",
            code="missing_study_admin_token",
        )

    candidate = provided.strip().encode("utf-8")
    if not any(hmac.compare_digest(candidate, tok.encode("utf-8")) for tok in valid_tokens):
        raise APIError(
            403,
            "Invalid study admin token.",
            error_type="authentication_error",
            code="invalid_study_admin_token",
        )
