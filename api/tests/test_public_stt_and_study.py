"""Tests for POST /v1/public/transcribe and the CNRS qualitative study API."""

from __future__ import annotations

import csv
import io
import json
from pathlib import Path

from fastapi.testclient import TestClient

from komz_api.config import Settings
from komz_api.main import create_app
from tests.conftest import ADMIN_TOKEN, make_wav_bytes

STUDY_ADMIN_TOKEN = "melanie-cnrs-study-secret-token-2026"


def _sample_valid_answers() -> dict[str, object]:
    return {
        "role": "teacher",
        "role_detail": "Classe maternelle bilingue Diwan",
        "breton_usage": "native_or_daily",
        "tested_tool": "voice_web",
        "positive_impacts": "Préparer des supports écrits en breton plus rapidement.",
        "negative_risks": "Risque de standardisation excessive au détriment des dialectes.",
        "profession_changes": "Gain de temps pour la prise de notes après les échanges.",
        "dialect_and_limits": "Bonne reconnaissance en Léon, quelques hésitations en vannetais.",
        "safeguards": "Logiciel libre, fonctionnement local et gouvernance communautaire.",
        "free_comment": "Merci pour cette démarche de recherche ouverte.",
    }


def test_public_transcribe_success_validation_and_limits(tmp_path: Path) -> None:
    settings = Settings(
        db_path=tmp_path / "public_stt.db",
        models_cache_dir=tmp_path / "cache",
        admin_token=ADMIN_TOKEN,
        inference_backend="mock",
        public_transcribe_rate_limit_per_min=2,
        public_transcribe_rate_limit_per_day=3,
        public_transcribe_max_file_size_mb=1,
        public_transcribe_max_duration_seconds=5,
    )
    app = create_app(settings)
    with TestClient(app) as client:
        wav_ok = make_wav_bytes(duration_seconds=1.5)

        # 1. Default Breton transcription without any API key
        r_br = client.post(
            "/v1/public/transcribe",
            headers={"X-Forwarded-For": "203.0.113.10"},
            files={"file": ("sample.wav", wav_ok, "audio/wav")},
        )
        assert r_br.status_code == 200, r_br.text
        body = r_br.json()
        assert isinstance(body["text"], str) and len(body["text"]) > 0
        assert body["language"] == "br"
        assert body["duration_seconds"] == 1.5
        assert isinstance(body["latency_ms"], int) and body["latency_ms"] >= 1
        assert r_br.headers["X-RateLimit-Limit"] == "2"
        assert r_br.headers["X-RateLimit-Remaining"] == "1"
        assert r_br.headers["X-RateLimit-Daily-Limit"] == "3"
        assert r_br.headers["X-RateLimit-Daily-Remaining"] == "2"
        assert "X-Komz-Latency-Ms" in r_br.headers

        # 2. Explicit French transcription
        r_fr = client.post(
            "/v1/public/transcribe",
            headers={"X-Forwarded-For": "203.0.113.10"},
            files={"file": ("sample_fr.wav", wav_ok, "audio/wav")},
            data={"language": "fr"},
        )
        assert r_fr.status_code == 200, r_fr.text
        assert r_fr.json()["language"] == "fr"
        assert r_fr.headers["X-RateLimit-Remaining"] == "0"

        # 3. Third request in same minute -> 429 rate limited
        r_rl = client.post(
            "/v1/public/transcribe",
            headers={"X-Forwarded-For": "203.0.113.10"},
            files={"file": ("sample.wav", wav_ok, "audio/wav")},
        )
        assert r_rl.status_code == 429
        assert r_rl.json()["error"]["code"] == "public_transcribe_rate_limit_exceeded"
        assert int(r_rl.headers["Retry-After"]) >= 1

        # 4. Unsupported language -> 400 (does not need API key)
        r_bad_lang = client.post(
            "/v1/public/transcribe",
            headers={"X-Forwarded-For": "203.0.113.11"},
            files={"file": ("sample.wav", wav_ok, "audio/wav")},
            data={"language": "es"},
        )
        assert r_bad_lang.status_code == 400
        assert r_bad_lang.json()["error"]["code"] == "unsupported_language"

        # 5. Duration exceeding max_duration_seconds (5s) -> 400 audio_too_long
        wav_too_long = make_wav_bytes(duration_seconds=6.5)
        r_long = client.post(
            "/v1/public/transcribe",
            headers={"X-Forwarded-For": "203.0.113.12"},
            files={"file": ("long.wav", wav_too_long, "audio/wav")},
        )
        assert r_long.status_code == 400
        assert r_long.json()["error"]["code"] == "audio_too_long"

        # 6. File exceeding max_file_size_mb (1 MB) -> 413 file_too_large
        oversized = b"\x00" * (1024 * 1024 + 128)
        r_big = client.post(
            "/v1/public/transcribe",
            headers={"X-Forwarded-For": "203.0.113.13"},
            files={"file": ("huge.wav", oversized, "audio/wav")},
        )
        assert r_big.status_code == 413
        assert r_big.json()["error"]["code"] == "file_too_large"


def test_public_transcribe_daily_rate_limit(tmp_path: Path) -> None:
    settings = Settings(
        db_path=tmp_path / "public_stt_day.db",
        models_cache_dir=tmp_path / "cache",
        admin_token=ADMIN_TOKEN,
        inference_backend="mock",
        public_transcribe_rate_limit_per_min=10,
        public_transcribe_rate_limit_per_day=2,
    )
    app = create_app(settings)
    with TestClient(app) as client:
        wav_ok = make_wav_bytes(duration_seconds=0.8)
        headers = {"X-Forwarded-For": "203.0.113.20"}

        for _ in range(2):
            ok = client.post(
                "/v1/public/transcribe",
                headers=headers,
                files={"file": ("clip.wav", wav_ok, "audio/wav")},
            )
            assert ok.status_code == 200

        blocked = client.post(
            "/v1/public/transcribe",
            headers=headers,
            files={"file": ("clip.wav", wav_ok, "audio/wav")},
        )
        assert blocked.status_code == 429
        assert blocked.json()["error"]["code"] == "public_transcribe_daily_limit_exceeded"
        assert blocked.headers["X-RateLimit-Daily-Remaining"] == "0"


def test_study_public_seed_submission_validation_and_rate_limit(tmp_path: Path) -> None:
    settings = Settings(
        db_path=tmp_path / "study_public.db",
        models_cache_dir=tmp_path / "cache",
        admin_token=ADMIN_TOKEN,
        study_admin_token=STUDY_ADMIN_TOKEN,
        inference_backend="mock",
        study_response_rate_limit_per_hour=2,
    )
    app = create_app(settings)
    with TestClient(app) as client:
        # 1. Seeded config is exposed publicly
        get_resp = client.get("/v1/public/study")
        assert get_resp.status_code == 200, get_resp.text
        cfg = get_resp.json()
        assert cfg["is_open"] is True
        assert cfg["response_count"] == 0
        assert len(cfg["questions"]) == 10
        assert (
            "Document interne de travail très intermédiaire - proposition de présentation"
            in cfg["intro_fr"]
        )
        assert (
            "Document interne de travail très intermédiaire - proposition de présentation"
            in cfg["intro_en"]
        )
        for field in ("title_fr", "title_en", "intro_fr", "intro_en", "consent_fr", "consent_en"):
            assert "Jouitteau" not in cfg[field]
            assert "CNRS" not in cfg[field]
        question_ids = [q["id"] for q in cfg["questions"]]
        assert question_ids[0] == "role"
        assert "positive_impacts" in question_ids
        assert "negative_risks" in question_ids

        # 2. Reject without consent
        no_consent = client.post(
            "/v1/public/study/responses",
            headers={"X-Forwarded-For": "198.51.100.1"},
            json={
                "locale": "fr",
                "answers": _sample_valid_answers(),
                "tested_stt": True,
                "consent_accepted": False,
            },
        )
        assert no_consent.status_code == 400
        assert no_consent.json()["error"]["code"] == "consent_required"

        # 3. Reject missing required answer
        missing_req_answers = _sample_valid_answers()
        missing_req_answers.pop("negative_risks")
        missing_req = client.post(
            "/v1/public/study/responses",
            headers={"X-Forwarded-For": "198.51.100.1"},
            json={
                "locale": "fr",
                "answers": missing_req_answers,
                "tested_stt": False,
                "consent_accepted": True,
            },
        )
        assert missing_req.status_code == 400
        assert missing_req.json()["error"]["code"] == "missing_required_answer"

        # 4. Reject invalid choice value
        bad_choice_answers = _sample_valid_answers()
        bad_choice_answers["role"] = "unknown_role"
        bad_choice = client.post(
            "/v1/public/study/responses",
            headers={"X-Forwarded-For": "198.51.100.1"},
            json={
                "locale": "fr",
                "answers": bad_choice_answers,
                "tested_stt": True,
                "consent_accepted": True,
            },
        )
        assert bad_choice.status_code == 400
        assert bad_choice.json()["error"]["code"] == "invalid_choice_value"

        # 5. Reject invalid email
        bad_email = client.post(
            "/v1/public/study/responses",
            headers={"X-Forwarded-For": "198.51.100.1"},
            json={
                "locale": "fr",
                "answers": _sample_valid_answers(),
                "tested_stt": True,
                "consent_accepted": True,
                "contact_email": "not-an-email",
            },
        )
        assert bad_email.status_code == 400
        assert bad_email.json()["error"]["code"] == "invalid_email"

        # 6. Valid submissions work up to hourly limit (2), then 429
        ip_headers = {"X-Forwarded-For": "198.51.100.42"}
        r1 = client.post(
            "/v1/public/study/responses",
            headers=ip_headers,
            json={
                "locale": "fr",
                "answers": _sample_valid_answers(),
                "tested_stt": True,
                "consent_accepted": True,
                "contact_email": "enseignante@example.bzh",
            },
        )
        assert r1.status_code == 201, r1.text
        b1 = r1.json()
        assert b1["status"] == "recorded"
        assert b1["id"]
        assert b1["created_at"].endswith("Z")

        r2 = client.post(
            "/v1/public/study/responses",
            headers=ip_headers,
            json={
                "locale": "en",
                "answers": _sample_valid_answers(),
                "tested_stt": False,
                "consent_accepted": True,
            },
        )
        assert r2.status_code == 201

        r3 = client.post(
            "/v1/public/study/responses",
            headers=ip_headers,
            json={
                "locale": "fr",
                "answers": _sample_valid_answers(),
                "tested_stt": False,
                "consent_accepted": True,
            },
        )
        assert r3.status_code == 429
        assert r3.json()["error"]["code"] == "study_response_rate_limit_exceeded"

        # Verify response_count updated and raw IP is never stored
        after = client.get("/v1/public/study").json()
        assert after["response_count"] == 2
        stored = app.state.repo.list_study_responses()
        assert len(stored) == 2
        for rec in stored:
            assert rec.ip_hash is not None
            assert "198.51.100.42" not in rec.ip_hash
            assert len(rec.ip_hash) == 32


def test_study_admin_auth_edit_delete_and_exports(tmp_path: Path) -> None:
    settings = Settings(
        db_path=tmp_path / "study_admin.db",
        models_cache_dir=tmp_path / "cache",
        admin_token=ADMIN_TOKEN,
        study_admin_token=STUDY_ADMIN_TOKEN,
        inference_backend="mock",
        study_response_rate_limit_per_hour=20,
    )
    app = create_app(settings)
    with TestClient(app) as client:
        # 1. Auth checks: missing -> 401, wrong -> 403
        assert client.get("/v1/admin/study/config").status_code == 401
        assert (
            client.get(
                "/v1/admin/study/config",
                headers={"X-Study-Token": "wrong-token"},
            ).status_code
            == 403
        )

        # 2. Both KOMZ_STUDY_ADMIN_TOKEN (via X-Study-Token) and KOMZ_API_ADMIN_TOKEN (Bearer) work
        study_headers = {"X-Study-Token": STUDY_ADMIN_TOKEN}
        admin_bearer = {"Authorization": f"Bearer {ADMIN_TOKEN}"}

        cfg_via_study = client.get("/v1/admin/study/config", headers=study_headers)
        assert cfg_via_study.status_code == 200
        cfg_via_admin = client.get("/v1/admin/study/config", headers=admin_bearer)
        assert cfg_via_admin.status_code == 200

        # 3. Record an initial response under default schema
        first_submit = client.post(
            "/v1/public/study/responses",
            headers={"X-Forwarded-For": "198.51.100.90"},
            json={
                "locale": "fr",
                "answers": _sample_valid_answers(),
                "tested_stt": True,
                "consent_accepted": True,
                "contact_email": "first@example.bzh",
            },
        )
        assert first_submit.status_code == 201
        first_id = first_submit.json()["id"]

        # 4. Researcher updates config: closes study first
        current = cfg_via_study.json()
        closed_payload = {
            "title_fr": "Étude CNRS — Mise à jour",
            "title_en": "CNRS Study — Updated",
            "intro_fr": current["intro_fr"],
            "intro_en": current["intro_en"],
            "consent_fr": current["consent_fr"],
            "consent_en": current["consent_en"],
            "is_open": False,
            "questions": [
                {
                    "id": "contexts",
                    "type": "multi_choice",
                    "required": True,
                    "label_fr": "Contextes d’usage envisagés",
                    "label_en": "Expected usage contexts",
                    "options": [
                        {"value": "classroom", "label_fr": "Classe", "label_en": "Classroom"},
                        {"value": "radio", "label_fr": "Radio", "label_en": "Radio"},
                        {"value": "archive", "label_fr": "Archives", "label_en": "Archives"},
                    ],
                },
                {
                    "id": "open_feedback",
                    "type": "long_text",
                    "required": True,
                    "label_fr": "Votre retour qualitatif",
                    "label_en": "Your qualitative feedback",
                },
            ],
        }
        put_closed = client.put(
            "/v1/admin/study/config",
            headers=study_headers,
            json=closed_payload,
        )
        assert put_closed.status_code == 200, put_closed.text
        assert put_closed.json()["is_open"] is False
        assert len(put_closed.json()["questions"]) == 2

        # Submitting while closed -> 403 study_closed
        blocked_closed = client.post(
            "/v1/public/study/responses",
            headers={"X-Forwarded-For": "198.51.100.91"},
            json={
                "locale": "fr",
                "answers": {"contexts": ["classroom"], "open_feedback": "Test"},
                "tested_stt": True,
                "consent_accepted": True,
            },
        )
        assert blocked_closed.status_code == 403
        assert blocked_closed.json()["error"]["code"] == "study_closed"

        # 5. Reopen study and submit a response with multi_choice
        reopen_payload = {**closed_payload, "is_open": True}
        put_open = client.put(
            "/v1/admin/study/config",
            headers=study_headers,
            json=reopen_payload,
        )
        assert put_open.status_code == 200
        assert put_open.json()["is_open"] is True

        second_submit = client.post(
            "/v1/public/study/responses",
            headers={"X-Forwarded-For": "198.51.100.92"},
            json={
                "locale": "en",
                "answers": {
                    "contexts": ["classroom", "archive"],
                    "open_feedback": "Useful for transcribing elders' recordings.",
                },
                "tested_stt": False,
                "consent_accepted": True,
                "contact_email": "researcher@cnrs.example",
            },
        )
        assert second_submit.status_code == 201, second_submit.text
        second_id = second_submit.json()["id"]

        # 6. List responses (newest first)
        list_resp = client.get("/v1/admin/study/responses", headers=study_headers)
        assert list_resp.status_code == 200
        list_body = list_resp.json()
        assert list_body["total"] == 2
        assert list_body["responses"][0]["id"] == second_id
        assert list_body["responses"][1]["id"] == first_id

        # 7. Export CSV (UTF-8 BOM, includes current + historical question columns)
        csv_resp = client.get("/v1/admin/study/export.csv", headers=study_headers)
        assert csv_resp.status_code == 200
        assert "text/csv" in csv_resp.headers["content-type"]
        raw_bytes = csv_resp.content
        assert raw_bytes.startswith(b"\xef\xbb\xbf")
        decoded_csv = raw_bytes.decode("utf-8-sig")
        rows = list(csv.DictReader(io.StringIO(decoded_csv)))
        assert len(rows) == 2
        assert rows[0]["id"] == second_id
        assert rows[0]["contexts"] == "classroom; archive"
        assert rows[0]["contact_email"] == "researcher@cnrs.example"
        assert rows[1]["id"] == first_id
        assert rows[1]["role"] == "teacher"

        # 8. Export JSON
        json_resp = client.get("/v1/admin/study/export.json", headers=study_headers)
        assert json_resp.status_code == 200
        export_data = json.loads(json_resp.content.decode("utf-8"))
        assert export_data["total"] == 2
        assert export_data["config"]["title_fr"] == "Étude CNRS — Mise à jour"
        assert len(export_data["responses"]) == 2

        # 9. Delete response + 404 on unknown
        del_ok = client.delete(f"/v1/admin/study/responses/{first_id}", headers=study_headers)
        assert del_ok.status_code == 200
        assert del_ok.json() == {"id": first_id, "deleted": True}

        del_missing = client.delete(
            "/v1/admin/study/responses/non-existent-id",
            headers=study_headers,
        )
        assert del_missing.status_code == 404

        after_list = client.get("/v1/admin/study/responses", headers=study_headers).json()
        assert after_list["total"] == 1
        assert after_list["responses"][0]["id"] == second_id
