"""Tests for /v1/audio/transcriptions, /v1/audio/speech (501), quotas, and usage."""

from __future__ import annotations

from fastapi.testclient import TestClient

from tests.conftest import make_wav_bytes, mint_key


def test_transcriptions_all_models_and_formats(
    client: TestClient,
    admin_headers: dict[str, str],
) -> None:
    api_key, _ = mint_key(client, admin_headers, name="ASR Formats Key")
    auth = {"Authorization": f"Bearer {api_key}"}
    wav_2s = make_wav_bytes(duration_seconds=2.4, sample_rate=16000, channels=1)

    # 1. Default JSON format on komz-max-v5 (via alias komz-max)
    r_json = client.post(
        "/v1/audio/transcriptions",
        headers=auth,
        data={"model": "komz-max", "language": "br"},
        files={"file": ("breton.wav", wav_2s, "audio/wav")},
    )
    assert r_json.status_code == 200, r_json.text
    assert r_json.json()["text"] == "Demat deoc'h, brav eo an amzer e Brest hiziv !"
    assert r_json.headers["X-RateLimit-Limit"] == "60"
    assert r_json.headers["X-RateLimit-Remaining"] == "59"
    assert r_json.headers["X-Quota-Seconds-Limit"] == "18000"
    assert float(r_json.headers["X-Quota-Seconds-Used"]) == 2.4

    # 2. verbose_json on komz-mini-v4 with 44.1kHz stereo WAV (pure Python resample)
    wav_stereo = make_wav_bytes(duration_seconds=2.5, sample_rate=44100, channels=2)
    r_verbose = client.post(
        "/v1/audio/transcriptions",
        headers=auth,
        data={"model": "komz-mini-v4", "response_format": "verbose_json"},
        files={"file": ("stereo.wav", wav_stereo, "audio/wav")},
    )
    assert r_verbose.status_code == 200, r_verbose.text
    vbody = r_verbose.json()
    assert vbody["task"] == "transcribe"
    assert vbody["language"] == "br"
    assert abs(vbody["duration"] - 2.5) < 0.05
    assert "brezhoneg" in vbody["text"]
    assert len(vbody["segments"]) == 2
    assert vbody["segments"][0]["start"] == 0.0
    assert vbody["segments"][-1]["end"] == vbody["duration"]

    # 3. plain text on komz-pro-v0.5 (via alias komz-pro)
    r_text = client.post(
        "/v1/audio/transcriptions",
        headers=auth,
        data={"model": "komz-pro", "response_format": "text"},
        files={"file": ("sample.wav", wav_2s, "audio/wav")},
    )
    assert r_text.status_code == 200
    assert "Komz Pro v0.5" in r_text.text

    # 4. SRT format (legacy komz-max-v4 ID keeps working as an alias of komz-max-v1)
    r_srt = client.post(
        "/v1/audio/transcriptions",
        headers=auth,
        data={"model": "komz-max-v4", "response_format": "srt"},
        files={"file": ("sample.wav", wav_2s, "audio/wav")},
    )
    assert r_srt.status_code == 200
    assert "00:00:00,000 -->" in r_srt.text
    assert "Demat deoc'h," in r_srt.text

    # 5. VTT format (legacy komz-max-v5 alias resolves to komz-max-v1)
    r_vtt = client.post(
        "/v1/audio/transcriptions",
        headers=auth,
        data={"model": "komz-max-v5", "response_format": "vtt"},
        files={"file": ("sample.wav", wav_2s, "audio/wav")},
    )
    assert r_vtt.status_code == 200
    assert r_vtt.headers["content-type"].startswith("text/vtt")
    assert r_vtt.text.startswith("WEBVTT\n\n00:00:00.000 -->")

    # Verify /v1/me/usage and /v1/admin/usage recorded all 5 transcriptions accurately
    me = client.get("/v1/me/usage", headers=auth)
    assert me.status_code == 200
    me_body = me.json()
    assert me_body["current_month"]["requests_count"] == 5
    assert me_body["current_month"]["audio_seconds_used"] > 12.0
    model_ids = {item["model_id"] for item in me_body["by_model"]}
    assert model_ids == {"komz-max-v1", "komz-mini-v0.5", "komz-pro-v0.5"}

    admin_usage = client.get("/v1/admin/usage", headers=admin_headers)
    assert admin_usage.status_code == 200
    assert admin_usage.json()["total_requests"] == 5
    assert admin_usage.json()["by_tier"][0]["tier"] == "community_free"


def test_transcription_validation_errors(
    client: TestClient,
    admin_headers: dict[str, str],
) -> None:
    api_key, _ = mint_key(client, admin_headers, name="Validation Key", max_file_size_mb=1)
    auth = {"X-API-Key": api_key}
    wav_1s = make_wav_bytes(duration_seconds=1.0)

    # Unauthenticated -> 401
    unauth = client.post(
        "/v1/audio/transcriptions",
        data={"model": "komz-max-v5"},
        files={"file": ("a.wav", wav_1s, "audio/wav")},
    )
    assert unauth.status_code == 401

    # TTS and translation models sent to transcription endpoint -> 400
    for non_asr_model in ("komz-tts-v1", "komz-tts-max-v1", "komz-tts-mini-v1", "troer-max-v3"):
        tts_err = client.post(
            "/v1/audio/transcriptions",
            headers=auth,
            data={"model": non_asr_model},
            files={"file": ("a.wav", wav_1s, "audio/wav")},
        )
        assert tts_err.status_code == 400
        assert tts_err.json()["error"]["code"] == "model_not_supported_for_transcription"

    # Bad response_format -> 400
    fmt_err = client.post(
        "/v1/audio/transcriptions",
        headers=auth,
        data={"model": "komz-max-v5", "response_format": "xml"},
        files={"file": ("a.wav", wav_1s, "audio/wav")},
    )
    assert fmt_err.status_code == 400
    assert fmt_err.json()["error"]["code"] == "invalid_response_format"

    # Unsupported file extension -> 400
    ext_err = client.post(
        "/v1/audio/transcriptions",
        headers=auth,
        data={"model": "komz-max-v5"},
        files={"file": ("notes.txt", b"hello", "text/plain")},
    )
    assert ext_err.status_code == 400
    assert ext_err.json()["error"]["code"] == "unsupported_audio_format"

    # Oversized file (>1 MB limit) -> 413
    oversized = b"\x00" * (1024 * 1024 + 512)
    size_err = client.post(
        "/v1/audio/transcriptions",
        headers=auth,
        data={"model": "komz-max-v5"},
        files={"file": ("huge.wav", oversized, "audio/wav")},
    )
    assert size_err.status_code == 413
    assert size_err.json()["error"]["code"] == "file_too_large"


def test_hourly_rate_limit_and_monthly_quota_429(
    client: TestClient,
    admin_headers: dict[str, str],
) -> None:
    wav_2s = make_wav_bytes(duration_seconds=2.0)

    # 1. Hourly rate limit = 2 req/h
    rl_key, _ = mint_key(
        client,
        admin_headers,
        name="Low Rate Limit",
        rate_limit_per_hour=2,
        monthly_audio_seconds_limit=1000,
    )
    rl_auth = {"Authorization": f"Bearer {rl_key}"}
    for _ in range(2):
        ok = client.post(
            "/v1/audio/transcriptions",
            headers=rl_auth,
            data={"model": "komz-mini-v4"},
            files={"file": ("clip.wav", wav_2s, "audio/wav")},
        )
        assert ok.status_code == 200

    blocked_rl = client.post(
        "/v1/audio/transcriptions",
        headers=rl_auth,
        data={"model": "komz-mini-v4"},
        files={"file": ("clip.wav", wav_2s, "audio/wav")},
    )
    assert blocked_rl.status_code == 429
    assert blocked_rl.json()["error"]["code"] == "rate_limit_exceeded"
    assert int(blocked_rl.headers["Retry-After"]) >= 1
    assert blocked_rl.headers["X-RateLimit-Limit"] == "2"
    assert blocked_rl.headers["X-RateLimit-Remaining"] == "0"
    assert blocked_rl.headers["X-Quota-Seconds-Limit"] == "1000"

    # 2. Monthly quota = 3 seconds -> first 2s clip passes, second 2s clip gets 429
    quota_key, _ = mint_key(
        client,
        admin_headers,
        name="Tiny Monthly Quota",
        rate_limit_per_hour=100,
        monthly_audio_seconds_limit=3,
    )
    q_auth = {"Authorization": f"Bearer {quota_key}"}
    first = client.post(
        "/v1/audio/transcriptions",
        headers=q_auth,
        data={"model": "komz-mini-v4"},
        files={"file": ("clip.wav", wav_2s, "audio/wav")},
    )
    assert first.status_code == 200

    second = client.post(
        "/v1/audio/transcriptions",
        headers=q_auth,
        data={"model": "komz-mini-v4"},
        files={"file": ("clip.wav", wav_2s, "audio/wav")},
    )
    assert second.status_code == 429
    assert second.json()["error"]["code"] == "monthly_quota_exceeded"
    assert int(second.headers["Retry-After"]) >= 1
    assert second.headers["X-Quota-Seconds-Limit"] == "3"

    # 3. Commercial unlimited monthly quota
    unlimited_key, meta = mint_key(
        client,
        admin_headers,
        name="Enterprise Unlimited",
        tier="commercial",
        unlimited_monthly_quota=True,
    )
    assert meta["monthly_audio_seconds_limit"] is None
    unlim_resp = client.post(
        "/v1/audio/transcriptions",
        headers={"Authorization": f"Bearer {unlimited_key}"},
        data={"model": "komz-max-v5"},
        files={"file": ("clip.wav", wav_2s, "audio/wav")},
    )
    assert unlim_resp.status_code == 200
    assert unlim_resp.headers["X-Quota-Seconds-Limit"] == "unlimited"


def test_speech_tts_roadmap_returns_clean_501(
    client: TestClient,
    admin_headers: dict[str, str],
) -> None:
    api_key, _ = mint_key(client, admin_headers, name="TTS Preview Key")
    auth = {"Authorization": f"Bearer {api_key}"}

    # Legacy alias komz-tts-v1 resolves to komz-tts-max-v1 and returns clean 501
    resp = client.post(
        "/v1/audio/speech",
        headers=auth,
        json={
            "model": "komz-tts-v1",
            "input": "Demat deoc'h !",
            "voice": "breizh-default",
            "response_format": "mp3",
            "speed": 1.0,
        },
    )
    assert resp.status_code == 501
    body = resp.json()
    assert body["error"]["type"] == "not_implemented_error"
    assert body["error"]["code"] == "tts_coming_soon"
    assert body["model"] == "komz-tts-max-v1"
    assert body["status"] == "open_weights"
    assert body["huggingface_url"] == "https://huggingface.co/Synapsr/komz-tts-max-v1"

    # Komz-TTS Mini v1 also returns clean 501 with its HF URL
    resp_mini = client.post(
        "/v1/audio/speech",
        headers=auth,
        json={
            "model": "komz-tts-mini-v1",
            "input": "Demat deoc'h !",
            "response_format": "wav",
        },
    )
    assert resp_mini.status_code == 501
    mini_body = resp_mini.json()
    assert mini_body["model"] == "komz-tts-mini-v1"
    assert mini_body["status"] == "open_weights"
    assert mini_body["huggingface_url"] == "https://huggingface.co/Synapsr/komz-tts-mini-v1"

    # ASR or translation model sent to /v1/audio/speech -> 400
    for wrong_model in ("komz-max-v5", "troer-max-v3"):
        wrong_cap = client.post(
            "/v1/audio/speech",
            headers=auth,
            json={"model": wrong_model, "input": "Demat !"},
        )
        assert wrong_cap.status_code == 400
        assert wrong_cap.json()["error"]["code"] == "model_not_supported_for_speech"
