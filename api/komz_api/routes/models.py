"""OpenAI-compatible /v1/models endpoints."""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter

from komz_api.errors import APIError
from komz_api.models_registry import list_models, resolve_model

router = APIRouter(prefix="/v1", tags=["Models"])


@router.get("/models")
def get_models() -> dict[str, Any]:
    """List all Komz Cloud models in OpenAI-compatible list format."""
    return {
        "object": "list",
        "data": [model.to_openai_dict() for model in list_models()],
    }


@router.get("/models/{model_id}")
def get_model(model_id: str) -> dict[str, Any]:
    """Retrieve metadata for a single Komz model (supports canonical IDs and aliases)."""
    spec = resolve_model(model_id)
    if spec is None:
        raise APIError(
            404,
            f"Model '{model_id}' not found.",
            error_type="invalid_request_error",
            code="model_not_found",
            param="model_id",
        )
    return spec.to_openai_dict()
