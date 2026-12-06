"""Official Komz Cloud model registry and alias resolver."""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any, Literal

EngineKind = Literal["faster_whisper", "sherpa_onnx", "tts_roadmap"]
CapabilityKind = Literal["asr", "tts"]
ModelStatus = Literal["available", "coming_soon"]


@dataclass(frozen=True)
class ModelSpec:
    """Metadata and runtime descriptor for a served or roadmap Komz model."""

    id: str
    name: str
    tier: str
    version: str
    capability: CapabilityKind
    status: ModelStatus
    engine: EngineKind
    owned_by: str
    created: int
    description: str
    huggingface_repo: str | None = None
    parameters_m: int | None = None
    size_mb: float | None = None
    feature_dim: int | None = None
    languages: tuple[str, ...] = ("br",)
    default_language: str = "br"
    priority_gpu: bool = False
    speed_note: str | None = None
    benchmarks: dict[str, Any] = field(default_factory=dict)
    aliases: tuple[str, ...] = ()

    @property
    def huggingface_url(self) -> str | None:
        if not self.huggingface_repo:
            return None
        return f"https://huggingface.co/{self.huggingface_repo}"

    def to_openai_dict(self) -> dict[str, Any]:
        """Serialize as an OpenAI-compatible Model object with Komz metadata."""
        return {
            "id": self.id,
            "object": "model",
            "created": self.created,
            "owned_by": self.owned_by,
            "komz": {
                "name": self.name,
                "tier": self.tier,
                "version": self.version,
                "capability": self.capability,
                "status": self.status,
                "engine": self.engine,
                "huggingface_repo": self.huggingface_repo,
                "huggingface_url": self.huggingface_url,
                "parameters_m": self.parameters_m,
                "size_mb": self.size_mb,
                "feature_dim": self.feature_dim,
                "languages": list(self.languages),
                "default_language": self.default_language,
                "priority_gpu": self.priority_gpu,
                "speed_note": self.speed_note,
                "benchmarks": dict(self.benchmarks),
                "aliases": list(self.aliases),
                "description": self.description,
            },
        }


_MODELS: tuple[ModelSpec, ...] = (
    ModelSpec(
        id="komz-max-v4",
        name="Komz Max v4",
        tier="max",
        version="4.0",
        capability="asr",
        status="available",
        engine="faster_whisper",
        owned_by="synapsr",
        created=1741000000,
        huggingface_repo="Synapsr/komz-max-v4",
        parameters_m=809,
        size_mb=819.1,
        languages=("br", "fr"),
        default_language="br",
        priority_gpu=True,
        speed_note="GPU FP16 66.2x RT / INT8 50.2x RT (CPU INT8 fallback)",
        benchmarks={
            "selaou_gold_wer_int8": 14.48,
            "selaou_gold_wer_fp16": 14.46,
            "cv22_wer_int8": 4.91,
            "public_gold_wer_int8": 45.53,
        },
        aliases=("komz-max",),
        description=(
            "Flagship Breton speech-to-text model (Whisper Large-v3-Turbo CTranslate2, 809M). "
            "14.48% Selaou WER and 4.91% Common Voice 22 WER. Runs on GPU FP16/INT8 with "
            "automatic CPU INT8 fallback."
        ),
    ),
    ModelSpec(
        id="komz-mini-v4",
        name="Komz Mini v4",
        tier="mini",
        version="4.0",
        capability="asr",
        status="available",
        engine="sherpa_onnx",
        owned_by="synapsr",
        created=1740800000,
        huggingface_repo="Synapsr/komz-mini-v4",
        parameters_m=115,
        size_mb=177.8,
        feature_dim=80,
        languages=("br",),
        default_language="br",
        priority_gpu=False,
        speed_note="CPU 125.5x RT (sherpa-onnx INT8)",
        benchmarks={
            "public_gold_wer": 44.48,
            "public_gold_rank": 1,
        },
        aliases=("komz-mini",),
        description=(
            "Ultra-fast Breton speech-to-text model (FastConformer 115M, 177.8 MB). "
            "125.5x real-time on CPU and #1 on Public Gold (44.48% WER)."
        ),
    ),
    ModelSpec(
        id="komz-pro-v4",
        name="Komz Pro v4",
        tier="pro",
        version="4.0",
        capability="asr",
        status="available",
        engine="sherpa_onnx",
        owned_by="synapsr",
        created=1741100000,
        huggingface_repo="Synapsr/komz-pro-v4",
        parameters_m=627,
        size_mb=922.7,
        feature_dim=128,
        languages=("br", "fr"),
        default_language="br",
        priority_gpu=False,
        speed_note="CPU 49.0x RT (sherpa-onnx INT8) / GPU 610.2x RT (BF16)",
        benchmarks={
            "selaou_gold_wer_int8": 18.15,
            "selaou_gold_cer_int8": 9.47,
            "selaou_gold_wer_bf16": 17.82,
            "selaou_gold_cer_bf16": 9.22,
            "public_gold_wer_int8": 46.25,
            "public_gold_cer_int8": 24.36,
            "public_gold_wer_bf16": 45.49,
            "public_gold_cer_bf16": 23.79,
            "cv22_wer_int8": 20.25,
            "cv22_cer_int8": 8.50,
            "cv22_wer_bf16": 19.67,
            "cv22_cer_bf16": 8.13,
            "radio_fr_wer": 10.71,
            "hallucination_loops": 0,
        },
        aliases=("komz-pro", "komz-pro-v3"),
        description=(
            "High-accuracy Breton & French speech-to-text model (Parakeet-TDT 627M, 922.7 MB, "
            "dedicated Peurunvan Breton + French 2,048-token BPE). #1 non-Whisper Breton model "
            "(18.15% Selaou WER / 9.47% CER INT8, 0 hallucination loops), 49.0x real-time on CPU "
            "and 610.2x real-time on GPU (BF16)."
        ),
    ),
    ModelSpec(
        id="komz-tts-v1",
        name="Komz TTS v1",
        tier="tts",
        version="1.0",
        capability="tts",
        status="coming_soon",
        engine="tts_roadmap",
        owned_by="synapsr",
        created=1741200000,
        huggingface_repo=None,
        parameters_m=None,
        size_mb=None,
        languages=("br",),
        default_language="br",
        priority_gpu=True,
        speed_note="Roadmap — Breton neural TTS",
        benchmarks={},
        aliases=("komz-tts",),
        description=(
            "Upcoming Breton neural text-to-speech model (ElevenLabs-style expressive Breton "
            "voices). Exposed now so integrations can prepare against /v1/audio/speech."
        ),
    ),
)

MODELS_BY_ID: dict[str, ModelSpec] = {model.id: model for model in _MODELS}

MODEL_ALIASES: dict[str, str] = {
    alias: model.id for model in _MODELS for alias in model.aliases
}


def list_models() -> list[ModelSpec]:
    """Return all registered Komz Cloud models (available and roadmap)."""
    return list(_MODELS)


def list_available_asr_model_ids() -> list[str]:
    """Return canonical IDs of currently available ASR models."""
    return [m.id for m in _MODELS if m.capability == "asr" and m.status == "available"]


def resolve_model(model_id: str) -> ModelSpec | None:
    """Resolve a canonical model ID or alias (case-insensitive) to a ModelSpec."""
    normalized = model_id.strip().lower()
    canonical_id = MODEL_ALIASES.get(normalized, normalized)
    return MODELS_BY_ID.get(canonical_id)
