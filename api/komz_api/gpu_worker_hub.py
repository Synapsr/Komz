"""WebSocket hub coordinating a persistent remote GPU worker for STT inference."""

from __future__ import annotations

import asyncio
import base64
import contextlib
import logging
import time
import uuid
from typing import Any

from fastapi import WebSocket

from komz_api.engines.base import TranscriptionResult, TranscriptionSegment
from komz_api.models_registry import resolve_model

logger = logging.getLogger(__name__)


class GpuWorkerError(RuntimeError):
    """Base error raised when remote GPU worker execution fails."""


class GpuWorkerUnavailableError(GpuWorkerError):
    """Raised when no GPU worker is connected or the requested model is unsupported."""


class GpuWorkerDisconnectedError(GpuWorkerError):
    """Raised when the GPU worker disconnects or encounters a transport failure."""


class GpuWorkerInferenceError(GpuWorkerError):
    """Raised when the GPU worker returns an explicit inference error payload."""


def _normalize_model_list(raw_models: Any) -> tuple[str, ...]:
    if not isinstance(raw_models, list):
        return ()
    seen: list[str] = []
    for item in raw_models:
        if not isinstance(item, str) or not item.strip():
            continue
        raw_id = item.strip()
        spec = resolve_model(raw_id)
        canonical = spec.id if spec is not None else raw_id.lower()
        if canonical not in seen:
            seen.append(canonical)
    return tuple(seen)


class GpuWorkerHub:
    """Tracks the active GPU worker WebSocket connection and dispatches transcription jobs."""

    def __init__(self, *, ping_interval_s: float = 15.0) -> None:
        self._ping_interval_s = max(1.0, float(ping_interval_s))
        self._ws: WebSocket | None = None
        self._ws_send_lock: asyncio.Lock | None = None
        self._host: str | None = None
        self._device: str | None = None
        self._models: tuple[str, ...] = ()
        self._connected_at: float | None = None
        self._last_pong_at: float | None = None
        self._pending: dict[str, asyncio.Future[dict[str, Any]]] = {}

    @property
    def ping_interval_s(self) -> float:
        return self._ping_interval_s

    @property
    def is_connected(self) -> bool:
        return self._ws is not None

    @property
    def host(self) -> str | None:
        return self._host if self._ws is not None else None

    @property
    def device(self) -> str | None:
        return self._device if self._ws is not None else None

    @property
    def models(self) -> tuple[str, ...]:
        return self._models if self._ws is not None else ()

    @property
    def backend_label(self) -> str:
        host = (self._host or "worker").strip() or "worker"
        return f"gpu:{host}"

    def supports_model(self, model_id: str) -> bool:
        if self._ws is None:
            return False
        spec = resolve_model(model_id)
        canonical = spec.id if spec is not None else model_id.strip().lower()
        return canonical in self._models

    def status_dict(self) -> dict[str, Any]:
        connected = self.is_connected
        return {
            "connected": connected,
            "host": self._host if connected else None,
            "device": self._device if connected else None,
            "models": list(self._models) if connected else [],
        }

    def _fail_all_pending(self, reason: str) -> None:
        pending_items = list(self._pending.items())
        self._pending.clear()
        for _req_id, fut in pending_items:
            if not fut.done():
                fut.set_exception(GpuWorkerDisconnectedError(reason))

    async def register_connection(
        self,
        ws: WebSocket,
        *,
        host: str,
        device: str | None,
        models: list[str],
    ) -> None:
        """Register a newly authenticated worker, cleanly replacing any previous connection."""
        previous_ws = self._ws
        if previous_ws is not None and previous_ws is not ws:
            logger.info(
                "Replacing existing GPU worker connection (previous host=%s, new host=%s)",
                self._host,
                host,
            )
            self._fail_all_pending("GPU worker reconnected and replaced previous session.")
            with contextlib.suppress(Exception):
                await previous_ws.close(code=1001, reason="Replaced by new GPU worker connection")

        self._ws = ws
        self._ws_send_lock = asyncio.Lock()
        self._host = host.strip() or "gpu-worker"
        self._device = device.strip() if isinstance(device, str) and device.strip() else None
        self._models = _normalize_model_list(models)
        now = time.monotonic()
        self._connected_at = now
        self._last_pong_at = now
        logger.info(
            "GPU worker registered (host=%s, device=%s, models=%s)",
            self._host,
            self._device,
            list(self._models),
        )

    async def unregister_connection(self, ws: WebSocket) -> None:
        """Clean up state if the disconnecting socket is still the active worker."""
        if self._ws is not ws:
            return
        old_host = self._host
        self._ws = None
        self._ws_send_lock = None
        self._host = None
        self._device = None
        self._models = ()
        self._connected_at = None
        self._last_pong_at = None
        self._fail_all_pending("GPU worker disconnected.")
        logger.warning("GPU worker disconnected (host=%s)", old_host)

    async def send_json(self, ws: WebSocket, payload: dict[str, Any]) -> None:
        """Send a JSON frame serialized through the active socket send lock."""
        lock = self._ws_send_lock if self._ws is ws else None
        if lock is not None:
            async with lock:
                await ws.send_json(payload)
        else:
            await ws.send_json(payload)

    async def handle_message(self, ws: WebSocket, payload: dict[str, Any]) -> None:
        """Handle an inbound JSON message from the connected GPU worker."""
        if self._ws is not ws or not isinstance(payload, dict):
            return
        msg_type = str(payload.get("type", "")).strip().lower()
        if msg_type == "ping":
            await self.send_json(ws, {"type": "pong"})
            return
        if msg_type == "pong":
            self._last_pong_at = time.monotonic()
            return
        if msg_type == "result":
            request_id = payload.get("request_id")
            if isinstance(request_id, str):
                fut = self._pending.pop(request_id, None)
                if fut is not None and not fut.done():
                    fut.set_result(payload)
            return
        logger.debug("Ignoring unknown GPU worker message type: %r", msg_type)

    async def transcribe(
        self,
        wav_bytes: bytes,
        *,
        model_id: str,
        language: str | None,
        prompt: str | None,
        temperature: float,
        timeout_s: float = 120.0,
    ) -> TranscriptionResult:
        """Dispatch a 16 kHz mono WAV buffer to the remote GPU worker and await its result."""
        ws = self._ws
        if ws is None or not self.supports_model(model_id):
            raise GpuWorkerUnavailableError(
                f"GPU worker unavailable or does not serve model '{model_id}'."
            )

        backend = self.backend_label
        request_id = uuid.uuid4().hex
        loop = asyncio.get_running_loop()
        fut: asyncio.Future[dict[str, Any]] = loop.create_future()
        self._pending[request_id] = fut

        message = {
            "type": "transcribe",
            "request_id": request_id,
            "model": model_id,
            "language": language,
            "prompt": prompt,
            "temperature": temperature,
            "wav_b64": base64.b64encode(wav_bytes).decode("ascii"),
        }

        try:
            try:
                await self.send_json(ws, message)
            except Exception as exc:
                raise GpuWorkerDisconnectedError(
                    f"Failed to send transcription job to GPU worker: {exc}"
                ) from exc

            try:
                response = await asyncio.wait_for(fut, timeout=timeout_s)
            except TimeoutError as exc:
                raise GpuWorkerDisconnectedError(
                    f"GPU worker timed out after {timeout_s:.1f}s for model '{model_id}'."
                ) from exc
        finally:
            self._pending.pop(request_id, None)

        if not response.get("ok"):
            err_msg = str(response.get("error") or "Unknown GPU worker error")
            raise GpuWorkerInferenceError(err_msg)

        raw_segments = response.get("segments") or []
        segments: list[TranscriptionSegment] = []
        if isinstance(raw_segments, list):
            for idx, seg in enumerate(raw_segments):
                if not isinstance(seg, dict):
                    continue
                segments.append(
                    TranscriptionSegment(
                        id=int(seg.get("id", idx)),
                        start=float(seg.get("start", 0.0)),
                        end=float(seg.get("end", 0.0)),
                        text=str(seg.get("text", "")),
                        avg_logprob=seg.get("avg_logprob"),
                        no_speech_prob=seg.get("no_speech_prob"),
                        temperature=seg.get("temperature"),
                    )
                )

        effective_lang = str(response.get("language") or language or "br").strip().lower()
        duration_seconds = float(response.get("duration_seconds") or 0.0)
        return TranscriptionResult(
            text=str(response.get("text") or ""),
            segments=segments,
            language=effective_lang,
            duration_seconds=round(duration_seconds, 3),
            model_id=model_id,
            backend=backend,
        )
