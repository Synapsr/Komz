"""Base protocol and result models for Komz ASR inference engines."""

from __future__ import annotations

from typing import Protocol

from pydantic import BaseModel, Field

from komz_api.audio import PreparedAudio
from komz_api.models_registry import ModelSpec


class TranscriptionSegment(BaseModel):
    """Single time-aligned transcript segment."""

    id: int
    start: float
    end: float
    text: str
    avg_logprob: float | None = None
    no_speech_prob: float | None = None
    temperature: float | None = None


class TranscriptionResult(BaseModel):
    """Verbatim ASR output returned by any Komz inference engine."""

    text: str
    segments: list[TranscriptionSegment] = Field(default_factory=list)
    language: str
    duration_seconds: float
    model_id: str
    backend: str = "local"


class TranscriptionEngine(Protocol):
    """Contract implemented by Whisper, Sherpa-ONNX, and Mock inference engines."""

    engine_name: str

    def transcribe(
        self,
        audio: PreparedAudio,
        model: ModelSpec,
        *,
        language: str | None = None,
        prompt: str | None = None,
        temperature: float = 0.0,
    ) -> TranscriptionResult: ...


class TranslationResult(BaseModel):
    """Translation output returned by any Troer inference engine."""

    text: str
    model_id: str
    source_lang: str
    target_lang: str
    input_chars: int
    output_chars: int


class TranslationEngine(Protocol):
    """Contract implemented by Troer M2M-100 and Mock translation engines."""

    engine_name: str

    def translate(
        self,
        text: str,
        model: ModelSpec,
        *,
        source_lang: str,
        target_lang: str,
        glossary: str | None = None,
    ) -> TranslationResult: ...
