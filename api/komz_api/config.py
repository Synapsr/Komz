"""Runtime configuration for Komz Cloud API loaded from environment variables."""

from __future__ import annotations

import os
from dataclasses import dataclass, field
from pathlib import Path
from typing import Literal

DEFAULT_CORS_ORIGINS: tuple[str, ...] = (
    "https://komz.bzh",
    "https://www.komz.bzh",
    "https://console.komz.bzh",
    "https://komz.synapsr.io",
    "https://console.komz.synapsr.io",
    "http://localhost:3000",
    "http://localhost:5173",
)


def _env_str(name: str, default: str = "", *, fallback_name: str | None = None) -> str:
    value = os.environ.get(name)
    if value is not None:
        return value.strip()
    if fallback_name is not None:
        fb = os.environ.get(fallback_name)
        if fb is not None:
            return fb.strip()
    return default


def _env_int(name: str, default: int, *, fallback_name: str | None = None) -> int:
    raw = _env_str(name, "", fallback_name=fallback_name)
    if not raw:
        return default
    try:
        return int(raw)
    except ValueError as exc:
        raise ValueError(f"Environment variable {name} must be an integer, got {raw!r}") from exc


def _env_optional_int(
    name: str, default: int | None, *, fallback_name: str | None = None
) -> int | None:
    raw = _env_str(name, "", fallback_name=fallback_name)
    if not raw:
        return default
    if raw.lower() in {"none", "null", "unlimited"}:
        return None
    try:
        return int(raw)
    except ValueError as exc:
        raise ValueError(
            f"Environment variable {name} must be an integer or 'unlimited', got {raw!r}"
        ) from exc


def _env_bool(name: str, default: bool, *, fallback_name: str | None = None) -> bool:
    raw = _env_str(name, "", fallback_name=fallback_name)
    if not raw:
        return default
    return raw.lower() in {"1", "true", "yes", "on"}


def _parse_csv(raw: str, default: tuple[str, ...]) -> list[str]:
    if not raw:
        return list(default)
    items = [item.strip() for item in raw.split(",") if item.strip()]
    return items or list(default)


@dataclass(frozen=True)
class TierQuotaDefaults:
    """Default quotas for an API key tier."""

    rate_limit_per_hour: int
    monthly_audio_seconds_limit: int | None
    max_file_size_mb: int


@dataclass(frozen=True)
class Settings:
    """Application settings with safe defaults for local dev, CI, and production."""

    host: str = "0.0.0.0"
    port: int = 8000
    env: str = "production"
    log_level: str = "INFO"
    public_url: str = "https://api.komz.bzh"

    db_path: Path = Path("./data/komz_api.db")
    models_cache_dir: Path = Path("./data/models")

    cors_origins: list[str] = field(default_factory=lambda: list(DEFAULT_CORS_ORIGINS))
    admin_token: str = ""
    study_admin_token: str = ""
    gpu_worker_token: str | None = None
    trust_proxy_headers: bool = True

    inference_backend: Literal["auto", "real", "mock"] = "auto"
    max_concurrent_jobs: int = 4
    whisper_device: Literal["auto", "cuda", "cpu"] = "auto"
    whisper_compute_type: Literal["auto", "float16", "int8_float16", "int8"] = "auto"
    sherpa_threads: int = 4

    # Public Speech-to-Text test endpoint (komz.bzh)
    public_transcribe_rate_limit_per_min: int = 6
    public_transcribe_rate_limit_per_day: int = 40
    public_transcribe_max_file_size_mb: int = 15
    public_transcribe_max_duration_seconds: int = 120

    # CNRS qualitative study settings
    study_response_rate_limit_per_hour: int = 5
    study_ip_salt: str = "komz-cnrs-study-v1"

    # Troer Mini v2 CPU translation settings
    troer_dtype: Literal["bfloat16", "float32"] = "bfloat16"
    troer_num_beams: int = 4
    troer_threads: int = 4
    troer_preload: bool = False
    translate_max_chars: int = 2000
    public_translate_max_chars: int = 400
    public_translate_rate_limit_per_min: int = 20
    public_translate_rate_limit_per_day: int = 150

    access_request_rate_limit_per_hour: int = 5

    # Passwordless auth & self-serve keys
    auth_request_rate_limit_per_15m: int = 5
    auth_request_ip_rate_limit_per_15m: int = 15
    auth_challenge_ttl_seconds: int = 900
    auth_session_ttl_days: int = 30
    auth_max_code_attempts: int = 5
    allow_self_serve_free_key: bool = True
    self_serve_max_active_keys: int = 2

    community_free_rate_limit_per_hour: int = 60
    community_free_monthly_seconds: int | None = 18000  # 300 min / 5 h
    community_free_max_file_mb: int = 25

    commercial_rate_limit_per_hour: int = 1000
    commercial_monthly_seconds: int | None = 3600000  # 1000 h (or None = unlimited)
    commercial_max_file_mb: int = 100

    # Transactional emails (Resend)
    resend_api_key: str = ""
    email_from: str = "Komz Cloud <komz@lumy.agency>"
    email_reply_to: str = "contact@synapsr.io"
    admin_notify_email: str = "contact@synapsr.io"
    console_url: str = "https://console.komz.bzh"

    def tier_defaults(self, tier: str) -> TierQuotaDefaults:
        if tier == "community_free":
            return TierQuotaDefaults(
                rate_limit_per_hour=self.community_free_rate_limit_per_hour,
                monthly_audio_seconds_limit=self.community_free_monthly_seconds,
                max_file_size_mb=self.community_free_max_file_mb,
            )
        if tier == "commercial":
            return TierQuotaDefaults(
                rate_limit_per_hour=self.commercial_rate_limit_per_hour,
                monthly_audio_seconds_limit=self.commercial_monthly_seconds,
                max_file_size_mb=self.commercial_max_file_mb,
            )
        raise ValueError(f"Unsupported tier: {tier!r}")

    @classmethod
    def from_env(cls) -> Settings:
        backend_raw = _env_str(
            "KOMZ_INFERENCE_BACKEND",
            "auto",
            fallback_name="KOMZ_API_INFERENCE_BACKEND",
        ).lower()
        if backend_raw not in {"auto", "real", "mock"}:
            raise ValueError(
                f"KOMZ_INFERENCE_BACKEND must be 'auto', 'real', or 'mock', got {backend_raw!r}"
            )

        whisper_device_raw = _env_str("KOMZ_API_WHISPER_DEVICE", "auto").lower()
        if whisper_device_raw not in {"auto", "cuda", "cpu"}:
            raise ValueError(
                f"KOMZ_API_WHISPER_DEVICE must be 'auto', 'cuda', or 'cpu', "
                f"got {whisper_device_raw!r}"
            )

        whisper_compute_raw = _env_str("KOMZ_API_WHISPER_COMPUTE_TYPE", "auto").lower()
        if whisper_compute_raw not in {"auto", "float16", "int8_float16", "int8"}:
            raise ValueError(
                "KOMZ_API_WHISPER_COMPUTE_TYPE must be one of "
                "'auto', 'float16', 'int8_float16', 'int8', "
                f"got {whisper_compute_raw!r}"
            )

        cors_raw = _env_str(
            "KOMZ_CORS_ORIGINS",
            "",
            fallback_name="KOMZ_API_CORS_ORIGINS",
        )
        max_jobs = max(
            1,
            _env_int(
                "KOMZ_MAX_CONCURRENT_JOBS",
                4,
                fallback_name="KOMZ_API_MAX_CONCURRENT_JOBS",
            ),
        )
        sherpa_threads = max(1, _env_int("KOMZ_API_SHERPA_THREADS", 4))

        troer_dtype_raw = _env_str("KOMZ_API_TROER_DTYPE", "bfloat16").lower()
        if troer_dtype_raw not in {"bfloat16", "float32"}:
            raise ValueError(
                f"KOMZ_API_TROER_DTYPE must be 'bfloat16' or 'float32', got {troer_dtype_raw!r}"
            )
        troer_num_beams = min(8, max(1, _env_int("KOMZ_API_TROER_NUM_BEAMS", 4)))
        troer_threads = max(1, _env_int("KOMZ_API_TROER_THREADS", 4))

        return cls(
            host=_env_str("KOMZ_API_HOST", "0.0.0.0"),
            port=_env_int("KOMZ_API_PORT", 8000),
            env=_env_str("KOMZ_API_ENV", "production"),
            log_level=_env_str("KOMZ_API_LOG_LEVEL", "INFO").upper(),
            public_url=_env_str("KOMZ_API_PUBLIC_URL", "https://api.komz.bzh"),
            db_path=Path(_env_str("KOMZ_API_DB_PATH", "./data/komz_api.db")),
            models_cache_dir=Path(
                _env_str(
                    "KOMZ_MODELS_CACHE_DIR",
                    "./data/models",
                    fallback_name="KOMZ_API_MODELS_CACHE_DIR",
                )
            ),
            cors_origins=_parse_csv(cors_raw, DEFAULT_CORS_ORIGINS),
            admin_token=_env_str(
                "KOMZ_API_ADMIN_TOKEN",
                "",
                fallback_name="KOMZ_ADMIN_TOKEN",
            ),
            study_admin_token=_env_str(
                "KOMZ_STUDY_ADMIN_TOKEN",
                "",
                fallback_name="KOMZ_API_STUDY_ADMIN_TOKEN",
            ),
            gpu_worker_token=_env_str(
                "KOMZ_GPU_WORKER_TOKEN",
                "",
                fallback_name="KOMZ_API_GPU_WORKER_TOKEN",
            )
            or None,
            trust_proxy_headers=_env_bool("KOMZ_API_TRUST_PROXY_HEADERS", True),
            inference_backend=backend_raw,  # type: ignore[arg-type]
            max_concurrent_jobs=max_jobs,
            whisper_device=whisper_device_raw,  # type: ignore[arg-type]
            whisper_compute_type=whisper_compute_raw,  # type: ignore[arg-type]
            sherpa_threads=sherpa_threads,
            public_transcribe_rate_limit_per_min=max(
                1, _env_int("KOMZ_PUBLIC_TRANSCRIBE_RATE_LIMIT_PER_MIN", 6)
            ),
            public_transcribe_rate_limit_per_day=max(
                1, _env_int("KOMZ_PUBLIC_TRANSCRIBE_RATE_LIMIT_PER_DAY", 40)
            ),
            public_transcribe_max_file_size_mb=max(
                1, _env_int("KOMZ_PUBLIC_TRANSCRIBE_MAX_FILE_SIZE_MB", 15)
            ),
            public_transcribe_max_duration_seconds=max(
                5, _env_int("KOMZ_PUBLIC_TRANSCRIBE_MAX_DURATION_SECONDS", 120)
            ),
            study_response_rate_limit_per_hour=max(
                1, _env_int("KOMZ_STUDY_RESPONSE_RATE_LIMIT_PER_HOUR", 5)
            ),
            study_ip_salt=_env_str("KOMZ_STUDY_IP_SALT", "komz-cnrs-study-v1")
            or "komz-cnrs-study-v1",
            troer_dtype=troer_dtype_raw,  # type: ignore[arg-type]
            troer_num_beams=troer_num_beams,
            troer_threads=troer_threads,
            troer_preload=_env_bool("KOMZ_API_TROER_PRELOAD", False),
            translate_max_chars=max(100, _env_int("KOMZ_TRANSLATE_MAX_CHARS", 2000)),
            public_translate_max_chars=max(50, _env_int("KOMZ_PUBLIC_TRANSLATE_MAX_CHARS", 400)),
            public_translate_rate_limit_per_min=max(
                1, _env_int("KOMZ_PUBLIC_TRANSLATE_RATE_LIMIT_PER_MIN", 20)
            ),
            public_translate_rate_limit_per_day=max(
                1, _env_int("KOMZ_PUBLIC_TRANSLATE_RATE_LIMIT_PER_DAY", 150)
            ),
            access_request_rate_limit_per_hour=max(
                1, _env_int("KOMZ_API_ACCESS_REQUEST_RATE_LIMIT_PER_HOUR", 5)
            ),
            auth_request_rate_limit_per_15m=max(
                1, _env_int("KOMZ_AUTH_REQUEST_RATE_LIMIT_PER_15M", 5)
            ),
            auth_request_ip_rate_limit_per_15m=max(
                1, _env_int("KOMZ_AUTH_REQUEST_IP_RATE_LIMIT_PER_15M", 15)
            ),
            auth_challenge_ttl_seconds=max(
                60, _env_int("KOMZ_AUTH_CHALLENGE_TTL_SECONDS", 900)
            ),
            auth_session_ttl_days=max(
                1, _env_int("KOMZ_AUTH_SESSION_TTL_DAYS", 30)
            ),
            auth_max_code_attempts=max(
                1, _env_int("KOMZ_AUTH_MAX_CODE_ATTEMPTS", 5)
            ),
            allow_self_serve_free_key=_env_bool("KOMZ_ALLOW_SELF_SERVE_FREE_KEY", True),
            self_serve_max_active_keys=max(
                1, _env_int("KOMZ_SELF_SERVE_MAX_ACTIVE_KEYS", 2)
            ),
            community_free_rate_limit_per_hour=max(
                1, _env_int("KOMZ_API_FREE_RATE_LIMIT_PER_HOUR", 60)
            ),
            community_free_monthly_seconds=_env_optional_int(
                "KOMZ_API_FREE_MONTHLY_SECONDS", 18000
            ),
            community_free_max_file_mb=max(1, _env_int("KOMZ_API_FREE_MAX_FILE_MB", 25)),
            commercial_rate_limit_per_hour=max(
                1, _env_int("KOMZ_API_COMMERCIAL_RATE_LIMIT_PER_HOUR", 1000)
            ),
            commercial_monthly_seconds=_env_optional_int(
                "KOMZ_API_COMMERCIAL_MONTHLY_SECONDS", 3600000
            ),
            commercial_max_file_mb=max(1, _env_int("KOMZ_API_COMMERCIAL_MAX_FILE_MB", 100)),
            resend_api_key=_env_str("RESEND_API_KEY", ""),
            email_from=_env_str("KOMZ_EMAIL_FROM", "Komz Cloud <komz@lumy.agency>")
            or "Komz Cloud <komz@lumy.agency>",
            email_reply_to=_env_str("KOMZ_EMAIL_REPLY_TO", "contact@synapsr.io"),
            admin_notify_email=_env_str("KOMZ_ADMIN_NOTIFY_EMAIL", "contact@synapsr.io"),
            console_url=_env_str("KOMZ_CONSOLE_URL", "https://console.komz.bzh")
            or "https://console.komz.bzh",
        )
