"""CPU/GPU Transformers M2M-100 inference engine for Synapsr/troer-mini-v2."""

from __future__ import annotations

import contextlib
import logging
import os
import re
import threading
from dataclasses import dataclass
from pathlib import Path
from typing import Any

from komz_api.config import Settings
from komz_api.engines.base import TranslationResult
from komz_api.errors import APIError
from komz_api.models_registry import ModelSpec

logger = logging.getLogger(__name__)


@dataclass(frozen=True)
class TranslationLanguageSpec:
    """Canonical language / dialect descriptor supported by Troer."""

    code: str
    label_fr: str
    label_br: str
    label_en: str
    control_tag: str
    m2m_lang: str
    aliases: tuple[str, ...] = ()

    def to_public_dict(self) -> dict[str, Any]:
        return {
            "code": self.code,
            "label_fr": self.label_fr,
            "label_br": self.label_br,
            "label_en": self.label_en,
            "aliases": list(self.aliases),
        }


SUPPORTED_TRANSLATION_LANGUAGES: tuple[TranslationLanguageSpec, ...] = (
    TranslationLanguageSpec(
        code="fr",
        label_fr="Français",
        label_br="Galleg",
        label_en="French",
        control_tag="[FR]",
        m2m_lang="fr",
        aliases=("french", "fra", "fr-fr"),
    ),
    TranslationLanguageSpec(
        code="br",
        label_fr="Breton (Peurunvan)",
        label_br="Brezhoneg (Peurunvan)",
        label_en="Breton (Peurunvan)",
        control_tag="[BR]",
        m2m_lang="br",
        aliases=("breton", "bre", "peurunvan", "br-peurunvan"),
    ),
    TranslationLanguageSpec(
        code="br-oral",
        label_fr="Breton oral (KLT)",
        label_br="Brezhoneg komzet (KLT)",
        label_en="Spoken Breton (KLT)",
        control_tag="[BR-ORAL]",
        m2m_lang="br",
        aliases=("oral", "klt", "br-klt", "breton-oral"),
    ),
    TranslationLanguageSpec(
        code="br-gwenedeg",
        label_fr="Vannetais (Gwenedeg)",
        label_br="Gwenedeg",
        label_en="Vannetais (Gwenedeg)",
        control_tag="[BR-GWEN]",
        m2m_lang="br",
        aliases=("gwenedeg", "vannetais", "br-gwen", "gwen"),
    ),
    TranslationLanguageSpec(
        code="galo",
        label_fr="Gallo",
        label_br="Gallaoueg",
        label_en="Gallo",
        control_tag="[GALO]",
        m2m_lang="br",
        aliases=("fr-gallo", "gallo", "gallaoueg"),
    ),
)

_LANGUAGES_BY_CODE: dict[str, TranslationLanguageSpec] = {
    lang.code: lang for lang in SUPPORTED_TRANSLATION_LANGUAGES
}
_LANGUAGE_ALIASES: dict[str, str] = {
    alias: lang.code for lang in SUPPORTED_TRANSLATION_LANGUAGES for alias in lang.aliases
}

_SENTENCE_SPLIT_RE = re.compile(r"(?<=[.!?…])\s+")
_MAX_CHUNK_CHARS = 450


def normalize_translation_lang(raw_lang: str, *, param: str) -> TranslationLanguageSpec:
    """Normalize a language code or alias (e.g. 'fr-gallo' -> 'galo') or raise APIError(400)."""
    normalized = raw_lang.strip().lower().replace("_", "-")
    canonical = _LANGUAGE_ALIASES.get(normalized, normalized)
    spec = _LANGUAGES_BY_CODE.get(canonical)
    if spec is None:
        supported = ", ".join(lang.code for lang in SUPPORTED_TRANSLATION_LANGUAGES)
        raise APIError(
            400,
            (
                f"Unsupported language '{raw_lang}' for '{param}'. "
                f"Supported codes: {supported} (alias 'fr-gallo' accepted for 'galo')."
            ),
            error_type="invalid_request_error",
            code="unsupported_language",
            param=param,
        )
    return spec


def _split_paragraph_chunks(paragraph: str, *, max_chars: int = _MAX_CHUNK_CHARS) -> list[str]:
    """Split a long paragraph into sentence-aligned chunks bounded by max_chars."""
    clean = paragraph.strip()
    if len(clean) <= max_chars:
        return [clean] if clean else []

    sentences = _SENTENCE_SPLIT_RE.split(clean)
    chunks: list[str] = []
    current = ""
    for sentence in sentences:
        part = sentence.strip()
        if not part:
            continue
        if len(part) > max_chars:
            if current:
                chunks.append(current)
                current = ""
            # Fall back to word-level splitting for very long unpunctuated spans.
            words = part.split()
            buf = ""
            for word in words:
                candidate = f"{buf} {word}".strip() if buf else word
                if len(candidate) > max_chars and buf:
                    chunks.append(buf)
                    buf = word
                else:
                    buf = candidate
            if buf:
                chunks.append(buf)
            continue

        candidate = f"{current} {part}".strip() if current else part
        if len(candidate) > max_chars and current:
            chunks.append(current)
            current = part
        else:
            current = candidate

    if current:
        chunks.append(current)
    return chunks


class TroerM2M100Engine:
    """Lazy-loaded, thread-safe CPU/GPU Transformers engine for Synapsr/troer-mini-v2.

    Uses M2M100ForConditionalGeneration in bfloat16 (974.9 MB weights, ~1.35 GB peak RSS,
    ~0.7-0.9 s/sentence on CPU) to preserve 100% BrezhBench v1 translation fidelity including
    dialect tags ([BR], [BR-ORAL], [BR-GWEN], [GALO], [FR]) and inline glossary conditioning.
    """

    engine_name = "m2m100"

    def __init__(self, settings: Settings) -> None:
        self._settings = settings
        self._load_lock = threading.Lock()
        self._infer_lock = threading.Lock()
        self._loaded: dict[str, tuple[Any, Any, str]] = {}

    def is_loaded(self, model_id: str = "troer-mini-v2") -> bool:
        return model_id in self._loaded

    def _get_or_load(self, model: ModelSpec) -> tuple[Any, Any, str]:
        cached = self._loaded.get(model.id)
        if cached is not None:
            return cached

        with self._load_lock:
            cached = self._loaded.get(model.id)
            if cached is not None:
                return cached

            repo_id = model.huggingface_repo
            if not repo_id:
                raise APIError(
                    500,
                    f"Model '{model.id}' has no Hugging Face repository configured.",
                    error_type="server_error",
                    code="model_misconfigured",
                )

            try:
                import torch  # type: ignore[import-not-found]
                from transformers import (  # type: ignore[import-not-found]
                    M2M100ForConditionalGeneration,
                    M2M100Tokenizer,
                )
            except ImportError as exc:
                raise APIError(
                    503,
                    (
                        f"Translation dependencies (torch, transformers, sentencepiece) are not "
                        f"installed in this environment to run '{model.id}'. Install the [troer] "
                        "extra or run with KOMZ_INFERENCE_BACKEND=mock for testing."
                    ),
                    error_type="server_error",
                    code="engine_unavailable",
                ) from exc

            hf_home = os.environ.get("HF_HOME", "").strip()
            cache_dir = (
                Path(hf_home) / "hub"
                if hf_home
                else self._settings.models_cache_dir / "hf" / "hub"
            )
            cache_dir.mkdir(parents=True, exist_ok=True)

            device = "cuda" if torch.cuda.is_available() else "cpu"
            if device == "cpu":
                with contextlib.suppress(Exception):
                    torch.set_num_threads(self._settings.troer_threads)

            dtype = (
                torch.bfloat16
                if self._settings.troer_dtype == "bfloat16"
                else torch.float32
            )

            logger.info(
                "Loading Troer M2M-100 model %s (%s) on device=%s dtype=%s cache=%s",
                model.id,
                repo_id,
                device,
                dtype,
                cache_dir,
            )
            tokenizer = M2M100Tokenizer.from_pretrained(repo_id, cache_dir=str(cache_dir))
            try:
                hf_model = M2M100ForConditionalGeneration.from_pretrained(
                    repo_id,
                    dtype=dtype,
                    cache_dir=str(cache_dir),
                )
            except TypeError:
                # Compatibility with transformers < 4.56 using torch_dtype.
                hf_model = M2M100ForConditionalGeneration.from_pretrained(
                    repo_id,
                    torch_dtype=dtype,
                    cache_dir=str(cache_dir),
                )
            hf_model.eval()
            if device != "cpu":
                hf_model.to(device)

            entry = (tokenizer, hf_model, device)
            self._loaded[model.id] = entry
            return entry

    def preload(self, model: ModelSpec) -> None:
        """Optionally warm up the model outside the request hot path."""
        self._get_or_load(model)

    def _translate_direct_chunk(
        self,
        chunk: str,
        *,
        tokenizer: Any,
        hf_model: Any,
        device: str,
        src_spec: TranslationLanguageSpec,
        tgt_spec: TranslationLanguageSpec,
        glossary: str | None,
    ) -> str:
        import torch  # type: ignore[import-not-found]

        # Official Synapsr/troer-mini-v2 prompt format:
        #   FR -> BR/ORAL/GWEN/GALO : src_lang="fr", "[TAG] text", forced_bos="br"
        #   BR/ORAL/GWEN/GALO -> FR : src_lang="br", "[FR] text",  forced_bos="fr"
        prompt = f"{tgt_spec.control_tag} {chunk}"
        if glossary and glossary.strip():
            prompt = f"{prompt} [gloss: {glossary.strip()}]"

        max_new_tokens = min(384, max(64, int(len(chunk) * 1.4) + 48))

        with self._infer_lock:
            tokenizer.src_lang = src_spec.m2m_lang
            encoded = tokenizer(prompt, return_tensors="pt", truncation=True, max_length=512)
            if device != "cpu":
                encoded = {k: v.to(device) for k, v in encoded.items()}
            forced_bos_id = tokenizer.get_lang_id(tgt_spec.m2m_lang)
            with torch.inference_mode():
                generated = hf_model.generate(
                    **encoded,
                    forced_bos_token_id=forced_bos_id,
                    num_beams=self._settings.troer_num_beams,
                    max_new_tokens=max_new_tokens,
                    max_length=None,
                )
            decoded = tokenizer.decode(generated[0], skip_special_tokens=True)

        return str(decoded).strip()

    def _translate_direct(
        self,
        text: str,
        *,
        tokenizer: Any,
        hf_model: Any,
        device: str,
        src_spec: TranslationLanguageSpec,
        tgt_spec: TranslationLanguageSpec,
        glossary: str | None,
    ) -> str:
        paragraphs = text.split("\n")
        translated_paragraphs: list[str] = []
        for para in paragraphs:
            if not para.strip():
                translated_paragraphs.append("")
                continue
            chunks = _split_paragraph_chunks(para)
            translated_chunks = [
                self._translate_direct_chunk(
                    chunk,
                    tokenizer=tokenizer,
                    hf_model=hf_model,
                    device=device,
                    src_spec=src_spec,
                    tgt_spec=tgt_spec,
                    glossary=glossary,
                )
                for chunk in chunks
            ]
            translated_paragraphs.append(" ".join(c for c in translated_chunks if c))
        return "\n".join(translated_paragraphs).strip()

    def translate(
        self,
        text: str,
        model: ModelSpec,
        *,
        source_lang: str,
        target_lang: str,
        glossary: str | None = None,
    ) -> TranslationResult:
        src_spec = normalize_translation_lang(source_lang, param="source_lang")
        tgt_spec = normalize_translation_lang(target_lang, param="target_lang")
        clean_text = text.strip()

        tokenizer, hf_model, device = self._get_or_load(model)

        if src_spec.code == "fr" or tgt_spec.code == "fr":
            output = self._translate_direct(
                clean_text,
                tokenizer=tokenizer,
                hf_model=hf_model,
                device=device,
                src_spec=src_spec,
                tgt_spec=tgt_spec,
                glossary=glossary,
            )
        else:
            # Pivot cleanly through French for variety-to-variety requests (e.g. br <-> galo).
            fr_spec = _LANGUAGES_BY_CODE["fr"]
            intermediate_fr = self._translate_direct(
                clean_text,
                tokenizer=tokenizer,
                hf_model=hf_model,
                device=device,
                src_spec=src_spec,
                tgt_spec=fr_spec,
                glossary=None,
            )
            output = self._translate_direct(
                intermediate_fr,
                tokenizer=tokenizer,
                hf_model=hf_model,
                device=device,
                src_spec=fr_spec,
                tgt_spec=tgt_spec,
                glossary=glossary,
            )

        return TranslationResult(
            text=output,
            model_id=model.id,
            source_lang=src_spec.code,
            target_lang=tgt_spec.code,
            input_chars=len(clean_text),
            output_chars=len(output),
        )
