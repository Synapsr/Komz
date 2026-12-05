"""API key generation, SHA-256 hashing, and FastAPI authentication dependencies."""

from __future__ import annotations

import hashlib
import hmac
import secrets

from fastapi import Request

from komz_api.db import ApiKeyRecord, Repository
from komz_api.errors import APIError

KEY_PREFIX_TAG = "kmz_live_"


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


def hash_api_key(raw_key: str) -> str:
    """Compute the SHA-256 hex digest of an API key."""
    return hashlib.sha256(raw_key.encode("utf-8")).hexdigest()


def hash_ip(ip_address: str) -> str:
    """Hash a client IP address with SHA-256 for privacy-preserving rate limits."""
    return hashlib.sha256(ip_address.strip().encode("utf-8")).hexdigest()[:32]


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
    if bearer:
        return bearer
    x_api_key = request.headers.get("x-api-key")
    if x_api_key and x_api_key.strip():
        return x_api_key.strip()
    return None


def require_api_key(request: Request) -> ApiKeyRecord:
    """FastAPI dependency validating a user API key against SHA-256 hashes in DB."""
    raw_key = extract_api_key(request)
    if not raw_key:
        raise APIError(
            401,
            "Missing API key. Provide 'Authorization: Bearer kmz_live_...' or 'X-API-Key'.",
            error_type="authentication_error",
            code="missing_api_key",
        )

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
