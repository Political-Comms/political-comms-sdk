import hashlib
import hmac

import pytest

from political_comms import verify_webhook_signature

SECRET = "a" * 64
BODY = '{"event_type":"message.delivered","data":{"id":"msg_1","note":"café"}}'
NOW = 1_796_212_800


def sign(timestamp, body, secret=SECRET):
    material = f"{timestamp}.{body}".encode("utf-8")
    return "sha256=" + hmac.new(secret.encode("utf-8"), material, hashlib.sha256).hexdigest()


@pytest.fixture(autouse=True)
def frozen_clock(monkeypatch):
    monkeypatch.setattr("political_comms._webhooks.time.time", lambda: float(NOW))


TIMESTAMP = str(NOW - 10)
SIGNATURE = sign(TIMESTAMP, BODY)


def test_accepts_a_signed_delivery_as_str_or_bytes():
    assert verify_webhook_signature(BODY, SIGNATURE, TIMESTAMP, SECRET) is True
    assert verify_webhook_signature(BODY.encode("utf-8"), SIGNATURE, TIMESTAMP, SECRET) is True


def test_refuses_an_altered_timestamp():
    assert verify_webhook_signature(BODY, SIGNATURE, str(NOW), SECRET) is False


def test_refuses_a_stale_delivery_unless_the_tolerance_allows_it():
    stale = str(NOW - 301)
    signature = sign(stale, BODY)
    assert verify_webhook_signature(BODY, signature, stale, SECRET) is False
    assert verify_webhook_signature(BODY, signature, stale, SECRET, tolerance_seconds=600) is True


def test_refuses_a_delivery_dated_too_far_ahead():
    future = str(NOW + 301)
    assert verify_webhook_signature(BODY, sign(future, BODY), future, SECRET) is False


def test_refuses_the_wrong_secret_and_a_changed_body():
    assert verify_webhook_signature(BODY, SIGNATURE, TIMESTAMP, "b" * 64) is False
    assert verify_webhook_signature(BODY + " ", SIGNATURE, TIMESTAMP, SECRET) is False


def test_refuses_the_body_only_signature_and_bad_headers():
    body_only = "sha256=" + hmac.new(SECRET.encode(), BODY.encode("utf-8"), hashlib.sha256).hexdigest()
    assert verify_webhook_signature(BODY, body_only, TIMESTAMP, SECRET) is False
    assert verify_webhook_signature(BODY, None, TIMESTAMP, SECRET) is False
    assert verify_webhook_signature(BODY, "sha256=zz", TIMESTAMP, SECRET) is False
    assert verify_webhook_signature(BODY, SIGNATURE, None, SECRET) is False
    assert verify_webhook_signature(BODY, SIGNATURE, "12abc", SECRET) is False
