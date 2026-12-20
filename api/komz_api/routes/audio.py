"""OpenAI-compatible /v1/audio/transcriptions and roadmap /v1/audio/speech endpoints."""

from __future__ import annotations

import time
from typing import Literal

from fastapi import APIRouter, Depends, File, Form, Request, UploadFile
from fastapi.responses import JSONResponse, Response
from pydantic import BaseModel, Field

from komz_api.audio import prepare_audio
from komz_api.auth import extract_client_ip, hash_ip, require_api_key
from komz_api.config import Settings
from komz_api.db import ApiKeyRecord, Repository
from komz_api.engines.router import InferenceRouter
from komz_api.errors import APIError, format_error_payload
from komz_api.formatters import SUPPORTED_RESPONSE_FORMATS, build_transcription_response
from komz_api.models_registry import list_available_asr_model_ids, resolve_model
from komz_api.quotas import (
    enforce_audio_duration_quota,
    enforce_public_transcribe_rate_limit,
    enforce_transcription_preflight,
)

router = APIRouter(prefix="/v1", tags=["Audio"])

PUBLIC_TRANSCRIBE_LANGUAGES: frozenset[str] = frozenset({"br", "fr"})


class SpeechSynthesisRequest(BaseModel):
    """OpenAI Audio Speech contract for Komz-TTS v1 (Max & Mini)."""

    model: str = Field(
        default="komz-tts-max-v1",
        description=(
            "Target TTS model ID or alias ('komz-tts-max-v1', 'komz-tts-mini-v1', "
            "or legacy alias 'komz-tts-v1' / 'komz-tts')."
        ),
    )
    input: str = Field(
        ...,
        min_length=1,
        max_length=4096,
        description="Text to synthesize into Breton speech.",
    )
    voice: str = Field(
        default="breizh-default",
        description="Voice identifier for upcoming Breton TTS voices.",
    )
    response_format: Literal["mp3", "opus", "aac", "flac", "wav", "pcm"] = Field(
        default="mp3",
        description="Desired output audio encoding.",
    )
    speed: float = Field(
        default=1.0,
        ge=0.25,
        le=4.0,
        description="Speech speed multiplier between 0.25 and 4.0.",
    )


@router.post("/audio/transcriptions")
async def create_transcription(
    request: Request,
    file: UploadFile = File(..., description="Audio file to transcribe (wav, mp3, ogg, m4a, etc.)"),
    model: str = Form(
        ...,
        description="Model ID or alias (e.g. komz-max-v1.1, komz-pro-v1, komz-mini-v1).",
    ),
    language: str | None = Form(
        default=None,
        description="Optional ISO-639-1 language code (default: 'br' for Breton).",
    ),
    prompt: str | None = Form(
        default=None,
        description="Optional conditioning prompt (used by Whisper-based models).",
    ),
    response_format: str = Form(
        default="json",
        description="Output format: json, verbose_json, text, srt, or vtt.",
    ),
    temperature: float = Form(
        default=0.0,
        ge=0.0,
        le=1.0,
        description="Sampling temperature between 0.0 and 1.0.",
    ),
    api_key: ApiKeyRecord = Depends(require_api_key),
) -> Response:
    """Transcribe audio into verbatim Breton or multilingual text (OpenAI Audio API compatible)."""
    fmt = response_format.strip().lower()
    if fmt not in SUPPORTED_RESPONSE_FORMATS:
        supported = ", ".join(sorted(SUPPORTED_RESPONSE_FORMATS))
        raise APIError(
            400,
            f"Unsupported response_format '{response_format}'. Supported values: {supported}.",
            error_type="invalid_request_error",
            code="invalid_response_format",
            param="response_format",
        )

    inference_router: InferenceRouter = request.app.state.inference_router
    spec = inference_router.resolve_asr_model(model)

    repo: Repository = request.app.state.repo
    quota_snapshot = enforce_transcription_preflight(repo, api_key)

    max_bytes = api_key.max_file_size_mb * 1024 * 1024
    raw_bytes = await file.read(max_bytes + 1)
    if len(raw_bytes) > max_bytes:
        raise APIError(
            413,
            (
                f"Audio file exceeds the maximum allowed size of "
                f"{api_key.max_file_size_mb} MB for tier '{api_key.tier}'."
            ),
            error_type="invalid_request_error",
            code="file_too_large",
            param="file",
        )

    started = time.perf_counter()
    with prepare_audio(
        raw_bytes,
        filename=file.filename,
        content_type=file.content_type,
        max_file_size_mb=api_key.max_file_size_mb,
    ) as prepared:
        updated_quota = enforce_audio_duration_quota(
            api_key,
            quota_snapshot,
            prepared.duration_seconds,
        )
        _, result = await inference_router.transcribe(
            prepared,
            spec.id,
            language=language,
            prompt=prompt,
            temperature=temperature,
        )
        elapsed_ms = int(round((time.perf_counter() - started) * 1000))
        repo.record_usage_event(
            api_key_id=api_key.id,
            model_id=spec.id,
            endpoint="/v1/audio/transcriptions",
            audio_seconds=prepared.duration_seconds,
            file_bytes=prepared.file_bytes,
            processing_ms=elapsed_ms,
            response_format=fmt,
            status_code=200,
        )

    return build_transcription_response(
        result,
        response_format=fmt,
        headers={
            **updated_quota.to_headers(),
            "X-Komz-Inference-Backend": result.backend,
        },
    )


@router.post("/audio/speech")
async def create_speech(
    payload: SpeechSynthesisRequest,
    _api_key: ApiKeyRecord = Depends(require_api_key),
) -> JSONResponse:
    """Breton Text-to-Speech endpoint (returns clean 501 while Cloud TTS hosting deploys)."""
    spec = resolve_model(payload.model)
    if spec is None:
        raise APIError(
            404,
            (
                f"TTS model '{payload.model}' not found. "
                "Supported TTS models are 'komz-tts-max-v1' and 'komz-tts-mini-v1'."
            ),
            error_type="invalid_request_error",
            code="model_not_found",
            param="model",
        )
    if spec.capability != "tts":
        raise APIError(
            400,
            (
                f"Model '{spec.id}' has capability '{spec.capability}' and does not support "
                "/v1/audio/speech. Use 'komz-tts-max-v1' or 'komz-tts-mini-v1' for Breton "
                "text-to-speech."
            ),
            error_type="invalid_request_error",
            code="model_not_supported_for_speech",
            param="model",
        )

    return JSONResponse(
        status_code=501,
        content={
            **format_error_payload(
                (
                    f"Komz Breton Text-to-Speech ('{spec.id}') open weights are available on "
                    f"Hugging Face ({spec.huggingface_url}), while hosted Cloud inference is "
                    "currently deploying. This endpoint exposes the stable OpenAI-compatible "
                    "contract ahead of Cloud launch — follow updates at https://komz.bzh."
                ),
                error_type="not_implemented_error",
                code="tts_coming_soon",
                param="model",
            ),
            "model": spec.id,
            "status": spec.status,
            "huggingface_url": spec.huggingface_url,
            "roadmap": {
                "capability": "tts",
                "languages": list(spec.languages),
                "requested_voice": payload.voice,
                "requested_format": payload.response_format,
            },
        },
    )


_PUBLIC_MODEL_COPY: dict[str, dict[str, str]] = {
    "max": {
        "label": "Komz Max",
        "short_description_fr": "Le plus précis · Breton & Français",
        "short_description_en": "Most accurate · Breton & French",
    },
    "pro": {
        "label": "Komz Pro",
        "short_description_fr": "Équilibré · Breton & Français",
        "short_description_en": "Balanced · Breton & French",
    },
    "mini": {
        "label": "Komz Mini",
        "short_description_fr": "Rapide · Breton uniquement",
        "short_description_en": "Fast · Breton only",
    },
}


def _select_default_public_asr_model(inference_router: InferenceRouter) -> str:
    """Choose the best available ASR model for the public komz.bzh transcription endpoint."""
    available_ids = list_available_asr_model_ids()
    if "komz-max-v1.1" in available_ids:
        return inference_router.resolve_asr_model("komz-max-v1.1").id
    if available_ids:
        return inference_router.resolve_asr_model(available_ids[0]).id
    raise APIError(
        503,
        "No speech-to-text model is currently available on this server.",
        error_type="service_unavailable_error",
        code="no_asr_model_available",
    )


@router.get("/public/transcribe/models")
def list_public_transcription_models(request: Request) -> JSONResponse:
    """List speech-to-text models selectable on the public komz.bzh tester."""
    inference_router: InferenceRouter = request.app.state.inference_router
    default_model = _select_default_public_asr_model(inference_router)

    models_payload: list[dict[str, object]] = []
    for model_id in list_available_asr_model_ids():
        spec = resolve_model(model_id)
        if spec is None:
            continue
        copy = _PUBLIC_MODEL_COPY.get(
            spec.tier,
            {
                "label": spec.name,
                "short_description_fr": spec.name,
                "short_description_en": spec.name,
            },
        )
        models_payload.append(
            {
                "id": spec.id,
                "label": copy["label"],
                "short_description_fr": copy["short_description_fr"],
                "short_description_en": copy["short_description_en"],
                "tier": spec.tier,
                "languages": list(spec.languages),
                "default_language": spec.default_language,
            }
        )

    return JSONResponse(
        status_code=200,
        content={
            "default_model": default_model,
            "gpu_ready": inference_router.is_gpu_ready(),
            "models": models_payload,
        },
    )


@router.post("/public/transcribe")
async def create_public_transcription(
    request: Request,
    file: UploadFile = File(
        ...,
        description="Audio file to transcribe (wav, mp3, m4a, ogg, webm, flac).",
    ),
    language: str = Form(
        default="br",
        description="Target language code ('br' for Breton or 'fr' for French).",
    ),
    model: str | None = Form(
        default=None,
        description="Optional ASR model ID or alias (defaults to 'komz-max-v1.1').",
    ),
) -> JSONResponse:
    """Public Breton/French speech-to-text endpoint for komz.bzh (no API key, IP rate-limited)."""
    lang = language.strip().lower()
    if lang not in PUBLIC_TRANSCRIBE_LANGUAGES:
        raise APIError(
            400,
            "Unsupported language. Allowed values for public transcription are 'br' and 'fr'.",
            error_type="invalid_request_error",
            code="unsupported_language",
            param="language",
        )

    settings: Settings = request.app.state.settings
    repo: Repository = request.app.state.repo
    inference_router: InferenceRouter = request.app.state.inference_router

    if model and model.strip():
        spec = inference_router.resolve_asr_model(model.strip())
    else:
        spec = inference_router.resolve_asr_model(
            _select_default_public_asr_model(inference_router)
        )

    if lang not in spec.languages:
        allowed = ", ".join(f"'{code}'" for code in spec.languages)
        raise APIError(
            400,
            (
                f"Model '{spec.id}' only supports languages: {allowed}. "
                f"Language '{lang}' is not supported by this model."
            ),
            error_type="invalid_request_error",
            code="unsupported_language_for_model",
            param="language",
        )

    client_ip = extract_client_ip(request, trust_proxy_headers=settings.trust_proxy_headers)
    ip_digest = hash_ip(client_ip)
    rate_headers = enforce_public_transcribe_rate_limit(
        repo,
        ip_hash=ip_digest,
        limit_per_min=settings.public_transcribe_rate_limit_per_min,
        limit_per_day=settings.public_transcribe_rate_limit_per_day,
    )

    max_mb = settings.public_transcribe_max_file_size_mb
    max_bytes = max_mb * 1024 * 1024
    raw_bytes = await file.read(max_bytes + 1)
    if len(raw_bytes) > max_bytes:
        raise APIError(
            413,
            f"Audio file exceeds the maximum allowed size of {max_mb} MB.",
            error_type="invalid_request_error",
            code="file_too_large",
            param="file",
        )

    started = time.perf_counter()
    with prepare_audio(
        raw_bytes,
        filename=file.filename,
        content_type=file.content_type,
        max_file_size_mb=max_mb,
    ) as prepared:
        max_duration = settings.public_transcribe_max_duration_seconds
        if prepared.duration_seconds > max_duration:
            raise APIError(
                400,
                (
                    f"Audio duration ({prepared.duration_seconds:.1f}s) exceeds the maximum "
                    f"allowed duration of {max_duration}s."
                ),
                error_type="invalid_request_error",
                code="audio_too_long",
                param="file",
            )
        _, result = await inference_router.transcribe(
            prepared,
            spec.id,
            language=lang,
        )
        duration_seconds = round(prepared.duration_seconds, 2)

    latency_ms = max(1, int(round((time.perf_counter() - started) * 1000)))
    headers = {
        **rate_headers,
        "X-Komz-Latency-Ms": str(latency_ms),
        "X-Komz-Inference-Backend": result.backend,
    }
    return JSONResponse(
        status_code=200,
        content={
            "text": result.text,
            "model": spec.id,
            "language": lang,
            "duration_seconds": duration_seconds,
            "latency_ms": latency_ms,
        },
        headers=headers,
    )
