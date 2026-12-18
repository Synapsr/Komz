"""sherpa-onnx inference engine for Komz Mini v4 and Komz Pro v4 (NeMo Transducer)."""

from __future__ import annotations

import logging
import threading
import urllib.request
from pathlib import Path
from typing import Any

from komz_api.audio import PreparedAudio, read_wav_float32_samples
from komz_api.config import Settings
from komz_api.engines.base import TranscriptionResult, TranscriptionSegment
from komz_api.errors import APIError
from komz_api.models_registry import ModelSpec

logger = logging.getLogger(__name__)

# Standard sherpa-onnx transducer filenames (Komz Pro v4 packages hybrid QInt8
# encoder + FP32 decoder/joiner under these exact filenames for drop-in loading).
SHERPA_MODEL_FILES: tuple[str, ...] = (
    "encoder.int8.onnx",
    "decoder.int8.onnx",
    "joiner.int8.onnx",
    "tokens.txt",
)

# Chunk long recordings into 25-second windows to bound peak CPU RAM usage.
MAX_CHUNK_SECONDS = 25.0


def _ensure_sherpa_model_files(model: ModelSpec, cache_dir: Path) -> Path:
    """Download ONNX transducer files from Hugging Face into KOMZ_MODELS_CACHE_DIR if missing."""
    repo_id = model.huggingface_repo
    if not repo_id:
        raise APIError(
            500,
            f"Model '{model.id}' has no Hugging Face repository configured.",
            error_type="server_error",
            code="model_misconfigured",
        )

    model_dir = cache_dir / model.id
    model_dir.mkdir(parents=True, exist_ok=True)

    missing = [name for name in SHERPA_MODEL_FILES if not (model_dir / name).exists()]
    if not missing:
        return model_dir

    try:
        from huggingface_hub import hf_hub_download  # type: ignore[import-not-found]
    except ImportError:
        hf_hub_download = None

    for filename in missing:
        target = model_dir / filename
        if hf_hub_download is not None:
            logger.info("Downloading %s/%s via huggingface_hub", repo_id, filename)
            hf_hub_download(
                repo_id=repo_id,
                filename=filename,
                local_dir=str(model_dir),
            )
        else:
            url = f"https://huggingface.co/{repo_id}/resolve/main/{filename}"
            logger.info("Downloading %s", url)
            tmp_target = model_dir / f".{filename}.part"
            try:
                urllib.request.urlretrieve(url, str(tmp_target))
                tmp_target.replace(target)
            except Exception as exc:
                tmp_target.unlink(missing_ok=True)
                raise APIError(
                    503,
                    f"Failed to download model artifact '{filename}' for '{model.id}': {exc}",
                    error_type="server_error",
                    code="model_download_failed",
                ) from exc

    return model_dir


def _load_float32_audio(wav_path: Path) -> tuple[Any, int]:
    """Read normalized 16 kHz mono WAV as a float32 sequence/ndarray."""
    try:
        import numpy as np  # type: ignore[import-not-found]
        import soundfile as sf  # type: ignore[import-not-found]

        samples, sample_rate = sf.read(str(wav_path), dtype="float32", always_2d=False)
        if getattr(samples, "ndim", 1) > 1:
            samples = np.mean(samples, axis=1, dtype=np.float32)
        return np.ascontiguousarray(samples, dtype=np.float32), int(sample_rate)
    except ImportError:
        samples_list, sample_rate = read_wav_float32_samples(wav_path)
        return samples_list, sample_rate


class SherpaOnnxEngine:
    """Lazy-loaded sherpa-onnx OfflineRecognizer for Komz Mini v4 & Komz Pro v4."""

    engine_name = "sherpa_onnx"

    def __init__(self, settings: Settings) -> None:
        self._settings = settings
        self._lock = threading.Lock()
        self._recognizers: dict[str, Any] = {}

    def preload(self, model: ModelSpec) -> None:
        """Eagerly download and load a sherpa-onnx recognizer into memory."""
        self._get_or_load_recognizer(model)

    def is_loaded(self, model_id: str) -> bool:
        with self._lock:
            return model_id in self._recognizers

    def _get_or_load_recognizer(self, model: ModelSpec) -> Any:
        with self._lock:
            cached = self._recognizers.get(model.id)
            if cached is not None:
                return cached

            try:
                import sherpa_onnx  # type: ignore[import-not-found]
            except ImportError as exc:
                raise APIError(
                    503,
                    (
                        f"sherpa-onnx is not installed in this environment to run "
                        f"'{model.id}'. Install the [sherpa] extra or run with "
                        "KOMZ_INFERENCE_BACKEND=mock for testing."
                    ),
                    error_type="server_error",
                    code="engine_unavailable",
                ) from exc

            model_dir = _ensure_sherpa_model_files(model, self._settings.models_cache_dir)
            feature_dim = model.feature_dim or 80

            logger.info(
                "Loading sherpa-onnx model %s from %s (feature_dim=%d, threads=%d)",
                model.id,
                model_dir,
                feature_dim,
                self._settings.sherpa_threads,
            )
            recognizer = sherpa_onnx.OfflineRecognizer.from_transducer(
                encoder=str(model_dir / "encoder.int8.onnx"),
                decoder=str(model_dir / "decoder.int8.onnx"),
                joiner=str(model_dir / "joiner.int8.onnx"),
                tokens=str(model_dir / "tokens.txt"),
                num_threads=self._settings.sherpa_threads,
                sample_rate=16000,
                feature_dim=feature_dim,
                decoding_method="greedy_search",
                model_type="nemo_transducer",
            )
            self._recognizers[model.id] = recognizer
            return recognizer

    def transcribe(
        self,
        audio: PreparedAudio,
        model: ModelSpec,
        *,
        language: str | None = None,
        prompt: str | None = None,
        temperature: float = 0.0,
    ) -> TranscriptionResult:
        recognizer = self._get_or_load_recognizer(model)
        samples, sample_rate = _load_float32_audio(audio.wav_path)
        total_samples = len(samples)
        chunk_samples = int(MAX_CHUNK_SECONDS * sample_rate)

        segments: list[TranscriptionSegment] = []
        text_parts: list[str] = []

        offset = 0
        seg_id = 0
        while offset < total_samples:
            end_offset = min(total_samples, offset + chunk_samples)
            chunk = samples[offset:end_offset]

            stream = recognizer.create_stream()
            stream.accept_waveform(sample_rate, chunk)
            recognizer.decode_stream(stream)
            # Preserve verbatim UTF-8 Breton text (c'h, ñ, ù, ê, é, è, à, punctuation).
            chunk_text = stream.result.text.strip()
            if chunk_text:
                text_parts.append(chunk_text)
                segments.append(
                    TranscriptionSegment(
                        id=seg_id,
                        start=round(offset / float(sample_rate), 3),
                        end=round(end_offset / float(sample_rate), 3),
                        text=chunk_text,
                        temperature=temperature,
                    )
                )
                seg_id += 1
            offset = end_offset

        effective_lang = (language or model.default_language or "br").strip().lower()
        return TranscriptionResult(
            text=" ".join(text_parts),
            segments=segments,
            language=effective_lang,
            duration_seconds=round(audio.duration_seconds, 3),
            model_id=model.id,
        )
