"""Tests for API key lifecycle, SHA-256 storage, access requests, and admin protection."""

from __future__ import annotations

import sqlite3
from pathlib import Path

from fastapi.testclient import TestClient

from komz_api.auth import hash_api_key
from komz_api.config import Settings
from komz_api.main import create_app
from tests.conftest import mint_key


def test_admin_auth_enforcement(client: TestClient, tmp_path: Path) -> None:
    # Missing token -> 401
    assert client.get("/v1/admin/keys").status_code == 401

    # Wrong token -> 403
    bad = client.get("/v1/admin/keys", headers={"Authorization": "Bearer wrong-token"})
    assert bad.status_code == 403
    assert bad.json()["error"]["code"] == "invalid_admin_token"

    # Unconfigured admin token -> 503
    app_no_admin = create_app(
        Settings(
            db_path=tmp_path / "no_admin.db",
            admin_token="",
            inference_backend="mock",
        )
    )
    with TestClient(app_no_admin) as c:
        resp = c.get("/v1/admin/keys", headers={"Authorization": "Bearer anything"})
        assert resp.status_code == 503
        assert resp.json()["error"]["code"] == "admin_not_configured"


def test_key_generation_stores_only_sha256_hash_and_revocation_works(
    client: TestClient,
    admin_headers: dict[str, str],
    test_settings: Settings,
) -> None:
    raw_key, key_meta = mint_key(
        client,
        admin_headers,
        name="Brest Open Source Bot",
        tier="community_free",
        owner_email="dev@breizh.org",
    )

    assert raw_key.startswith("kmz_live_")
    assert len(raw_key) == len("kmz_live_") + 32
    assert key_meta["tier"] == "community_free"
    assert key_meta["rate_limit_per_hour"] == 60
    assert key_meta["monthly_audio_seconds_limit"] == 18000
    assert key_meta["max_file_size_mb"] == 25
    assert "key_hash" not in key_meta

    # Verify DB stores only the SHA-256 hash and never the plaintext secret.
    with sqlite3.connect(test_settings.db_path) as conn:
        row = conn.execute(
            "SELECT key_prefix, key_hash FROM api_keys WHERE id = ?",
            (key_meta["id"],),
        ).fetchone()
        assert row is not None
        assert row[0] == key_meta["key_prefix"]
        assert row[1] == hash_api_key(raw_key)
        assert row[1] != raw_key

    # Both Authorization: Bearer and X-API-Key work on /v1/me/usage
    r_bearer = client.get("/v1/me/usage", headers={"Authorization": f"Bearer {raw_key}"})
    assert r_bearer.status_code == 200
    assert r_bearer.json()["api_key"]["id"] == key_meta["id"]

    r_header = client.get("/v1/me/usage", headers={"X-API-Key": raw_key})
    assert r_header.status_code == 200
    assert r_header.json()["api_key"]["key_prefix"] == key_meta["key_prefix"]

    # Listing keys via admin never returns plaintext or hash
    listed = client.get("/v1/admin/keys", headers=admin_headers)
    assert listed.status_code == 200
    keys_data = listed.json()["data"]
    assert len(keys_data) == 1
    assert "key_hash" not in keys_data[0]
    assert "api_key" not in keys_data[0]

    # Revoke key -> subsequent requests fail with 401 revoked_api_key
    revoked = client.delete(f"/v1/admin/keys/{key_meta['id']}", headers=admin_headers)
    assert revoked.status_code == 200
    assert revoked.json()["status"] == "revoked"

    after_revoke = client.get("/v1/me/usage", headers={"Authorization": f"Bearer {raw_key}"})
    assert after_revoke.status_code == 401
    assert after_revoke.json()["error"]["code"] == "revoked_api_key"


def test_access_request_approval_and_rejection_flow(
    client: TestClient,
    admin_headers: dict[str, str],
) -> None:
    # 1. Open-source request -> defaults to community_free tier on approval
    req_os = client.post(
        "/v1/access-requests",
        json={
            "name": "Yannick Le Gall",
            "email": "yannick@bzh-oss.org",
            "organization": "Radio Breizh Open",
            "project_url": "https://github.com/example/radio-breizh",
            "usage_type": "open_source",
            "models": ["komz-max", "komz-mini-v4"],
            "expected_monthly_minutes": 120,
            "notes": "Subtitling Breton podcasts under MIT license.",
        },
        headers={"X-Forwarded-For": "203.0.113.10"},
    )
    assert req_os.status_code == 201
    os_data = req_os.json()
    assert os_data["status"] == "pending"
    assert os_data["suggested_tier"] == "community_free"
    assert os_data["models"] == ["komz-max-v1.1", "komz-mini-v1"]

    # 2. Commercial request -> defaults to commercial tier on approval
    req_comm = client.post(
        "/v1/access-requests",
        json={
            "name": "Claire Morvan",
            "email": "claire@media-corp.fr",
            "organization": "Media Corp",
            "usage_type": "commercial",
            "models": ["komz-max-v4", "komz-pro-v4"],
            "expected_monthly_minutes": 50000,
        },
        headers={"X-Forwarded-For": "203.0.113.11"},
    )
    assert req_comm.status_code == 201
    comm_id = req_comm.json()["id"]
    assert req_comm.json()["suggested_tier"] == "commercial"
    assert req_comm.json()["models"] == ["komz-max-v1.1", "komz-pro-v1"]

    # Filter pending
    pending = client.get("/v1/admin/access-requests?status=pending", headers=admin_headers)
    assert pending.status_code == 200
    assert len(pending.json()["data"]) == 2

    # Approve open-source request
    approved = client.post(
        f"/v1/admin/access-requests/{os_data['id']}/approve",
        headers=admin_headers,
        json={"review_note": "Approved for open-source radio archive"},
    )
    assert approved.status_code == 200
    approved_body = approved.json()
    assert approved_body["access_request"]["status"] == "approved"
    assert approved_body["key"]["tier"] == "community_free"
    assert approved_body["api_key"].startswith("kmz_live_")

    # Issued key immediately works
    me = client.get("/v1/me/usage", headers={"X-API-Key": approved_body["api_key"]})
    assert me.status_code == 200
    assert me.json()["api_key"]["tier"] == "community_free"

    # Re-approving returns 409
    dup = client.post(
        f"/v1/admin/access-requests/{os_data['id']}/approve",
        headers=admin_headers,
    )
    assert dup.status_code == 409

    # Reject commercial request
    rejected = client.post(
        f"/v1/admin/access-requests/{comm_id}/reject",
        headers=admin_headers,
        json={"review_note": "Pending commercial contract signature"},
    )
    assert rejected.status_code == 200
    assert rejected.json()["access_request"]["status"] == "rejected"

    # Verify status filtering
    assert (
        len(
            client.get(
                "/v1/admin/access-requests?status=approved", headers=admin_headers
            ).json()["data"]
        )
        == 1
    )
    assert (
        len(
            client.get(
                "/v1/admin/access-requests?status=rejected", headers=admin_headers
            ).json()["data"]
        )
        == 1
    )


def test_public_access_request_ip_rate_limit(client: TestClient) -> None:
    payload = {
        "name": "Spam Tester",
        "email": "tester@example.com",
        "usage_type": "non_commercial",
        "models": ["komz-mini-v4"],
    }
    headers = {"X-Forwarded-For": "198.51.100.42"}
    # Fixture configures access_request_rate_limit_per_hour=3
    for _ in range(3):
        resp = client.post("/v1/access-requests", json=payload, headers=headers)
        assert resp.status_code == 201

    blocked = client.post("/v1/access-requests", json=payload, headers=headers)
    assert blocked.status_code == 429
    assert "Retry-After" in blocked.headers
    assert blocked.json()["error"]["code"] == "access_request_rate_limit_exceeded"


def test_access_request_accepts_tts_and_troer_models_and_aliases(client: TestClient) -> None:
    resp = client.post(
        "/v1/access-requests",
        json={
            "name": "Maelig Kerne",
            "email": "maelig@brezhoneg.bzh",
            "usage_type": "open_source",
            "models": [
                "komz-tts-max-v1",
                "komz-tts-mini-v1",
                "troer-max-v4",
                "troer-pro-v1",
                "troer-mini-v2",
                "komz-tts-v1",
                "troer-max",
                "troer-pro",
            ],
        },
        headers={"X-Forwarded-For": "203.0.113.55"},
    )
    assert resp.status_code == 201, resp.text
    assert resp.json()["models"] == [
        "komz-tts-max-v1",
        "komz-tts-mini-v1",
        "troer-max-v4",
        "troer-pro-v1",
        "troer-mini-v2",
    ]
