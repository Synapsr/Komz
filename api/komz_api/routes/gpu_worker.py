"""Internal WebSocket route for persistent remote GPU workers."""

from __future__ import annotations

import asyncio
import contextlib
import hmac
import logging

from fastapi import APIRouter, WebSocket, WebSocketDisconnect

from komz_api.config import Settings
from komz_api.gpu_worker_hub import GpuWorkerHub

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/v1/internal", tags=["Internal GPU Worker"])

_REGISTER_TIMEOUT_SECONDS = 15.0


def _extract_worker_token(websocket: WebSocket) -> str | None:
    auth_header = websocket.headers.get("authorization")
    if auth_header:
        parts = auth_header.strip().split(None, 1)
        if len(parts) == 2 and parts[0].lower() == "bearer" and parts[1].strip():
            return parts[1].strip()
    header_token = websocket.headers.get("x-gpu-worker-token")
    if header_token and header_token.strip():
        return header_token.strip()
    return None


def _is_valid_worker_token(provided: str | None, settings: Settings) -> bool:
    expected = (settings.gpu_worker_token or "").strip() or settings.admin_token.strip()
    if not expected or not provided:
        return False
    return hmac.compare_digest(provided.encode("utf-8"), expected.encode("utf-8"))


async def _heartbeat_loop(websocket: WebSocket, hub: GpuWorkerHub) -> None:
    """Periodically send JSON ping frames so NATs and reverse proxies keep the socket alive."""
    while True:
        await asyncio.sleep(hub.ping_interval_s)
        await hub.send_json(websocket, {"type": "ping"})


@router.websocket("/gpu-worker")
async def gpu_worker_websocket(websocket: WebSocket) -> None:
    """Authenticate, register, and maintain a persistent remote GPU worker connection."""
    settings: Settings = websocket.app.state.settings
    hub: GpuWorkerHub = websocket.app.state.gpu_worker_hub

    provided = _extract_worker_token(websocket)
    if not _is_valid_worker_token(provided, settings):
        await websocket.close(code=4401, reason="Unauthorized GPU worker token")
        return

    await websocket.accept()

    try:
        initial = await asyncio.wait_for(
            websocket.receive_json(),
            timeout=_REGISTER_TIMEOUT_SECONDS,
        )
    except (TimeoutError, WebSocketDisconnect, ValueError, RuntimeError):
        with contextlib.suppress(Exception):
            await websocket.close(code=1008, reason="Missing or invalid register handshake")
        return

    if not isinstance(initial, dict) or initial.get("type") != "register":
        await websocket.close(code=1008, reason="First message must have type='register'")
        return

    host = str(initial.get("host") or "gpu-worker")
    raw_device = initial.get("device")
    device = str(raw_device) if raw_device is not None else None
    raw_models = initial.get("models")
    models = [str(m) for m in raw_models] if isinstance(raw_models, list) else []

    await hub.register_connection(
        websocket,
        host=host,
        device=device,
        models=models,
    )
    await hub.send_json(
        websocket,
        {
            "type": "registered",
            "host": hub.host,
            "models": list(hub.models),
        },
    )

    ping_task = asyncio.create_task(_heartbeat_loop(websocket, hub))
    try:
        while True:
            payload = await websocket.receive_json()
            if isinstance(payload, dict):
                await hub.handle_message(websocket, payload)
    except WebSocketDisconnect:
        pass
    except asyncio.CancelledError:
        raise
    except Exception as exc:
        logger.warning("GPU worker WebSocket error (host=%s): %s", host, exc)
    finally:
        ping_task.cancel()
        with contextlib.suppress(asyncio.CancelledError, Exception):
            await ping_task
        await hub.unregister_connection(websocket)
