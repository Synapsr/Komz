"""Tests for Resend transactional email integration (strictly mocked, zero network calls)."""

from __future__ import annotations

import io
import json
import logging
import urllib.error
import urllib.request
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient

from komz_api.config import Settings
from komz_api.emails import RESEND_API_URL, EmailService
from komz_api.main import create_app
from tests.conftest import ADMIN_TOKEN

TEST_RESEND_KEY = "re_test_super_secret_resend_key_987654"


@dataclass
class RecordedCall:
    url: str
    headers: dict[str, str]
    payload: dict[str, Any]
    timeout: float


class FakeResendTransport:
    """In-memory HTTP transport double for Resend API calls."""

    def __init__(
        self,
        *,
        status_code: int = 200,
        body: str = '{"id": "email_test_123"}',
        exc: Exception | None = None,
    ) -> None:
        self.status_code = status_code
        self.body = body
        self.exc = exc
        self.calls: list[RecordedCall] = []

    def __call__(
        self,
        url: str,
        headers: dict[str, str],
        payload: dict[str, Any],
        timeout: float,
    ) -> tuple[int, str]:
        self.calls.append(
            RecordedCall(
                url=url,
                headers=dict(headers),
                payload=dict(payload),
                timeout=timeout,
            )
        )
        if self.exc is not None:
            raise self.exc
        return self.status_code, self.body


def _make_settings(
    tmp_path: Path,
    *,
    resend_api_key: str = TEST_RESEND_KEY,
    admin_notify_email: str = "contact@synapsr.io",
) -> Settings:
    return Settings(
        db_path=tmp_path / "komz_emails.db",
        models_cache_dir=tmp_path / "models",
        admin_token=ADMIN_TOKEN,
        inference_backend="mock",
        resend_api_key=resend_api_key,
        admin_notify_email=admin_notify_email,
    )


def test_settings_from_env_email_defaults_and_overrides(monkeypatch: pytest.MonkeyPatch) -> None:
    for var in (
        "RESEND_API_KEY",
        "KOMZ_EMAIL_FROM",
        "KOMZ_EMAIL_REPLY_TO",
        "KOMZ_ADMIN_NOTIFY_EMAIL",
        "KOMZ_CONSOLE_URL",
    ):
        monkeypatch.delenv(var, raising=False)

    defaults = Settings.from_env()
    assert defaults.resend_api_key == ""
    assert defaults.email_from == "Komz Cloud <komz@lumy.agency>"
    assert defaults.email_reply_to == "contact@synapsr.io"
    assert defaults.admin_notify_email == "contact@synapsr.io"
    assert defaults.console_url == "https://console.komz.bzh"

    monkeypatch.setenv("RESEND_API_KEY", "re_env_key_123")
    monkeypatch.setenv("KOMZ_EMAIL_FROM", "Komz <hello@lumy.agency>")
    monkeypatch.setenv("KOMZ_EMAIL_REPLY_TO", "support@synapsr.io")
    monkeypatch.setenv("KOMZ_ADMIN_NOTIFY_EMAIL", "")
    monkeypatch.setenv("KOMZ_CONSOLE_URL", "https://console.staging.komz.bzh")

    custom = Settings.from_env()
    assert custom.resend_api_key == "re_env_key_123"
    assert custom.email_from == "Komz <hello@lumy.agency>"
    assert custom.email_reply_to == "support@synapsr.io"
    assert custom.admin_notify_email == ""
    assert custom.console_url == "https://console.staging.komz.bzh"


def test_emails_cleanly_disabled_when_resend_key_empty(
    tmp_path: Path,
    admin_headers: dict[str, str],
) -> None:
    transport = FakeResendTransport()
    settings = _make_settings(tmp_path, resend_api_key="")
    app = create_app(settings, email_service=EmailService(settings, transport=transport))

    with TestClient(app) as client:
        req = client.post(
            "/v1/access-requests",
            json={
                "name": "Nolwenn",
                "email": "nolwenn@example.bzh",
                "usage_type": "open_source",
                "models": ["komz-mini-v4"],
            },
        )
        assert req.status_code == 201
        req_body = req.json()
        assert req_body["notifications"] == {
            "requester_email_sent": False,
            "admin_email_sent": False,
        }

        approved = client.post(
            f"/v1/admin/access-requests/{req_body['id']}/approve",
            headers=admin_headers,
        )
        assert approved.status_code == 200
        approved_body = approved.json()
        assert approved_body["email_sent"] is False
        assert "email_error" not in approved_body

    assert transport.calls == []


def test_access_request_sends_requester_and_admin_emails(tmp_path: Path) -> None:
    transport = FakeResendTransport()
    settings = _make_settings(tmp_path)
    app = create_app(settings, email_service=EmailService(settings, transport=transport))

    with TestClient(app) as client:
        resp = client.post(
            "/v1/access-requests",
            json={
                "name": "Yannick <script>alert(1)</script>",
                "email": "yannick@radio-breizh.org",
                "organization": "Radio Breizh Open",
                "project_url": "https://github.com/example/radio-breizh",
                "usage_type": "open_source",
                "models": ["komz-max-v5", "komz-pro-v4"],
                "expected_monthly_minutes": 180,
                "notes": "Sous-titrage libre de podcasts bretons.",
            },
        )
        assert resp.status_code == 201
        body = resp.json()
        assert body["status"] == "pending"
        assert body["suggested_tier"] == "community_free"
        assert body["notifications"] == {
            "requester_email_sent": True,
            "admin_email_sent": True,
        }

    assert len(transport.calls) == 2

    requester_call, admin_call = transport.calls

    # Common Resend headers & sender checks
    for call in (requester_call, admin_call):
        assert call.url == RESEND_API_URL
        assert call.headers["Authorization"] == f"Bearer {TEST_RESEND_KEY}"
        assert call.headers["Content-Type"] == "application/json"
        assert call.headers["User-Agent"] == "komz-cloud-api/0.1.0"
        assert call.payload["from"] == "Komz Cloud <komz@lumy.agency>"
        assert call.timeout > 0

    # 1. Requester acknowledgement
    assert requester_call.payload["to"] == ["yannick@radio-breizh.org"]
    assert requester_call.payload["reply_to"] == "contact@synapsr.io"
    assert requester_call.payload["subject"] == "[Komz Cloud] Demande d’accès API bien reçue"
    assert body["id"] in requester_call.payload["html"]
    assert body["id"] in requester_call.payload["text"]
    assert "komz-max-v1" in requester_call.payload["html"]
    assert "komz-pro-v0.5" in requester_call.payload["text"]
    assert "https://console.komz.bzh" in requester_call.payload["html"]
    assert "https://komz.bzh/fr/cloud/" in requester_call.payload["html"]
    # XSS escaping check
    assert "<script>" not in requester_call.payload["html"]
    assert "&lt;script&gt;" in requester_call.payload["html"]

    # 2. Admin notification
    assert admin_call.payload["to"] == ["contact@synapsr.io"]
    assert admin_call.payload["subject"].startswith(
        "[Komz Cloud] Nouvelle demande API (open_source) — Yannick"
    )
    assert "Radio Breizh Open" in admin_call.payload["html"]
    assert "https://github.com/example/radio-breizh" in admin_call.payload["html"]
    assert "Sous-titrage libre de podcasts bretons." in admin_call.payload["text"]
    assert "https://console.komz.bzh/admin" in admin_call.payload["html"]
    assert "https://console.komz.bzh/admin" in admin_call.payload["text"]
    assert body["id"] in admin_call.payload["text"]


def test_admin_notification_skipped_when_admin_email_empty(tmp_path: Path) -> None:
    transport = FakeResendTransport()
    settings = _make_settings(tmp_path, admin_notify_email="")
    app = create_app(settings, email_service=EmailService(settings, transport=transport))

    with TestClient(app) as client:
        resp = client.post(
            "/v1/access-requests",
            json={
                "name": "Gwen",
                "email": "gwen@example.org",
                "usage_type": "non_commercial",
                "models": ["komz-mini-v4"],
            },
        )
        assert resp.status_code == 201
        assert resp.json()["notifications"] == {
            "requester_email_sent": True,
            "admin_email_sent": False,
        }

    assert len(transport.calls) == 1
    assert transport.calls[0].payload["to"] == ["gwen@example.org"]


def test_approve_sends_api_key_email_and_supports_opt_out(
    tmp_path: Path,
    admin_headers: dict[str, str],
) -> None:
    transport = FakeResendTransport()
    settings = _make_settings(tmp_path)
    app = create_app(settings, email_service=EmailService(settings, transport=transport))

    with TestClient(app) as client:
        req1 = client.post(
            "/v1/access-requests",
            json={
                "name": "Erwan",
                "email": "erwan@openbreizh.org",
                "usage_type": "open_source",
                "models": ["komz-max-v5"],
            },
            headers={"X-Forwarded-For": "198.51.100.1"},
        )
        assert req1.status_code == 201
        req1_id = req1.json()["id"]

        req2 = client.post(
            "/v1/access-requests",
            json={
                "name": "Morgane",
                "email": "morgane@corp.bzh",
                "usage_type": "commercial",
                "models": ["komz-pro-v4"],
            },
            headers={"X-Forwarded-For": "198.51.100.2"},
        )
        assert req2.status_code == 201
        req2_id = req2.json()["id"]

        transport.calls.clear()

        # Approve req1 with default send_email=True
        approved1 = client.post(
            f"/v1/admin/access-requests/{req1_id}/approve",
            headers=admin_headers,
            json={"review_note": "Bienvenue dans Komz Cloud !"},
        )
        assert approved1.status_code == 200
        body1 = approved1.json()
        assert body1["email_sent"] is True
        assert "email_error" not in body1
        raw_key = body1["api_key"]

        assert len(transport.calls) == 1
        call = transport.calls[0]
        assert call.payload["from"] == "Komz Cloud <komz@lumy.agency>"
        assert call.payload["to"] == ["erwan@openbreizh.org"]
        assert call.payload["reply_to"] == "contact@synapsr.io"
        assert call.payload["subject"] == "[Komz Cloud] Votre clé API est prête"

        for content in (call.payload["html"], call.payload["text"]):
            assert raw_key in content
            assert "community_free" in content
            assert "60 requêtes / heure" in content
            assert "300 minutes audio / mois" in content
            assert "25 Mo" in content
            assert "https://api.komz.bzh/v1" in content
            assert "https://console.komz.bzh/keys" in content
            assert "komz-mini-v0.5" in content
            assert "komz-pro-v0.5" in content
            assert "komz-max-v1" in content
            assert "curl" in content
            assert "OpenAI" in content
            assert "Bienvenue dans Komz Cloud !" in content

        # Approve req2 with send_email=False
        transport.calls.clear()
        approved2 = client.post(
            f"/v1/admin/access-requests/{req2_id}/approve",
            headers=admin_headers,
            json={"unlimited_monthly_quota": True, "send_email": False},
        )
        assert approved2.status_code == 200
        assert approved2.json()["email_sent"] is False
        assert transport.calls == []


def test_reject_sends_courteous_email_with_review_note(
    tmp_path: Path,
    admin_headers: dict[str, str],
) -> None:
    transport = FakeResendTransport()
    settings = _make_settings(tmp_path)
    app = create_app(settings, email_service=EmailService(settings, transport=transport))

    with TestClient(app) as client:
        req = client.post(
            "/v1/access-requests",
            json={
                "name": "Loïc",
                "email": "loic@example.fr",
                "usage_type": "commercial",
                "models": ["komz-max-v5"],
            },
        )
        assert req.status_code == 201
        req_id = req.json()["id"]
        transport.calls.clear()

        rejected = client.post(
            f"/v1/admin/access-requests/{req_id}/reject",
            headers=admin_headers,
            json={"review_note": "Merci de préciser le volume mensuel estimé."},
        )
        assert rejected.status_code == 200
        body = rejected.json()
        assert body["access_request"]["status"] == "rejected"
        assert body["email_sent"] is True

    assert len(transport.calls) == 1
    call = transport.calls[0]
    assert call.payload["from"] == "Komz Cloud <komz@lumy.agency>"
    assert call.payload["to"] == ["loic@example.fr"]
    assert call.payload["reply_to"] == "contact@synapsr.io"
    for content in (call.payload["html"], call.payload["text"]):
        assert "Merci de préciser le volume mensuel estimé." in content
        assert "contact@synapsr.io" in content


def test_admin_create_key_optional_email_delivery(
    tmp_path: Path,
    admin_headers: dict[str, str],
) -> None:
    transport = FakeResendTransport()
    settings = _make_settings(tmp_path)
    app = create_app(settings, email_service=EmailService(settings, transport=transport))

    with TestClient(app) as client:
        # Default send_email=False does not send
        r1 = client.post(
            "/v1/admin/keys",
            headers=admin_headers,
            json={
                "name": "Internal CI Key",
                "tier": "community_free",
                "owner_email": "ci@example.org",
            },
        )
        assert r1.status_code == 201
        assert r1.json()["email_sent"] is False
        assert transport.calls == []

        # Explicit send_email=True with owner_email sends key delivery email
        r2 = client.post(
            "/v1/admin/keys",
            headers=admin_headers,
            json={
                "name": "Partner Commercial",
                "tier": "commercial",
                "owner_email": "partner@media.bzh",
                "unlimited_monthly_quota": True,
                "send_email": True,
            },
        )
        assert r2.status_code == 201
        body2 = r2.json()
        assert body2["email_sent"] is True
        assert len(transport.calls) == 1
        call = transport.calls[0]
        assert call.payload["to"] == ["partner@media.bzh"]
        assert body2["api_key"] in call.payload["html"]
        assert "Illimité" in call.payload["html"]
        assert "commercial" in call.payload["text"]


def test_resend_http_500_and_network_errors_never_fail_routes_or_leak_secrets(
    tmp_path: Path,
    admin_headers: dict[str, str],
    caplog: pytest.LogCaptureFixture,
) -> None:
    # 1. HTTP 500 response from Resend
    failing_500 = FakeResendTransport(
        status_code=500,
        body=json.dumps({"message": f"Upstream boom {TEST_RESEND_KEY}"}),
    )
    settings = _make_settings(tmp_path)
    app = create_app(settings, email_service=EmailService(settings, transport=failing_500))

    with caplog.at_level(logging.WARNING, logger="komz_api.emails"), TestClient(app) as client:
        req = client.post(
            "/v1/access-requests",
            json={
                "name": "Soizic",
                "email": "soizic@example.bzh",
                "usage_type": "open_source",
                "models": ["komz-mini-v4"],
            },
            headers={"X-Forwarded-For": "198.51.100.10"},
        )
        assert req.status_code == 201
        req_data = req.json()
        assert req_data["notifications"] == {
            "requester_email_sent": False,
            "admin_email_sent": False,
        }

        approved = client.post(
            f"/v1/admin/access-requests/{req_data['id']}/approve",
            headers=admin_headers,
        )
        assert approved.status_code == 200
        approved_data = approved.json()
        assert approved_data["email_sent"] is False
        assert "500" in approved_data["email_error"]
        assert TEST_RESEND_KEY not in approved_data["email_error"]
        raw_api_key = approved_data["api_key"]

        # Key was still minted and works despite email failure
        me = client.get("/v1/me/usage", headers={"Authorization": f"Bearer {raw_api_key}"})
        assert me.status_code == 200

    # 2. Network exception (URLError) during reject
    failing_net = FakeResendTransport(exc=urllib.error.URLError("DNS lookup failed"))
    app_net = create_app(
        _make_settings(tmp_path / "net"),
        email_service=EmailService(_make_settings(tmp_path / "net"), transport=failing_net),
    )
    with caplog.at_level(logging.WARNING, logger="komz_api.emails"), TestClient(app_net) as client:
        req2 = client.post(
            "/v1/access-requests",
            json={
                "name": "Mael",
                "email": "mael@example.bzh",
                "usage_type": "commercial",
                "models": ["komz-pro-v4"],
            },
        )
        assert req2.status_code == 201
        rejected = client.post(
            f"/v1/admin/access-requests/{req2.json()['id']}/reject",
            headers=admin_headers,
            json={"review_note": "Incomplete form"},
        )
        assert rejected.status_code == 200
        assert rejected.json()["email_sent"] is False
        assert "network error" in rejected.json()["email_error"].lower()

    # Verify warnings were logged without leaking Resend key or user API key
    combined_logs = "\n".join(rec.getMessage() for rec in caplog.records)
    assert combined_logs
    assert TEST_RESEND_KEY not in combined_logs
    assert raw_api_key not in combined_logs
    assert "kmz_live_" not in combined_logs


def test_default_urllib_transport_success_and_http_error(
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    captured_requests: list[urllib.request.Request] = []

    class _FakeResp:
        status = 200

        def read(self) -> bytes:
            return b'{"id": "re_msg_42"}'

        def __enter__(self) -> _FakeResp:
            return self

        def __exit__(self, *_args: Any) -> None:
            return None

    def _fake_urlopen(req: urllib.request.Request, timeout: float = 0) -> _FakeResp:
        captured_requests.append(req)
        return _FakeResp()

    monkeypatch.setattr(urllib.request, "urlopen", _fake_urlopen)

    service = EmailService(_make_settings(tmp_path))
    ok = service.send_email(
        to=["user@example.org"],
        subject="Test subject",
        html_body="<p>Hello</p>",
        text_body="Hello",
    )
    assert ok.sent is True
    assert ok.email_id == "re_msg_42"
    assert len(captured_requests) == 1
    sent_req = captured_requests[0]
    assert sent_req.full_url == RESEND_API_URL
    assert sent_req.get_header("Authorization") == f"Bearer {TEST_RESEND_KEY}"
    assert sent_req.get_header("User-agent") == "komz-cloud-api/0.1.0"

    def _failing_urlopen(req: urllib.request.Request, timeout: float = 0) -> Any:
        raise urllib.error.HTTPError(
            req.full_url,
            502,
            "Bad Gateway",
            hdrs=None,  # type: ignore[arg-type]
            fp=io.BytesIO(b'{"message": "Resend temporarily unavailable"}'),
        )

    monkeypatch.setattr(urllib.request, "urlopen", _failing_urlopen)
    fail = service.send_email(
        to=["user@example.org"],
        subject="Test subject",
        html_body="<p>Hello</p>",
        text_body="Hello",
    )
    assert fail.sent is False
    assert fail.error is not None
    assert "502" in fail.error
    assert "Resend temporarily unavailable" in fail.error
