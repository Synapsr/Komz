"""Deterministic mock transcription engine for unit tests, CI, and smoke checks."""

from __future__ import annotations

from komz_api.audio import PreparedAudio
from komz_api.engines.base import TranscriptionResult, TranscriptionSegment, TranslationResult
from komz_api.models_registry import ModelSpec

_MOCK_TRANSCRIPTS: dict[str, str] = {
    "komz-max-v1": "Demat deoc'h, brav eo an amzer e Brest hiziv !",
    "komz-pro-v0.5": "Demat deoc'h, gellout a rit komz brezhoneg ha galleg gant Komz Pro v0.5.",
    "komz-mini-v0.5": "Demat deoc'h, komz a reomp brezhoneg gant Komz Mini.",
}


class MockEngine:
    """Fast, deterministic ASR engine preserving Breton UTF-8 orthography verbatim."""

    engine_name = "mock"

    def transcribe(
        self,
        audio: PreparedAudio,
        model: ModelSpec,
        *,
        language: str | None = None,
        prompt: str | None = None,
        temperature: float = 0.0,
    ) -> TranscriptionResult:
        text = _MOCK_TRANSCRIPTS.get(
            model.id,
            "Demat deoc'h, test treuzskrivañ brezhoneg.",
        )
        effective_lang = (language or model.default_language or "br").strip().lower()
        duration = round(audio.duration_seconds, 3)

        # Split into 2 deterministic segments for clips >= 2s to exercise SRT/VTT/verbose_json.
        if duration >= 2.0 and "," in text:
            first, rest = text.split(",", 1)
            mid = round(duration / 2.0, 3)
            segments = [
                TranscriptionSegment(
                    id=0,
                    start=0.0,
                    end=mid,
                    text=f"{first},",
                    avg_logprob=-0.08,
                    no_speech_prob=0.01,
                    temperature=temperature,
                ),
                TranscriptionSegment(
                    id=1,
                    start=mid,
                    end=duration,
                    text=rest.strip(),
                    avg_logprob=-0.09,
                    no_speech_prob=0.01,
                    temperature=temperature,
                ),
            ]
        else:
            segments = [
                TranscriptionSegment(
                    id=0,
                    start=0.0,
                    end=duration,
                    text=text,
                    avg_logprob=-0.08,
                    no_speech_prob=0.01,
                    temperature=temperature,
                )
            ]

        return TranscriptionResult(
            text=text,
            segments=segments,
            language=effective_lang,
            duration_seconds=duration,
            model_id=model.id,
        )

    def translate(
        self,
        text: str,
        model: ModelSpec,
        *,
        source_lang: str,
        target_lang: str,
        glossary: str | None = None,
    ) -> TranslationResult:
        """Deterministic translation output for CI and unit tests without loading model weights."""
        clean_text = text.strip()
        lower = clean_text.lower()

        if target_lang == "fr":
            if "demat" in lower:
                translated = "Bonjour à tous, voici les nouvelles du jour en Bretagne."
            elif "laoskit" in lower:
                translated = "Monsieur, laissez-moi vous parler."
            elif "emmanchements" in lower:
                translated = "Oh, quel bazar !"
            else:
                translated = f"[FR] {clean_text}"
        elif target_lang == "br":
            if "bonjour" in lower:
                translated = "Demat deoc'h holl, setu keloù an deiz e Breizh."
            elif "quimper" in lower or "kemper" in lower:
                translated = "Mont a ran da Gemper warc'hoazh."
            else:
                translated = f"Troidigezh e brezhoneg : {clean_text}"
        elif target_lang == "br-oral":
            translated = f"E brezhoneg komzet : {clean_text}"
        elif target_lang == "br-gwenedeg":
            translated = f"E gwenedeg : {clean_text}"
        elif target_lang == "galo":
            translated = f"En galo : {clean_text}"
        else:
            translated = clean_text

        if glossary and glossary.strip():
            translated = f"{translated}"

        return TranslationResult(
            text=translated,
            model_id=model.id,
            source_lang=source_lang,
            target_lang=target_lang,
            input_chars=len(clean_text),
            output_chars=len(translated),
        )
