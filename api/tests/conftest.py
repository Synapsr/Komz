"""Shared pytest fixtures and synthetic WAV helpers for Komz Cloud API tests."""

from __future__ import annotations

import io
import math
import struct
import wave
from collections.abc import Iterator
from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient

from komz_api.config import Settings
from komz_api.main import create_app

ADMIN_TOKEN = "test-super-secret-admin-token-12345"


def make_wav_bytes(
    *,
    duration_seconds: float = 2.0,
    sample_rate: int = 16000,
    channels: int = 1,
    freq_hz: float = 440.0,
) -> bytes:
    """Generate a valid in-memory 16-bit PCM WAV buffer with deterministic duration."""
    n_frames = max(1, int(round(duration_seconds * sample_rate)))
    samples: list[int] = []
    for i in range(n_frames):
        val = int(12000 * math.sin(2.0 * math.pi * freq_hz * (i / sample_rate)))
        for _ in range(channels):
            samples.append(val)
    raw_frames = struct.pack(f"<{len(samples)}h", *samples)

    buf = io.BytesIO()
    with wave.open(buf, "wb") as wf:
        wf.setnchannels(channels)
        wf.setsampwidth(2)
        wf.setframerate(sample_rate)
        wf.writeframes(raw_frames)
    return buf.getvalue()


@pytest.fixture
def test_settings(tmp_path: Path) -> Settings:
    return Settings(
        db_path=tmp_path / "komz_test.db",
        models_cache_dir=tmp_path / "models_cache",
        admin_token=ADMIN_TOKEN,
        inference_backend="mock",
        max_concurrent_jobs=2,
        access_request_rate_limit_per_hour=3,
    )


@pytest.fixture
def client(test_settings: Settings) -> Iterator[TestClient]:
    app = create_app(test_settings)
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture
def admin_headers() -> dict[str, str]:
    return {"Authorization": f"Bearer {ADMIN_TOKEN}"}


def mint_key(
    client: TestClient,
    admin_headers: dict[str, str],
    *,
    name: str = "Test Key",
    tier: str = "community_free",
    **extra: Any,
) -> tuple[str, dict[str, Any]]:
    resp = client.post(
        "/v1/admin/keys",
        headers=admin_headers,
        json={"name": name, "tier": tier, **extra},
    )
    assert resp.status_code == 201, resp.text
    data = resp.json()
    return data["api_key"], data["key"]
