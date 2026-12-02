"""Verification of signed webhook deliveries."""

from __future__ import annotations

import hashlib
import hmac
import re
import time
from typing import Optional, Union

_SIGNATURE = re.compile(r"sha256=([0-9a-f]{64})", re.IGNORECASE)
_UNIX_SECONDS = re.compile(r"[0-9]{1,12}")


def verify_webhook_signature(
    payload: Union[bytes, str],
    signature: Optional[str],
    timestamp: Optional[str],
    secret: str,
    *,
    tolerance_seconds: int = 300,
) -> bool:
    """Check that a webhook delivery was signed with your endpoint secret and was sent
    within the tolerance window, so a captured delivery cannot be replayed later.

    ``payload`` is the request body exactly as received, before any JSON parsing.
    ``signature`` is the ``X-Webhook-Signature-V2`` header and ``timestamp`` the
    ``X-Timestamp`` header. Returns ``False`` for a missing or malformed header, a
    signature that does not match, or a timestamp outside the window. The comparison
    is constant time.
    """
    match = _SIGNATURE.fullmatch(signature or "")
    if match is None or not timestamp or _UNIX_SECONDS.fullmatch(timestamp) is None:
        return False
    if abs(time.time() - int(timestamp)) > tolerance_seconds:
        return False

    body = payload.encode("utf-8") if isinstance(payload, str) else payload
    expected = hmac.new(
        secret.encode("utf-8"), timestamp.encode("ascii") + b"." + body, hashlib.sha256
    ).hexdigest()
    return hmac.compare_digest(expected, match.group(1).lower())
