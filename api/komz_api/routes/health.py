"""Healthcheck endpoint."""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Request

from komz_api import __version__
from komz_api.models_registry import list_available_asr_model_ids

router = APIRouter(tags=["Health"])


@router.get("/health")
def health_check(request: Request) -> dict[str, Any]:
    """Liveness and readiness probe used by Docker, Easypanel, and load balancers."""
    db_ok = False
    try:
        db_ok = request.app.state.repo.ping()
    except Exception:
        db_ok = False

    inference_info = request.app.state.inference_router.status_summary()
    return {
        "status": "ok" if db_ok else "degraded",
        "service": "komz-cloud-api",
        "version": __version__,
        "db": "ok" if db_ok else "error",
        "models_available": list_available_asr_model_ids(),
        **inference_info,
    }
