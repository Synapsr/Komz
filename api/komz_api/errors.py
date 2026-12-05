"""OpenAI-compatible error definitions and payload helpers."""

from __future__ import annotations

from typing import Any


class APIError(Exception):
    """Structured HTTP error serialized in OpenAI-compatible JSON format."""

    def __init__(
        self,
        status_code: int,
        message: str,
        *,
        error_type: str = "invalid_request_error",
        code: str | None = None,
        param: str | None = None,
        headers: dict[str, str] | None = None,
    ) -> None:
        super().__init__(message)
        self.status_code = status_code
        self.message = message
        self.error_type = error_type
        self.code = code
        self.param = param
        self.headers = headers or {}

    def to_dict(self) -> dict[str, Any]:
        payload: dict[str, Any] = {
            "message": self.message,
            "type": self.error_type,
            "code": self.code,
        }
        if self.param is not None:
            payload["param"] = self.param
        return {"error": payload}


def format_error_payload(
    message: str,
    *,
    error_type: str = "invalid_request_error",
    code: str | None = None,
    param: str | None = None,
) -> dict[str, Any]:
    """Build an OpenAI-compatible error envelope."""
    payload: dict[str, Any] = {
        "message": message,
        "type": error_type,
        "code": code,
    }
    if param is not None:
        payload["param"] = param
    return {"error": payload}
