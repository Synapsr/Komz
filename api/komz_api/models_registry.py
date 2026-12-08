"""Official Komz Cloud model registry and alias resolver."""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any, Literal

EngineKind = Literal[
    "faster_whisper",
    "sherpa_onnx",
    "qwen3_tts",
    "pocket_tts",
    "peft_llm",
    "madlad_t5",
    "m2m100",
]
CapabilityKind = Literal["asr", "tts", "translation"]
ModelStatus = Literal["available", "open_weights", "gpu_only", "coming_soon", "legacy"]


@dataclass(frozen=True)
class ModelSpec:
    """Metadata and runtime descriptor for a served or open-weights Komz / Troer model."""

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
    license: str | None = None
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
                "license": self.license,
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
        id="komz-max-v5",
        name="Komz Max v5",
        tier="max",
        version="5.0",
        capability="asr",
        status="available",
        engine="faster_whisper",
        owned_by="synapsr",
        created=1796726261,
        huggingface_repo="Synapsr/komz-max-v5",
        license="MIT",
        parameters_m=809,
        size_mb=819.1,
        languages=("br", "fr"),
        default_language="br",
        priority_gpu=True,
        speed_note="GPU FP16 65.8x RT / INT8 72.2x RT (beam=5, RTX 5080; CPU INT8 fallback)",
        benchmarks={
            "selaou_gold_wer_int8": 14.42,
            "selaou_gold_cer_int8": 7.72,
            "selaou_gold_wer_fp16": 14.11,
            "selaou_gold_cer_fp16": 7.54,
            "public_gold_wer_int8": 39.44,
            "public_gold_wer_fp16": 39.15,
            "cv22_wer_int8": 6.30,
            "cv22_wer_fp16": 6.58,
            "gwenedeg_wer_fp16": 12.50,
            "gwenedeg_cer_fp16": 4.42,
            "gwenedeg_wer_int8": 12.62,
            "radio_fr_wer_fp16": 11.28,
            "radio_fr_wer_int8": 11.47,
            "hallucination_loops": 0,
        },
        aliases=("komz-max", "komz-max-v4"),
        description=(
            "Flagship Breton & French speech-to-text model (Whisper Large-v3-Turbo CTranslate2, "
            "809M, MIT), fine-tuned from komz-max-v4. 14.11% Selaou Gold WER (FP16) / 14.42% "
            "(INT8), 12.50% WER on blind Gwenedeg with initial_prompt=\"Gwenedeg\", and 11.28% "
            "WER on French radio. Runs on GPU FP16/INT8 with automatic CPU INT8 fallback."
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
        license="CC-BY-4.0",
        parameters_m=115,
        size_mb=177.8,
        feature_dim=80,
        languages=("br",),
        default_language="br",
        priority_gpu=False,
        speed_note="CPU 125.5x RT (sherpa-onnx INT8)",
        benchmarks={
            "public_gold_wer": 44.48,
        },
        aliases=("komz-mini",),
        description=(
            "Ultra-fast Breton speech-to-text model (FastConformer 115M, 177.8 MB). "
            "125.5x real-time on CPU and 44.48% WER on Public Gold."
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
        license="CC-BY-4.0",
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
        id="komz-tts-max-v1",
        name="Komz-TTS Max v1",
        tier="max",
        version="1.0",
        capability="tts",
        status="open_weights",
        engine="qwen3_tts",
        owned_by="synapsr",
        created=1741500000,
        huggingface_repo="Synapsr/komz-tts-max-v1",
        license="Apache-2.0",
        parameters_m=1920,
        size_mb=4329.4,
        languages=("br", "fr"),
        default_language="br",
        priority_gpu=True,
        speed_note="24 kHz studio · 3 s voice cloning · 5 KLTG dialects",
        benchmarks={
            "composite_score": 86.3,
            "wer": 10.29,
            "cer": 3.85,
            "secs": 0.826,
            "dnsmos_ovrl": 3.35,
            "dnsmos_sig": 4.14,
            "sample_rate_hz": 24000,
            "dialects_kltg": 5,
        },
        aliases=("komz-tts-max", "komz-tts-v1", "komz-tts"),
        description=(
            "Flagship studio Breton text-to-speech model (Qwen3-TTS 1.92B, 24 kHz, Apache-2.0). "
            "Composite 86.3/100, WER 10.29% / CER 3.85%, SECS 0.826, DNSMOS 3.35 / 4.14, "
            "3 s voice cloning, FR->BR synthesis, and 5 KLTG dialects. Open-weights available on "
            "Hugging Face; Cloud inference on /v1/audio/speech is currently deploying."
        ),
    ),
    ModelSpec(
        id="komz-tts-mini-v1",
        name="Komz-TTS Mini v1",
        tier="mini",
        version="1.0",
        capability="tts",
        status="open_weights",
        engine="pocket_tts",
        owned_by="synapsr",
        created=1741500100,
        huggingface_repo="Synapsr/komz-tts-mini-v1",
        license="CC-BY-4.0",
        parameters_m=100,
        size_mb=418.0,
        languages=("br",),
        default_language="br",
        priority_gpu=False,
        speed_note="CPU 2.15x RT / GPU 96x RT",
        benchmarks={
            "composite_score": 81.8,
            "wer": 12.16,
            "cer": 5.49,
            "secs": 0.802,
            "dnsmos_ovrl": 3.27,
            "dnsmos_sig": 4.08,
            "cpu_rtf_multiplier": 2.15,
            "gpu_rtf_multiplier": 96.0,
        },
        aliases=("komz-tts-mini",),
        description=(
            "Real-time CPU Breton text-to-speech model (Kyutai Pocket TTS 100M, 418 MB, "
            "CC-BY-4.0). 2.15x real-time on CPU / 96x RT on GPU, Composite 81.8/100, WER 12.16% / "
            "CER 5.49%, SECS 0.802, DNSMOS 3.27 / 4.08. Open-weights available on Hugging Face; "
            "Cloud inference on /v1/audio/speech is currently deploying."
        ),
    ),
    ModelSpec(
        id="troer-max-v4",
        name="Troer Max v4",
        tier="max",
        version="4.0.0",
        capability="translation",
        status="gpu_only",
        engine="peft_llm",
        owned_by="synapsr",
        created=1742000000,
        huggingface_repo="Synapsr/troer-max-v4",
        license="Gemma",
        parameters_m=12000,
        size_mb=588.0,
        languages=("br", "fr", "gwenedeg", "gallo"),
        default_language="br",
        priority_gpu=True,
        speed_note="PEFT 12B · 588 MB · Cloud GPU coming soon",
        benchmarks={
            "brezhbench_chrf_pp": 63.73,
            "brezhbench_fast_chrf_pp": 62.26,
            "brezhbench_rank": 1,
            "breton_chrf_pp": 68.74,
            "opab_2026_breton_chrf_pp": 62.11,
            "google_translate_breton_chrf_pp": 57.30,
            "br_to_fr_chrf_pp": 72.4,
            "fr_to_br_chrf_pp": 67.1,
            "gallo_chrf_pp": 36.4,
            "vannetais_chrf_pp": 53.94,
            "symbolic_grammar_fidelity_pct": 99.52,
        },
        aliases=("troer-max",),
        description=(
            "Flagship Breton, Gwenedeg & Gallo <-> French translation model (PEFT 12B adapter on "
            "google/translategemma-12b-it, 588 MB). #1 on BrezhBench v1 (63.73 chrF++ Peak / "
            "62.26 Fast; 68.74 Breton 40, 72.4 BR->FR, 67.1 FR->BR, 36.4 Gallo, 53.94 Vannetais, "
            "99.52% grammatical fidelity). Open-weights on Hugging Face; requires a GPU node "
            "(Cloud GPU hosting coming soon)."
        ),
    ),
    ModelSpec(
        id="troer-pro-v1",
        name="Troer Pro v1",
        tier="pro",
        version="1.0.0",
        capability="translation",
        status="gpu_only",
        engine="madlad_t5",
        owned_by="synapsr",
        created=1742000100,
        huggingface_repo="Synapsr/troer-pro-v1",
        license="Apache-2.0",
        parameters_m=3000,
        size_mb=400.0,
        languages=("br", "fr", "gwenedeg", "gallo"),
        default_language="br",
        priority_gpu=True,
        speed_note="T5 3B · 400 MB · 100% Apache-2.0 · Cloud GPU coming soon",
        benchmarks={
            "brezhbench_chrf_pp": 49.30,
            "breton_chrf_pp": 51.69,
            "br_to_fr_chrf_pp": 46.1,
            "fr_to_br_chrf_pp": 54.1,
            "gallo_chrf_pp": 36.2,
            "mutations_chrf_pp": 75.01,
            "symbolic_grammar_fidelity_pct": 99.19,
        },
        aliases=("troer-pro",),
        description=(
            "100% Apache-2.0 Breton, Gwenedeg & Gallo <-> French translation model (T5 3B on "
            "google/madlad400-3b-mt, 400 MB adapter). 49.30 chrF++ global on BrezhBench v1 "
            "(51.69 Breton 40, 46.1 BR->FR, 54.1 FR->BR, 36.2 Gallo, 75.01 Mutations, 99.19% "
            "grammatical fidelity). Open-weights on Hugging Face; requires a GPU node "
            "(Cloud GPU hosting coming soon)."
        ),
    ),
    ModelSpec(
        id="troer-mini-v2",
        name="Troer Mini v2",
        tier="mini",
        version="2.0.1",
        capability="translation",
        status="available",
        engine="m2m100",
        owned_by="synapsr",
        created=1741600100,
        huggingface_repo="Synapsr/troer-mini-v2",
        license="MIT",
        parameters_m=484,
        size_mb=974.9,
        languages=("br", "fr", "gwenedeg", "gallo"),
        default_language="br",
        priority_gpu=False,
        speed_note="Live on CPU · 100% MIT",
        benchmarks={
            "brezhbench_chrf_pp": 48.44,
            "breton_chrf_pp": 52.46,
            "peurunvan_chrf_pp": 66.07,
            "br_to_fr_chrf_pp": 67.4,
            "fr_to_br_chrf_pp": 45.7,
            "gallo_chrf_pp": 26.5,
            "oral_radio_chrf_pp": 51.99,
            "symbolic_grammar_fidelity_pct": 95.95,
            "cpu_latency_s": 0.04,
        },
        aliases=("troer-mini",),
        description=(
            "Live CPU 100% MIT Breton, Gwenedeg & Gallo <-> French translation model (M2M-100 "
            "484M, 974.9 MB BF16). 48.44 chrF++ global on BrezhBench v1 (52.46 Breton 40, "
            "67.4 BR->FR, 45.7 FR->BR, 26.5 Gallo, 51.99 Oral Radio, 95.95% grammatical fidelity). "
            "Available live on POST /v1/translate and POST /v1/public/translate."
        ),
    ),
    ModelSpec(
        id="troer-max-v3",
        name="Troer Max v3 (Legacy)",
        tier="max",
        version="3.0",
        capability="translation",
        status="legacy",
        engine="peft_llm",
        owned_by="synapsr",
        created=1741600000,
        huggingface_repo="Synapsr/troer-max-v3",
        license="Gemma",
        parameters_m=12000,
        size_mb=588.0,
        languages=("br", "fr", "gallo"),
        default_language="br",
        priority_gpu=True,
        speed_note="Legacy PEFT 12B · superseded by troer-max-v4",
        benchmarks={
            "brezhbench_chrf_pp": 61.91,
            "breton_chrf_pp": 65.68,
            "opab_2026_breton_chrf_pp": 62.11,
            "google_translate_breton_chrf_pp": 57.30,
            "br_to_fr_chrf_pp": 71.4,
            "gallo_chrf_pp": 41.4,
            "symbolic_grammar_fidelity_pct": 99.16,
        },
        aliases=(),
        description=(
            "Legacy v3.0 Breton, Gwenedeg & Gallo <-> French translation model (PEFT 12B, 588 MB "
            "adapter, 61.91 chrF++ global / 65.68 Breton). Superseded by troer-max-v4."
        ),
    ),
)

MODELS_BY_ID: dict[str, ModelSpec] = {model.id: model for model in _MODELS}

MODEL_ALIASES: dict[str, str] = {
    alias: model.id for model in _MODELS for alias in model.aliases
}


def list_models() -> list[ModelSpec]:
    """Return all registered Komz Cloud models (available, open-weights, GPU-only, and legacy)."""
    return list(_MODELS)


def list_available_model_ids() -> list[str]:
    """Return canonical IDs of all models currently live on this API node."""
    return [m.id for m in _MODELS if m.status == "available"]


def list_available_asr_model_ids() -> list[str]:
    """Return canonical IDs of currently available ASR models."""
    return [m.id for m in _MODELS if m.capability == "asr" and m.status == "available"]


def list_available_translation_model_ids() -> list[str]:
    """Return canonical IDs of currently available translation models."""
    return [m.id for m in _MODELS if m.capability == "translation" and m.status == "available"]


def list_translation_models(*, include_legacy: bool = False) -> list[ModelSpec]:
    """Return Troer translation models (excluding legacy versions by default)."""
    return [
        m
        for m in _MODELS
        if m.capability == "translation" and (include_legacy or m.status != "legacy")
    ]


def resolve_model(model_id: str) -> ModelSpec | None:
    """Resolve a canonical model ID or alias (case-insensitive) to a ModelSpec."""
    normalized = model_id.strip().lower()
    canonical_id = MODEL_ALIASES.get(normalized, normalized)
    return MODELS_BY_ID.get(canonical_id)
