"""Tests for GET /v1/public/transcribe/models, model selection, and WS /v1/internal/gpu-worker."""

from __future__ import annotations

import base64
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from starlette.websockets import WebSocketDisconnect

from komz_api.config import Settings
from komz_api.gpu_worker_client import WorkerConfig
from komz_api.main import create_app
from tests.conftest import ADMIN_TOKEN, make_wav_bytes

GPU_WORKER_TOKEN = "epo2-gpu-worker-secret-token-2026"


def test_public_transcribe_models_endpoint(tmp_path: Path) -> None:
    settings = Settings(
        db_path=tmp_path / "public_models.db",
        models_cache_dir=tmp_path / "cache",
        admin_token=ADMIN_TOKEN,
        inference_backend="mock",
    )
    app = create_app(settings)
    with TestClient(app) as client:
        resp = client.get("/v1/public/transcribe/models")
        assert resp.status_code == 200, resp.text
        body = resp.json()
        assert body["default_model"] == "komz-max-v1.1"
        assert isinstance(body["gpu_ready"], bool)

        models = body["models"]
        assert [m["id"] for m in models] == [
            "komz-max-v1.1",
            "komz-pro-v1",
            "komz-mini-v1",
        ]

        by_id = {m["id"]: m for m in models}
        assert by_id["komz-max-v1.1"]["label"] == "Komz Max"
        assert by_id["komz-max-v1.1"]["tier"] == "max"
        assert by_id["komz-max-v1.1"]["languages"] == ["br", "fr"]
        assert by_id["komz-max-v1.1"]["default_language"] == "br"
        assert "précis" in by_id["komz-max-v1.1"]["short_description_fr"].lower()
        assert "accurate" in by_id["komz-max-v1.1"]["short_description_en"].lower()

        assert by_id["komz-pro-v1"]["label"] == "Komz Pro"
        assert by_id["komz-pro-v1"]["tier"] == "pro"
        assert by_id["komz-pro-v1"]["languages"] == ["br", "fr"]
        assert by_id["komz-pro-v1"]["default_language"] == "br"

        assert by_id["komz-mini-v1"]["label"] == "Komz Mini"
        assert by_id["komz-mini-v1"]["tier"] == "mini"
        assert by_id["komz-mini-v1"]["languages"] == ["br"]
        assert by_id["komz-mini-v1"]["default_language"] == "br"
        assert "breton uniquement" in by_id["komz-mini-v1"]["short_description_fr"].lower()
        assert "breton only" in by_id["komz-mini-v1"]["short_description_en"].lower()


def test_public_transcribe_model_selection_and_mini_language_guard(tmp_path: Path) -> None:
    settings = Settings(
        db_path=tmp_path / "public_model_guard.db",
        models_cache_dir=tmp_path / "cache",
        admin_token=ADMIN_TOKEN,
        inference_backend="mock",
        public_transcribe_rate_limit_per_min=20,
        public_transcribe_rate_limit_per_day=100,
    )
    app = create_app(settings)
    wav = make_wav_bytes(duration_seconds=1.2)

    with TestClient(app) as client:
        # 1. Default model resolves to komz-max-v1.1
        r_default = client.post(
            "/v1/public/transcribe",
            headers={"X-Forwarded-For": "203.0.113.50"},
            files={"file": ("clip.wav", wav, "audio/wav")},
        )
        assert r_default.status_code == 200, r_default.text
        assert r_default.json()["model"] == "komz-max-v1.1"
        assert r_default.json()["language"] == "br"
        assert r_default.headers["X-Komz-Inference-Backend"] == "local"

        # 2. komz-max-v1.1 accepts both br and fr
        for lang in ("br", "fr"):
            resp = client.post(
                "/v1/public/transcribe",
                headers={"X-Forwarded-For": "203.0.113.51"},
                files={"file": ("clip.wav", wav, "audio/wav")},
                data={"model": "komz-max-v1.1", "language": lang},
            )
            assert resp.status_code == 200, resp.text
            assert resp.json()["model"] == "komz-max-v1.1"
            assert resp.json()["language"] == lang

        # 3. komz-pro-v1 accepts both br and fr
        for lang in ("br", "fr"):
            resp = client.post(
                "/v1/public/transcribe",
                headers={"X-Forwarded-For": "203.0.113.52"},
                files={"file": ("clip.wav", wav, "audio/wav")},
                data={"model": "komz-pro-v1", "language": lang},
            )
            assert resp.status_code == 200, resp.text
            assert resp.json()["model"] == "komz-pro-v1"
            assert resp.json()["language"] == lang

        # 4. komz-mini-v1 accepts br, rejects fr with 400 unsupported_language_for_model
        mini_br = client.post(
            "/v1/public/transcribe",
            headers={"X-Forwarded-For": "203.0.113.53"},
            files={"file": ("clip.wav", wav, "audio/wav")},
            data={"model": "komz-mini-v1", "language": "br"},
        )
        assert mini_br.status_code == 200, mini_br.text
        assert mini_br.json()["model"] == "komz-mini-v1"
        assert mini_br.json()["language"] == "br"

        mini_fr = client.post(
            "/v1/public/transcribe",
            headers={"X-Forwarded-For": "203.0.113.53"},
            files={"file": ("clip.wav", wav, "audio/wav")},
            data={"model": "komz-mini-v1", "language": "fr"},
        )
        assert mini_fr.status_code == 400
        err = mini_fr.json()["error"]
        assert err["code"] == "unsupported_language_for_model"
        assert "br" in err["message"]

        # Legacy aliases komz-mini-v0.5 and komz-mini-v4 also enforce Breton-only
        for mini_alias in ("komz-mini-v0.5", "komz-mini-v4"):
            mini_alias_fr = client.post(
                "/v1/public/transcribe",
                headers={"X-Forwarded-For": "203.0.113.53"},
                files={"file": ("clip.wav", wav, "audio/wav")},
                data={"model": mini_alias, "language": "fr"},
            )
            assert mini_alias_fr.status_code == 400
            assert mini_alias_fr.json()["error"]["code"] == "unsupported_language_for_model"


def test_gpu_worker_auth_rejection_and_admin_fallback(tmp_path: Path) -> None:
    # 1. Dedicated gpu_worker_token rejects missing or wrong tokens
    settings = Settings(
        db_path=tmp_path / "gpu_auth.db",
        models_cache_dir=tmp_path / "cache",
        admin_token=ADMIN_TOKEN,
        gpu_worker_token=GPU_WORKER_TOKEN,
        inference_backend="mock",
    )
    app = create_app(settings)
    with TestClient(app) as client:
        with (
            pytest.raises(WebSocketDisconnect) as exc_missing,
            client.websocket_connect("/v1/internal/gpu-worker"),
        ):
            pass
        assert exc_missing.value.code == 4401

        with (
            pytest.raises(WebSocketDisconnect) as exc_wrong,
            client.websocket_connect(
                "/v1/internal/gpu-worker",
                headers={"Authorization": "Bearer totally-wrong-token"},
            ),
        ):
            pass
        assert exc_wrong.value.code == 4401

        # X-GPU-Worker-Token header succeeds
        with client.websocket_connect(
            "/v1/internal/gpu-worker",
            headers={"X-GPU-Worker-Token": GPU_WORKER_TOKEN},
        ) as ws:
            ws.send_json(
                {
                    "type": "register",
                    "host": "epo2",
                    "device": "NVIDIA GeForce RTX 5070",
                    "models": ["komz-max-v1.1"],
                }
            )
            ack = ws.receive_json()
            assert ack["type"] == "registered"
            assert ack["host"] == "epo2"

    # 2. When gpu_worker_token is unset, falls back to admin_token
    fallback_settings = Settings(
        db_path=tmp_path / "gpu_fallback_auth.db",
        models_cache_dir=tmp_path / "cache",
        admin_token=ADMIN_TOKEN,
        gpu_worker_token=None,
        inference_backend="mock",
    )
    fallback_app = create_app(fallback_settings)
    with (
        TestClient(fallback_app) as client,
        client.websocket_connect(
            "/v1/internal/gpu-worker",
            headers={"Authorization": f"Bearer {ADMIN_TOKEN}"},
        ) as ws,
    ):
        ws.send_json(
            {
                "type": "register",
                "host": "epo2-fallback",
                "device": "NVIDIA GeForce RTX 5070",
                "models": ["komz-max-v1.1"],
            }
        )
        ack = ws.receive_json()
        assert ack["type"] == "registered"
        assert ack["host"] == "epo2-fallback"


def test_gpu_worker_registration_dispatch_and_disconnect_fallback(tmp_path: Path) -> None:
    settings = Settings(
        db_path=tmp_path / "gpu_dispatch.db",
        models_cache_dir=tmp_path / "cache",
        admin_token=ADMIN_TOKEN,
        gpu_worker_token=GPU_WORKER_TOKEN,
        inference_backend="mock",
        public_transcribe_rate_limit_per_min=20,
        public_transcribe_rate_limit_per_day=100,
    )
    app = create_app(settings)
    wav = make_wav_bytes(duration_seconds=1.5)

    with TestClient(app) as client:
        # Before worker connects
        health_before = client.get("/health").json()
        assert health_before["gpu_worker"] == {
            "connected": False,
            "host": None,
            "device": None,
            "models": [],
        }

        with client.websocket_connect(
            "/v1/internal/gpu-worker",
            headers={"Authorization": f"Bearer {GPU_WORKER_TOKEN}"},
        ) as ws:
            ws.send_json(
                {
                    "type": "register",
                    "host": "epo2",
                    "device": "NVIDIA GeForce RTX 5070",
                    "models": ["komz-max-v1.1", "komz-pro-v1", "komz-mini-v1"],
                }
            )
            ack = ws.receive_json()
            assert ack == {
                "type": "registered",
                "host": "epo2",
                "models": ["komz-max-v1.1", "komz-pro-v1", "komz-mini-v1"],
            }

            # Heartbeat ping/pong
            ws.send_json({"type": "ping"})
            assert ws.receive_json() == {"type": "pong"}

            # /health and /v1/public/transcribe/models reflect connected GPU worker
            health_connected = client.get("/health").json()
            assert health_connected["gpu_worker"] == {
                "connected": True,
                "host": "epo2",
                "device": "NVIDIA GeForce RTX 5070",
                "models": ["komz-max-v1.1", "komz-pro-v1", "komz-mini-v1"],
            }
            models_resp = client.get("/v1/public/transcribe/models").json()
            assert models_resp["gpu_ready"] is True

            # Dispatch HTTP transcription in a worker thread while driving the WS job
            with ThreadPoolExecutor(max_workers=1) as pool:
                http_future = pool.submit(
                    client.post,
                    "/v1/public/transcribe",
                    headers={"X-Forwarded-For": "203.0.113.70"},
                    files={"file": ("clip.wav", wav, "audio/wav")},
                    data={"model": "komz-max-v1.1", "language": "br"},
                )

                job = ws.receive_json()
                assert job["type"] == "transcribe"
                assert job["model"] == "komz-max-v1.1"
                assert job["language"] == "br"
                decoded_wav = base64.b64decode(job["wav_b64"])
                assert decoded_wav[:4] == b"RIFF"

                ws.send_json(
                    {
                        "type": "result",
                        "request_id": job["request_id"],
                        "ok": True,
                        "text": "Demat deoc'h diwar ar GPU RTX 5070 !",
                        "language": "br",
                        "duration_seconds": 1.5,
                        "segments": [
                            {
                                "id": 0,
                                "start": 0.0,
                                "end": 1.5,
                                "text": "Demat deoc'h diwar ar GPU RTX 5070 !",
                            }
                        ],
                    }
                )

                http_resp = http_future.result(timeout=10.0)
                assert http_resp.status_code == 200, http_resp.text
                body = http_resp.json()
                assert body["text"] == "Demat deoc'h diwar ar GPU RTX 5070 !"
                assert body["model"] == "komz-max-v1.1"
                assert body["language"] == "br"
                assert http_resp.headers["X-Komz-Inference-Backend"] == "gpu:epo2"

            # Now test abrupt worker disconnect mid-request -> graceful local fallback!
            with ThreadPoolExecutor(max_workers=1) as pool:
                fallback_future = pool.submit(
                    client.post,
                    "/v1/public/transcribe",
                    headers={"X-Forwarded-For": "203.0.113.71"},
                    files={"file": ("clip.wav", wav, "audio/wav")},
                    data={"model": "komz-max-v1.1", "language": "br"},
                )
                in_flight_job = ws.receive_json()
                assert in_flight_job["type"] == "transcribe"
                # Drop connection without answering
                ws.close()

                fallback_resp = fallback_future.result(timeout=10.0)
                assert fallback_resp.status_code == 200, fallback_resp.text
                assert fallback_resp.headers["X-Komz-Inference-Backend"] == "local"
                assert "Brest" in fallback_resp.json()["text"]

        # After disconnect, /health reports disconnected and requests keep working locally
        health_after = client.get("/health").json()
        assert health_after["gpu_worker"]["connected"] is False
        assert health_after["gpu_worker"]["host"] is None

        local_resp = client.post(
            "/v1/public/transcribe",
            headers={"X-Forwarded-For": "203.0.113.72"},
            files={"file": ("clip.wav", wav, "audio/wav")},
            data={"model": "komz-pro-v1", "language": "fr"},
        )
        assert local_resp.status_code == 200
        assert local_resp.headers["X-Komz-Inference-Backend"] == "local"
        assert local_resp.json()["model"] == "komz-pro-v1"


def test_gpu_worker_client_config_from_env(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("KOMZ_GPU_WORKER_TOKEN", raising=False)
    monkeypatch.delenv("KOMZ_GPU_PRELOAD_MODELS", raising=False)
    with pytest.raises(ValueError, match="KOMZ_GPU_WORKER_TOKEN"):
        WorkerConfig.from_env()

    monkeypatch.setenv("KOMZ_GPU_WORKER_TOKEN", "secret-token")
    default_cfg = WorkerConfig.from_env()
    assert default_cfg.preload_models == ("komz-max-v1.1", "komz-pro-v1", "komz-mini-v1")

    monkeypatch.setenv("KOMZ_GPU_HUB_URL", "wss://api.komz.bzh/v1/internal/gpu-worker")
    monkeypatch.setenv("KOMZ_GPU_PRELOAD_MODELS", "komz-max-v1.1, komz-pro-v1 , komz-mini-v1")
    monkeypatch.setenv("KOMZ_GPU_WHISPER_DEVICE", "cuda")
    monkeypatch.setenv("KOMZ_GPU_WHISPER_COMPUTE_TYPE", "float16")
    monkeypatch.setenv("KOMZ_GPU_MAX_CONCURRENT_JOBS", "2")
    monkeypatch.setenv("KOMZ_GPU_LOCAL_HEALTH_PORT", "8765")

    cfg = WorkerConfig.from_env()
    assert cfg.token == "secret-token"
    assert cfg.hub_url == "wss://api.komz.bzh/v1/internal/gpu-worker"
    assert cfg.preload_models == ("komz-max-v1.1", "komz-pro-v1", "komz-mini-v1")
    assert cfg.whisper_device == "cuda"
    assert cfg.whisper_compute_type == "float16"
    assert cfg.max_concurrent_jobs == 2
    assert cfg.local_health_port == 8765
