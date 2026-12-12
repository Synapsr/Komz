#!/usr/bin/env python3
"""Snapshot and revoke ephemeral Apple Development certificates created by CI.

Uses only the Python 3 standard library plus ``openssl dgst -sha256 -sign`` to
mint App Store Connect ES256 JWTs with zero third-party Python dependencies.

Workflow usage:
  1. Before ``xcodebuild archive``:
       python3 apps/ios/scripts/asc-dev-certs.py snapshot \
         --key-path "$RUNNER_TEMP/AuthKey.p8" \
         --output "$RUNNER_TEMP/asc-dev-certs-before.json"
  2. In an ``if: always()`` step before deleting ``AuthKey.p8``:
       python3 apps/ios/scripts/asc-dev-certs.py cleanup \
         --key-path "$RUNNER_TEMP/AuthKey.p8" \
         --snapshot "$RUNNER_TEMP/asc-dev-certs-before.json"

Only newly created ``DEVELOPMENT`` certificates whose name or displayName
contains ``Created via API`` are ever revoked. Pre-existing certificates and
all other certificate types are never touched.
"""

from __future__ import annotations

import argparse
import base64
import json
import os
import subprocess
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from typing import Any

DEFAULT_API_BASE = "https://api.appstoreconnect.apple.com"
EPHEMERAL_NAME_MARKER = "Created via API"
TARGET_CERT_TYPE = "DEVELOPMENT"


def _b64url(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def _read_der_length(buf: bytes, offset: int) -> tuple[int, int]:
    if offset >= len(buf):
        raise ValueError("Truncated DER length")
    first = buf[offset]
    offset += 1
    if first < 0x80:
        return first, offset
    num_bytes = first & 0x7F
    if num_bytes == 0 or offset + num_bytes > len(buf):
        raise ValueError("Invalid DER length encoding")
    length = int.from_bytes(buf[offset : offset + num_bytes], "big")
    return length, offset + num_bytes


def der_to_raw_es256(der: bytes) -> bytes:
    """Convert an ASN.1 DER ECDSA P-256 signature into raw 64-byte R||S (RFC 7515)."""
    if len(der) < 8 or der[0] != 0x30:
        raise ValueError("Expected ASN.1 SEQUENCE in ECDSA signature")
    seq_len, offset = _read_der_length(der, 1)
    if offset + seq_len != len(der):
        raise ValueError("Unexpected trailing data in ASN.1 SEQUENCE")

    parts: list[bytes] = []
    for _ in range(2):
        if offset >= len(der) or der[offset] != 0x02:
            raise ValueError("Expected ASN.1 INTEGER in ECDSA signature")
        int_len, offset = _read_der_length(der, offset + 1)
        if int_len <= 0 or offset + int_len > len(der):
            raise ValueError("Invalid ASN.1 INTEGER length in ECDSA signature")
        raw_int = der[offset : offset + int_len]
        offset += int_len
        stripped = raw_int.lstrip(b"\x00")
        if len(stripped) > 32:
            raise ValueError(f"ECDSA integer too large for P-256 ({len(stripped)} bytes)")
        parts.append(stripped.rjust(32, b"\x00"))

    if offset != len(der):
        raise ValueError("Extra bytes after ECDSA (r, s) integers")
    return parts[0] + parts[1]


def build_asc_jwt(key_path: str, key_id: str, issuer_id: str, now: int | None = None) -> str:
    """Build a short-lived ES256 App Store Connect API JWT using openssl."""
    issued_at = int(time.time()) if now is None else int(now)
    header = {"alg": "ES256", "kid": key_id, "typ": "JWT"}
    payload = {
        "iss": issuer_id,
        "iat": issued_at,
        "exp": issued_at + 600,
        "aud": "appstoreconnect-v1",
    }
    signing_input = (
        f"{_b64url(json.dumps(header, separators=(',', ':')).encode('utf-8'))}."
        f"{_b64url(json.dumps(payload, separators=(',', ':')).encode('utf-8'))}"
    ).encode("ascii")

    proc = subprocess.run(
        ["openssl", "dgst", "-sha256", "-sign", key_path],
        input=signing_input,
        capture_output=True,
        check=False,
    )
    if proc.returncode != 0:
        err = proc.stderr.decode("utf-8", errors="replace").strip()
        raise RuntimeError(f"openssl ES256 signing failed (exit {proc.returncode}): {err}")

    raw_sig = der_to_raw_es256(proc.stdout)
    return f"{signing_input.decode('ascii')}.{_b64url(raw_sig)}"


def _api_request(
    method: str,
    url: str,
    token: str,
    timeout: int = 30,
) -> tuple[int, dict[str, Any] | None]:
    req = urllib.request.Request(
        url,
        method=method,
        headers={
            "Authorization": f"Bearer {token}",
            "Accept": "application/json",
        },
    )
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            status = resp.status
            body = resp.read()
            if not body:
                return status, None
            return status, json.loads(body.decode("utf-8"))
    except urllib.error.HTTPError as exc:
        body_text = exc.read().decode("utf-8", errors="replace").strip()
        if exc.code == 404 and method == "DELETE":
            return 404, None
        raise RuntimeError(f"ASC API {method} {url} failed with HTTP {exc.code}: {body_text[:500]}") from exc


def list_development_certificates(api_base: str, token: str) -> list[dict[str, Any]]:
    """Return all DEVELOPMENT certificates on the account (handling pagination)."""
    query = urllib.parse.urlencode(
        {"filter[certificateType]": TARGET_CERT_TYPE, "limit": "200"}
    )
    next_url: str | None = f"{api_base.rstrip('/')}/v1/certificates?{query}"
    certs: list[dict[str, Any]] = []
    seen_urls: set[str] = set()

    while next_url and next_url not in seen_urls:
        seen_urls.add(next_url)
        _, payload = _api_request("GET", next_url, token)
        if not payload:
            break
        data = payload.get("data") or []
        if isinstance(data, list):
            certs.extend(data)
        links = payload.get("links") or {}
        next_link = links.get("next") if isinstance(links, dict) else None
        if isinstance(next_link, str) and next_link.startswith("/"):
            next_url = f"{api_base.rstrip('/')}{next_link}"
        elif isinstance(next_link, str) and next_link:
            next_url = next_link
        else:
            next_url = None

    return certs


def is_ephemeral_api_dev_cert(cert: dict[str, Any], pre_existing_ids: set[str]) -> bool:
    """Return True iff cert is a newly created DEVELOPMENT cert marked 'Created via API'."""
    cert_id = cert.get("id")
    if not isinstance(cert_id, str) or not cert_id or cert_id in pre_existing_ids:
        return False
    attrs = cert.get("attributes") or {}
    if not isinstance(attrs, dict):
        return False
    if attrs.get("certificateType") != TARGET_CERT_TYPE:
        return False
    name = str(attrs.get("name") or "")
    display_name = str(attrs.get("displayName") or "")
    return EPHEMERAL_NAME_MARKER in name or EPHEMERAL_NAME_MARKER in display_name


def cmd_snapshot(args: argparse.Namespace) -> int:
    key_id = args.key_id or os.environ.get("APP_STORE_CONNECT_KEY_ID", "").strip()
    issuer_id = args.issuer_id or os.environ.get("APP_STORE_CONNECT_ISSUER_ID", "").strip()
    if not key_id or not issuer_id:
        print("Missing APP_STORE_CONNECT_KEY_ID or APP_STORE_CONNECT_ISSUER_ID", file=sys.stderr)
        return 1
    if not os.path.isfile(args.key_path):
        print(f"ASC private key not found: {args.key_path}", file=sys.stderr)
        return 1

    token = build_asc_jwt(args.key_path, key_id, issuer_id)
    certs = list_development_certificates(args.api_base, token)
    cert_ids = sorted({c["id"] for c in certs if isinstance(c.get("id"), str) and c["id"]})

    snapshot_data = {"ids": cert_ids, "count": len(cert_ids)}
    with open(args.output, "w", encoding="utf-8") as fh:
        json.dump(snapshot_data, fh, indent=2)
        fh.write("\n")
    os.chmod(args.output, 0o600)

    print(f"Recorded {len(cert_ids)} pre-existing {TARGET_CERT_TYPE} certificate(s).")
    return 0


def cmd_cleanup(args: argparse.Namespace) -> int:
    if not os.path.isfile(args.snapshot):
        print("No pre-archive certificate snapshot found; skipping certificate cleanup.")
        return 0
    if not os.path.isfile(args.key_path):
        print("ASC private key not present; skipping certificate cleanup.")
        return 0

    key_id = args.key_id or os.environ.get("APP_STORE_CONNECT_KEY_ID", "").strip()
    issuer_id = args.issuer_id or os.environ.get("APP_STORE_CONNECT_ISSUER_ID", "").strip()
    if not key_id or not issuer_id:
        print("ASC key/issuer ID missing; skipping certificate cleanup.")
        return 0

    with open(args.snapshot, "r", encoding="utf-8") as fh:
        snapshot = json.load(fh)
    pre_existing_ids = set(snapshot.get("ids") or [])

    token = build_asc_jwt(args.key_path, key_id, issuer_id)
    current_certs = list_development_certificates(args.api_base, token)
    to_revoke = [c for c in current_certs if is_ephemeral_api_dev_cert(c, pre_existing_ids)]

    if not to_revoke:
        print("No new ephemeral 'Created via API' DEVELOPMENT certificates to revoke.")
        return 0

    revoked = 0
    failed = 0
    for cert in to_revoke:
        cert_id = cert["id"]
        attrs = cert.get("attributes") or {}
        label = attrs.get("name") or attrs.get("displayName") or cert_id
        delete_url = f"{args.api_base.rstrip('/')}/v1/certificates/{urllib.parse.quote(cert_id, safe='')}"
        try:
            status, _ = _api_request("DELETE", delete_url, token)
            if status == 404:
                print(f"Certificate {cert_id} ({label}) already revoked.")
            else:
                print(f"Revoked ephemeral certificate {cert_id} ({label}).")
                revoked += 1
        except Exception as exc:  # noqa: BLE001
            failed += 1
            print(f"Warning: failed to revoke certificate {cert_id} ({label}): {exc}", file=sys.stderr)

    print(f"Ephemeral certificate cleanup complete: revoked={revoked}, failed={failed}.")
    return 1 if failed > 0 else 0


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description="Snapshot and revoke ephemeral App Store Connect DEVELOPMENT certificates."
    )
    sub = parser.add_subparsers(dest="command", required=True)

    p_snap = sub.add_parser("snapshot", help="Record pre-existing DEVELOPMENT certificate IDs.")
    p_snap.add_argument("--key-path", required=True, help="Path to AuthKey.p8")
    p_snap.add_argument("--output", required=True, help="Path to write JSON snapshot")
    p_snap.add_argument("--key-id", default="", help="Override APP_STORE_CONNECT_KEY_ID")
    p_snap.add_argument("--issuer-id", default="", help="Override APP_STORE_CONNECT_ISSUER_ID")
    p_snap.add_argument("--api-base", default=DEFAULT_API_BASE, help="App Store Connect API base URL")
    p_snap.set_defaults(func=cmd_snapshot)

    p_clean = sub.add_parser("cleanup", help="Revoke new 'Created via API' DEVELOPMENT certs.")
    p_clean.add_argument("--key-path", required=True, help="Path to AuthKey.p8")
    p_clean.add_argument("--snapshot", required=True, help="Path to pre-archive JSON snapshot")
    p_clean.add_argument("--key-id", default="", help="Override APP_STORE_CONNECT_KEY_ID")
    p_clean.add_argument("--issuer-id", default="", help="Override APP_STORE_CONNECT_ISSUER_ID")
    p_clean.add_argument("--api-base", default=DEFAULT_API_BASE, help="App Store Connect API base URL")
    p_clean.set_defaults(func=cmd_cleanup)

    args = parser.parse_args(argv)
    return int(args.func(args))


if __name__ == "__main__":
    raise SystemExit(main())
