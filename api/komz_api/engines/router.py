"""Model router and concurrency limiter for Komz Cloud ASR inference."""

from __future__ import annotations

import asyncio
import logging
from typing import Any

from komz_api.audio import PreparedAudio
from komz_api.config import Settings
from komz_api.engines.base import (
    TranscriptionEngine,
    TranscriptionResult,
    TranslationEngine,
    TranslationResult,
)
from komz_api.engines.mock_engine import MockEngine
from komz_api.engines.sherpa_engine import SherpaOnnxEngine
from komz_api.engines.troer_engine import TroerM2M100Engine
from komz_api.engines.whisper_engine import FasterWhisperEngine
from komz_api.errors import APIError
from komz_api.gpu_worker_hub import GpuWorkerError, GpuWorkerHub
from komz_api.models_registry import ModelSpec, resolve_model

logger = logging.getLogger(__name__)


class InferenceRouter:
    """Routes transcription requests to the appropriate engine under a concurrency semaphore."""

    def __init__(
        self,
        settings: Settings,
        *,
        gpu_worker_hub: GpuWorkerHub | None = None,
    ) -> None:
        self._settings = settings
        self._semaphore = asyncio.Semaphore(settings.max_concurrent_jobs)
        self._gpu_worker_hub = gpu_worker_hub or GpuWorkerHub()
        self._mock_engine = MockEngine()
        self._whisper_engine = FasterWhisperEngine(settings)
        self._sherpa_engine = SherpaOnnxEngine(settings)
        self._troer_engine = TroerM2M100Engine(settings)
        self._local_cuda_gpu: bool | None = None

    @property
    def gpu_worker_hub(self) -> GpuWorkerHub:
        return self._gpu_worker_hub

    def has_local_cuda_gpu(self) -> bool:
        """Detect whether a local CUDA GPU is available for CTranslate2 inference."""
        if self._local_cuda_gpu is not None:
            return self._local_cuda_gpu
        cuda_ok = False
        try:
            import ctranslate2  # type: ignore[import-not-found]

            cuda_ok = int(ctranslate2.get_cuda_device_count()) > 0
        except Exception:
            cuda_ok = False
        self._local_cuda_gpu = cuda_ok
        return cuda_ok

    def is_gpu_ready(self) -> bool:
        """Return True if a remote GPU worker is connected or a local CUDA GPU is present."""
        return self._gpu_worker_hub.is_connected or self.has_local_cuda_gpu()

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

    def resolve_translation_model(self, model_id: str) -> ModelSpec:
        """Resolve and validate a model ID for text translation (never silently downgrades)."""
        spec = resolve_model(model_id)
        if spec is None:
            raise APIError(
                404,
                f"Model '{model_id}' does not exist. List available models via GET /v1/models.",
                error_type="invalid_request_error",
                code="model_not_found",
                param="model",
            )
        if spec.capability != "translation":
            raise APIError(
                400,
                (
                    f"Model '{spec.id}' has capability '{spec.capability}' and cannot be used "
                    "for translation. Use 'troer-mini-v2' on this CPU node."
                ),
                error_type="invalid_request_error",
                code="model_not_supported_for_translation",
                param="model",
            )
        if spec.status != "available":
            raise APIError(
                503,
                (
                    f"Model '{spec.id}' ({spec.name}) is not loaded on this CPU node "
                    f"(status: '{spec.status}') — it requires a dedicated GPU node or self-hosting "
                    f"({spec.huggingface_url}). Cloud GPU hosting is coming soon; use "
                    "'troer-mini-v2' for live CPU translation right now."
                ),
                error_type="service_unavailable_error",
                code="model_requires_gpu",
                param="model",
            )
        return spec

    def _select_translation_engine(self, spec: ModelSpec) -> TranslationEngine:
        if self._settings.inference_backend == "mock":
            return self._mock_engine
        if spec.engine == "m2m100":
            return self._troer_engine
        raise APIError(
            503,
            f"No translation engine available for model '{spec.id}' on this node.",
            error_type="service_unavailable_error",
            code="unsupported_engine",
        )

    async def translate(
        self,
        text: str,
        model_id: str,
        *,
        source_lang: str,
        target_lang: str,
        glossary: str | None = None,
    ) -> tuple[ModelSpec, TranslationResult]:
        spec = self.resolve_translation_model(model_id)
        engine = self._select_translation_engine(spec)
        async with self._semaphore:
            result = await asyncio.to_thread(
                engine.translate,
                text,
                spec,
                source_lang=source_lang,
                target_lang=target_lang,
                glossary=glossary,
            )
        return spec, result

    def preload_troer_if_enabled(self) -> None:
        """Warm up Troer Mini v2 at startup only when KOMZ_API_TROER_PRELOAD=true."""
        if not self._settings.troer_preload or self._settings.inference_backend == "mock":
            return
        spec = resolve_model("troer-mini-v2")
        if spec is not None:
            self._troer_engine.preload(spec)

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

        if self._gpu_worker_hub.is_connected and self._gpu_worker_hub.supports_model(spec.id):
            try:
                wav_bytes = await asyncio.to_thread(audio.wav_path.read_bytes)
                result = await self._gpu_worker_hub.transcribe(
                    wav_bytes,
                    model_id=spec.id,
                    language=language,
                    prompt=prompt,
                    temperature=temperature,
                )
                if result.duration_seconds <= 0.0:
                    result = result.model_copy(
                        update={"duration_seconds": round(audio.duration_seconds, 3)}
                    )
                return spec, result
            except GpuWorkerError as exc:
                logger.warning(
                    "GPU worker failed for model '%s' (%s); falling back to local engine.",
                    spec.id,
                    exc,
                )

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
            "troer_loaded": self._troer_engine.is_loaded("troer-mini-v2"),
        }
