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
    ts = int(now_ts if now_ts is not None else time.time())
    window_start = (ts // 3600) * 3600
    return window_start, window_start + 3600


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

    def to_public_dict(self) -> dict[str, Any]:
        """Return safe representation without key_hash or raw secret."""
        return {
            "id": self.id,
            "name": self.name,
            "key_prefix": self.key_prefix,
            "tier": self.tier,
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
    ) -> ApiKeyRecord: ...

    def get_api_key_by_hash(self, key_hash: str) -> ApiKeyRecord | None: ...
    def get_api_key_by_id(self, key_id: str) -> ApiKeyRecord | None: ...
    def list_api_keys(self) -> list[ApiKeyRecord]: ...
    def revoke_api_key(self, key_id: str) -> ApiKeyRecord | None: ...
    def touch_api_key(self, key_id: str) -> None: ...

    def consume_rate_limit(
        self,
        scope_key: str,
        limit: int,
        *,
        now_ts: float | None = None,
    ) -> RateLimitResult: ...

    def get_rate_limit_count(
        self,
        scope_key: str,
        *,
        now_ts: float | None = None,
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


SCHEMA_SQL = """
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

CREATE INDEX IF NOT EXISTS idx_api_keys_hash ON api_keys(key_hash);
CREATE INDEX IF NOT EXISTS idx_usage_events_key_month ON usage_events(api_key_id, billing_month);
CREATE INDEX IF NOT EXISTS idx_usage_events_month_model ON usage_events(billing_month, model_id);
CREATE INDEX IF NOT EXISTS idx_access_requests_status ON access_requests(status, created_at);
CREATE INDEX IF NOT EXISTS idx_rate_limit_window_start ON rate_limit_windows(window_start);
"""


def _row_to_api_key(row: sqlite3.Row) -> ApiKeyRecord:
    return ApiKeyRecord(
        id=row["id"],
        name=row["name"],
        key_prefix=row["key_prefix"],
        key_hash=row["key_hash"],
        tier=row["tier"],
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
    ) -> ApiKeyRecord:
        key_id = f"key_{uuid.uuid4().hex[:16]}"
        created_at = utc_now_iso()
        with self._lock:
            conn = self._connect()
            conn.execute(
                """
                INSERT INTO api_keys (
                    id, name, key_prefix, key_hash, tier, owner_email, organization,
                    rate_limit_per_hour, monthly_audio_seconds_limit, max_file_size_mb,
                    status, access_request_id, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?)
                """,
                (
                    key_id,
                    name,
                    key_prefix,
                    key_hash,
                    tier,
                    owner_email,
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
    ) -> RateLimitResult:
        window_start, reset_epoch = current_hour_window(now_ts)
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
    ) -> tuple[int, int]:
        window_start, reset_epoch = current_hour_window(now_ts)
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
