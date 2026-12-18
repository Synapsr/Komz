"""Public and researcher-admin endpoints for the CNRS qualitative speech-to-text study."""

from __future__ import annotations

import csv
import io
import json
import re
from typing import Any, Literal

from fastapi import APIRouter, Depends, Request
from fastapi.responses import JSONResponse, Response
from pydantic import BaseModel, Field, field_validator, model_validator

from komz_api.auth import extract_client_ip, hash_ip, require_study_admin
from komz_api.config import Settings
from komz_api.db import Repository, normalize_ui_locale, utc_now_iso
from komz_api.errors import APIError
from komz_api.quotas import enforce_study_response_rate_limit

router = APIRouter(prefix="/v1", tags=["Study"])

QuestionType = Literal["short_text", "long_text", "single_choice", "multi_choice"]
_ID_PATTERN = re.compile(r"^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$")
_MAX_ANSWER_LENGTH = 10000


class StudyOptionSchema(BaseModel):
    value: str = Field(..., min_length=1, max_length=120)
    label_fr: str = Field(..., min_length=1, max_length=400)
    label_en: str = Field(..., min_length=1, max_length=400)

    @field_validator("value", "label_fr", "label_en", mode="before")
    @classmethod
    def _strip_text(cls, value: Any) -> Any:
        if isinstance(value, str):
            return value.strip()
        return value


class StudyQuestionSchema(BaseModel):
    id: str = Field(..., min_length=1, max_length=64)
    type: QuestionType
    required: bool = False
    label_fr: str = Field(..., min_length=1, max_length=600)
    label_en: str = Field(..., min_length=1, max_length=600)
    help_fr: str | None = Field(default=None, max_length=1000)
    help_en: str | None = Field(default=None, max_length=1000)
    options: list[StudyOptionSchema] | None = None

    @field_validator("id", "label_fr", "label_en", mode="before")
    @classmethod
    def _strip_required_str(cls, value: Any) -> Any:
        if isinstance(value, str):
            return value.strip()
        return value

    @field_validator("help_fr", "help_en", mode="before")
    @classmethod
    def _strip_optional_str(cls, value: Any) -> Any:
        if isinstance(value, str):
            cleaned = value.strip()
            return cleaned or None
        return value

    @model_validator(mode="after")
    def _validate_question(self) -> StudyQuestionSchema:
        if not _ID_PATTERN.match(self.id):
            raise ValueError(
                f"Question id '{self.id}' must start with an alphanumeric character and "
                "contain only letters, digits, '-' or '_'."
            )
        if self.type in {"single_choice", "multi_choice"}:
            if not self.options:
                raise ValueError(f"Question '{self.id}' of type '{self.type}' requires options.")
            seen_values: set[str] = set()
            for opt in self.options:
                if opt.value in seen_values:
                    raise ValueError(
                        f"Duplicate option value '{opt.value}' in question '{self.id}'."
                    )
                seen_values.add(opt.value)
        else:
            self.options = None
        return self


class StudyConfigPayload(BaseModel):
    title_fr: str = Field(..., min_length=1, max_length=300)
    title_en: str = Field(..., min_length=1, max_length=300)
    intro_fr: str = Field(..., min_length=1, max_length=4000)
    intro_en: str = Field(..., min_length=1, max_length=4000)
    consent_fr: str = Field(..., min_length=1, max_length=1000)
    consent_en: str = Field(..., min_length=1, max_length=1000)
    is_open: bool = True
    questions: list[StudyQuestionSchema] = Field(..., min_length=1, max_length=40)

    @field_validator(
        "title_fr",
        "title_en",
        "intro_fr",
        "intro_en",
        "consent_fr",
        "consent_en",
        mode="before",
    )
    @classmethod
    def _strip_fields(cls, value: Any) -> Any:
        if isinstance(value, str):
            return value.strip()
        return value

    @model_validator(mode="after")
    def _unique_question_ids(self) -> StudyConfigPayload:
        seen: set[str] = set()
        for q in self.questions:
            if q.id in seen:
                raise ValueError(f"Duplicate question id '{q.id}'.")
            seen.add(q.id)
        return self


class StudyResponseSubmission(BaseModel):
    locale: str = Field(default="fr")
    answers: dict[str, Any] = Field(default_factory=dict)
    tested_stt: bool = False
    consent_accepted: bool = False
    contact_email: str | None = Field(default=None, max_length=320)

    @field_validator("contact_email", mode="before")
    @classmethod
    def _clean_email(cls, value: Any) -> Any:
        if isinstance(value, str):
            cleaned = value.strip()
            return cleaned or None
        return value


def _validate_and_normalize_answers(
    raw_answers: dict[str, Any],
    questions: list[dict[str, Any]],
) -> dict[str, str | list[str]]:
    """Validate submitted answers against the live study questions schema."""
    normalized: dict[str, str | list[str]] = {}
    questions_by_id = {str(q["id"]): q for q in questions}

    for q_id, q in questions_by_id.items():
        q_type = q["type"]
        required = bool(q.get("required", False))
        raw_val = raw_answers.get(q_id)
        options = q.get("options") or []
        allowed_values = {str(opt["value"]) for opt in options if "value" in opt}

        if q_type in {"short_text", "long_text"}:
            if raw_val is None or raw_val == "":
                if required:
                    raise APIError(
                        400,
                        f"Question '{q_id}' is required.",
                        error_type="invalid_request_error",
                        code="missing_required_answer",
                        param=f"answers.{q_id}",
                    )
                continue
            if not isinstance(raw_val, str):
                raise APIError(
                    400,
                    f"Answer for '{q_id}' must be a string.",
                    error_type="invalid_request_error",
                    code="invalid_answer_type",
                    param=f"answers.{q_id}",
                )
            text_val = raw_val.strip()
            if not text_val:
                if required:
                    raise APIError(
                        400,
                        f"Question '{q_id}' is required.",
                        error_type="invalid_request_error",
                        code="missing_required_answer",
                        param=f"answers.{q_id}",
                    )
                continue
            if len(text_val) > _MAX_ANSWER_LENGTH:
                raise APIError(
                    400,
                    f"Answer for '{q_id}' exceeds maximum length of {_MAX_ANSWER_LENGTH} chars.",
                    error_type="invalid_request_error",
                    code="answer_too_long",
                    param=f"answers.{q_id}",
                )
            normalized[q_id] = text_val

        elif q_type == "single_choice":
            if raw_val is None or raw_val == "":
                if required:
                    raise APIError(
                        400,
                        f"Question '{q_id}' is required.",
                        error_type="invalid_request_error",
                        code="missing_required_answer",
                        param=f"answers.{q_id}",
                    )
                continue
            if not isinstance(raw_val, str):
                raise APIError(
                    400,
                    f"Answer for '{q_id}' must be a single option string.",
                    error_type="invalid_request_error",
                    code="invalid_answer_type",
                    param=f"answers.{q_id}",
                )
            choice_val = raw_val.strip()
            if not choice_val:
                if required:
                    raise APIError(
                        400,
                        f"Question '{q_id}' is required.",
                        error_type="invalid_request_error",
                        code="missing_required_answer",
                        param=f"answers.{q_id}",
                    )
                continue
            if allowed_values and choice_val not in allowed_values:
                raise APIError(
                    400,
                    f"Invalid option '{choice_val}' for question '{q_id}'.",
                    error_type="invalid_request_error",
                    code="invalid_choice_value",
                    param=f"answers.{q_id}",
                )
            normalized[q_id] = choice_val

        elif q_type == "multi_choice":
            if raw_val is None or raw_val == []:
                if required:
                    raise APIError(
                        400,
                        f"Question '{q_id}' is required.",
                        error_type="invalid_request_error",
                        code="missing_required_answer",
                        param=f"answers.{q_id}",
                    )
                continue
            if not isinstance(raw_val, list) or not all(isinstance(v, str) for v in raw_val):
                raise APIError(
                    400,
                    f"Answer for '{q_id}' must be a list of option strings.",
                    error_type="invalid_request_error",
                    code="invalid_answer_type",
                    param=f"answers.{q_id}",
                )
            cleaned_list: list[str] = []
            for item in raw_val:
                val = item.strip()
                if not val:
                    continue
                if allowed_values and val not in allowed_values:
                    raise APIError(
                        400,
                        f"Invalid option '{val}' for question '{q_id}'.",
                        error_type="invalid_request_error",
                        code="invalid_choice_value",
                        param=f"answers.{q_id}",
                    )
                if val not in cleaned_list:
                    cleaned_list.append(val)
            if not cleaned_list:
                if required:
                    raise APIError(
                        400,
                        f"Question '{q_id}' is required.",
                        error_type="invalid_request_error",
                        code="missing_required_answer",
                        param=f"answers.{q_id}",
                    )
                continue
            normalized[q_id] = cleaned_list

    return normalized


@router.get("/public/study")
def get_public_study(request: Request) -> dict[str, Any]:
    """Return the active CNRS study configuration and current response count."""
    repo: Repository = request.app.state.repo
    cfg = repo.get_study_config()
    total = repo.count_study_responses()
    return cfg.to_dict(response_count=total)


@router.post("/public/study/responses")
def submit_study_response(
    payload: StudyResponseSubmission,
    request: Request,
) -> JSONResponse:
    """Record a participant response to the CNRS qualitative study (IP rate-limited)."""
    settings: Settings = request.app.state.settings
    repo: Repository = request.app.state.repo

    cfg_record = repo.get_study_config()
    cfg = cfg_record.config
    if not bool(cfg.get("is_open", True)):
        raise APIError(
            403,
            "This study questionnaire is currently closed.",
            error_type="permission_error",
            code="study_closed",
        )

    if not payload.consent_accepted:
        raise APIError(
            400,
            "Research consent must be accepted before submitting responses.",
            error_type="invalid_request_error",
            code="consent_required",
            param="consent_accepted",
        )

    if payload.contact_email is not None and (
        "@" not in payload.contact_email or "." not in payload.contact_email.split("@", 1)[-1]
    ):
        raise APIError(
            400,
            "Invalid contact email address.",
            error_type="invalid_request_error",
            code="invalid_email",
            param="contact_email",
        )

    questions = cfg.get("questions") or []
    normalized_answers = _validate_and_normalize_answers(payload.answers, questions)

    client_ip = extract_client_ip(request, trust_proxy_headers=settings.trust_proxy_headers)
    salted_ip_hash = hash_ip(client_ip, salt=settings.study_ip_salt)
    rate_headers = enforce_study_response_rate_limit(
        repo,
        ip_hash=salted_ip_hash,
        limit_per_hour=settings.study_response_rate_limit_per_hour,
    )

    saved = repo.create_study_response(
        locale=normalize_ui_locale(payload.locale),
        answers=normalized_answers,
        tested_stt=payload.tested_stt,
        consent_accepted=True,
        contact_email=payload.contact_email,
        ip_hash=salted_ip_hash,
    )

    return JSONResponse(
        status_code=201,
        content={
            "id": saved.id,
            "created_at": saved.created_at,
            "status": "recorded",
        },
        headers=rate_headers,
    )


@router.get("/admin/study/config", dependencies=[Depends(require_study_admin)])
def get_admin_study_config(request: Request) -> dict[str, Any]:
    """Read the full editable study configuration (researcher admin)."""
    repo: Repository = request.app.state.repo
    cfg = repo.get_study_config()
    total = repo.count_study_responses()
    return cfg.to_dict(response_count=total)


@router.put("/admin/study/config", dependencies=[Depends(require_study_admin)])
def update_admin_study_config(
    payload: StudyConfigPayload,
    request: Request,
) -> dict[str, Any]:
    """Update the study texts, open/closed toggle, and ordered qualitative questions."""
    repo: Repository = request.app.state.repo
    clean_dict = payload.model_dump(exclude_none=True)
    saved = repo.save_study_config(clean_dict)
    total = repo.count_study_responses()
    return saved.to_dict(response_count=total)


@router.get("/admin/study/responses", dependencies=[Depends(require_study_admin)])
def list_admin_study_responses(request: Request) -> dict[str, Any]:
    """List all recorded study responses (newest first) for the researcher."""
    repo: Repository = request.app.state.repo
    records = repo.list_study_responses()
    return {
        "total": len(records),
        "responses": [record.to_dict() for record in records],
    }


@router.delete(
    "/admin/study/responses/{response_id}",
    dependencies=[Depends(require_study_admin)],
)
def delete_admin_study_response(response_id: str, request: Request) -> dict[str, Any]:
    """Delete a single study response (e.g. spam or test submission)."""
    repo: Repository = request.app.state.repo
    deleted = repo.delete_study_response(response_id)
    if not deleted:
        raise APIError(
            404,
            f"Study response '{response_id}' not found.",
            error_type="invalid_request_error",
            code="study_response_not_found",
        )
    return {"id": response_id, "deleted": True}


@router.get("/admin/study/export.csv", dependencies=[Depends(require_study_admin)])
def export_admin_study_csv(request: Request) -> Response:
    """Export all study responses as UTF-8 CSV with BOM for Excel / R / LibreOffice."""
    repo: Repository = request.app.state.repo
    cfg = repo.get_study_config().config
    records = repo.list_study_responses()

    question_ids: list[str] = [str(q["id"]) for q in (cfg.get("questions") or [])]
    seen_ids = set(question_ids)
    # Preserve answers for historical questions that may have been removed later
    for record in records:
        for key in record.answers:
            if key not in seen_ids:
                question_ids.append(key)
                seen_ids.add(key)

    meta_columns = ["id", "created_at", "locale", "tested_stt", "contact_email"]
    fieldnames = [*meta_columns, *question_ids]

    buf = io.StringIO()
    writer = csv.DictWriter(buf, fieldnames=fieldnames, extrasaction="ignore")
    writer.writeheader()
    for record in records:
        row: dict[str, Any] = {
            "id": record.id,
            "created_at": record.created_at,
            "locale": record.locale,
            "tested_stt": "true" if record.tested_stt else "false",
            "contact_email": record.contact_email or "",
        }
        for q_id in question_ids:
            val = record.answers.get(q_id, "")
            if isinstance(val, list):
                row[q_id] = "; ".join(str(item) for item in val)
            elif val is None:
                row[q_id] = ""
            else:
                row[q_id] = str(val)
        writer.writerow(row)

    csv_body = "\ufeff" + buf.getvalue()
    return Response(
        content=csv_body.encode("utf-8"),
        media_type="text/csv; charset=utf-8",
        headers={
            "Content-Disposition": 'attachment; filename="komz-cnrs-study-responses.csv"',
            "Cache-Control": "no-store",
        },
    )


@router.get("/admin/study/export.json", dependencies=[Depends(require_study_admin)])
def export_admin_study_json(request: Request) -> Response:
    """Export full study configuration and responses as UTF-8 JSON for scientific analysis."""
    repo: Repository = request.app.state.repo
    cfg = repo.get_study_config()
    records = repo.list_study_responses()

    payload = {
        "exported_at": utc_now_iso(),
        "total": len(records),
        "config": cfg.to_dict(response_count=len(records)),
        "responses": [record.to_dict() for record in records],
    }
    return Response(
        content=json.dumps(payload, ensure_ascii=False, indent=2).encode("utf-8"),
        media_type="application/json; charset=utf-8",
        headers={
            "Content-Disposition": 'attachment; filename="komz-cnrs-study-export.json"',
            "Cache-Control": "no-store",
        },
    )
