"""Model router and concurrency limiter for Komz Cloud ASR inference."""

from __future__ import annotations

import asyncio
from typing import Any

from komz_api.audio import PreparedAudio
from komz_api.config import Settings
from komz_api.engines.base import TranscriptionEngine, TranscriptionResult
from komz_api.engines.mock_engine import MockEngine
from komz_api.engines.sherpa_engine import SherpaOnnxEngine
from komz_api.engines.whisper_engine import FasterWhisperEngine
from komz_api.errors import APIError
from komz_api.models_registry import ModelSpec, resolve_model


class InferenceRouter:
    """Routes transcription requests to the appropriate engine under a concurrency semaphore."""

    def __init__(self, settings: Settings) -> None:
        self._settings = settings
        self._semaphore = asyncio.Semaphore(settings.max_concurrent_jobs)
        self._mock_engine = MockEngine()
        self._whisper_engine = FasterWhisperEngine(settings)
        self._sherpa_engine = SherpaOnnxEngine(settings)

    @property
    def backend_mode(self) -> str:
        return self._settings.inference_backend

    @property
    def max_concurrent_jobs(self) -> int:
        return self._settings.max_concurrent_jobs

    def resolve_asr_model(self, model_id: str) -> ModelSpec:
        """Resolve and validate a model ID for speech-to-text transcription."""
        spec = resolve_model(model_id)
        if spec is None:
            raise APIError(
                404,
                f"Model '{model_id}' does not exist. List available models via GET /v1/models.",
                error_type="invalid_request_error",
                code="model_not_found",
                param="model",
            )
        if spec.capability != "asr":
            raise APIError(
                400,
                (
                    f"Model '{spec.id}' has capability '{spec.capability}' and cannot be used "
                    "with /v1/audio/transcriptions."
                ),
                error_type="invalid_request_error",
                code="model_not_supported_for_transcription",
                param="model",
            )
        if spec.status != "available":
            raise APIError(
                501,
                f"Model '{spec.id}' is not yet available (status: {spec.status}).",
                error_type="not_implemented_error",
                code="model_not_available",
                param="model",
            )
        return spec

    def _select_engine(self, spec: ModelSpec) -> TranscriptionEngine:
        if self._settings.inference_backend == "mock":
            return self._mock_engine
        if spec.engine == "faster_whisper":
            return self._whisper_engine
        if spec.engine == "sherpa_onnx":
            return self._sherpa_engine
        raise APIError(
            501,
            f"No inference engine available for model '{spec.id}' (engine='{spec.engine}').",
            error_type="not_implemented_error",
            code="unsupported_engine",
        )

    async def transcribe(
        self,
        audio: PreparedAudio,
        model_id: str,
        *,
        language: str | None = None,
        prompt: str | None = None,
        temperature: float = 0.0,
    ) -> tuple[ModelSpec, TranscriptionResult]:
        spec = self.resolve_asr_model(model_id)
        engine = self._select_engine(spec)
        async with self._semaphore:
            result = await asyncio.to_thread(
                engine.transcribe,
                audio,
                spec,
                language=language,
                prompt=prompt,
                temperature=temperature,
            )
        return spec, result

    def status_summary(self) -> dict[str, Any]:
        return {
            "inference_backend": self._settings.inference_backend,
            "max_concurrent_jobs": self._settings.max_concurrent_jobs,
        }
