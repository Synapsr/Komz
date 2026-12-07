"""Tests for /v1/translate, /v1/public/translate, and /v1/public/translate/models."""

from __future__ import annotations

from pathlib import Path

from fastapi.testclient import TestClient

from komz_api.config import Settings
from komz_api.main import create_app
from tests.conftest import ADMIN_TOKEN, mint_key


def test_authenticated_translate_all_directions_and_usage(
    client: TestClient,
    admin_headers: dict[str, str],
) -> None:
    api_key, _ = mint_key(client, admin_headers, name="Translate Key")
    auth = {"Authorization": f"Bearer {api_key}"}

    # 1. BR -> FR with default model (troer-mini-v2)
    r_br_fr = client.post(
        "/v1/translate",
        headers=auth,
        json={
            "text": "Demat deoc'h holl, setu keloù an deiz e Breizh.",
            "source_lang": "br",
            "target_lang": "fr",
        },
    )
    assert r_br_fr.status_code == 200, r_br_fr.text
    body = r_br_fr.json()
    assert body["model"] == "troer-mini-v2"
    assert body["source_lang"] == "br"
    assert body["target_lang"] == "fr"
    assert "Bonjour" in body["text"]
    assert isinstance(body["latency_ms"], int) and body["latency_ms"] >= 1
    assert body["usage"]["input_chars"] == len("Demat deoc'h holl, setu keloù an deiz e Breizh.")
    assert body["usage"]["output_chars"] == len(body["text"])
    assert r_br_fr.headers["X-RateLimit-Limit"] == "60"
    assert r_br_fr.headers["X-RateLimit-Remaining"] == "59"
    assert "X-Komz-Latency-Ms" in r_br_fr.headers

    # 2. FR -> BR-GWENEDEG & FR -> GALO (via fr-gallo alias) with optional glossary
    r_gwen = client.post(
        "/v1/translate",
        headers=auth,
        json={
            "text": "Bonjour à Vannes.",
            "source_lang": "fr",
            "target_lang": "br-gwenedeg",
            "model": "troer-mini",
            "glossary": "Vannes=Gwened",
        },
    )
    assert r_gwen.status_code == 200, r_gwen.text
    assert r_gwen.json()["model"] == "troer-mini-v2"
    assert r_gwen.json()["target_lang"] == "br-gwenedeg"

    r_galo = client.post(
        "/v1/translate",
        headers=auth,
        json={
            "text": "Il fait beau aujourd'hui.",
            "source_lang": "fr",
            "target_lang": "fr-gallo",
        },
    )
    assert r_galo.status_code == 200, r_galo.text
    assert r_galo.json()["target_lang"] == "galo"

    # Verify SQLite usage recorded under /v1/me/usage
    usage = client.get("/v1/me/usage", headers=auth)
    assert usage.status_code == 200
    usage_body = usage.json()
    assert usage_body["current_month"]["requests_count"] == 3
    by_model = {item["model_id"]: item for item in usage_body["by_model"]}
    assert by_model["troer-mini-v2"]["requests_count"] == 3


def test_translate_validation_auth_and_gpu_only_503(
    client: TestClient,
    admin_headers: dict[str, str],
) -> None:
    # Unauthenticated -> 401
    unauth = client.post(
        "/v1/translate",
        json={"text": "Demat", "source_lang": "br", "target_lang": "fr"},
    )
    assert unauth.status_code == 401

    api_key, _ = mint_key(client, admin_headers, name="Validation Translate Key")
    auth = {"Authorization": f"Bearer {api_key}"}

    # Empty text -> 400
    empty = client.post(
        "/v1/translate",
        headers=auth,
        json={"text": "   ", "source_lang": "br", "target_lang": "fr"},
    )
    assert empty.status_code == 400
    assert empty.json()["error"]["code"] == "empty_text"

    # Exceeds 2000 chars -> 400
    too_long = client.post(
        "/v1/translate",
        headers=auth,
        json={"text": "a" * 2001, "source_lang": "fr", "target_lang": "br"},
    )
    assert too_long.status_code == 400
    assert too_long.json()["error"]["code"] == "text_too_long"

    # Same source and target -> 400
    same_lang = client.post(
        "/v1/translate",
        headers=auth,
        json={"text": "Demat", "source_lang": "br", "target_lang": "br"},
    )
    assert same_lang.status_code == 400
    assert same_lang.json()["error"]["code"] == "identical_languages"

    # Unsupported language -> 400
    bad_lang = client.post(
        "/v1/translate",
        headers=auth,
        json={"text": "Hello", "source_lang": "de", "target_lang": "fr"},
    )
    assert bad_lang.status_code == 400
    assert bad_lang.json()["error"]["code"] == "unsupported_language"

    # ASR model sent to /v1/translate -> 400
    wrong_cap = client.post(
        "/v1/translate",
        headers=auth,
        json={"text": "Demat", "source_lang": "br", "target_lang": "fr", "model": "komz-max-v4"},
    )
    assert wrong_cap.status_code == 400
    assert wrong_cap.json()["error"]["code"] == "model_not_supported_for_translation"

    # GPU-only models NEVER silently downgrade to Mini -> clean HTTP 503
    for gpu_model in ("troer-max-v4", "troer-max", "troer-pro-v1", "troer-pro", "troer-max-v3"):
        gpu_resp = client.post(
            "/v1/translate",
            headers=auth,
            json={
                "text": "Bonjour la Bretagne.",
                "source_lang": "fr",
                "target_lang": "br",
                "model": gpu_model,
            },
        )
        assert gpu_resp.status_code == 503, (
            f"Expected 503 for {gpu_model}, got {gpu_resp.status_code}"
        )
        err = gpu_resp.json()["error"]
        assert err["code"] == "model_requires_gpu"
        assert "troer-mini-v2" in err["message"]


def test_authenticated_translate_hourly_rate_limit(
    client: TestClient,
    admin_headers: dict[str, str],
) -> None:
    api_key, _ = mint_key(client, admin_headers, name="RL Translate", rate_limit_per_hour=2)
    auth = {"Authorization": f"Bearer {api_key}"}

    for _ in range(2):
        ok = client.post(
            "/v1/translate",
            headers=auth,
            json={"text": "Demat", "source_lang": "br", "target_lang": "fr"},
        )
        assert ok.status_code == 200

    blocked = client.post(
        "/v1/translate",
        headers=auth,
        json={"text": "Demat", "source_lang": "br", "target_lang": "fr"},
    )
    assert blocked.status_code == 429
    assert blocked.json()["error"]["code"] == "rate_limit_exceeded"
    assert int(blocked.headers["Retry-After"]) >= 1
    assert blocked.headers["X-RateLimit-Remaining"] == "0"


def test_public_translate_models_and_rate_limits(tmp_path: Path) -> None:
    settings = Settings(
        db_path=tmp_path / "public_tr.db",
        models_cache_dir=tmp_path / "cache",
        admin_token=ADMIN_TOKEN,
        inference_backend="mock",
        public_translate_max_chars=400,
        public_translate_rate_limit_per_min=2,
        public_translate_rate_limit_per_day=5,
    )
    app = create_app(settings)
    with TestClient(app) as c:
        # 1. GET /v1/public/translate/models exposes the 3 Troer models cleanly
        models_resp = c.get("/v1/public/translate/models")
        assert models_resp.status_code == 200
        mbody = models_resp.json()
        assert mbody["default_model"] == "troer-mini-v2"
        assert mbody["limits"]["public_max_chars"] == 400
        by_id = {m["id"]: m for m in mbody["data"]}
        assert list(by_id.keys()) == ["troer-max-v4", "troer-pro-v1", "troer-mini-v2"]
        assert by_id["troer-mini-v2"]["available"] is True
        assert by_id["troer-pro-v1"]["available"] is False
        assert by_id["troer-max-v4"]["available"] is False
        assert by_id["troer-max-v4"]["benchmarks"]["brezhbench_chrf_pp"] == 63.73
        assert by_id["troer-pro-v1"]["license"] == "Apache-2.0"

        # 2. Public > 400 chars rejected with 400
        too_long = c.post(
            "/v1/public/translate",
            headers={"X-Forwarded-For": "198.51.100.77"},
            json={"text": "x" * 401, "source_lang": "fr", "target_lang": "br"},
        )
        assert too_long.status_code == 400
        assert too_long.json()["error"]["code"] == "text_too_long"

        # 3. Public GPU-only model -> 503
        gpu_err = c.post(
            "/v1/public/translate",
            headers={"X-Forwarded-For": "198.51.100.77"},
            json={
                "text": "Bonjour",
                "source_lang": "fr",
                "target_lang": "br",
                "model": "troer-max-v4",
            },
        )
        assert gpu_err.status_code == 503
        assert gpu_err.json()["error"]["code"] == "model_requires_gpu"

        # 4. Public translate works without API key & enforces 2 req/min per IP
        ip_headers = {"X-Forwarded-For": "198.51.100.88"}
        for expected_rem in ("1", "0"):
            ok = c.post(
                "/v1/public/translate",
                headers=ip_headers,
                json={
                    "text": "Demat deoc'h holl, setu keloù an deiz e Breizh.",
                    "source_lang": "br",
                    "target_lang": "fr",
                },
            )
            assert ok.status_code == 200, ok.text
            assert ok.headers["X-RateLimit-Limit"] == "2"
            assert ok.headers["X-RateLimit-Remaining"] == expected_rem
            assert ok.headers["X-RateLimit-Daily-Limit"] == "5"

        blocked = c.post(
            "/v1/public/translate",
            headers=ip_headers,
            json={"text": "Demat", "source_lang": "br", "target_lang": "fr"},
        )
        assert blocked.status_code == 429
        assert blocked.json()["error"]["code"] == "public_translate_rate_limit_exceeded"
        assert int(blocked.headers["Retry-After"]) >= 1
        assert blocked.headers["X-RateLimit-Remaining"] == "0"
