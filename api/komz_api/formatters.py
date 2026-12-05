"""OpenAI Audio API response formatters: json, verbose_json, text, srt, vtt."""

from __future__ import annotations

from typing import Any

from fastapi.responses import JSONResponse, PlainTextResponse, Response

from komz_api.engines.base import TranscriptionResult, TranscriptionSegment
from komz_api.errors import APIError

SUPPORTED_RESPONSE_FORMATS: frozenset[str] = frozenset(
    {"json", "verbose_json", "text", "srt", "vtt"}
)


def _format_timestamp(seconds: float, *, decimal_sep: str) -> str:
    total_ms = max(0, int(round(seconds * 1000)))
    hours, rem = divmod(total_ms, 3_600_000)
    minutes, rem = divmod(rem, 60_000)
    secs, ms = divmod(rem, 1000)
    return f"{hours:02d}:{minutes:02d}:{secs:02d}{decimal_sep}{ms:03d}"


def _effective_segments(result: TranscriptionResult) -> list[TranscriptionSegment]:
    if result.segments:
        return result.segments
    if not result.text:
        return []
    return [
        TranscriptionSegment(
            id=0,
            start=0.0,
            end=max(0.0, result.duration_seconds),
            text=result.text,
        )
    ]


def format_srt(result: TranscriptionResult) -> str:
    """Render transcription segments as SubRip (.srt) subtitles."""
    blocks: list[str] = []
    for index, seg in enumerate(_effective_segments(result), start=1):
        start = _format_timestamp(seg.start, decimal_sep=",")
        end = _format_timestamp(seg.end, decimal_sep=",")
        blocks.append(f"{index}\n{start} --> {end}\n{seg.text}")
    return ("\n\n".join(blocks) + "\n") if blocks else ""


def format_vtt(result: TranscriptionResult) -> str:
    """Render transcription segments as WebVTT (.vtt) captions."""
    blocks: list[str] = ["WEBVTT"]
    for seg in _effective_segments(result):
        start = _format_timestamp(seg.start, decimal_sep=".")
        end = _format_timestamp(seg.end, decimal_sep=".")
        blocks.append(f"{start} --> {end}\n{seg.text}")
    return "\n\n".join(blocks) + "\n"


def format_verbose_json(result: TranscriptionResult) -> dict[str, Any]:
    """Render transcription result matching OpenAI verbose_json schema."""
    segments_payload = [
        {
            "id": seg.id,
            "seek": 0,
            "start": seg.start,
            "end": seg.end,
            "text": seg.text,
            "tokens": [],
            "temperature": seg.temperature if seg.temperature is not None else 0.0,
            "avg_logprob": seg.avg_logprob if seg.avg_logprob is not None else 0.0,
            "compression_ratio": 1.0,
            "no_speech_prob": seg.no_speech_prob if seg.no_speech_prob is not None else 0.0,
        }
        for seg in _effective_segments(result)
    ]
    return {
        "task": "transcribe",
        "language": result.language,
        "duration": round(result.duration_seconds, 3),
        "text": result.text,
        "segments": segments_payload,
    }


def build_transcription_response(
    result: TranscriptionResult,
    *,
    response_format: str,
    headers: dict[str, str] | None = None,
) -> Response:
    """Build the FastAPI Response for a requested OpenAI response_format."""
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

    if fmt == "json":
        return JSONResponse(content={"text": result.text}, headers=headers)
    if fmt == "verbose_json":
        return JSONResponse(content=format_verbose_json(result), headers=headers)
    if fmt == "text":
        return PlainTextResponse(content=result.text, headers=headers)
    if fmt == "srt":
        return PlainTextResponse(
            content=format_srt(result),
            media_type="text/plain; charset=utf-8",
            headers=headers,
        )
    return Response(
        content=format_vtt(result),
        media_type="text/vtt; charset=utf-8",
        headers=headers,
    )
