"""Persistence layer using SQLite WAL with a repository interface ready for PostgreSQL."""

from __future__ import annotations

import json
import sqlite3
import threading
import time
import uuid
from dataclasses import dataclass
from datetime import UTC, datetime
from pathlib import Path
from typing import Any, Literal, Protocol

from komz_api.study_defaults import get_default_study_config

TierKind = Literal["community_free", "commercial"]
KeyStatus = Literal["active", "revoked"]
UsageType = Literal["open_source", "non_commercial", "commercial"]
AccessRequestStatus = Literal["pending", "approved", "rejected"]


def utc_now_iso() -> str:
    return datetime.now(UTC).isoformat().replace("+00:00", "Z")


def current_billing_month(now: datetime | None = None) -> str:
    dt = now or datetime.now(UTC)
    return dt.strftime("%Y-%m")


def current_hour_window(now_ts: float | None = None) -> tuple[int, int]:
    """Return (window_start_epoch, reset_epoch) for the current UTC hour."""
    return current_time_window(3600, now_ts=now_ts)


def current_time_window(
    window_seconds: int = 3600,
    *,
    now_ts: float | None = None,
) -> tuple[int, int]:
    """Return (window_start_epoch, reset_epoch) for an aligned UTC time window."""
    ts = int(now_ts if now_ts is not None else time.time())
    window_start = (ts // window_seconds) * window_seconds
    return window_start, window_start + window_seconds


@dataclass(frozen=True)
class UserRecord:
    id: str
    email: str
    name: str | None
    organization: str | None
    usage_type: UsageType | None
    locale: str
    onboarding_completed_at: str | None
    created_at: str
    last_login_at: str | None

    def to_dict(self) -> dict[str, Any]:
        return {
            "id": self.id,
            "email": self.email,
            "name": self.name,
            "organization": self.organization,
            "usage_type": self.usage_type,
            "locale": self.locale,
            "onboarding_completed_at": self.onboarding_completed_at,
            "created_at": self.created_at,
            "last_login_at": self.last_login_at,
        }


@dataclass(frozen=True)
class AuthChallengeRecord:
    id: str
    email: str
    code_hash: str
    magic_token_hash: str
    locale: str
    attempts: int
    expires_at: str
    consumed_at: str | None
    created_at: str


@dataclass(frozen=True)
class UserSessionRecord:
    id: str
    user_id: str
    token_hash: str
    expires_at: str
    revoked_at: str | None
    created_at: str
    last_seen_at: str | None


@dataclass(frozen=True)
class ApiKeyRecord:
    id: str
    name: str
    key_prefix: str
    key_hash: str
    tier: TierKind
    owner_email: str | None
    organization: str | None
    rate_limit_per_hour: int
    monthly_audio_seconds_limit: int | None
    max_file_size_mb: int
    status: KeyStatus
    access_request_id: str | None
    created_at: str
    revoked_at: str | None
    last_used_at: str | None
    user_id: str | None = None

    def to_public_dict(self) -> dict[str, Any]:
        """Return safe representation without key_hash or raw secret."""
        return {
            "id": self.id,
            "name": self.name,
            "key_prefix": self.key_prefix,
            "tier": self.tier,
            "user_id": self.user_id,
            "owner_email": self.owner_email,
            "organization": self.organization,
            "rate_limit_per_hour": self.rate_limit_per_hour,
            "monthly_audio_seconds_limit": self.monthly_audio_seconds_limit,
            "max_file_size_mb": self.max_file_size_mb,
            "status": self.status,
            "access_request_id": self.access_request_id,
            "created_at": self.created_at,
            "revoked_at": self.revoked_at,
            "last_used_at": self.last_used_at,
        }


@dataclass(frozen=True)
class AccessRequestRecord:
    id: str
    name: str
    email: str
    organization: str | None
    project_url: str | None
    usage_type: UsageType
    models: list[str]
    expected_monthly_minutes: int | None
    notes: str | None
    status: AccessRequestStatus
    review_note: str | None
    issued_key_id: str | None
    created_at: str
    reviewed_at: str | None

    def to_dict(self) -> dict[str, Any]:
        return {
            "id": self.id,
            "name": self.name,
            "email": self.email,
            "organization": self.organization,
            "project_url": self.project_url,
            "usage_type": self.usage_type,
            "models": list(self.models),
            "expected_monthly_minutes": self.expected_monthly_minutes,
            "notes": self.notes,
            "status": self.status,
            "review_note": self.review_note,
            "issued_key_id": self.issued_key_id,
            "created_at": self.created_at,
            "reviewed_at": self.reviewed_at,
        }


@dataclass(frozen=True)
class RateLimitResult:
    allowed: bool
    count: int
    limit: int
    remaining: int
    reset_epoch: int


@dataclass(frozen=True)
class StudyConfigRecord:
    config: dict[str, Any]
    updated_at: str

    def to_dict(self, *, response_count: int | None = None) -> dict[str, Any]:
        payload: dict[str, Any] = {
            **self.config,
            "updated_at": self.updated_at,
        }
        if response_count is not None:
            payload["response_count"] = response_count
        return payload


@dataclass(frozen=True)
class StudyResponseRecord:
    id: str
    created_at: str
    locale: str
    answers: dict[str, str | list[str]]
    tested_stt: bool
    consent_accepted: bool
    contact_email: str | None
    ip_hash: str | None

    def to_dict(self) -> dict[str, Any]:
        return {
            "id": self.id,
            "created_at": self.created_at,
            "locale": self.locale,
            "answers": dict(self.answers),
            "tested_stt": self.tested_stt,
            "consent_accepted": self.consent_accepted,
            "contact_email": self.contact_email,
        }


class Repository(Protocol):
    """Storage abstraction to keep SQLite WAL default while remaining PostgreSQL-ready."""

    def initialize(self) -> None: ...
    def close(self) -> None: ...
    def ping(self) -> bool: ...

    def create_api_key(
        self,
        *,
        name: str,
        key_prefix: str,
        key_hash: str,
        tier: TierKind,
        rate_limit_per_hour: int,
        monthly_audio_seconds_limit: int | None,
        max_file_size_mb: int,
        owner_email: str | None = None,
        organization: str | None = None,
        access_request_id: str | None = None,
        user_id: str | None = None,
    ) -> ApiKeyRecord: ...

    def get_api_key_by_hash(self, key_hash: str) -> ApiKeyRecord | None: ...
    def get_api_key_by_id(self, key_id: str) -> ApiKeyRecord | None: ...
    def list_api_keys(self) -> list[ApiKeyRecord]: ...
    def list_user_api_keys(
        self,
        user_id: str,
        *,
        active_only: bool = False,
    ) -> list[ApiKeyRecord]: ...
    def link_keys_to_user(self, user_id: str, email: str) -> int: ...
    def revoke_api_key(self, key_id: str) -> ApiKeyRecord | None: ...
    def touch_api_key(self, key_id: str) -> None: ...

    def upsert_user(
        self,
        email: str,
        *,
        name: str | None = None,
        organization: str | None = None,
        usage_type: UsageType | None = None,
        locale: str | None = None,
        mark_login: bool = False,
    ) -> UserRecord: ...
    def get_user_by_id(self, user_id: str) -> UserRecord | None: ...
    def get_user_by_email(self, email: str) -> UserRecord | None: ...
    def update_user(
        self,
        user_id: str,
        *,
        name: str | None = None,
        name_set: bool = False,
        organization: str | None = None,
        organization_set: bool = False,
        usage_type: UsageType | None = None,
        usage_type_set: bool = False,
        locale: str | None = None,
        complete_onboarding: bool = False,
    ) -> UserRecord | None: ...
    def list_users_with_stats(self) -> list[dict[str, Any]]: ...

    def create_auth_challenge(
        self,
        *,
        email: str,
        code_hash: str,
        magic_token_hash: str,
        locale: str,
        expires_at: str,
    ) -> AuthChallengeRecord: ...
    def get_latest_active_challenge_for_email(
        self,
        email: str,
    ) -> AuthChallengeRecord | None: ...
    def get_auth_challenge_by_magic_token_hash(
        self,
        magic_token_hash: str,
    ) -> AuthChallengeRecord | None: ...
    def increment_challenge_attempts(self, challenge_id: str) -> int: ...
    def consume_auth_challenge(self, challenge_id: str) -> None: ...

    def create_user_session(
        self,
        *,
        user_id: str,
        token_hash: str,
        expires_at: str,
    ) -> UserSessionRecord: ...
    def get_user_session_by_token_hash(self, token_hash: str) -> UserSessionRecord | None: ...
    def touch_user_session(self, session_id: str) -> None: ...
    def revoke_user_session(self, session_id: str) -> None: ...

    def consume_rate_limit(
        self,
        scope_key: str,
        limit: int,
        *,
        now_ts: float | None = None,
        window_seconds: int = 3600,
    ) -> RateLimitResult: ...

    def get_rate_limit_count(
        self,
        scope_key: str,
        *,
        now_ts: float | None = None,
        window_seconds: int = 3600,
    ) -> tuple[int, int]: ...

    def record_usage_event(
        self,
        *,
        api_key_id: str,
        model_id: str,
        endpoint: str,
        audio_seconds: float,
        file_bytes: int,
        processing_ms: int,
        response_format: str | None = None,
        status_code: int = 200,
        billing_month: str | None = None,
    ) -> None: ...

    def get_key_monthly_usage(
        self,
        api_key_id: str,
        billing_month: str | None = None,
    ) -> dict[str, Any]: ...

    def get_global_usage(self, billing_month: str | None = None) -> dict[str, Any]: ...

    def create_access_request(
        self,
        *,
        name: str,
        email: str,
        organization: str | None,
        project_url: str | None,
        usage_type: UsageType,
        models: list[str],
        expected_monthly_minutes: int | None,
        notes: str | None,
        client_ip_hash: str | None,
    ) -> AccessRequestRecord: ...

    def get_access_request(self, request_id: str) -> AccessRequestRecord | None: ...

    def list_access_requests(
        self,
        *,
        status: AccessRequestStatus | None = None,
        limit: int = 100,
    ) -> list[AccessRequestRecord]: ...

    def list_access_requests_for_email(
        self,
        email: str,
        *,
        status: AccessRequestStatus | None = None,
    ) -> list[AccessRequestRecord]: ...

    def mark_access_request_approved(
        self,
        request_id: str,
        *,
        issued_key_id: str,
        review_note: str | None = None,
    ) -> AccessRequestRecord | None: ...

    def mark_access_request_rejected(
        self,
        request_id: str,
        *,
        review_note: str | None = None,
    ) -> AccessRequestRecord | None: ...

    def get_study_config(self) -> StudyConfigRecord: ...

    def save_study_config(self, config: dict[str, Any]) -> StudyConfigRecord: ...

    def count_study_responses(self) -> int: ...

    def create_study_response(
        self,
        *,
        locale: str,
        answers: dict[str, str | list[str]],
        tested_stt: bool,
        consent_accepted: bool,
        contact_email: str | None,
        ip_hash: str | None,
    ) -> StudyResponseRecord: ...

    def list_study_responses(self, *, limit: int = 5000) -> list[StudyResponseRecord]: ...

    def delete_study_response(self, response_id: str) -> bool: ...


SCHEMA_SQL = """
CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL UNIQUE,
    name TEXT,
    organization TEXT,
    usage_type TEXT CHECK (
        usage_type IN ('open_source', 'non_commercial', 'commercial') OR usage_type IS NULL
    ),
    locale TEXT NOT NULL DEFAULT 'fr',
    onboarding_completed_at TEXT,
    created_at TEXT NOT NULL,
    last_login_at TEXT
);

CREATE TABLE IF NOT EXISTS auth_challenges (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL,
    code_hash TEXT NOT NULL,
    magic_token_hash TEXT NOT NULL UNIQUE,
    locale TEXT NOT NULL DEFAULT 'fr',
    attempts INTEGER NOT NULL DEFAULT 0,
    expires_at TEXT NOT NULL,
    consumed_at TEXT,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS user_sessions (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id),
    token_hash TEXT NOT NULL UNIQUE,
    expires_at TEXT NOT NULL,
    revoked_at TEXT,
    created_at TEXT NOT NULL,
    last_seen_at TEXT
);

CREATE TABLE IF NOT EXISTS access_requests (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    organization TEXT,
    project_url TEXT,
    usage_type TEXT NOT NULL CHECK (usage_type IN ('open_source', 'non_commercial', 'commercial')),
    models_json TEXT NOT NULL,
    expected_monthly_minutes INTEGER,
    notes TEXT,
    client_ip_hash TEXT,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
    review_note TEXT,
    issued_key_id TEXT,
    created_at TEXT NOT NULL,
    reviewed_at TEXT
);

CREATE TABLE IF NOT EXISTS api_keys (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    key_prefix TEXT NOT NULL,
    key_hash TEXT NOT NULL UNIQUE,
    tier TEXT NOT NULL CHECK (tier IN ('community_free', 'commercial')),
    user_id TEXT REFERENCES users(id),
    owner_email TEXT,
    organization TEXT,
    rate_limit_per_hour INTEGER NOT NULL,
    monthly_audio_seconds_limit INTEGER,
    max_file_size_mb INTEGER NOT NULL,
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'revoked')),
    access_request_id TEXT REFERENCES access_requests(id),
    created_at TEXT NOT NULL,
    revoked_at TEXT,
    last_used_at TEXT
);

CREATE TABLE IF NOT EXISTS usage_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    api_key_id TEXT NOT NULL REFERENCES api_keys(id),
    model_id TEXT NOT NULL,
    endpoint TEXT NOT NULL,
    audio_seconds REAL NOT NULL DEFAULT 0.0,
    file_bytes INTEGER NOT NULL DEFAULT 0,
    processing_ms INTEGER NOT NULL DEFAULT 0,
    response_format TEXT,
    status_code INTEGER NOT NULL DEFAULT 200,
    created_at TEXT NOT NULL,
    billing_month TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS rate_limit_windows (
    scope_key TEXT NOT NULL,
    window_start INTEGER NOT NULL,
    request_count INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (scope_key, window_start)
);

CREATE TABLE IF NOT EXISTS study_config (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    config_json TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS study_responses (
    id TEXT PRIMARY KEY,
    created_at TEXT NOT NULL,
    locale TEXT NOT NULL DEFAULT 'fr',
    answers_json TEXT NOT NULL,
    tested_stt INTEGER NOT NULL DEFAULT 0,
    consent_accepted INTEGER NOT NULL DEFAULT 1,
    contact_email TEXT,
    ip_hash TEXT
);

CREATE INDEX IF NOT EXISTS idx_api_keys_hash ON api_keys(key_hash);
CREATE INDEX IF NOT EXISTS idx_usage_events_key_month ON usage_events(api_key_id, billing_month);
CREATE INDEX IF NOT EXISTS idx_usage_events_month_model ON usage_events(billing_month, model_id);
CREATE INDEX IF NOT EXISTS idx_access_requests_status ON access_requests(status, created_at);
CREATE INDEX IF NOT EXISTS idx_rate_limit_window_start ON rate_limit_windows(window_start);
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_auth_challenges_email ON auth_challenges(email, created_at);
CREATE INDEX IF NOT EXISTS idx_auth_challenges_magic ON auth_challenges(magic_token_hash);
CREATE INDEX IF NOT EXISTS idx_user_sessions_token ON user_sessions(token_hash);
CREATE INDEX IF NOT EXISTS idx_user_sessions_user_id ON user_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_study_responses_created_at ON study_responses(created_at DESC);
"""

POST_MIGRATION_INDEXES_SQL = """
CREATE INDEX IF NOT EXISTS idx_api_keys_user_id ON api_keys(user_id);
CREATE INDEX IF NOT EXISTS idx_api_keys_owner_email ON api_keys(LOWER(owner_email));
"""


SUPPORTED_UI_LOCALES = {"fr", "en"}


def normalize_ui_locale(locale: str | None) -> str:
    """Normalize UI/email locale to supported {'fr', 'en'} (legacy 'br' -> 'fr')."""
    if not locale:
        return "fr"
    clean = locale.strip().lower()
    if clean in SUPPORTED_UI_LOCALES:
        return clean
    return "fr"


def _row_to_user(row: sqlite3.Row) -> UserRecord:
    return UserRecord(
        id=row["id"],
        email=row["email"],
        name=row["name"],
        organization=row["organization"],
        usage_type=row["usage_type"],
        locale=normalize_ui_locale(row["locale"]),
        onboarding_completed_at=row["onboarding_completed_at"],
        created_at=row["created_at"],
        last_login_at=row["last_login_at"],
    )


def _row_to_auth_challenge(row: sqlite3.Row) -> AuthChallengeRecord:
    return AuthChallengeRecord(
        id=row["id"],
        email=row["email"],
        code_hash=row["code_hash"],
        magic_token_hash=row["magic_token_hash"],
        locale=normalize_ui_locale(row["locale"]),
        attempts=int(row["attempts"]),
        expires_at=row["expires_at"],
        consumed_at=row["consumed_at"],
        created_at=row["created_at"],
    )


def _row_to_user_session(row: sqlite3.Row) -> UserSessionRecord:
    return UserSessionRecord(
        id=row["id"],
        user_id=row["user_id"],
        token_hash=row["token_hash"],
        expires_at=row["expires_at"],
        revoked_at=row["revoked_at"],
        created_at=row["created_at"],
        last_seen_at=row["last_seen_at"],
    )


def _row_to_api_key(row: sqlite3.Row) -> ApiKeyRecord:
    keys = row.keys()
    return ApiKeyRecord(
        id=row["id"],
        name=row["name"],
        key_prefix=row["key_prefix"],
        key_hash=row["key_hash"],
        tier=row["tier"],
        user_id=row["user_id"] if "user_id" in keys else None,
        owner_email=row["owner_email"],
        organization=row["organization"],
        rate_limit_per_hour=row["rate_limit_per_hour"],
        monthly_audio_seconds_limit=row["monthly_audio_seconds_limit"],
        max_file_size_mb=row["max_file_size_mb"],
        status=row["status"],
        access_request_id=row["access_request_id"],
        created_at=row["created_at"],
        revoked_at=row["revoked_at"],
        last_used_at=row["last_used_at"],
    )


def _row_to_access_request(row: sqlite3.Row) -> AccessRequestRecord:
    return AccessRequestRecord(
        id=row["id"],
        name=row["name"],
        email=row["email"],
        organization=row["organization"],
        project_url=row["project_url"],
        usage_type=row["usage_type"],
        models=json.loads(row["models_json"]),
        expected_monthly_minutes=row["expected_monthly_minutes"],
        notes=row["notes"],
        status=row["status"],
        review_note=row["review_note"],
        issued_key_id=row["issued_key_id"],
        created_at=row["created_at"],
        reviewed_at=row["reviewed_at"],
    )


class SQLiteRepository:
    """Thread-safe SQLite WAL repository."""

    def __init__(self, db_path: Path | str) -> None:
        self.db_path = Path(db_path)
        self._lock = threading.RLock()
        self._conn: sqlite3.Connection | None = None

    def _connect(self) -> sqlite3.Connection:
        if self._conn is None:
            if str(self.db_path) != ":memory:":
                self.db_path.parent.mkdir(parents=True, exist_ok=True)
            conn = sqlite3.connect(
                str(self.db_path),
                timeout=10.0,
                check_same_thread=False,
            )
            conn.row_factory = sqlite3.Row
            conn.execute("PRAGMA journal_mode=WAL;")
            conn.execute("PRAGMA synchronous=NORMAL;")
            conn.execute("PRAGMA foreign_keys=ON;")
            conn.execute("PRAGMA busy_timeout=5000;")
            self._conn = conn
        return self._conn

    def initialize(self) -> None:
        with self._lock:
            conn = self._connect()
            conn.executescript(SCHEMA_SQL)
            # Safe migration for pre-existing databases without api_keys.user_id.
            columns = {
                row["name"] for row in conn.execute("PRAGMA table_info(api_keys)").fetchall()
            }
            if "user_id" not in columns:
                conn.execute("ALTER TABLE api_keys ADD COLUMN user_id TEXT REFERENCES users(id)")
            conn.executescript(POST_MIGRATION_INDEXES_SQL)
            # Seed default CNRS study configuration if not already present.
            existing_study = conn.execute(
                "SELECT id FROM study_config WHERE id = 1"
            ).fetchone()
            if existing_study is None:
                now_iso = utc_now_iso()
                conn.execute(
                    """
                    INSERT INTO study_config (id, config_json, updated_at)
                    VALUES (1, ?, ?)
                    """,
                    (json.dumps(get_default_study_config(), ensure_ascii=False), now_iso),
                )
            conn.commit()

    def close(self) -> None:
        with self._lock:
            if self._conn is not None:
                self._conn.close()
                self._conn = None

    def ping(self) -> bool:
        with self._lock:
            conn = self._connect()
            row = conn.execute("SELECT 1").fetchone()
            return row is not None and row[0] == 1

    def create_api_key(
        self,
        *,
        name: str,
        key_prefix: str,
        key_hash: str,
        tier: TierKind,
        rate_limit_per_hour: int,
        monthly_audio_seconds_limit: int | None,
        max_file_size_mb: int,
        owner_email: str | None = None,
        organization: str | None = None,
        access_request_id: str | None = None,
        user_id: str | None = None,
    ) -> ApiKeyRecord:
        key_id = f"key_{uuid.uuid4().hex[:16]}"
        created_at = utc_now_iso()
        normalized_email = (
            owner_email.strip().lower() if owner_email and owner_email.strip() else None
        )
        with self._lock:
            conn = self._connect()
            conn.execute(
                """
                INSERT INTO api_keys (
                    id, name, key_prefix, key_hash, tier, user_id, owner_email, organization,
                    rate_limit_per_hour, monthly_audio_seconds_limit, max_file_size_mb,
                    status, access_request_id, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?)
                """,
                (
                    key_id,
                    name,
                    key_prefix,
                    key_hash,
                    tier,
                    user_id,
                    normalized_email,
                    organization,
                    rate_limit_per_hour,
                    monthly_audio_seconds_limit,
                    max_file_size_mb,
                    access_request_id,
                    created_at,
                ),
            )
            conn.commit()
            row = conn.execute("SELECT * FROM api_keys WHERE id = ?", (key_id,)).fetchone()
            assert row is not None
            return _row_to_api_key(row)

    def get_api_key_by_hash(self, key_hash: str) -> ApiKeyRecord | None:
        with self._lock:
            conn = self._connect()
            row = conn.execute(
                "SELECT * FROM api_keys WHERE key_hash = ?",
                (key_hash,),
            ).fetchone()
            return _row_to_api_key(row) if row is not None else None

    def get_api_key_by_id(self, key_id: str) -> ApiKeyRecord | None:
        with self._lock:
            conn = self._connect()
            row = conn.execute(
                "SELECT * FROM api_keys WHERE id = ?",
                (key_id,),
            ).fetchone()
            return _row_to_api_key(row) if row is not None else None

    def list_api_keys(self) -> list[ApiKeyRecord]:
        with self._lock:
            conn = self._connect()
            rows = conn.execute(
                "SELECT * FROM api_keys ORDER BY created_at DESC",
            ).fetchall()
            return [_row_to_api_key(row) for row in rows]

    def list_user_api_keys(
        self,
        user_id: str,
        *,
        active_only: bool = False,
    ) -> list[ApiKeyRecord]:
        with self._lock:
            conn = self._connect()
            if active_only:
                rows = conn.execute(
                    """
                    SELECT * FROM api_keys
                    WHERE user_id = ? AND status = 'active'
                    ORDER BY created_at DESC
                    """,
                    (user_id,),
                ).fetchall()
            else:
                rows = conn.execute(
                    """
                    SELECT * FROM api_keys
                    WHERE user_id = ?
                    ORDER BY created_at DESC
                    """,
                    (user_id,),
                ).fetchall()
            return [_row_to_api_key(row) for row in rows]

    def link_keys_to_user(self, user_id: str, email: str) -> int:
        normalized = email.strip().lower()
        if not normalized:
            return 0
        with self._lock:
            conn = self._connect()
            cursor = conn.execute(
                """
                UPDATE api_keys
                SET user_id = ?
                WHERE user_id IS NULL AND LOWER(owner_email) = ?
                """,
                (user_id, normalized),
            )
            conn.commit()
            return int(cursor.rowcount)

    def upsert_user(
        self,
        email: str,
        *,
        name: str | None = None,
        organization: str | None = None,
        usage_type: UsageType | None = None,
        locale: str | None = None,
        mark_login: bool = False,
    ) -> UserRecord:
        normalized = email.strip().lower()
        now_iso = utc_now_iso()
        clean_locale = normalize_ui_locale(locale)
        with self._lock:
            conn = self._connect()
            existing = conn.execute(
                "SELECT * FROM users WHERE email = ?",
                (normalized,),
            ).fetchone()
            if existing is None:
                user_id = f"usr_{uuid.uuid4().hex[:16]}"
                conn.execute(
                    """
                    INSERT INTO users (
                        id, email, name, organization, usage_type, locale,
                        onboarding_completed_at, created_at, last_login_at
                    ) VALUES (?, ?, ?, ?, ?, ?, NULL, ?, ?)
                    """,
                    (
                        user_id,
                        normalized,
                        name.strip() if name and name.strip() else None,
                        organization.strip() if organization and organization.strip() else None,
                        usage_type,
                        clean_locale,
                        now_iso,
                        now_iso if mark_login else None,
                    ),
                )
                conn.commit()
                row = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
                assert row is not None
                return _row_to_user(row)

            updates: list[str] = []
            params: list[Any] = []
            if mark_login:
                updates.append("last_login_at = ?")
                params.append(now_iso)
            if name and name.strip() and not existing["name"]:
                updates.append("name = ?")
                params.append(name.strip())
            if organization and organization.strip() and not existing["organization"]:
                updates.append("organization = ?")
                params.append(organization.strip())
            if usage_type and not existing["usage_type"]:
                updates.append("usage_type = ?")
                params.append(usage_type)
            if updates:
                params.append(existing["id"])
                conn.execute(f"UPDATE users SET {', '.join(updates)} WHERE id = ?", params)
                conn.commit()
            row = conn.execute("SELECT * FROM users WHERE id = ?", (existing["id"],)).fetchone()
            assert row is not None
            return _row_to_user(row)

    def get_user_by_id(self, user_id: str) -> UserRecord | None:
        with self._lock:
            conn = self._connect()
            row = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
            return _row_to_user(row) if row is not None else None

    def get_user_by_email(self, email: str) -> UserRecord | None:
        normalized = email.strip().lower()
        with self._lock:
            conn = self._connect()
            row = conn.execute("SELECT * FROM users WHERE email = ?", (normalized,)).fetchone()
            return _row_to_user(row) if row is not None else None

    def update_user(
        self,
        user_id: str,
        *,
        name: str | None = None,
        name_set: bool = False,
        organization: str | None = None,
        organization_set: bool = False,
        usage_type: UsageType | None = None,
        usage_type_set: bool = False,
        locale: str | None = None,
        complete_onboarding: bool = False,
    ) -> UserRecord | None:
        with self._lock:
            conn = self._connect()
            existing = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
            if existing is None:
                return None

            updates: list[str] = []
            params: list[Any] = []
            if name_set:
                updates.append("name = ?")
                params.append(name.strip() if name and name.strip() else None)
            if organization_set:
                updates.append("organization = ?")
                params.append(
                    organization.strip() if organization and organization.strip() else None
                )
            if usage_type_set:
                updates.append("usage_type = ?")
                params.append(usage_type)
            if locale is not None and locale.strip().lower() in {"fr", "en", "br"}:
                updates.append("locale = ?")
                params.append(normalize_ui_locale(locale))
            if complete_onboarding and existing["onboarding_completed_at"] is None:
                updates.append("onboarding_completed_at = ?")
                params.append(utc_now_iso())

            if updates:
                params.append(user_id)
                conn.execute(f"UPDATE users SET {', '.join(updates)} WHERE id = ?", params)
                conn.commit()

            updated = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
            assert updated is not None
            return _row_to_user(updated)

    def list_users_with_stats(self) -> list[dict[str, Any]]:
        with self._lock:
            conn = self._connect()
            user_rows = conn.execute(
                "SELECT * FROM users ORDER BY created_at DESC",
            ).fetchall()
            key_rows = conn.execute(
                "SELECT * FROM api_keys ORDER BY created_at DESC",
            ).fetchall()
            keys_by_user: dict[str, list[ApiKeyRecord]] = {}
            keys_by_email: dict[str, list[ApiKeyRecord]] = {}
            for krow in key_rows:
                rec = _row_to_api_key(krow)
                if rec.user_id:
                    keys_by_user.setdefault(rec.user_id, []).append(rec)
                elif rec.owner_email:
                    keys_by_email.setdefault(rec.owner_email.lower(), []).append(rec)

            items: list[dict[str, Any]] = []
            for urow in user_rows:
                user = _row_to_user(urow)
                combined = list(keys_by_user.get(user.id, []))
                seen_ids = {k.id for k in combined}
                for unlinked in keys_by_email.get(user.email.lower(), []):
                    if unlinked.id not in seen_ids:
                        combined.append(unlinked)
                active_count = sum(1 for k in combined if k.status == "active")
                items.append(
                    {
                        **user.to_dict(),
                        "onboarding_completed": user.onboarding_completed_at is not None,
                        "active_keys_count": active_count,
                        "total_keys_count": len(combined),
                        "keys": [k.to_public_dict() for k in combined],
                    }
                )
            return items

    def create_auth_challenge(
        self,
        *,
        email: str,
        code_hash: str,
        magic_token_hash: str,
        locale: str,
        expires_at: str,
    ) -> AuthChallengeRecord:
        challenge_id = f"chl_{uuid.uuid4().hex[:16]}"
        created_at = utc_now_iso()
        normalized = email.strip().lower()
        clean_locale = normalize_ui_locale(locale)
        with self._lock:
            conn = self._connect()
            conn.execute(
                """
                INSERT INTO auth_challenges (
                    id, email, code_hash, magic_token_hash, locale, attempts,
                    expires_at, consumed_at, created_at
                ) VALUES (?, ?, ?, ?, ?, 0, ?, NULL, ?)
                """,
                (
                    challenge_id,
                    normalized,
                    code_hash,
                    magic_token_hash,
                    clean_locale,
                    expires_at,
                    created_at,
                ),
            )
            conn.commit()
            row = conn.execute(
                "SELECT * FROM auth_challenges WHERE id = ?",
                (challenge_id,),
            ).fetchone()
            assert row is not None
            return _row_to_auth_challenge(row)

    def get_latest_active_challenge_for_email(
        self,
        email: str,
    ) -> AuthChallengeRecord | None:
        normalized = email.strip().lower()
        with self._lock:
            conn = self._connect()
            row = conn.execute(
                """
                SELECT * FROM auth_challenges
                WHERE email = ? AND consumed_at IS NULL
                ORDER BY created_at DESC, rowid DESC
                LIMIT 1
                """,
                (normalized,),
            ).fetchone()
            return _row_to_auth_challenge(row) if row is not None else None

    def get_auth_challenge_by_magic_token_hash(
        self,
        magic_token_hash: str,
    ) -> AuthChallengeRecord | None:
        with self._lock:
            conn = self._connect()
            row = conn.execute(
                "SELECT * FROM auth_challenges WHERE magic_token_hash = ?",
                (magic_token_hash,),
            ).fetchone()
            return _row_to_auth_challenge(row) if row is not None else None

    def increment_challenge_attempts(self, challenge_id: str) -> int:
        with self._lock:
            conn = self._connect()
            conn.execute(
                "UPDATE auth_challenges SET attempts = attempts + 1 WHERE id = ?",
                (challenge_id,),
            )
            conn.commit()
            row = conn.execute(
                "SELECT attempts FROM auth_challenges WHERE id = ?",
                (challenge_id,),
            ).fetchone()
            return int(row["attempts"]) if row is not None else 0

    def consume_auth_challenge(self, challenge_id: str) -> None:
        with self._lock:
            conn = self._connect()
            conn.execute(
                "UPDATE auth_challenges SET consumed_at = ? WHERE id = ?",
                (utc_now_iso(), challenge_id),
            )
            conn.commit()

    def create_user_session(
        self,
        *,
        user_id: str,
        token_hash: str,
        expires_at: str,
    ) -> UserSessionRecord:
        session_id = f"ses_{uuid.uuid4().hex[:16]}"
        created_at = utc_now_iso()
        with self._lock:
            conn = self._connect()
            conn.execute(
                """
                INSERT INTO user_sessions (
                    id, user_id, token_hash, expires_at, revoked_at, created_at, last_seen_at
                ) VALUES (?, ?, ?, ?, NULL, ?, ?)
                """,
                (session_id, user_id, token_hash, expires_at, created_at, created_at),
            )
            conn.commit()
            row = conn.execute(
                "SELECT * FROM user_sessions WHERE id = ?",
                (session_id,),
            ).fetchone()
            assert row is not None
            return _row_to_user_session(row)

    def get_user_session_by_token_hash(self, token_hash: str) -> UserSessionRecord | None:
        with self._lock:
            conn = self._connect()
            row = conn.execute(
                "SELECT * FROM user_sessions WHERE token_hash = ?",
                (token_hash,),
            ).fetchone()
            return _row_to_user_session(row) if row is not None else None

    def touch_user_session(self, session_id: str) -> None:
        with self._lock:
            conn = self._connect()
            conn.execute(
                "UPDATE user_sessions SET last_seen_at = ? WHERE id = ?",
                (utc_now_iso(), session_id),
            )
            conn.commit()

    def revoke_user_session(self, session_id: str) -> None:
        with self._lock:
            conn = self._connect()
            conn.execute(
                "UPDATE user_sessions SET revoked_at = ? WHERE id = ? AND revoked_at IS NULL",
                (utc_now_iso(), session_id),
            )
            conn.commit()

    def revoke_api_key(self, key_id: str) -> ApiKeyRecord | None:
        revoked_at = utc_now_iso()
        with self._lock:
            conn = self._connect()
            existing = conn.execute("SELECT * FROM api_keys WHERE id = ?", (key_id,)).fetchone()
            if existing is None:
                return None
            if existing["status"] != "revoked":
                conn.execute(
                    "UPDATE api_keys SET status = 'revoked', revoked_at = ? WHERE id = ?",
                    (revoked_at, key_id),
                )
                conn.commit()
            updated = conn.execute("SELECT * FROM api_keys WHERE id = ?", (key_id,)).fetchone()
            assert updated is not None
            return _row_to_api_key(updated)

    def touch_api_key(self, key_id: str) -> None:
        with self._lock:
            conn = self._connect()
            conn.execute(
                "UPDATE api_keys SET last_used_at = ? WHERE id = ?",
                (utc_now_iso(), key_id),
            )
            conn.commit()

    def consume_rate_limit(
        self,
        scope_key: str,
        limit: int,
        *,
        now_ts: float | None = None,
        window_seconds: int = 3600,
    ) -> RateLimitResult:
        window_start, reset_epoch = current_time_window(window_seconds, now_ts=now_ts)
        with self._lock:
            conn = self._connect()
            row = conn.execute(
                """
                SELECT request_count FROM rate_limit_windows
                WHERE scope_key = ? AND window_start = ?
                """,
                (scope_key, window_start),
            ).fetchone()
            current_count = int(row["request_count"]) if row is not None else 0
            if current_count >= limit:
                return RateLimitResult(
                    allowed=False,
                    count=current_count,
                    limit=limit,
                    remaining=0,
                    reset_epoch=reset_epoch,
                )

            new_count = current_count + 1
            conn.execute(
                """
                INSERT INTO rate_limit_windows (scope_key, window_start, request_count)
                VALUES (?, ?, 1)
                ON CONFLICT(scope_key, window_start)
                DO UPDATE SET request_count = request_count + 1
                """,
                (scope_key, window_start),
            )
            # Prune expired windows older than 48 hours to keep the table compact.
            conn.execute(
                "DELETE FROM rate_limit_windows WHERE window_start < ?",
                (window_start - 48 * 3600,),
            )
            conn.commit()
            return RateLimitResult(
                allowed=True,
                count=new_count,
                limit=limit,
                remaining=max(0, limit - new_count),
                reset_epoch=reset_epoch,
            )

    def get_rate_limit_count(
        self,
        scope_key: str,
        *,
        now_ts: float | None = None,
        window_seconds: int = 3600,
    ) -> tuple[int, int]:
        window_start, reset_epoch = current_time_window(window_seconds, now_ts=now_ts)
        with self._lock:
            conn = self._connect()
            row = conn.execute(
                """
                SELECT request_count FROM rate_limit_windows
                WHERE scope_key = ? AND window_start = ?
                """,
                (scope_key, window_start),
            ).fetchone()
            return (int(row["request_count"]) if row is not None else 0), reset_epoch

    def record_usage_event(
        self,
        *,
        api_key_id: str,
        model_id: str,
        endpoint: str,
        audio_seconds: float,
        file_bytes: int,
        processing_ms: int,
        response_format: str | None = None,
        status_code: int = 200,
        billing_month: str | None = None,
    ) -> None:
        now_iso = utc_now_iso()
        month = billing_month or current_billing_month()
        with self._lock:
            conn = self._connect()
            conn.execute(
                """
                INSERT INTO usage_events (
                    api_key_id, model_id, endpoint, audio_seconds, file_bytes,
                    processing_ms, response_format, status_code, created_at, billing_month
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    api_key_id,
                    model_id,
                    endpoint,
                    float(audio_seconds),
                    int(file_bytes),
                    int(processing_ms),
                    response_format,
                    int(status_code),
                    now_iso,
                    month,
                ),
            )
            conn.execute(
                "UPDATE api_keys SET last_used_at = ? WHERE id = ?",
                (now_iso, api_key_id),
            )
            conn.commit()

    def get_key_monthly_usage(
        self,
        api_key_id: str,
        billing_month: str | None = None,
    ) -> dict[str, Any]:
        month = billing_month or current_billing_month()
        with self._lock:
            conn = self._connect()
            totals = conn.execute(
                """
                SELECT
                    COUNT(*) AS requests_count,
                    COALESCE(SUM(audio_seconds), 0.0) AS audio_seconds_used,
                    COALESCE(SUM(file_bytes), 0) AS total_file_bytes
                FROM usage_events
                WHERE api_key_id = ? AND billing_month = ? AND status_code < 400
                """,
                (api_key_id, month),
            ).fetchone()
            by_model_rows = conn.execute(
                """
                SELECT
                    model_id,
                    COUNT(*) AS requests_count,
                    COALESCE(SUM(audio_seconds), 0.0) AS audio_seconds,
                    COALESCE(AVG(processing_ms), 0.0) AS avg_processing_ms
                FROM usage_events
                WHERE api_key_id = ? AND billing_month = ? AND status_code < 400
                GROUP BY model_id
                ORDER BY audio_seconds DESC, model_id ASC
                """,
                (api_key_id, month),
            ).fetchall()

            return {
                "billing_month": month,
                "requests_count": int(totals["requests_count"]) if totals else 0,
                "audio_seconds_used": round(
                    float(totals["audio_seconds_used"]) if totals else 0.0, 3
                ),
                "total_file_bytes": int(totals["total_file_bytes"]) if totals else 0,
                "by_model": [
                    {
                        "model_id": row["model_id"],
                        "requests_count": int(row["requests_count"]),
                        "audio_seconds": round(float(row["audio_seconds"]), 3),
                        "avg_processing_ms": round(float(row["avg_processing_ms"]), 1),
                    }
                    for row in by_model_rows
                ],
            }

    def get_global_usage(self, billing_month: str | None = None) -> dict[str, Any]:
        month = billing_month or current_billing_month()
        with self._lock:
            conn = self._connect()
            totals = conn.execute(
                """
                SELECT
                    COUNT(*) AS requests_count,
                    COALESCE(SUM(audio_seconds), 0.0) AS audio_seconds,
                    COALESCE(SUM(file_bytes), 0) AS total_file_bytes,
                    COUNT(DISTINCT api_key_id) AS active_keys_count
                FROM usage_events
                WHERE billing_month = ? AND status_code < 400
                """,
                (month,),
            ).fetchone()

            by_model_rows = conn.execute(
                """
                SELECT
                    model_id,
                    COUNT(*) AS requests_count,
                    COALESCE(SUM(audio_seconds), 0.0) AS audio_seconds,
                    COALESCE(AVG(processing_ms), 0.0) AS avg_processing_ms
                FROM usage_events
                WHERE billing_month = ? AND status_code < 400
                GROUP BY model_id
                ORDER BY audio_seconds DESC, model_id ASC
                """,
                (month,),
            ).fetchall()

            by_tier_rows = conn.execute(
                """
                SELECT
                    k.tier AS tier,
                    COUNT(*) AS requests_count,
                    COALESCE(SUM(u.audio_seconds), 0.0) AS audio_seconds
                FROM usage_events u
                JOIN api_keys k ON k.id = u.api_key_id
                WHERE u.billing_month = ? AND u.status_code < 400
                GROUP BY k.tier
                ORDER BY audio_seconds DESC
                """,
                (month,),
            ).fetchall()

            top_keys_rows = conn.execute(
                """
                SELECT
                    k.id AS api_key_id,
                    k.name AS name,
                    k.key_prefix AS key_prefix,
                    k.tier AS tier,
                    COUNT(*) AS requests_count,
                    COALESCE(SUM(u.audio_seconds), 0.0) AS audio_seconds
                FROM usage_events u
                JOIN api_keys k ON k.id = u.api_key_id
                WHERE u.billing_month = ? AND u.status_code < 400
                GROUP BY k.id
                ORDER BY audio_seconds DESC
                LIMIT 20
                """,
                (month,),
            ).fetchall()

            key_counts = conn.execute(
                """
                SELECT
                    COUNT(*) AS total_keys,
                    SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END) AS active_keys
                FROM api_keys
                """
            ).fetchone()

            return {
                "billing_month": month,
                "total_requests": int(totals["requests_count"]) if totals else 0,
                "total_audio_seconds": round(float(totals["audio_seconds"]) if totals else 0.0, 3),
                "total_file_bytes": int(totals["total_file_bytes"]) if totals else 0,
                "active_keys_in_month": int(totals["active_keys_count"]) if totals else 0,
                "total_keys": int(key_counts["total_keys"]) if key_counts else 0,
                "active_keys": int(key_counts["active_keys"] or 0) if key_counts else 0,
                "by_model": [
                    {
                        "model_id": row["model_id"],
                        "requests_count": int(row["requests_count"]),
                        "audio_seconds": round(float(row["audio_seconds"]), 3),
                        "avg_processing_ms": round(float(row["avg_processing_ms"]), 1),
                    }
                    for row in by_model_rows
                ],
                "by_tier": [
                    {
                        "tier": row["tier"],
                        "requests_count": int(row["requests_count"]),
                        "audio_seconds": round(float(row["audio_seconds"]), 3),
                    }
                    for row in by_tier_rows
                ],
                "top_keys": [
                    {
                        "api_key_id": row["api_key_id"],
                        "name": row["name"],
                        "key_prefix": row["key_prefix"],
                        "tier": row["tier"],
                        "requests_count": int(row["requests_count"]),
                        "audio_seconds": round(float(row["audio_seconds"]), 3),
                    }
                    for row in top_keys_rows
                ],
            }

    def create_access_request(
        self,
        *,
        name: str,
        email: str,
        organization: str | None,
        project_url: str | None,
        usage_type: UsageType,
        models: list[str],
        expected_monthly_minutes: int | None,
        notes: str | None,
        client_ip_hash: str | None,
    ) -> AccessRequestRecord:
        req_id = f"req_{uuid.uuid4().hex[:16]}"
        created_at = utc_now_iso()
        with self._lock:
            conn = self._connect()
            conn.execute(
                """
                INSERT INTO access_requests (
                    id, name, email, organization, project_url, usage_type,
                    models_json, expected_monthly_minutes, notes, client_ip_hash,
                    status, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?)
                """,
                (
                    req_id,
                    name,
                    email,
                    organization,
                    project_url,
                    usage_type,
                    json.dumps(models),
                    expected_monthly_minutes,
                    notes,
                    client_ip_hash,
                    created_at,
                ),
            )
            conn.commit()
            row = conn.execute(
                "SELECT * FROM access_requests WHERE id = ?",
                (req_id,),
            ).fetchone()
            assert row is not None
            return _row_to_access_request(row)

    def get_access_request(self, request_id: str) -> AccessRequestRecord | None:
        with self._lock:
            conn = self._connect()
            row = conn.execute(
                "SELECT * FROM access_requests WHERE id = ?",
                (request_id,),
            ).fetchone()
            return _row_to_access_request(row) if row is not None else None

    def list_access_requests(
        self,
        *,
        status: AccessRequestStatus | None = None,
        limit: int = 100,
    ) -> list[AccessRequestRecord]:
        with self._lock:
            conn = self._connect()
            if status is not None:
                rows = conn.execute(
                    """
                    SELECT * FROM access_requests
                    WHERE status = ?
                    ORDER BY created_at DESC
                    LIMIT ?
                    """,
                    (status, limit),
                ).fetchall()
            else:
                rows = conn.execute(
                    """
                    SELECT * FROM access_requests
                    ORDER BY created_at DESC
                    LIMIT ?
                    """,
                    (limit,),
                ).fetchall()
            return [_row_to_access_request(row) for row in rows]

    def list_access_requests_for_email(
        self,
        email: str,
        *,
        status: AccessRequestStatus | None = None,
    ) -> list[AccessRequestRecord]:
        normalized = email.strip().lower()
        with self._lock:
            conn = self._connect()
            if status is not None:
                rows = conn.execute(
                    """
                    SELECT * FROM access_requests
                    WHERE LOWER(email) = ? AND status = ?
                    ORDER BY created_at DESC
                    """,
                    (normalized, status),
                ).fetchall()
            else:
                rows = conn.execute(
                    """
                    SELECT * FROM access_requests
                    WHERE LOWER(email) = ?
                    ORDER BY created_at DESC
                    """,
                    (normalized,),
                ).fetchall()
            return [_row_to_access_request(row) for row in rows]

    def mark_access_request_approved(
        self,
        request_id: str,
        *,
        issued_key_id: str,
        review_note: str | None = None,
    ) -> AccessRequestRecord | None:
        reviewed_at = utc_now_iso()
        with self._lock:
            conn = self._connect()
            existing = conn.execute(
                "SELECT * FROM access_requests WHERE id = ?",
                (request_id,),
            ).fetchone()
            if existing is None:
                return None
            conn.execute(
                """
                UPDATE access_requests
                SET status = 'approved', issued_key_id = ?, review_note = ?, reviewed_at = ?
                WHERE id = ?
                """,
                (issued_key_id, review_note, reviewed_at, request_id),
            )
            conn.commit()
            updated = conn.execute(
                "SELECT * FROM access_requests WHERE id = ?",
                (request_id,),
            ).fetchone()
            assert updated is not None
            return _row_to_access_request(updated)

    def mark_access_request_rejected(
        self,
        request_id: str,
        *,
        review_note: str | None = None,
    ) -> AccessRequestRecord | None:
        reviewed_at = utc_now_iso()
        with self._lock:
            conn = self._connect()
            existing = conn.execute(
                "SELECT * FROM access_requests WHERE id = ?",
                (request_id,),
            ).fetchone()
            if existing is None:
                return None
            conn.execute(
                """
                UPDATE access_requests
                SET status = 'rejected', review_note = ?, reviewed_at = ?
                WHERE id = ?
                """,
                (review_note, reviewed_at, request_id),
            )
            conn.commit()
            updated = conn.execute(
                "SELECT * FROM access_requests WHERE id = ?",
                (request_id,),
            ).fetchone()
            assert updated is not None
            return _row_to_access_request(updated)

    def get_study_config(self) -> StudyConfigRecord:
        with self._lock:
            conn = self._connect()
            row = conn.execute(
                "SELECT config_json, updated_at FROM study_config WHERE id = 1"
            ).fetchone()
            if row is None:
                default_cfg = get_default_study_config()
                now_iso = utc_now_iso()
                conn.execute(
                    """
                    INSERT INTO study_config (id, config_json, updated_at)
                    VALUES (1, ?, ?)
                    """,
                    (json.dumps(default_cfg, ensure_ascii=False), now_iso),
                )
                conn.commit()
                return StudyConfigRecord(config=default_cfg, updated_at=now_iso)
            return StudyConfigRecord(
                config=json.loads(row["config_json"]),
                updated_at=row["updated_at"],
            )

    def save_study_config(self, config: dict[str, Any]) -> StudyConfigRecord:
        now_iso = utc_now_iso()
        serialized = json.dumps(config, ensure_ascii=False)
        with self._lock:
            conn = self._connect()
            conn.execute(
                """
                INSERT INTO study_config (id, config_json, updated_at)
                VALUES (1, ?, ?)
                ON CONFLICT(id) DO UPDATE SET
                    config_json = excluded.config_json,
                    updated_at = excluded.updated_at
                """,
                (serialized, now_iso),
            )
            conn.commit()
            return StudyConfigRecord(config=json.loads(serialized), updated_at=now_iso)

    def count_study_responses(self) -> int:
        with self._lock:
            conn = self._connect()
            row = conn.execute("SELECT COUNT(*) AS cnt FROM study_responses").fetchone()
            return int(row["cnt"]) if row is not None else 0

    def create_study_response(
        self,
        *,
        locale: str,
        answers: dict[str, str | list[str]],
        tested_stt: bool,
        consent_accepted: bool,
        contact_email: str | None,
        ip_hash: str | None,
    ) -> StudyResponseRecord:
        response_id = str(uuid.uuid4())
        created_at = utc_now_iso()
        normalized_locale = normalize_ui_locale(locale)
        cleaned_email = (
            contact_email.strip().lower() if contact_email and contact_email.strip() else None
        )
        with self._lock:
            conn = self._connect()
            conn.execute(
                """
                INSERT INTO study_responses (
                    id, created_at, locale, answers_json, tested_stt,
                    consent_accepted, contact_email, ip_hash
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    response_id,
                    created_at,
                    normalized_locale,
                    json.dumps(answers, ensure_ascii=False),
                    1 if tested_stt else 0,
                    1 if consent_accepted else 0,
                    cleaned_email,
                    ip_hash,
                ),
            )
            conn.commit()
        return StudyResponseRecord(
            id=response_id,
            created_at=created_at,
            locale=normalized_locale,
            answers=dict(answers),
            tested_stt=tested_stt,
            consent_accepted=consent_accepted,
            contact_email=cleaned_email,
            ip_hash=ip_hash,
        )

    def list_study_responses(self, *, limit: int = 5000) -> list[StudyResponseRecord]:
        with self._lock:
            conn = self._connect()
            rows = conn.execute(
                """
                SELECT id, created_at, locale, answers_json, tested_stt,
                       consent_accepted, contact_email, ip_hash
                FROM study_responses
                ORDER BY created_at DESC, rowid DESC
                LIMIT ?
                """,
                (limit,),
            ).fetchall()
            return [
                StudyResponseRecord(
                    id=row["id"],
                    created_at=row["created_at"],
                    locale=normalize_ui_locale(row["locale"]),
                    answers=json.loads(row["answers_json"]),
                    tested_stt=bool(row["tested_stt"]),
                    consent_accepted=bool(row["consent_accepted"]),
                    contact_email=row["contact_email"],
                    ip_hash=row["ip_hash"],
                )
                for row in rows
            ]

    def delete_study_response(self, response_id: str) -> bool:
        with self._lock:
            conn = self._connect()
            cursor = conn.execute(
                "DELETE FROM study_responses WHERE id = ?",
                (response_id,),
            )
            conn.commit()
            return cursor.rowcount > 0
