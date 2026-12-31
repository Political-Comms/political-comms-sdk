# Changelog

## Unreleased

- Documentation: `list_prices` needs a key with `public:billing` (granted only with `public:write`); without it the API answers 403.

## [0.34.0] - 2026-12-31

### Behavior change
- Date ranges on `GET /messages/stats` and `GET /projects/stats` count both dates in full, in UTC. If you passed the day after the last one you wanted, you now count one day more. They can start 180 and 90 days ago.
- `GET /projects/stats` with a `status` narrows `summary` too.
- The Campaign Verify `token` is null in every read. Only the `verify-pin` answer carries it; `token_last4` tells tokens apart.
- The parent organization (`parent_id`, `parentId`, `parent_org_name`) is null for your key's own organization.
- The tracking domain list with an `organization_id` answers as that organization sees it: a parent's domain is there only when it is shared, as `inherited`.
- Creating or updating a webhook endpoint needs a key with `public:read` as well as `public:write`.
- An API key can no longer remove an opt-out someone on your team added by hand in the app: 409 `OPT_OUT_BY_PERSON`.
- Editing a paused email campaign clears its approval, and resuming it is then a 409 `EMAIL_CAMPAIGN_APPROVAL_REQUIRED`. Approving works on that paused campaign.
- Approving a project is a 409 `PROJECT_APPROVERS_PENDING` until its required email approver has approved.

### Added
- `reply_to_conversation(..., check_only=True)` checks the wording and sends nothing; `data` holds `warnings`.
- `update_conversation(..., status="inactive")` closes a conversation, `"active"` reopens it. 409 `CONTACT_OPTED_OUT` when the contact opted out.
- `organization_id` on `list_conversations` and `list_email_suppressions`.
- `ended=True` on `list_campaigns`, `list_campaigns_page` and `iter_campaigns`, for the campaigns that are over; each has `ended_at`.
- `get_project_report` takes the section `errors`: why messages failed, by delivery error code.
- `get_webhook_endpoint(id, deliveries="all")` or `"failed"` adds `recent_deliveries`.
- The webhook event `contact_list.status_changed`.
- New response fields: `cost` on conversation messages, `registration_status` on campaigns, `already_suppressed` on added email suppressions, `warnings` on an added link domain, `field_mapping_complete` on a contact list, and `usageAmount` (usage only) on usage by initiator.
- The send check codes `outside_local_hours` and `numeric_link`.
- `POST /projects/{id}/test` answers `202` with `data.not_queued` for messages not sent or charged (`reason` is `SEND_ENQUEUE_FAILED` or `INSUFFICIENT_BALANCE`); it answers `402` or `503` only when no message was sent.
- The `test_project` docstring covers `data["not_queued"]`.
- 409 `ORGANIZATION_PAUSED`: new purchases, registrations and submissions are refused while the organization, or one above it, is paused; nothing is charged. Adding funds still works.
- `503 SEND_ENQUEUE_FAILED` on `POST /projects/{id}/test`: a message could not be queued. That message was not sent or charged, so it is safe to retry. The call answers `503` only when no message was sent; when at least one was, the answer is `202` and the others are in `data.not_queued`, each with a `reason`.
- `502 VETTING_ORDER_UNCONFIRMED` on `POST /brands/{id}/vet`: the registry did not confirm the order, so its fee is held, not lost. Do not retry at once: wait 10 minutes, then order again; that finds the vetting the fee paid for, or returns the fee first.

### Changed
- Writing an email answers within about 40 seconds, or with a 409 `IDEMPOTENCY_CONFLICT` to repeat with the same key; it was about 100.
- An image imported with `usage: email_asset` can be up to 5 MB, and can be WebP. A file for a text stays at 600 KB.
- Email HTML on templates and campaigns can be at most 200 KB; a larger body is a 400.

### Fixed
- `list_projects(type="triggered")` returns your triggered projects. The API answered 400 before.

## [0.33.0] - 2026-12-28

### Added
- `create_card_link`: a 30-minute link to a page where a person types a card, for an organization with none saved. Needs `public:billing`; card numbers never pass through the API.
- `start_signup` and `get_signup`: open an account before there is an API key. Build the client with `keyless=True`. A 503 `AGENT_SIGNUP_DISABLED` means sign-ups through the API are turned off.
- A repeat sign-up can send the current `secret` to restart from another address.
- The answer carries `user_code`: show it to the person, who types it on the confirmation page.
- `add_funds` can fail with 422 `ADD_FUNDS_DAILY_CAP_REACHED`: the key's daily limit, if the person set one; nothing is charged.
- 403 `ORGANIZATION_SUSPENDED`: a key acting for a suspended sub-organization is refused on purchases, registrations and submissions; nothing is charged.
- A key with a daily add-funds limit can turn auto-recharge off; turning it on or changing its amounts is a 403.

### Changed
- The API now caps request arrays (for example 10 `media_ids` on a project, 200 list ids, 49 toll-free `phone_number_ids`, 22 webhook `event_types`) and allows 10 sub-organization creates an hour per key; a longer array is a 400. The spec lists each maximum.
- A parent key can read a sub-organization's email domains, senders, templates and campaigns by id.

## [0.32.0] - 2026-12-28

### Behavior change
- A 5xx is no longer retried automatically on `submit_brand`, `vet_brand`, `submit_campaign`, `submit_toll_free_verification`, `submit_campaign_verify_request`, `verify_campaign_verify_request_pin` and `resend_campaign_verify_request_pin`, matching the TypeScript SDK. 429 is still retried.

### Added
- `update_phone_number` takes the six STOP and START reply settings of a short code.
- The webhook event `export.status_changed`.
- Phone numbers: `list_available_phone_numbers`, `create_phone_number`, `get_phone_number`, `update_phone_number`, `delete_phone_number`.
- Billing: `get_balance`, `update_balance`, `add_funds` (requires your own `idempotency_key`), `list_ledger_entries`, `list_invoices`.
- Opt-outs: `list_opt_outs`, `create_opt_out`, `delete_opt_out`, `list_opt_out_groups`, `create_opt_out_group`, `update_opt_out_group`, `delete_opt_out_group`.
- Domains: `list_domains`, `create_domain` (a purchase requires your own `idempotency_key`), `get_domain`, `delete_domain`, `verify_domain`.
- `create_generation` takes `kind="email_template"` with `brief`, `brand_colors` and `source_html`. An email needs an `idempotency_key` of your own: the call raises `ValueError` without one.

## [0.31.0] - 2026-12-26

### Behavior change
- Message text containing a public link shortener (bit.ly, tinyurl and similar) or a link to a numeric IP address is now refused with a 400 on project create, edit, schedule and start, conversation replies and drafts. Your own tracking links and all other links are unchanged.

### Added
- On an A/B test, `test_project` sends and charges one message per version and lists them on each entry.
- Drafts (AI replies waiting for approval): `list_drafts`, `get_draft`, `submit_draft`, `approve_draft` (sends a real, charged text), `reject_draft`. `approve_draft` takes the `updated_at` you read with the draft; a draft rewritten since then is a 409 `DRAFT_CHANGED`.
- `create_generation` and `get_project_report`.
- `create_project` and `update_project` take `variants`, `ai_responses_enabled`, `ai_auto_send`, `ai_reply_limit`, `ai_disclosure_enabled`, `goal` and `additional_context`; `update_project` also takes `clear_variants`. Reads carry them and per-version figures; Python returns plain dicts.
- Send-check warnings carry `severity` and new codes (`opt_out_missing`, `unicode_characters`, `link_domain_unhealthy`, `link_domain_new`). The opt-in `draft.status_changed` and `conversation.status_changed` webhook events are described in the README.

### Changed
- The send-check code `link_domain_not_in_samples` was removed.

## [0.30.0] - 2026-12-23

### Added
- `test_project` returns `data["opted_out"]`: the numbers that were not sent to or charged because they have opted out, each `{"phone", "message"}` with the phone masked. Python returns plain dicts, so no model change is needed.
- `test_project` can raise a 409 `CONTACT_OPTED_OUT` when every number in the request has opted out. Nothing is sent or charged.

## [0.29.0] - 2026-12-20

### Changed
- BREAKING: `health` on each `list_tracking_domains` row no longer has `low_click_carriers`. Read `flags` instead: always present, possibly empty, each `{carrier, protocol (sms, mms or rcs), reason (blocked or low_clicks)}`. `health` also gains `reputation` (`clean`, `listed` or `unknown`: the spam list check result), and `status` gains `blocked`. Precedence is listed, blocked, low_clicks, healthy, unchecked. Python returns plain dicts, so no model change is needed.

### Added
- The send-check and schedule `warnings` can carry the code `link_domain_not_in_samples`: the project's link domain does not appear in the sample messages registered for its 10DLC campaign.

## [0.28.0] - 2026-12-18

### Added
- Every `list_tracking_domains` row, owned and inherited, carries `health`: `status` (`healthy`, `listed`, `low_clicks` or `unchecked`), `checked_at`, and `low_click_carriers`. It is the daily check of how the link domain is doing with carriers. Python returns plain dicts, so no model change is needed.

## [0.27.0] - 2026-12-16

### Added
- `skip_days` on `create_project`, `update_project` and `create_email_campaign`: days a project or campaign does not send on, such as holidays and Black Friday. `[]` is off. Reads carry it too; Python returns plain dicts, so no model change is needed.

## [0.26.0] - 2026-12-15

### Added
- `import_media` accepts a URL to a contact card (.vcf), PDF (.pdf) or calendar invite (.ics); the extension decides the kind, the file is stored as uploaded, 600 KB or smaller, and `usage` must be `mms`. Media items from `list_media` and `get_media` carry `file_type` (`image`, `video`, `contact_card`, `document`, `calendar`). Python returns plain dicts, so no model change is needed.
- `create_contact_card(...)` and `create_calendar_invite(...)` (`POST /media/contact-cards`, `POST /media/calendar-invites`) build the file from fields and return a ready media file whose `media_id` goes in `media_ids`.

## [0.25.0] - 2026-12-12

### Added
- `get_project_send_check(id, at=None, timezone=None)` for GET /projects/{id}/send-check: advisory `warnings` (`code`, `message`, `fix`) and a `send_time_hint`. Warnings never block a send.
- `list_project_recipients(id, limit=, cursor=, status=, search=, tag_id=)` for GET /projects/{id}/recipients (keyset-paginated; the page is `result["data"]["data"]`), and `tags` on `get_project_stats`.
- Responses gain `benchmark` and `reply_topics` on `get_project_stats`, `warnings` and `send_time_hint` on `schedule_project`, `tags` on `get_email_campaign_stats`, and the STOP and START reply fields (`optout_reply_prefix`, `optout_reply_suffix`, `optin_reply_prefix`, `optin_reply_suffix`, `optout_keywords`, `optin_keywords`) on `list_campaigns` items. `start_project` results carry `warnings` (never blocking). Python returns plain dicts, so no model change is needed.

## [0.24.0] - 2026-12-02

### Added
- `verify_webhook_signature(payload, signature, timestamp, secret, tolerance_seconds=300)` checks a webhook delivery against the new `X-Webhook-Signature-V2` header, which signs the `X-Timestamp` header together with the raw body. It returns `False` for a wrong signature, a missing header, or a timestamp more than `tolerance_seconds` from now, so a captured delivery cannot be replayed later. The comparison is constant time. The body-only `X-Webhook-Signature` header is still sent.

## [0.23.1] - 2026-12-01

### Fixed
- `add_email_suppressions(reason=...)` documents its two accepted values, `"manual"` (default) and `"unsubscribe"`. Any other string returned a 500 from the API and now returns a 400 naming the field.

## [0.23.0] - 2026-11-18

### Added
- `create_project` and `update_project` take `link_tracking_links`: a list of up to 3 tracked links per message, in tag order (`{tracking_url}`, `{tracking_url_2}`, `{tracking_url_3}`), each `{"destination_url", "param_fields", "fallback_url"}` with up to 10 `param_fields`. `link_tracking_destination_url`, `link_tracking_param_field`, and `link_tracking_fallback_url` stay as aliases for the first link; sending them with `link_tracking_links` is a 400.

## [0.22.0] - 2026-11-17

### Breaking
- Breaking: a trigger's `reentry` is gone from the docs and examples. A phone number or email address is sent a triggered project or campaign at most once; the API ignores a sent-back `{"mode": "once"}` and refuses any other value (400 at `trigger.reentry`). Drop the key.
- Breaking: `add_project_recipient` and `add_email_campaign_recipient` no longer answer `reason` `"too_soon"`. A repeat is `"already_entered"` (the person was already sent this item) or `"duplicate"` (a repeated `occurrence_id`).
- Breaking: an email campaign's `type` is only `"broadcast"` or `"triggered"`; a campaign with follow-ups reads `"broadcast"`, not `"sequence"`.

### Added
- `get_project_stats(id)` documents `replies` on each `cost_breakdown` entry: `{"messages", "segments", "cost"}` for the part of an outbound product that is the automatic STOP, START, and HELP replies (included in the entry, not added on top), or `None`. Documentation only: the client returns the response as-is.
- `create_email_campaign` accepts `sequence` beside `trigger`. Each step's `delay_days` is then 1 to 365 and counts from the day that person's previous email was sent.
- Trigger start time: a trigger's `start` (`"immediate"`, the default, or `"next_day"`). `create_project` and `update_project` take `scheduled_timezone` and `sequence_send_time`; `create_email_campaign` takes `timezone` and `sequence_send_time`.
- Tag triggers: `{"source": "tag", "tag": {"tag_ids": [...]}}`. `start_project(id, audience=)` and `schedule_email_campaign(id, audience=)` take `"current_and_new"` or `"new_only"`, required for a tag trigger's first start.
- `fire_triggers` on `add_tag_contacts`, `tag_contacts`, and `import_contact_list`; results carry `triggers["entered"]` (or echo `fire_triggers` when queued). `list_tags` documents each tag's `live_triggers`.
- Text follow-ups: `follow_ups` on `create_project` and `update_project` (`clear_follow_ups=True` sends `null` to remove them); `get_project` returns them with media by URL.
- Email follow-ups: `sequence` takes `stop_on_click` beside `stop_on_reply`.
- Email follow-ups can wait hours: a `sequence` step gives either `delay_days` with `send_time` or `delay_hours` (1 to 72) alone; `get_email_campaign` returns `sequence["steps"]` with `delay_hours` (`None` for a day step) and, for an hour step, `delay_days` and `send_time` `None`.
- Contact tags: `list_tags(organization_id=)`, `create_tag(name)` or `create_tag(activity_event=, within_days=)`, `rename_tag(id, name)`, `delete_tag(id)`, `add_tag_contacts(id, identifiers)` or `add_tag_contacts(id, contact_list_id=)`, and `remove_tag_contacts` with the same arguments (`GET /tags`, `POST /tags`, `PATCH /tags/{id}`, `DELETE /tags/{id}`, `POST /tags/{id}/contacts`, `DELETE /tags/{id}/contacts`). `delete_tag` and `remove_tag_contacts` need an API key with the `public:delete` permission. A 409 `TAG_IN_USE` from `delete_tag` lists the live sends using the tag in `body["details"]`.
- Tagging by name: `tag_contacts(name, identifiers)` or `tag_contacts(name, contact_list_id=)` (`POST /tags/contacts`) tags contacts with the manual tag of that name, creating it when the organization has none (matched ignoring case); the result carries the `tag` and `created`, true only when this call created it. `untag_contacts` takes the same arguments (`DELETE /tags/contacts`), never creates a tag (404 `NOT_FOUND` for an unknown name), and needs the `public:delete` permission. Both take an optional `organization_id`.
- `tag_ids` (send to contacts carrying ANY of these tags, in union with the lists), `require_tag_ids` (keep only contacts carrying ALL of them), and `suppression_tag_ids` on `create_project`, `update_project`, and `create_email_campaign`. A tagged contact is only sent to through a list row the sender can use.
- `tag_ids`, `tag_names`, and `tags_column` on `import_contact_list` tag every contact of an `audience` import.
- `get_contact_list` documents `import.error` and `email.error` (`{"code", "message"}` or `None`): why a failed import side failed.

### Changed
- Behavior change: Tagging or untagging by `contact_list_id` is queued, a change made the same day this release was prepared: the API answers 202 with `{"queued": True, "job_id": ...}` (by name, plus `tag` and `created`) and no counts; there is no job status endpoint, and the outcome shows as the tag's `member_count` once the job finishes. Applies to `add_tag_contacts`, `remove_tag_contacts`, `tag_contacts`, and `untag_contacts`.
- Survey projects take the three tag fields like broadcast projects; the `create_project` docstring said they refused them.
- The README states the key permission rule: GET needs `public:read`; POST, PATCH, and PUT need `public:write`; DELETE needs `public:write` and `public:delete`.
- `update_project` sends an empty `contact_list_ids`, `suppression_list_ids`, or `media_ids` list instead of dropping it, so `[]` clears the field (`contact_list_ids=[]` is accepted while the project keeps a tag). `None` still leaves a field unchanged.
- `create_email_campaign` no longer needs `list_ids` when `tag_ids` is set.

### Fixed
- Survey projects could not be created: `create_project` required `protocol` and `message_text`, which the API refuses on a survey, and took no `questions`, which it requires. `create_project` and `update_project` now take `questions` (a list of question dicts; on update it replaces the whole set) and `ai_survey_analysis_enabled`. `protocol`, `message_text`, and `phone_number_ids` are now optional parameters, so a survey is `create_project(org_id, name, type="survey", campaign_id=..., phone_number_ids=[...], questions=[...])`; positional broadcast calls work as before. A body that mixes a survey's fields with a message's, a survey without `questions` or `campaign_id`, or a broadcast or triggered project without `protocol` and `message_text` raises `ValueError` before any request.
- `create_email_campaign` documented a sequence step's `send_hour`; the field is `send_time`.

## [0.21.2] - 2026-11-16

### Changed
- `get_project_stats(id)` documents the new `cost_breakdown` list: the project's cost per product (`code`, `messages`, `segments`, `cost`), net of refunds and summing to the project total. Documentation only: the client returns the response as-is.

## [0.21.1] - 2026-11-16

### Changed
- `delete_contact_list`, `delete_media`, and `remove_email_suppressions` need an API key with the `public:delete` permission (and `public:write`); other keys get a 403. Keys created before this change keep working. Documentation only: no runtime change.

## [0.21.0] - 2026-11-13

### Added
- `list_webhook_endpoints(limit=, cursor=)` and `get_webhook_endpoint(id)` read your organization's outbound webhook endpoints (`GET /webhook-endpoints`, `GET /webhook-endpoints/{id}`). Read-only: endpoints and their signing secret are managed in the dashboard. The list is keyset paginated and needs an API key with the `public:read` scope.
- Each endpoint carries `failing_since` (start of the current run of failed deliveries, or `None` while healthy) and `disabled_reason` (`"consecutive_failures"` after 3 days with no successful delivery, cleared when re-enabled).

## [0.20.0] - 2026-11-13

### Added
- `pause_email_campaign(id)` pauses a scheduled, compiling, or sending email campaign (`pause_reason` is `api`; the platform never resumes it).
- `resume_email_campaign(id, resume_at=None)` resumes a paused campaign now, or at `resume_at` when it is more than a minute ahead. It can raise `409 SENDING_PAUSED` or `409 EMAIL_CAMPAIGN_TEST_REQUIRED`.
- Email campaigns carry a new `resume_at` field.

## [0.19.0] - 2026-11-12

### Added
- Triggered projects and email campaigns: items with no contact list whose recipients arrive when a trigger fires.
- `start_project(id)`, `end_project(id)`, `add_project_recipient(id, phone_number, fields=, occurrence_id=)`, and `create_project_hook(id)`.
- `end_email_campaign(id)`, `add_email_campaign_recipient(id, email, fields=, occurrence_id=)`, and `create_email_campaign_hook(id)`. Start a triggered campaign with `schedule_email_campaign(id)` and no `scheduled_at`.
- `create_project` and `update_project` accept `trigger`, and `create_project` accepts `type` (`"triggered"` takes no list ids).
- `create_email_campaign` accepts `trigger`, and `list_ids` is now optional (required unless a trigger is given).

## [0.18.0] - 2026-11-10

### Breaking
- Breaking: `start_email_list_import` is removed, because `POST /email/lists/import` no longer exists. Use `import_contact_list` instead:
  - `name` becomes `list_name`, now required.
  - The `mapping` entry whose value is `email` becomes `email_column`; the email column is no longer detected automatically.
  - Other `mapping` entries become `merge_tags` (`first_name`, `last_name`, `address`, `address_line_2`, `city`, `state`, `zip`, `custom_fields`).
  - `email_domain_id` and `acquired` carry over unchanged; `consent` is now optional (allowed only for an audience list with an `email_column`).
  - Poll `get_contact_list(list_id)` for both sides: `import` is the phone side and `email.status` is the email side.
- Breaking: the `/email/lists` family is removed from the API (404, not deprecated), so these methods are removed: `list_email_lists`, `get_email_list`, `create_email_list`, `list_email_list_contacts`, `add_email_list_contacts`. Migrate to the one list family on `/contact-lists`:
  - `list_email_lists()` becomes `list_contact_lists(channel="email")` (or `"all"`); each row's email fields are under `email`.
  - `get_email_list(id)` becomes `get_contact_list(id)`; read the email fields under `email` (`email.status`, `email.counts`, `email.quality_grade`).
  - `create_email_list` and `add_email_list_contacts` have no replacement: an email list is a contact list, and addresses reach it only through `import_contact_list` with `email_column` (a CSV import creates the list).
  - `list_email_list_contacts` has no replacement: read the counts with `get_contact_list(id)` (`email.counts`) and the unsubscribes and bounces with `list_email_suppressions`.
- Breaking: a `do_not_contact` import returns no `list_id`; check `data["purpose"]` before reading it.

### Added
- `import_contact_list` is the one list import, for phones, emails, or both. It gains `purpose` (`"audience"` or `"do_not_contact"`), `email_column`, `consent`, `email_domain_id`, and `acquired` keyword arguments; `phone_column` is now optional. The result reports `purpose`, `channels`, and, when the file had emails, `email_import`.
- `get_contact_list` and each `list_contact_lists` row report `email` (the list's email side, or null).
- `list_contact_lists` accepts `channel` (`"text"`, the default, `"email"`, or `"all"`); each list reports its `channels`.

### Changed
- `delete_contact_list` documents that it removes the list's emails too.

## [0.17.0] - 2026-10-31

### Added
- `get_project_survey_results(id)` returns topline survey results for a survey project (`GET /projects/{id}/survey-results`). Non-survey projects raise a 409 `NOT_A_SURVEY` error.
- `reply_to_conversation` accepts `media_ids` (one media library id) to send an MMS reply, and `text` defaults to an empty string.

### Changed
- `get_project_throughput` docs describe recipients per carrier and how long AT&T takes; `will_pause` is always false and `estimated_send_days` is always 1.
- `schedule_project` docs explain that T-Mobile recipients past the daily limit send at a reduced rate and that `daily_cap_bypass` skips it.
- AT&T and T-Mobile limits are documented in message parts, so a two-part text counts twice.

## [0.16.0] - 2026-10-10

### Added
- `update_project` accepts `channel`, `brand_id`, `campaign_id`, and `toll_free_verification_id` to change a project's sending setup.

### Fixed
- `update_project` documents that paused projects are editable and that an edit moves the project to `awaiting_test`.

## [0.15.0] - 2026-10-07

Previously published baseline: `pause_project`.
