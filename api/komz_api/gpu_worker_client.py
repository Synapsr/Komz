"""Persistent remote GPU worker client for Komz Cloud API.

Preloads configured ASR models into memory/VRAM at startup, connects to the API's
``WS /v1/internal/gpu-worker`` hub, keeps models warm indefinitely, handles heartbeats,
runs inference on a dedicated thread pool, and reconnects automatically with backoff.

Run with::

    python -m komz_api.gpu_worker_client
"""

from __future__ import annotations

import asyncio
import base64
import contextlib
import inspect
import json
import logging
import os
import signal
import socket
import subprocess
import sys
import tempfile
import time
import wave
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
from pathlib import Path
from typing import Any

from komz_api.audio import PreparedAudio
from komz_api.config import Settings
from komz_api.engines.base import TranscriptionResult
from komz_api.engines.sherpa_engine import SherpaOnnxEngine
from komz_api.engines.whisper_engine import FasterWhisperEngine
from komz_api.models_registry import ModelSpec, resolve_model

logger = logging.getLogger("komz_api.gpu_worker_client")

DEFAULT_HUB_URL = "wss://api.komz.bzh/v1/internal/gpu-worker"
DEFAULT_PRELOAD_MODELS = "komz-max-v1,komz-pro-v0.5,komz-mini-v0.5"
DEFAULT_CACHE_DIR = "~/.cache/komz-gpu-worker"
DEFAULT_READY_FILE = "/tmp/komz-gpu-worker.ready"
WS_MAX_SIZE_BYTES = 64 * 1024 * 1024
HEARTBEAT_INTERVAL_SECONDS = 15.0
BACKOFF_INITIAL_SECONDS = 2.0
BACKOFF_MAX_SECONDS = 15.0


@dataclass(frozen=True)
class WorkerConfig:
    """Configuration parsed from environment variables for the persistent GPU worker."""

    hub_url: str
    token: str
    preload_models: tuple[str, ...]
    whisper_device: str
    whisper_compute_type: str
    models_cache_dir: Path
    max_concurrent_jobs: int
    host: str
    local_health_port: int | None
    ready_file: Path | None
    log_level: str

    @classmethod
    def from_env(cls) -> WorkerConfig:
        token = os.environ.get("KOMZ_GPU_WORKER_TOKEN", "").strip()
        if not token:
            raise ValueError("KOMZ_GPU_WORKER_TOKEN is required to run the Komz GPU worker.")

        hub_url = os.environ.get("KOMZ_GPU_HUB_URL", DEFAULT_HUB_URL).strip() or DEFAULT_HUB_URL
        raw_models = os.environ.get("KOMZ_GPU_PRELOAD_MODELS", DEFAULT_PRELOAD_MODELS)
        preload_models = tuple(item.strip() for item in raw_models.split(",") if item.strip())
        if not preload_models:
            raise ValueError("KOMZ_GPU_PRELOAD_MODELS must specify at least one ASR model.")

        whisper_device = os.environ.get("KOMZ_GPU_WHISPER_DEVICE", "cuda").strip().lower()
        if whisper_device not in {"auto", "cuda", "cpu"}:
            raise ValueError(
                f"KOMZ_GPU_WHISPER_DEVICE must be 'auto', 'cuda', or 'cpu', got {whisper_device!r}"
            )

        whisper_compute_type = (
            os.environ.get("KOMZ_GPU_WHISPER_COMPUTE_TYPE", "float16").strip().lower()
        )
        if whisper_compute_type not in {"auto", "float16", "int8_float16", "int8"}:
            raise ValueError(
                "KOMZ_GPU_WHISPER_COMPUTE_TYPE must be one of "
                "'auto', 'float16', 'int8_float16', 'int8', "
                f"got {whisper_compute_type!r}"
            )

        raw_cache = os.environ.get("KOMZ_MODELS_CACHE_DIR", DEFAULT_CACHE_DIR).strip()
        cache_dir = Path(raw_cache or DEFAULT_CACHE_DIR).expanduser()

        raw_jobs = os.environ.get("KOMZ_GPU_MAX_CONCURRENT_JOBS", "2").strip()
        try:
            max_concurrent_jobs = max(1, int(raw_jobs))
        except ValueError as exc:
            raise ValueError(
                f"KOMZ_GPU_MAX_CONCURRENT_JOBS must be an integer, got {raw_jobs!r}"
            ) from exc

        host = (
            os.environ.get("KOMZ_GPU_WORKER_HOST", "").strip()
            or socket.gethostname().strip()
            or "gpu-worker"
        )

        raw_health_port = os.environ.get("KOMZ_GPU_LOCAL_HEALTH_PORT", "").strip()
        local_health_port: int | None = None
        if raw_health_port:
            try:
                parsed_port = int(raw_health_port)
            except ValueError as exc:
                raise ValueError(
                    f"KOMZ_GPU_LOCAL_HEALTH_PORT must be an integer, got {raw_health_port!r}"
                ) from exc
            if parsed_port > 0:
                local_health_port = parsed_port

        raw_ready_file = os.environ.get("KOMZ_GPU_READY_FILE", DEFAULT_READY_FILE).strip()
        ready_file = Path(raw_ready_file) if raw_ready_file else None

        log_level = os.environ.get("KOMZ_GPU_LOG_LEVEL", "INFO").strip().upper() or "INFO"

        return cls(
            hub_url=hub_url,
            token=token,
            preload_models=preload_models,
            whisper_device=whisper_device,
            whisper_compute_type=whisper_compute_type,
            models_cache_dir=cache_dir,
            max_concurrent_jobs=max_concurrent_jobs,
            host=host,
            local_health_port=local_health_port,
            ready_file=ready_file,
            log_level=log_level,
        )


def detect_gpu_device_info(whisper_device: str) -> tuple[str, str | None]:
    """Detect GPU device name and optional VRAM summary without hard-requiring torch."""
    if whisper_device == "cpu":
        return "CPU", None

    # 1. Try nvidia-smi for exact device name + VRAM usage
    try:
        proc = subprocess.run(
            [
                "nvidia-smi",
                "--query-gpu=name,memory.used,memory.total",
                "--format=csv,noheader,nounits",
            ],
            capture_output=True,
            text=True,
            timeout=5,
            check=False,
        )
        if proc.returncode == 0 and proc.stdout.strip():
            first_line = proc.stdout.strip().splitlines()[0]
            parts = [part.strip() for part in first_line.split(",")]
            name = parts[0]
            vram_note = f"{parts[1]} MiB / {parts[2]} MiB" if len(parts) >= 3 else None
            return name, vram_note
    except Exception:
        pass

    # 2. Try torch CUDA if installed
    try:
        import torch  # type: ignore[import-not-found]

        if torch.cuda.is_available():
            name = str(torch.cuda.get_device_name(0))
            mem_alloc = torch.cuda.memory_allocated(0) / (1024 * 1024)
            mem_total = torch.cuda.get_device_properties(0).total_memory / (1024 * 1024)
            return name, f"{mem_alloc:.0f} MiB / {mem_total:.0f} MiB"
    except Exception:
        pass

    # 3. Try ctranslate2 CUDA device count
    try:
        import ctranslate2  # type: ignore[import-not-found]

        count = int(ctranslate2.get_cuda_device_count())
        if count > 0:
            return f"CUDA GPU (count={count})", None
    except Exception:
        pass

    return whisper_device.upper(), None


def _wav_duration_seconds(wav_path: Path) -> float:
    with wave.open(str(wav_path), "rb") as wf:
        frames = wf.getnframes()
        rate = wf.getframerate()
    if rate <= 0:
        return 0.0
    return frames / float(rate)


class PersistentGpuWorker:
    """Keeps ASR models warm in memory/VRAM and serves requests over a persistent WebSocket."""

    def __init__(self, config: WorkerConfig) -> None:
        self._config = config
        self._started_at = time.monotonic()
        self._settings = Settings(
            inference_backend="real",
            models_cache_dir=config.models_cache_dir,
            whisper_device=config.whisper_device,  # type: ignore[arg-type]
            whisper_compute_type=config.whisper_compute_type,  # type: ignore[arg-type]
            max_concurrent_jobs=config.max_concurrent_jobs,
        )
        self._whisper_engine = FasterWhisperEngine(self._settings)
        self._sherpa_engine = SherpaOnnxEngine(self._settings)
        self._loaded_specs: dict[str, ModelSpec] = {}
        self._device_name = config.whisper_device
        self._vram_note: str | None = None
        self._ready = False
        self._connected = False
        self._active_jobs = 0
        self._stop_event = asyncio.Event()
        self._executor = ThreadPoolExecutor(
            max_workers=config.max_concurrent_jobs,
            thread_name_prefix="komz-gpu-infer",
        )
        self._job_semaphore = asyncio.Semaphore(config.max_concurrent_jobs)
        self._health_server: asyncio.AbstractServer | None = None

    @property
    def loaded_model_ids(self) -> list[str]:
        return list(self._loaded_specs.keys())

    def preload_models(self) -> None:
        """Download (if needed) and load all configured ASR models before accepting jobs."""
        total_start = time.perf_counter()
        self._config.models_cache_dir.mkdir(parents=True, exist_ok=True)
        logger.info(
            "Preloading %d model(s) into %s (device=%s, compute_type=%s, cache=%s)",
            len(self._config.preload_models),
            self._config.host,
            self._config.whisper_device,
            self._config.whisper_compute_type,
            self._config.models_cache_dir,
        )

        for raw_model_id in self._config.preload_models:
            spec = resolve_model(raw_model_id)
            if spec is None or spec.capability != "asr":
                raise ValueError(
                    f"Model '{raw_model_id}' in KOMZ_GPU_PRELOAD_MODELS is not a valid ASR model."
                )
            if spec.id in self._loaded_specs:
                continue

            model_start = time.perf_counter()
            if spec.engine == "faster_whisper":
                self._whisper_engine.preload(spec)
            elif spec.engine == "sherpa_onnx":
                self._sherpa_engine.preload(spec)
            else:
                raise ValueError(f"Unsupported ASR engine '{spec.engine}' for model '{spec.id}'.")

            elapsed = time.perf_counter() - model_start
            self._loaded_specs[spec.id] = spec
            logger.info(
                "Preloaded %s (%s, repo=%s) in %.2fs",
                spec.id,
                spec.engine,
                spec.huggingface_repo,
                elapsed,
            )

        self._device_name, self._vram_note = detect_gpu_device_info(self._config.whisper_device)
        total_elapsed = time.perf_counter() - total_start
        logger.info(
            "All %d model(s) warm in %.2fs — device=%s%s",
            len(self._loaded_specs),
            total_elapsed,
            self._device_name,
            f" (VRAM: {self._vram_note})" if self._vram_note else "",
        )
        self._ready = True
        self._write_ready_file()

    def _status_payload(self) -> dict[str, Any]:
        return {
            "ready": self._ready,
            "connected": self._connected,
            "host": self._config.host,
            "device": self._device_name,
            "vram": self._vram_note,
            "models": self.loaded_model_ids,
            "active_jobs": self._active_jobs,
            "uptime_seconds": round(time.monotonic() - self._started_at, 1),
            "timestamp": int(time.time()),
        }

    def _write_ready_file(self) -> None:
        ready_file = self._config.ready_file
        if ready_file is None:
            return
        try:
            ready_file.parent.mkdir(parents=True, exist_ok=True)
            tmp_file = ready_file.with_suffix(".tmp")
            tmp_file.write_text(json.dumps(self._status_payload()), encoding="utf-8")
            tmp_file.replace(ready_file)
        except Exception as exc:
            logger.debug("Could not update ready file %s: %s", ready_file, exc)

    def _remove_ready_file(self) -> None:
        ready_file = self._config.ready_file
        if ready_file is None:
            return
        with contextlib.suppress(Exception):
            ready_file.unlink(missing_ok=True)

    def _run_sync_transcription(
        self,
        *,
        wav_bytes: bytes,
        model_id: str,
        language: str | None,
        prompt: str | None,
        temperature: float,
    ) -> TranscriptionResult:
        spec = self._loaded_specs.get(model_id)
        if spec is None:
            resolved = resolve_model(model_id)
            if resolved is not None:
                spec = self._loaded_specs.get(resolved.id)
        if spec is None:
            raise RuntimeError(f"Model '{model_id}' is not preloaded on this GPU worker.")

        temp_dir = tempfile.TemporaryDirectory(prefix="komz_gpu_job_")
        try:
            wav_path = Path(temp_dir.name) / "input_16k.wav"
            wav_path.write_bytes(wav_bytes)
            duration = _wav_duration_seconds(wav_path)
            prepared = PreparedAudio(
                wav_path=wav_path,
                duration_seconds=round(duration, 4),
                sample_rate=16000,
                file_bytes=len(wav_bytes),
                original_filename="input_16k.wav",
                _temp_dir=temp_dir,
            )
            if spec.engine == "faster_whisper":
                return self._whisper_engine.transcribe(
                    prepared,
                    spec,
                    language=language,
                    prompt=prompt,
                    temperature=temperature,
                )
            if spec.engine == "sherpa_onnx":
                return self._sherpa_engine.transcribe(
                    prepared,
                    spec,
                    language=language,
                    prompt=prompt,
                    temperature=temperature,
                )
            raise RuntimeError(f"Unsupported engine '{spec.engine}' for model '{spec.id}'.")
        finally:
            temp_dir.cleanup()

    async def _handle_transcribe_request(
        self,
        ws: Any,
        send_lock: asyncio.Lock,
        payload: dict[str, Any],
    ) -> None:
        request_id = str(payload.get("request_id") or "")
        model_id = str(payload.get("model") or "")
        language = payload.get("language")
        prompt = payload.get("prompt")
        temperature = float(payload.get("temperature") or 0.0)
        wav_b64 = payload.get("wav_b64")

        started = time.perf_counter()
        response_payload: dict[str, Any]
        try:
            if not isinstance(wav_b64, str) or not wav_b64:
                raise ValueError("Missing wav_b64 audio payload.")
            wav_bytes = base64.b64decode(wav_b64)
            async with self._job_semaphore:
                self._active_jobs += 1
                try:
                    loop = asyncio.get_running_loop()
                    result = await loop.run_in_executor(
                        self._executor,
                        lambda: self._run_sync_transcription(
                            wav_bytes=wav_bytes,
                            model_id=model_id,
                            language=str(language) if language is not None else None,
                            prompt=str(prompt) if prompt is not None else None,
                            temperature=temperature,
                        ),
                    )
                finally:
                    self._active_jobs = max(0, self._active_jobs - 1)

            elapsed_ms = int(round((time.perf_counter() - started) * 1000))
            logger.info(
                "Transcribed request=%s model=%s lang=%s audio=%.2fs in %dms",
                request_id[:8],
                result.model_id,
                result.language,
                result.duration_seconds,
                elapsed_ms,
            )
            response_payload = {
                "type": "result",
                "request_id": request_id,
                "ok": True,
                "text": result.text,
                "language": result.language,
                "duration_seconds": result.duration_seconds,
                "segments": [seg.model_dump() for seg in result.segments],
            }
        except Exception as exc:
            logger.exception(
                "Transcription failed for request=%s model=%s",
                request_id[:8],
                model_id,
            )
            response_payload = {
                "type": "result",
                "request_id": request_id,
                "ok": False,
                "error": str(exc),
            }

        try:
            async with send_lock:
                await ws.send(json.dumps(response_payload))
        except Exception as exc:
            logger.warning(
                "Could not send result for request=%s (socket closed): %s",
                request_id[:8],
                exc,
            )

    async def _start_local_health_server(self) -> None:
        port = self._config.local_health_port
        if port is None:
            return

        async def _handle_http(
            reader: asyncio.StreamReader,
            writer: asyncio.StreamWriter,
        ) -> None:
            try:
                await asyncio.wait_for(reader.read(4096), timeout=2.0)
                body = json.dumps(self._status_payload()).encode("utf-8")
                status_line = "200 OK" if self._ready else "503 Service Unavailable"
                response = (
                    f"HTTP/1.1 {status_line}\r\n"
                    "Content-Type: application/json\r\n"
                    f"Content-Length: {len(body)}\r\n"
                    "Connection: close\r\n\r\n"
                ).encode("ascii") + body
                writer.write(response)
                await writer.drain()
            except Exception:
                pass
            finally:
                writer.close()
                with contextlib.suppress(Exception):
                    await writer.wait_closed()

        self._health_server = await asyncio.start_server(_handle_http, "127.0.0.1", port)
        logger.info("Local GPU worker health server listening on http://127.0.0.1:%d/health", port)

    async def _connect_and_serve_once(self) -> bool:
        """Connect to the hub, register, and process messages until disconnect.

        Returns True if registration succeeded (so reconnect backoff can be reset).
        """
        import websockets  # type: ignore[import-not-found]

        headers = {"Authorization": f"Bearer {self._config.token}"}
        connect_kwargs: dict[str, Any] = {
            "max_size": WS_MAX_SIZE_BYTES,
            "ping_interval": None,
            "close_timeout": 5,
        }
        sig = inspect.signature(websockets.connect)
        if "additional_headers" in sig.parameters:
            connect_kwargs["additional_headers"] = headers
        else:
            connect_kwargs["extra_headers"] = headers

        registered = False
        send_lock = asyncio.Lock()
        active_tasks: set[asyncio.Task[Any]] = set()

        async with websockets.connect(self._config.hub_url, **connect_kwargs) as ws:
            register_msg = {
                "type": "register",
                "host": self._config.host,
                "device": self._device_name,
                "models": self.loaded_model_ids,
            }
            async with send_lock:
                await ws.send(json.dumps(register_msg))

            self._connected = True
            registered = True
            self._write_ready_file()
            logger.info(
                "Connected to Komz GPU hub %s (host=%s, device=%s, models=%s)",
                self._config.hub_url,
                self._config.host,
                self._device_name,
                self.loaded_model_ids,
            )

            async def _heartbeat() -> None:
                while not self._stop_event.is_set():
                    await asyncio.sleep(HEARTBEAT_INTERVAL_SECONDS)
                    async with send_lock:
                        await ws.send(json.dumps({"type": "ping"}))
                    self._write_ready_file()

            heartbeat_task = asyncio.create_task(_heartbeat())
            try:
                async for raw_message in ws:
                    if self._stop_event.is_set():
                        break
                    try:
                        payload = json.loads(raw_message)
                    except json.JSONDecodeError:
                        logger.warning("Ignoring non-JSON frame from hub")
                        continue
                    if not isinstance(payload, dict):
                        continue

                    msg_type = str(payload.get("type", "")).strip().lower()
                    if msg_type == "ping":
                        async with send_lock:
                            await ws.send(json.dumps({"type": "pong"}))
                        self._write_ready_file()
                    elif msg_type == "pong":
                        self._write_ready_file()
                    elif msg_type == "registered":
                        logger.debug("Hub acknowledged registration: %s", payload)
                    elif msg_type == "transcribe":
                        task = asyncio.create_task(
                            self._handle_transcribe_request(ws, send_lock, payload)
                        )
                        active_tasks.add(task)
                        task.add_done_callback(active_tasks.discard)
            finally:
                self._connected = False
                self._write_ready_file()
                heartbeat_task.cancel()
                with contextlib.suppress(asyncio.CancelledError, Exception):
                    await heartbeat_task
                for task in list(active_tasks):
                    task.cancel()
                if active_tasks:
                    await asyncio.gather(*active_tasks, return_exceptions=True)

        return registered

    async def run_forever(self) -> None:
        """Main resilient worker loop with exponential backoff reconnection."""
        await self._start_local_health_server()
        backoff = BACKOFF_INITIAL_SECONDS

        try:
            while not self._stop_event.is_set():
                try:
                    was_registered = await self._connect_and_serve_once()
                    if was_registered:
                        backoff = BACKOFF_INITIAL_SECONDS
                except asyncio.CancelledError:
                    raise
                except Exception as exc:
                    logger.warning(
                        "GPU hub connection lost (%s); reconnecting in %.1fs",
                        exc,
                        backoff,
                    )

                if self._stop_event.is_set():
                    break

                with contextlib.suppress(TimeoutError):
                    await asyncio.wait_for(self._stop_event.wait(), timeout=backoff)
                backoff = min(BACKOFF_MAX_SECONDS, backoff * 1.8)
        finally:
            if self._health_server is not None:
                self._health_server.close()
                await self._health_server.wait_closed()
            self._executor.shutdown(wait=False)
            self._remove_ready_file()
            logger.info("Komz GPU worker stopped cleanly")

    def request_stop(self) -> None:
        self._stop_event.set()


def main() -> int:
    try:
        config = WorkerConfig.from_env()
    except ValueError as exc:
        print(f"Configuration error: {exc}", file=sys.stderr)
        return 2

    logging.basicConfig(
        level=getattr(logging, config.log_level, logging.INFO),
        format="%(asctime)s %(levelname)s [%(name)s] %(message)s",
    )

    worker = PersistentGpuWorker(config)
    worker.preload_models()

    async def _runner() -> None:
        loop = asyncio.get_running_loop()
        for sig in (signal.SIGINT, signal.SIGTERM):
            with contextlib.suppress(NotImplementedError):
                loop.add_signal_handler(sig, worker.request_stop)
        await worker.run_forever()

    with contextlib.suppress(KeyboardInterrupt):
        asyncio.run(_runner())
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
