"""Tests for /health, /v1/models, CORS, and OpenAPI contract."""

from __future__ import annotations

from fastapi.testclient import TestClient


def test_health_endpoint(client: TestClient) -> None:
    resp = client.get("/health")
    assert resp.status_code == 200
    body = resp.json()
    assert body["status"] == "ok"
    assert body["service"] == "komz-cloud-api"
    assert body["db"] == "ok"
    assert body["inference_backend"] == "mock"
    assert set(body["models_available"]) == {"komz-max-v4", "komz-mini-v4", "komz-pro-v4"}


def test_list_models_openai_compatible(client: TestClient) -> None:
    resp = client.get("/v1/models")
    assert resp.status_code == 200
    body = resp.json()
    assert body["object"] == "list"
    ids = [m["id"] for m in body["data"]]
    assert ids == ["komz-max-v4", "komz-mini-v4", "komz-pro-v4", "komz-tts-v1"]

    by_id = {m["id"]: m for m in body["data"]}
    assert by_id["komz-max-v4"]["object"] == "model"
    assert by_id["komz-max-v4"]["owned_by"] == "synapsr"
    assert by_id["komz-max-v4"]["komz"]["huggingface_repo"] == "Synapsr/komz-max-v4"
    assert by_id["komz-max-v4"]["komz"]["engine"] == "faster_whisper"
    assert by_id["komz-max-v4"]["komz"]["benchmarks"]["selaou_gold_wer_int8"] == 14.48
    assert by_id["komz-max-v4"]["komz"]["benchmarks"]["cv22_wer_int8"] == 4.91

    assert by_id["komz-mini-v4"]["komz"]["engine"] == "sherpa_onnx"
    assert by_id["komz-mini-v4"]["komz"]["feature_dim"] == 80

    pro_meta = by_id["komz-pro-v4"]["komz"]
    assert pro_meta["engine"] == "sherpa_onnx"
    assert pro_meta["huggingface_repo"] == "Synapsr/komz-pro-v4"
    assert pro_meta["parameters_m"] == 627
    assert pro_meta["size_mb"] == 922.7
    assert pro_meta["feature_dim"] == 128
    assert pro_meta["languages"] == ["br", "fr"]
    assert pro_meta["benchmarks"]["selaou_gold_wer_int8"] == 18.15
    assert pro_meta["benchmarks"]["selaou_gold_cer_int8"] == 9.47
    assert pro_meta["benchmarks"]["public_gold_wer_int8"] == 46.25
    assert pro_meta["benchmarks"]["public_gold_cer_int8"] == 24.36
    assert pro_meta["benchmarks"]["cv22_wer_int8"] == 20.25
    assert pro_meta["benchmarks"]["cv22_cer_int8"] == 8.50
    assert pro_meta["benchmarks"]["radio_fr_wer"] == 10.71
    assert pro_meta["benchmarks"]["hallucination_loops"] == 0

    assert by_id["komz-tts-v1"]["komz"]["capability"] == "tts"
    assert by_id["komz-tts-v1"]["komz"]["status"] == "coming_soon"


def test_get_model_and_aliases(client: TestClient) -> None:
    for alias, canonical in [
        ("komz-max", "komz-max-v4"),
        ("komz-mini", "komz-mini-v4"),
        ("komz-pro", "komz-pro-v4"),
        ("komz-pro-v3", "komz-pro-v4"),
        ("komz-tts", "komz-tts-v1"),
    ]:
        resp = client.get(f"/v1/models/{alias}")
        assert resp.status_code == 200
        assert resp.json()["id"] == canonical

    missing = client.get("/v1/models/does-not-exist")
    assert missing.status_code == 404
    err = missing.json()["error"]
    assert err["type"] == "invalid_request_error"
    assert err["code"] == "model_not_found"


def test_cors_allows_komz_origins(client: TestClient) -> None:
    for origin in (
        "https://komz.bzh",
        "https://www.komz.bzh",
        "https://console.komz.bzh",
        "https://komz.synapsr.io",
        "https://console.komz.synapsr.io",
    ):
        resp = client.options(
            "/v1/models",
            headers={
                "Origin": origin,
                "Access-Control-Request-Method": "GET",
            },
        )
        assert resp.status_code == 200
        assert resp.headers.get("access-control-allow-origin") == origin


def test_openapi_schema_exposes_expected_routes(client: TestClient) -> None:
    resp = client.get("/openapi.json")
    assert resp.status_code == 200
    paths = resp.json()["paths"]
    for expected in (
        "/health",
        "/v1/models",
        "/v1/models/{model_id}",
        "/v1/audio/transcriptions",
        "/v1/audio/speech",
        "/v1/me/usage",
        "/v1/access-requests",
        "/v1/admin/access-requests",
        "/v1/admin/access-requests/{request_id}/approve",
        "/v1/admin/access-requests/{request_id}/reject",
        "/v1/admin/keys",
        "/v1/admin/keys/{key_id}",
        "/v1/admin/usage",
    ):
        assert expected in paths
