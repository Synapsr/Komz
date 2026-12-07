"""Breton, Gwenedeg & Gallo <-> French translation endpoints (/v1/translate & public)."""

from __future__ import annotations

import time
from typing import Any

from fastapi import APIRouter, Depends, Request
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field, field_validator

from komz_api.auth import extract_client_ip, hash_ip, require_api_key
from komz_api.config import Settings
from komz_api.db import ApiKeyRecord, Repository
from komz_api.engines.router import InferenceRouter
from komz_api.engines.troer_engine import (
    SUPPORTED_TRANSLATION_LANGUAGES,
    normalize_translation_lang,
)
from komz_api.errors import APIError
from komz_api.models_registry import list_translation_models
from komz_api.quotas import enforce_public_translate_rate_limit, enforce_translation_rate_limit

router = APIRouter(prefix="/v1", tags=["Translation"])


class TranslateRequest(BaseModel):
    """Request payload for POST /v1/translate and POST /v1/public/translate."""

    text: str = Field(
        ...,
        description="Source text to translate (non-empty).",
    )
    source_lang: str = Field(
        default="br",
        description=(
            "Source language code: fr, br, br-oral, br-gwenedeg, or galo (alias: fr-gallo)."
        ),
    )
    target_lang: str = Field(
        default="fr",
        description=(
            "Target language code: fr, br, br-oral, br-gwenedeg, or galo (alias: fr-gallo)."
        ),
    )
    model: str = Field(
        default="troer-mini-v2",
        description="Troer model ID or alias (default: 'troer-mini-v2').",
    )
    glossary: str | None = Field(
        default=None,
        max_length=400,
        description=(
            "Optional inline glossary terms "
            "(e.g. 'logiciel libre=meziant frank | Quimper=Kemper')."
        ),
    )

    @field_validator("text", mode="before")
    @classmethod
    def _strip_text(cls, value: Any) -> Any:
        if isinstance(value, str):
            return value.strip()
        return value

    @field_validator("glossary", mode="before")
    @classmethod
    def _strip_glossary(cls, value: Any) -> Any:
        if isinstance(value, str):
            cleaned = value.strip()
            return cleaned or None
        return value


def _validate_translation_inputs(
    payload: TranslateRequest,
    *,
    max_chars: int,
) -> tuple[str, str, str]:
    """Validate text length and language codes, returning (clean_text, src_code, tgt_code)."""
    clean_text = payload.text.strip()
    if not clean_text:
        raise APIError(
            400,
            "Field 'text' must not be empty.",
            error_type="invalid_request_error",
            code="empty_text",
            param="text",
        )
    if len(clean_text) > max_chars:
        raise APIError(
            400,
            (
                f"Field 'text' exceeds maximum length of {max_chars} characters "
                f"(got {len(clean_text)})."
            ),
            error_type="invalid_request_error",
            code="text_too_long",
            param="text",
        )

    src_spec = normalize_translation_lang(payload.source_lang, param="source_lang")
    tgt_spec = normalize_translation_lang(payload.target_lang, param="target_lang")
    if src_spec.code == tgt_spec.code:
        raise APIError(
            400,
            (
                "'source_lang' and 'target_lang' must be different "
                f"(both resolved to '{src_spec.code}')."
            ),
            error_type="invalid_request_error",
            code="identical_languages",
            param="target_lang",
        )
    return clean_text, src_spec.code, tgt_spec.code


@router.post("/translate")
async def translate_authenticated(
    payload: TranslateRequest,
    request: Request,
    api_key: ApiKeyRecord = Depends(require_api_key),
) -> JSONResponse:
    """Translate between Breton (Peurunvan, Oral KLT, Gwenedeg), Gallo, and French."""
    settings: Settings = request.app.state.settings
    repo: Repository = request.app.state.repo
    inference_router: InferenceRouter = request.app.state.inference_router

    clean_text, src_code, tgt_code = _validate_translation_inputs(
        payload,
        max_chars=settings.translate_max_chars,
    )
    spec = inference_router.resolve_translation_model(payload.model)
    rate_headers = enforce_translation_rate_limit(repo, api_key)

    started = time.perf_counter()
    _, result = await inference_router.translate(
        clean_text,
        spec.id,
        source_lang=src_code,
        target_lang=tgt_code,
        glossary=payload.glossary,
    )
    latency_ms = max(1, int(round((time.perf_counter() - started) * 1000)))

    repo.record_usage_event(
        api_key_id=api_key.id,
        model_id=spec.id,
        endpoint="/v1/translate",
        audio_seconds=0.0,
        file_bytes=len(clean_text.encode("utf-8")),
        processing_ms=latency_ms,
        response_format="json",
        status_code=200,
    )

    headers = {
        **rate_headers,
        "X-Komz-Latency-Ms": str(latency_ms),
    }
    return JSONResponse(
        status_code=200,
        content={
            "text": result.text,
            "model": spec.id,
            "source_lang": result.source_lang,
            "target_lang": result.target_lang,
            "latency_ms": latency_ms,
            "usage": {
                "input_chars": result.input_chars,
                "output_chars": result.output_chars,
            },
        },
        headers=headers,
    )


@router.post("/public/translate")
async def translate_public(
    payload: TranslateRequest,
    request: Request,
) -> JSONResponse:
    """Public Breton/Gallo translation endpoint for komz.bzh (no API key, IP rate-limited)."""
    settings: Settings = request.app.state.settings
    repo: Repository = request.app.state.repo
    inference_router: InferenceRouter = request.app.state.inference_router

    clean_text, src_code, tgt_code = _validate_translation_inputs(
        payload,
        max_chars=settings.public_translate_max_chars,
    )
    spec = inference_router.resolve_translation_model(payload.model)

    client_ip = extract_client_ip(request, trust_proxy_headers=settings.trust_proxy_headers)
    ip_digest = hash_ip(client_ip)
    rate_headers = enforce_public_translate_rate_limit(
        repo,
        ip_hash=ip_digest,
        limit_per_min=settings.public_translate_rate_limit_per_min,
        limit_per_day=settings.public_translate_rate_limit_per_day,
    )

    started = time.perf_counter()
    _, result = await inference_router.translate(
        clean_text,
        spec.id,
        source_lang=src_code,
        target_lang=tgt_code,
        glossary=payload.glossary,
    )
    latency_ms = max(1, int(round((time.perf_counter() - started) * 1000)))

    headers = {
        **rate_headers,
        "X-Komz-Latency-Ms": str(latency_ms),
    }
    return JSONResponse(
        status_code=200,
        content={
            "text": result.text,
            "model": spec.id,
            "source_lang": result.source_lang,
            "target_lang": result.target_lang,
            "latency_ms": latency_ms,
            "usage": {
                "input_chars": result.input_chars,
                "output_chars": result.output_chars,
            },
        },
        headers=headers,
    )


@router.get("/public/translate/models")
def list_public_translation_models(request: Request) -> dict[str, Any]:
    """Return the Troer translation models with live CPU availability, benchmarks, and limits."""
    settings: Settings = request.app.state.settings
    models_payload: list[dict[str, Any]] = []
    for spec in list_translation_models(include_legacy=False):
        available = spec.status == "available"
        if available:
            reason = "En ligne sur CPU (100% MIT) — disponible immédiatement."
        else:
            reason = (
                "Nécessite un nœud GPU dédié (Cloud GPU bientôt disponible) — "
                "poids ouverts disponibles sur Hugging Face pour l'auto-hébergement."
            )
        models_payload.append(
            {
                "id": spec.id,
                "name": spec.name,
                "tier": spec.tier,
                "version": spec.version,
                "available": available,
                "status": spec.status,
                "license": spec.license,
                "parameters_m": spec.parameters_m,
                "size_mb": spec.size_mb,
                "priority_gpu": spec.priority_gpu,
                "huggingface_repo": spec.huggingface_repo,
                "huggingface_url": spec.huggingface_url,
                "languages": list(spec.languages),
                "benchmarks": dict(spec.benchmarks),
                "reason": reason,
            }
        )

    return {
        "object": "list",
        "default_model": "troer-mini-v2",
        "limits": {
            "public_max_chars": settings.public_translate_max_chars,
            "public_rate_limit_per_min": settings.public_translate_rate_limit_per_min,
            "public_rate_limit_per_day": settings.public_translate_rate_limit_per_day,
            "authenticated_max_chars": settings.translate_max_chars,
        },
        "languages": [lang.to_public_dict() for lang in SUPPORTED_TRANSLATION_LANGUAGES],
        "data": models_payload,
    }
