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
    assert set(body["models_available"]) == {
        "komz-max-v1.1",
        "komz-pro-v1",
        "komz-mini-v1",
        "troer-mini-v2",
    }
    assert body["gpu_worker"] == {
        "connected": False,
        "host": None,
        "device": None,
        "models": [],
    }
    assert body["translation_models"] == {
        "troer-max-v4": "gpu_only",
        "troer-pro-v1": "gpu_only",
        "troer-mini-v2": "available",
    }
    assert body["troer_loaded"] is False


def test_list_models_openai_compatible(client: TestClient) -> None:
    resp = client.get("/v1/models")
    assert resp.status_code == 200
    body = resp.json()
    assert body["object"] == "list"
    ids = [m["id"] for m in body["data"]]
    assert ids == [
        "komz-max-v1.1",
        "komz-pro-v1",
        "komz-mini-v1",
        "komz-tts-max-v1",
        "komz-tts-mini-v1",
        "troer-max-v4",
        "troer-pro-v1",
        "troer-mini-v2",
        "troer-max-v3",
    ]

    by_id = {m["id"]: m for m in body["data"]}
    assert by_id["komz-max-v1.1"]["object"] == "model"
    assert by_id["komz-max-v1.1"]["owned_by"] == "synapsr"
    assert by_id["komz-max-v1.1"]["komz"]["name"] == "Komz Max v1.1"
    assert by_id["komz-max-v1.1"]["komz"]["version"] == "1.1"
    assert by_id["komz-max-v1.1"]["komz"]["huggingface_repo"] == "Synapsr/komz-max-v1.1"
    assert (
        by_id["komz-max-v1.1"]["komz"]["huggingface_url"]
        == "https://huggingface.co/Synapsr/komz-max-v1.1"
    )
    assert by_id["komz-max-v1.1"]["komz"]["aliases"] == [
        "komz-max",
        "komz-max-v1",
        "komz-max-v1.0",
        "komz-max-v5",
        "komz-max-v0.5",
        "komz-max-v4",
    ]
    assert by_id["komz-max-v1.1"]["komz"]["languages"] == ["br", "fr"]
    assert by_id["komz-max-v1.1"]["komz"]["license"] == "MIT"
    assert by_id["komz-max-v1.1"]["komz"]["engine"] == "faster_whisper"
    assert by_id["komz-max-v1.1"]["komz"]["size_mb"] == 814.1
    max_bench = by_id["komz-max-v1.1"]["komz"]["benchmarks"]
    assert max_bench["selaou_gold_wer_int8"] == 14.42
    assert max_bench["selaou_gold_wer_fp16"] == 14.11
    assert max_bench["public_gold_wer_int8"] == 39.44
    assert max_bench["cv22_wer_int8"] == 6.30
    assert max_bench["gwenedeg_wer_fp16"] == 12.50
    assert max_bench["radio_fr_wer_fp16"] == 11.28
    assert max_bench["hallucination_loops"] == 0
    # Superseded checkpoints are aliases, not separate entries.
    assert "komz-max-v1" not in by_id
    assert "komz-max-v5" not in by_id
    assert "komz-max-v4" not in by_id

    assert by_id["komz-mini-v1"]["komz"]["name"] == "Komz Mini v1"
    assert by_id["komz-mini-v1"]["komz"]["version"] == "1.0"
    assert by_id["komz-mini-v1"]["komz"]["engine"] == "sherpa_onnx"
    assert by_id["komz-mini-v1"]["komz"]["huggingface_repo"] == "Synapsr/komz-mini-v1"
    assert by_id["komz-mini-v1"]["komz"]["license"] == "CC-BY-4.0"
    assert by_id["komz-mini-v1"]["komz"]["size_mb"] == 193.8
    assert by_id["komz-mini-v1"]["komz"]["feature_dim"] == 80
    assert by_id["komz-mini-v1"]["komz"]["languages"] == ["br"]
    assert by_id["komz-mini-v1"]["komz"]["aliases"] == [
        "komz-mini",
        "komz-mini-v0.5",
        "komz-mini-v4",
        "komz-mini-v0.4",
    ]

    pro_meta = by_id["komz-pro-v1"]["komz"]
    assert pro_meta["name"] == "Komz Pro v1"
    assert pro_meta["version"] == "1.0"
    assert pro_meta["engine"] == "sherpa_onnx"
    assert pro_meta["huggingface_repo"] == "Synapsr/komz-pro-v1"
    assert pro_meta["license"] == "CC-BY-4.0"
    assert pro_meta["parameters_m"] == 627
    assert pro_meta["size_mb"] == 922.7
    assert pro_meta["feature_dim"] == 128
    assert pro_meta["languages"] == ["br", "fr"]
    assert pro_meta["aliases"] == [
        "komz-pro",
        "komz-pro-v0.5",
        "komz-pro-v4",
        "komz-pro-v0.4",
        "komz-pro-v3",
    ]
    assert pro_meta["benchmarks"]["selaou_gold_wer_int8"] == 18.15
    assert pro_meta["benchmarks"]["selaou_gold_cer_int8"] == 9.47
    assert pro_meta["benchmarks"]["public_gold_wer_int8"] == 46.25
    assert pro_meta["benchmarks"]["public_gold_cer_int8"] == 24.36
    assert pro_meta["benchmarks"]["cv22_wer_int8"] == 20.25
    assert pro_meta["benchmarks"]["cv22_cer_int8"] == 8.50
    assert pro_meta["benchmarks"]["radio_fr_wer"] == 10.71
    assert pro_meta["benchmarks"]["hallucination_loops"] == 0

    tts_max_meta = by_id["komz-tts-max-v1"]["komz"]
    assert tts_max_meta["capability"] == "tts"
    assert tts_max_meta["status"] == "open_weights"
    assert tts_max_meta["huggingface_url"] == "https://huggingface.co/Synapsr/komz-tts-max-v1"
    assert tts_max_meta["license"] == "Apache-2.0"
    assert tts_max_meta["parameters_m"] == 1920
    assert tts_max_meta["benchmarks"]["composite_score"] == 86.3
    assert tts_max_meta["benchmarks"]["wer"] == 10.29
    assert tts_max_meta["benchmarks"]["cer"] == 3.85
    assert tts_max_meta["benchmarks"]["secs"] == 0.826
    assert tts_max_meta["benchmarks"]["dnsmos_ovrl"] == 3.35
    assert tts_max_meta["benchmarks"]["dnsmos_sig"] == 4.14
    assert "komz-tts-v1" in tts_max_meta["aliases"]
    assert "komz-tts" in tts_max_meta["aliases"]

    tts_mini_meta = by_id["komz-tts-mini-v1"]["komz"]
    assert tts_mini_meta["capability"] == "tts"
    assert tts_mini_meta["status"] == "open_weights"
    assert tts_mini_meta["huggingface_url"] == "https://huggingface.co/Synapsr/komz-tts-mini-v1"
    assert tts_mini_meta["license"] == "CC-BY-4.0"
    assert tts_mini_meta["parameters_m"] == 100
    assert tts_mini_meta["size_mb"] == 418.0
    assert tts_mini_meta["benchmarks"]["composite_score"] == 81.8
    assert tts_mini_meta["benchmarks"]["wer"] == 12.16
    assert tts_mini_meta["benchmarks"]["cer"] == 5.49
    assert tts_mini_meta["benchmarks"]["secs"] == 0.802
    assert tts_mini_meta["benchmarks"]["dnsmos_ovrl"] == 3.27
    assert tts_mini_meta["benchmarks"]["dnsmos_sig"] == 4.08

    troer_max_v4 = by_id["troer-max-v4"]["komz"]
    assert troer_max_v4["capability"] == "translation"
    assert troer_max_v4["status"] == "gpu_only"
    assert troer_max_v4["version"] == "4.0.0"
    assert troer_max_v4["huggingface_url"] == "https://huggingface.co/Synapsr/troer-max-v4"
    assert troer_max_v4["license"] == "Gemma"
    assert troer_max_v4["size_mb"] == 588.0
    assert troer_max_v4["benchmarks"]["brezhbench_chrf_pp"] == 63.73
    assert troer_max_v4["benchmarks"]["brezhbench_fast_chrf_pp"] == 62.26
    assert troer_max_v4["benchmarks"]["brezhbench_rank"] == 1
    assert troer_max_v4["benchmarks"]["breton_chrf_pp"] == 68.74
    assert troer_max_v4["benchmarks"]["br_to_fr_chrf_pp"] == 72.4
    assert troer_max_v4["benchmarks"]["fr_to_br_chrf_pp"] == 67.1
    assert troer_max_v4["benchmarks"]["gallo_chrf_pp"] == 36.4
    assert troer_max_v4["benchmarks"]["vannetais_chrf_pp"] == 53.94
    assert troer_max_v4["benchmarks"]["symbolic_grammar_fidelity_pct"] == 99.52

    troer_pro_v1 = by_id["troer-pro-v1"]["komz"]
    assert troer_pro_v1["capability"] == "translation"
    assert troer_pro_v1["status"] == "gpu_only"
    assert troer_pro_v1["version"] == "1.0.0"
    assert troer_pro_v1["huggingface_url"] == "https://huggingface.co/Synapsr/troer-pro-v1"
    assert troer_pro_v1["license"] == "Apache-2.0"
    assert troer_pro_v1["parameters_m"] == 3000
    assert troer_pro_v1["size_mb"] == 400.0
    assert troer_pro_v1["benchmarks"]["brezhbench_chrf_pp"] == 49.30
    assert troer_pro_v1["benchmarks"]["breton_chrf_pp"] == 51.69
    assert troer_pro_v1["benchmarks"]["br_to_fr_chrf_pp"] == 46.1
    assert troer_pro_v1["benchmarks"]["fr_to_br_chrf_pp"] == 54.1
    assert troer_pro_v1["benchmarks"]["gallo_chrf_pp"] == 36.2
    assert troer_pro_v1["benchmarks"]["mutations_chrf_pp"] == 75.01
    assert troer_pro_v1["benchmarks"]["symbolic_grammar_fidelity_pct"] == 99.19

    troer_mini_meta = by_id["troer-mini-v2"]["komz"]
    assert troer_mini_meta["capability"] == "translation"
    assert troer_mini_meta["status"] == "available"
    assert troer_mini_meta["version"] == "2.0.1"
    assert troer_mini_meta["huggingface_url"] == "https://huggingface.co/Synapsr/troer-mini-v2"
    assert troer_mini_meta["license"] == "MIT"
    assert troer_mini_meta["parameters_m"] == 484
    assert troer_mini_meta["size_mb"] == 974.9
    assert troer_mini_meta["benchmarks"]["brezhbench_chrf_pp"] == 48.44
    assert troer_mini_meta["benchmarks"]["breton_chrf_pp"] == 52.46
    assert troer_mini_meta["benchmarks"]["br_to_fr_chrf_pp"] == 67.4
    assert troer_mini_meta["benchmarks"]["fr_to_br_chrf_pp"] == 45.7
    assert troer_mini_meta["benchmarks"]["gallo_chrf_pp"] == 26.5
    assert troer_mini_meta["benchmarks"]["oral_radio_chrf_pp"] == 51.99
    assert troer_mini_meta["benchmarks"]["symbolic_grammar_fidelity_pct"] == 95.95

    troer_max_v3 = by_id["troer-max-v3"]["komz"]
    assert troer_max_v3["capability"] == "translation"
    assert troer_max_v3["status"] == "legacy"


def test_get_model_and_aliases(client: TestClient) -> None:
    for alias, canonical in [
        ("komz-max", "komz-max-v1.1"),
        ("komz-max-v1", "komz-max-v1.1"),
        ("komz-max-v1.0", "komz-max-v1.1"),
        ("komz-max-v5", "komz-max-v1.1"),
        ("komz-max-v0.5", "komz-max-v1.1"),
        ("komz-max-v4", "komz-max-v1.1"),
        ("KOMZ-MAX-V4", "komz-max-v1.1"),
        ("komz-pro", "komz-pro-v1"),
        ("komz-pro-v0.5", "komz-pro-v1"),
        ("komz-pro-v4", "komz-pro-v1"),
        ("komz-pro-v0.4", "komz-pro-v1"),
        ("komz-pro-v3", "komz-pro-v1"),
        ("komz-mini", "komz-mini-v1"),
        ("komz-mini-v0.5", "komz-mini-v1"),
        ("komz-mini-v4", "komz-mini-v1"),
        ("komz-mini-v0.4", "komz-mini-v1"),
        ("komz-tts", "komz-tts-max-v1"),
        ("komz-tts-v1", "komz-tts-max-v1"),
        ("komz-tts-max", "komz-tts-max-v1"),
        ("komz-tts-mini", "komz-tts-mini-v1"),
        ("troer-max", "troer-max-v4"),
        ("troer-pro", "troer-pro-v1"),
        ("troer-mini", "troer-mini-v2"),
        ("troer-max-v3", "troer-max-v3"),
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
        "http://localhost:4321",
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
        "/v1/public/transcribe",
        "/v1/public/transcribe/models",
        "/v1/translate",
        "/v1/public/translate",
        "/v1/public/translate/models",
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
