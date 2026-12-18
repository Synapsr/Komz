"""Healthcheck endpoint."""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Request

from komz_api import __version__
from komz_api.models_registry import (
    list_available_model_ids,
    list_translation_models,
)

router = APIRouter(tags=["Health"])


@router.get("/health")
def health_check(request: Request) -> dict[str, Any]:
    """Liveness and readiness probe used by container orchestrators and load balancers."""
    db_ok = False
    try:
        db_ok = request.app.state.repo.ping()
    except Exception:
        db_ok = False

    inference_info = request.app.state.inference_router.status_summary()
    gpu_worker_info = request.app.state.gpu_worker_hub.status_dict()
    translation_models = {
        spec.id: spec.status for spec in list_translation_models(include_legacy=False)
    }
    return {
        "status": "ok" if db_ok else "degraded",
        "service": "komz-cloud-api",
        "version": __version__,
        "db": "ok" if db_ok else "error",
        "models_available": list_available_model_ids(),
        "translation_models": translation_models,
        "gpu_worker": gpu_worker_info,
        **inference_info,
    }
