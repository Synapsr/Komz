"""FastAPI application factory, lifespan management, CORS, and OpenAI-compatible error handling."""

from __future__ import annotations

import logging
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from komz_api import __version__
from komz_api.config import Settings
from komz_api.db import Repository, SQLiteRepository
from komz_api.emails import EmailService
from komz_api.engines.router import InferenceRouter
from komz_api.errors import APIError, format_error_payload
from komz_api.gpu_worker_hub import GpuWorkerHub
from komz_api.routes import (
    access,
    admin,
    audio,
    auth,
    gpu_worker,
    health,
    models,
    study,
    translate,
    usage,
)

logger = logging.getLogger(__name__)


def create_app(
    settings: Settings | None = None,
    *,
    repository: Repository | None = None,
    email_service: EmailService | None = None,
) -> FastAPI:
    """Create and configure a Komz Cloud API FastAPI instance."""
    resolved_settings = settings or Settings.from_env()
    repo: Repository = repository or SQLiteRepository(resolved_settings.db_path)
    gpu_worker_hub = GpuWorkerHub()
    inference_router = InferenceRouter(resolved_settings, gpu_worker_hub=gpu_worker_hub)
    resolved_email_service = email_service or EmailService(resolved_settings)

    @asynccontextmanager
    async def lifespan(app: FastAPI) -> AsyncIterator[None]:
        logging.basicConfig(
            level=getattr(logging, resolved_settings.log_level, logging.INFO),
            format="%(asctime)s %(levelname)s [%(name)s] %(message)s",
        )
        repo.initialize()
        inference_router.preload_troer_if_enabled()
        logger.info(
            "Komz Cloud API v%s started (backend=%s, db=%s, max_concurrent_jobs=%d, emails=%s)",
            __version__,
            resolved_settings.inference_backend,
            resolved_settings.db_path,
            resolved_settings.max_concurrent_jobs,
            "enabled" if resolved_email_service.is_enabled else "disabled",
        )
        try:
            yield
        finally:
            repo.close()
            logger.info("Komz Cloud API shut down cleanly")

    app = FastAPI(
        title="Komz Cloud API",
        version=__version__,
        description=(
            "Official cloud inference API for Komz Breton & French Speech-to-Text "
            "(Komz Max v1, Komz Pro v0.5, Komz Mini v0.5), Komz-TTS v1 open-weights Breton "
            "Text-to-Speech (komz-tts-max-v1, komz-tts-mini-v1), and Troer Breton/Gwenedeg/Gallo "
            "translation (live CPU troer-mini-v2, plus GPU-tier troer-pro-v1 and troer-max-v4). "
            "100% compatible with the OpenAI Audio API."
        ),
        lifespan=lifespan,
    )

    app.state.settings = resolved_settings
    app.state.repo = repo
    app.state.gpu_worker_hub = gpu_worker_hub
    app.state.inference_router = inference_router
    app.state.email_service = resolved_email_service

    app.add_middleware(
        CORSMiddleware,
        allow_origins=resolved_settings.cors_origins,
        allow_origin_regex=r"^https?://(localhost|127\.0\.0\.1)(:\d+)?$",
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["*"],
        expose_headers=[
            "Retry-After",
            "X-Komz-Latency-Ms",
            "X-Komz-Inference-Backend",
            "X-RateLimit-Limit",
            "X-RateLimit-Remaining",
            "X-RateLimit-Reset",
            "X-RateLimit-Daily-Limit",
            "X-RateLimit-Daily-Remaining",
            "X-RateLimit-Daily-Reset",
            "X-Quota-Seconds-Limit",
            "X-Quota-Seconds-Used",
        ],
    )

    @app.exception_handler(APIError)
    async def _handle_api_error(_request: Request, exc: APIError) -> JSONResponse:
        return JSONResponse(
            status_code=exc.status_code,
            content=exc.to_dict(),
            headers=exc.headers,
        )

    @app.exception_handler(RequestValidationError)
    async def _handle_validation_error(
        _request: Request,
        exc: RequestValidationError,
    ) -> JSONResponse:
        first_err = exc.errors()[0] if exc.errors() else {}
        loc = ".".join(str(part) for part in first_err.get("loc", []) if part != "body")
        msg = first_err.get("msg", "Request validation failed.")
        detail = f"{loc}: {msg}" if loc else msg
        return JSONResponse(
            status_code=422,
            content=format_error_payload(
                detail,
                error_type="invalid_request_error",
                code="validation_error",
                param=loc or None,
            ),
        )

    @app.exception_handler(StarletteHTTPException)
    async def _handle_http_exception(
        _request: Request,
        exc: StarletteHTTPException,
    ) -> JSONResponse:
        err_type = "invalid_request_error" if exc.status_code < 500 else "server_error"
        return JSONResponse(
            status_code=exc.status_code,
            content=format_error_payload(
                str(exc.detail),
                error_type=err_type,
                code=f"http_{exc.status_code}",
            ),
            headers=exc.headers or None,
        )

    @app.exception_handler(Exception)
    async def _handle_unexpected_error(_request: Request, exc: Exception) -> JSONResponse:
        logger.exception("Unhandled exception in Komz Cloud API: %s", exc)
        return JSONResponse(
            status_code=500,
            content=format_error_payload(
                "An unexpected internal server error occurred.",
                error_type="server_error",
                code="internal_server_error",
            ),
        )

    app.include_router(health.router)
    app.include_router(models.router)
    app.include_router(auth.router)
    app.include_router(audio.router)
    app.include_router(gpu_worker.router)
    app.include_router(study.router)
    app.include_router(translate.router)
    app.include_router(usage.router)
    app.include_router(access.router)
    app.include_router(admin.router)

    return app


app = create_app()
