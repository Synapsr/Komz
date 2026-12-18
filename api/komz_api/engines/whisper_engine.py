"""faster-whisper inference engine for Komz Max v5 (GPU FP16/INT8 + CPU INT8 fallback)."""

from __future__ import annotations

import logging
import threading
from pathlib import Path
from typing import Any

from komz_api.audio import PreparedAudio
from komz_api.config import Settings
from komz_api.engines.base import TranscriptionResult, TranscriptionSegment
from komz_api.errors import APIError
from komz_api.models_registry import ModelSpec

logger = logging.getLogger(__name__)


def _detect_device_and_compute(settings: Settings) -> tuple[str, str]:
    """Auto-detect CUDA GPU vs CPU and select the optimal CTranslate2 compute_type."""
    device = settings.whisper_device
    compute_type = settings.whisper_compute_type

    if device == "auto":
        cuda_available = False
        try:
            import ctranslate2  # type: ignore[import-not-found]

            cuda_available = ctranslate2.get_cuda_device_count() > 0
        except Exception:
            cuda_available = False
        device = "cuda" if cuda_available else "cpu"

    if compute_type == "auto":
        compute_type = "float16" if device == "cuda" else "int8"

    return device, compute_type


def _resolve_whisper_model_source(
    model: ModelSpec,
    *,
    compute_type: str,
    cache_dir: Path,
) -> str:
    """Resolve local cache or Hugging Face repo for CTranslate2 Whisper checkpoints.

    Synapsr/komz-max-v5 publishes FP16 files at repo root and pre-quantized INT8 files
    under `int8/`. When running INT8, downloading `int8/*` avoids fetching the 1.62 GB FP16
    weights while keeping full fallback to the root repo.
    """
    repo_id = model.huggingface_repo
    if not repo_id:
        raise APIError(
            500,
            f"Model '{model.id}' has no Hugging Face repository configured.",
            error_type="server_error",
            code="model_misconfigured",
        )

    cache_dir.mkdir(parents=True, exist_ok=True)
    if compute_type == "int8":
        int8_local = cache_dir / model.id / "int8"
        if (int8_local / "model.bin").exists() and (int8_local / "config.json").exists():
            return str(int8_local)
        try:
            from huggingface_hub import snapshot_download  # type: ignore[import-not-found]

            downloaded = Path(
                snapshot_download(
                    repo_id=repo_id,
                    allow_patterns=["int8/*"],
                    local_dir=str(cache_dir / model.id),
                )
            )
            candidate = downloaded / "int8"
            if (candidate / "model.bin").exists():
                return str(candidate)
        except Exception as exc:
            logger.warning(
                "Could not fetch int8/ subdir for %s (%s); falling back to repo root.",
                repo_id,
                exc,
            )

    return repo_id


class FasterWhisperEngine:
    """Lazy-loaded faster-whisper engine with GPU FP16/INT8 and CPU INT8 fallback."""

    engine_name = "faster_whisper"

    def __init__(self, settings: Settings) -> None:
        self._settings = settings
        self._lock = threading.Lock()
        self._models: dict[str, Any] = {}

    def preload(self, model: ModelSpec) -> None:
        """Eagerly download and load a Whisper model into memory/VRAM."""
        self._get_or_load_model(model)

    def is_loaded(self, model_id: str) -> bool:
        with self._lock:
            return model_id in self._models

    def _get_or_load_model(self, model: ModelSpec) -> Any:
        with self._lock:
            cached = self._models.get(model.id)
            if cached is not None:
                return cached

            try:
                from faster_whisper import WhisperModel  # type: ignore[import-not-found]
            except ImportError as exc:
                raise APIError(
                    503,
                    (
                        f"faster-whisper is not installed in this environment to run "
                        f"'{model.id}'. Install the [whisper] extra or run with "
                        "KOMZ_INFERENCE_BACKEND=mock for testing."
                    ),
                    error_type="server_error",
                    code="engine_unavailable",
                ) from exc

            device, compute_type = _detect_device_and_compute(self._settings)
            source = _resolve_whisper_model_source(
                model,
                compute_type=compute_type,
                cache_dir=self._settings.models_cache_dir,
            )
            logger.info(
                "Loading faster-whisper model %s from %s (device=%s, compute_type=%s)",
                model.id,
                source,
                device,
                compute_type,
            )
            whisper_model = WhisperModel(
                source,
                device=device,
                compute_type=compute_type,
                download_root=str(self._settings.models_cache_dir),
            )
            self._models[model.id] = whisper_model
            return whisper_model

    def transcribe(
        self,
        audio: PreparedAudio,
        model: ModelSpec,
        *,
        language: str | None = None,
        prompt: str | None = None,
        temperature: float = 0.0,
    ) -> TranscriptionResult:
        whisper_model = self._get_or_load_model(model)
        effective_lang = (language or model.default_language or "br").strip().lower()

        raw_segments, info = whisper_model.transcribe(
            str(audio.wav_path),
            language=effective_lang,
            initial_prompt=prompt or None,
            temperature=temperature,
            vad_filter=True,
            condition_on_previous_text=False,
        )

        segments: list[TranscriptionSegment] = []
        text_parts: list[str] = []
        for idx, seg in enumerate(raw_segments):
            # Preserve verbatim UTF-8 Breton text (c'h, ñ, ù, ê, é, è, à, punctuation).
            seg_text = seg.text.strip()
            if not seg_text:
                continue
            text_parts.append(seg_text)
            segments.append(
                TranscriptionSegment(
                    id=idx,
                    start=round(float(seg.start), 3),
                    end=round(float(seg.end), 3),
                    text=seg_text,
                    avg_logprob=getattr(seg, "avg_logprob", None),
                    no_speech_prob=getattr(seg, "no_speech_prob", None),
                    temperature=temperature,
                )
            )

        detected_lang = getattr(info, "language", None) or effective_lang
        return TranscriptionResult(
            text=" ".join(text_parts),
            segments=segments,
            language=str(detected_lang),
            duration_seconds=round(audio.duration_seconds, 3),
            model_id=model.id,
        )
