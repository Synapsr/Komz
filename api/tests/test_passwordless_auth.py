"""Comprehensive tests for passwordless auth, sessions, self-serve keys, admin users & aliases."""

from __future__ import annotations

import re
import sqlite3
from datetime import UTC, datetime, timedelta
from pathlib import Path

from fastapi.testclient import TestClient

from komz_api.auth import hash_api_key
from komz_api.config import Settings
from komz_api.db import SQLiteRepository, utc_now_iso
from komz_api.emails import EmailService
from komz_api.main import create_app
from tests.conftest import ADMIN_TOKEN, make_wav_bytes
from tests.test_emails import TEST_RESEND_KEY, FakeResendTransport


def _extract_code_and_token(email_text: str) -> tuple[str, str]:
    code_match = re.search(r"\b(\d{6})\b", email_text)
    assert code_match is not None, f"6-digit code not found in email:\n{email_text}"
    token_match = re.search(r"/auth/verify\?token=([A-Za-z0-9_-]+)", email_text)
    assert token_match is not None, f"Magic token not found in email:\n{email_text}"
    return code_match.group(1), token_match.group(1)


def _make_auth_app(
    tmp_path: Path,
    *,
    allow_self_serve: bool = True,
    max_active_keys: int = 2,
    auth_email_limit: int = 5,
    auth_ip_limit: int = 15,
) -> tuple[TestClient, FakeResendTransport, Settings]:
    transport = FakeResendTransport()
    settings = Settings(
        db_path=tmp_path / "komz_auth.db",
        models_cache_dir=tmp_path / "models",
        admin_token=ADMIN_TOKEN,
        inference_backend="mock",
        resend_api_key=TEST_RESEND_KEY,
        allow_self_serve_free_key=allow_self_serve,
        self_serve_max_active_keys=max_active_keys,
        auth_request_rate_limit_per_15m=auth_email_limit,
        auth_request_ip_rate_limit_per_15m=auth_ip_limit,
    )
    app = create_app(settings, email_service=EmailService(settings, transport=transport))
    return TestClient(app), transport, settings


def test_legacy_sqlite_migration_adds_user_id_and_links_existing_keys(tmp_path: Path) -> None:
    db_path = tmp_path / "legacy.db"
    # Legacy database without users/auth_challenges/user_sessions and without api_keys.user_id.
    with sqlite3.connect(db_path) as conn:
        conn.executescript(
            """
            CREATE TABLE access_requests (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                email TEXT NOT NULL,
                organization TEXT,
                project_url TEXT,
                usage_type TEXT NOT NULL,
                models_json TEXT NOT NULL,
                expected_monthly_minutes INTEGER,
                notes TEXT,
                client_ip_hash TEXT,
                status TEXT NOT NULL DEFAULT 'pending',
                review_note TEXT,
                issued_key_id TEXT,
                created_at TEXT NOT NULL,
                reviewed_at TEXT
            );
            CREATE TABLE api_keys (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                key_prefix TEXT NOT NULL,
                key_hash TEXT NOT NULL UNIQUE,
                tier TEXT NOT NULL,
                owner_email TEXT,
                organization TEXT,
                rate_limit_per_hour INTEGER NOT NULL,
                monthly_audio_seconds_limit INTEGER,
                max_file_size_mb INTEGER NOT NULL,
                status TEXT NOT NULL DEFAULT 'active',
                access_request_id TEXT,
                created_at TEXT NOT NULL,
                revoked_at TEXT,
                last_used_at TEXT
            );
            """
        )
        conn.execute(
            """
            INSERT INTO api_keys (
                id, name, key_prefix, key_hash, tier, owner_email, organization,
                rate_limit_per_hour, monthly_audio_seconds_limit, max_file_size_mb,
                status, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?)
            """,
            (
                "key_legacy_1",
                "Legacy Partner Key",
                "kmz_live_legacy12",
                hash_api_key("kmz_live_legacy12_secret_value"),
                "commercial",
                "Legacy.User@Breizh.BZH",
                "Radio Breizh",
                1000,
                None,
                100,
                utc_now_iso(),
            ),
        )
        conn.commit()

    repo = SQLiteRepository(db_path)
    repo.initialize()
    try:
        user = repo.upsert_user("legacy.user@breizh.bzh", mark_login=True)
        linked = repo.link_keys_to_user(user.id, user.email)
        assert linked == 1

        user_keys = repo.list_user_api_keys(user.id)
        assert len(user_keys) == 1
        assert user_keys[0].id == "key_legacy_1"
        assert user_keys[0].user_id == user.id
    finally:
        repo.close()


def test_passwordless_code_and_magic_link_login_flow_multilingual(tmp_path: Path) -> None:
    client, transport, _settings = _make_auth_app(tmp_path)
    with client:
        # 1. Request login code with legacy "br" locale -> gracefully normalized to "fr" (no 422)
        req = client.post(
            "/v1/auth/request",
            json={"email": "Nolwenn@Breizh.BZH", "locale": "br"},
        )
        assert req.status_code == 200
        req_body = req.json()
        assert req_body == {
            "ok": True,
            "email": "nolwenn@breizh.bzh",
            "expires_in_seconds": 900,
            "email_sent": True,
        }
        assert "code" not in req_body
        assert "token" not in req_body

        assert len(transport.calls) == 1
        email_call = transport.calls[0]
        assert email_call.payload["to"] == ["nolwenn@breizh.bzh"]
        assert "Votre code de connexion" in email_call.payload["subject"]
        assert "15 minutes" in email_call.payload["html"]
        code, magic_token = _extract_code_and_token(email_call.payload["text"])

        # 2. Wrong code -> 401
        wrong_code = "000000" if code != "000000" else "111111"
        bad_verify = client.post(
            "/v1/auth/verify",
            json={"email": "nolwenn@breizh.bzh", "code": wrong_code},
        )
        assert bad_verify.status_code == 401
        assert bad_verify.json()["error"]["code"] == "invalid_auth_code"

        # 3. Valid 6-digit code -> creates user & 30-day session + cookie (normalized locale = "fr")
        verified = client.post(
            "/v1/auth/verify",
            json={"email": "nolwenn@breizh.bzh", "code": f"{code[:3]} {code[3:]}"},
        )
        assert verified.status_code == 200
        v_body = verified.json()
        assert v_body["session_token"].startswith("kmz_sess_")
        assert v_body["needs_onboarding"] is True
        assert v_body["user"]["email"] == "nolwenn@breizh.bzh"
        assert v_body["user"]["locale"] == "fr"
        assert v_body["keys"] == []
        assert "komz_session" in verified.cookies

        session_token = v_body["session_token"]

        # 4. Reusing consumed magic token fails
        reuse = client.post("/v1/auth/verify", json={"token": magic_token})
        assert reuse.status_code == 401
        assert reuse.json()["error"]["code"] == "auth_challenge_consumed"

        # 5. GET /v1/auth/me works with Bearer token AND with cookie
        me_bearer = client.get(
            "/v1/auth/me",
            headers={"Authorization": f"Bearer {session_token}"},
        )
        assert me_bearer.status_code == 200
        assert me_bearer.json()["user"]["email"] == "nolwenn@breizh.bzh"
        assert me_bearer.json()["self_serve_enabled"] is True

        me_cookie = client.get("/v1/auth/me")
        assert me_cookie.status_code == 200
        assert me_cookie.json()["user"]["id"] == v_body["user"]["id"]

        # 6. PATCH /v1/auth/me updates profile and completes onboarding
        patched = client.patch(
            "/v1/auth/me",
            headers={"Authorization": f"Bearer {session_token}"},
            json={
                "name": "Nolwenn Korbel",
                "organization": "Skol Diwan",
                "usage_type": "non_commercial",
                "locale": "fr",
                "complete_onboarding": True,
            },
        )
        assert patched.status_code == 200
        assert patched.json()["needs_onboarding"] is False
        assert patched.json()["user"]["name"] == "Nolwenn Korbel"
        assert patched.json()["user"]["organization"] == "Skol Diwan"
        assert patched.json()["user"]["usage_type"] == "non_commercial"
        assert patched.json()["user"]["onboarding_completed_at"] is not None

        # 7. Request a second login in English and verify via 1-click magic link
        transport.calls.clear()
        req2 = client.post(
            "/v1/auth/request",
            json={"email": "nolwenn@breizh.bzh", "locale": "en"},
        )
        assert req2.status_code == 200
        assert "Your sign-in code" in transport.calls[0].payload["subject"]
        _, magic_token_2 = _extract_code_and_token(transport.calls[0].payload["text"])

        verified2 = client.post("/v1/auth/verify", json={"token": magic_token_2})
        assert verified2.status_code == 200
        assert verified2.json()["needs_onboarding"] is False

        # 8. Logout revokes session
        logout = client.post(
            "/v1/auth/logout",
            headers={"Authorization": f"Bearer {session_token}"},
        )
        assert logout.status_code == 200
        assert logout.json() == {"ok": True}

        after_logout = client.get(
            "/v1/auth/me",
            headers={"Authorization": f"Bearer {session_token}"},
        )
        assert after_logout.status_code == 401
        assert after_logout.json()["error"]["code"] == "revoked_session"


def test_auth_code_max_attempts_rate_limits_and_expiry(tmp_path: Path) -> None:
    client, transport, settings = _make_auth_app(tmp_path, auth_email_limit=2, auth_ip_limit=10)
    with client:
        # Rate limit: 2 requests per 15 min per email
        for _ in range(2):
            r = client.post("/v1/auth/request", json={"email": "erwan@example.bzh"})
            assert r.status_code == 200

        blocked = client.post("/v1/auth/request", json={"email": "erwan@example.bzh"})
        assert blocked.status_code == 429
        assert blocked.json()["error"]["code"] == "auth_rate_limit_exceeded"
        assert "Retry-After" in blocked.headers

        # Max 5 invalid attempts on code
        code, _ = _extract_code_and_token(transport.calls[-1].payload["text"])
        wrong = "999999" if code != "999999" else "888888"
        for i in range(4):
            attempt = client.post(
                "/v1/auth/verify",
                json={"email": "erwan@example.bzh", "code": wrong},
            )
            assert attempt.status_code == 401, f"Attempt {i + 1} failed unexpectedly"

        fifth = client.post(
            "/v1/auth/verify",
            json={"email": "erwan@example.bzh", "code": wrong},
        )
        assert fifth.status_code == 429
        assert fifth.json()["error"]["code"] == "too_many_code_attempts"

        # Even the right code is now locked out on that challenge
        after_lock = client.post(
            "/v1/auth/verify",
            json={"email": "erwan@example.bzh", "code": code},
        )
        assert after_lock.status_code == 429

        # Expired challenge test
        r_exp = client.post("/v1/auth/request", json={"email": "expired@example.bzh"})
        assert r_exp.status_code == 200
        exp_code, exp_token = _extract_code_and_token(transport.calls[-1].payload["text"])
        past = (datetime.now(UTC) - timedelta(minutes=20)).isoformat().replace("+00:00", "Z")
        with sqlite3.connect(settings.db_path) as conn:
            conn.execute(
                "UPDATE auth_challenges SET expires_at = ? WHERE email = ?",
                (past, "expired@example.bzh"),
            )
            conn.commit()

        assert (
            client.post(
                "/v1/auth/verify",
                json={"email": "expired@example.bzh", "code": exp_code},
            ).json()["error"]["code"]
            == "auth_challenge_expired"
        )
        assert (
            client.post("/v1/auth/verify", json={"token": exp_token}).json()["error"]["code"]
            == "auth_challenge_expired"
        )


def test_self_serve_keys_limits_isolation_and_transparent_stt_studio(
    tmp_path: Path,
    admin_headers: dict[str, str],
) -> None:
    client, transport, _settings = _make_auth_app(tmp_path, max_active_keys=2)
    with client:
        # User A logs in
        req_a = client.post("/v1/auth/request", json={"email": "alice@breizh.bzh"})
        assert req_a.status_code == 200
        code_a, _ = _extract_code_and_token(transport.calls[-1].payload["text"])
        verify_a = client.post(
            "/v1/auth/verify",
            json={"email": "alice@breizh.bzh", "code": code_a},
        )
        sess_a = verify_a.json()["session_token"]
        headers_a = {"Authorization": f"Bearer {sess_a}"}

        # Without an active key, session calls return 403 no_active_api_key
        no_key_usage = client.get("/v1/me/usage", headers=headers_a)
        assert no_key_usage.status_code == 403
        assert no_key_usage.json()["error"]["code"] == "no_active_api_key"

        wav_bytes = make_wav_bytes(duration_seconds=1.5)
        no_key_stt = client.post(
            "/v1/audio/transcriptions",
            headers=headers_a,
            files={"file": ("clip.wav", wav_bytes, "audio/wav")},
            data={"model": "komz-max-v5", "language": "br"},
        )
        assert no_key_stt.status_code == 403
        assert no_key_stt.json()["error"]["code"] == "no_active_api_key"

        # Create 2 personal keys (cap = 2)
        k1 = client.post("/v1/me/keys", headers=headers_a, json={"name": "Alice Key 1"})
        assert k1.status_code == 201
        k1_body = k1.json()
        assert k1_body["api_key"].startswith("kmz_live_")
        assert k1_body["key"]["tier"] == "community_free"
        assert k1_body["key"]["owner_email"] == "alice@breizh.bzh"

        k2 = client.post("/v1/me/keys", headers=headers_a, json={"name": "Alice Key 2"})
        assert k2.status_code == 201
        k2_id = k2.json()["key"]["id"]

        # 3rd active key blocked by cap
        k3 = client.post("/v1/me/keys", headers=headers_a, json={"name": "Alice Key 3"})
        assert k3.status_code == 409
        assert k3.json()["error"]["code"] == "max_active_keys_reached"

        # Transparent Studio STT works directly via session token (defaulting to latest active key)
        stt_ok = client.post(
            "/v1/audio/transcriptions",
            headers=headers_a,
            files={"file": ("clip.wav", wav_bytes, "audio/wav")},
            data={"model": "komz-max-v5", "language": "br"},
        )
        assert stt_ok.status_code == 200
        assert "text" in stt_ok.json()
        assert "X-RateLimit-Remaining" in stt_ok.headers
        assert "X-Quota-Seconds-Used" in stt_ok.headers

        # Transparent /v1/me/usage with explicit X-Komz-Key-Id works
        usage_k1 = client.get(
            "/v1/me/usage",
            headers={**headers_a, "X-Komz-Key-Id": k1_body["key"]["id"]},
        )
        assert usage_k1.status_code == 200
        assert usage_k1.json()["api_key"]["id"] == k1_body["key"]["id"]
        assert usage_k1.json()["current_month"]["requests_count"] == 0

        usage_k2 = client.get(
            "/v1/me/usage",
            headers={**headers_a, "X-Komz-Key-Id": k2_id},
        )
        assert usage_k2.status_code == 200
        assert usage_k2.json()["current_month"]["requests_count"] == 1

        # User B logs in and cannot revoke or use Alice's keys
        assert client.post("/v1/auth/request", json={"email": "bob@breizh.bzh"}).status_code == 200
        code_b, _ = _extract_code_and_token(transport.calls[-1].payload["text"])
        verify_b = client.post("/v1/auth/verify", json={"email": "bob@breizh.bzh", "code": code_b})
        headers_b = {"Authorization": f"Bearer {verify_b.json()['session_token']}"}

        cross_delete = client.delete(f"/v1/me/keys/{k2_id}", headers=headers_b)
        assert cross_delete.status_code == 404

        cross_use = client.get("/v1/me/usage", headers={**headers_b, "X-Komz-Key-Id": k2_id})
        assert cross_use.status_code == 404

        # Alice revokes k2 -> now can create a replacement key
        del_k2 = client.delete(f"/v1/me/keys/{k2_id}", headers=headers_a)
        assert del_k2.status_code == 200
        assert del_k2.json()["status"] == "revoked"

        k3_retry = client.post("/v1/me/keys", headers=headers_a, json={"name": "Alice Key 3"})
        assert k3_retry.status_code == 201

        # Admin /v1/admin/users lists both users with key counts
        admin_users = client.get("/v1/admin/users", headers=admin_headers)
        assert admin_users.status_code == 200
        users_by_email = {u["email"]: u for u in admin_users.json()["data"]}
        assert "alice@breizh.bzh" in users_by_email
        assert users_by_email["alice@breizh.bzh"]["active_keys_count"] == 2
        assert users_by_email["alice@breizh.bzh"]["total_keys_count"] == 3
        assert users_by_email["bob@breizh.bzh"]["active_keys_count"] == 0


def test_self_serve_disabled_and_admin_key_assignment_auto_links_on_login(
    tmp_path: Path,
    admin_headers: dict[str, str],
) -> None:
    client, transport, _settings = _make_auth_app(tmp_path, allow_self_serve=False)
    with client:
        # Admin assigns a key directly to an email with send_email=True BEFORE the user ever logs in
        assigned = client.post(
            "/v1/admin/keys",
            headers=admin_headers,
            json={
                "name": "Radio Kerne Prod",
                "tier": "commercial",
                "owner_email": "Studio@RadioKerne.BZH",
                "organization": "Radio Kerne",
                "send_email": True,
            },
        )
        assert assigned.status_code == 201
        assigned_body = assigned.json()
        assert assigned_body["email_sent"] is True
        assert assigned_body["key"]["user_id"] is not None
        assert "https://console.komz.bzh" in transport.calls[-1].payload["html"]

        # Now the user signs in via passwordless email
        transport.calls.clear()
        assert (
            client.post("/v1/auth/request", json={"email": "studio@radiokerne.bzh"}).status_code
            == 200
        )
        code, _ = _extract_code_and_token(transport.calls[-1].payload["text"])
        verified = client.post(
            "/v1/auth/verify",
            json={"email": "studio@radiokerne.bzh", "code": code},
        )
        assert verified.status_code == 200
        v_body = verified.json()
        assert len(v_body["keys"]) == 1
        assert v_body["keys"][0]["id"] == assigned_body["key"]["id"]
        assert v_body["keys"][0]["tier"] == "commercial"

        # Self-serve key creation is blocked when KOMZ_ALLOW_SELF_SERVE_FREE_KEY=false
        headers = {"Authorization": f"Bearer {v_body['session_token']}"}
        blocked = client.post("/v1/me/keys", headers=headers)
        assert blocked.status_code == 403
        assert blocked.json()["error"]["code"] == "self_serve_disabled"


def test_access_requests_legacy_aliases_and_cors_headers(tmp_path: Path) -> None:
    client, _transport, _settings = _make_auth_app(tmp_path)
    with client:
        # Defensive legacy payload aliases: profile, projectUrl, message, komz-tts
        resp = client.post(
            "/v1/access-requests",
            json={
                "name": "Gwendal",
                "email": "gwendal@legacy-client.bzh",
                "profile": "non-commercial",
                "projectUrl": "https://example.bzh/tts-app",
                "message": "Interested in Breton TTS early access",
                "models": ["komz-tts"],
            },
        )
        assert resp.status_code == 201, resp.text
        data = resp.json()
        assert data["suggested_tier"] == "community_free"
        assert data["models"] == ["komz-tts-max-v1"]

        # CORS preflight from console.komz.bzh allowing X-Komz-Key-Id, Authorization, Content-Type
        preflight = client.options(
            "/v1/audio/transcriptions",
            headers={
                "Origin": "https://console.komz.bzh",
                "Access-Control-Request-Method": "POST",
                "Access-Control-Request-Headers": "Authorization, Content-Type, X-Komz-Key-Id",
            },
        )
        assert preflight.status_code == 200
        assert preflight.headers.get("access-control-allow-origin") == "https://console.komz.bzh"
        assert preflight.headers.get("access-control-allow-credentials") == "true"
        allowed = (preflight.headers.get("access-control-allow-headers") or "").lower()
        assert "x-komz-key-id" in allowed
        assert "authorization" in allowed
        assert "content-type" in allowed


def test_legacy_breton_locale_in_db_and_patch_normalizes_to_fr(tmp_path: Path) -> None:
    db_path = tmp_path / "legacy_br.db"
    repo = SQLiteRepository(db_path)
    repo.initialize()
    try:
        user = repo.upsert_user(email="legacy@bzh.org", locale="en")
        assert user.locale == "en"

        # Simulate a pre-existing database row containing legacy locale='br'
        with repo._lock:
            conn = repo._connect()
            conn.execute("UPDATE users SET locale = 'br' WHERE id = ?", (user.id,))
            conn.commit()

        reloaded = repo.get_user_by_id(user.id)
        assert reloaded is not None
        assert reloaded.locale == "fr"

        updated = repo.update_user(user.id, locale="br")
        assert updated is not None
        assert updated.locale == "fr"
    finally:
        repo.close()

