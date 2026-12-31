"""One request-shape case per method: verb, path, query, body."""

import json

import httpx
import pytest

from political_comms import PoliticalCommsClient, PoliticalCommsError


def make_client(handler):
    return PoliticalCommsClient(api_key="pc_live_test", transport=httpx.MockTransport(handler))


def capture(call, payload=None):
    seen = {}
    payload = payload or {"success": True, "data": {"id": "x"}}

    def handler(request):
        seen["method"] = request.method
        seen["path"] = request.url.path.removeprefix("/v1")
        seen["query"] = dict(request.url.params)
        seen["body"] = json.loads(request.content) if request.content else None
        seen["idem"] = request.headers.get("Idempotency-Key")
        return httpx.Response(200, json=payload)

    seen["result"] = call(make_client(handler))
    return seen


# (method name, positional args, keyword args, verb, path, query, body)
CASES = [
    ("create_organization", ("Acme", "Ann", "Lee", "a@example.com"), {"organization_id": "o1"},
     "POST", "/organizations", {},
     {"name": "Acme", "contact_first_name": "Ann", "contact_last_name": "Lee",
      "contact_email": "a@example.com", "organization_id": "o1"}),
    ("get_organization", ("o1",), {}, "GET", "/organizations/o1", {}, None),
    ("update_organization", ("o1",), {"branding": {"font": None}, "clear": ["phone"]},
     "PATCH", "/organizations/o1", {}, {"branding": {"font": None}, "phone": None}),
    ("get_brand", ("b1",), {}, "GET", "/brands/b1", {}, None),
    ("create_brand", ("Acme PAC",), {"test_numbers": [{"phone": "+12025550101"}]},
     "POST", "/brands", {},
     {"company_name": "Acme PAC", "test_numbers": [{"phone": "+12025550101"}]}),
    ("update_brand", ("b1",), {"website": "https://example.com"},
     "PATCH", "/brands/b1", {}, {"website": "https://example.com"}),
    ("delete_brand", ("b1",), {}, "DELETE", "/brands/b1", {}, None),
    ("submit_brand", ("b1",), {}, "POST", "/brands/b1/submit", {}, None),
    ("vet_brand", ("b1", "existing"), {"campaign_verify_token": "tok"},
     "POST", "/brands/b1/vet", {}, {"type": "existing", "campaign_verify_token": "tok"}),
    ("get_campaign", ("c1",), {}, "GET", "/campaigns/c1", {}, None),
    ("create_campaign", ("b1", "Updates", "POLITICAL"), {"embedded_link": False},
     "POST", "/campaigns", {},
     {"brand_id": "b1", "name": "Updates", "use_case": "POLITICAL", "embedded_link": False}),
    ("update_campaign", ("c1",), {"optout_keywords": [], "clear": ["notes"]},
     "PATCH", "/campaigns/c1", {}, {"optout_keywords": [], "notes": None}),
    ("delete_campaign", ("c1",), {}, "DELETE", "/campaigns/c1", {}, None),
    ("submit_campaign", ("c1",), {"appeal_reason": "why"},
     "POST", "/campaigns/c1/submit", {}, {"appeal_reason": "why"}),
    ("deactivate_campaign", ("c1",), {}, "POST", "/campaigns/c1/deactivate", {}, None),
    ("list_campaign_verify_requests", (), {"status": "DRAFT", "limit": 5},
     "GET", "/campaign-verify-requests", {"status": "DRAFT", "limit": "5"}, None),
    ("get_campaign_verify_request", ("v1",), {}, "GET", "/campaign-verify-requests/v1", {}, None),
    ("create_campaign_verify_request", (), {"token": "tok", "brand_id": "b1"},
     "POST", "/campaign-verify-requests", {}, {"token": "tok", "brand_id": "b1"}),
    ("update_campaign_verify_request", ("v1",), {"campaign_locale": "federal", "clear": ["locality"]},
     "PATCH", "/campaign-verify-requests/v1", {}, {"campaign_locale": "federal", "locality": None}),
    ("delete_campaign_verify_request", ("v1",), {},
     "DELETE", "/campaign-verify-requests/v1", {}, None),
    ("submit_campaign_verify_request", ("v1",), {},
     "POST", "/campaign-verify-requests/v1/submit", {}, None),
    ("renew_campaign_verify_request", ("v1",), {},
     "POST", "/campaign-verify-requests/v1/renew", {}, None),
    ("verify_campaign_verify_request_pin", ("v1", "123456"), {},
     "POST", "/campaign-verify-requests/v1/verify-pin", {}, {"pin": "123456"}),
    ("resend_campaign_verify_request_pin", ("v1",), {},
     "POST", "/campaign-verify-requests/v1/resend-pin", {}, None),
    ("create_toll_free_verification", ("Line",), {"phone_number_ids": ("p1",)},
     "POST", "/toll-free-verifications", {}, {"name": "Line", "phone_number_ids": ["p1"]}),
    ("update_toll_free_verification", ("t1",), {"name": "New", "clear": ["notes"]},
     "PATCH", "/toll-free-verifications/t1", {}, {"name": "New", "notes": None}),
    ("delete_toll_free_verification", ("t1",), {},
     "DELETE", "/toll-free-verifications/t1", {}, None),
    ("submit_toll_free_verification", ("t1",), {},
     "POST", "/toll-free-verifications/t1/submit", {}, None),
    ("create_upload", ("a.csv", "text/csv", 10), {},
     "POST", "/uploads", {},
     {"filename": "a.csv", "content_type": "text/csv", "size_bytes": 10, "purpose": "contact_file"}),
    ("list_contact_list_members", ("l1",), {"channel": "email", "cursor": "c"},
     "GET", "/contact-lists/l1/members", {"channel": "email", "cursor": "c"}, None),
    ("list_people", (), {"phone": "+12025550123"},
     "GET", "/people", {"phone": "+12025550123"}, None),
    ("list_person_timeline", ("p1",), {"limit": 2},
     "GET", "/people/p1/timeline", {"limit": "2"}, None),
    ("list_segments", (), {"channel": "text"}, "GET", "/segments", {"channel": "text"}, None),
    ("get_segment", ("s1",), {}, "GET", "/segments/s1", {}, None),
    ("create_segment", ("email", "Donors", {"rules": []}), {"auto_refresh": False},
     "POST", "/segments", {},
     {"channel": "email", "rules": {"rules": []}, "name": "Donors", "auto_refresh": False}),
    ("preview_segment", ("text", {"operations": []}), {"brand_id": "b1"},
     "POST", "/segments/preview", {},
     {"channel": "text", "rules": {"operations": []}, "brand_id": "b1"}),
    ("update_segment", ("s1",), {"name": "New"}, "PATCH", "/segments/s1", {}, {"name": "New"}),
    ("delete_segment", ("s1",), {}, "DELETE", "/segments/s1", {}, None),
    ("estimate_project", (), {"message_text": "Hi", "contact_list_ids": ["l1"]},
     "POST", "/projects/estimate", {}, {"message_text": "Hi", "contact_list_ids": ["l1"]}),
    ("approve_project", ("pr1",), {}, "POST", "/projects/pr1/approve", {}, None),
    ("reject_project", ("pr1",), {"reason": "typo"},
     "POST", "/projects/pr1/reject", {}, {"reason": "typo"}),
    ("delete_project", ("pr1",), {}, "DELETE", "/projects/pr1", {}, None),
    ("update_conversation", ("cv1",), {"add_tags": ["a"], "read": True},
     "PATCH", "/conversations/cv1", {}, {"add_tags": ["a"], "read": True}),
    ("update_conversation", ("cv1",), {"status": "inactive"},
     "PATCH", "/conversations/cv1", {}, {"status": "inactive"}),
    ("reply_to_conversation", ("cv1", "Hi"), {"check_only": True},
     "POST", "/conversations/cv1/messages", {}, {"text": "Hi", "check_only": True}),
    ("list_conversations", (), {"organization_id": "o1"},
     "GET", "/conversations", {"organization_id": "o1"}, None),
    ("list_campaigns", (), {"ended": True}, "GET", "/campaigns", {"ended": "true"}, None),
    ("list_campaigns_page", (), {"ended": True},
     "GET", "/campaigns", {"ended": "true", "cursor": "start"}, None),
    ("get_webhook_endpoint", ("we1",), {"deliveries": "failed"},
     "GET", "/webhook-endpoints/we1", {"deliveries": "failed"}, None),
    ("list_email_suppressions", (), {"organization_id": "o1"},
     "GET", "/email/suppressions", {"organization_id": "o1"}, None),
    ("list_text_templates", (), {"type": "survey", "search": "gotv"},
     "GET", "/text-templates", {"type": "survey", "search": "gotv"}, None),
    ("get_text_template", ("tt1",), {}, "GET", "/text-templates/tt1", {}, None),
    ("create_text_template", ("broadcast", "GOTV", {"message_text": "Vote"}), {},
     "POST", "/text-templates", {},
     {"type": "broadcast", "name": "GOTV", "content": {"message_text": "Vote"}}),
    ("update_text_template", ("tt1",), {"clear": ["description"]},
     "PATCH", "/text-templates/tt1", {}, {"description": None}),
    ("delete_text_template", ("tt1",), {}, "DELETE", "/text-templates/tt1", {}, None),
    ("list_prices", (), {"organization_id": "o1"},
     "GET", "/prices", {"organization_id": "o1"}, None),
    ("list_exports", (), {"type": "ledger"}, "GET", "/exports", {"type": "ledger"}, None),
    ("get_export", ("e1",), {}, "GET", "/exports/e1", {}, None),
    ("create_export", ("ledger",), {"from_date": "2026-01-01", "to_date": "2026-01-31"},
     "POST", "/exports", {}, {"type": "ledger", "from": "2026-01-01", "to": "2026-01-31"}),
    ("create_webhook_endpoint", ("Hook", "https://example.com/h"),
     {"event_types": ["brand.status_changed"]},
     "POST", "/webhook-endpoints", {},
     {"name": "Hook", "url": "https://example.com/h", "event_types": ["brand.status_changed"]}),
    ("update_webhook_endpoint", ("w1",), {"event_types": ["export.status_changed"]},
     "PATCH", "/webhook-endpoints/w1", {}, {"event_types": ["export.status_changed"]}),
    ("update_webhook_endpoint", ("w1",), {"enabled": False},
     "PATCH", "/webhook-endpoints/w1", {}, {"enabled": False}),
    ("delete_webhook_endpoint", ("w1",), {}, "DELETE", "/webhook-endpoints/w1", {}, None),
    ("rotate_webhook_endpoint_secret", ("w1",), {},
     "POST", "/webhook-endpoints/w1/rotate-secret", {}, None),
    ("test_webhook_endpoint", ("w1",), {}, "POST", "/webhook-endpoints/w1/test", {}, None),
    ("create_email_domain", ("example.org",), {},
     "POST", "/email/domains", {}, {"domain": "example.org"}),
    ("verify_email_domain", ("d1",), {}, "POST", "/email/domains/d1/verify", {}, None),
    ("delete_email_domain", ("d1",), {}, "DELETE", "/email/domains/d1", {}, None),
    ("create_email_sender", ("d1", "news", "News", "r@example.org"), {},
     "POST", "/email/senders", {},
     {"email_domain_id": "d1", "from_local_part": "news", "from_name": "News",
      "reply_to": "r@example.org"}),
    ("update_email_sender", ("es1",), {"status": "active"},
     "PATCH", "/email/senders/es1", {}, {"status": "active"}),
    ("delete_email_sender", ("es1",), {}, "DELETE", "/email/senders/es1", {}, None),
    ("update_email_campaign", ("ec1",), {"list_ids": [], "clear": ["segment_id"]},
     "PATCH", "/email/campaigns/ec1", {}, {"list_ids": [], "segment_id": None}),
    ("delete_email_campaign", ("ec1",), {}, "DELETE", "/email/campaigns/ec1", {}, None),
    ("copy_email_campaign", ("ec1",), {}, "POST", "/email/campaigns/ec1/copy", {}, None),
    ("approve_email_campaign", ("ec1",), {}, "POST", "/email/campaigns/ec1/approve", {}, None),
    ("test_email_campaign", ("ec1", ["a@example.com"]), {},
     "POST", "/email/campaigns/ec1/test", {}, {"to": ["a@example.com"]}),
    ("list_email_campaign_recipients", ("ec1",), {"status": "not_sent"},
     "GET", "/email/campaigns/ec1/recipients", {"status": "not_sent"}, None),
    ("get_email_campaign_report", ("ec1",), {"sections": "links,timeline"},
     "GET", "/email/campaigns/ec1/report", {"sections": "links,timeline"}, None),
    ("update_email_template", ("et1",), {"name": "New", "clear": ["description"]},
     "PATCH", "/email/templates/et1", {}, {"name": "New", "description": None}),
    ("delete_email_template", ("et1",), {}, "DELETE", "/email/templates/et1", {}, None),
    ("test_email_template", ("et1", ["a@example.com"], "es1"), {},
     "POST", "/email/templates/et1/test", {},
     {"to": ["a@example.com"], "sender_identity_id": "es1"}),
    # Parameters added to operations already wrapped.
    ("list_webhook_endpoints", (), {"organization_id": "o1"},
     "GET", "/webhook-endpoints", {"organization_id": "o1"}, None),
    ("list_email_domains", (), {"organization_id": "o1"},
     "GET", "/email/domains", {"organization_id": "o1"}, None),
    ("list_email_senders", (), {"organization_id": "o1"},
     "GET", "/email/senders", {"organization_id": "o1"}, None),
    ("list_email_campaigns", (), {"organization_id": "o1"},
     "GET", "/email/campaigns", {"organization_id": "o1"}, None),
    ("list_email_templates", (), {"organization_id": "o1"},
     "GET", "/email/templates", {"organization_id": "o1"}, None),
    ("list_conversations", (),
     {"reply_reaction": "yes", "reply_issue": "economy", "reply_leaning": "support"},
     "GET", "/conversations",
     {"reply_reaction": "yes", "reply_issue": "economy", "reply_leaning": "support"}, None),
    ("import_contact_list", (None, "Donors"),
     {"upload_id": "u1", "field_mapping": [{"a": "b"}]},
     "POST", "/contact-lists/import", {},
     {"list_name": "Donors", "upload_id": "u1", "field_mapping": [{"a": "b"}]}),
    ("create_email_campaign", ("N", "es1"), {"segment_id": "s1"},
     "POST", "/email/campaigns", {},
     {"name": "N", "sender_identity_id": "es1", "segment_id": "s1"}),
    ("list_available_phone_numbers", (), {"type": "local", "area_code": "512", "limit": 5},
     "GET", "/phone-numbers/available", {"type": "local", "area_code": "512", "limit": "5"}, None),
    ("create_phone_number", (("+15125550123",),), {"campaign_id": "c1"},
     "POST", "/phone-numbers", {}, {"numbers": ["+15125550123"], "campaign_id": "c1"}),
    ("get_phone_number", ("p1",), {}, "GET", "/phone-numbers/p1", {}, None),
    ("update_phone_number", ("p1",), {"shares": [], "clear": ["description"]},
     "PATCH", "/phone-numbers/p1", {}, {"shares": [], "description": None}),
    ("update_phone_number", ("p1",),
     {"optout_reply_prefix": "Bye.", "optout_keywords": ["ENOUGH"], "optin_reply_prefix": "Hi.",
      "optin_reply_suffix": "Back.", "optin_keywords": [], "clear": ["optout_reply_suffix"]},
     "PATCH", "/phone-numbers/p1", {},
     {"optout_reply_prefix": "Bye.", "optout_keywords": ["ENOUGH"], "optin_reply_prefix": "Hi.",
      "optin_reply_suffix": "Back.", "optin_keywords": [], "optout_reply_suffix": None}),
    ("delete_phone_number", ("p1",), {}, "DELETE", "/phone-numbers/p1", {}, None),
    ("get_balance", (), {"organization_id": "o1"},
     "GET", "/balance", {"organization_id": "o1"}, None),
    ("update_balance", (), {"enabled": False},
     "PATCH", "/balance", {}, {"auto_recharge": {"enabled": False}}),
    ("add_funds", (50,), {"idempotency_key": "funds-key-000000001"},
     "POST", "/balance/add-funds", {}, {"amount": 50}),
    ("list_ledger_entries", (), {"type": "usage", "from_date": "2026-12-01", "to_date": "2026-12-02"},
     "GET", "/ledger", {"type": "usage", "from": "2026-12-01", "to": "2026-12-02"}, None),
    ("list_invoices", (), {"limit": 3}, "GET", "/invoices", {"limit": "3"}, None),
    ("list_opt_outs", (), {"phone": "+12025550143", "brand_id": "b1"},
     "GET", "/opt-outs", {"phone": "+12025550143", "brand_id": "b1"}, None),
    ("create_opt_out", (), {"conversation_id": "cv1"},
     "POST", "/opt-outs", {}, {"conversation_id": "cv1"}),
    ("delete_opt_out", ("x1",), {}, "DELETE", "/opt-outs/x1", {}, None),
    ("list_opt_out_groups", (), {"cursor": "n1"}, "GET", "/opt-out-groups", {"cursor": "n1"}, None),
    ("create_opt_out_group", ("Committee",), {}, "POST", "/opt-out-groups", {}, {"name": "Committee"}),
    ("update_opt_out_group", ("g1",), {"members": []},
     "PATCH", "/opt-out-groups/g1", {}, {"members": []}),
    ("delete_opt_out_group", ("g1",), {}, "DELETE", "/opt-out-groups/g1", {}, None),
    ("list_domains", (), {"purpose": "link"}, "GET", "/domains", {"purpose": "link"}, None),
    ("create_domain", ("go.example.org",), {"purpose": "link"},
     "POST", "/domains", {}, {"domain": "go.example.org", "purpose": "link"}),
    ("create_domain", ("example.org",),
     {"purchase": True, "uses": {"link": "go"}, "expected_total": "14.00",
      "idempotency_key": "domain-key-00000001"},
     "POST", "/domains", {},
     {"domain": "example.org", "purchase": True, "uses": {"link": "go"}, "expected_total": "14.00"}),
    ("get_domain", ("d1",), {}, "GET", "/domains/d1", {}, None),
    ("delete_domain", ("d1",), {"replacement_id": "d2"},
     "DELETE", "/domains/d1", {"replacement_id": "d2"}, None),
    ("verify_domain", ("d1",), {}, "POST", "/domains/d1/verify", {}, None),
    ("create_generation", ("email_template",),
     {"brief": "Invite supporters", "brand_colors": {"primary": "#1D4ED8"}, "source_html": "<p>x</p>",
      "idempotency_key": "email-2026-0001"},
     "POST", "/generations", {},
     {"kind": "email_template", "brief": "Invite supporters",
      "brand_colors": {"primary": "#1D4ED8"}, "source_html": "<p>x</p>"}),
]


@pytest.mark.parametrize("case", CASES, ids=[c[0] for c in CASES])
def test_request_shape(case):
    name, args, kwargs, verb, path, query, body = case
    seen = capture(lambda client: getattr(client, name)(*args, **kwargs))
    assert (seen["method"], seen["path"], seen["query"], seen["body"]) == (verb, path, query, body)
    assert seen["result"] == {"success": True, "data": {"id": "x"}}
    # POST and PATCH always carry a key; a DELETE only when the caller supplies one.
    assert (seen["idem"] is not None) == (verb in ("POST", "PATCH"))


@pytest.mark.parametrize(
    "call",
    [
        lambda c: c.submit_brand("b1", idempotency_key="key-1234567890123456"),
        lambda c: c.submit_campaign("c1", idempotency_key="key-1234567890123456"),
        lambda c: c.test_email_campaign("e1", ["a@example.com"], idempotency_key="key-1234567890123456"),
        lambda c: c.delete_project("p1", idempotency_key="key-1234567890123456"),
    ],
)
def test_caller_idempotency_key_is_sent(call):
    assert capture(call)["idem"] == "key-1234567890123456"


def test_clear_refuses_a_conflict_and_an_unknown_name():
    client = make_client(lambda request: httpx.Response(500))
    with pytest.raises(ValueError, match="not both"):
        client.update_organization("o1", phone="+12025550123", clear=["phone"])
    with pytest.raises(ValueError, match="Unknown field"):
        client.update_organization("o1", clear=["nope"])


# (list name, filters)
PAGED = [
    ("organizations", "/organizations", {}),
    ("brands", "/brands", {"organization_id": "o1"}),
    ("campaigns", "/campaigns", {"organization_id": "o1", "brand_id": "b1"}),
    ("tracking_domains", "/tracking-domains", {"organization_id": "o1"}),
    ("phone_numbers", "/phone-numbers",
     {"organization_id": "o1", "brand_id": "b1", "campaign_id": "c1", "channel": "10dlc",
      "owner_type": "brand"}),
    ("toll_free_verifications", "/toll-free-verifications",
     {"organization_id": "o1", "status": "Verified"}),
    ("contact_lists", "/contact-lists",
     {"organization_id": "o1", "brand_id": "b1", "channel": "all"}),
    ("tags", "/tags", {"organization_id": "o1"}),
    ("media", "/media", {"organization_id": "o1", "brand_id": "b1"}),
    ("projects", "/projects",
     {"organization_id": "o1", "brand_id": "b1", "campaign_id": "c1", "type": "survey"}),
]


def page(items, next_cursor):
    return {"success": True,
            "data": {"data": items, "has_more": next_cursor is not None, "next_cursor": next_cursor}}


@pytest.mark.parametrize("name,path,filters", PAGED, ids=[p[0] for p in PAGED])
def test_page_method_starts_at_start(name, path, filters):
    seen = capture(lambda c: getattr(c, f"list_{name}_page")(**filters), page([1], None))
    assert (seen["method"], seen["path"], seen["query"]) == ("GET", path, {**filters, "cursor": "start"})
    assert seen["result"]["data"]["data"] == [1]


@pytest.mark.parametrize("name,path,filters", PAGED, ids=[p[0] for p in PAGED])
def test_iterator_walks_every_page(name, path, filters):
    queries = []

    def handler(request):
        queries.append(dict(request.url.params))
        first = request.url.params["cursor"] == "start"
        return httpx.Response(200, json=page([1, 2], "n1") if first else page([3], None))

    items = list(getattr(make_client(handler), f"iter_{name}")(limit=2, **filters))
    assert items == [1, 2, 3]
    assert queries == [{**filters, "limit": "2", "cursor": c} for c in ("start", "n1")]


def test_signups_send_no_api_key():
    seen = []

    def handler(request):
        seen.append(request)
        return httpx.Response(202, json={"success": True, "data": {}})

    client = PoliticalCommsClient(keyless=True, transport=httpx.MockTransport(handler))
    client.start_signup("dana@example.org", "Example", "Dana", "Reyes")
    client.get_signup("s1", "shh")
    assert [(r.method, r.url.path) for r in seen] == [("POST", "/v1/signups"), ("GET", "/v1/signups/s1")]
    assert all("X-API-Key" not in r.headers and "Idempotency-Key" not in r.headers for r in seen)
    assert seen[1].headers["Authorization"] == "Bearer shh"
    client.start_signup("dana@example.org", "Example", "Dana", "Reyes", secret="shh")
    assert seen[2].headers["Authorization"] == "Bearer shh"
    assert b"shh" not in seen[2].content
    with pytest.raises(ValueError, match="no API key"):
        client.list_organizations()


def test_a_sign_up_limit_is_not_waited_out():
    seen = []

    def handler(request):
        seen.append(request)
        return httpx.Response(429, json={"error": "slow down", "code": "RATE_LIMIT_EXCEEDED"})

    client = PoliticalCommsClient(keyless=True, transport=httpx.MockTransport(handler))
    with pytest.raises(PoliticalCommsError):
        client.start_signup("dana@example.org", "Example", "Dana", "Reyes")
    assert len(seen) == 1


def test_create_card_link_sends_no_body():
    seen = capture(lambda client: client.create_card_link())
    assert (seen["method"], seen["path"], seen["body"], seen["idem"]) == ("POST", "/balance/card-link", None, None)
