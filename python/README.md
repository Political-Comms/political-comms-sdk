# political-comms

Python SDK for the [Political Comms](https://politicalcomms.com/) REST API. Direct-to-carrier political texting for campaigns, PACs, advocacy organizations, fundraisers, and elected officials.

Synchronous client built on httpx. Python 3.10 or later.

The full API reference lives at [docs.politicalcomms.com](https://docs.politicalcomms.com/api-reference/introduction) and the OpenAPI 3.1 specification at [politicalcomms.com/openapi.json](https://politicalcomms.com/openapi.json).

## Install

```bash
pip install political-comms
```

## Authentication

Requests authenticate with an API key in the `X-API-Key` header. Keys are created in the dashboard under Admin > Settings > API and webhooks and are prefixed `pc_live_`.

Set the key in the environment:

```bash
export POLITICAL_COMMS_API_KEY=pc_live_...
```

```python
from political_comms import PoliticalCommsClient

client = PoliticalCommsClient()
```

Or pass it to the constructor:

```python
client = PoliticalCommsClient(api_key="pc_live_...")
```

### No account yet

An agent can open one for a person. No key is needed, and nothing works until that person confirms by email.

```python
signups = PoliticalCommsClient(keyless=True)
started = signups.start_signup("dana@example.org", "Example Committee", "Dana", "Reyes")["data"]
# Lost the email? Call start_signup again, passing secret=started["secret"].
# Show the person started["user_code"]: the page the email opens asks for it.
# Store started["id"] and started["secret"]. Then check about once a minute:
signup = signups.get_signup(started["id"], started["secret"])["data"]
# The first "ready" answer holds signup["api_key"], one time only, for 7 days after they confirm.
```

A 503 `AGENT_SIGNUP_DISABLED` means sign-ups through the API are turned off.

## Quickstart

Verify the credential, then run the standard send workflow: create a project, send yourself a test, and schedule it.

```python
from political_comms import PoliticalCommsClient

client = PoliticalCommsClient()

# 1. Verify the credential.
orgs = client.list_organizations()
print([org.get("display_name") for org in orgs["data"]])

# 2. Create a project.
created = client.create_project(
    organization_id="org_...",
    name="GOTV reminder",
    protocol="sms",
    message_text="Polls are open until 8pm. Find your polling place: {link}",
    phone_number_ids=["pn_..."],
    contact_list_ids=["cl_..."],
    brand_id="brand_...",
    campaign_id="camp_...",
)
project_id = created["data"]["id"]

# 3. Send a test to yourself.
client.test_project(project_id, [{"phone": "+15555550100"}])

# 4. Schedule the send.
client.schedule_project(project_id, "2026-11-03T09:00:00", "America/New_York")
# Optional: skip the reduced rate past the brand's daily T-Mobile carrier limit
# and send T-Mobile recipients at full speed. A carrier rejection still pauses
# the project, and rejected messages are still billed.
# client.schedule_project(
#     project_id, "2026-11-03T09:00:00", "America/New_York", daily_cap_bypass=True
# )
```

A test does not send to or charge for a number that has opted out: the response lists it in `opted_out`, and a 409 `CONTACT_OPTED_OUT` means every number in the request has opted out. Messages that could not be queued, or that the balance does not cover, are not charged and are listed in `not_queued` with a `reason`.

A test, or any send, can also target a test phone number such as `+12025550101` (any number ending 555-0100 through 555-0199) to get a fixed delivered or failed outcome without texting a real phone. See [Test phone numbers](https://docs.politicalcomms.com/api-reference/testing).

One method exists per API operation, in snake_case: `list_organizations`, `get_hierarchy`, `list_brands`, `list_campaigns`, `get_campaign_throughput`, `list_tracking_domains`, `list_phone_numbers`, `list_webhook_endpoints`, `get_webhook_endpoint`, `list_toll_free_verifications`, `get_toll_free_verification`, `list_contact_lists`, `get_contact_list`, `import_contact_list`, `analyze_contact_list`, `download_contact_list`, `delete_contact_list`, `list_tags`, `create_tag`, `rename_tag`, `delete_tag`, `add_tag_contacts`, `remove_tag_contacts`, `tag_contacts`, `untag_contacts`, `list_media`, `import_media`, `create_contact_card`, `create_calendar_invite`, `get_media`, `delete_media`, `list_projects`, `create_project`, `get_all_project_stats`, `get_project`, `update_project`, `get_project_stats`, `get_project_survey_results`, `get_project_throughput`, `get_project_send_check`, `list_project_recipients`, `test_project`, `schedule_project`, `unschedule_project`, `pause_project`, `start_project`, `end_project`, `add_project_recipient`, `create_project_hook`, `copy_project`, `list_conversations`, `get_conversation`, `list_conversation_messages`, `reply_to_conversation`, `get_message_stats`, `get_ledger_usage`, `get_ledger_usage_by_initiator`, `list_drafts`, `get_draft`, `submit_draft`, `approve_draft`, `reject_draft`, `create_generation`, `get_project_report`.

Also: `create_organization`, `get_organization`, `update_organization`, `get_brand`, `create_brand`, `update_brand`, `delete_brand`, `submit_brand`, `vet_brand`, `get_campaign`, `create_campaign`, `update_campaign`, `delete_campaign`, `submit_campaign`, `deactivate_campaign`, `list_campaign_verify_requests`, `get_campaign_verify_request`, `create_campaign_verify_request`, `update_campaign_verify_request`, `delete_campaign_verify_request`, `submit_campaign_verify_request`, `renew_campaign_verify_request`, `verify_campaign_verify_request_pin`, `resend_campaign_verify_request_pin`, `create_toll_free_verification`, `update_toll_free_verification`, `delete_toll_free_verification`, `submit_toll_free_verification`, `create_upload`, `list_contact_list_members`, `list_people`, `list_person_timeline`, `list_segments`, `get_segment`, `create_segment`, `preview_segment`, `update_segment`, `delete_segment`, `estimate_project`, `approve_project`, `reject_project`, `delete_project`, `update_conversation`, `list_text_templates`, `get_text_template`, `create_text_template`, `update_text_template`, `delete_text_template`, `list_prices`, `list_exports`, `get_export`, `create_export`, `create_webhook_endpoint`, `update_webhook_endpoint`, `delete_webhook_endpoint`, `rotate_webhook_endpoint_secret`, `test_webhook_endpoint`. The email methods are under [Email](#email).

## Paging the longer lists

`list_organizations`, `list_brands`, `list_campaigns`, `list_tracking_domains`,
`list_phone_numbers`, `list_toll_free_verifications`, `list_contact_lists`, `list_tags`,
`list_media` and `list_projects` return the whole list. Each also has a `_page` method
(keyset paginated, `cursor="start"` for the first page) and an `iter_` method that walks
every page.

```python
page = client.list_brands_page(limit=50)["data"]  # {"data", "has_more", "next_cursor"}
for project in client.iter_projects(type="broadcast"):
    print(project["name"])
```

## Changing and clearing fields

Update methods send only the arguments you pass. To clear a field that can be empty, name it
in `clear`:

```python
client.update_organization("org_123", website="https://example.org", clear=["street2"])
```

## Spending and sending

`submit_brand`, `vet_brand` (`external`), `submit_campaign` and `submit_campaign_verify_request`
charge a fee from the organization's balance. `test_email_campaign` and `test_email_template`
send real, charged email. Each takes an optional `idempotency_key`.

Every method returns the parsed JSON response, a dict of the form `{"success": True, "data": ...}`.

## Numbers, balance, opt-outs and domains

```python
available = client.list_available_phone_numbers(type="local", area_code="512")
client.create_phone_number(["+15125550123"], campaign_id="camp_123", idempotency_key="order-2026-12-28-a")
# Also: get_phone_number, update_phone_number, delete_phone_number.

client.get_balance()
client.update_balance(enabled=True, threshold=100, target=500)
# Charges the default saved card. After a timeout, repeat with the same key and amount.
client.add_funds(250, idempotency_key="funds-2026-12-28-a")
client.list_ledger_entries(from_date="2026-12-01", to_date="2026-12-28")
client.list_invoices()
client.list_prices()  # needs public:billing, as do update_balance and add_funds

client.create_opt_out(phone="+12025550143", brand_id="brand_123")
client.list_opt_outs(phone="+12025550143")  # also delete_opt_out
group = client.create_opt_out_group("Committee")  # also list_, update_ and delete_opt_out_group

client.create_domain("go.example.org", purpose="link")  # charges the setup fee
quote = client.create_domain("example.org", purchase=True, uses={"link": "go"})  # price only
# Buying: the same call with expected_total (the quoted total) and an idempotency_key of its own.
# Also: list_domains, get_domain, verify_domain, delete_domain.
```

With no saved card, `client.create_card_link()["data"]["url"]` is a 30-minute page where a person types one. Give it to them; card numbers never pass through the API, and it never replaces an existing default card.

## Create a survey

A survey sends `questions` instead of a message, so `create_project` takes no `protocol` or
`message_text` for it (mixing them raises `ValueError` before any request). Questions are
numbered `sequence` 1..N, the first is the `intro`, and only recipients who reply move on. A
`multiple_choice` question takes 2-9 `response_options` (the digit a recipient texts);
`next_sequence` and `no_match_sequence` branch forward. A survey needs `campaign_id`, takes
lists and tags like a broadcast, and never takes follow-ups.

```python
survey = client.create_project(
    "org_1",
    "Primary intent",
    type="survey",
    campaign_id="camp_1",
    phone_number_ids=["pn_1"],
    contact_list_ids=["cl_1"],
    questions=[
        {"sequence": 1, "question_type": "intro", "question_text": "Hi {first_name|there}, 2 quick questions? Reply STOP to opt out."},
        {
            "sequence": 2,
            "question_type": "multiple_choice",
            "question_text": "Will you vote in the primary? Reply 1 Yes, 2 No.",
            "response_options": [
                {"value": 1, "label": "Yes", "next_sequence": 4},
                {"value": 2, "label": "No"},
            ],
            "no_match_sequence": 3,
        },
        {"sequence": 3, "question_type": "open_ended", "question_text": "What issue matters most to you?"},
        {"sequence": 4, "question_type": "outro", "question_text": "Thanks for your time!"},
    ],
)["data"]

# update_project(id, questions=[...]) replaces the whole set; get_project returns it as "questions".
results = client.get_project_survey_results(survey["project_id"])["data"]
```

## Triggered projects and campaigns

A triggered text project or email campaign has no contact list. Recipients arrive one at a
time when its `trigger` fires. A phone number or email address is sent a triggered project
or campaign at most once. The first message goes `"start": "immediate"` (the default, after
`delay_minutes`) or `"start": "next_day"`: the day after the trigger fired at the project's
`sequence_send_time` in its `scheduled_timezone` (a campaign's `timezone`), with
`delay_minutes` 0. It stays active until paused or ended. A trigger `source` is `donation`
(a connected WinRed or Anedot list), `event` (a text link click, text reply, email open,
email click, or email reply in another project or campaign), `tag` (a contact was tagged;
see below), or `api` (you add the recipient, or a tool POSTs to the inbound hook URL).

```python
project = client.create_project(
    "org_1", "Donor thank-you", "sms", "Thanks {first_name}!", ["pn_1"],
    type="triggered",
    trigger={
        "source": "donation",
        "donation": {"integrations": [{"provider": "winred", "id": "int_1"}]},
        "delay_minutes": 10,
    },
)["data"]
client.test_project(project["project_id"], [{"phone": "+12025550141"}])
client.start_project(project["project_id"])

# source "api" triggers: add one recipient. occurrence_id makes a retry of the same event a no-op.
result = client.add_project_recipient(
    project["project_id"], "+12025550141",
    fields={"first_name": "Ada", "amount": 25}, occurrence_id="evt_123",
)["data"]  # {"status": "queued", "send_at": ...} or {"status": "already_entered", "reason": ...}

hook_url = client.create_project_hook(project["project_id"])["data"]["hook_url"]  # shown only once
client.end_project(project["project_id"])  # final: recipients still waiting are not sent
```

Email campaigns work the same way: `create_email_campaign(name, sender_identity_id, trigger=...)`
with no `list_ids`, `schedule_email_campaign(id)` with no `scheduled_at` to start, then
`add_email_campaign_recipient`, `create_email_campaign_hook`, and `end_email_campaign`. While
paused, new recipients are refused with a 409, not queued.

### Trigger on a tag

`"source": "tag"` fires when a contact is newly tagged with any of `tag.tag_ids` (1-20
manual tags): a tagged phone enters a triggered project, a tagged email address a
triggered campaign. Re-tagging a contact that already carries the tag never fires. The
first start asks who to send to: `current_and_new` (everyone carrying the tag now, entered
in the background, plus everyone tagged later) or `new_only`.

```python
welcome = client.create_project(
    "org_1", "Welcome volunteers", "sms", "Welcome aboard, {first_name}!", ["pn_1"],
    type="triggered",
    trigger={"source": "tag", "tag": {"tag_ids": [volunteers_tag_id]}, "start": "next_day"},
    scheduled_timezone="America/New_York",
    sequence_send_time="10:00",
)["data"]
client.start_project(welcome["project_id"], audience="new_only")
# Email: client.schedule_email_campaign(campaign_id, audience="new_only")
```

Once a tag has a live trigger, tagging contacts into it MESSAGES them. `list_tags` shows
each tag's `live_triggers`; `add_tag_contacts`, `tag_contacts`, and `import_contact_list`
take `fire_triggers` (default true for `identifiers`, false for a `contact_list_id` or an
import), and a 200 reports `triggers["entered"]`.

## Contact cards and calendar invites

Build a contact card (.vcf) or a calendar invite (.ics) from fields. The file is ready
immediately; its `media_id` goes in `media_ids`. Nothing is charged for creating one.
Contact cards are supported on nearly every phone; some phones show a calendar invite as a
file or a link.

```python
card = client.create_contact_card(
    [{"number": "+15551234567", "type": "work"}],
    first_name="Dana",
    organization="Rivera for State Senate",
)
client.reply_to_conversation(conversation_id, "Save our office number", media_ids=[card["data"]["media_id"]])
```

`create_calendar_invite(title, starts_at, ends_at)` takes ISO 8601 times with an offset or
`Z`; the event is an exact instant, shown in each recipient's own time zone.

## Tracked links

A text project can carry up to three tracked links per message. `link_tracking_links` is
ordered: the first entry answers `{tracking_url}`, the second `{tracking_url_2}`, the third
`{tracking_url_3}`. Each link has its own destination and up to ten per-recipient
`param_fields` (`phone` or a contact field name). `link_tracking_destination_url`,
`link_tracking_param_field` and `link_tracking_fallback_url` remain as aliases for the first
link; do not send them together with `link_tracking_links`.

```python
client.create_project(
    # ...
    message_text="Vote: {tracking_url} Volunteer: {tracking_url_2}",
    link_tracking_enabled=True,
    link_tracking_domain_id="td_...",
    link_tracking_links=[
        {"destination_url": "https://example.org/vote?v={voter_id}", "param_fields": ["voter_id"]},
        {"destination_url": "https://example.org/volunteer", "param_fields": ["phone"]},
    ],
)
```

## Follow-ups

Any broadcast or triggered text project can send up to 9 follow-up texts after its first
message (surveys cannot). Each waits `{"unit": "days", "amount": 1-365}`, sent at the
project's `sequence_send_time` in its `scheduled_timezone` (required in the same call), or
`{"unit": "hours", "amount": 1-72}`. A person stops getting them when they reply
(`stop_on_reply`), click a tracked link (`stop_on_click`), or opt out; at least one of the
two flags must be true. Each follow-up is charged when it sends, and a person whose first
message failed gets none. Follow-ups are locked once the project starts (409);
`update_project(id, clear_follow_ups=True)` removes them before then.

```python
client.create_project(
    org_id, "Early vote", "sms", "Early voting starts Monday.", [phone_number_id], [list_id],
    brand_id=brand_id,
    campaign_id=campaign_id,
    follow_ups={
        "steps": [
            {"message_text": "Find your polling place: https://example.org/vote", "wait": {"unit": "days", "amount": 2}},
            {"message_text": "Polls close at 7 tonight.", "wait": {"unit": "hours", "amount": 6}},
        ],
        "stop_on_reply": True,
        "stop_on_click": True,
    },
    scheduled_timezone="America/Chicago",
    sequence_send_time="09:00",
)
```

Email campaigns take follow-ups as `sequence` (`steps` of `template_id` with either `delay_days`
and `send_time`, or `delay_hours` (1 to 72) alone, with `stop_on_reply` and `stop_on_click`); a
step that gives both is a 400. Such a campaign reads `type` `"broadcast"`, and
`get_email_campaign` returns `sequence["steps"]` with `delay_days`, `delay_hours` and `send_time`
(an hour step has `delay_days` and `send_time` null). On a broadcast an hour step still respects
the campaign's send window. A triggered email campaign can have follow-ups too: beside a
`trigger`, each person's day follow-up goes `delay_days` (1 to 365) after the calendar day their
own previous email was sent, in the campaign's `timezone`, and an hour follow-up goes
`delay_hours` after the moment it was.

## Conversations

A conversation is one thread between one of your sending numbers and one
contact, created by a project send. The API never creates a conversation; it
replies inside an existing one, from the same number, on the same project.
`list_conversations` and `list_conversation_messages` are keyset paginated
like the email endpoints.

```python
# Reply to an inbound message.replied webhook.
client.reply_to_conversation(
    conversation_id, "Thanks for reaching out!", idempotency_key=f"reply-{message_id}"
)

# Reply with media (image, video, contact card, PDF or calendar invite) from the media library (one flat-rate MMS).
client.reply_to_conversation(conversation_id, "Here is the flyer", media_ids=[media_id])

# Check the wording first: sends nothing and is free.
check = client.reply_to_conversation(conversation_id, "Thanks for reaching out!", check_only=True)
print(check["data"]["warnings"])

# Close it; a reply from the contact reopens it. status="active" reopens it yourself.
client.update_conversation(conversation_id, status="inactive")

# Recover inbound messages missed while a webhook endpoint was down.
page = client.list_conversations(updated_since=last_seen_at)["data"]
for conversation in page["data"]:
    print(conversation["conversation_id"], conversation["status"])
```

## Tags

A tag labels a contact (a phone number or an email address) inside one organization.
Manual tags have members you add and remove; activity tags (`donated`, `clicked`,
`responded`, `sent`, optionally within the last `within_days` days) apply by themselves
and are evaluated when a send compiles.

The simplest way to tag is by name: `tag_contacts` finds the manual tag with that name
(ignoring case) or creates it, and `created` says which happened, so a misspelled name
that made a new tag is easy to catch. `untag_contacts` takes the same arguments and never
creates a tag. Sends refer to tags by id, so keep the returned `tag["id"]`.

Tagging by `identifiers` answers with counts (`added` or `removed`, `invalid`). Tagging a
whole list by `contact_list_id` runs in the background: the call answers 202 with
`{"queued": True, "job_id": ...}` and no counts (by name, the `tag` and `created` too,
since the tag is created immediately). There is no job status endpoint; the outcome
shows as the tag's `member_count` on `list_tags` once the job finishes.

```python
tagged = client.tag_contacts("Volunteers", ["(202) 555-0101", "ada@example.org"])["data"]
tag = tagged["tag"]  # tagged["created"] is True when this call created it
job = client.add_tag_contacts(tag["id"], contact_list_id=list_id)["data"]  # every active phone and subscribed address
# a list is tagged in the background: job is {"queued": True, "job_id": ...}, no counts
donors = client.create_tag(activity_event="donated", within_days=90)["data"]

client.create_project(
    org_id, "Volunteer call", "sms", "Shifts open Saturday.", [phone_number_id],
    [list_id],
    brand_id=brand_id,
    campaign_id=campaign_id,
    tag_ids=[tag["id"]],              # also send to contacts carrying ANY of these
    require_tag_ids=[donors["id"]],   # keep only contacts carrying ALL of these
    suppression_tag_ids=[staff_tag_id],  # leave these out of this send
)
```

`create_project`, `update_project` and `create_email_campaign` also take `skip_days`, a list of
day keys such as `["christmas_day", "black_friday"]` the send skips (`[]` is off; Election Day is
never on the list).

`create_project` and `update_project` (broadcast and survey projects alike) and
`create_email_campaign` take the three tag fields; a campaign needs `list_ids` or `tag_ids`. A tagged contact is only sent to
through a list row the sender can use: a tagged phone must be on a live list the
project's sender can use (unscoped, or scoped to the project's own brand, toll-free
number, or short code), and a tagged address must be subscribed on a list the sending
domain can use. Opt-outs and unsubscribes always apply. `import_contact_list` can tag an
`audience` import with `tag_ids`, `tag_names`, or `tags_column`. A 409 `TAG_IN_USE` from
`delete_tag` lists the live sends using the tag in `error.body["details"]`.

## Webhook endpoints

`create_webhook_endpoint`, `update_webhook_endpoint`, `delete_webhook_endpoint`,
`rotate_webhook_endpoint_secret` and `test_webhook_endpoint` manage the outbound webhook
endpoints of your organization. The signing `secret` is returned only by create and rotate, so
store it then. `failing_since` is the start of the current run of failed deliveries (`None`
while healthy), and `disabled_reason` is `"consecutive_failures"` when the platform switched an
endpoint off after 3 days of failures, over at least 3 events, with no successful delivery.
`get_webhook_endpoint(id, deliveries="failed")` adds its failed deliveries of the last 7 days. The list is keyset paginated: page until
`next_cursor` is `None`. Reading needs the `public:read` permission, and creating or updating
needs it beside `public:write`.

Besides the message, link, email, contact list, draft and conversation events, an endpoint can
subscribe to `contact_list.status_changed` (the import of a list's phone numbers ended),
`brand.status_changed`, `campaign.status_changed`,
`campaign_verify_request.status_changed`, `toll_free_verification.status_changed` and
`export.status_changed` (no download link in the event: call `get_export` for one).

```python
page = client.list_webhook_endpoints(limit=100)["data"]
for endpoint in page["data"]:
    if not endpoint["enabled"] or endpoint["failing_since"]:
        print(endpoint["name"], endpoint["disabled_reason"])
```

## Verify a webhook

Every delivery carries `X-Timestamp` and `X-Webhook-Signature-V2`, an HMAC-SHA256 of
`<timestamp>.<raw body>` keyed with the endpoint's signing secret. `verify_webhook_signature`
checks the signature in constant time and refuses a delivery whose timestamp is more than
five minutes from now, so a captured delivery cannot be replayed. Pass the body exactly as
received, before any JSON parsing.

```python
import json
import os

from flask import Flask, request
from political_comms import verify_webhook_signature

app = Flask(__name__)


@app.post("/webhooks")
def receive():
    valid = verify_webhook_signature(
        request.get_data(),
        request.headers.get("X-Webhook-Signature-V2"),
        request.headers.get("X-Timestamp"),
        os.environ["WEBHOOK_SECRET"],
    )
    if not valid:
        return "", 401

    event = json.loads(request.get_data())
    return "", 200
```

## AI replies, A/B tests, and generated text

A broadcast can test 2 to 5 versions of its message (`variants`), and have AI write a reply
to each person who texts back (`ai_responses_enabled`). Replies wait as drafts until approved,
unless you turn on `ai_auto_send` with `ai_reply_limit`. Everything is off unless you turn it on.

```python
client.create_project(
    "org_123", "Early vote", "sms",
    phone_number_ids=["pn_123"], contact_list_ids=["cl_123"],
    brand_id="brand_123", campaign_id="camp_123",
    variants=[{"message_text": "Early voting starts Monday."}, {"message_text": "Vote early, starting Monday."}],
    ai_responses_enabled=True,
    goal="Get a plan to vote",
)

page = client.list_drafts(status="pending")["data"]
for draft in page["data"]:
    # Sends a real, charged text; reject_draft dismisses it. updated_at says which wording you read:
    # a draft rewritten since then is a 409 DRAFT_CHANGED and nothing is sent.
    client.approve_draft(draft["draft_id"], updated_at=draft["updated_at"])

# Or queue a reply your own AI wrote for approval.
client.submit_draft("conv_123", "Polls are open 7 to 8.", model="our-assistant")

# Text written on request; nothing is stored or sent.
written = client.create_generation("broadcast", goal="Get supporters to vote early", protocol="sms")["data"]

# An email request waits about 40 seconds: build the client with timeout=60. On 409
# IDEMPOTENCY_CONFLICT it is still being written: repeat the same call with the same key.
email = client.create_generation(
    "email_template", brief="Invite supporters to early voting", idempotency_key="email-2026-12-28-a"
)["data"]

report = client.get_project_report("proj_123")["data"]  # reply insights and per-version figures
```

`submit_draft`, `approve_draft` and `reject_draft` return the draft. A key without `public:read` gets it
with `in_reply_to.text` and `audit` set to `None`.

The `draft.status_changed` and `conversation.status_changed` webhook events (switched on per
endpoint) say when a draft is waiting, rewritten, sent or rejected, and when a reply needs a person
(`reason` `hostile_reply`, `not_sent`, `no_draft`, or `reply_limit_reached`, sent once when
automatic replies stop at `ai_reply_limit`). Their `data.payload` carries ids and
statuses only, never message text.

Message text with a public link shortener (such as bit.ly) or a link to a numeric IP address is
refused with a 400. Your own tracking links and other links are not affected.

## Email

The `/v1/email` surface is wrapped in full: sending domains, sender identities,
suppressions, templates, and campaigns, including `create_email_domain`, `verify_email_domain`,
`delete_email_domain`, `create_email_sender`, `update_email_sender`, `delete_email_sender`,
`update_email_campaign`, `delete_email_campaign`, `copy_email_campaign`,
`approve_email_campaign`, `test_email_campaign`, `list_email_campaign_recipients`,
`get_email_campaign_report`, `update_email_template`, `delete_email_template` and
`test_email_template`. `create_generation` with `kind="email_template"` writes an email for
you (charged one email draft; pass an `idempotency_key` of your own).
**Write methods need the email entitlement on the organization and return
`403 ENTITLEMENT_REQUIRED` without it. Reads are open.**

Email endpoints are keyset paginated: the payload is
`{ data, has_more, next_cursor }`. Page until `next_cursor` is null, and never
parse or construct a cursor.

There is no inbound email or inbox surface, and no A/B testing.

```python
# Page through campaigns.
cursor = None
while True:
    page = client.list_email_campaigns(limit=100, cursor=cursor)
    for campaign in page["data"]["data"]:
        print(campaign["name"], campaign["status"])
    cursor = page["data"]["next_cursor"]
    if cursor is None:
        break

# Check what is blocking a campaign before scheduling it.
campaign = client.get_email_campaign(campaign_id)["data"]
if campaign.get("blocked"):
    for reason in campaign["blocked"]:
        print(reason["code"], reason["message"])
else:
    client.schedule_email_campaign(campaign_id, scheduled_at="2026-09-05T15:00:00Z")
```

### Pause and resume

`pause_email_campaign(id)` pauses a `scheduled`, `compiling`, or `sending` campaign with
`pause_reason` `"api"`; the platform never resumes an `api` pause by itself.
`resume_email_campaign(id, resume_at=None)` resumes it now, or with a `resume_at` more than a
minute ahead keeps it paused and resumes it at that time (the campaign's `resume_at` shows the
plan; a later pause cancels it). Resume clears any pause reason, but if the cause still holds
the platform pauses it again. Only `api`, `manual`, and `provider_refused` pauses wait for a
person; the rest resume on their own once the cause clears. Resume raises `409 SENDING_PAUSED`
while sending is suspended and `409 EMAIL_CAMPAIGN_TEST_REQUIRED` when content changed during
the pause (send a test with `test_email_campaign`, then resume). When that edit also cleared an
approval it raises `409 EMAIL_CAMPAIGN_APPROVAL_REQUIRED`: call `approve_email_campaign`, then
resume.

```python
client.pause_email_campaign(campaign_id)
client.resume_email_campaign(campaign_id)  # now
client.resume_email_campaign(campaign_id, resume_at="2026-12-01T15:00:00Z")  # planned
```

### Templates

Templates save the HTML a campaign sends. Create also returns `lint`: the save
succeeds either way, but a campaign will not schedule while `lint["errors"]` is
non-empty, so check it at save time rather than at send time. This endpoint
only accepts HTML content; `content["editor"]` is `"html"` for a template
created here, or `"document"` for one built in the dashboard's document
editor, readable over the API as rendered HTML only. Updating the `content`
of a `"document"` template returns `409 CONFLICT` with `details["reason"]`
set to `"TEMPLATE_IS_DOCUMENT"`.

### List imports

`import_contact_list` is the one list import, for phones, emails, or both. The
server fetches a CSV you host over https (50 MB cap) and returns 202. Name the
columns: `phone_column`, `email_column`, or both (there is no automatic email
column detection). To upload a local file instead, call `create_upload`, send the bytes to the
URL it returns, and pass `upload_id` with `None` as the source URL. `consent` is optional and allowed only for an `audience` list with emails; with `merge_tags`, phones map only the named columns while emails also map every remaining column.
`purpose="do_not_contact"` turns phones into an opt-out list and emails into
unsubscribes, and returns no `list_id`. For an audience import, poll
`get_contact_list(id)`: `import` is the phone side and `email.status` is the
email side.

```python
started = client.import_contact_list(
    "https://example.com/donors.csv",
    "August donors",
    phone_column="Phone",
    email_column="Email",
    merge_tags={"first_name": "First Name"},
    consent={"source": "donation_form", "note": "ActBlue donors, 2026 cycle"},
)["data"]
if started["purpose"] == "audience":
    print(started["list_id"], started["channels"])
```

`list_contact_lists` returns the lists that hold phone numbers by default; pass
`channel="email"` or `channel="all"` for the others. Each list reports its
`channels` and its `email` side (null when it has none). When `get_contact_list`
reports `import.status` or `email.status` `failed`, that side's `error`
(`{"code", "message"}`, `None` otherwise) says why; the message is safe to show an end user.
`delete_contact_list` removes a list's phone numbers and its emails.

API key permissions follow the HTTP method: GET needs `public:read`; POST, PATCH, and PUT need `public:write`; DELETE needs `public:write` and `public:delete`. A write-only key can create and change things but cannot read. The delete methods (every `delete_` method, `remove_tag_contacts`, `untag_contacts`, `remove_email_suppressions`) therefore need `public:delete`, which is opt-in when the key is created; other keys get a 403.

Email addresses reach a list only through `import_contact_list` with `email_column`
(a CSV import creates the list, with the email side). Poll `get_contact_list` and
read `email.status` and `email.counts`; read unsubscribes and bounces with
`list_email_suppressions`.

## Error handling

Non-success responses raise `PoliticalCommsError` with the API's machine readable `code`, the HTTP `status_code`, and the raw response `body`.

```python
from political_comms import PoliticalCommsClient, PoliticalCommsError

client = PoliticalCommsClient()
try:
    client.get_project("proj_unknown")
except PoliticalCommsError as err:
    print(err.code, err.status_code, err)
```

Network failures raise `PoliticalCommsError` with `code == "NETWORK_ERROR"` and `status_code == 0`.

## Retries

The client retries automatically with these rules:

- `400`, `401`, `403`, `404` are never retried.
- `429` is retried after waiting until the `X-RateLimit-Reset` timestamp.
- `500`, `502`, `503`, `504` are retried with exponential backoff and jitter: 1 second base, 60 second cap, at most 5 attempts total.
- Except on calls that reach a registry, a carrier, Campaign Verify or a card, which raise the first 5xx: the submit calls (`submit_brand`, `vet_brand`, `submit_campaign`, `submit_toll_free_verification`, `submit_campaign_verify_request`), the two PIN calls, `create_phone_number`, a `create_domain` purchase and `add_funds`.

Configure the retry budget with `max_retries` (retries after the first attempt, default 4):

```python
client = PoliticalCommsClient(max_retries=2)
```

Every `POST` and `PATCH` request carries an `Idempotency-Key` header (a random UUID) so retries are safe; the API returns the cached first response when a key is replayed. A key used before with a different body is a 422 `IDEMPOTENCY_MISMATCH`, and one that is not 16 to 200 printable ASCII characters a 422 `IDEMPOTENCY_KEY_INVALID`; nothing is done. `DELETE` requests send the header only when you supply a key. Supply your own key per call when you need cross-process deduplication:

```python
client.create_project(..., idempotency_key="send-2026-11-03-wave-1")
```

## Rate limits

The API allows 600 requests per minute per key: bursts of up to 600 at once, refilling at 10 per second, the same for every scope. The client exposes the most recent rate limit headers:

```python
client.list_organizations()
print(client.last_rate_limit)
# RateLimitState(limit=100, remaining=97, reset=1767225600)  (reset is Unix seconds)
```

## License

MIT. Questions: support@politicalcomms.com
