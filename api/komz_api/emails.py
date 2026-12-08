"""Fault-tolerant transactional email delivery via Resend (https://api.resend.com/emails)."""

from __future__ import annotations

import html
import json
import logging
import re
import urllib.error
import urllib.request
from collections.abc import Callable
from dataclasses import dataclass
from typing import Any

from komz_api import __version__
from komz_api.config import Settings
from komz_api.db import AccessRequestRecord, ApiKeyRecord

logger = logging.getLogger(__name__)

RESEND_API_URL = "https://api.resend.com/emails"
KOMZ_CLOUD_URL = "https://komz.bzh/fr/cloud/"
DEFAULT_TIMEOUT_SECONDS = 10.0
USER_AGENT = f"komz-cloud-api/{__version__}"

HttpTransport = Callable[
    [str, dict[str, str], dict[str, Any], float],
    tuple[int, str],
]

_USAGE_TYPE_LABELS: dict[str, str] = {
    "open_source": "Open Source (Gratuit)",
    "non_commercial": "Non-Commercial / Recherche & Asso (Gratuit)",
    "commercial": "Commercial (Sur mesure)",
}

_TIER_LABELS: dict[str, str] = {
    "community_free": "Communauté & Open Source (community_free)",
    "commercial": "Commercial (commercial)",
}

_FONT_SANS = (
    "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif"
)
_FONT_MONO = "ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace"

_STYLE_BODY = (
    f"margin:0;padding:0;background-color:#F7FAF9;color:#0F172A;"
    f"font-family:{_FONT_SANS};-webkit-font-smoothing:antialiased;"
)
_STYLE_CARD = (
    "max-width:600px;background-color:#FFFFFF;border:1px solid #DCE7E4;"
    "border-radius:14px;overflow:hidden;"
)
_STYLE_EYEBROW = (
    "font-size:12px;font-weight:600;letter-spacing:0.06em;"
    "text-transform:uppercase;color:#0F766E;margin-bottom:6px;"
)
_STYLE_BOX = (
    "background-color:#F7FAF9;border:1px solid #DCE7E4;"
    "border-radius:10px;padding:16px 18px;margin:0 0 20px 0;"
)
_STYLE_BOX_TITLE = (
    "font-size:12px;font-weight:600;text-transform:uppercase;"
    "letter-spacing:0.05em;color:#0F766E;margin-bottom:10px;"
)
_STYLE_KEY_WRAP = (
    "background-color:#F0FDFA;border:1px solid #14B8A6;"
    "border-radius:10px;padding:16px 18px;margin:0 0 16px 0;"
)
_STYLE_KEY_CODE = (
    f"background-color:#FFFFFF;border:1px solid #DCE7E4;border-radius:8px;"
    f"padding:12px 14px;font-family:{_FONT_MONO};font-size:14px;"
    "font-weight:600;color:#0F172A;word-break:break-all;"
)
_STYLE_PRE = (
    f"margin:0;background-color:#0F172A;color:#E2E8F0;border-radius:8px;"
    f"padding:12px 14px;font-family:{_FONT_MONO};font-size:12px;"
    "line-height:1.5;overflow-x:auto;white-space:pre-wrap;word-break:break-all;"
)
_STYLE_BTN_PRIMARY = (
    "display:inline-block;background-color:#0F766E;color:#FFFFFF;"
    "text-decoration:none;font-size:14px;font-weight:600;"
    "padding:11px 20px;border-radius:8px;"
)
_STYLE_BTN_SECONDARY = (
    "display:inline-block;background-color:#FFFFFF;color:#0F766E;"
    "border:1px solid #0F766E;text-decoration:none;font-size:14px;"
    "font-weight:600;padding:10px 18px;border-radius:8px;"
)
_STYLE_FOOTER = (
    "padding:18px 32px;background-color:#F7FAF9;border-top:1px solid #DCE7E4;"
    "font-size:12px;line-height:1.5;color:#64748B;"
)
_STYLE_LINK = "color:#0F766E;text-decoration:underline;"


@dataclass(frozen=True)
class EmailSendResult:
    """Outcome of an outgoing transactional email attempt."""

    sent: bool
    email_id: str | None = None
    error: str | None = None
    skipped: bool = False


def _default_transport(
    url: str,
    headers: dict[str, str],
    payload: dict[str, Any],
    timeout: float,
) -> tuple[int, str]:
    body_bytes = json.dumps(payload).encode("utf-8")
    req = urllib.request.Request(url, data=body_bytes, headers=headers, method="POST")
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        raw_status = getattr(resp, "status", None)
        if raw_status is None:
            raw_status = resp.getcode()
        status_code = int(raw_status)
        text = resp.read().decode("utf-8", errors="replace")
        return status_code, text


def _sanitize_error_detail(
    detail: str,
    *,
    secrets_to_redact: tuple[str, ...] = (),
) -> str:
    cleaned = detail.replace("\r", " ").replace("\n", " ").strip()
    for secret in secrets_to_redact:
        if secret:
            cleaned = cleaned.replace(secret, "[REDACTED]")
    cleaned = re.sub(r"kmz_live_[A-Za-z0-9_-]+", "[REDACTED_API_KEY]", cleaned)
    cleaned = re.sub(r"kmz_sess_[A-Za-z0-9_-]+", "[REDACTED_SESSION_TOKEN]", cleaned)
    cleaned = re.sub(r"\bre_[A-Za-z0-9_-]{8,}\b", "[REDACTED_RESEND_KEY]", cleaned)
    if len(cleaned) > 240:
        cleaned = f"{cleaned[:237]}..."
    return cleaned


def _extract_resend_error_message(raw_body: str) -> str:
    if not raw_body:
        return ""
    try:
        parsed = json.loads(raw_body)
        if isinstance(parsed, dict):
            msg = parsed.get("message") or parsed.get("error") or parsed.get("name")
            if isinstance(msg, str) and msg.strip():
                return msg.strip()
    except ValueError:
        pass
    return raw_body.strip()


def _usage_label(usage_type: str) -> str:
    return _USAGE_TYPE_LABELS.get(usage_type, usage_type)


def _tier_label(tier: str) -> str:
    return _TIER_LABELS.get(tier, tier)


def _format_monthly_quota(seconds_limit: int | None) -> str:
    if seconds_limit is None:
        return "Illimité"
    if seconds_limit % 60 == 0:
        minutes = seconds_limit // 60
        return f"{minutes} minutes audio / mois"
    return f"{seconds_limit / 60:.1f} minutes audio / mois"


def _html_row(
    label: str,
    value_html: str,
    *,
    mono: bool = False,
    bold: bool = False,
    accent: bool = False,
) -> str:
    color = "#0F766E" if accent else "#0F172A"
    extra = f"font-family:{_FONT_MONO};font-size:13px;" if mono else ""
    if bold:
        extra += "font-weight:600;"
    return (
        "<tr>"
        f'<td style="padding:5px 0;color:#64748B;width:170px;">{label}</td>'
        f'<td style="padding:5px 0;color:{color};{extra}">{value_html}</td>'
        "</tr>"
    )


def _html_note_box(title: str, note: str, *, border_color: str = "#14B8A6") -> str:
    esc_note = html.escape(note.strip()).replace("\n", "<br />")
    style = (
        f"background-color:#F7FAF9;border-left:3px solid {border_color};"
        "padding:12px 14px;border-radius:0 8px 8px 0;margin:0 0 20px 0;"
    )
    return (
        f'<div style="{style}">'
        '<div style="font-size:12px;font-weight:600;color:#0F766E;margin-bottom:4px;">'
        f"{title}</div>"
        f'<div style="font-size:14px;color:#1E293B;">{esc_note}</div>'
        "</div>"
    )


def _render_html_layout(
    *,
    title: str,
    eyebrow: str,
    body_html: str,
    reply_to: str,
    lang: str = "fr",
) -> str:
    esc_title = html.escape(title)
    esc_eyebrow = html.escape(eyebrow)
    esc_reply = html.escape(reply_to)
    html_lang = lang if lang in {"fr", "br", "en"} else "fr"
    return (
        "<!DOCTYPE html>\n"
        f'<html lang="{html_lang}">\n'
        "<head>\n"
        '  <meta charset="utf-8" />\n'
        '  <meta name="viewport" content="width=device-width, initial-scale=1.0" />\n'
        f"  <title>{esc_title}</title>\n"
        "</head>\n"
        f'<body style="{_STYLE_BODY}">\n'
        '  <table role="presentation" width="100%" cellspacing="0" cellpadding="0"'
        ' style="background-color:#F7FAF9;padding:32px 16px;">\n'
        "    <tr>\n"
        '      <td align="center">\n'
        '        <table role="presentation" width="100%" cellspacing="0" cellpadding="0"'
        f' style="{_STYLE_CARD}">\n'
        "          <tr>\n"
        '            <td style="height:4px;background-color:#14B8A6;'
        'font-size:0;line-height:0;">&nbsp;</td>\n'
        "          </tr>\n"
        "          <tr>\n"
        '            <td style="padding:28px 32px 16px 32px;border-bottom:1px solid #DCE7E4;">\n'
        f'              <div style="{_STYLE_EYEBROW}">{esc_eyebrow}</div>\n'
        '              <div style="font-size:21px;font-weight:700;color:#0F172A;'
        f'line-height:1.3;">{esc_title}</div>\n'
        "            </td>\n"
        "          </tr>\n"
        "          <tr>\n"
        '            <td style="padding:24px 32px 28px 32px;font-size:15px;'
        'line-height:1.6;color:#1E293B;">\n'
        f"              {body_html}\n"
        "            </td>\n"
        "          </tr>\n"
        "          <tr>\n"
        f'            <td style="{_STYLE_FOOTER}">\n'
        "              <div><strong>Komz Cloud</strong> &middot; "
        "Reconnaissance vocale bretonne &amp; multilingue par Synapsr</div>\n"
        '              <div style="margin-top:4px;">\n'
        "                Besoin d&rsquo;aide&nbsp;? Répondez à cet e-mail ou écrivez à\n"
        f'                <a href="mailto:{esc_reply}" style="{_STYLE_LINK}">{esc_reply}</a>\n'
        "                &middot;\n"
        f'                <a href="{KOMZ_CLOUD_URL}" style="{_STYLE_LINK}">'
        "komz.bzh/fr/cloud/</a>\n"
        "              </div>\n"
        "            </td>\n"
        "          </tr>\n"
        "        </table>\n"
        "      </td>\n"
        "    </tr>\n"
        "  </table>\n"
        "</body>\n"
        "</html>"
    )


class EmailService:
    """Send Komz Cloud transactional emails via Resend without ever failing API requests."""

    def __init__(
        self,
        settings: Settings,
        *,
        transport: HttpTransport | None = None,
        timeout_seconds: float = DEFAULT_TIMEOUT_SECONDS,
    ) -> None:
        self._settings = settings
        self._transport: HttpTransport = transport or _default_transport
        self._timeout_seconds = timeout_seconds

    @property
    def is_enabled(self) -> bool:
        return bool(self._settings.resend_api_key.strip())

    def send_email(
        self,
        *,
        to: list[str],
        subject: str,
        html_body: str,
        text_body: str,
        reply_to: str | None = None,
    ) -> EmailSendResult:
        """Send a single transactional email via Resend. Never raises."""
        api_key = self._settings.resend_api_key.strip()
        if not api_key:
            return EmailSendResult(sent=False, skipped=True)

        recipients = [addr.strip() for addr in to if addr and addr.strip()]
        if not recipients:
            return EmailSendResult(sent=False, skipped=True)

        resolved_reply_to = (
            reply_to.strip()
            if reply_to is not None
            else self._settings.email_reply_to.strip()
        )
        payload: dict[str, Any] = {
            "from": self._settings.email_from,
            "to": recipients,
            "subject": subject,
            "html": html_body,
            "text": text_body,
        }
        if resolved_reply_to:
            payload["reply_to"] = resolved_reply_to

        headers = {
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
            "User-Agent": USER_AGENT,
        }

        try:
            status_code, response_body = self._transport(
                RESEND_API_URL,
                headers,
                payload,
                self._timeout_seconds,
            )
        except urllib.error.HTTPError as exc:
            raw_err = ""
            try:
                raw_err = exc.read().decode("utf-8", errors="replace")
            except Exception:
                raw_err = ""
            detail = _sanitize_error_detail(
                _extract_resend_error_message(raw_err) or str(exc.reason or ""),
                secrets_to_redact=(api_key,),
            )
            error_msg = f"Resend HTTP {exc.code}: {detail}" if detail else f"Resend HTTP {exc.code}"
            logger.warning(
                "Transactional email failed (status=%s, subject=%r, error=%s)",
                exc.code,
                subject,
                error_msg,
            )
            return EmailSendResult(sent=False, error=error_msg)
        except urllib.error.URLError as exc:
            detail = _sanitize_error_detail(
                str(exc.reason or type(exc).__name__),
                secrets_to_redact=(api_key,),
            )
            error_msg = f"Resend network error: {detail}"
            logger.warning(
                "Transactional email network error (subject=%r, error=%s)",
                subject,
                error_msg,
            )
            return EmailSendResult(sent=False, error=error_msg)
        except TimeoutError:
            error_msg = "Resend request timed out"
            logger.warning("Transactional email timed out (subject=%r)", subject)
            return EmailSendResult(sent=False, error=error_msg)
        except Exception as exc:  # noqa: BLE001 — fault-tolerant boundary
            detail = _sanitize_error_detail(
                f"{type(exc).__name__}: {exc}",
                secrets_to_redact=(api_key,),
            )
            error_msg = f"Resend delivery error: {detail}"
            logger.warning(
                "Transactional email unexpected error (subject=%r, error=%s)",
                subject,
                error_msg,
            )
            return EmailSendResult(sent=False, error=error_msg)

        if 200 <= status_code < 300:
            email_id: str | None = None
            try:
                parsed = json.loads(response_body)
                if isinstance(parsed, dict) and isinstance(parsed.get("id"), str):
                    email_id = parsed["id"]
            except ValueError:
                pass
            return EmailSendResult(sent=True, email_id=email_id)

        detail = _sanitize_error_detail(
            _extract_resend_error_message(response_body),
            secrets_to_redact=(api_key,),
        )
        error_msg = (
            f"Resend HTTP {status_code}: {detail}" if detail else f"Resend HTTP {status_code}"
        )
        logger.warning(
            "Transactional email rejected by Resend (status=%s, subject=%r, error=%s)",
            status_code,
            subject,
            error_msg,
        )
        return EmailSendResult(sent=False, error=error_msg)

    def send_access_request_acknowledgement(
        self,
        record: AccessRequestRecord,
    ) -> EmailSendResult:
        """Send confirmation email to the requester after POST /v1/access-requests."""
        console_url = self._settings.console_url.rstrip("/")
        reply_to = self._settings.email_reply_to or "contact@synapsr.io"
        usage_label = _usage_label(record.usage_type)
        models_str = ", ".join(record.models)

        subject = "[Komz Cloud] Demande d’accès API bien reçue"

        delay_text = (
            "Notre équipe examine les demandes commerciales sous 24 à 48 h ouvrées afin de "
            "préparer des quotas adaptés à votre volume."
            if record.usage_type == "commercial"
            else "Les demandes open source et non commerciales sont examinées rapidement "
            "(en règle générale sous 24 à 48 h ouvrées)."
        )

        rows = [
            _html_row("Référence", html.escape(record.id), mono=True),
            _html_row("Type d&rsquo;usage", html.escape(usage_label), bold=True),
            _html_row("Modèles demandés", html.escape(models_str), mono=True),
        ]
        volume_line_text = ""
        if record.expected_monthly_minutes is not None:
            rows.append(
                _html_row("Volume estimé", f"{record.expected_monthly_minutes} min / mois")
            )
            volume_line_text = f"- Volume estimé : {record.expected_monthly_minutes} min / mois\n"

        esc_name = html.escape(record.name)
        esc_console = html.escape(console_url, quote=True)
        rows_html = "\n".join(rows)

        body_html = (
            f'<p style="margin:0 0 16px 0;">Bonjour {esc_name},</p>'
            '<p style="margin:0 0 18px 0;">'
            "Nous avons bien reçu votre demande d&rsquo;accès à "
            f"<strong>Komz Cloud API</strong>. {html.escape(delay_text)}"
            "</p>"
            f'<div style="{_STYLE_BOX}">'
            f'<div style="{_STYLE_BOX_TITLE}">Récapitulatif de votre demande</div>'
            '<table role="presentation" width="100%" cellspacing="0" cellpadding="0"'
            f' style="font-size:14px;">{rows_html}</table>'
            "</div>"
            '<p style="margin:0 0 20px 0;">'
            "Dès validation, vous recevrez un e-mail contenant votre clé API ainsi que les "
            "exemples d&rsquo;intégration compatibles avec le SDK OpenAI."
            "</p>"
            '<table role="presentation" cellspacing="0" cellpadding="0" style="margin:0 0 8px 0;">'
            "<tr>"
            '<td style="padding-right:10px;">'
            f'<a href="{esc_console}" style="{_STYLE_BTN_PRIMARY}">Ouvrir la Console Komz</a>'
            "</td>"
            "<td>"
            f'<a href="{KOMZ_CLOUD_URL}" style="{_STYLE_BTN_SECONDARY}">Découvrir Komz Cloud</a>'
            "</td>"
            "</tr>"
            "</table>"
        )

        html_doc = _render_html_layout(
            title="Demande d’accès API bien reçue",
            eyebrow="Komz Cloud API",
            body_html=body_html,
            reply_to=reply_to,
        )

        text_doc = (
            f"Bonjour {record.name},\n\n"
            "Nous avons bien reçu votre demande d'accès à Komz Cloud API.\n"
            f"{delay_text}\n\n"
            "Récapitulatif de votre demande :\n"
            f"- Référence : {record.id}\n"
            f"- Type d'usage : {usage_label}\n"
            f"- Modèles demandés : {models_str}\n"
            f"{volume_line_text}\n"
            "Dès validation, vous recevrez un e-mail contenant votre clé API et les exemples "
            "d'intégration OpenAI-compatibles.\n\n"
            f"Console Komz Cloud : {console_url}\n"
            f"Documentation & offre : {KOMZ_CLOUD_URL}\n"
            f"Contact : {reply_to}\n"
        )

        return self.send_email(
            to=[record.email],
            subject=subject,
            html_body=html_doc,
            text_body=text_doc,
        )

    def send_access_request_admin_notification(
        self,
        record: AccessRequestRecord,
    ) -> EmailSendResult:
        """Notify the Komz team when a new public access request is submitted."""
        admin_email = self._settings.admin_notify_email.strip()
        if not admin_email:
            return EmailSendResult(sent=False, skipped=True)

        console_url = self._settings.console_url.rstrip("/")
        admin_url = f"{console_url}/admin"
        reply_to = self._settings.email_reply_to or "contact@synapsr.io"
        usage_label = _usage_label(record.usage_type)
        models_str = ", ".join(record.models)

        subject = f"[Komz Cloud] Nouvelle demande API ({record.usage_type}) — {record.name}"

        esc_email = html.escape(record.email)
        email_link = f'<a href="mailto:{esc_email}" style="{_STYLE_LINK}">{esc_email}</a>'

        if record.project_url:
            esc_url = html.escape(record.project_url, quote=True)
            project_url_html = (
                f'<a href="{esc_url}" style="{_STYLE_LINK}">'
                f"{html.escape(record.project_url)}</a>"
            )
            project_url_text = record.project_url
        else:
            project_url_html = "—"
            project_url_text = "—"

        volume_str = (
            f"{record.expected_monthly_minutes} min / mois"
            if record.expected_monthly_minutes is not None
            else "Non précisé"
        )

        rows_html = "\n".join(
            [
                _html_row("ID", html.escape(record.id), mono=True),
                _html_row("Demandeur", html.escape(record.name), bold=True),
                _html_row("E-mail", email_link),
                _html_row("Organisation", html.escape(record.organization or "—")),
                _html_row("URL projet", project_url_html),
                _html_row("Usage", html.escape(f"{usage_label} ({record.usage_type})"), bold=True),
                _html_row("Modèles", html.escape(models_str), mono=True),
                _html_row("Volume estimé", html.escape(volume_str)),
            ]
        )

        notes_html = _html_note_box("Notes du demandeur", record.notes) if record.notes else ""
        notes_text = record.notes or "—"
        esc_admin_url = html.escape(admin_url, quote=True)

        body_html = (
            '<p style="margin:0 0 16px 0;">'
            "Une nouvelle demande d&rsquo;accès à <strong>Komz Cloud API</strong> "
            "est en attente de validation."
            "</p>"
            f'<div style="{_STYLE_BOX}">'
            '<table role="presentation" width="100%" cellspacing="0" cellpadding="0"'
            f' style="font-size:14px;">{rows_html}</table>'
            "</div>"
            f"{notes_html}"
            '<p style="margin:0;">'
            f'<a href="{esc_admin_url}" style="{_STYLE_BTN_PRIMARY}">'
            "Approuver ou refuser dans la Console Admin</a>"
            "</p>"
        )

        html_doc = _render_html_layout(
            title=f"Nouvelle demande API — {record.name}",
            eyebrow="Notification Admin · Komz Cloud",
            body_html=body_html,
            reply_to=reply_to,
        )

        text_doc = (
            "Nouvelle demande d'accès Komz Cloud API en attente de validation :\n\n"
            f"- ID : {record.id}\n"
            f"- Nom : {record.name}\n"
            f"- E-mail : {record.email}\n"
            f"- Organisation : {record.organization or '—'}\n"
            f"- URL projet : {project_url_text}\n"
            f"- Usage : {usage_label} ({record.usage_type})\n"
            f"- Modèles : {models_str}\n"
            f"- Volume mensuel estimé : {volume_str}\n"
            f"- Notes : {notes_text}\n\n"
            f"Approuver ou refuser en 1 clic : {admin_url}\n"
        )

        return self.send_email(
            to=[admin_email],
            subject=subject,
            html_body=html_doc,
            text_body=text_doc,
            reply_to=record.email,
        )

    def send_api_key_issued(
        self,
        *,
        recipient_email: str,
        recipient_name: str | None,
        key_record: ApiKeyRecord,
        raw_key: str,
        review_note: str | None = None,
    ) -> EmailSendResult:
        """Deliver a newly minted API key, quotas, base URL, and quickstart snippets."""
        public_v1 = f"{self._settings.public_url.rstrip('/')}/v1"
        console_url = self._settings.console_url.rstrip("/")
        keys_url = f"{console_url}/keys"
        reply_to = self._settings.email_reply_to or "contact@synapsr.io"

        tier_display = _tier_label(key_record.tier)
        rate_str = f"{key_record.rate_limit_per_hour} requêtes / heure"
        monthly_str = _format_monthly_quota(key_record.monthly_audio_seconds_limit)
        max_file_str = f"{key_record.max_file_size_mb} Mo"

        subject = "[Komz Cloud] Votre clé API est prête"

        greeting = f"Bonjour {recipient_name}," if recipient_name else "Bonjour,"
        esc_greeting = html.escape(greeting)
        esc_raw_key = html.escape(raw_key)
        esc_key_name = html.escape(key_record.name)
        esc_keys_url = html.escape(keys_url, quote=True)

        curl_snippet = (
            f"curl -sS {public_v1}/audio/transcriptions \\\n"
            f'  -H "Authorization: Bearer {raw_key}" \\\n'
            '  -F "file=@sample.wav" \\\n'
            '  -F "model=komz-max-v5" \\\n'
            '  -F "language=br"'
        )
        python_snippet = (
            "from openai import OpenAI\n\n"
            "client = OpenAI(\n"
            f'    base_url="{public_v1}",\n'
            f'    api_key="{raw_key}",\n'
            ")\n\n"
            'with open("sample.wav", "rb") as audio_file:\n'
            "    transcript = client.audio.transcriptions.create(\n"
            '        model="komz-pro-v4",  # ou komz-mini-v4 / komz-max-v5\n'
            "        file=audio_file,\n"
            '        language="br",\n'
            "    )\n\n"
            "print(transcript.text)"
        )

        note_html = ""
        note_text = ""
        if review_note and review_note.strip():
            note_html = _html_note_box("Note de l&rsquo;équipe", review_note)
            note_text = f"Note de l'équipe : {review_note.strip()}\n\n"

        quota_rows = "\n".join(
            [
                _html_row("Palier", html.escape(tier_display), bold=True),
                _html_row("Requêtes / heure", html.escape(rate_str)),
                _html_row("Quota audio mensuel", html.escape(monthly_str)),
                _html_row("Taille max. par fichier", html.escape(max_file_str)),
                _html_row("Base URL (OpenAI)", html.escape(public_v1), mono=True, accent=True),
                _html_row(
                    "Modèles disponibles",
                    "komz-mini-v4, komz-pro-v4, komz-max-v5",
                    mono=True,
                ),
            ]
        )

        body_html = (
            f'<p style="margin:0 0 16px 0;">{esc_greeting}</p>'
            '<p style="margin:0 0 18px 0;">'
            "Votre accès à <strong>Komz Cloud API</strong> a été validé. "
            f"Voici votre clé API personnelle pour <strong>{esc_key_name}</strong>&nbsp;:"
            "</p>"
            f'<div style="{_STYLE_KEY_WRAP}">'
            f'<div style="{_STYLE_BOX_TITLE}">Votre clé API Komz Cloud</div>'
            f'<div style="{_STYLE_KEY_CODE}">{esc_raw_key}</div>'
            '<p style="margin:10px 0 0 0;font-size:12px;color:#0F766E;">'
            "<strong>Avertissement de sécurité :</strong> conservez cette clé en lieu sûr "
            "dès maintenant. Elle est hachée côté serveur et ne sera plus jamais affichée "
            "ailleurs. Ne la publiez jamais dans un dépôt Git public."
            "</p>"
            "</div>"
            f"{note_html}"
            f'<div style="{_STYLE_BOX}">'
            f'<div style="{_STYLE_BOX_TITLE}">Palier &amp; quotas associés</div>'
            '<table role="presentation" width="100%" cellspacing="0" cellpadding="0"'
            f' style="font-size:14px;">{quota_rows}</table>'
            "</div>"
            '<div style="margin:0 0 16px 0;">'
            '<div style="font-size:13px;font-weight:600;color:#0F172A;margin-bottom:6px;">'
            "Démarrage rapide — cURL</div>"
            f'<pre style="{_STYLE_PRE}">{html.escape(curl_snippet)}</pre>'
            "</div>"
            '<div style="margin:0 0 22px 0;">'
            '<div style="font-size:13px;font-weight:600;color:#0F172A;margin-bottom:6px;">'
            "Démarrage rapide — Python (SDK OpenAI)</div>"
            f'<pre style="{_STYLE_PRE}">{html.escape(python_snippet)}</pre>'
            "</div>"
            '<table role="presentation" cellspacing="0" cellpadding="0" style="margin:0;">'
            "<tr>"
            '<td style="padding-right:10px;">'
            f'<a href="{esc_keys_url}" style="{_STYLE_BTN_PRIMARY}">'
            "Suivre ma consommation &amp; tester dans le Studio</a>"
            "</td>"
            "<td>"
            f'<a href="{html.escape(console_url, quote=True)}" style="{_STYLE_BTN_SECONDARY}">'
            "Ouvrir la Console Komz</a>"
            "</td>"
            "</tr>"
            "</table>"
        )

        html_doc = _render_html_layout(
            title="Votre clé API Komz Cloud est prête",
            eyebrow="Accès activé · Komz Cloud",
            body_html=body_html,
            reply_to=reply_to,
        )

        text_doc = (
            f"{greeting}\n\n"
            f"Votre accès à Komz Cloud API a été validé ({key_record.name}).\n\n"
            f"VOTRE CLÉ API :\n{raw_key}\n\n"
            "AVERTISSEMENT DE SÉCURITÉ : conservez cette clé en lieu sûr dès maintenant. "
            "Elle ne sera plus jamais affichée ailleurs.\n\n"
            f"{note_text}"
            "Palier & quotas :\n"
            f"- Palier : {tier_display}\n"
            f"- Requêtes / heure : {rate_str}\n"
            f"- Quota audio mensuel : {monthly_str}\n"
            f"- Taille max. par fichier : {max_file_str}\n"
            f"- Base URL OpenAI-compatible : {public_v1}\n"
            "- Modèles disponibles : komz-mini-v4, komz-pro-v4, komz-max-v5\n\n"
            "Exemple cURL :\n"
            f"{curl_snippet}\n\n"
            "Exemple Python (SDK OpenAI) :\n"
            f"{python_snippet}\n\n"
            f"Console Komz Cloud (connexion par e-mail) : {console_url}\n"
            f"Suivre votre consommation et tester dans le Studio : {keys_url}\n"
            f"Contact : {reply_to}\n"
        )

        return self.send_email(
            to=[recipient_email],
            subject=subject,
            html_body=html_doc,
            text_body=text_doc,
        )

    def send_access_request_rejected(
        self,
        record: AccessRequestRecord,
        *,
        review_note: str | None = None,
    ) -> EmailSendResult:
        """Send a courteous refusal email when an access request is rejected."""
        reply_to = self._settings.email_reply_to or "contact@synapsr.io"
        subject = "[Komz Cloud] Suite à votre demande d’accès API"

        esc_name = html.escape(record.name)
        esc_id = html.escape(record.id)
        esc_reply = html.escape(reply_to)

        note_html = ""
        note_text = ""
        if review_note and review_note.strip():
            note_html = _html_note_box(
                "Précision de notre équipe",
                review_note,
                border_color="#0F766E",
            )
            note_text = f"Précision de notre équipe :\n{review_note.strip()}\n\n"

        id_code = f'<code style="font-family:{_FONT_MONO};font-size:13px;">{esc_id}</code>'
        reply_link = f'<a href="mailto:{esc_reply}" style="{_STYLE_LINK}">{esc_reply}</a>'

        body_html = (
            f'<p style="margin:0 0 16px 0;">Bonjour {esc_name},</p>'
            '<p style="margin:0 0 18px 0;">'
            "Merci pour votre intérêt pour <strong>Komz Cloud API</strong>. "
            f"Après examen de votre demande ({id_code}), "
            "nous ne sommes malheureusement pas en mesure de la valider en l&rsquo;état."
            "</p>"
            f"{note_html}"
            '<p style="margin:0 0 18px 0;">'
            "Si vous souhaitez nous apporter des précisions sur votre projet, ajuster votre "
            "besoin ou discuter d&rsquo;une offre dédiée, n&rsquo;hésitez pas à répondre "
            f"directement à cet e-mail ou à nous écrire à {reply_link}."
            "</p>"
            '<p style="margin:0;color:#475569;">'
            "À bientôt,<br /><strong>L&rsquo;équipe Komz Cloud</strong>"
            "</p>"
        )

        html_doc = _render_html_layout(
            title="Suite à votre demande d’accès API",
            eyebrow="Komz Cloud API",
            body_html=body_html,
            reply_to=reply_to,
        )

        text_doc = (
            f"Bonjour {record.name},\n\n"
            f"Merci pour votre intérêt pour Komz Cloud API. Après examen de votre demande "
            f"({record.id}), nous ne sommes malheureusement pas en mesure de la valider "
            "en l'état.\n\n"
            f"{note_text}"
            "Si vous souhaitez nous apporter des précisions sur votre projet ou discuter de votre "
            f"besoin, n'hésitez pas à répondre à cet e-mail ou à nous écrire à {reply_to}.\n\n"
            "À bientôt,\n"
            "L'équipe Komz Cloud\n"
        )

        return self.send_email(
            to=[record.email],
            subject=subject,
            html_body=html_doc,
            text_body=text_doc,
        )

    def send_login_code_email(
        self,
        *,
        recipient_email: str,
        code: str,
        magic_url: str,
        locale: str = "fr",
        expires_in_minutes: int = 15,
    ) -> EmailSendResult:
        """Send passwordless 6-digit OTP code + 1-click magic link email (FR / BR / EN)."""
        lang = locale if locale in {"fr", "br", "en"} else "fr"
        reply_to = self._settings.email_reply_to or "contact@synapsr.io"

        copy_by_lang: dict[str, dict[str, str]] = {
            "fr": {
                "subject": f"[Komz Cloud] Votre code de connexion : {code}",
                "eyebrow": "Connexion sans mot de passe · Komz Cloud",
                "title": "Votre code de connexion Komz Cloud",
                "intro": (
                    "Utilisez le code à 6 chiffres ci-dessous ou cliquez directement sur le "
                    "bouton pour vous connecter à la console Komz Cloud."
                ),
                "code_label": "Votre code à usage unique",
                "cta": "Se connecter en 1 clic",
                "validity": (
                    f"Ce code et ce lien sont valables {expires_in_minutes} minutes "
                    "et ne peuvent être utilisés qu’une seule fois."
                ),
                "ignore": (
                    "Si vous n’êtes pas à l’origine de cette demande, vous pouvez "
                    "simplement ignorer cet e-mail."
                ),
                "link_fallback": "Ou copiez ce lien dans votre navigateur :",
            },
            "br": {
                "subject": f"[Komz Cloud] Ho kod kevreañ : {code}",
                "eyebrow": "Kevreañ hep ger-tremen · Komz Cloud",
                "title": "Ho kod kevreañ Komz Cloud",
                "intro": (
                    "Implijit ar c’hod 6 sifr amañ dindan pe klikit war-eeun war an afell "
                    "evit kevreañ ouzh konsolenn Komz Cloud."
                ),
                "code_label": "Ho kod un-implij",
                "cta": "Kevreañ en 1 c’hlik",
                "validity": (
                    f"Talvoudek eo ar c’hod hag al liamm-mañ e-pad {expires_in_minutes} munutenn "
                    "ha ne c’hallont bezañ implijet nemet ur wech."
                ),
                "ignore": (
                    "Ma n’ho peus ket goulennet ar c’hevreañ-mañ e c’hallit lezel "
                    "ar postel-mañ a-gostez."
                ),
                "link_fallback": "Pe eilit al liamm-mañ en ho merdeer :",
            },
            "en": {
                "subject": f"[Komz Cloud] Your sign-in code: {code}",
                "eyebrow": "Passwordless sign-in · Komz Cloud",
                "title": "Your Komz Cloud sign-in code",
                "intro": (
                    "Enter the 6-digit code below or click the button to sign in directly "
                    "to the Komz Cloud Console."
                ),
                "code_label": "Your one-time code",
                "cta": "Sign in with 1 click",
                "validity": (
                    f"This code and link expire in {expires_in_minutes} minutes "
                    "and can only be used once."
                ),
                "ignore": (
                    "If you did not request this sign-in email, you can safely ignore it."
                ),
                "link_fallback": "Or copy this link into your browser:",
            },
        }
        copy = copy_by_lang[lang]

        esc_code = html.escape(code)
        esc_magic_url = html.escape(magic_url, quote=True)
        esc_magic_display = html.escape(magic_url)

        code_style = (
            f"background-color:#FFFFFF;border:1px solid #14B8A6;border-radius:10px;"
            f"padding:16px 20px;font-family:{_FONT_MONO};font-size:32px;font-weight:700;"
            "letter-spacing:0.24em;color:#0F172A;text-align:center;"
        )

        body_html = (
            f'<p style="margin:0 0 18px 0;">{html.escape(copy["intro"])}</p>'
            f'<div style="{_STYLE_KEY_WRAP}">'
            f'<div style="{_STYLE_BOX_TITLE}">{html.escape(copy["code_label"])}</div>'
            f'<div style="{code_style}">{esc_code}</div>'
            "</div>"
            '<p style="margin:0 0 20px 0;text-align:center;">'
            f'<a href="{esc_magic_url}" style="{_STYLE_BTN_PRIMARY}">'
            f'{html.escape(copy["cta"])}</a>'
            "</p>"
            '<p style="margin:0 0 12px 0;font-size:13px;color:#475569;">'
            f'{html.escape(copy["validity"])}'
            "</p>"
            '<p style="margin:0 0 16px 0;font-size:12px;color:#64748B;word-break:break-all;">'
            f'{html.escape(copy["link_fallback"])}<br />'
            f'<a href="{esc_magic_url}" style="{_STYLE_LINK}">{esc_magic_display}</a>'
            "</p>"
            '<p style="margin:0;font-size:12px;color:#64748B;">'
            f'{html.escape(copy["ignore"])}'
            "</p>"
        )

        html_doc = _render_html_layout(
            title=copy["title"],
            eyebrow=copy["eyebrow"],
            body_html=body_html,
            reply_to=reply_to,
            lang=lang,
        )

        text_doc = (
            f"{copy['title']}\n\n"
            f"{copy['intro']}\n\n"
            f"{copy['code_label']} : {code}\n\n"
            f"{copy['cta']} :\n{magic_url}\n\n"
            f"{copy['validity']}\n"
            f"{copy['ignore']}\n"
        )

        return self.send_email(
            to=[recipient_email],
            subject=copy["subject"],
            html_body=html_doc,
            text_body=text_doc,
        )
