"""Audio validation, 16 kHz mono WAV normalization, and duration extraction."""

from __future__ import annotations

import io
import math
import shutil
import struct
import subprocess
import tempfile
import wave
from dataclasses import dataclass
from pathlib import Path

from komz_api.errors import APIError

TARGET_SAMPLE_RATE = 16000
TARGET_CHANNELS = 1
TARGET_SAMPLE_WIDTH = 2  # 16-bit PCM

ALLOWED_EXTENSIONS: frozenset[str] = frozenset(
    {
        ".wav",
        ".mp3",
        ".m4a",
        ".mp4",
        ".mpeg",
        ".mpga",
        ".ogg",
        ".oga",
        ".opus",
        ".flac",
        ".webm",
    }
)

ALLOWED_CONTENT_TYPES: frozenset[str] = frozenset(
    {
        "audio/wav",
        "audio/x-wav",
        "audio/wave",
        "audio/vnd.wave",
        "audio/mpeg",
        "audio/mp3",
        "audio/mp4",
        "audio/m4a",
        "audio/x-m4a",
        "audio/ogg",
        "audio/opus",
        "audio/flac",
        "audio/x-flac",
        "audio/webm",
        "video/mp4",
        "video/webm",
        "application/octet-stream",
    }
)


@dataclass
class PreparedAudio:
    """Normalized 16 kHz mono 16-bit PCM WAV ready for ASR engines."""

    wav_path: Path
    duration_seconds: float
    sample_rate: int
    file_bytes: int
    original_filename: str
    _temp_dir: tempfile.TemporaryDirectory[str]

    def cleanup(self) -> None:
        self._temp_dir.cleanup()

    def __enter__(self) -> PreparedAudio:
        return self

    def __exit__(self, *_exc: object) -> None:
        self.cleanup()


def _validate_format(filename: str | None, content_type: str | None) -> str:
    safe_name = Path(filename or "audio.wav").name
    ext = Path(safe_name).suffix.lower()
    if ext and ext not in ALLOWED_EXTENSIONS:
        supported = ", ".join(sorted(ALLOWED_EXTENSIONS))
        raise APIError(
            400,
            f"Unsupported audio format '{ext}'. Supported extensions: {supported}.",
            error_type="invalid_request_error",
            code="unsupported_audio_format",
            param="file",
        )
    if content_type:
        base_ct = content_type.split(";", 1)[0].strip().lower()
        if base_ct and base_ct not in ALLOWED_CONTENT_TYPES and not ext:
            raise APIError(
                400,
                f"Unsupported audio content type '{base_ct}'.",
                error_type="invalid_request_error",
                code="unsupported_audio_format",
                param="file",
            )
    return safe_name


def _decode_pcm_samples_to_float(
    frames: bytes,
    *,
    sample_width: int,
    n_channels: int,
) -> list[float]:
    """Decode raw PCM frames (8/16/24/32-bit) into mono float samples in [-1.0, 1.0]."""
    frame_size = sample_width * n_channels
    if frame_size <= 0 or len(frames) % frame_size != 0:
        raise ValueError("Corrupt PCM frame buffer")

    n_frames = len(frames) // frame_size
    mono: list[float] = []

    if sample_width == 1:
        # 8-bit WAV PCM is unsigned [0, 255]
        for i in range(n_frames):
            base = i * n_channels
            total = 0.0
            for ch in range(n_channels):
                total += (frames[base + ch] - 128) / 128.0
            mono.append(total / n_channels)
    elif sample_width == 2:
        total_samples = n_frames * n_channels
        unpacked = struct.unpack(f"<{total_samples}h", frames)
        if n_channels == 1:
            mono = [s / 32768.0 for s in unpacked]
        else:
            for i in range(0, total_samples, n_channels):
                mono.append(sum(unpacked[i : i + n_channels]) / (n_channels * 32768.0))
    elif sample_width == 3:
        for i in range(n_frames):
            base = i * frame_size
            total = 0.0
            for ch in range(n_channels):
                offset = base + ch * 3
                val = int.from_bytes(frames[offset : offset + 3], "little", signed=True)
                total += val / 8388608.0
            mono.append(total / n_channels)
    elif sample_width == 4:
        total_samples = n_frames * n_channels
        unpacked = struct.unpack(f"<{total_samples}i", frames)
        if n_channels == 1:
            mono = [s / 2147483648.0 for s in unpacked]
        else:
            for i in range(0, total_samples, n_channels):
                mono.append(sum(unpacked[i : i + n_channels]) / (n_channels * 2147483648.0))
    else:
        raise ValueError(f"Unsupported WAV sample width: {sample_width} bytes")

    return mono


def _linear_resample(samples: list[float], src_rate: int, dst_rate: int) -> list[float]:
    if src_rate == dst_rate or not samples:
        return samples
    dst_len = max(1, int(round(len(samples) * dst_rate / src_rate)))
    if dst_len == 1:
        return [samples[0]]
    ratio = (len(samples) - 1) / (dst_len - 1)
    out: list[float] = []
    for i in range(dst_len):
        pos = i * ratio
        idx = int(math.floor(pos))
        frac = pos - idx
        if idx + 1 < len(samples):
            out.append(samples[idx] * (1.0 - frac) + samples[idx + 1] * frac)
        else:
            out.append(samples[idx])
    return out


def _write_pcm16_wav(path: Path, samples: list[float], sample_rate: int) -> None:
    clamped = [max(-32768, min(32767, int(round(s * 32767.0)))) for s in samples]
    raw = struct.pack(f"<{len(clamped)}h", *clamped)
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(TARGET_CHANNELS)
        wf.setsampwidth(TARGET_SAMPLE_WIDTH)
        wf.setframerate(sample_rate)
        wf.writeframes(raw)


def _try_prepare_wav_pure_python(raw_bytes: bytes, out_wav: Path) -> float | None:
    """Decode standard PCM WAV in pure Python without requiring ffmpeg.

    Returns exact duration in seconds, or None if the input is not a standard PCM WAV.
    """
    if len(raw_bytes) < 12 or raw_bytes[:4] != b"RIFF" or raw_bytes[8:12] != b"WAVE":
        return None
    try:
        with wave.open(io.BytesIO(raw_bytes), "rb") as wf:
            n_channels = wf.getnchannels()
            sample_width = wf.getsampwidth()
            sample_rate = wf.getframerate()
            n_frames = wf.getnframes()
            comp_type = wf.getcomptype()
            if comp_type != "NONE" or sample_rate <= 0 or n_channels <= 0:
                return None
            if n_frames <= 0:
                raise APIError(
                    400,
                    "Audio file contains zero frames.",
                    error_type="invalid_request_error",
                    code="empty_audio",
                    param="file",
                )
            frames = wf.readframes(n_frames)
    except APIError:
        raise
    except (wave.Error, EOFError, ValueError):
        return None

    duration = n_frames / float(sample_rate)
    if (
        n_channels == TARGET_CHANNELS
        and sample_width == TARGET_SAMPLE_WIDTH
        and sample_rate == TARGET_SAMPLE_RATE
    ):
        # Write a clean canonical WAV header + frames directly.
        with wave.open(str(out_wav), "wb") as out_wf:
            out_wf.setnchannels(TARGET_CHANNELS)
            out_wf.setsampwidth(TARGET_SAMPLE_WIDTH)
            out_wf.setframerate(TARGET_SAMPLE_RATE)
            out_wf.writeframes(frames)
        return duration

    mono = _decode_pcm_samples_to_float(
        frames,
        sample_width=sample_width,
        n_channels=n_channels,
    )
    resampled = _linear_resample(mono, sample_rate, TARGET_SAMPLE_RATE)
    _write_pcm16_wav(out_wav, resampled, TARGET_SAMPLE_RATE)
    return len(resampled) / float(TARGET_SAMPLE_RATE)


def _convert_with_ffmpeg(in_path: Path, out_wav: Path) -> float:
    ffmpeg_bin = shutil.which("ffmpeg")
    if not ffmpeg_bin:
        raise APIError(
            400,
            (
                "ffmpeg is not installed on this server to decode non-WAV audio formats. "
                "Upload a PCM WAV file or install ffmpeg."
            ),
            error_type="invalid_request_error",
            code="ffmpeg_unavailable",
            param="file",
        )

    proc = subprocess.run(
        [
            ffmpeg_bin,
            "-nostdin",
            "-hide_banner",
            "-loglevel",
            "error",
            "-y",
            "-i",
            str(in_path),
            "-vn",
            "-ac",
            str(TARGET_CHANNELS),
            "-ar",
            str(TARGET_SAMPLE_RATE),
            "-f",
            "wav",
            "-acodec",
            "pcm_s16le",
            str(out_wav),
        ],
        capture_output=True,
        text=True,
        timeout=120,
        check=False,
    )
    if proc.returncode != 0 or not out_wav.exists():
        detail = proc.stderr.strip().splitlines()[-1] if proc.stderr.strip() else "invalid audio"
        raise APIError(
            400,
            f"Could not decode audio file: {detail}",
            error_type="invalid_request_error",
            code="invalid_audio",
            param="file",
        )

    try:
        with wave.open(str(out_wav), "rb") as wf:
            n_frames = wf.getnframes()
            rate = wf.getframerate()
    except wave.Error as exc:
        raise APIError(
            400,
            f"Decoded WAV stream is invalid: {exc}",
            error_type="invalid_request_error",
            code="invalid_audio",
            param="file",
        ) from exc

    if n_frames <= 0 or rate <= 0:
        raise APIError(
            400,
            "Audio file contains no decodable audio samples.",
            error_type="invalid_request_error",
            code="empty_audio",
            param="file",
        )
    return n_frames / float(rate)


def prepare_audio(
    raw_bytes: bytes,
    *,
    filename: str | None,
    content_type: str | None,
    max_file_size_mb: int,
) -> PreparedAudio:
    """Validate an uploaded audio buffer and normalize it to 16 kHz mono 16-bit PCM WAV."""
    safe_name = _validate_format(filename, content_type)
    file_bytes = len(raw_bytes)
    if file_bytes == 0:
        raise APIError(
            400,
            "Uploaded audio file is empty.",
            error_type="invalid_request_error",
            code="empty_file",
            param="file",
        )

    max_bytes = max_file_size_mb * 1024 * 1024
    if file_bytes > max_bytes:
        raise APIError(
            413,
            f"Audio file exceeds the maximum allowed size of {max_file_size_mb} MB for your tier.",
            error_type="invalid_request_error",
            code="file_too_large",
            param="file",
        )

    temp_dir = tempfile.TemporaryDirectory(prefix="komz_audio_")
    try:
        tmp_root = Path(temp_dir.name)
        out_wav = tmp_root / "normalized_16k.wav"

        # Fast-path pure Python for PCM WAV (works even without ffmpeg in tests/CI).
        duration = _try_prepare_wav_pure_python(raw_bytes, out_wav)
        if duration is None:
            ext = Path(safe_name).suffix.lower() or ".bin"
            in_path = tmp_root / f"input{ext}"
            in_path.write_bytes(raw_bytes)
            duration = _convert_with_ffmpeg(in_path, out_wav)

        if duration <= 0.0:
            raise APIError(
                400,
                "Audio duration must be greater than zero seconds.",
                error_type="invalid_request_error",
                code="empty_audio",
                param="file",
            )

        return PreparedAudio(
            wav_path=out_wav,
            duration_seconds=round(duration, 4),
            sample_rate=TARGET_SAMPLE_RATE,
            file_bytes=file_bytes,
            original_filename=safe_name,
            _temp_dir=temp_dir,
        )
    except Exception:
        temp_dir.cleanup()
        raise


def read_wav_float32_samples(wav_path: Path) -> tuple[list[float], int]:
    """Read a 16-bit mono PCM WAV file into float samples normalized in [-1.0, 1.0]."""
    with wave.open(str(wav_path), "rb") as wf:
        sample_rate = wf.getframerate()
        n_channels = wf.getnchannels()
        sample_width = wf.getsampwidth()
        frames = wf.readframes(wf.getnframes())
    samples = _decode_pcm_samples_to_float(
        frames,
        sample_width=sample_width,
        n_channels=n_channels,
    )
    return samples, sample_rate
