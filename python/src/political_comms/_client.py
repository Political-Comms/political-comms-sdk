from __future__ import annotations

import json
import os
import random
import time
import uuid
from dataclasses import dataclass
from typing import Any, Callable, Iterator, Optional, Sequence, Union

import httpx

from ._errors import PoliticalCommsError

DEFAULT_BASE_URL = "https://api.politicalcomms.com/v1"
# Retries after the first attempt, so 5 attempts total by default.
DEFAULT_MAX_RETRIES = 4
BACKOFF_BASE_SECONDS = 1.0
BACKOFF_CAP_SECONDS = 60.0
RETRYABLE_STATUS = frozenset({500, 502, 503, 504})
# POSTs the API takes no Idempotency-Key on.
UNKEYED_POSTS = frozenset({"/balance/card-link"})

JsonDict = dict[str, Any]

@dataclass(frozen=True)
class RateLimitState:
    """Rate limit state parsed from the most recent response headers."""

    limit: int
    remaining: int
    reset: int

def _backoff_delay(attempt: int) -> float:
    capped = min(BACKOFF_CAP_SECONDS, BACKOFF_BASE_SECONDS * (2**attempt))
    # Jitter: 50 to 100 percent of the capped delay.
    return capped * (0.5 + random.random() * 0.5)

class PoliticalCommsClient:
    """Synchronous client for the Political Comms REST API.

    Mirrors the TypeScript SDK (@political-comms/sdk): one method per API
    operation, automatic Idempotency-Key headers on writes, and built-in
    retries. 429 responses are retried after waiting until the
    X-RateLimit-Reset timestamp; 500/502/503/504 are retried with exponential
    backoff and jitter (1s base, 60s cap, at most 5 attempts total);
    400/401/403/404 are never retried. Calls that reach a registry, a carrier,
    Campaign Verify or a card (the submits, PIN calls, buying numbers or a
    domain, adding funds) are not retried on a 5xx.
    """

    def __init__(
        self,
        api_key: Optional[str] = None,
        *,
        base_url: str = DEFAULT_BASE_URL,
        max_retries: int = DEFAULT_MAX_RETRIES,
        timeout: float = 30.0,
        transport: Optional[httpx.BaseTransport] = None,
        keyless: bool = False,
    ) -> None:
        key = None if keyless else api_key or os.environ.get("POLITICAL_COMMS_API_KEY")
        if not key and not keyless:
            raise ValueError(
                "Missing Political Comms API key. Pass api_key to PoliticalCommsClient or set "
                "the POLITICAL_COMMS_API_KEY environment variable. Keys are created in the "
                "dashboard under Admin > Settings > API and webhooks."
            )
        self._api_key = key
        self._max_retries = max_retries
        self.base_url = base_url.rstrip("/")
        #: Rate limit state from the most recent response, or None.
        self.last_rate_limit: Optional[RateLimitState] = None
        self._http = httpx.Client(
            base_url=self.base_url,
            timeout=timeout,
            transport=transport,
            headers={"Accept": "application/json"},
        )

    # -- lifecycle ----------------------------------------------------------

    def close(self) -> None:
        self._http.close()

    def __enter__(self) -> "PoliticalCommsClient":
        return self

    def __exit__(self, *exc_info: Any) -> None:
        self.close()

    # -- sign-ups (no API key) ----------------------------------------------

    def start_signup(
        self,
        email: str,
        organization_name: str,
        first_name: str,
        last_name: str,
        *,
        website: Optional[str] = None,
        agent_name: Optional[str] = None,
        secret: Optional[str] = None,
    ) -> JsonDict:
        """POST /signups

        Opens an account: the person at ``email`` gets a link, sets a password and accepts the
        agreements. Nothing works until they do. Store the ``secret`` in the answer and show the
        person ``user_code``: the page asks for it and it is not in the email. Five wrong codes
        end the sign-up. Both are shown once. No API key is sent (build the client with ``keyless=True``) and the call is never
        retried automatically. If the answer or the email is lost, call again before they confirm,
        from the same IP address or with ``secret`` (the current one): new ``secret``, code and
        link, and the old ones stop working. Without either it is a 429 the same day, then
        ``REGISTRATION_FAILED``. ``agent_name`` may not contain the
        platform's name.
        ``organization_name`` takes up to 100 characters and ``agent_name`` up to 60. 503
        ``AGENT_SIGNUP_DISABLED`` when sign-ups through the API are turned off.
        """
        return self._request(
            "POST",
            "/signups",
            body=_compact(
                {
                    "email": email,
                    "organization_name": organization_name,
                    "first_name": first_name,
                    "last_name": last_name,
                    "website": website,
                    "agent_name": agent_name,
                }
            ),
            anonymous={"Authorization": f"Bearer {secret}"} if secret else {},
        )

    def get_signup(self, id: str, secret: str) -> JsonDict:
        """GET /signups/{id}

        Sends the sign-up's ``secret`` in place of an API key. The first ``ready`` answer holds the
        new key in ``api_key``, one time only: store it before anything else. Collect it within 7 days
        of the person confirming, while they are still an owner. Poll once a minute or slower.
        """
        return self._request("GET", f"/signups/{id}", anonymous={"Authorization": f"Bearer {secret}"})

    # -- organizations and hierarchy ----------------------------------------

    def list_organizations(self) -> JsonDict:
        """GET /organizations"""
        return self._request("GET", "/organizations")

    def get_hierarchy(self, *, organization_id: Optional[str] = None) -> JsonDict:
        """GET /hierarchy"""
        return self._request("GET", "/hierarchy", query={"organizationId": organization_id})

    def create_organization(
        self,
        name: str,
        contact_first_name: str,
        contact_last_name: str,
        contact_email: str,
        *,
        organization_id: Optional[str] = None,
        phone: Optional[str] = None,
        support_email: Optional[str] = None,
        billing_email: Optional[str] = None,
        website: Optional[str] = None,
        street: Optional[str] = None,
        street2: Optional[str] = None,
        city: Optional[str] = None,
        state: Optional[str] = None,
        postal_code: Optional[str] = None,
        idempotency_key: Optional[str] = None,
    ) -> JsonDict:
        """POST /organizations

        Creates a sub-organization. Free, 10 an hour per key. It starts active with an empty balance; agreements,
        business details and cards are completed in the app. Send an ``idempotency_key`` of your
        own to retry safely across processes: two organizations may share a name. 403
        ``ENTITLEMENT_REQUIRED`` without sub-organizations.
        """
        return self._request(
            "POST",
            "/organizations",
            body=_compact(
                {
                    "organization_id": organization_id,
                    "name": name,
                    "contact_first_name": contact_first_name,
                    "contact_last_name": contact_last_name,
                    "contact_email": contact_email,
                    "phone": phone,
                    "support_email": support_email,
                    "billing_email": billing_email,
                    "website": website,
                    "street": street,
                    "street2": street2,
                    "city": city,
                    "state": state,
                    "postal_code": postal_code,
                }
            ),
            idempotency_key=idempotency_key,
        )

    def get_organization(self, id: str) -> JsonDict:
        """GET /organizations/{id}

        Contact details, status and branding. ``name`` here is ``display_name`` in
        :meth:`list_organizations`.
        """
        return self._request("GET", f"/organizations/{id}")

    def update_organization(
        self,
        id: str,
        *,
        name: Optional[str] = None,
        contact_first_name: Optional[str] = None,
        contact_last_name: Optional[str] = None,
        contact_email: Optional[str] = None,
        phone: Optional[str] = None,
        support_email: Optional[str] = None,
        billing_email: Optional[str] = None,
        website: Optional[str] = None,
        street: Optional[str] = None,
        street2: Optional[str] = None,
        city: Optional[str] = None,
        state: Optional[str] = None,
        postal_code: Optional[str] = None,
        branding: Optional[JsonDict] = None,
        clear: Optional[Sequence[str]] = None,
        idempotency_key: Optional[str] = None,
    ) -> JsonDict:
        """PATCH /organizations/{id}

        Send only what changes, inside ``branding`` too, where a ``None`` value clears a key.
        ``None`` leaves a field alone; name it in ``clear`` to send null and clear it.
        """
        return self._request(
            "PATCH",
            f"/organizations/{id}",
            body=_patch(
                {
                    "name": name,
                    "contact_first_name": contact_first_name,
                    "contact_last_name": contact_last_name,
                    "contact_email": contact_email,
                    "phone": phone,
                    "support_email": support_email,
                    "billing_email": billing_email,
                    "website": website,
                    "street": street,
                    "street2": street2,
                    "city": city,
                    "state": state,
                    "postal_code": postal_code,
                    "branding": branding,
                },
                clear,
            ),
            idempotency_key=idempotency_key,
        )

    def list_organizations_page(
        self,
        *,
        limit: Optional[int] = None,
        cursor: str = "start",
    ) -> JsonDict:
        """GET /organizations

        One page of :meth:`list_organizations`.
        Keyset paginated: the page is ``result["data"]["data"]`` with ``has_more`` and
        ``next_cursor`` beside it. ``cursor`` is ``"start"`` for the first page, then the
        previous ``next_cursor``. ``limit`` is 1 to 200. Never parse a cursor.
        """
        return self._request(
            "GET",
            "/organizations",
            query={"limit": limit, "cursor": cursor},
        )

    def iter_organizations(
        self,
        *,
        limit: Optional[int] = None,
    ) -> Iterator[JsonDict]:
        """Every item of :meth:`list_organizations_page`, fetched a page at a time (``limit`` per page)."""
        return _walk(lambda cursor: self.list_organizations_page(limit=limit, cursor=cursor))

    # -- brands, campaigns, tracking domains, phone numbers -------------------

    def list_brands(self, *, organization_id: Optional[str] = None) -> JsonDict:
        """GET /brands"""
        return self._request("GET", "/brands", query={"organization_id": organization_id})

    def list_campaigns(
        self,
        *,
        organization_id: Optional[str] = None,
        brand_id: Optional[str] = None,
        ended: Optional[bool] = None,
    ) -> JsonDict:
        """GET /campaigns

        ``ended=True`` lists the campaigns that are over instead: deactivated, or expired with no
        phone number left on them. Each then carries ``ended_at``.
        """
        return self._request(
            "GET",
            "/campaigns",
            query={"organization_id": organization_id, "brand_id": brand_id, "ended": ended},
        )

    def get_campaign_throughput(self, id: str) -> JsonDict:
        """GET /campaigns/{id}/throughput

        The brand's T-Mobile daily cap (``t_mobile``: ``daily_cap``,
        ``used_today``, ``remaining_today``, ``pacific_day``) and AT&T
        per-minute rates (``att``: ``sms_tpm``, ``mms_tpm``), counted in
        message parts: a two-part text counts twice. The lanes are
        independent: ``t_mobile`` is None when the brand has no T-Mobile daily
        limit on file (so ``daily_cap`` is always an integer when present), and
        ``att`` is None only when the campaign has no AT&T rate on file.
        ``carrier_metered`` is True if either applies; False with both None
        when neither does. ``used_today`` / ``remaining_today`` are None
        when usage is temporarily unavailable (never zero).
        """
        return self._request("GET", f"/campaigns/{id}/throughput")

    def list_tracking_domains(self, *, organization_id: Optional[str] = None) -> JsonDict:
        """GET /tracking-domains. Each row carries ``health`` (``status``, ``checked_at``, ``reputation``, ``flags``)."""
        return self._request("GET", "/tracking-domains", query={"organization_id": organization_id})

    def list_phone_numbers(
        self,
        *,
        organization_id: Optional[str] = None,
        brand_id: Optional[str] = None,
        campaign_id: Optional[str] = None,
        channel: Optional[str] = None,
        owner_type: Optional[str] = None,
    ) -> JsonDict:
        """GET /phone-numbers"""
        return self._request(
            "GET",
            "/phone-numbers",
            query={
                "organization_id": organization_id,
                "brand_id": brand_id,
                "campaign_id": campaign_id,
                "channel": channel,
                "owner_type": owner_type,
            },
        )

    def get_brand(self, id: str) -> JsonDict:
        """GET /brands/{id}

        One brand with its registry status, the reason for a refusal, and its vetting.
        """
        return self._request("GET", f"/brands/{id}")

    def create_brand(
        self,
        company_name: str,
        *,
        organization_id: Optional[str] = None,
        campaign_verify_request_id: Optional[str] = None,
        display_name: Optional[str] = None,
        entity_type: Optional[str] = None,
        vertical: Optional[str] = None,
        ein: Optional[str] = None,
        email: Optional[str] = None,
        phone: Optional[str] = None,
        first_name: Optional[str] = None,
        last_name: Optional[str] = None,
        website: Optional[str] = None,
        street: Optional[str] = None,
        city: Optional[str] = None,
        state: Optional[str] = None,
        postal_code: Optional[str] = None,
        country: Optional[str] = None,
        stock_symbol: Optional[str] = None,
        stock_exchange: Optional[str] = None,
        notes: Optional[str] = None,
        test_numbers: Optional[Sequence[JsonDict]] = None,
        seed_numbers: Optional[Sequence[JsonDict]] = None,
        idempotency_key: Optional[str] = None,
    ) -> JsonDict:
        """POST /brands

        Saves a draft. Nothing is sent to the registry or charged: :meth:`submit_brand` does
        both. With ``campaign_verify_request_id`` the token of that verified request is put on
        the brand.
        """
        return self._request(
            "POST",
            "/brands",
            body=_compact(
                {
                    "organization_id": organization_id,
                    "campaign_verify_request_id": campaign_verify_request_id,
                    "company_name": company_name,
                    "display_name": display_name,
                    "entity_type": entity_type,
                    "vertical": vertical,
                    "ein": ein,
                    "email": email,
                    "phone": phone,
                    "first_name": first_name,
                    "last_name": last_name,
                    "website": website,
                    "street": street,
                    "city": city,
                    "state": state,
                    "postal_code": postal_code,
                    "country": country,
                    "stock_symbol": stock_symbol,
                    "stock_exchange": stock_exchange,
                    "notes": notes,
                    "test_numbers": _list(test_numbers),
                    "seed_numbers": _list(seed_numbers),
                }
            ),
            idempotency_key=idempotency_key,
        )

    def update_brand(
        self,
        id: str,
        *,
        company_name: Optional[str] = None,
        display_name: Optional[str] = None,
        entity_type: Optional[str] = None,
        vertical: Optional[str] = None,
        ein: Optional[str] = None,
        email: Optional[str] = None,
        phone: Optional[str] = None,
        first_name: Optional[str] = None,
        last_name: Optional[str] = None,
        website: Optional[str] = None,
        street: Optional[str] = None,
        city: Optional[str] = None,
        state: Optional[str] = None,
        postal_code: Optional[str] = None,
        country: Optional[str] = None,
        stock_symbol: Optional[str] = None,
        stock_exchange: Optional[str] = None,
        notes: Optional[str] = None,
        test_numbers: Optional[Sequence[JsonDict]] = None,
        seed_numbers: Optional[Sequence[JsonDict]] = None,
        idempotency_key: Optional[str] = None,
    ) -> JsonDict:
        """PATCH /brands/{id}

        Send only what changes. Once the registry has accepted the brand only ``email``,
        ``phone``, ``website``, ``notes``, ``test_numbers`` and ``seed_numbers`` can change (409
        ``BRAND_NOT_EDITABLE``).
        """
        return self._request(
            "PATCH",
            f"/brands/{id}",
            body=_compact(
                {
                    "company_name": company_name,
                    "display_name": display_name,
                    "entity_type": entity_type,
                    "vertical": vertical,
                    "ein": ein,
                    "email": email,
                    "phone": phone,
                    "first_name": first_name,
                    "last_name": last_name,
                    "website": website,
                    "street": street,
                    "city": city,
                    "state": state,
                    "postal_code": postal_code,
                    "country": country,
                    "stock_symbol": stock_symbol,
                    "stock_exchange": stock_exchange,
                    "notes": notes,
                    "test_numbers": _list(test_numbers),
                    "seed_numbers": _list(seed_numbers),
                }
            ),
            idempotency_key=idempotency_key,
        )

    def delete_brand(self, id: str, *, idempotency_key: Optional[str] = None) -> JsonDict:
        """DELETE /brands/{id}

        Needs an API key with the `public:delete` permission (and `public:write`). 409
        ``BRAND_IN_USE`` while it has campaigns, numbers or unfinished projects. The
        registration fee is not refunded.
        """
        return self._request("DELETE", f"/brands/{id}", idempotency_key=idempotency_key)

    def submit_brand(self, id: str, *, idempotency_key: Optional[str] = None) -> JsonDict:
        """POST /brands/{id}/submit

        CHARGES the brand registration fee and sends the brand to the registry. A refusal
        (``status`` ``REGISTRATION_FAILED``) is refunded. The answer's ``charge`` says what the
        call cost. 402 when the balance cannot cover it; 502 ``BRAND_REGISTRATION_UNCONFIRMED``
        holds the fee, so submit again later.
        """
        return self._request(
            "POST",
            f"/brands/{id}/submit",
            idempotency_key=idempotency_key,
            retry_server_errors=False,
        )

    def vet_brand(
        self,
        id: str,
        type: str,
        *,
        campaign_verify_token: Optional[str] = None,
        idempotency_key: Optional[str] = None,
    ) -> JsonDict:
        """POST /brands/{id}/vet

        ``type="external"`` orders a paid third-party vetting and CHARGES its fee.
        ``type="existing"`` applies a ``campaign_verify_token`` at no charge.
        """
        return self._request(
            "POST",
            f"/brands/{id}/vet",
            body=_compact({"type": type, "campaign_verify_token": campaign_verify_token}),
            idempotency_key=idempotency_key,
            retry_server_errors=False,
        )

    def get_campaign(self, id: str) -> JsonDict:
        """GET /campaigns/{id}

        ``status`` ``"active"`` means the registry accepted it; it can send once ``sendable`` is
        true.
        """
        return self._request("GET", f"/campaigns/{id}")

    def create_campaign(
        self,
        brand_id: str,
        name: str,
        use_case: str,
        *,
        organization_id: Optional[str] = None,
        description: Optional[str] = None,
        sample_messages: Optional[Sequence[str]] = None,
        message_flow: Optional[str] = None,
        help_message: Optional[str] = None,
        optin_message: Optional[str] = None,
        optout_message: Optional[str] = None,
        declared_help_keywords: Optional[Sequence[str]] = None,
        declared_optin_keywords: Optional[Sequence[str]] = None,
        declared_optout_keywords: Optional[Sequence[str]] = None,
        embedded_link: Optional[bool] = None,
        embedded_phone: Optional[bool] = None,
        number_pool: Optional[bool] = None,
        age_gated: Optional[bool] = None,
        direct_lending: Optional[bool] = None,
        subscriber_optin: Optional[bool] = None,
        subscriber_optout: Optional[bool] = None,
        subscriber_help: Optional[bool] = None,
        privacy_policy_link: Optional[str] = None,
        terms_and_conditions_link: Optional[str] = None,
        notes: Optional[str] = None,
        idempotency_key: Optional[str] = None,
    ) -> JsonDict:
        """POST /campaigns

        Saves a draft. Nothing is sent to the registry or charged: :meth:`submit_campaign` does
        both.
        """
        return self._request(
            "POST",
            "/campaigns",
            body=_compact(
                {
                    "organization_id": organization_id,
                    "brand_id": brand_id,
                    "name": name,
                    "description": description,
                    "use_case": use_case,
                    "sample_messages": _list(sample_messages),
                    "message_flow": message_flow,
                    "help_message": help_message,
                    "optin_message": optin_message,
                    "optout_message": optout_message,
                    "declared_help_keywords": _list(declared_help_keywords),
                    "declared_optin_keywords": _list(declared_optin_keywords),
                    "declared_optout_keywords": _list(declared_optout_keywords),
                    "embedded_link": embedded_link,
                    "embedded_phone": embedded_phone,
                    "number_pool": number_pool,
                    "age_gated": age_gated,
                    "direct_lending": direct_lending,
                    "subscriber_optin": subscriber_optin,
                    "subscriber_optout": subscriber_optout,
                    "subscriber_help": subscriber_help,
                    "privacy_policy_link": privacy_policy_link,
                    "terms_and_conditions_link": terms_and_conditions_link,
                    "notes": notes,
                }
            ),
            idempotency_key=idempotency_key,
        )

    def update_campaign(
        self,
        id: str,
        *,
        name: Optional[str] = None,
        description: Optional[str] = None,
        use_case: Optional[str] = None,
        sample_messages: Optional[Sequence[str]] = None,
        message_flow: Optional[str] = None,
        help_message: Optional[str] = None,
        optin_message: Optional[str] = None,
        optout_message: Optional[str] = None,
        declared_help_keywords: Optional[Sequence[str]] = None,
        declared_optin_keywords: Optional[Sequence[str]] = None,
        declared_optout_keywords: Optional[Sequence[str]] = None,
        embedded_link: Optional[bool] = None,
        embedded_phone: Optional[bool] = None,
        number_pool: Optional[bool] = None,
        age_gated: Optional[bool] = None,
        direct_lending: Optional[bool] = None,
        subscriber_optin: Optional[bool] = None,
        subscriber_optout: Optional[bool] = None,
        subscriber_help: Optional[bool] = None,
        privacy_policy_link: Optional[str] = None,
        terms_and_conditions_link: Optional[str] = None,
        notes: Optional[str] = None,
        optout_reply_prefix: Optional[str] = None,
        optout_reply_suffix: Optional[str] = None,
        optout_keywords: Optional[Sequence[str]] = None,
        optin_reply_prefix: Optional[str] = None,
        optin_reply_suffix: Optional[str] = None,
        optin_keywords: Optional[Sequence[str]] = None,
        clear: Optional[Sequence[str]] = None,
        idempotency_key: Optional[str] = None,
    ) -> JsonDict:
        """PATCH /campaigns/{id}

        Send only what changes. What a campaign accepts depends on its status (409
        ``CAMPAIGN_NOT_EDITABLE``); an approved one takes only ``notes`` and the STOP/START
        reply settings. ``[]`` clears a keyword list. ``None`` leaves a field alone; name it in
        ``clear`` to send null and clear it.
        """
        return self._request(
            "PATCH",
            f"/campaigns/{id}",
            body=_patch(
                {
                    "name": name,
                    "description": description,
                    "use_case": use_case,
                    "sample_messages": _list(sample_messages),
                    "message_flow": message_flow,
                    "help_message": help_message,
                    "optin_message": optin_message,
                    "optout_message": optout_message,
                    "declared_help_keywords": _list(declared_help_keywords),
                    "declared_optin_keywords": _list(declared_optin_keywords),
                    "declared_optout_keywords": _list(declared_optout_keywords),
                    "embedded_link": embedded_link,
                    "embedded_phone": embedded_phone,
                    "number_pool": number_pool,
                    "age_gated": age_gated,
                    "direct_lending": direct_lending,
                    "subscriber_optin": subscriber_optin,
                    "subscriber_optout": subscriber_optout,
                    "subscriber_help": subscriber_help,
                    "privacy_policy_link": privacy_policy_link,
                    "terms_and_conditions_link": terms_and_conditions_link,
                    "notes": notes,
                    "optout_reply_prefix": optout_reply_prefix,
                    "optout_reply_suffix": optout_reply_suffix,
                    "optout_keywords": _list(optout_keywords),
                    "optin_reply_prefix": optin_reply_prefix,
                    "optin_reply_suffix": optin_reply_suffix,
                    "optin_keywords": _list(optin_keywords),
                },
                clear,
            ),
            idempotency_key=idempotency_key,
        )

    def delete_campaign(self, id: str, *, idempotency_key: Optional[str] = None) -> JsonDict:
        """DELETE /campaigns/{id}

        Needs an API key with the `public:delete` permission (and `public:write`). Only a
        campaign the registry never took; end a registered one with :meth:`deactivate_campaign`.
        """
        return self._request("DELETE", f"/campaigns/{id}", idempotency_key=idempotency_key)

    def submit_campaign(
        self,
        id: str,
        *,
        appeal_reason: Optional[str] = None,
        idempotency_key: Optional[str] = None,
    ) -> JsonDict:
        """POST /campaigns/{id}/submit

        CHARGES the activation fee and sends the campaign to the registry. A refusal leaves it
        ``failed`` with ``status_reason`` and costs nothing; resubmit with a new
        ``idempotency_key``. ``appeal_reason`` asks for another review of a refused registered
        campaign, free.
        """
        return self._request(
            "POST",
            f"/campaigns/{id}/submit",
            body=_compact({"appeal_reason": appeal_reason}),
            idempotency_key=idempotency_key,
            retry_server_errors=False,
        )

    def deactivate_campaign(self, id: str, *, idempotency_key: Optional[str] = None) -> JsonDict:
        """POST /campaigns/{id}/deactivate

        Ends a registered campaign: its numbers are released and the monthly fee stops. Nothing
        is refunded and it cannot be undone.
        """
        return self._request("POST", f"/campaigns/{id}/deactivate", idempotency_key=idempotency_key)

    def list_brands_page(
        self,
        *,
        organization_id: Optional[str] = None,
        limit: Optional[int] = None,
        cursor: str = "start",
    ) -> JsonDict:
        """GET /brands

        One page of :meth:`list_brands`.
        Keyset paginated: the page is ``result["data"]["data"]`` with ``has_more`` and
        ``next_cursor`` beside it. ``cursor`` is ``"start"`` for the first page, then the
        previous ``next_cursor``. ``limit`` is 1 to 200. Never parse a cursor.
        """
        return self._request(
            "GET",
            "/brands",
            query={"organization_id": organization_id, "limit": limit, "cursor": cursor},
        )

    def iter_brands(
        self,
        *,
        organization_id: Optional[str] = None,
        limit: Optional[int] = None,
    ) -> Iterator[JsonDict]:
        """Every item of :meth:`list_brands_page`, fetched a page at a time (``limit`` per page)."""
        return _walk(lambda cursor: self.list_brands_page(organization_id=organization_id, limit=limit, cursor=cursor))

    def list_campaigns_page(
        self,
        *,
        organization_id: Optional[str] = None,
        brand_id: Optional[str] = None,
        ended: Optional[bool] = None,
        limit: Optional[int] = None,
        cursor: str = "start",
    ) -> JsonDict:
        """GET /campaigns

        One page of :meth:`list_campaigns`.
        Keyset paginated: the page is ``result["data"]["data"]`` with ``has_more`` and
        ``next_cursor`` beside it. ``cursor`` is ``"start"`` for the first page, then the
        previous ``next_cursor``. ``limit`` is 1 to 200. Never parse a cursor.
        """
        return self._request(
            "GET",
            "/campaigns",
            query={"organization_id": organization_id, "brand_id": brand_id, "ended": ended, "limit": limit, "cursor": cursor},
        )

    def iter_campaigns(
        self,
        *,
        organization_id: Optional[str] = None,
        brand_id: Optional[str] = None,
        ended: Optional[bool] = None,
        limit: Optional[int] = None,
    ) -> Iterator[JsonDict]:
        """Every item of :meth:`list_campaigns_page`, fetched a page at a time (``limit`` per page)."""
        return _walk(lambda cursor: self.list_campaigns_page(organization_id=organization_id, brand_id=brand_id, ended=ended, limit=limit, cursor=cursor))

    def list_tracking_domains_page(
        self,
        *,
        organization_id: Optional[str] = None,
        limit: Optional[int] = None,
        cursor: str = "start",
    ) -> JsonDict:
        """GET /tracking-domains

        One page of :meth:`list_tracking_domains`.
        Keyset paginated: the page is ``result["data"]["data"]`` with ``has_more`` and
        ``next_cursor`` beside it. ``cursor`` is ``"start"`` for the first page, then the
        previous ``next_cursor``. ``limit`` is 1 to 200. Never parse a cursor.
        """
        return self._request(
            "GET",
            "/tracking-domains",
            query={"organization_id": organization_id, "limit": limit, "cursor": cursor},
        )

    def iter_tracking_domains(
        self,
        *,
        organization_id: Optional[str] = None,
        limit: Optional[int] = None,
    ) -> Iterator[JsonDict]:
        """Every item of :meth:`list_tracking_domains_page`, fetched a page at a time (``limit`` per page)."""
        return _walk(lambda cursor: self.list_tracking_domains_page(organization_id=organization_id, limit=limit, cursor=cursor))

    def list_phone_numbers_page(
        self,
        *,
        organization_id: Optional[str] = None,
        brand_id: Optional[str] = None,
        campaign_id: Optional[str] = None,
        channel: Optional[str] = None,
        owner_type: Optional[str] = None,
        limit: Optional[int] = None,
        cursor: str = "start",
    ) -> JsonDict:
        """GET /phone-numbers

        One page of :meth:`list_phone_numbers`.
        Keyset paginated: the page is ``result["data"]["data"]`` with ``has_more`` and
        ``next_cursor`` beside it. ``cursor`` is ``"start"`` for the first page, then the
        previous ``next_cursor``. ``limit`` is 1 to 200. Never parse a cursor.
        """
        return self._request(
            "GET",
            "/phone-numbers",
            query={"organization_id": organization_id, "brand_id": brand_id, "campaign_id": campaign_id, "channel": channel, "owner_type": owner_type, "limit": limit, "cursor": cursor},
        )

    def iter_phone_numbers(
        self,
        *,
        organization_id: Optional[str] = None,
        brand_id: Optional[str] = None,
        campaign_id: Optional[str] = None,
        channel: Optional[str] = None,
        owner_type: Optional[str] = None,
        limit: Optional[int] = None,
    ) -> Iterator[JsonDict]:
        """Every item of :meth:`list_phone_numbers_page`, fetched a page at a time (``limit`` per page)."""
        return _walk(lambda cursor: self.list_phone_numbers_page(organization_id=organization_id, brand_id=brand_id, campaign_id=campaign_id, channel=channel, owner_type=owner_type, limit=limit, cursor=cursor))

    # -- campaign verify requests ----------------------------------------------

    def list_campaign_verify_requests(
        self,
        *,
        status: Optional[str] = None,
        organization_id: Optional[str] = None,
        limit: Optional[int] = None,
        cursor: Optional[str] = None,
    ) -> JsonDict:
        """GET /campaign-verify-requests

        Newest first, for one organization (the key's own unless ``organization_id``). Keyset
        paginated.
        """
        return self._request(
            "GET",
            "/campaign-verify-requests",
            query={"status": status, "organization_id": organization_id, "limit": limit, "cursor": cursor},
        )

    def get_campaign_verify_request(self, id: str) -> JsonDict:
        """GET /campaign-verify-requests/{id}

        One request with its status, expiry and tokens. Each token's ``token`` is None
        here and in lists: tell them apart by ``token_last4``, and get the full one from
        :meth:`verify_campaign_verify_request_pin`.
        """
        return self._request("GET", f"/campaign-verify-requests/{id}")

    def create_campaign_verify_request(
        self,
        *,
        organization_id: Optional[str] = None,
        name: Optional[str] = None,
        general_campaign_email: Optional[str] = None,
        committee_type: Optional[str] = None,
        campaign_locale: Optional[str] = None,
        locality: Optional[str] = None,
        city_county: Optional[str] = None,
        tribal_location: Optional[str] = None,
        fec_committee_id: Optional[str] = None,
        committee_ein: Optional[str] = None,
        campaign_website: Optional[str] = None,
        filing_email: Optional[str] = None,
        filing_phone_number: Optional[str] = None,
        filing_url: Optional[str] = None,
        filing_url_instructions: Optional[str] = None,
        filing_address_line1: Optional[str] = None,
        filing_address_line2: Optional[str] = None,
        filing_city: Optional[str] = None,
        filing_state: Optional[str] = None,
        filing_zip: Optional[str] = None,
        filing_country: Optional[str] = None,
        verification_method: Optional[str] = None,
        election_date: Optional[str] = None,
        token: Optional[str] = None,
        brand_id: Optional[str] = None,
        idempotency_key: Optional[str] = None,
    ) -> JsonDict:
        """POST /campaign-verify-requests

        Either saves a draft (``name``, ``general_campaign_email``, ``committee_type`` and
        ``campaign_locale``), or imports a verification issued elsewhere (``token`` and
        ``brand_id`` only). Both are free.
        """
        return self._request(
            "POST",
            "/campaign-verify-requests",
            body=_compact(
                {
                    "organization_id": organization_id,
                    "name": name,
                    "general_campaign_email": general_campaign_email,
                    "committee_type": committee_type,
                    "campaign_locale": campaign_locale,
                    "locality": locality,
                    "city_county": city_county,
                    "tribal_location": tribal_location,
                    "fec_committee_id": fec_committee_id,
                    "committee_ein": committee_ein,
                    "campaign_website": campaign_website,
                    "filing_email": filing_email,
                    "filing_phone_number": filing_phone_number,
                    "filing_url": filing_url,
                    "filing_url_instructions": filing_url_instructions,
                    "filing_address_line1": filing_address_line1,
                    "filing_address_line2": filing_address_line2,
                    "filing_city": filing_city,
                    "filing_state": filing_state,
                    "filing_zip": filing_zip,
                    "filing_country": filing_country,
                    "verification_method": verification_method,
                    "election_date": election_date,
                    "token": token,
                    "brand_id": brand_id,
                }
            ),
            idempotency_key=idempotency_key,
        )

    def update_campaign_verify_request(
        self,
        id: str,
        *,
        name: Optional[str] = None,
        general_campaign_email: Optional[str] = None,
        committee_type: Optional[str] = None,
        campaign_locale: Optional[str] = None,
        locality: Optional[str] = None,
        city_county: Optional[str] = None,
        tribal_location: Optional[str] = None,
        fec_committee_id: Optional[str] = None,
        committee_ein: Optional[str] = None,
        campaign_website: Optional[str] = None,
        filing_email: Optional[str] = None,
        filing_phone_number: Optional[str] = None,
        filing_url: Optional[str] = None,
        filing_url_instructions: Optional[str] = None,
        filing_address_line1: Optional[str] = None,
        filing_address_line2: Optional[str] = None,
        filing_city: Optional[str] = None,
        filing_state: Optional[str] = None,
        filing_zip: Optional[str] = None,
        filing_country: Optional[str] = None,
        verification_method: Optional[str] = None,
        election_date: Optional[str] = None,
        clear: Optional[Sequence[str]] = None,
        idempotency_key: Optional[str] = None,
    ) -> JsonDict:
        """PATCH /campaign-verify-requests/{id}

        Drafts only. ``None`` leaves a field alone; name it in ``clear`` to send null and clear
        it.
        """
        return self._request(
            "PATCH",
            f"/campaign-verify-requests/{id}",
            body=_patch(
                {
                    "name": name,
                    "general_campaign_email": general_campaign_email,
                    "committee_type": committee_type,
                    "campaign_locale": campaign_locale,
                    "locality": locality,
                    "city_county": city_county,
                    "tribal_location": tribal_location,
                    "fec_committee_id": fec_committee_id,
                    "committee_ein": committee_ein,
                    "campaign_website": campaign_website,
                    "filing_email": filing_email,
                    "filing_phone_number": filing_phone_number,
                    "filing_url": filing_url,
                    "filing_url_instructions": filing_url_instructions,
                    "filing_address_line1": filing_address_line1,
                    "filing_address_line2": filing_address_line2,
                    "filing_city": filing_city,
                    "filing_state": filing_state,
                    "filing_zip": filing_zip,
                    "filing_country": filing_country,
                    "verification_method": verification_method,
                    "election_date": election_date,
                },
                clear,
            ),
            idempotency_key=idempotency_key,
        )

    def delete_campaign_verify_request(
        self,
        id: str,
        *,
        idempotency_key: Optional[str] = None,
    ) -> JsonDict:
        """DELETE /campaign-verify-requests/{id}

        Needs an API key with the `public:delete` permission (and `public:write`). A draft, or a
        rejected or withdrawn request.
        """
        return self._request(
            "DELETE",
            f"/campaign-verify-requests/{id}",
            idempotency_key=idempotency_key,
        )

    def submit_campaign_verify_request(
        self,
        id: str,
        *,
        idempotency_key: Optional[str] = None,
    ) -> JsonDict:
        """POST /campaign-verify-requests/{id}/submit

        CHARGES the fee (at most once per draft) and sends the draft to Campaign Verify. On 502
        ``CAMPAIGN_VERIFY_UNCONFIRMED`` the fee is held and the next submit is not charged
        again. When a ``CAMPAIGN_VERIFY_INCOMPLETE`` follows a fee already paid, the message says so.
        """
        return self._request(
            "POST",
            f"/campaign-verify-requests/{id}/submit",
            idempotency_key=idempotency_key,
            retry_server_errors=False,
        )

    def renew_campaign_verify_request(
        self,
        id: str,
        *,
        idempotency_key: Optional[str] = None,
    ) -> JsonDict:
        """POST /campaign-verify-requests/{id}/renew

        Opens a free draft for the next election cycle from a verified request.
        """
        return self._request(
            "POST",
            f"/campaign-verify-requests/{id}/renew",
            idempotency_key=idempotency_key,
        )

    def verify_campaign_verify_request_pin(
        self,
        id: str,
        pin: str,
        *,
        idempotency_key: Optional[str] = None,
    ) -> JsonDict:
        """POST /campaign-verify-requests/{id}/verify-pin

        Finishes a request with the PIN sent to the committee's filing contact. The only answer
        with the full ``token``; call it again on a verified request to get it again.
        """
        return self._request(
            "POST",
            f"/campaign-verify-requests/{id}/verify-pin",
            body=_compact({"pin": pin}),
            idempotency_key=idempotency_key,
            retry_server_errors=False,
        )

    def resend_campaign_verify_request_pin(
        self,
        id: str,
        *,
        idempotency_key: Optional[str] = None,
    ) -> JsonDict:
        """POST /campaign-verify-requests/{id}/resend-pin

        Sends the PIN again to the filing contact. Limited to 3 calls in 10 minutes.
        """
        return self._request(
            "POST",
            f"/campaign-verify-requests/{id}/resend-pin",
            idempotency_key=idempotency_key,
            retry_server_errors=False,
        )

    # -- toll-free verifications ----------------------------------------------

    def list_toll_free_verifications(
        self,
        *,
        organization_id: Optional[str] = None,
        status: Optional[str] = None,
    ) -> JsonDict:
        """GET /toll-free-verifications"""
        return self._request(
            "GET",
            "/toll-free-verifications",
            query={"organization_id": organization_id, "status": status},
        )

    def get_toll_free_verification(self, id: str) -> JsonDict:
        """GET /toll-free-verifications/{id}"""
        return self._request("GET", f"/toll-free-verifications/{id}")

    def create_toll_free_verification(
        self,
        name: str,
        *,
        organization_id: Optional[str] = None,
        phone_number_ids: Optional[Sequence[str]] = None,
        org_type: Optional[str] = None,
        use_case: Optional[str] = None,
        message_volume: Optional[str] = None,
        business_name: Optional[str] = None,
        corporate_website: Optional[str] = None,
        business_addr1: Optional[str] = None,
        business_city: Optional[str] = None,
        business_state: Optional[str] = None,
        business_zip: Optional[str] = None,
        business_contact_first_name: Optional[str] = None,
        business_contact_last_name: Optional[str] = None,
        business_contact_email: Optional[str] = None,
        business_contact_phone: Optional[str] = None,
        business_registration_number: Optional[str] = None,
        business_registration_type: Optional[str] = None,
        business_registration_country: Optional[str] = None,
        use_case_summary: Optional[str] = None,
        production_message_content: Optional[str] = None,
        opt_in_workflow: Optional[str] = None,
        doing_business_as: Optional[str] = None,
        business_addr2: Optional[str] = None,
        entity_type: Optional[str] = None,
        additional_information: Optional[str] = None,
        opt_in_keywords: Optional[str] = None,
        help_message_response: Optional[str] = None,
        opt_in_confirmation_response: Optional[str] = None,
        privacy_policy_url: Optional[str] = None,
        terms_and_condition_url: Optional[str] = None,
        isv_reseller: Optional[str] = None,
        campaign_verify_token: Optional[str] = None,
        opt_in_workflow_image_urls: Optional[Sequence[str]] = None,
        age_gated_content: Optional[bool] = None,
        notes: Optional[str] = None,
        idempotency_key: Optional[str] = None,
    ) -> JsonDict:
        """POST /toll-free-verifications

        Saves a draft. Free; nothing reaches the carrier until
        :meth:`submit_toll_free_verification`.
        """
        return self._request(
            "POST",
            "/toll-free-verifications",
            body=_compact(
                {
                    "organization_id": organization_id,
                    "name": name,
                    "phone_number_ids": _list(phone_number_ids),
                    "org_type": org_type,
                    "use_case": use_case,
                    "message_volume": message_volume,
                    "business_name": business_name,
                    "corporate_website": corporate_website,
                    "business_addr1": business_addr1,
                    "business_city": business_city,
                    "business_state": business_state,
                    "business_zip": business_zip,
                    "business_contact_first_name": business_contact_first_name,
                    "business_contact_last_name": business_contact_last_name,
                    "business_contact_email": business_contact_email,
                    "business_contact_phone": business_contact_phone,
                    "business_registration_number": business_registration_number,
                    "business_registration_type": business_registration_type,
                    "business_registration_country": business_registration_country,
                    "use_case_summary": use_case_summary,
                    "production_message_content": production_message_content,
                    "opt_in_workflow": opt_in_workflow,
                    "doing_business_as": doing_business_as,
                    "business_addr2": business_addr2,
                    "entity_type": entity_type,
                    "additional_information": additional_information,
                    "opt_in_keywords": opt_in_keywords,
                    "help_message_response": help_message_response,
                    "opt_in_confirmation_response": opt_in_confirmation_response,
                    "privacy_policy_url": privacy_policy_url,
                    "terms_and_condition_url": terms_and_condition_url,
                    "isv_reseller": isv_reseller,
                    "campaign_verify_token": campaign_verify_token,
                    "opt_in_workflow_image_urls": _list(opt_in_workflow_image_urls),
                    "age_gated_content": age_gated_content,
                    "notes": notes,
                }
            ),
            idempotency_key=idempotency_key,
        )

    def update_toll_free_verification(
        self,
        id: str,
        *,
        name: Optional[str] = None,
        phone_number_ids: Optional[Sequence[str]] = None,
        org_type: Optional[str] = None,
        use_case: Optional[str] = None,
        message_volume: Optional[str] = None,
        business_name: Optional[str] = None,
        corporate_website: Optional[str] = None,
        business_addr1: Optional[str] = None,
        business_city: Optional[str] = None,
        business_state: Optional[str] = None,
        business_zip: Optional[str] = None,
        business_contact_first_name: Optional[str] = None,
        business_contact_last_name: Optional[str] = None,
        business_contact_email: Optional[str] = None,
        business_contact_phone: Optional[str] = None,
        business_registration_number: Optional[str] = None,
        business_registration_type: Optional[str] = None,
        business_registration_country: Optional[str] = None,
        use_case_summary: Optional[str] = None,
        production_message_content: Optional[str] = None,
        opt_in_workflow: Optional[str] = None,
        doing_business_as: Optional[str] = None,
        business_addr2: Optional[str] = None,
        entity_type: Optional[str] = None,
        additional_information: Optional[str] = None,
        opt_in_keywords: Optional[str] = None,
        help_message_response: Optional[str] = None,
        opt_in_confirmation_response: Optional[str] = None,
        privacy_policy_url: Optional[str] = None,
        terms_and_condition_url: Optional[str] = None,
        isv_reseller: Optional[str] = None,
        campaign_verify_token: Optional[str] = None,
        opt_in_workflow_image_urls: Optional[Sequence[str]] = None,
        age_gated_content: Optional[bool] = None,
        notes: Optional[str] = None,
        clear: Optional[Sequence[str]] = None,
        idempotency_key: Optional[str] = None,
    ) -> JsonDict:
        """PATCH /toll-free-verifications/{id}

        Changes a draft, or corrects a refused verification. While the carrier holds it, and
        once verified, only ``notes`` can change. ``None`` leaves a field alone; name it in
        ``clear`` to send null and clear it.
        """
        return self._request(
            "PATCH",
            f"/toll-free-verifications/{id}",
            body=_patch(
                {
                    "name": name,
                    "phone_number_ids": _list(phone_number_ids),
                    "org_type": org_type,
                    "use_case": use_case,
                    "message_volume": message_volume,
                    "business_name": business_name,
                    "corporate_website": corporate_website,
                    "business_addr1": business_addr1,
                    "business_city": business_city,
                    "business_state": business_state,
                    "business_zip": business_zip,
                    "business_contact_first_name": business_contact_first_name,
                    "business_contact_last_name": business_contact_last_name,
                    "business_contact_email": business_contact_email,
                    "business_contact_phone": business_contact_phone,
                    "business_registration_number": business_registration_number,
                    "business_registration_type": business_registration_type,
                    "business_registration_country": business_registration_country,
                    "use_case_summary": use_case_summary,
                    "production_message_content": production_message_content,
                    "opt_in_workflow": opt_in_workflow,
                    "doing_business_as": doing_business_as,
                    "business_addr2": business_addr2,
                    "entity_type": entity_type,
                    "additional_information": additional_information,
                    "opt_in_keywords": opt_in_keywords,
                    "help_message_response": help_message_response,
                    "opt_in_confirmation_response": opt_in_confirmation_response,
                    "privacy_policy_url": privacy_policy_url,
                    "terms_and_condition_url": terms_and_condition_url,
                    "isv_reseller": isv_reseller,
                    "campaign_verify_token": campaign_verify_token,
                    "opt_in_workflow_image_urls": _list(opt_in_workflow_image_urls),
                    "age_gated_content": age_gated_content,
                    "notes": notes,
                },
                clear,
            ),
            idempotency_key=idempotency_key,
        )

    def delete_toll_free_verification(
        self,
        id: str,
        *,
        idempotency_key: Optional[str] = None,
    ) -> JsonDict:
        """DELETE /toll-free-verifications/{id}

        Needs an API key with the `public:delete` permission (and `public:write`). Drafts only.
        """
        return self._request(
            "DELETE",
            f"/toll-free-verifications/{id}",
            idempotency_key=idempotency_key,
        )

    def submit_toll_free_verification(
        self,
        id: str,
        *,
        idempotency_key: Optional[str] = None,
    ) -> JsonDict:
        """POST /toll-free-verifications/{id}/submit

        Sends it to the carrier for review. Free. On 502 ``EXTERNAL_SERVICE_ERROR`` wait five
        minutes and submit again.
        """
        return self._request(
            "POST",
            f"/toll-free-verifications/{id}/submit",
            idempotency_key=idempotency_key,
            retry_server_errors=False,
        )

    def list_toll_free_verifications_page(
        self,
        *,
        organization_id: Optional[str] = None,
        status: Optional[str] = None,
        limit: Optional[int] = None,
        cursor: str = "start",
    ) -> JsonDict:
        """GET /toll-free-verifications

        One page of :meth:`list_toll_free_verifications`.
        Keyset paginated: the page is ``result["data"]["data"]`` with ``has_more`` and
        ``next_cursor`` beside it. ``cursor`` is ``"start"`` for the first page, then the
        previous ``next_cursor``. ``limit`` is 1 to 200. Never parse a cursor.
        """
        return self._request(
            "GET",
            "/toll-free-verifications",
            query={"organization_id": organization_id, "status": status, "limit": limit, "cursor": cursor},
        )

    def iter_toll_free_verifications(
        self,
        *,
        organization_id: Optional[str] = None,
        status: Optional[str] = None,
        limit: Optional[int] = None,
    ) -> Iterator[JsonDict]:
        """Every item of :meth:`list_toll_free_verifications_page`, fetched a page at a time (``limit`` per page)."""
        return _walk(lambda cursor: self.list_toll_free_verifications_page(organization_id=organization_id, status=status, limit=limit, cursor=cursor))

    # -- contact lists ---------------------------------------------------------

    def list_contact_lists(
        self,
        *,
        organization_id: Optional[str] = None,
        brand_id: Optional[str] = None,
        channel: Optional[str] = None,
    ) -> JsonDict:
        """GET /contact-lists

        ``channel`` is ``"text"`` (the default: lists that hold phone numbers),
        ``"email"``, or ``"all"``. Each list reports its ``channels``.
        """
        return self._request(
            "GET",
            "/contact-lists",
            query={"organization_id": organization_id, "brand_id": brand_id, "channel": channel},
        )

    def get_contact_list(self, id: str) -> JsonDict:
        """GET /contact-lists/{id}

        The result includes ``available_merge_tags``: each merge tag the list
        offers, the column it reads, and whether it is a standard field. When
        ``import.status`` or ``email.status`` is ``failed``, that side's
        ``error`` (``{"code", "message"}``, ``None`` otherwise) says why; the
        message is safe to show an end user. ``field_mapping_complete`` is False when
        the column the phone numbers came from was not recorded.
        """
        return self._request("GET", f"/contact-lists/{id}")

    def import_contact_list(
        self,
        source_url: Optional[str],
        list_name: str,
        phone_column: Optional[str] = None,
        *,
        email_column: Optional[str] = None,
        purpose: Optional[str] = None,
        organization_id: Optional[str] = None,
        brand_id: Optional[str] = None,
        merge_tags: Optional[JsonDict] = None,
        consent: Optional[JsonDict] = None,
        email_domain_id: Optional[str] = None,
        acquired: Optional[bool] = None,
        tag_ids: Optional[Sequence[str]] = None,
        tag_names: Optional[Sequence[str]] = None,
        tags_column: Optional[str] = None,
        fire_triggers: Optional[bool] = None,
        upload_id: Optional[str] = None,
        field_mapping: Optional[Sequence[JsonDict]] = None,
        idempotency_key: Optional[str] = None,
    ) -> JsonDict:
        """POST /contact-lists/import

        The one list import. The server fetches ``source_url`` (https, 50 MB
        cap) and returns 202. Send ``phone_column``, ``email_column``, or
        both; the two must differ, and there is no automatic email column
        detection. Instead of ``source_url`` (pass ``None``) you can send
        ``upload_id``, a file uploaded through :meth:`create_upload`.
        ``field_mapping`` is the list of per-column mappings the API accepts.
        ``email_column`` needs email enabled for the organization
        (403 ``ENTITLEMENT_REQUIRED``).

        ``purpose`` is ``"audience"`` (the default) or ``"do_not_contact"``,
        which turns phones into an opt-out list and emails into unsubscribes
        and returns no ``list_id``. ``consent`` is ``{"source": str, "note":
        str | None}``, source one of donation_form, petition, signup_form,
        event, purchased, rented, or other; it is optional (omit it and no
        consent record is stored), allowed only for an audience list with an
        email column, and a 400 otherwise. ``email_domain_id`` scopes the
        emails to one sending domain (omit for the whole organization);
        ``acquired`` (default false) marks emails that were purchased or
        rented, which are sent more gradually.

        When ``merge_tags`` is omitted or maps nothing, every non-phone column
        gets a merge tag automatically: a header that matches a standard field
        gets the standard tag, and any other column gets a tag named after its
        header in lowercase with underscores. When ``merge_tags`` is supplied,
        phones map only the named columns, while emails map the named columns
        and also every remaining column by its default name; with an email
        column, custom field names must match ``^[a-z][a-z0-9_]{0,63}$``.
        Unknown keys inside ``merge_tags`` or ``consent`` are a 400; unknown
        top-level fields are ignored.

        An ``audience`` import can tag its contacts: ``tag_ids`` (up to 20
        manual tag ids) and ``tag_names`` (up to 20 names, created if missing)
        tag every contact; ``tags_column`` names a header whose cells hold tag
        names separated by commas, semicolons, or pipes. A column that would
        create more than 100 new tags fails the import (``import.status``
        ``failed``). ``fire_triggers`` (default false) enters the contacts the
        import newly tags into those tags' live triggers (a tag's
        ``live_triggers`` on :meth:`list_tags`), which MESSAGES them; the 202
        echoes it.

        Poll ``get_contact_list(list_id)``: ``import`` is the phone side and
        ``email.status`` is the email side.
        """
        body = _compact(
            {
                "source_url": source_url,
                "upload_id": upload_id,
                "field_mapping": _list(field_mapping),
                "organization_id": organization_id,
                "brand_id": brand_id,
                "list_name": list_name,
                "purpose": purpose,
                "phone_column": phone_column,
                "email_column": email_column,
                "merge_tags": merge_tags,
                "consent": consent,
                "email_domain_id": email_domain_id,
                "acquired": acquired,
                "tag_ids": _list(tag_ids),
                "tag_names": _list(tag_names),
                "tags_column": tags_column,
                "fire_triggers": fire_triggers,
            }
        )
        return self._request("POST", "/contact-lists/import", body=body, idempotency_key=idempotency_key)

    def analyze_contact_list(self, id: str, *, idempotency_key: Optional[str] = None) -> JsonDict:
        """POST /contact-lists/{id}/analyze

        Billable per lookup, charged to the list's organization. Returns 202
        with `cost_cents` and `numbers_queued`, or 200 with `analysis.status`
        `complete` (cost 0) when nothing is left to analyze; a run already in
        progress returns 202 with cost 0. A `failed` list whose analysis stopped
        can be analyzed again, charged only for numbers not yet checked; a list
        still importing or segmenting, or awaiting support after a stopped
        analysis, raises a 400 `LIST_NOT_READY`. An insufficient balance raises a 402
        `INSUFFICIENT_BALANCE` with nothing queued. The client sends an
        Idempotency-Key automatically, so a retry is not charged twice. Poll
        `get_contact_list` until `analysis.status` is `complete`, or subscribe
        to the `contact_list.analyzed` webhook.
        """
        return self._request("POST", f"/contact-lists/{id}/analyze", idempotency_key=idempotency_key)

    def download_contact_list(self, id: str, type: str) -> str:
        """GET /contact-lists/{id}/download?type=original|analyzed

        Returns the CSV text. `original` has the phone number, original row,
        and custom fields; `analyzed` adds phone type, carrier, mobile flag,
        opt-out flag, city, and state. Requesting `analyzed` before
        `analysis.status` is `complete` raises a 409 `ANALYSIS_NOT_COMPLETE`.
        """
        return self._send(
            "GET",
            f"/contact-lists/{id}/download",
            query={"type": type},
            accept="text/csv",
        ).text

    def delete_contact_list(self, id: str, *, idempotency_key: Optional[str] = None) -> JsonDict:
        """DELETE /contact-lists/{id}

        Needs an API key with the `public:delete` permission (and `public:write`);
        other keys get a 403.

        Removes the list's phone numbers and its emails. A list referenced by any project cannot be deleted; the API returns
        409 CONTACT_LIST_IN_USE with the referencing projects in the details.
        """
        return self._request("DELETE", f"/contact-lists/{id}", idempotency_key=idempotency_key)

    def create_upload(
        self,
        filename: str,
        content_type: str,
        size_bytes: int,
        *,
        purpose: str = "contact_file",
        organization_id: Optional[str] = None,
        idempotency_key: Optional[str] = None,
    ) -> JsonDict:
        """POST /uploads

        A one-time URL to upload a local file, for when you cannot host it at a public
        ``source_url``. Free. Send the file's bytes to ``data["upload"]["url"]`` with its
        ``method`` and every header given, without your API key, then pass ``data["id"]`` as
        ``upload_id`` to :meth:`import_contact_list`. ``content_type`` is a CSV type such as
        ``"text/csv"``. ``size_bytes`` must be exact, at most 500 MB.
        """
        return self._request(
            "POST",
            "/uploads",
            body=_compact(
                {
                    "purpose": purpose,
                    "filename": filename,
                    "content_type": content_type,
                    "size_bytes": size_bytes,
                    "organization_id": organization_id,
                }
            ),
            idempotency_key=idempotency_key,
        )

    def list_contact_list_members(
        self,
        id: str,
        *,
        channel: Optional[str] = None,
        limit: Optional[int] = None,
        cursor: Optional[str] = None,
    ) -> JsonDict:
        """GET /contact-lists/{id}/members

        One page of the people on a list, with their mapped fields and ``opted_out``.
        ``channel`` is ``"text"`` or ``"email"``. Returns personal data.
        """
        return self._request(
            "GET",
            f"/contact-lists/{id}/members",
            query={"channel": channel, "limit": limit, "cursor": cursor},
        )

    def list_contact_lists_page(
        self,
        *,
        organization_id: Optional[str] = None,
        brand_id: Optional[str] = None,
        channel: Optional[str] = None,
        limit: Optional[int] = None,
        cursor: str = "start",
    ) -> JsonDict:
        """GET /contact-lists

        One page of :meth:`list_contact_lists`.
        Keyset paginated: the page is ``result["data"]["data"]`` with ``has_more`` and
        ``next_cursor`` beside it. ``cursor`` is ``"start"`` for the first page, then the
        previous ``next_cursor``. ``limit`` is 1 to 200. Never parse a cursor.
        """
        return self._request(
            "GET",
            "/contact-lists",
            query={"organization_id": organization_id, "brand_id": brand_id, "channel": channel, "limit": limit, "cursor": cursor},
        )

    def iter_contact_lists(
        self,
        *,
        organization_id: Optional[str] = None,
        brand_id: Optional[str] = None,
        channel: Optional[str] = None,
        limit: Optional[int] = None,
    ) -> Iterator[JsonDict]:
        """Every item of :meth:`list_contact_lists_page`, fetched a page at a time (``limit`` per page)."""
        return _walk(lambda cursor: self.list_contact_lists_page(organization_id=organization_id, brand_id=brand_id, channel=channel, limit=limit, cursor=cursor))

    # -- people ----------------------------------------------------------------

    def list_people(
        self,
        *,
        phone: Optional[str] = None,
        email: Optional[str] = None,
        organization_id: Optional[str] = None,
        limit: Optional[int] = None,
        cursor: Optional[str] = None,
    ) -> JsonDict:
        """GET /people

        Looks up a person by exactly one of ``phone`` and ``email`` (400 otherwise). An empty
        page means no record. Returns personal data.
        """
        return self._request(
            "GET",
            "/people",
            query={"phone": phone, "email": email, "organization_id": organization_id, "limit": limit, "cursor": cursor},
        )

    def list_person_timeline(
        self,
        id: str,
        *,
        limit: Optional[int] = None,
        cursor: Optional[str] = None,
    ) -> JsonDict:
        """GET /people/{id}/timeline

        The texts and emails between one person and their organization, newest first.
        """
        return self._request(
            "GET",
            f"/people/{id}/timeline",
            query={"limit": limit, "cursor": cursor},
        )

    # -- segments --------------------------------------------------------------

    def list_segments(
        self,
        *,
        channel: Optional[str] = None,
        organization_id: Optional[str] = None,
        limit: Optional[int] = None,
        cursor: Optional[str] = None,
    ) -> JsonDict:
        """GET /segments

        Saved segments, newest first. Keyset paginated.
        """
        return self._request(
            "GET",
            "/segments",
            query={"channel": channel, "organization_id": organization_id, "limit": limit, "cursor": cursor},
        )

    def get_segment(self, id: str) -> JsonDict:
        """GET /segments/{id}

        One segment, with its rules, status and count.
        """
        return self._request("GET", f"/segments/{id}")

    def create_segment(
        self,
        channel: str,
        name: str,
        rules: JsonDict,
        *,
        organization_id: Optional[str] = None,
        brand_id: Optional[str] = None,
        toll_free_verification_id: Optional[str] = None,
        short_code_id: Optional[str] = None,
        email_domain_id: Optional[str] = None,
        auto_refresh: Optional[bool] = None,
        idempotency_key: Optional[str] = None,
    ) -> JsonDict:
        """POST /segments

        Saves a segment and builds it (``status`` ``"processing"`` until ``"ready"``).
        ``channel`` is ``"text"`` or ``"email"``, and ``rules`` takes that channel's shape.
        """
        return self._request(
            "POST",
            "/segments",
            body=_compact(
                {
                    "channel": channel,
                    "organization_id": organization_id,
                    "brand_id": brand_id,
                    "toll_free_verification_id": toll_free_verification_id,
                    "short_code_id": short_code_id,
                    "rules": rules,
                    "name": name,
                    "email_domain_id": email_domain_id,
                    "auto_refresh": auto_refresh,
                }
            ),
            idempotency_key=idempotency_key,
        )

    def preview_segment(
        self,
        channel: str,
        rules: JsonDict,
        *,
        organization_id: Optional[str] = None,
        brand_id: Optional[str] = None,
        toll_free_verification_id: Optional[str] = None,
        short_code_id: Optional[str] = None,
        idempotency_key: Optional[str] = None,
    ) -> JsonDict:
        """POST /segments/preview

        Counts who the rules match now without saving. ``count`` is None when counting takes too
        long.
        """
        return self._request(
            "POST",
            "/segments/preview",
            body=_compact(
                {
                    "channel": channel,
                    "organization_id": organization_id,
                    "brand_id": brand_id,
                    "toll_free_verification_id": toll_free_verification_id,
                    "short_code_id": short_code_id,
                    "rules": rules,
                }
            ),
            idempotency_key=idempotency_key,
        )

    def update_segment(
        self,
        id: str,
        *,
        name: Optional[str] = None,
        rules: Optional[JsonDict] = None,
        auto_refresh: Optional[bool] = None,
        idempotency_key: Optional[str] = None,
    ) -> JsonDict:
        """PATCH /segments/{id}

        Renames a segment, or changes an email segment's rules (which rebuilds it). A text
        segment takes only ``name``.
        """
        return self._request(
            "PATCH",
            f"/segments/{id}",
            body=_compact({"name": name, "rules": rules, "auto_refresh": auto_refresh}),
            idempotency_key=idempotency_key,
        )

    def delete_segment(self, id: str, *, idempotency_key: Optional[str] = None) -> JsonDict:
        """DELETE /segments/{id}

        Needs an API key with the `public:delete` permission (and `public:write`). The people in
        it stay on their lists.
        """
        return self._request("DELETE", f"/segments/{id}", idempotency_key=idempotency_key)

    # -- tags --------------------------------------------------------------------
    #
    # A tag labels a contact (a phone number or an email address). A tagged
    # contact is only sent to through a list row the sender can use, so a tag
    # never reaches anyone who is on no such list.

    def list_tags(self, *, organization_id: Optional[str] = None) -> JsonDict:
        """GET /tags

        Every tag of one organization (the key's own unless ``organization_id``
        names another it reaches), sorted by name; :meth:`list_tags_page` pages it. Each tag has
        ``kind`` ``"manual"`` or ``"activity"``; a manual tag's
        ``member_count`` is capped at 10000 (``member_count_capped``), and an
        activity tag's is ``None``. ``live_triggers`` lists the started
        triggered projects and campaigns listening for the tag (``[{"id",
        "name", "channel": "text" | "email"}]``, empty when none): tagging
        contacts into such a tag messages them unless ``fire_triggers`` is
        false.
        """
        return self._request("GET", "/tags", query={"organization_id": organization_id})

    def create_tag(
        self,
        name: Optional[str] = None,
        *,
        activity_event: Optional[str] = None,
        within_days: Optional[int] = None,
        organization_id: Optional[str] = None,
        idempotency_key: Optional[str] = None,
    ) -> JsonDict:
        """POST /tags

        A manual tag by ``name`` (1-64 characters; 409 ``TAG_NAME_TAKEN`` when
        the organization has it, ignoring case), or an activity tag by
        ``activity_event`` (``donated``, ``clicked``, ``responded``, ``sent``)
        and optional ``within_days`` (1-365). Creating an activity tag that
        already exists returns it with a 200.
        """
        body = _compact(
            {
                "name": name,
                "activity_event": activity_event,
                "within_days": within_days,
                "organization_id": organization_id,
            }
        )
        return self._request("POST", "/tags", body=body, idempotency_key=idempotency_key)

    def rename_tag(self, id: str, name: str, *, idempotency_key: Optional[str] = None) -> JsonDict:
        """PATCH /tags/{id}

        Manual tags only (400 ``TAG_NOT_MANUAL``); 409 ``TAG_NAME_TAKEN`` on a clash.
        """
        return self._request("PATCH", f"/tags/{id}", body={"name": name}, idempotency_key=idempotency_key)

    def delete_tag(self, id: str, *, idempotency_key: Optional[str] = None) -> JsonDict:
        """DELETE /tags/{id}

        Needs an API key with the `public:delete` permission (and `public:write`).
        A 409 ``TAG_IN_USE`` carries ``body["details"]`` =
        ``{"projects": [{"id", "name", "status"}], "emailCampaigns": [...]}``:
        the scheduled, compiling, active, sending, or paused sends using the
        tag (up to 10 each). Drafts and finished sends never block a delete.
        """
        return self._request("DELETE", f"/tags/{id}", idempotency_key=idempotency_key)

    def add_tag_contacts(
        self,
        id: str,
        identifiers: Optional[Sequence[str]] = None,
        *,
        contact_list_id: Optional[str] = None,
        fire_triggers: Optional[bool] = None,
        idempotency_key: Optional[str] = None,
    ) -> JsonDict:
        """POST /tags/{id}/contacts

        Pass exactly one of ``identifiers`` (1-10000 US phone numbers in any
        common format, or email addresses) and ``contact_list_id`` (every
        active phone and subscribed address on that list). ``identifiers``
        return ``added`` and ``invalid`` counts. A ``contact_list_id`` is tagged in the background: the
        API answers 202 with ``{"queued": True, "job_id": ...}`` and no counts.
        There is no job status endpoint; the outcome shows as the tag's
        ``member_count`` on :meth:`list_tags` once the job finishes.
        Manual tags only (400 ``TAG_NOT_MANUAL``); a 409 ``TAG_BUSY`` means
        an import is writing the same contacts, so retry in about a minute.

        ``fire_triggers`` says whether newly tagged contacts enter the tag's
        live triggers, which MESSAGES them. The API defaults it to true for
        ``identifiers`` and false for a ``contact_list_id``; ``None`` leaves
        that default. A 200 then carries ``triggers: {"entered": n}`` when the
        tag has live triggers, and a 202 echoes ``fire_triggers``.
        """
        return self._request(
            "POST",
            f"/tags/{id}/contacts",
            body=_compact({**_tag_contacts(identifiers, contact_list_id), "fire_triggers": fire_triggers}),
            idempotency_key=idempotency_key,
        )

    def remove_tag_contacts(
        self,
        id: str,
        identifiers: Optional[Sequence[str]] = None,
        *,
        contact_list_id: Optional[str] = None,
        idempotency_key: Optional[str] = None,
    ) -> JsonDict:
        """DELETE /tags/{id}/contacts

        Same body as :meth:`add_tag_contacts`. Needs an API key with the
        `public:delete` permission (and `public:write`). ``identifiers``
        return ``removed``, ``not_tagged``, and ``invalid`` counts; a
        ``contact_list_id`` is queued as for :meth:`add_tag_contacts`.
        """
        return self._request(
            "DELETE",
            f"/tags/{id}/contacts",
            body=_tag_contacts(identifiers, contact_list_id),
            idempotency_key=idempotency_key,
        )

    def tag_contacts(
        self,
        name: str,
        identifiers: Optional[Sequence[str]] = None,
        *,
        contact_list_id: Optional[str] = None,
        organization_id: Optional[str] = None,
        fire_triggers: Optional[bool] = None,
        idempotency_key: Optional[str] = None,
    ) -> JsonDict:
        """POST /tags/contacts

        Tags contacts with the manual tag named ``name`` (1-64 characters,
        matched ignoring case), creating it when the organization has none.
        Same sources as :meth:`add_tag_contacts`. Returns the ``tag``,
        ``created`` (true only when this call created it, which catches a
        misspelled name), and ``added`` and ``invalid`` counts, or, for a
        ``contact_list_id``, ``queued`` and ``job_id`` as for
        :meth:`add_tag_contacts` (the tag is still created by this call). A
        name matching an activity tag's generated name makes a manual tag
        beside it. ``fire_triggers`` as for :meth:`add_tag_contacts`.
        """
        return self._request(
            "POST",
            "/tags/contacts",
            body=_compact(
                {**_tag_by_name(name, organization_id, identifiers, contact_list_id), "fire_triggers": fire_triggers}
            ),
            idempotency_key=idempotency_key,
        )

    def untag_contacts(
        self,
        name: str,
        identifiers: Optional[Sequence[str]] = None,
        *,
        contact_list_id: Optional[str] = None,
        organization_id: Optional[str] = None,
        idempotency_key: Optional[str] = None,
    ) -> JsonDict:
        """DELETE /tags/contacts

        Same arguments as :meth:`tag_contacts`, but never creates a tag (404
        ``NOT_FOUND`` when none has that name). Needs an API key with the
        `public:delete` permission (and `public:write`). Returns the ``tag``
        and ``removed``, ``not_tagged``, and ``invalid`` counts, or ``queued``
        and ``job_id`` for a ``contact_list_id``.
        """
        return self._request(
            "DELETE",
            "/tags/contacts",
            body=_tag_by_name(name, organization_id, identifiers, contact_list_id),
            idempotency_key=idempotency_key,
        )

    def list_tags_page(
        self,
        *,
        organization_id: Optional[str] = None,
        limit: Optional[int] = None,
        cursor: str = "start",
    ) -> JsonDict:
        """GET /tags

        One page of :meth:`list_tags`.
        Keyset paginated: the page is ``result["data"]["data"]`` with ``has_more`` and
        ``next_cursor`` beside it. ``cursor`` is ``"start"`` for the first page, then the
        previous ``next_cursor``. ``limit`` is 1 to 200. Never parse a cursor.
        """
        return self._request(
            "GET",
            "/tags",
            query={"organization_id": organization_id, "limit": limit, "cursor": cursor},
        )

    def iter_tags(
        self,
        *,
        organization_id: Optional[str] = None,
        limit: Optional[int] = None,
    ) -> Iterator[JsonDict]:
        """Every item of :meth:`list_tags_page`, fetched a page at a time (``limit`` per page)."""
        return _walk(lambda cursor: self.list_tags_page(organization_id=organization_id, limit=limit, cursor=cursor))

    # -- media -------------------------------------------------------------------

    def list_media(
        self,
        *,
        organization_id: Optional[str] = None,
        brand_id: Optional[str] = None,
    ) -> JsonDict:
        """GET /media

        Each item carries ``file_type``: image, video, contact_card, document or calendar.
        """
        return self._request(
            "GET",
            "/media",
            query={"organization_id": organization_id, "brand_id": brand_id},
        )

    def import_media(
        self,
        source_url: str,
        *,
        organization_id: Optional[str] = None,
        brand_id: Optional[str] = None,
        name: Optional[str] = None,
        usage: Optional[str] = None,
        idempotency_key: Optional[str] = None,
    ) -> JsonDict:
        """POST /media

        source_url is an https URL to an image, a video, or a contact card (.vcf),
        PDF (.pdf) or calendar invite (.ics). For those three the URL extension
        decides the kind. A file for a text must be 600 KB or smaller. They are "mms"
        only.

        usage is "mms" (the default) or "email_asset", which takes a JPEG, PNG, GIF
        or WebP of up to 5 MB. MMS attachments are
        brand-scoped; email assets are organization-scoped, so brand_id must be
        omitted for them. Sending both is refused with a 400 VALIDATION_ERROR
        rather than the brand being ignored.
        """
        body = _compact(
            {
                "source_url": source_url,
                "organization_id": organization_id,
                "brand_id": brand_id,
                "name": name,
                "usage": usage,
            }
        )
        return self._request("POST", "/media", body=body, idempotency_key=idempotency_key)

    def create_contact_card(
        self,
        phones: Sequence[JsonDict],
        *,
        first_name: Optional[str] = None,
        last_name: Optional[str] = None,
        organization: Optional[str] = None,
        title: Optional[str] = None,
        email: Optional[str] = None,
        url: Optional[str] = None,
        photo_media_id: Optional[str] = None,
        organization_id: Optional[str] = None,
        brand_id: Optional[str] = None,
        idempotency_key: Optional[str] = None,
    ) -> JsonDict:
        """POST /media/contact-cards

        phones is one to three ``{"number": "+15551234567", "type": "cell" | "work" | "home"}``
        items. At least one of first_name, last_name or organization is required.
        The returned media file is ready at once; pass its ``media_id`` in ``media_ids``.
        """
        body = _compact(
            {
                "first_name": first_name,
                "last_name": last_name,
                "organization": organization,
                "title": title,
                "phones": phones,
                "email": email,
                "url": url,
                "photo_media_id": photo_media_id,
                "organization_id": organization_id,
                "brand_id": brand_id,
            }
        )
        return self._request(
            "POST", "/media/contact-cards", body=body, idempotency_key=idempotency_key
        )

    def create_calendar_invite(
        self,
        title: str,
        starts_at: str,
        ends_at: str,
        *,
        location: Optional[str] = None,
        url: Optional[str] = None,
        description: Optional[str] = None,
        organization_id: Optional[str] = None,
        brand_id: Optional[str] = None,
        idempotency_key: Optional[str] = None,
    ) -> JsonDict:
        """POST /media/calendar-invites

        starts_at and ends_at are ISO 8601 with a UTC offset or Z; ends_at must be after
        starts_at. The returned media file is ready at once; pass its ``media_id`` in
        ``media_ids``.
        """
        body = _compact(
            {
                "title": title,
                "starts_at": starts_at,
                "ends_at": ends_at,
                "location": location,
                "url": url,
                "description": description,
                "organization_id": organization_id,
                "brand_id": brand_id,
            }
        )
        return self._request(
            "POST", "/media/calendar-invites", body=body, idempotency_key=idempotency_key
        )

    def get_media(self, id: str) -> JsonDict:
        """GET /media/{id}"""
        return self._request("GET", f"/media/{id}")

    def delete_media(self, id: str, *, idempotency_key: Optional[str] = None) -> JsonDict:
        """DELETE /media/{id}

        Needs an API key with the `public:delete` permission (and `public:write`);
        other keys get a 403.

        A file referenced by any project cannot be deleted; the API returns
        409 MEDIA_IN_USE with the referencing projects in the details.
        """
        return self._request("DELETE", f"/media/{id}", idempotency_key=idempotency_key)

    def list_media_page(
        self,
        *,
        organization_id: Optional[str] = None,
        brand_id: Optional[str] = None,
        limit: Optional[int] = None,
        cursor: str = "start",
    ) -> JsonDict:
        """GET /media

        One page of :meth:`list_media`.
        Keyset paginated: the page is ``result["data"]["data"]`` with ``has_more`` and
        ``next_cursor`` beside it. ``cursor`` is ``"start"`` for the first page, then the
        previous ``next_cursor``. ``limit`` is 1 to 200. Never parse a cursor.
        """
        return self._request(
            "GET",
            "/media",
            query={"organization_id": organization_id, "brand_id": brand_id, "limit": limit, "cursor": cursor},
        )

    def iter_media(
        self,
        *,
        organization_id: Optional[str] = None,
        brand_id: Optional[str] = None,
        limit: Optional[int] = None,
    ) -> Iterator[JsonDict]:
        """Every item of :meth:`list_media_page`, fetched a page at a time (``limit`` per page)."""
        return _walk(lambda cursor: self.list_media_page(organization_id=organization_id, brand_id=brand_id, limit=limit, cursor=cursor))

    # -- projects -------------------------------------------------------------------

    def list_projects(
        self,
        *,
        organization_id: Optional[str] = None,
        brand_id: Optional[str] = None,
        campaign_id: Optional[str] = None,
        type: Optional[str] = None,
    ) -> JsonDict:
        """GET /projects

        ``type`` filters to "broadcast", "survey" or "triggered" projects.
        """
        return self._request(
            "GET",
            "/projects",
            query={
                "organization_id": organization_id,
                "brand_id": brand_id,
                "campaign_id": campaign_id,
                "type": type,
            },
        )

    def create_project(
        self,
        organization_id: str,
        name: str,
        protocol: Optional[str] = None,
        message_text: Optional[str] = None,
        phone_number_ids: Optional[Sequence[str]] = None,
        contact_list_ids: Optional[Sequence[str]] = None,
        *,
        channel: Optional[str] = None,
        brand_id: Optional[str] = None,
        campaign_id: Optional[str] = None,
        toll_free_verification_id: Optional[str] = None,
        suppression_list_ids: Optional[Sequence[str]] = None,
        tag_ids: Optional[Sequence[str]] = None,
        require_tag_ids: Optional[Sequence[str]] = None,
        suppression_tag_ids: Optional[Sequence[str]] = None,
        skip_days: Optional[Sequence[str]] = None,
        media_ids: Optional[Sequence[str]] = None,
        link_tracking_enabled: Optional[bool] = None,
        link_tracking_links: Optional[Sequence[JsonDict]] = None,
        link_tracking_destination_url: Optional[str] = None,
        link_tracking_domain_id: Optional[str] = None,
        link_tracking_param_field: Optional[str] = None,
        link_tracking_fallback_url: Optional[str] = None,
        opt_out_footer_enabled: Optional[bool] = None,
        type: Optional[str] = None,
        trigger: Optional[JsonDict] = None,
        follow_ups: Optional[JsonDict] = None,
        scheduled_timezone: Optional[str] = None,
        sequence_send_time: Optional[str] = None,
        questions: Optional[Sequence[JsonDict]] = None,
        ai_survey_analysis_enabled: Optional[bool] = None,
        variants: Optional[Sequence[JsonDict]] = None,
        ai_responses_enabled: Optional[bool] = None,
        ai_auto_send: Optional[bool] = None,
        ai_reply_limit: Optional[int] = None,
        ai_disclosure_enabled: Optional[bool] = None,
        goal: Optional[str] = None,
        additional_context: Optional[str] = None,
        idempotency_key: Optional[str] = None,
    ) -> JsonDict:
        """POST /projects

        Returns ``403 ONBOARDING_INCOMPLETE`` if the organization's 14-day
        setup grace window has passed and the business profile or funding
        step is still incomplete; the error's ``body["details"]`` carries
        ``missingSteps`` (``"profile"`` and/or ``"funding"``) and
        ``onboardingUrl``. Returns ``409 SENDING_PAUSED`` if sending is
        paused for the organization or platform-wide; the error's
        ``body["details"]["scope"]`` is ``"organization"`` or ``"platform"``.

        Message text with a public link shortener (such as bit.ly) or a link
        to a numeric IP address is refused with a 400.

        A broadcast can send ``variants`` in place of ``message_text``: an A/B
        test of 2 to 5 dicts (``message_text``; optional ``label``,
        ``media_ids``, ``weight_percent`` on every version adding to 100, or on
        none). ``ai_responses_enabled`` has AI write a reply to each person who
        texts back, for approval (see :meth:`list_drafts`; each is charged);
        ``ai_auto_send`` with ``ai_reply_limit`` sends them without approval.
        ``ai_disclosure_enabled``, ``goal`` and ``additional_context`` shape
        those replies. Everything is off unless you turn it on.

        ``type`` is ``"broadcast"`` (default), ``"survey"``, or ``"triggered"``.
        ``phone_number_ids`` is required for every type, and ``protocol`` and
        ``message_text`` for a broadcast or triggered project. SMS text is
        normalized for GSM encoding when saved (curly quotes, long dashes and
        non-breaking spaces become plain ones), so the returned
        ``message_text`` can differ from the text sent; MMS text is stored
        unchanged.

        A survey (``type="survey"``) sends ``questions`` instead of a message,
        so it takes no ``protocol``, ``message_text``, ``media_ids``,
        ``follow_ups``, ``opt_out_footer_enabled``, or ``brand_id``; it needs
        ``campaign_id`` on every channel. ``questions`` is the full flow, 2-32
        dicts: ``{"sequence": n, "question_type": "intro" |
        "multiple_choice" | "open_ended" | "outro", "question_text": ...}``,
        numbered 1..N with the ``intro`` first. A ``multiple_choice`` question
        takes 2-9 ``response_options`` (``{"value": 1-9, "label": ...,
        "next_sequence": n}``); ``no_match_sequence`` branches on a reply that
        matches none; branches point to a later question. Optional per
        question: ``message_type`` (``"sms"`` or ``"mms"`` with ``media_ids``)
        and ``is_required``. Only recipients who reply move on.
        ``ai_survey_analysis_enabled`` classifies unmatched replies with AI,
        billed per analyzed reply. A mixed body raises ``ValueError`` before
        any request.

        A triggered project has no contact list: pass ``type="triggered"`` and a
        ``trigger`` dict (``{"source": "api" | "donation" | "event" | "tag",
        ...}``) and leave out ``contact_list_ids`` and
        ``suppression_list_ids``. Test it with :meth:`test_project`, then
        :meth:`start_project`. Each phone number is sent it at most once. The
        trigger's ``start`` is ``"immediate"`` (default, after
        ``delay_minutes``) or ``"next_day"`` (the day after it fired, at
        ``sequence_send_time`` ``"HH:MM"`` in ``scheduled_timezone``, both then
        required; ``delay_minutes`` 0). A tag trigger is ``{"source": "tag",
        "tag": {"tag_ids": [...]}}`` (1-20 manual tags): a newly tagged phone
        enters it, and re-tagging never fires.

        ``follow_ups`` (broadcast and triggered projects; a survey refuses it)
        is ``{"steps": [{"message_text": ..., "media_ids": [...], "wait":
        {"unit": "days" | "hours", "amount": n}}], "stop_on_reply": bool,
        "stop_on_click": bool}``: 1-9 texts after the first message, days 1-365
        (sent at ``sequence_send_time`` in ``scheduled_timezone``, both then
        required) or hours 1-72; media only on an MMS project. A person stops
        getting them on a reply (``stop_on_reply``), a tracked-link click
        (``stop_on_click``), or an opt-out; at least one flag must be true.
        Each follow-up is charged when it sends; a person whose first message
        failed gets none. A broadcast takes ``scheduled_timezone`` and
        ``sequence_send_time`` at create only for follow-ups that wait days.

        ``contact_list_ids`` is optional: a project with neither a list nor a
        ``tag_ids`` entry is created in draft status, and it cannot be tested
        or scheduled until one is attached via ``update_project``. An
        explicitly empty list is rejected.

        Tags (up to 50 ids each): ``tag_ids`` also sends to contacts carrying
        ANY of these tags, in union with the lists; ``require_tag_ids`` keeps
        only recipients carrying ALL of them; ``suppression_tag_ids`` leaves
        out recipients carrying any of them. A tag cannot be both a source or
        required tag and a suppression tag (400). A tagged phone is only sent
        to when it is on a live list the project's sender can use (unscoped,
        or scoped to the project's own brand, toll-free number, or short code).
        Survey projects take the tag fields too; triggered projects refuse them.

        ``skip_days`` lists days the project does not send on, as keys of the
        platform list (holidays such as ``christmas_day``, busy days such as
        ``black_friday``, and others; Election Day is never on it). ``[]`` is off
        and ``None`` is omitted; an unknown key is a 400 naming it. What is due
        goes on the next day that is not skipped, decided by each recipient's
        time zone. On ``update_project`` it can change while the project is live.

        Raises a 409 ``LIST_ANALYSIS_IN_PROGRESS`` while a contact list on the
        project is being analyzed; wait for ``analysis.status`` ``complete``.
        A 409 ``LIST_ARCHIVED`` names a list whose contacts were removed 12
        months after upload; choose another list or upload the file again.

        ``opt_out_footer_enabled`` controls the automatic "STOP=END" footer
        (default ``True``).

        ``link_tracking_links`` is a list of up to 3 tracked links per message
        (1 to 3 on create), each ``{"destination_url": ..., "param_fields":
        [...], "fallback_url": ...}`` with up to 10 unique ``param_fields``
        (``"phone"`` or a contact field name). Entry order is tag order:
        ``{tracking_url}``, ``{tracking_url_2}``, ``{tracking_url_3}``; each tag
        becomes that recipient's own short link, and a tag with no link behind
        it is rejected when link tracking is enabled. A ``{field}`` placeholder
        in a ``destination_url`` (e.g. ``?utm_content=xyzd_{linkid}``) must be
        one of that link's ``param_fields``; fields without a placeholder are
        appended as ``&field=value`` after ``short_id``. A destination may also
        be exactly ``https://{<field>}`` (e.g. ``https://{custom_url}``) to send
        each recipient to the URL in their own contact field; then that link's
        ``fallback_url`` is required and catches recipients whose value is empty
        or not a valid URL. ``{phone}`` is not allowed as a whole URL.
        ``link_tracking_destination_url``, ``link_tracking_param_field`` and
        ``link_tracking_fallback_url`` are aliases for the first link; sending
        them together with ``link_tracking_links`` is a 400.
        """
        message_args = {
            "protocol": protocol,
            "message_text": message_text,
            "media_ids": media_ids,
            "opt_out_footer_enabled": opt_out_footer_enabled,
            "follow_ups": follow_ups,
            "trigger": trigger,
            "brand_id": brand_id,
            "toll_free_verification_id": toll_free_verification_id,
            "scheduled_timezone": scheduled_timezone,
            "sequence_send_time": sequence_send_time,
            "variants": variants,
            "ai_responses_enabled": ai_responses_enabled,
            "ai_auto_send": ai_auto_send,
            "ai_reply_limit": ai_reply_limit,
            "ai_disclosure_enabled": ai_disclosure_enabled,
            "goal": goal,
            "additional_context": additional_context,
        }
        if type == "survey":
            _refuse(message_args, "A survey sends questions, not a message")
            if questions is None or campaign_id is None:
                raise ValueError("A survey needs questions and campaign_id")
        else:
            _refuse(
                {"questions": questions, "ai_survey_analysis_enabled": ai_survey_analysis_enabled},
                'Only a survey (type="survey") takes questions',
            )
            if (variants is None or type == "triggered") and (protocol is None or message_text is None):
                raise ValueError(
                    "A broadcast or triggered project needs protocol and message_text (a broadcast may send variants)"
                )
        if phone_number_ids is None:
            raise ValueError("create_project needs phone_number_ids")
        body = _compact(
            {
                "organization_id": organization_id,
                "channel": channel,
                "brand_id": brand_id,
                "campaign_id": campaign_id,
                "toll_free_verification_id": toll_free_verification_id,
                "phone_number_ids": list(phone_number_ids),
                "name": name,
                "protocol": protocol,
                "contact_list_ids": list(contact_list_ids) if contact_list_ids is not None else None,
                "suppression_list_ids": list(suppression_list_ids) if suppression_list_ids else None,
                "tag_ids": _list(tag_ids),
                "require_tag_ids": _list(require_tag_ids),
                "suppression_tag_ids": _list(suppression_tag_ids),
                "skip_days": _list(skip_days),
                "message_text": message_text,
                "media_ids": list(media_ids) if media_ids else None,
                "link_tracking_enabled": link_tracking_enabled,
                "link_tracking_links": list(link_tracking_links) if link_tracking_links is not None else None,
                "link_tracking_destination_url": link_tracking_destination_url,
                "link_tracking_domain_id": link_tracking_domain_id,
                "link_tracking_param_field": link_tracking_param_field,
                "link_tracking_fallback_url": link_tracking_fallback_url,
                "opt_out_footer_enabled": opt_out_footer_enabled,
                "type": type,
                "trigger": trigger,
                "follow_ups": follow_ups,
                "scheduled_timezone": scheduled_timezone,
                "sequence_send_time": sequence_send_time,
                "questions": list(questions) if questions is not None else None,
                "ai_survey_analysis_enabled": ai_survey_analysis_enabled,
                "variants": list(variants) if variants is not None else None,
                "ai_responses_enabled": ai_responses_enabled,
                "ai_auto_send": ai_auto_send,
                "ai_reply_limit": ai_reply_limit,
                "ai_disclosure_enabled": ai_disclosure_enabled,
                "goal": goal,
                "additional_context": additional_context,
            }
        )
        return self._request("POST", "/projects", body=body, idempotency_key=idempotency_key)

    def get_all_project_stats(
        self,
        start_date: str,
        end_date: str,
        *,
        organization_id: Optional[str] = None,
        brand_id: Optional[str] = None,
        campaign_id: Optional[str] = None,
        status: Optional[str] = None,
        limit: Optional[int] = None,
        offset: Optional[int] = None,
    ) -> JsonDict:
        """GET /projects/stats

        Both dates are counted in full, in UTC: at most 31 days, starting no more than 90 days ago.
        ``status`` narrows the projects, the paging and the ``summary``.
        """
        return self._request(
            "GET",
            "/projects/stats",
            query={
                "startDate": start_date,
                "endDate": end_date,
                "organizationId": organization_id,
                "brandId": brand_id,
                "campaignId": campaign_id,
                "status": status,
                "limit": str(limit) if limit is not None else None,
                "offset": str(offset) if offset is not None else None,
            },
        )

    def get_project(self, id: str) -> JsonDict:
        """GET /projects/{id}"""
        return self._request("GET", f"/projects/{id}")

    def update_project(
        self,
        id: str,
        *,
        channel: Optional[str] = None,
        brand_id: Optional[str] = None,
        campaign_id: Optional[str] = None,
        toll_free_verification_id: Optional[str] = None,
        name: Optional[str] = None,
        message_text: Optional[str] = None,
        protocol: Optional[str] = None,
        phone_number_ids: Optional[Sequence[str]] = None,
        contact_list_ids: Optional[Sequence[str]] = None,
        suppression_list_ids: Optional[Sequence[str]] = None,
        tag_ids: Optional[Sequence[str]] = None,
        require_tag_ids: Optional[Sequence[str]] = None,
        suppression_tag_ids: Optional[Sequence[str]] = None,
        skip_days: Optional[Sequence[str]] = None,
        media_ids: Optional[Sequence[str]] = None,
        link_tracking_enabled: Optional[bool] = None,
        link_tracking_links: Optional[Sequence[JsonDict]] = None,
        link_tracking_destination_url: Optional[str] = None,
        link_tracking_domain_id: Optional[str] = None,
        link_tracking_param_field: Optional[str] = None,
        link_tracking_fallback_url: Optional[str] = None,
        opt_out_footer_enabled: Optional[bool] = None,
        trigger: Optional[JsonDict] = None,
        follow_ups: Optional[JsonDict] = None,
        clear_follow_ups: bool = False,
        scheduled_timezone: Optional[str] = None,
        sequence_send_time: Optional[str] = None,
        questions: Optional[Sequence[JsonDict]] = None,
        ai_survey_analysis_enabled: Optional[bool] = None,
        variants: Optional[Sequence[JsonDict]] = None,
        clear_variants: bool = False,
        ai_responses_enabled: Optional[bool] = None,
        ai_auto_send: Optional[bool] = None,
        ai_reply_limit: Optional[int] = None,
        ai_disclosure_enabled: Optional[bool] = None,
        goal: Optional[str] = None,
        additional_context: Optional[str] = None,
        idempotency_key: Optional[str] = None,
    ) -> JsonDict:
        """PATCH /projects/{id}

        Raises a 409 ``LIST_ANALYSIS_IN_PROGRESS`` while a contact list on the
        project is being analyzed; wait for ``analysis.status`` ``complete``.
        A 409 ``LIST_ARCHIVED`` names a list whose contacts were removed 12
        months after upload; choose another list or upload the file again.

        Editable in ``draft``, ``awaiting_test``, ``ready``, and ``paused``;
        any edit moves the project to ``awaiting_test``. To resume a paused
        project after an edit: ``update_project``, then ``test_project``, then
        ``schedule_project``. Only ``organization_id`` and ``type`` are
        immutable. Sending any of ``channel`` (``10dlc``, ``toll-free``,
        ``short-code``), ``brand_id``, ``campaign_id``, or
        ``toll_free_verification_id`` requires the full setup for the
        effective channel plus ``phone_number_ids``: 10dlc needs ``brand_id``
        and ``campaign_id``; toll-free needs ``toll_free_verification_id``;
        short-code takes none. Send new list and media ids in the same request
        when the old ones belong to the old brand or registration (400
        ``ASSET_OUT_OF_SCOPE``); a suspended campaign returns 409
        ``CAMPAIGN_SUSPENDED`` and an expired one 409 ``CAMPAIGN_EXPIRED``.

        ``opt_out_footer_enabled`` toggles the automatic "STOP=END" footer.
        ``link_tracking_links`` replaces the project's tracked links (see
        ``create_project``); ``link_tracking_fallback_url`` is required whenever
        ``link_tracking_destination_url`` is a whole-URL placeholder such as
        ``https://{custom_url}``. ``trigger`` replaces
        the trigger of a triggered project (triggered projects only; a tag
        trigger's tags cannot change after it has started).

        ``follow_ups`` replaces the follow-ups (see ``create_project``) and
        ``clear_follow_ups=True`` removes them (sends ``null``). Once the
        project has started a changed value is a 409 ``CONFLICT``.
        ``scheduled_timezone`` and ``sequence_send_time`` can still change
        after start: people already waiting get their next message at the new
        time, and nothing already sent is re-sent.

        ``tag_ids``, ``require_tag_ids``, and ``suppression_tag_ids`` replace
        the project's tags; see ``create_project``. An empty list clears a
        field: ``contact_list_ids=[]`` is accepted while the project keeps a
        ``tag_ids`` entry (or is a draft), and ``suppression_list_ids=[]`` or
        ``media_ids=[]`` removes them all. ``None`` leaves a field unchanged.

        ``skip_days`` replaces the skipped days (see ``create_project``);
        ``skip_days=[]`` turns them off.

        Broadcast only: ``variants`` replaces every version and
        ``clear_variants=True`` goes back to one message (sends ``null``); they
        are locked once the project has started sending (409). An AI field left
        out keeps its value, and a request with only ``ai_auto_send`` or
        ``ai_reply_limit`` is applied in any status, without a new test. A
        public link shortener or numeric IP address link is a 400.

        Survey projects take ``name``, the phone number, list, tag, and link
        tracking fields, ``ai_survey_analysis_enabled``, and ``questions``,
        which replaces the whole set (see ``create_project``); the channel and
        campaign are fixed. Passing ``questions`` or
        ``ai_survey_analysis_enabled`` with a message's fields raises
        ``ValueError`` before any request.
        """
        if questions is not None or ai_survey_analysis_enabled is not None:
            _refuse(
                {
                    "channel": channel,
                    "brand_id": brand_id,
                    "campaign_id": campaign_id,
                    "toll_free_verification_id": toll_free_verification_id,
                    "message_text": message_text,
                    "protocol": protocol,
                    "media_ids": media_ids,
                    "opt_out_footer_enabled": opt_out_footer_enabled,
                    "trigger": trigger,
                    "follow_ups": follow_ups,
                    "clear_follow_ups": clear_follow_ups or None,
                    "scheduled_timezone": scheduled_timezone,
                    "sequence_send_time": sequence_send_time,
                    "variants": variants,
                    "clear_variants": clear_variants or None,
                    "ai_responses_enabled": ai_responses_enabled,
                    "ai_auto_send": ai_auto_send,
                    "ai_reply_limit": ai_reply_limit,
                    "ai_disclosure_enabled": ai_disclosure_enabled,
                    "goal": goal,
                    "additional_context": additional_context,
                },
                "A survey update cannot carry a message's fields",
            )
        body = _compact(
            {
                "channel": channel,
                "brand_id": brand_id,
                "campaign_id": campaign_id,
                "toll_free_verification_id": toll_free_verification_id,
                "name": name,
                "message_text": message_text,
                "protocol": protocol,
                "phone_number_ids": list(phone_number_ids) if phone_number_ids else None,
                "contact_list_ids": _list(contact_list_ids),
                "suppression_list_ids": _list(suppression_list_ids),
                "tag_ids": _list(tag_ids),
                "require_tag_ids": _list(require_tag_ids),
                "suppression_tag_ids": _list(suppression_tag_ids),
                "skip_days": _list(skip_days),
                "media_ids": _list(media_ids),
                "link_tracking_enabled": link_tracking_enabled,
                "link_tracking_links": list(link_tracking_links) if link_tracking_links is not None else None,
                "link_tracking_destination_url": link_tracking_destination_url,
                "link_tracking_domain_id": link_tracking_domain_id,
                "link_tracking_param_field": link_tracking_param_field,
                "link_tracking_fallback_url": link_tracking_fallback_url,
                "opt_out_footer_enabled": opt_out_footer_enabled,
                "trigger": trigger,
                "follow_ups": follow_ups,
                "scheduled_timezone": scheduled_timezone,
                "sequence_send_time": sequence_send_time,
                "questions": list(questions) if questions is not None else None,
                "ai_survey_analysis_enabled": ai_survey_analysis_enabled,
                "variants": list(variants) if variants is not None else None,
                "ai_responses_enabled": ai_responses_enabled,
                "ai_auto_send": ai_auto_send,
                "ai_reply_limit": ai_reply_limit,
                "ai_disclosure_enabled": ai_disclosure_enabled,
                "goal": goal,
                "additional_context": additional_context,
            }
        )
        if clear_variants:
            if variants is not None:
                raise ValueError("Pass variants or clear_variants, not both")
            body["variants"] = None
        if clear_follow_ups:
            if follow_ups is not None:
                raise ValueError("Pass follow_ups or clear_follow_ups, not both")
            # _compact drops None, so the clearing null is added after it.
            body["follow_ups"] = None
        return self._request("PATCH", f"/projects/{id}", body=body, idempotency_key=idempotency_key)

    def get_project_stats(self, id: str) -> JsonDict:
        """GET /projects/{id}/stats

        The response nests production counters under ``metrics`` and carries a
        ``test`` object with test-send activity (sent/delivered/failed/replies/
        clicks) tracked separately - ``metrics`` excludes test traffic. The
        test counters form a pipeline: ``sent`` holds only tests awaiting a
        delivery outcome and moves into ``delivered``/``failed`` on the DLR.
        ``cost_breakdown`` lists the project's cost per product (``code`` such as
        ``sms_outbound`` or ``mms_inbound``, with ``messages``, ``segments`` and
        ``cost``), net of refunds and summing to the project total; ``messages``
        is ``None`` when the billing record cannot state a count. Each entry also
        has ``replies``: ``{"messages", "segments", "cost"}`` for the part of an
        outbound product that is the automatic replies sent to STOP, START and
        HELP (included in the entry's own figures, not added on top), or ``None``
        for inbound products, when there are none, or when an older billing
        record cannot split them.
        """
        return self._request("GET", f"/projects/{id}/stats")

    def get_project_survey_results(self, id: str) -> JsonDict:
        """GET /projects/{id}/survey-results

        Topline survey results: per-question option counts and percentages, the
        unmatched/open-ended "other" bucket (``other_count``/``other_percentage``),
        and overall ``completion_rate``/``dropoff_rate``. The numbers match the
        survey results page in the dashboard. Raises a 409 ``NOT_A_SURVEY``
        error when the project is not a survey.
        """
        return self._request("GET", f"/projects/{id}/survey-results")

    def get_project_throughput(self, id: str) -> JsonDict:
        """GET /projects/{id}/throughput

        Pre-flight estimate of carrier limits for the project:
        ``t_mobile.estimated_recipients`` (``will_pause`` is always False and
        ``estimated_send_days`` is always 1, kept for compatibility),
        ``att.estimated_minutes`` (the minutes AT&T needs for what the campaign
        already has waiting plus this project's AT&T recipients, accounting for
        the number of parts in the project's text; ``att.tpm`` is in message parts per minute), ``recipients`` and ``carrier_coverage``
        (0 to 1; low coverage means the estimates use the platform-wide carrier
        split). A political brand with an AT&T rate on file returns
        ``carrier_metered: True``, ``t_mobile: None`` and a populated ``att``. ``used_today`` / ``remaining_today`` are
        None (not 0) when usage is temporarily unavailable. Results are cached up to 60 seconds. A timed-out
        estimate raises an error with status 503 and code
        ``CARRIER_ESTIMATE_TIMEOUT``; retry later.
        """
        return self._request("GET", f"/projects/{id}/throughput")

    def list_project_recipients(
        self,
        id: str,
        *,
        limit: Optional[int] = None,
        cursor: Optional[str] = None,
        status: Optional[str] = None,
        search: Optional[str] = None,
        tag_id: Optional[str] = None,
    ) -> JsonDict:
        """GET /projects/{id}/recipients

        Keyset-paginated: the page is ``result["data"]["data"]`` with
        ``has_more`` and ``next_cursor`` beside it; pass ``next_cursor`` back as
        ``cursor``. ``limit`` is 1 to 200 (default 50); ``status`` is
        ``"delivered"``, ``"sent"`` or ``"failed"``; ``search`` is a phone prefix
        of 3 or more digits; ``tag_id`` keeps one tag's recipients. Each row has
        ``status`` (also ``"pending"``), ``failure_reason``, ``replied``,
        ``clicked``, ``sent_via_tag`` and ``tags``. With a filter, a page can
        hold fewer rows than ``limit``, or none, while ``has_more`` is true. Use
        :meth:`add_project_recipient` to add one.
        """
        return self._request(
            "GET",
            f"/projects/{id}/recipients",
            query={
                "limit": limit,
                "cursor": cursor,
                "status": status,
                "search": search,
                "tag_id": tag_id,
            },
        )

    def get_project_report(self, id: str, *, sections: Optional[str] = None) -> JsonDict:
        """GET /projects/{id}/report

        ``insights`` (reactions and issues in the replies) and ``variants``
        (figures per version of an A/B test; None with one message) by default.
        ``sections`` is a comma-separated list that can also name ``links``
        (clicks), ``timeline`` (messages and replies by hour) and ``errors``
        (why messages failed, by delivery error code).
        """
        return self._request("GET", f"/projects/{id}/report", query={"sections": sections})

    def get_project_send_check(
        self,
        id: str,
        *,
        at: Optional[str] = None,
        timezone: Optional[str] = None,
    ) -> JsonDict:
        """GET /projects/{id}/send-check

        Advisory check before a send: ``warnings`` (each ``code``, ``severity``
        of ``high``, ``medium`` or ``low``, ``message`` and ``fix``) and ``send_time_hint`` (``{"message": ...}`` or None).
        Warnings never block a send. ``at`` is an ISO 8601 time with offset
        (default now); ``timezone`` is one of the schedule time zones
        (``America/New_York``, ``America/Chicago``, ``America/Denver``,
        ``America/Los_Angeles``, ``America/Anchorage``, ``Pacific/Honolulu``).
        """
        return self._request(
            "GET",
            f"/projects/{id}/send-check",
            query={"at": at, "timezone": timezone},
        )

    def test_project(
        self,
        id: str,
        test_contacts: Sequence[JsonDict],
        *,
        idempotency_key: Optional[str] = None,
    ) -> JsonDict:
        """POST /projects/{id}/test

        ``test_contacts`` is a list of ``{"phone": "+1..."}`` dicts (1 to 50). Each dict may
        also include ``merge_values``: a dict of str to str, keyed by merge-tag name. When a
        contact supplies ``merge_values``, no contact is sampled from the project's lists for
        that test send and every tag renders from the supplied values, using the normal
        fallback chain (inline fallback, then org default, then standard default, then empty)
        for any tag not present. Omitting ``merge_values`` keeps the old behavior of sampling
        a contact from the project's lists.

        On an A/B test one message per variant is sent to each number and each
        is charged; each ``data["test_messages"]`` entry then lists them under
        ``test_messages`` (``variant``, ``message_id``).

        Numbers that have opted out are not sent or charged and are listed in
        ``data["opted_out"]`` as ``{"phone": masked, "message": why}``. Raises a 409
        ``CONTACT_OPTED_OUT`` when every number in the request has opted out.

        Messages that could not be queued, or that the balance does not cover,
        are not charged and are listed in ``data["not_queued"]`` as
        ``{"phone", "reason", "message"}`` (plus ``variant`` on an A/B test).
        The call raises 402 or 503 only when no message was sent.
        """
        return self._request(
            "POST",
            f"/projects/{id}/test",
            body={"test_contacts": list(test_contacts)},
            idempotency_key=idempotency_key,
        )

    def schedule_project(
        self,
        id: str,
        scheduled_at: str,
        scheduled_timezone: str,
        *,
        daily_cap_bypass: Optional[bool] = None,
        idempotency_key: Optional[str] = None,
    ) -> JsonDict:
        """POST /projects/{id}/schedule

        ``scheduled_at`` is an ISO 8601 date-time with an explicit offset. It
        may be now or in the past - the project starts sending as soon as
        audience compilation finishes (no minimum lead time).

        ``scheduled_timezone`` must be one of the six supported US IANA zones:
        ``America/New_York``, ``America/Chicago``, ``America/Denver``,
        ``America/Los_Angeles``, ``America/Anchorage``, or ``Pacific/Honolulu``.
        Any other value is rejected with a 400.

        ``daily_cap_bypass`` skips the reduced rate past the brand's T-Mobile
        daily cap and sends T-Mobile recipients at full speed. It only applies to
        brands that have a T-Mobile daily limit on file (political brands have
        none today), whose T-Mobile recipients otherwise send at a reduced rate
        past the cap. A carrier rejection still pauses the project, and rejected
        messages are still billed. Defaults to the reduced rate. It holds only until the next schedule or resume call rewrites
        it, so send it on every such call; this call also resumes a paused
        project. The response echoes the persisted ``daily_cap_bypass``.

        Raises a 409 ``LIST_ANALYSIS_IN_PROGRESS`` while a contact list on the
        project is being analyzed; wait for ``analysis.status`` ``complete``.
        A 409 ``LIST_ARCHIVED`` names a list whose contacts were removed 12
        months after upload; choose another list or upload the file again.
        A 409 ``NO_SENDABLE_CONTACTS`` means the lists hold no contact that
        can receive a text.

        To resume a project paused with ``pause_reason`` ``brand_daily_cap``,
        schedule it for the next day during sending hours (the project's window:
        8 AM to 10 PM in the time zone of most recipients, or 8 AM Eastern to
        10 PM Pacific when no zone holds a majority) with a morning ``scheduled_at``, or call
        without one to try T-Mobile again at the reduced rate (it pauses again
        if T-Mobile is still rejecting; rejected messages are still billed).

        Returns ``409 SENDING_PAUSED`` if sending is paused for the
        organization or platform-wide; the error's
        ``body["details"]["scope"]`` is ``"organization"`` or ``"platform"``.
        """
        body: JsonDict = {
            "scheduled_at": scheduled_at,
            "scheduled_timezone": scheduled_timezone,
        }
        if daily_cap_bypass is not None:
            body["daily_cap_bypass"] = daily_cap_bypass
        return self._request(
            "POST",
            f"/projects/{id}/schedule",
            body=body,
            idempotency_key=idempotency_key,
        )

    def unschedule_project(self, id: str, *, idempotency_key: Optional[str] = None) -> JsonDict:
        """POST /projects/{id}/unschedule"""
        return self._request("POST", f"/projects/{id}/unschedule", idempotency_key=idempotency_key)

    def pause_project(
        self,
        id: str,
        *,
        reason: Optional[str] = None,
        idempotency_key: Optional[str] = None,
    ) -> JsonDict:
        """POST /projects/{id}/pause

        Stops an ``active``, ``sending``, or ``scheduled`` project. ``reason``
        (1-100 characters) is returned as ``pause_reason`` on
        ``get_project``; omitted means ``manual``. An already paused project
        returns 200 with its current ``pause_reason``. Resume with
        :meth:`schedule_project`.
        """
        body: Optional[JsonDict] = {"reason": reason} if reason is not None else None
        return self._request(
            "POST", f"/projects/{id}/pause", body=body, idempotency_key=idempotency_key
        )

    def start_project(
        self, id: str, *, audience: Optional[str] = None, idempotency_key: Optional[str] = None
    ) -> JsonDict:
        """POST /projects/{id}/start

        Starts or resumes a triggered project (test it first with
        :meth:`test_project`; stop it with :meth:`pause_project`). Raises a 409
        ``CONFLICT`` for a project that is not triggered. ``audience`` is
        required for a tag trigger's first start and refused (400) otherwise:
        ``"current_and_new"`` also texts everyone carrying the tag now,
        ``"new_only"`` only contacts tagged from now on. The result carries
        ``warnings`` (each ``code``, ``message`` and ``fix``; empty when there is
        nothing to say). Warnings never block the start.
        """
        body: Optional[JsonDict] = {"audience": audience} if audience is not None else None
        return self._request("POST", f"/projects/{id}/start", body=body, idempotency_key=idempotency_key)

    def end_project(self, id: str, *, idempotency_key: Optional[str] = None) -> JsonDict:
        """POST /projects/{id}/end

        Completes a triggered project; final. Recipients still waiting are not
        sent. Raises a 409 ``CONFLICT`` if the project is not triggered or was
        never started.
        """
        return self._request("POST", f"/projects/{id}/end", idempotency_key=idempotency_key)

    def add_project_recipient(
        self,
        id: str,
        phone_number: str,
        *,
        fields: Optional[JsonDict] = None,
        occurrence_id: Optional[str] = None,
        idempotency_key: Optional[str] = None,
    ) -> JsonDict:
        """POST /projects/{id}/recipients

        Adds one recipient to an active triggered project. ``phone_number`` is
        +1 E.164. ``fields`` (up to 50 keys, scalar values) are merge tags in
        the message and are stored on the recipient. ``occurrence_id`` (up to
        128 characters) is your id for the event, so a retry of the same event
        is a no-op.

        ``data`` is ``{"status": "queued", "send_at": ...}`` (202) or
        ``{"status": "already_entered", "reason": "duplicate" | "already_entered"}``
        (200): ``duplicate`` for a repeated ``occurrence_id``,
        ``already_entered`` for a person already sent this project (each gets
        it at most once). Raises a 409 ``CONTACT_OPTED_OUT``, a 409
        ``CONFLICT`` (not triggered, or not active, which includes paused), a
        422 ``VALIDATION_ERROR`` (``body["details"]`` has ``field`` and
        ``reason``), or a 404 ``PROJECT_NOT_FOUND``.
        """
        return self._request(
            "POST",
            f"/projects/{id}/recipients",
            body=_compact(
                {"phone_number": phone_number, "fields": fields, "occurrence_id": occurrence_id}
            ),
            idempotency_key=idempotency_key,
        )

    def create_project_hook(self, id: str, *, idempotency_key: Optional[str] = None) -> JsonDict:
        """POST /projects/{id}/hook

        Mints the inbound hook URL for a triggered project (any tool that can
        POST, such as Zapier, Make, or n8n). ``data["hook_url"]`` carries the
        secret in its path; ``data["endpoint_url"]`` has none and takes
        ``data["secret"]`` in an ``X-Hook-Secret`` header. Both are shown only
        in this response; any previous URL or secret stops working at once.
        """
        return self._request("POST", f"/projects/{id}/hook", idempotency_key=idempotency_key)

    def copy_project(self, id: str, *, idempotency_key: Optional[str] = None) -> JsonDict:
        """POST /projects/{id}/copy

        The copy drops contact lists, schedule, and stats, starts in draft
        status, and gets a versioned name (X becomes X_v2). Returns
        ``403 ONBOARDING_INCOMPLETE`` if the organization's 14-day setup
        grace window has passed and the business profile or funding step is
        still incomplete; see ``create_project``.
        """
        return self._request("POST", f"/projects/{id}/copy", idempotency_key=idempotency_key)

    def estimate_project(
        self,
        *,
        organization_id: Optional[str] = None,
        channel: Optional[str] = None,
        protocol: Optional[str] = None,
        message_text: Optional[str] = None,
        media_ids: Optional[Sequence[str]] = None,
        suppression_list_ids: Optional[Sequence[str]] = None,
        tag_ids: Optional[Sequence[str]] = None,
        require_tag_ids: Optional[Sequence[str]] = None,
        suppression_tag_ids: Optional[Sequence[str]] = None,
        link_tracking_enabled: Optional[bool] = None,
        link_tracking_links: Optional[Sequence[JsonDict]] = None,
        link_tracking_destination_url: Optional[str] = None,
        link_tracking_domain_id: Optional[str] = None,
        link_tracking_param_field: Optional[str] = None,
        link_tracking_fallback_url: Optional[str] = None,
        opt_out_footer_enabled: Optional[bool] = None,
        variants: Optional[Sequence[JsonDict]] = None,
        contact_list_ids: Optional[Sequence[str]] = None,
        campaign_id: Optional[str] = None,
        toll_free_verification_id: Optional[str] = None,
        phone_number_ids: Optional[Sequence[str]] = None,
        follow_ups: Optional[JsonDict] = None,
        idempotency_key: Optional[str] = None,
    ) -> JsonDict:
        """POST /projects/estimate

        What a broadcast would reach and cost, without creating it. Nothing is saved, sent or
        charged. ``message_text`` and ``protocol`` are required unless ``variants`` is sent.
        """
        return self._request(
            "POST",
            "/projects/estimate",
            body=_compact(
                {
                    "organization_id": organization_id,
                    "channel": channel,
                    "protocol": protocol,
                    "message_text": message_text,
                    "media_ids": _list(media_ids),
                    "suppression_list_ids": _list(suppression_list_ids),
                    "tag_ids": _list(tag_ids),
                    "require_tag_ids": _list(require_tag_ids),
                    "suppression_tag_ids": _list(suppression_tag_ids),
                    "link_tracking_enabled": link_tracking_enabled,
                    "link_tracking_links": _list(link_tracking_links),
                    "link_tracking_destination_url": link_tracking_destination_url,
                    "link_tracking_domain_id": link_tracking_domain_id,
                    "link_tracking_param_field": link_tracking_param_field,
                    "link_tracking_fallback_url": link_tracking_fallback_url,
                    "opt_out_footer_enabled": opt_out_footer_enabled,
                    "variants": _list(variants),
                    "contact_list_ids": _list(contact_list_ids),
                    "campaign_id": campaign_id,
                    "toll_free_verification_id": toll_free_verification_id,
                    "phone_number_ids": _list(phone_number_ids),
                    "follow_ups": follow_ups,
                }
            ),
            idempotency_key=idempotency_key,
        )

    def approve_project(self, id: str, *, idempotency_key: Optional[str] = None) -> JsonDict:
        """POST /projects/{id}/approve

        Approves a project that is ``awaiting_approval``; it moves to ``ready``. Never sends or
        schedules. While a required email approver has not approved, it is a 409
        ``PROJECT_APPROVERS_PENDING``.
        """
        return self._request("POST", f"/projects/{id}/approve", idempotency_key=idempotency_key)

    def reject_project(
        self,
        id: str,
        *,
        reason: Optional[str] = None,
        idempotency_key: Optional[str] = None,
    ) -> JsonDict:
        """POST /projects/{id}/reject

        Sends a project that is ``awaiting_approval`` back to ``awaiting_test``.
        """
        return self._request(
            "POST",
            f"/projects/{id}/reject",
            body=_compact({"reason": reason}),
            idempotency_key=idempotency_key,
        )

    def delete_project(self, id: str, *, idempotency_key: Optional[str] = None) -> JsonDict:
        """DELETE /projects/{id}

        Needs an API key with the `public:delete` permission (and `public:write`). Any status;
        waiting messages are removed and cannot be restored. A 409 with ``details.complete``
        false means delete again to finish.
        """
        return self._request("DELETE", f"/projects/{id}", idempotency_key=idempotency_key)

    def list_projects_page(
        self,
        *,
        organization_id: Optional[str] = None,
        brand_id: Optional[str] = None,
        campaign_id: Optional[str] = None,
        type: Optional[str] = None,
        limit: Optional[int] = None,
        cursor: str = "start",
    ) -> JsonDict:
        """GET /projects

        One page of :meth:`list_projects`.
        Keyset paginated: the page is ``result["data"]["data"]`` with ``has_more`` and
        ``next_cursor`` beside it. ``cursor`` is ``"start"`` for the first page, then the
        previous ``next_cursor``. ``limit`` is 1 to 200. Never parse a cursor.
        """
        return self._request(
            "GET",
            "/projects",
            query={"organization_id": organization_id, "brand_id": brand_id, "campaign_id": campaign_id, "type": type, "limit": limit, "cursor": cursor},
        )

    def iter_projects(
        self,
        *,
        organization_id: Optional[str] = None,
        brand_id: Optional[str] = None,
        campaign_id: Optional[str] = None,
        type: Optional[str] = None,
        limit: Optional[int] = None,
    ) -> Iterator[JsonDict]:
        """Every item of :meth:`list_projects_page`, fetched a page at a time (``limit`` per page)."""
        return _walk(lambda cursor: self.list_projects_page(organization_id=organization_id, brand_id=brand_id, campaign_id=campaign_id, type=type, limit=limit, cursor=cursor))

    # -- conversations ----------------------------------------------------------
    #
    # A conversation is one thread between one of the organization's sending
    # numbers and one contact, created by a project send. The API never
    # creates a conversation; it replies inside an existing one, from the
    # same number, on the same project. Lists are keyset paginated: the
    # payload is {"data": [...], "has_more": bool, "next_cursor": str | None}.
    # Page until next_cursor is None, and never parse a cursor.

    def list_conversations(
        self,
        *,
        project_id: Optional[str] = None,
        updated_since: Optional[str] = None,
        include_test: Optional[bool] = None,
        limit: Optional[int] = None,
        cursor: Optional[str] = None,
        reply_reaction: Optional[str] = None,
        reply_issue: Optional[str] = None,
        reply_leaning: Optional[str] = None,
        organization_id: Optional[str] = None,
    ) -> JsonDict:
        """GET /conversations

        Lists conversations that have at least one inbound message, across
        every organization the key can access, sorted by ``last_inbound_at``
        descending. ``updated_since`` is an RFC 3339 date-time or a ``YYYY-MM-DD``
        date (midnight UTC) filtering on ``last_inbound_at`` (defaults to now minus 7 days; more than 90 days
        back is a 400). ``include_test`` defaults to False. There is no
        status filter; filter the results client side.

        ``reply_reaction`` (such as ``"yes"``, ``"no"``, ``"question"`` or
        ``"stop"``), ``reply_issue`` (such as ``"economy"`` or
        ``"healthcare"``) and ``reply_leaning`` (``"support"``, ``"oppose"``,
        ``"undecided"`` or ``"unclear"``) filter by what the replies say.
        ``organization_id`` keeps one organization: the key's own or one below it.

        Recommended for recovering inbound messages missed when a
        ``message.replied`` webhook endpoint was down: poll no more than once
        a minute, advancing ``updated_since`` to the newest ``last_inbound_at``
        seen.
        """
        return self._request(
            "GET",
            "/conversations",
            query={
                "project_id": project_id,
                "updated_since": updated_since,
                "include_test": include_test,
                "limit": limit,
                "cursor": cursor,
                "reply_reaction": reply_reaction,
                "reply_issue": reply_issue,
                "reply_leaning": reply_leaning,
                "organization_id": organization_id,
            },
        )

    def get_conversation(self, id: str) -> JsonDict:
        """GET /conversations/{id}"""
        return self._request("GET", f"/conversations/{id}")

    def list_conversation_messages(
        self,
        id: str,
        *,
        limit: Optional[int] = None,
        cursor: Optional[str] = None,
    ) -> JsonDict:
        """GET /conversations/{id}/messages

        Newest first. ``cost`` is what a text you sent cost, in dollars; it is None until it is
        charged and on replies. Reading never marks the thread read in the dashboard.
        """
        return self._request(
            "GET",
            f"/conversations/{id}/messages",
            query={"limit": limit, "cursor": cursor},
        )

    def reply_to_conversation(
        self,
        id: str,
        text: str = "",
        *,
        media_ids: Optional[Sequence[str]] = None,
        check_only: bool = False,
        idempotency_key: Optional[str] = None,
    ) -> JsonDict:
        """POST /conversations/{id}/messages

        Replies inside an existing conversation from the same sending number,
        on the same project. ``text`` is up to 10 SMS parts (1,530 GSM-7 or
        670 Unicode characters), or 1,500 characters with media, and
        optional when ``media_ids`` has an entry; at least one of non-blank
        ``text`` or one media id is required. ``media_ids`` takes at most one
        media library id and sends the reply as one flat-rate MMS (SMS billed
        per segment without it); an unusable id is a ``400 MEDIA_NOT_USABLE``
        and nothing is charged. The result's ``media_urls`` lists the CDN URLs
        of the attached media. Returns 202 Accepted; final delivery state arrives on the
        existing ``message.sent`` / ``message.delivered`` / ``message.failed``
        webhooks (no new webhook event). Quiet hours do not apply. On a
        ``503 SEND_ENQUEUE_FAILED`` nothing was sent or charged, so it is
        safe to retry the same call. Returns ``409 SENDING_PAUSED`` if
        sending is paused for the organization or platform-wide; the error's
        ``body["details"]["scope"]`` is ``"organization"`` or ``"platform"``.
        A public link shortener or numeric IP address link in ``text`` is a 400.

        ``check_only=True`` only checks the wording: nothing is sent or charged, and the
        result's ``data`` is ``conversation_id`` and ``warnings`` (as in
        :meth:`get_project_send_check`). With an ``idempotency_key`` of your own, use a
        different one for the send.
        """
        body: JsonDict = {"text": text}
        if media_ids:
            body["media_ids"] = list(media_ids)
        if check_only:
            body["check_only"] = True
        return self._request(
            "POST",
            f"/conversations/{id}/messages",
            body=body,
            idempotency_key=idempotency_key,
        )

    def update_conversation(
        self,
        conversation_id: str,
        *,
        add_tags: Optional[Sequence[str]] = None,
        remove_tags: Optional[Sequence[str]] = None,
        read: Optional[bool] = None,
        status: Optional[str] = None,
        idempotency_key: Optional[str] = None,
    ) -> JsonDict:
        """PATCH /conversations/{conversation_id}

        Adds or removes inbox tags by name, marks the thread read (``read=True``), or closes it
        (``status="inactive"``) or reopens it (``"active"``). Send at least one. A thread whose
        contact opted out cannot be closed or reopened: a 409 ``CONTACT_OPTED_OUT``. Never opts anyone in or out; opt-out tags are refused.
        """
        return self._request(
            "PATCH",
            f"/conversations/{conversation_id}",
            body=_compact(
                {
                    "add_tags": _list(add_tags),
                    "remove_tags": _list(remove_tags),
                    "read": read,
                    "status": status,
                }
            ),
            idempotency_key=idempotency_key,
        )

    # -- drafts and generations ----------------------------------------------

    def list_drafts(
        self,
        *,
        organization_id: Optional[str] = None,
        project_id: Optional[str] = None,
        conversation_id: Optional[str] = None,
        status: Optional[str] = None,
        limit: Optional[int] = None,
        cursor: Optional[str] = None,
    ) -> JsonDict:
        """GET /drafts

        AI replies, newest first. ``status`` is ``"pending"``, ``"approved"``,
        ``"sent"`` or ``"rejected"``. Keyset paginated: the page is
        ``result["data"]["data"]``; pass ``next_cursor`` back as ``cursor``
        until it is None.
        """
        return self._request(
            "GET",
            "/drafts",
            query={
                "organization_id": organization_id,
                "project_id": project_id,
                "conversation_id": conversation_id,
                "status": status,
                "limit": limit,
                "cursor": cursor,
            },
        )

    def get_draft(self, id: str) -> JsonDict:
        """GET /drafts/{id}. ``audit`` is the record of an approved reply."""
        return self._request("GET", f"/drafts/{id}")

    def submit_draft(
        self,
        conversation_id: str,
        text: str,
        *,
        in_reply_to_message_id: Optional[str] = None,
        model: Optional[str] = None,
        idempotency_key: Optional[str] = None,
    ) -> JsonDict:
        """POST /drafts

        Submits a reply your own AI wrote. It waits as the conversation's
        pending draft and is not sent until approved. ``text`` is one plain
        message of 160 characters or fewer. Raises a 409
        ``DRAFT_ALREADY_PENDING`` or a 400 ``DRAFT_REFUSED``
        (``body["details"]["reason"]``).

        A key without ``public:read`` gets the draft with
        ``in_reply_to.text`` and ``audit`` set to None.
        """
        body = _compact(
            {
                "conversation_id": conversation_id,
                "text": text,
                "in_reply_to_message_id": in_reply_to_message_id,
                "model": model,
            }
        )
        return self._request("POST", "/drafts", body=body, idempotency_key=idempotency_key)

    def approve_draft(
        self,
        id: str,
        *,
        updated_at: str,
        text: Optional[str] = None,
        idempotency_key: Optional[str] = None,
    ) -> JsonDict:
        """POST /drafts/{id}/approve

        SENDS a real text and charges for it. ``text`` replaces the wording. A
        draft is sent once: a second approval raises 409 ``DRAFT_NOT_PENDING``.

        A pending draft is rewritten in place when the person texts again, so
        ``updated_at`` is the value you read with the wording you approve: a
        draft that changed since raises 409 ``DRAFT_CHANGED`` and nothing is sent.

        A key without ``public:read`` gets the draft with
        ``in_reply_to.text`` and ``audit`` set to None.
        """
        body = {"updated_at": updated_at}
        if text is not None:
            body["text"] = text
        return self._request(
            "POST", f"/drafts/{id}/approve", body=body, idempotency_key=idempotency_key
        )

    def reject_draft(self, id: str, *, idempotency_key: Optional[str] = None) -> JsonDict:
        """POST /drafts/{id}/reject

        The draft is never sent. A key without ``public:read`` gets it with
        ``in_reply_to.text`` and ``audit`` set to None.
        """
        return self._request("POST", f"/drafts/{id}/reject", idempotency_key=idempotency_key)

    def create_generation(
        self,
        kind: str,
        *,
        goal: Optional[str] = None,
        protocol: Optional[str] = None,
        context: Optional[str] = None,
        max_segments: Optional[int] = None,
        project_id: Optional[str] = None,
        organization_id: Optional[str] = None,
        brief: Optional[str] = None,
        brand_colors: Optional[JsonDict] = None,
        source_html: Optional[str] = None,
        idempotency_key: Optional[str] = None,
    ) -> JsonDict:
        """POST /generations

        Nothing is stored or sent. ``kind="broadcast"`` (``goal`` and
        ``protocol`` required) writes one to three texts and is charged one AI
        reply, once per idempotency key, so retry a 502 with the same
        ``idempotency_key``. ``kind="report_summary"`` (``project_id``) is
        free. Limited to 10 requests a minute per key.

        ``kind="email_template"`` (``brief`` required; ``brand_colors`` with
        ``primary``, ``secondary`` and ``accent``; ``source_html`` to revise an
        email) answers ``kind``, ``subject``, ``preheader`` and ``html``, and is
        charged one email draft only when it carries the email. It can take a
        minute or two: it needs an ``idempotency_key`` of your own (the call
        raises ``ValueError`` without one) and a client ``timeout`` above 40
        seconds (the default is 30). A ``409 IDEMPOTENCY_CONFLICT`` (sent with a ``Retry-After``
        header) means it is still being written: repeat the same request with
        the same key to collect it. The client does not wait and repeat for you.
        The key keeps its email for 30 days.
        """
        if kind == "email_template" and not idempotency_key:
            raise ValueError("An email needs an idempotency_key of your own")
        body = _compact(
            {
                "kind": kind,
                "goal": goal,
                "protocol": protocol,
                "context": context,
                "max_segments": max_segments,
                "project_id": project_id,
                "organization_id": organization_id,
                "brief": brief,
                "brand_colors": brand_colors,
                "source_html": source_html,
            }
        )
        return self._request("POST", "/generations", body=body, idempotency_key=idempotency_key)

    # -- phone numbers ---------------------------------------------------------

    def list_available_phone_numbers(
        self,
        *,
        type: Optional[str] = None,
        area_code: Optional[str] = None,
        state: Optional[str] = None,
        city: Optional[str] = None,
        contains: Optional[str] = None,
        limit: Optional[int] = None,
    ) -> JsonDict:
        """GET /phone-numbers/available

        Numbers you can buy right now. ``type`` is ``"local"`` or ``"toll_free"``.
        Limited to 100 searches a minute per key.
        """
        return self._request(
            "GET",
            "/phone-numbers/available",
            query={
                "type": type,
                "area_code": area_code,
                "state": state,
                "city": city,
                "contains": contains,
                "limit": limit,
            },
        )

    def create_phone_number(
        self,
        numbers: Sequence[str],
        *,
        campaign_id: Optional[str] = None,
        organization_id: Optional[str] = None,
        idempotency_key: Optional[str] = None,
    ) -> JsonDict:
        """POST /phone-numbers

        Buys up to 25 numbers in one all-or-nothing order, charged to the balance. Local
        numbers take ``campaign_id``; toll-free numbers go without it. The same request with the
        same ``idempotency_key`` answers the first order, so pass your own and repeat it after a
        timeout. The client does not retry a 5xx on this call.
        """
        return self._request(
            "POST",
            "/phone-numbers",
            body=_compact(
                {
                    "numbers": list(numbers),
                    "campaign_id": campaign_id,
                    "organization_id": organization_id,
                }
            ),
            idempotency_key=idempotency_key,
            retry_server_errors=False,
        )

    def get_phone_number(self, id: str) -> JsonDict:
        """GET /phone-numbers/{id}"""
        return self._request("GET", f"/phone-numbers/{id}")

    def update_phone_number(
        self,
        id: str,
        *,
        description: Optional[str] = None,
        campaign_id: Optional[str] = None,
        parked: Optional[bool] = None,
        shares: Optional[Sequence[JsonDict]] = None,
        optout_reply_prefix: Optional[str] = None,
        optout_reply_suffix: Optional[str] = None,
        optout_keywords: Optional[Sequence[str]] = None,
        optin_reply_prefix: Optional[str] = None,
        optin_reply_suffix: Optional[str] = None,
        optin_keywords: Optional[Sequence[str]] = None,
        clear: Optional[Sequence[str]] = None,
        idempotency_key: Optional[str] = None,
    ) -> JsonDict:
        """PATCH /phone-numbers/{id}

        Send only what changes; name ``description`` or a reply text in ``clear`` to clear it. ``shares``
        (``organization_id`` and ``nickname`` each) replaces the whole list. ``campaign_id``, or
        ``parked=False`` for toll-free, puts a parked number back into use and charges the rest
        of the month.

        The STOP and START reply text and keywords are for short codes only: sending one for
        another number is a 400. ``[]`` clears a keyword list.
        """
        return self._request(
            "PATCH",
            f"/phone-numbers/{id}",
            body=_patch(
                {
                    "description": description,
                    "campaign_id": campaign_id,
                    "parked": parked,
                    "shares": _list(shares),
                    "optout_reply_prefix": optout_reply_prefix,
                    "optout_reply_suffix": optout_reply_suffix,
                    "optout_keywords": _list(optout_keywords),
                    "optin_reply_prefix": optin_reply_prefix,
                    "optin_reply_suffix": optin_reply_suffix,
                    "optin_keywords": _list(optin_keywords),
                },
                clear,
            ),
            idempotency_key=idempotency_key,
        )

    def delete_phone_number(self, id: str, *, idempotency_key: Optional[str] = None) -> JsonDict:
        """DELETE /phone-numbers/{id}

        Gives the number back for good; nothing is refunded. Needs the delete permission.
        """
        return self._request("DELETE", f"/phone-numbers/{id}", idempotency_key=idempotency_key)

    # -- balance, ledger and invoices ------------------------------------------

    def get_balance(self, *, organization_id: Optional[str] = None) -> JsonDict:
        """GET /balance

        What an organization has to spend, its auto-recharge settings and saved cards.
        """
        return self._request("GET", "/balance", query={"organization_id": organization_id})

    def update_balance(
        self,
        *,
        enabled: Optional[bool] = None,
        threshold: Optional[float] = None,
        target: Optional[float] = None,
        idempotency_key: Optional[str] = None,
    ) -> JsonDict:
        """PATCH /balance

        Turns auto-recharge on or off, or changes its amounts. Needs ``public:billing`` and
        ``public:write``.

        A key with a daily add-funds limit may turn auto-recharge off; turning it on or changing
        its amounts is a 403.
        """
        return self._request(
            "PATCH",
            "/balance",
            body={
                "auto_recharge": _compact(
                    {"enabled": enabled, "threshold": threshold, "target": target}
                )
            },
            idempotency_key=idempotency_key,
        )

    def add_funds(self, amount: float, *, idempotency_key: str) -> JsonDict:
        """POST /balance/add-funds

        Charges the default saved card ``amount`` US dollars. Needs ``public:billing`` and
        ``public:write``. After a timeout, a 502 ``PAYMENT_UNCONFIRMED`` or a 409
        ``IDEMPOTENCY_CONFLICT`` the card may have been charged: send the same request again,
        unchanged, with the same key; a new key could charge the card a second time. The client
        does not retry a 5xx on this call. A 422 ``ADD_FUNDS_DAILY_CAP_REACHED`` means the key's
        daily limit is reached and nothing was charged; it resets at 00:00 UTC. A payment whose
        outcome is not known stays counted, and the same-key retry is never counted twice or
        refused by the limit. Reusing an ``idempotency_key`` with a different amount is a 422
        ``IDEMPOTENCY_MISMATCH`` and charges nothing.
        """
        if not idempotency_key:
            raise ValueError("add_funds needs an idempotency_key of your own")
        return self._request(
            "POST",
            "/balance/add-funds",
            body={"amount": amount},
            idempotency_key=idempotency_key,
            retry_server_errors=False,
        )

    def create_card_link(self) -> JsonDict:
        """POST /balance/card-link

        A 30-minute page where a person types a card for your key's own organization: give them
        ``url``. Card numbers never pass through the API. Needs ``public:billing`` and
        ``public:write``. The link ends once a card is saved; ``get_balance`` then lists it in
        ``payment_methods``. A link never replaces a default card the organization already has.
        It opens the card form 3 times at most (30 a day per organization). Each call makes a new
        link; 10 an hour per key; 422 ``ADD_FUNDS_UNAVAILABLE`` when a parent
        organization manages payments.
        """
        return self._request("POST", "/balance/card-link")

    def list_ledger_entries(
        self,
        *,
        organization_id: Optional[str] = None,
        type: Optional[str] = None,
        from_date: Optional[str] = None,
        to_date: Optional[str] = None,
        limit: Optional[int] = None,
        cursor: Optional[str] = None,
    ) -> JsonDict:
        """GET /ledger

        Charges, payments, refunds and adjustments, newest first. ``from_date`` and ``to_date``
        are UTC days (``YYYY-MM-DD``, sent as ``from`` and ``to``). Keyset paginated: pass
        ``next_cursor`` back as ``cursor`` until ``has_more`` is false.
        """
        return self._request(
            "GET",
            "/ledger",
            query={
                "organization_id": organization_id,
                "type": type,
                "from": from_date,
                "to": to_date,
                "limit": limit,
                "cursor": cursor,
            },
        )

    def list_invoices(
        self,
        *,
        organization_id: Optional[str] = None,
        limit: Optional[int] = None,
        cursor: Optional[str] = None,
    ) -> JsonDict:
        """GET /invoices

        Monthly invoices with a link to each PDF, newest first. Keyset paginated: pass
        ``next_cursor`` back as ``cursor``.
        """
        return self._request(
            "GET",
            "/invoices",
            query={"organization_id": organization_id, "limit": limit, "cursor": cursor},
        )

    # -- opt-outs --------------------------------------------------------------

    def list_opt_outs(
        self,
        *,
        phone: Optional[str] = None,
        brand_id: Optional[str] = None,
        toll_free_verification_id: Optional[str] = None,
        phone_number_id: Optional[str] = None,
        organization_id: Optional[str] = None,
        limit: Optional[int] = None,
        cursor: Optional[str] = None,
    ) -> JsonDict:
        """GET /opt-outs

        The numbers your senders may not text. Keyset paginated: pass ``next_cursor`` back as
        ``cursor``.
        """
        return self._request(
            "GET",
            "/opt-outs",
            query={
                "phone": phone,
                "brand_id": brand_id,
                "toll_free_verification_id": toll_free_verification_id,
                "phone_number_id": phone_number_id,
                "organization_id": organization_id,
                "limit": limit,
                "cursor": cursor,
            },
        )

    def create_opt_out(
        self,
        *,
        phone: Optional[str] = None,
        brand_id: Optional[str] = None,
        toll_free_verification_id: Optional[str] = None,
        phone_number_id: Optional[str] = None,
        conversation_id: Optional[str] = None,
        idempotency_key: Optional[str] = None,
    ) -> JsonDict:
        """POST /opt-outs

        Send ``phone`` with exactly one of ``brand_id``, ``toll_free_verification_id`` or
        ``phone_number_id`` (a short code), or ``conversation_id`` alone. Safe to repeat.
        """
        return self._request(
            "POST",
            "/opt-outs",
            body=_compact(
                {
                    "phone": phone,
                    "brand_id": brand_id,
                    "toll_free_verification_id": toll_free_verification_id,
                    "phone_number_id": phone_number_id,
                    "conversation_id": conversation_id,
                }
            ),
            idempotency_key=idempotency_key,
        )

    def delete_opt_out(self, id: str, *, idempotency_key: Optional[str] = None) -> JsonDict:
        """DELETE /opt-outs/{id}

        Removes an opt-out added through the API or uploaded in a file. One made by texting STOP
        is a 409 ``OPT_OUT_BY_REPLY``; one someone on your team added by hand in the app is a 409
        ``OPT_OUT_BY_PERSON``, removed in the app. Needs ``public:delete``.
        """
        return self._request("DELETE", f"/opt-outs/{id}", idempotency_key=idempotency_key)

    def list_opt_out_groups(
        self,
        *,
        organization_id: Optional[str] = None,
        limit: Optional[int] = None,
        cursor: Optional[str] = None,
    ) -> JsonDict:
        """GET /opt-out-groups

        Groups with their members, in name order. Keyset paginated: pass ``next_cursor`` back
        as ``cursor``.
        """
        return self._request(
            "GET",
            "/opt-out-groups",
            query={"organization_id": organization_id, "limit": limit, "cursor": cursor},
        )

    def create_opt_out_group(
        self,
        name: str,
        *,
        organization_id: Optional[str] = None,
        idempotency_key: Optional[str] = None,
    ) -> JsonDict:
        """POST /opt-out-groups

        Creates an empty group; add senders with :meth:`update_opt_out_group`.
        """
        return self._request(
            "POST",
            "/opt-out-groups",
            body=_compact({"name": name, "organization_id": organization_id}),
            idempotency_key=idempotency_key,
        )

    def update_opt_out_group(
        self,
        id: str,
        *,
        name: Optional[str] = None,
        members: Optional[Sequence[JsonDict]] = None,
        idempotency_key: Optional[str] = None,
    ) -> JsonDict:
        """PATCH /opt-out-groups/{id}

        ``members`` (``kind`` of ``brand``, ``toll_free`` or ``short_code``, and ``id``) is the
        whole set; ``[]`` empties the group.
        """
        return self._request(
            "PATCH",
            f"/opt-out-groups/{id}",
            body=_compact({"name": name, "members": _list(members)}),
            idempotency_key=idempotency_key,
        )

    def delete_opt_out_group(self, id: str, *, idempotency_key: Optional[str] = None) -> JsonDict:
        """DELETE /opt-out-groups/{id}

        Members stop sharing opt-outs; no opt-out is removed. Needs ``public:delete``.
        """
        return self._request("DELETE", f"/opt-out-groups/{id}", idempotency_key=idempotency_key)

    # -- link and app domains --------------------------------------------------

    def list_domains(
        self,
        *,
        purpose: Optional[str] = None,
        organization_id: Optional[str] = None,
        limit: Optional[int] = None,
        cursor: Optional[str] = None,
    ) -> JsonDict:
        """GET /domains

        ``purpose`` is ``"link"``, ``"app"`` or ``"registration"`` (names bought here); left out,
        link and app domains. Keyset paginated: pass ``next_cursor`` back as ``cursor``.
        """
        return self._request(
            "GET",
            "/domains",
            query={
                "purpose": purpose,
                "organization_id": organization_id,
                "limit": limit,
                "cursor": cursor,
            },
        )

    def create_domain(
        self,
        domain: str,
        *,
        purpose: Optional[str] = None,
        shared_with_sub_organizations: Optional[bool] = None,
        purchase: Optional[bool] = None,
        uses: Optional[JsonDict] = None,
        expected_total: Optional[Union[str, float]] = None,
        organization_id: Optional[str] = None,
        idempotency_key: Optional[str] = None,
    ) -> JsonDict:
        """POST /domains

        Adds a domain you own (``domain`` and ``purpose``; charges the setup fee), or buys one
        (``purchase=True`` and ``uses``). A purchase without ``expected_total`` only answers the
        price. With ``expected_total`` it buys and needs an ``idempotency_key`` of its own:
        after a timeout, send the same body with the same key, which charges once. The client
        does not retry a 5xx on a purchase. The answer to adding a link domain can carry
        ``warnings`` about its reputation or age; the domain is added either way.
        """
        buying = bool(purchase) and expected_total is not None
        if buying and not idempotency_key:
            raise ValueError("Buying a domain needs an idempotency_key of your own")
        if purchase and not buying and idempotency_key is not None:
            raise ValueError("A price check takes no idempotency_key: keep it for the purchase")
        return self._request(
            "POST",
            "/domains",
            body=_compact(
                {
                    "domain": domain,
                    "purpose": purpose,
                    "shared_with_sub_organizations": shared_with_sub_organizations,
                    "purchase": purchase,
                    "uses": uses,
                    "expected_total": expected_total,
                    "organization_id": organization_id,
                }
            ),
            idempotency_key=idempotency_key,
            retry_server_errors=not buying,
        )

    def get_domain(self, id: str) -> JsonDict:
        """GET /domains/{id}"""
        return self._request("GET", f"/domains/{id}")

    def delete_domain(
        self,
        id: str,
        *,
        replacement_id: Optional[str] = None,
        idempotency_key: Optional[str] = None,
    ) -> JsonDict:
        """DELETE /domains/{id}

        A link domain that unsent work still uses is a 409 ``DOMAIN_IN_USE`` until you pass
        ``replacement_id``. Needs ``public:delete``.
        """
        return self._request(
            "DELETE",
            f"/domains/{id}",
            query={"replacement_id": replacement_id},
            idempotency_key=idempotency_key,
        )

    def verify_domain(self, id: str, *, idempotency_key: Optional[str] = None) -> JsonDict:
        """POST /domains/{id}/verify

        Checks DNS now. A repeated key replays the first answer for 24 hours, so leave
        ``idempotency_key`` out for each new check.
        """
        return self._request("POST", f"/domains/{id}/verify", idempotency_key=idempotency_key)

    # -- analytics and billing -------------------------------------------------------

    def get_message_stats(
        self,
        start_date: str,
        end_date: str,
        *,
        organization_id: Optional[str] = None,
        brand_id: Optional[str] = None,
        campaign_id: Optional[str] = None,
    ) -> JsonDict:
        """GET /messages/stats

        Both dates are counted in full, in UTC: at most 31 days, starting no more than 180 days ago.
        """
        return self._request(
            "GET",
            "/messages/stats",
            query={
                "startDate": start_date,
                "endDate": end_date,
                "organizationId": organization_id,
                "brandId": brand_id,
                "campaignId": campaign_id,
            },
        )

    def get_ledger_usage(
        self,
        start_date: str,
        end_date: str,
        *,
        organization_id: Optional[str] = None,
        brand_id: Optional[str] = None,
        campaign_id: Optional[str] = None,
    ) -> JsonDict:
        """GET /ledger/usage"""
        return self._request(
            "GET",
            "/ledger/usage",
            query={
                "startDate": start_date,
                "endDate": end_date,
                "organizationId": organization_id,
                "brandId": brand_id,
                "campaignId": campaign_id,
            },
        )

    def get_ledger_usage_by_initiator(
        self,
        start_date: str,
        end_date: str,
        *,
        organization_id: Optional[str] = None,
    ) -> JsonDict:
        """GET /ledger/usage/by-initiator

        ``usageAmount``, on each initiator and in total, is usage only; ``totalAmount`` also counts
        payments and adjustments.
        """
        return self._request(
            "GET",
            "/ledger/usage/by-initiator",
            query={
                "startDate": start_date,
                "endDate": end_date,
                "organizationId": organization_id,
            },
        )

    # -- text templates --------------------------------------------------------

    def list_text_templates(
        self,
        *,
        type: Optional[str] = None,
        search: Optional[str] = None,
        organization_id: Optional[str] = None,
        limit: Optional[int] = None,
        cursor: Optional[str] = None,
    ) -> JsonDict:
        """GET /text-templates

        An organization's saved text scripts, newest first. Keyset paginated. ``type`` is
        ``"broadcast"``, ``"survey_question"`` or ``"survey"``.
        """
        return self._request(
            "GET",
            "/text-templates",
            query={"type": type, "search": search, "organization_id": organization_id, "limit": limit, "cursor": cursor},
        )

    def get_text_template(self, id: str) -> JsonDict:
        """GET /text-templates/{id}

        One saved script.
        """
        return self._request("GET", f"/text-templates/{id}")

    def create_text_template(
        self,
        type: str,
        name: str,
        content: JsonDict,
        *,
        organization_id: Optional[str] = None,
        description: Optional[str] = None,
        idempotency_key: Optional[str] = None,
    ) -> JsonDict:
        """POST /text-templates

        Saves a script. Nothing is sent. ``type`` decides the shape of ``content``.
        """
        return self._request(
            "POST",
            "/text-templates",
            body=_compact(
                {
                    "type": type,
                    "organization_id": organization_id,
                    "name": name,
                    "description": description,
                    "content": content,
                }
            ),
            idempotency_key=idempotency_key,
        )

    def update_text_template(
        self,
        id: str,
        *,
        name: Optional[str] = None,
        description: Optional[str] = None,
        content: Optional[JsonDict] = None,
        clear: Optional[Sequence[str]] = None,
        idempotency_key: Optional[str] = None,
    ) -> JsonDict:
        """PATCH /text-templates/{id}

        Send only what changes; ``content`` replaces the whole stored content. ``None`` leaves a
        field alone; name it in ``clear`` to send null and clear it.
        """
        return self._request(
            "PATCH",
            f"/text-templates/{id}",
            body=_patch({"name": name, "description": description, "content": content}, clear),
            idempotency_key=idempotency_key,
        )

    def delete_text_template(self, id: str, *, idempotency_key: Optional[str] = None) -> JsonDict:
        """DELETE /text-templates/{id}

        Needs an API key with the `public:delete` permission (and `public:write`).
        """
        return self._request("DELETE", f"/text-templates/{id}", idempotency_key=idempotency_key)

    # -- prices and exports ----------------------------------------------------

    def list_prices(
        self,
        *,
        organization_id: Optional[str] = None,
        limit: Optional[int] = None,
        cursor: Optional[str] = None,
    ) -> JsonDict:
        """GET /prices

        What one organization pays for each product (the key's own unless ``organization_id``).
        Needs ``public:billing``, which is granted only with ``public:write``.
        """
        return self._request(
            "GET",
            "/prices",
            query={"organization_id": organization_id, "limit": limit, "cursor": cursor},
        )

    def list_exports(
        self,
        *,
        type: Optional[str] = None,
        organization_id: Optional[str] = None,
        limit: Optional[int] = None,
        cursor: Optional[str] = None,
    ) -> JsonDict:
        """GET /exports

        Exports, newest first. Keyset paginated; no download links.
        """
        return self._request(
            "GET",
            "/exports",
            query={"type": type, "organization_id": organization_id, "limit": limit, "cursor": cursor},
        )

    def get_export(self, id: str) -> JsonDict:
        """GET /exports/{id}

        One export; once ``completed`` it carries a ``download_url`` that works for five
        minutes.
        """
        return self._request("GET", f"/exports/{id}")

    def create_export(
        self,
        type: str,
        *,
        project_id: Optional[str] = None,
        file: Optional[str] = None,
        organization_id: Optional[str] = None,
        from_date: Optional[str] = None,
        to_date: Optional[str] = None,
        email_campaign_id: Optional[str] = None,
        idempotency_key: Optional[str] = None,
    ) -> JsonDict:
        """POST /exports

        Asks for a CSV. Free. ``type`` is ``"project_results"`` (``project_id``, ``file``),
        ``"ledger"`` (``organization_id``, ``from_date``, ``to_date``) or ``"email_recipients"``
        (``email_campaign_id``). Poll :meth:`get_export` until ``completed``.
        """
        return self._request(
            "POST",
            "/exports",
            body=_compact(
                {
                    "type": type,
                    "project_id": project_id,
                    "file": file,
                    "organization_id": organization_id,
                    "from": from_date,
                    "to": to_date,
                    "email_campaign_id": email_campaign_id,
                }
            ),
            idempotency_key=idempotency_key,
        )

    # -- webhook endpoints -----------------------------------------------
    #
    # The signing secret comes back only from create and rotate. The list payload is {"data": [...], "has_more": bool, "next_cursor": str | None}.

    def list_webhook_endpoints(
        self,
        *,
        organization_id: Optional[str] = None,
        limit: Optional[int] = None,
        cursor: Optional[str] = None,
    ) -> JsonDict:
        """GET /webhook-endpoints."""
        return self._request(
            "GET",
            "/webhook-endpoints",
            query={"organization_id": organization_id, "limit": limit, "cursor": cursor},
        )

    def get_webhook_endpoint(self, id: str, *, deliveries: Optional[str] = None) -> JsonDict:
        """GET /webhook-endpoints/{id}

        ``deliveries`` (``"all"`` or ``"failed"``) adds ``recent_deliveries``: up to 100 from the
        last 7 days, newest first, each with its ``event_type``, ``status``, ``http_status`` and
        ``error``.
        """
        return self._request("GET", f"/webhook-endpoints/{id}", query={"deliveries": deliveries})

    def create_webhook_endpoint(
        self,
        name: str,
        url: str,
        *,
        event_types: Optional[Sequence[str]] = None,
        enabled: Optional[bool] = None,
        organization_id: Optional[str] = None,
    ) -> JsonDict:
        """POST /webhook-endpoints

        The answer's ``secret`` signs every delivery and is shown only here. Without
        ``event_types`` the endpoint gets ``message.sent``, ``message.delivered`` and
        ``message.failed``. Other types: ``message.replied``, ``link.clicked``, ``email.sent``,
        ``email.delivered``, ``email.opened``, ``email.clicked``, ``email.replied``,
        ``email.failed``, ``email.bounced``, ``email.complained``, ``email.unsubscribed``,
        ``contact_list.analyzed``, ``draft.status_changed``, ``conversation.status_changed``,
        ``brand.status_changed``, ``campaign.status_changed``,
        ``campaign_verify_request.status_changed``, ``toll_free_verification.status_changed``,
        ``export.status_changed`` (its ``download_url`` is always null: read :meth:`get_export`),
        ``contact_list.status_changed`` (the import of a list's phone numbers ended).

        The API does not replay this call by Idempotency-Key: a retry with the same ``name`` is
        a 409, so list the endpoints and rotate the secret. Needs a key with ``public:read`` as
        well as ``public:write``.
        """
        return self._request(
            "POST",
            "/webhook-endpoints",
            body=_compact(
                {
                    "name": name,
                    "url": url,
                    "event_types": _list(event_types),
                    "enabled": enabled,
                    "organization_id": organization_id,
                }
            ),
        )

    def update_webhook_endpoint(
        self,
        id: str,
        *,
        name: Optional[str] = None,
        url: Optional[str] = None,
        event_types: Optional[Sequence[str]] = None,
        enabled: Optional[bool] = None,
        idempotency_key: Optional[str] = None,
    ) -> JsonDict:
        """PATCH /webhook-endpoints/{id}

        Send only what changes; ``event_types`` replaces the whole list. ``enabled=True`` turns
        a disabled endpoint back on. Needs a key with ``public:read`` as well as ``public:write``.
        """
        return self._request(
            "PATCH",
            f"/webhook-endpoints/{id}",
            body=_compact(
                {
                    "name": name,
                    "url": url,
                    "event_types": _list(event_types),
                    "enabled": enabled,
                }
            ),
            idempotency_key=idempotency_key,
        )

    def delete_webhook_endpoint(
        self,
        id: str,
        *,
        idempotency_key: Optional[str] = None,
    ) -> JsonDict:
        """DELETE /webhook-endpoints/{id}

        Needs an API key with the `public:delete` permission (and `public:write`). Cannot be
        restored.
        """
        return self._request("DELETE", f"/webhook-endpoints/{id}", idempotency_key=idempotency_key)

    def rotate_webhook_endpoint_secret(self, id: str) -> JsonDict:
        """POST /webhook-endpoints/{id}/rotate-secret

        Replaces the signing secret, shown only in this response. The old one stops at once, and
        every call makes a new one.
        """
        return self._request("POST", f"/webhook-endpoints/{id}/rotate-secret")

    def test_webhook_endpoint(self, id: str, *, idempotency_key: Optional[str] = None) -> JsonDict:
        """POST /webhook-endpoints/{id}/test

        Queues one sample ``message.sent`` event (``is_test`` true) to this endpoint. Nothing is
        texted or charged.
        """
        return self._request(
            "POST",
            f"/webhook-endpoints/{id}/test",
            idempotency_key=idempotency_key,
        )

    # -- email ------------------------------------------------------------
    #
    # Write methods need the email entitlement on the organization and return
    # 403 ENTITLEMENT_REQUIRED without it. Lists are keyset paginated: the payload is
    # {"data": [...], "has_more": bool, "next_cursor": str | None}. Page until next_cursor
    # is None, and never parse a cursor.

    def list_email_domains(
        self,
        *,
        organization_id: Optional[str] = None,
        limit: Optional[int] = None,
        cursor: Optional[str] = None,
        search: Optional[str] = None,
    ) -> JsonDict:
        """GET /email/domains."""
        return self._request(
            "GET",
            "/email/domains",
            query={
                "organization_id": organization_id,
                "limit": limit,
                "cursor": cursor,
                "search": search,
            },
        )

    def get_email_domain(self, id: str) -> JsonDict:
        """GET /email/domains/{id}."""
        return self._request("GET", f"/email/domains/{id}")

    def list_email_senders(self, *, organization_id: Optional[str] = None) -> JsonDict:
        """GET /email/senders. Not paginated."""
        return self._request("GET", "/email/senders", query={"organization_id": organization_id})

    def get_email_sender(self, id: str) -> JsonDict:
        """GET /email/senders/{id}."""
        return self._request("GET", f"/email/senders/{id}")

    def list_email_suppressions(
        self,
        *,
        limit: Optional[int] = None,
        cursor: Optional[str] = None,
        scope: Optional[str] = None,
        organization_id: Optional[str] = None,
    ) -> JsonDict:
        """GET /email/suppressions

        ``organization_id`` reads a sub-organization; the default is the key's own.
        """
        return self._request(
            "GET",
            "/email/suppressions",
            query={
                "limit": limit,
                "cursor": cursor,
                "scope": scope,
                "organization_id": organization_id,
            },
        )

    def add_email_suppressions(
        self,
        scope: str,
        emails: list[str],
        *,
        reason: Optional[str] = None,
        sender_identity_id: Optional[str] = None,
        email_domain_id: Optional[str] = None,
        idempotency_key: Optional[str] = None,
    ) -> JsonDict:
        """POST /email/suppressions.

        Up to 5000 addresses per call. Malformed addresses come back in `invalid`
        rather than failing the batch. Ones already suppressed for a reason this call did
        not replace (an unsubscribe, a complaint or a bounce) come back in
        `already_suppressed`, each with ``email`` and ``reason``.

        ``reason`` is ``"manual"`` (the default) or ``"unsubscribe"``; any other
        value is a 400.

        Once GA, also returns ``403 ENTITLEMENT_REQUIRED`` if the
        organization is not entitled to email; the error's
        ``body["details"]["entitlement"]`` is ``"email"``.
        """
        return self._request(
            "POST",
            "/email/suppressions",
            body=_compact(
                {
                    "scope": scope,
                    "emails": emails,
                    "reason": reason,
                    "sender_identity_id": sender_identity_id,
                    "email_domain_id": email_domain_id,
                }
            ),
            idempotency_key=idempotency_key,
        )

    def remove_email_suppressions(
        self,
        scope: str,
        emails: list[str],
        *,
        sender_identity_id: Optional[str] = None,
        email_domain_id: Optional[str] = None,
        idempotency_key: Optional[str] = None,
    ) -> JsonDict:
        """DELETE /email/suppressions.

        Needs an API key with the `public:delete` permission (and `public:write`);
        other keys get a 403. Removing an address that was not suppressed is not an error.

        Once GA, also returns ``403 ENTITLEMENT_REQUIRED`` if the
        organization is not entitled to email; the error's
        ``body["details"]["entitlement"]`` is ``"email"``.
        """
        return self._request(
            "DELETE",
            "/email/suppressions",
            body=_compact(
                {
                    "scope": scope,
                    "emails": emails,
                    "sender_identity_id": sender_identity_id,
                    "email_domain_id": email_domain_id,
                }
            ),
            idempotency_key=idempotency_key,
        )

    def list_email_campaigns(
        self,
        *,
        organization_id: Optional[str] = None,
        limit: Optional[int] = None,
        cursor: Optional[str] = None,
        status: Optional[str] = None,
        search: Optional[str] = None,
    ) -> JsonDict:
        """GET /email/campaigns."""
        return self._request(
            "GET",
            "/email/campaigns",
            query={
                "organization_id": organization_id,
                "limit": limit,
                "cursor": cursor,
                "status": status,
                "search": search,
            },
        )

    def get_email_campaign(self, id: str) -> JsonDict:
        """GET /email/campaigns/{id}.

        This read also returns "blocked": the machine-readable list of reasons the
        campaign will not schedule yet. Check it before scheduling.
        """
        return self._request("GET", f"/email/campaigns/{id}")

    def create_email_campaign(
        self,
        name: str,
        sender_identity_id: str,
        list_ids: Optional[list[str]] = None,
        *,
        subject: Optional[str] = None,
        preheader: Optional[str] = None,
        html: Optional[str] = None,
        template_id: Optional[str] = None,
        suppression_list_ids: Optional[list[str]] = None,
        source_code: Optional[str] = None,
        refcode: Optional[str] = None,
        append_utm: Optional[bool] = None,
        is_repermission: Optional[bool] = None,
        tracking_domain_id: Optional[str] = None,
        require_approval: Optional[bool] = None,
        sequence: Optional[JsonDict] = None,
        trigger: Optional[JsonDict] = None,
        timezone: Optional[str] = None,
        sequence_send_time: Optional[str] = None,
        tag_ids: Optional[Sequence[str]] = None,
        require_tag_ids: Optional[Sequence[str]] = None,
        suppression_tag_ids: Optional[Sequence[str]] = None,
        skip_days: Optional[Sequence[str]] = None,
        segment_id: Optional[str] = None,
        idempotency_key: Optional[str] = None,
    ) -> JsonDict:
        """POST /email/campaigns.

        ``segment_id`` sends to a saved segment that is ``ready``.

        ``trigger`` makes this a triggered campaign: no list, recipients arrive
        when the trigger fires (``{"source": "api" | "donation" | "event" |
        "tag", ...}``, the same shape as on :meth:`create_project`), and each
        address is sent it at most once. A campaign without ``trigger`` needs
        ``list_ids`` or a non-empty ``tag_ids``; a trigger cannot be combined
        with ``list_ids`` or tags (400); a ``sequence`` is accepted. Start it with
        :meth:`schedule_email_campaign` and no ``scheduled_at``; stop it with
        :meth:`end_email_campaign`. ``timezone`` (one of the six schedule
        zones, default America/New_York) and ``sequence_send_time``
        (``"HH:MM"``, triggered campaigns only) set when a ``"next_day"``
        trigger start sends.

        ``sequence`` gives this campaign follow-ups (it still reads
        ``type`` ``"broadcast"``): ``{"stop_on_reply": True, "stop_on_click":
        False, "thread_replies": False, "steps": [{"template_id": ...,
        "delay_days": 3, "send_time": "08:30"}, {"template_id": ...,
        "delay_hours": 48}, ...]}``; ``thread_replies``
        sends each follow-up as a reply in the first email's thread. Each
        follow-up waits either ``delay_days`` (0 to 365, with ``send_time``
        ``"HH:MM"``) after the previous email at that time in the campaign's
        time zone, or ``delay_hours`` (1 to 72) real hours after it, never
        both (a 400 at ``sequence.steps[i].delay_days`` or ``.send_time``).
        On a broadcast an hour step still respects the campaign's send window:
        if it would land outside, it goes when the window next opens. The
        follow-ups go to the people the first
        email reached, skipping anyone who left (a reply with
        ``stop_on_reply``, a tracked-link click with ``stop_on_click``; at
        least one must be true), unsubscribed, bounced or complained.
        Scheduling the first email schedules them all. Beside ``trigger``
        each person is on their own clock: ``delay_days`` must be 1 to 365
        (0 is a 400) and counts from the calendar day that person's previous
        email was sent, and ``delay_hours`` counts from the moment it was.
        ``get_email_campaign`` returns ``sequence["steps"]`` with each step's
        ``delay_days``, ``delay_hours`` and ``send_time``; an hour step has
        ``delay_days`` and ``send_time`` null.

        Once GA, also returns ``403 ONBOARDING_INCOMPLETE`` if the
        organization's 14-day setup grace window has passed and the business
        profile or funding step is still incomplete (see ``create_project``),
        or ``403 ENTITLEMENT_REQUIRED`` if the organization is not entitled
        to email; the error's ``body["details"]["entitlement"]`` is
        ``"email"``.

        ``tracking_domain_id`` brands this campaign's tracked links, open pixel
        and unsubscribe page with your own ``links.`` host. Leave it unset to
        let the platform pick the obvious default.

        A campaign sends to every subscribed, unsuppressed contact on its lists,
        plus every address carrying ANY ``tag_ids`` tag that is subscribed on a
        list the sending domain can use. ``require_tag_ids`` keeps only
        recipients carrying ALL of its tags; ``suppression_tag_ids`` leaves out
        recipients carrying any of its tags.

        ``skip_days`` lists days the campaign does not send on (keys of the
        platform list, such as ``christmas_day`` or ``black_friday``; ``[]`` is
        off; an unknown key is a 400). It applies to every follow-up. An email
        due on a skipped day is held and goes at its usual time on the next day
        that is not skipped, decided by the campaign's ``timezone``.
        """
        return self._request(
            "POST",
            "/email/campaigns",
            body=_compact(
                {
                    "name": name,
                    "sender_identity_id": sender_identity_id,
                    "list_ids": list_ids,
                    "subject": subject,
                    "preheader": preheader,
                    "html": html,
                    "template_id": template_id,
                    "suppression_list_ids": suppression_list_ids,
                    "source_code": source_code,
                    "refcode": refcode,
                    "append_utm": append_utm,
                    "is_repermission": is_repermission,
                    "tracking_domain_id": tracking_domain_id,
                    "require_approval": require_approval,
                    "sequence": sequence,
                    "trigger": trigger,
                    "timezone": timezone,
                    "sequence_send_time": sequence_send_time,
                    "tag_ids": _list(tag_ids),
                    "require_tag_ids": _list(require_tag_ids),
                    "suppression_tag_ids": _list(suppression_tag_ids),
                    "skip_days": _list(skip_days),
                    "segment_id": segment_id,
                }
            ),
            idempotency_key=idempotency_key,
        )

    def schedule_email_campaign(
        self,
        id: str,
        *,
        scheduled_at: Optional[str] = None,
        audience: Optional[str] = None,
        idempotency_key: Optional[str] = None,
    ) -> JsonDict:
        """POST /email/campaigns/{id}/schedule.

        Omit scheduled_at to send now. A past date returns 400 VALIDATION_ERROR. If this
        refuses, read "blocked" on the campaign to see which gate stopped it.
        ``audience`` (``"current_and_new"`` or ``"new_only"``) is required for
        a tag-triggered campaign's first start and refused otherwise.

        Once GA, also returns ``403 ENTITLEMENT_REQUIRED`` if the
        organization is not entitled to email (the error's
        ``body["details"]["entitlement"]`` is ``"email"``), or
        ``409 SENDING_PAUSED`` if sending is paused for the organization or
        platform-wide (the error's ``body["details"]["scope"]`` is
        ``"organization"`` or ``"platform"``).
        """
        return self._request(
            "POST",
            f"/email/campaigns/{id}/schedule",
            body=_compact({"scheduled_at": scheduled_at, "audience": audience}),
            idempotency_key=idempotency_key,
        )

    def unschedule_email_campaign(
        self, id: str, *, idempotency_key: Optional[str] = None
    ) -> JsonDict:
        """POST /email/campaigns/{id}/unschedule.

        Once GA, also returns ``403 ENTITLEMENT_REQUIRED`` if the
        organization is not entitled to email; the error's
        ``body["details"]["entitlement"]`` is ``"email"``.
        """
        return self._request(
            "POST",
            f"/email/campaigns/{id}/unschedule",
            idempotency_key=idempotency_key,
        )

    def pause_email_campaign(self, id: str, *, idempotency_key: Optional[str] = None) -> JsonDict:
        """POST /email/campaigns/{id}/pause.

        Pauses a ``scheduled``, ``compiling`` or ``sending`` campaign with
        ``pause_reason`` ``"api"`` and ``resume_at`` null; the platform never
        resumes an ``api`` pause by itself. Messages already handed off still
        deliver. An already paused campaign returns 200 with its own
        ``pause_reason`` kept and any planned resume cancelled. Any other
        status raises a 409 ``CONFLICT``. Works even while sending is
        suspended. Takes no body; the reason is always ``api``.
        """
        return self._request(
            "POST", f"/email/campaigns/{id}/pause", idempotency_key=idempotency_key
        )

    def resume_email_campaign(
        self,
        id: str,
        resume_at: Optional[str] = None,
        *,
        idempotency_key: Optional[str] = None,
    ) -> JsonDict:
        """POST /email/campaigns/{id}/resume.

        Clears any pause reason and sends now, or, with ``resume_at`` (ISO 8601)
        more than a minute ahead, keeps the campaign paused and resumes it at
        that time (the campaign's ``resume_at`` shows the plan; a later pause
        cancels it). If the cause still holds the platform pauses it again.
        A ``resume_at`` more than a minute in the past is a 400
        ``VALIDATION_ERROR``. Raises ``409 SENDING_PAUSED`` if sending is
        suspended, ``409 EMAIL_CAMPAIGN_TEST_REQUIRED`` if content changed
        during the pause and was not tested since, ``409
        EMAIL_CAMPAIGN_APPROVAL_REQUIRED`` if that edit cleared the approval
        (approve it, then resume), and a 409 ``CONFLICT`` for
        ``draft``, ``awaiting_test``, ``awaiting_approval``, ``ready`` or
        ``completed``. An already running campaign returns 200 unchanged.
        """
        return self._request(
            "POST",
            f"/email/campaigns/{id}/resume",
            body=_compact({"resume_at": resume_at}),
            idempotency_key=idempotency_key,
        )

    def end_email_campaign(self, id: str, *, idempotency_key: Optional[str] = None) -> JsonDict:
        """POST /email/campaigns/{id}/end.

        Completes a triggered campaign; final. Raises a 409 ``CONFLICT`` unless
        it is a triggered campaign that is sending or paused.
        """
        return self._request("POST", f"/email/campaigns/{id}/end", idempotency_key=idempotency_key)

    def add_email_campaign_recipient(
        self,
        id: str,
        email: str,
        *,
        fields: Optional[JsonDict] = None,
        occurrence_id: Optional[str] = None,
        idempotency_key: Optional[str] = None,
    ) -> JsonDict:
        """POST /email/campaigns/{id}/recipients.

        Adds one recipient to a triggered campaign; same answers as
        :meth:`add_project_recipient` (422 reasons name why the address cannot
        be sent to).
        """
        return self._request(
            "POST",
            f"/email/campaigns/{id}/recipients",
            body=_compact({"email": email, "fields": fields, "occurrence_id": occurrence_id}),
            idempotency_key=idempotency_key,
        )

    def create_email_campaign_hook(
        self, id: str, *, idempotency_key: Optional[str] = None
    ) -> JsonDict:
        """POST /email/campaigns/{id}/hook.

        Mints the inbound hook URL; see :meth:`create_project_hook`.
        """
        return self._request("POST", f"/email/campaigns/{id}/hook", idempotency_key=idempotency_key)

    def get_email_campaign_stats(self, id: str) -> JsonDict:
        """GET /email/campaigns/{id}/stats.

        Cached for 60 seconds. Test and seed sends are excluded from every figure.
        """
        return self._request("GET", f"/email/campaigns/{id}/stats")

    def list_email_templates(
        self,
        *,
        organization_id: Optional[str] = None,
        limit: Optional[int] = None,
        cursor: Optional[str] = None,
        search: Optional[str] = None,
    ) -> JsonDict:
        """GET /email/templates."""
        return self._request(
            "GET",
            "/email/templates",
            query={
                "organization_id": organization_id,
                "limit": limit,
                "cursor": cursor,
                "search": search,
            },
        )

    def get_email_template(self, id: str) -> JsonDict:
        """GET /email/templates/{id}."""
        return self._request("GET", f"/email/templates/{id}")

    def create_email_template(
        self,
        name: str,
        content: JsonDict,
        *,
        description: Optional[str] = None,
        idempotency_key: Optional[str] = None,
    ) -> JsonDict:
        """POST /email/templates.

        content is {"subject": str, "html": str, "preheader": str | None,
        "text": str | None}. This endpoint only accepts HTML content; a saved
        template reports editor "html" (a template built in the dashboard's
        document editor reports "document" and is readable here as rendered
        HTML only).

        The response carries "lint" alongside the template. The save succeeds
        either way, but a campaign will not schedule while lint["errors"] is
        non-empty, so read it here rather than at send time.

        Once GA, also returns ``403 ENTITLEMENT_REQUIRED`` if the
        organization is not entitled to email; the error's
        ``body["details"]["entitlement"]`` is ``"email"``.
        """
        return self._request(
            "POST",
            "/email/templates",
            body=_compact(
                {"name": name, "content": content, "description": description}
            ),
            idempotency_key=idempotency_key,
        )

    # -- email domains, senders and campaign authoring -------------------------

    def create_email_domain(
        self,
        domain: str,
        *,
        organization_id: Optional[str] = None,
        idempotency_key: Optional[str] = None,
    ) -> JsonDict:
        """POST /email/domains

        Adds a sending domain. Free. ``dns_records`` are generated shortly after; publish them,
        then :meth:`verify_email_domain`.
        """
        return self._request(
            "POST",
            "/email/domains",
            body=_compact({"domain": domain, "organization_id": organization_id}),
            idempotency_key=idempotency_key,
        )

    def verify_email_domain(self, id: str, *, idempotency_key: Optional[str] = None) -> JsonDict:
        """POST /email/domains/{id}/verify

        Checks DNS now. Read ``status``: ``active`` means it can send.
        """
        return self._request("POST", f"/email/domains/{id}/verify", idempotency_key=idempotency_key)

    def delete_email_domain(self, id: str, *, idempotency_key: Optional[str] = None) -> JsonDict:
        """DELETE /email/domains/{id}

        Needs an API key with the `public:delete` permission (and `public:write`). 409 while it
        has senders.
        """
        return self._request("DELETE", f"/email/domains/{id}", idempotency_key=idempotency_key)

    def create_email_sender(
        self,
        email_domain_id: str,
        from_local_part: str,
        from_name: str,
        reply_to: str,
        *,
        physical_address: Optional[str] = None,
        disclaimer: Optional[str] = None,
        disclaimer_required: Optional[bool] = None,
        authorized_by_candidate: Optional[bool] = None,
        organization_id: Optional[str] = None,
        idempotency_key: Optional[str] = None,
    ) -> JsonDict:
        """POST /email/senders

        Creates a ``draft`` sender; turn it on with ``update_email_sender(id,
        status="active")``.
        """
        return self._request(
            "POST",
            "/email/senders",
            body=_compact(
                {
                    "email_domain_id": email_domain_id,
                    "from_local_part": from_local_part,
                    "from_name": from_name,
                    "reply_to": reply_to,
                    "physical_address": physical_address,
                    "disclaimer": disclaimer,
                    "disclaimer_required": disclaimer_required,
                    "authorized_by_candidate": authorized_by_candidate,
                    "organization_id": organization_id,
                }
            ),
            idempotency_key=idempotency_key,
        )

    def update_email_sender(
        self,
        id: str,
        *,
        from_name: Optional[str] = None,
        reply_to: Optional[str] = None,
        physical_address: Optional[str] = None,
        disclaimer: Optional[str] = None,
        disclaimer_required: Optional[bool] = None,
        authorized_by_candidate: Optional[bool] = None,
        status: Optional[str] = None,
        clear: Optional[Sequence[str]] = None,
        idempotency_key: Optional[str] = None,
    ) -> JsonDict:
        """PATCH /email/senders/{id}

        Send only what changes; ``status`` (``"active"`` or ``"paused"``) is sent on its own.
        ``None`` leaves a field alone; name it in ``clear`` to send null and clear it.
        """
        return self._request(
            "PATCH",
            f"/email/senders/{id}",
            body=_patch(
                {
                    "from_name": from_name,
                    "reply_to": reply_to,
                    "physical_address": physical_address,
                    "disclaimer": disclaimer,
                    "disclaimer_required": disclaimer_required,
                    "authorized_by_candidate": authorized_by_candidate,
                    "status": status,
                },
                clear,
            ),
            idempotency_key=idempotency_key,
        )

    def delete_email_sender(self, id: str, *, idempotency_key: Optional[str] = None) -> JsonDict:
        """DELETE /email/senders/{id}

        Needs an API key with the `public:delete` permission (and `public:write`). Cannot be
        restored.
        """
        return self._request("DELETE", f"/email/senders/{id}", idempotency_key=idempotency_key)

    def update_email_campaign(
        self,
        id: str,
        *,
        name: Optional[str] = None,
        sender_identity_id: Optional[str] = None,
        list_ids: Optional[Sequence[str]] = None,
        suppression_list_ids: Optional[Sequence[str]] = None,
        template_id: Optional[str] = None,
        subject: Optional[str] = None,
        preheader: Optional[str] = None,
        html: Optional[str] = None,
        source_code: Optional[str] = None,
        refcode: Optional[str] = None,
        append_utm: Optional[bool] = None,
        is_repermission: Optional[bool] = None,
        tracking_domain_id: Optional[str] = None,
        require_approval: Optional[bool] = None,
        timezone: Optional[str] = None,
        sequence_send_time: Optional[str] = None,
        skip_days: Optional[Sequence[str]] = None,
        sequence: Optional[JsonDict] = None,
        trigger: Optional[JsonDict] = None,
        tag_ids: Optional[Sequence[str]] = None,
        require_tag_ids: Optional[Sequence[str]] = None,
        suppression_tag_ids: Optional[Sequence[str]] = None,
        segment_id: Optional[str] = None,
        clear: Optional[Sequence[str]] = None,
        idempotency_key: Optional[str] = None,
    ) -> JsonDict:
        """PATCH /email/campaigns/{id}

        Send only what changes. A change to the message, sender or audience needs a new test
        send and clears an approval; read ``status`` in the answer. ``[]`` clears a list.
        ``None`` leaves a field alone; name it in ``clear`` to send null and clear it.
        """
        return self._request(
            "PATCH",
            f"/email/campaigns/{id}",
            body=_patch(
                {
                    "name": name,
                    "sender_identity_id": sender_identity_id,
                    "list_ids": _list(list_ids),
                    "suppression_list_ids": _list(suppression_list_ids),
                    "template_id": template_id,
                    "subject": subject,
                    "preheader": preheader,
                    "html": html,
                    "source_code": source_code,
                    "refcode": refcode,
                    "append_utm": append_utm,
                    "is_repermission": is_repermission,
                    "tracking_domain_id": tracking_domain_id,
                    "require_approval": require_approval,
                    "timezone": timezone,
                    "sequence_send_time": sequence_send_time,
                    "skip_days": _list(skip_days),
                    "sequence": sequence,
                    "trigger": trigger,
                    "tag_ids": _list(tag_ids),
                    "require_tag_ids": _list(require_tag_ids),
                    "suppression_tag_ids": _list(suppression_tag_ids),
                    "segment_id": segment_id,
                },
                clear,
            ),
            idempotency_key=idempotency_key,
        )

    def delete_email_campaign(self, id: str, *, idempotency_key: Optional[str] = None) -> JsonDict:
        """DELETE /email/campaigns/{id}

        Needs an API key with the `public:delete` permission (and `public:write`). 409 while
        compiling or sending.
        """
        return self._request("DELETE", f"/email/campaigns/{id}", idempotency_key=idempotency_key)

    def copy_email_campaign(self, id: str, *, idempotency_key: Optional[str] = None) -> JsonDict:
        """POST /email/campaigns/{id}/copy

        A new draft with the same content, sender and settings; the audience and schedule are
        not copied.
        """
        return self._request("POST", f"/email/campaigns/{id}/copy", idempotency_key=idempotency_key)

    def approve_email_campaign(self, id: str, *, idempotency_key: Optional[str] = None) -> JsonDict:
        """POST /email/campaigns/{id}/approve

        Approves a campaign that is ``awaiting_approval``; schedule it next. It also approves a
        ``paused`` campaign whose approval an edit cleared, once the new content is tested (409
        ``EMAIL_CAMPAIGN_TEST_REQUIRED``); that one stays paused, so resume it next.
        """
        return self._request(
            "POST",
            f"/email/campaigns/{id}/approve",
            idempotency_key=idempotency_key,
        )

    def test_email_campaign(
        self,
        id: str,
        to: Sequence[str],
        *,
        idempotency_key: Optional[str] = None,
    ) -> JsonDict:
        """POST /email/campaigns/{id}/test

        SENDS real, charged email to 1 to 5 addresses. Every campaign needs a test of its
        current content before scheduling.
        """
        return self._request(
            "POST",
            f"/email/campaigns/{id}/test",
            body=_compact({"to": _list(to)}),
            idempotency_key=idempotency_key,
        )

    def list_email_campaign_recipients(
        self,
        id: str,
        *,
        limit: Optional[int] = None,
        cursor: Optional[str] = None,
        status: Optional[str] = None,
    ) -> JsonDict:
        """GET /email/campaigns/{id}/recipients

        Each recipient and what happened, newest first. ``status`` ``"not_sent"`` lists who was
        never sent it. Keyset paginated.
        """
        return self._request(
            "GET",
            f"/email/campaigns/{id}/recipients",
            query={"limit": limit, "cursor": cursor, "status": status},
        )

    def get_email_campaign_report(self, id: str, *, sections: Optional[str] = None) -> JsonDict:
        """GET /email/campaigns/{id}/report

        Totals, plus any of ``links``, ``bounces``, ``complaints``, ``timeline`` named in the
        comma-separated ``sections``.
        """
        return self._request("GET", f"/email/campaigns/{id}/report", query={"sections": sections})

    def update_email_template(
        self,
        id: str,
        *,
        name: Optional[str] = None,
        description: Optional[str] = None,
        content: Optional[JsonDict] = None,
        clear: Optional[Sequence[str]] = None,
        idempotency_key: Optional[str] = None,
    ) -> JsonDict:
        """PATCH /email/templates/{id}

        Send only what changes; ``content`` replaces the whole stored body. ``None`` leaves a
        field alone; name it in ``clear`` to send null and clear it.
        """
        return self._request(
            "PATCH",
            f"/email/templates/{id}",
            body=_patch({"name": name, "description": description, "content": content}, clear),
            idempotency_key=idempotency_key,
        )

    def delete_email_template(self, id: str, *, idempotency_key: Optional[str] = None) -> JsonDict:
        """DELETE /email/templates/{id}

        Needs an API key with the `public:delete` permission (and `public:write`).
        """
        return self._request("DELETE", f"/email/templates/{id}", idempotency_key=idempotency_key)

    def test_email_template(
        self,
        id: str,
        to: Sequence[str],
        sender_identity_id: str,
        *,
        idempotency_key: Optional[str] = None,
    ) -> JsonDict:
        """POST /email/templates/{id}/test

        SENDS real, charged email with sample merge data to 1 to 5 addresses, from an ``active``
        sender.
        """
        return self._request(
            "POST",
            f"/email/templates/{id}/test",
            body=_compact({"to": _list(to), "sender_identity_id": sender_identity_id}),
            idempotency_key=idempotency_key,
        )

    def _request(
        self,
        method: str,
        path: str,
        *,
        query: Optional[dict[str, Optional[Union[str, int]]]] = None,
        body: Optional[JsonDict] = None,
        idempotency_key: Optional[str] = None,
        retry_server_errors: bool = True,
        anonymous: Optional[dict[str, str]] = None,
    ) -> JsonDict:
        return self._send(
            method,
            path,
            query=query,
            body=body,
            idempotency_key=idempotency_key,
            retry_server_errors=retry_server_errors,
            anonymous=anonymous,
        ).json()

    def _send(
        self,
        method: str,
        path: str,
        *,
        query: Optional[dict[str, Optional[Union[str, int]]]] = None,
        body: Optional[JsonDict] = None,
        idempotency_key: Optional[str] = None,
        accept: Optional[str] = None,
        retry_server_errors: bool = True,
        anonymous: Optional[dict[str, str]] = None,
    ) -> httpx.Response:
        """Send with retries; return the successful response or raise PoliticalCommsError.

        ``retry_server_errors`` is False for the calls that reach a registry, a carrier,
        Campaign Verify or a card: the first 5xx says what to do next, a later answer can
        hide it, and a repeated PIN request messages the contact again. ``anonymous`` holds the
        headers of a sign-up call, which has no API key.
        """
        params = {k: v for k, v in (query or {}).items() if v is not None}
        if anonymous is None and self._api_key is None:
            raise ValueError("This client has no API key, so it can only start and read sign-ups.")
        headers = dict(anonymous) if anonymous is not None else {"X-API-Key": self._api_key}
        # The sign-up limits are hourly and daily: waiting one out would hang the caller.
        max_retries = 0 if anonymous is not None and method == "POST" else self._max_retries
        if accept is not None:
            headers["Accept"] = accept
        content: Optional[bytes] = None
        if body is not None:
            headers["Content-Type"] = "application/json"
            content = json.dumps(body).encode("utf-8")
        if anonymous is None and path not in UNKEYED_POSTS and method in ("POST", "PATCH"):
            # Generated once so retries replay the same key and the API can
            # deduplicate the write.
            headers["Idempotency-Key"] = idempotency_key or str(uuid.uuid4())
        elif method == "DELETE" and idempotency_key is not None:
            # DELETEs accept an optional Idempotency-Key but never auto-generate one.
            headers["Idempotency-Key"] = idempotency_key

        attempt = 0
        while True:
            try:
                response = self._http.request(method, path, params=params, headers=headers, content=content)
            except httpx.HTTPError as cause:
                raise PoliticalCommsError(
                    f"Network request failed: {cause}", "NETWORK_ERROR", 0
                ) from cause

            self._capture_rate_limit(response)

            if response.is_success:
                return response

            try:
                parsed: Any = response.json()
            except ValueError:
                parsed = None

            if attempt < max_retries:
                if response.status_code == 429:
                    time.sleep(self._rate_limit_delay(response, attempt))
                    attempt += 1
                    continue
                if retry_server_errors and response.status_code in RETRYABLE_STATUS:
                    time.sleep(_backoff_delay(attempt))
                    attempt += 1
                    continue

            message = None
            code = None
            if isinstance(parsed, dict):
                if isinstance(parsed.get("error"), str) and parsed["error"]:
                    message = parsed["error"]
                if isinstance(parsed.get("code"), str) and parsed["code"]:
                    code = parsed["code"]
            raise PoliticalCommsError(
                message or f"Request failed with status {response.status_code}",
                code or f"HTTP_{response.status_code}",
                response.status_code,
                parsed if parsed is not None else response.text,
            )

    def _capture_rate_limit(self, response: httpx.Response) -> None:
        limit = response.headers.get("X-RateLimit-Limit")
        if limit is None:
            return
        try:
            self.last_rate_limit = RateLimitState(
                limit=int(limit),
                remaining=int(response.headers.get("X-RateLimit-Remaining", "0")),
                reset=int(response.headers.get("X-RateLimit-Reset", "0")),
            )
        except ValueError:
            pass

    def _rate_limit_delay(self, response: httpx.Response, attempt: int) -> float:
        """For 429s: Retry-After (relative seconds, immune to clock skew) wins,
        then the X-RateLimit-Reset timestamp, then exponential backoff."""
        retry_after = response.headers.get("Retry-After")
        if retry_after is not None:
            try:
                seconds = float(retry_after)
                if seconds > 0:
                    return seconds
            except ValueError:
                pass
        reset = response.headers.get("X-RateLimit-Reset")
        if reset is not None:
            try:
                wait = int(reset) - time.time()
                if wait > 0:
                    return wait
                return BACKOFF_BASE_SECONDS
            except ValueError:
                pass
        return _backoff_delay(attempt)

def _refuse(args: JsonDict, why: str) -> None:
    """The API refuses each of these with a 400 (strict body); naming them here says which to drop."""
    sent = [key for key, value in args.items() if value is not None]
    if sent:
        raise ValueError(f"{why}: remove {', '.join(sent)}")


def _walk(fetch: Callable[[str], JsonDict]) -> Iterator[JsonDict]:
    """Yield every item of a paged list, following ``next_cursor`` from ``"start"``."""
    cursor: Optional[str] = "start"
    while cursor:
        page = fetch(cursor)["data"]
        yield from page["data"]
        cursor = page["next_cursor"] if page["has_more"] else None


def _patch(fields: JsonDict, clear: Optional[Sequence[str]]) -> JsonDict:
    """A PATCH body: omitted fields are dropped, and each name in ``clear`` is sent as null."""
    body = _compact(fields)
    for name in clear or ():
        if name not in fields:
            raise ValueError(f"Unknown field in clear: {name}")
        if name in body:
            raise ValueError(f"Pass {name} or clear it, not both")
        body[name] = None
    return body


def _compact(mapping: JsonDict) -> JsonDict:
    return {k: v for k, v in mapping.items() if v is not None}


def _list(values: Optional[Sequence[Any]]) -> Optional[list[Any]]:
    """A list for the JSON body; ``None`` stays omitted, while ``[]`` is sent so it can clear a field."""
    return None if values is None else list(values)


def _tag_contacts(identifiers: Optional[Sequence[str]], contact_list_id: Optional[str]) -> JsonDict:
    # The API takes exactly one source; refusing a mix here names the arguments.
    if (identifiers is None) == (contact_list_id is None):
        raise ValueError("Pass exactly one of identifiers and contact_list_id")
    if contact_list_id is not None:
        return {"contact_list_id": contact_list_id}
    return {"identifiers": list(identifiers or [])}


def _tag_by_name(
    name: str,
    organization_id: Optional[str],
    identifiers: Optional[Sequence[str]],
    contact_list_id: Optional[str],
) -> JsonDict:
    return _compact({"name": name, "organization_id": organization_id, **_tag_contacts(identifiers, contact_list_id)})
