"""Public API access request intake endpoint (/v1/access-requests)."""

from __future__ import annotations

import re
from typing import Any, Literal

from fastapi import APIRouter, Request, status
from pydantic import BaseModel, Field, field_validator, model_validator

from komz_api.auth import extract_client_ip, hash_ip
from komz_api.db import Repository, TierKind
from komz_api.emails import EmailService
from komz_api.errors import APIError
from komz_api.models_registry import resolve_model
from komz_api.quotas import enforce_public_ip_rate_limit

router = APIRouter(prefix="/v1", tags=["Access Requests"])

_EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


class AccessRequestCreate(BaseModel):
    """Public request for a Komz Cloud API key (open source, non-commercial, or commercial)."""

    name: str = Field(..., min_length=2, max_length=120)
    email: str = Field(..., min_length=5, max_length=254)
    organization: str | None = Field(default=None, max_length=160)
    project_url: str | None = Field(default=None, max_length=500)
    usage_type: Literal["open_source", "non_commercial", "commercial"]
    models: list[str] = Field(
        default_factory=lambda: ["komz-max-v1", "komz-mini-v0.5"],
        min_length=1,
        max_length=12,
        description=(
            "Requested model IDs or aliases (STT: komz-max-v1, komz-pro-v0.5, komz-mini-v0.5; "
            "TTS: komz-tts-max-v1, komz-tts-mini-v1; "
            "Translation: troer-max-v4, troer-pro-v1, troer-mini-v2)."
        ),
    )
    expected_monthly_minutes: int | None = Field(default=None, ge=1, le=10_000_000)
    notes: str | None = Field(default=None, max_length=2000)

    @model_validator(mode="before")
    @classmethod
    def _normalize_legacy_aliases(cls, data: Any) -> Any:
        if not isinstance(data, dict):
            return data
        normalized = dict(data)
        if not normalized.get("usage_type") and normalized.get("profile"):
            raw_profile = str(normalized["profile"]).strip().lower().replace("-", "_")
            normalized["usage_type"] = raw_profile
        if not normalized.get("project_url") and normalized.get("projectUrl"):
            normalized["project_url"] = normalized["projectUrl"]
        if not normalized.get("notes") and normalized.get("message"):
            normalized["notes"] = normalized["message"]
        return normalized

    @field_validator("name", "organization", "project_url", "notes", mode="before")
    @classmethod
    def _strip_optional_text(cls, value: Any) -> Any:
        if isinstance(value, str):
            stripped = value.strip()
            return stripped or None
        return value

    @field_validator("email")
    @classmethod
    def _validate_email(cls, value: str) -> str:
        normalized = value.strip().lower()
        if not _EMAIL_RE.match(normalized):
            raise ValueError("Invalid email address format.")
        return normalized

    @field_validator("project_url")
    @classmethod
    def _validate_url(cls, value: str | None) -> str | None:
        if value is None:
            return None
        if not value.startswith(("https://", "http://")):
            raise ValueError("project_url must start with https:// or http://")
        return value


def suggested_tier_for_usage(usage_type: str) -> TierKind:
    return "commercial" if usage_type == "commercial" else "community_free"


@router.post("/access-requests", status_code=status.HTTP_201_CREATED)
def submit_access_request(
    payload: AccessRequestCreate,
    request: Request,
) -> dict[str, Any]:
    """Submit a public API access request (anti-spam rate-limited per IP)."""
    settings = request.app.state.settings
    repo: Repository = request.app.state.repo

    client_ip = extract_client_ip(request, trust_proxy_headers=settings.trust_proxy_headers)
    ip_digest = hash_ip(client_ip)
    enforce_public_ip_rate_limit(
        repo,
        ip_hash=ip_digest,
        limit_per_hour=settings.access_request_rate_limit_per_hour,
    )

    canonical_models: list[str] = []
    for raw_model in payload.models:
        spec = resolve_model(raw_model)
        if spec is None:
            raise APIError(
                400,
                f"Unknown model '{raw_model}' in access request.",
                error_type="invalid_request_error",
                code="unknown_model",
                param="models",
            )
        if spec.id not in canonical_models:
            canonical_models.append(spec.id)

    record = repo.create_access_request(
        name=payload.name,
        email=payload.email,
        organization=payload.organization,
        project_url=payload.project_url,
        usage_type=payload.usage_type,
        models=canonical_models,
        expected_monthly_minutes=payload.expected_monthly_minutes,
        notes=payload.notes,
        client_ip_hash=ip_digest,
    )

    email_service: EmailService = request.app.state.email_service
    requester_email_result = email_service.send_access_request_acknowledgement(record)
    admin_email_result = email_service.send_access_request_admin_notification(record)

    tier = suggested_tier_for_usage(record.usage_type)
    return {
        "id": record.id,
        "status": record.status,
        "suggested_tier": tier,
        "models": record.models,
        "created_at": record.created_at,
        "message": (
            "Access request received. Free open-source and non-commercial keys are reviewed "
            "promptly; commercial requests include custom quota onboarding."
        ),
        "notifications": {
            "requester_email_sent": requester_email_result.sent,
            "admin_email_sent": admin_email_result.sent,
        },
    }
