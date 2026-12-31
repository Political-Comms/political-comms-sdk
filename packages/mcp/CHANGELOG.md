# Changelog

## Unreleased

- Documentation: `read_billing` `prices` needs a key with `public:billing` (granted only with `public:write`); without it the API answers 403.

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
- `read_conversations` view `check_reply` checks the wording of a reply and sends nothing.
- `write_conversations` `update` takes `status`: `inactive` closes a conversation, `active` reopens it.
- `organization_id` on `read_conversations` `list` and `read_email_suppressions`.
- `read_campaigns` `list` takes `ended`, for the campaigns that are over.
- `read_projects` view `report` takes the section `errors`: why messages failed, by delivery error code.
- `read_webhook_endpoints` `detail` takes `deliveries` (`all` or `failed`), which adds the endpoint's recent deliveries.
- `write_webhook_endpoints` accepts the event `contact_list.status_changed`.
- `write_email_suppressions` `add` answers `already_suppressed`: addresses that keep an earlier unsubscribe, complaint or bounce.
- `POST /projects/{id}/test` answers `202` with `data.not_queued` for messages not sent or charged (`reason` is `SEND_ENQUEUE_FAILED` or `INSUFFICIENT_BALANCE`); it answers `402` or `503` only when no message was sent.
- The `test_project` tool description covers `not_queued`.
- 409 `ORGANIZATION_PAUSED`: new purchases, registrations and submissions are refused while the organization, or one above it, is paused; nothing is charged. Adding funds still works.
- `503 SEND_ENQUEUE_FAILED` on `POST /projects/{id}/test`: a message could not be queued. That message was not sent or charged, so it is safe to retry. The call answers `503` only when no message was sent; when at least one was, the answer is `202` and the others are in `data.not_queued`, each with a `reason`.
- `502 VETTING_ORDER_UNCONFIRMED` on `POST /brands/{id}/vet`: the registry did not confirm the order, so its fee is held, not lost. Do not retry at once: wait 10 minutes, then order again; that finds the vetting the fee paid for, or returns the fee first.

### Changed
- An image imported with `usage: email_asset` can be up to 5 MB, and can be WebP. A file for a text stays at 600 KB.
- Writing an email answers within about 40 seconds, or with a 409 `IDEMPOTENCY_CONFLICT` to repeat with the same key; it was about 100.
- Depends on `@political-comms/sdk` ^0.36.0.
- Email HTML on templates and campaigns can be at most 200 KB; a larger body is a 400. The email tool descriptions say so.

### Fixed
- The `all_stats` view said `end_date` is not included. It is.
- The project list tool's `type: "triggered"` filter works. The tool offered it, but the API answered 400.

## [0.33.0] - 2026-12-28

### Added
- `write_billing` `card_link`: a 30-minute link to a page where a person types a card, for an organization with none saved. Needs `public:billing`; card numbers never pass through the API.
- `signup_start` (needs `confirm: true`) and `signup_status`: open an account with no API key. The server now has 56 tools. `signup_start` returns a code to give the person. A repeat accepts the current `secret`. Depends on `@political-comms/sdk` ^0.35.0.
- `write_billing` `add_funds` can fail with `ADD_FUNDS_DAILY_CAP_REACHED`; nothing is charged.
- 403 `ORGANIZATION_SUSPENDED`: a key acting for a suspended sub-organization is refused on purchases, registrations and submissions; nothing is charged.
- A key with a daily add-funds limit can turn auto-recharge off; turning it on or changing its amounts is a 403.

### Changed
- The API now caps request arrays (for example 10 `media_ids` on a project, 200 list ids, 49 toll-free `phone_number_ids`, 22 webhook `event_types`) and allows 10 sub-organization creates an hour per key; a longer array is a 400. The spec lists each maximum.
- A parent key can read a sub-organization's email domains, senders, templates and campaigns by id.

## [0.32.0] - 2026-12-28

### Added
- `write_phone_numbers` `update` takes the six STOP and START reply settings of a short code.
- `write_webhook_endpoints` accepts the event `export.status_changed`.
- `write_phone_numbers` (`buy`, `update`) and `read_phone_numbers` views `detail` and `available`.
- `write_billing` (`add_funds`, `auto_recharge`) and `read_billing` views `balance`, `ledger` and `invoices`.
- `read_domains` (`list`, `detail`, `price`) and `write_domains` (`add`, `buy`, `verify`).
- `read_opt_outs` (`list`, `groups`) and `write_opt_outs` (`add`, `create_group`, `update_group`).
- `write_generations` `email_template`: write or revise one email.

### Changed
- `add_funds`, `buy` on a domain and `email_template` require an `idempotency_key` from the caller; reuse it to retry.
- The server now has 54 tools.
- A list that answers in pages now returns 50 rows when no `limit` is sent, and says how to get the next page. This includes `read_organizations`, `read_contact_lists`, `read_tags` and `read_projects`, which used to return the whole list: their result is now `{ data, has_more, next_cursor }`.

## [0.31.0] - 2026-12-26

### Behavior change
- Message text containing a public link shortener (bit.ly, tinyurl and similar) or a link to a numeric IP address is now refused with a 400 on project create, edit, schedule and start, conversation replies and drafts. Your own tracking links and all other links are unchanged.

### Added
- `read_drafts` and `write_drafts` (`submit`, `approve`, `reject`); `approve` sends a real text and charges; it takes the `updated_at` read with the draft, and a draft rewritten since then is a 409 `DRAFT_CHANGED`.
- `write_generations` (`broadcast`, charged one AI reply; `report_summary`, free).
- `read_projects` view `report`.
- `write_projects` `create` takes `variants` and the AI reply fields.

### Changed
- The `send_check` description covers the new warning codes and `severity`. Depends on `@political-comms/sdk` ^0.33.0.

## [0.30.0] - 2026-12-26

### Changed (breaking)
- The tool list is redrawn around resources: 56 tools become 22. Each resource has one read tool (`read_*`, with `view` for stats, recipients and other sub-reads) and at most one write tool (`write_*`, with a required `action`). The old names are removed, with no aliases. No capability is lost; the table below maps every one.
- Every write needs `confirm: true`. A call without it answers with what the action does and whether it charges. For `write_projects` `schedule` it also quotes the project's cost estimate and recipient count when the API has them.
- Each call is checked against the fields its own action or view takes before any API request.
- `write_tags` `create` refuses a call with both or neither of `name` and `activity_event`, and `within_days` on a manual tag.
- `write_tags` `add_contacts` refuses a call with both or neither of `identifiers` and `contact_list_id`.
- `search_docs` and `get_doc` are unchanged.

### Migrating from 0.29.0

| 0.29.0 tool | 0.30.0 tool | Call it with |
|---|---|---|
| `list_organizations` | `read_organizations` | `view: list` |
| `get_hierarchy` | `read_organizations` | `view: hierarchy` |
| `list_projects` | `read_projects` | `view: list` |
| `get_project` | `read_projects` | `view: detail` |
| `get_project_throughput` | `read_projects` | `view: throughput` |
| `list_project_recipients` | `read_projects` | `view: recipients` |
| `get_project_send_check` | `read_projects` | `view: send_check` |
| `get_campaign_throughput` | `read_campaigns` | `view: throughput` |
| `get_project_stats` | `read_projects` | `view: stats` |
| `get_project_survey_results` | `read_projects` | `view: survey_results` |
| `list_contact_lists` | `read_contact_lists` | `view: list` |
| `get_contact_list` | `read_contact_lists` | `view: detail` |
| `download_contact_list` | `read_contact_lists` | `view: download` |
| `get_message_stats` | `read_message_stats` | none needed |
| `get_ledger_usage` | `read_billing` | `view: usage` |
| `create_project` | `write_projects` | `action: create` |
| `test_project` | `write_projects` | `action: test` |
| `schedule_project` | `write_projects` | `action: schedule` |
| `unschedule_project` | `write_projects` | `action: unschedule` |
| `pause_project` | `write_projects` | `action: pause` |
| `start_project` | `write_projects` | `action: start` |
| `end_project` | `write_projects` | `action: end` |
| `add_project_recipient` | `write_projects` | `action: add_recipient` |
| `create_project_hook` | `write_projects` | `action: create_hook` |
| `copy_project` | `write_projects` | `action: copy` |
| `list_conversations` | `read_conversations` | `view: list` |
| `get_conversation` | `read_conversations` | `view: detail` |
| `list_conversation_messages` | `read_conversations` | `view: messages` |
| `reply_to_conversation` | `write_conversations` | `action: reply` |
| `list_webhook_endpoints` | `read_webhook_endpoints` | `view: list` |
| `get_webhook_endpoint` | `read_webhook_endpoints` | `view: detail` |
| `list_email_domains` | `read_email_domains` | `view: list` |
| `get_email_domain` | `read_email_domains` | `view: detail` |
| `list_email_senders` | `read_email_senders` | none needed |
| `list_email_suppressions` | `read_email_suppressions` | none needed |
| `list_email_campaigns` | `read_email_campaigns` | `view: list` |
| `get_email_campaign` | `read_email_campaigns` | `view: detail` |
| `get_email_campaign_stats` | `read_email_campaigns` | `view: stats` |
| `schedule_email_campaign` | `write_email_campaigns` | `action: schedule` |
| `unschedule_email_campaign` | `write_email_campaigns` | `action: unschedule` |
| `pause_email_campaign` | `write_email_campaigns` | `action: pause` |
| `resume_email_campaign` | `write_email_campaigns` | `action: resume` |
| `end_email_campaign` | `write_email_campaigns` | `action: end` |
| `add_email_campaign_recipient` | `write_email_campaigns` | `action: add_recipient` |
| `create_email_campaign_hook` | `write_email_campaigns` | `action: create_hook` |
| `list_email_templates` | `read_email_templates` | `view: list` |
| `get_email_template` | `read_email_templates` | `view: detail` |
| `list_tags` | `read_tags` | none needed |
| `create_contact_card` | `write_media` | `action: create_contact_card` |
| `create_calendar_invite` | `write_media` | `action: create_calendar_invite` |
| `create_tag` | `write_tags` | `action: create` |
| `rename_tag` | `write_tags` | `action: update` |
| `add_tag_contacts` | `write_tags` | `action: add_contacts` |
| `import_contact_list` | `write_contact_lists` | `action: import` |

The arguments are the old ones, with these differences:

- `confirm: true` is now required on every write, including `unschedule`, `pause`, `end`, `copy`, `create_hook`, the two media builders, and the tag actions `create` and `update`.
- `copy_project` took `project_id`; `write_projects` `copy` takes `id`.
- `view: detail` is the default when `id` is given and `view: list` when it is not, so both can be left out.
- A field that the chosen action or view does not take is refused by name before any API call, as are a missing required field and a value of the wrong type.

## [0.29.0] - 2026-12-23

### Changed
- The `test_project` tool description now covers opted-out numbers (`opted_out`, 409 `CONTACT_OPTED_OUT`). Depends on `@political-comms/sdk` ^0.32.0.

## [0.28.1] - 2026-12-18

### Changed
- Depends on `@political-comms/sdk` ^0.30.0, which types `health` on tracking domain rows. No tool changes.

## [0.28.0] - 2026-12-16

### Added
- `create_project` takes `skip_days`: days the project does not send on, such as holidays and Black Friday. Empty is off.

## [0.27.0] - 2026-12-15

### Added
- `search_docs` (read-only; `query`): searches the public documentation (help center, compliance guides, API reference) and returns up to 5 pages with their slug and a snippet. Needs no API key.
- `get_doc` (read-only; `slug`): returns one documentation page as markdown. Needs no API key.
- Both read `https://docs.politicalcomms.com` (its `llms-full.txt` and per-page `.md` files), whatever `POLITICAL_COMMS_BASE_URL` is set to.

## [0.26.0] - 2026-12-15

### Added
- `create_contact_card` (`phones`, one of `first_name`, `last_name` or `organization`, optional `title`, `email`, `url`, `photo_media_id`): builds a contact card and saves it to the media library. The result's `media_id` goes in `media_ids` when sending. Nothing is charged for creating one.
- `create_calendar_invite` (`title`, `starts_at`, `ends_at`, optional `location`, `url`, `description`): builds a calendar invite the same way. Some phones show it as a file or a link.
- Requires `@political-comms/sdk` ^0.28.0.

## [0.25.0] - 2026-12-12

### Added
- `get_project_send_check` (read-only; `id`, optional `at` and `timezone`): advisory warnings and a send-time hint. Its description tells the agent warnings never block a send.
- `list_project_recipients` (read-only; `id`, `limit`, `cursor`, `status`, `search`, `tag_id`): who a project sent to, one page at a time.
- The `start_project` description covers the advisory `warnings` in its result: they never block the start, so surface them to the user.
- The `get_project_stats` description covers `benchmark` and `reply_topics`.
- Requires `@political-comms/sdk` ^0.27.0.

## [0.24.0] - 2026-11-18

### Added
- `create_project` takes `link_tracking_links` (up to 3 tracked links per message, in tag order: `{tracking_url}`, `{tracking_url_2}`, `{tracking_url_3}`, each with `destination_url`, up to 10 `param_fields`, and `fallback_url`). The single-link fields stay as aliases for the first link.
- Requires `@political-comms/sdk` ^0.26.0.

## [0.23.0] - 2026-11-17

### Breaking
- Breaking: the `trigger` parameter no longer takes `reentry`. A phone number or email address is sent a triggered project or campaign at most once; drop the field. `add_project_recipient` and `add_email_campaign_recipient` no longer describe a `too_soon` reason.

### Added
- The `get_project_stats` description mentions `replies` on each outbound `cost_breakdown` entry: the part that is the automatic STOP, START, and HELP replies, included in the entry (null otherwise).
- Trigger start time and tag triggers on `create_project`: `trigger.start` (`immediate` or `next_day`), `trigger.source` `tag` with `tag.tag_ids`, and `scheduled_timezone` and `sequence_send_time`. `start_project` and `schedule_email_campaign` take `audience` (`current_and_new` or `new_only`), required for a tag trigger's first start.
- `create_project` takes `follow_ups` (up to 9 steps of `message_text`, `media_ids`, and `wait`, with `stop_on_reply` and `stop_on_click`). Its description states the stop rules, the once-per-person rule for triggered projects, and that each follow-up is charged when it sends.
- `add_tag_contacts` and `import_contact_list` take `fire_triggers`. Their descriptions tell the agent plainly that tagging into a tag with live triggers messages people, to read `live_triggers` from `list_tags` first, and to get the user's explicit yes before sending `fire_triggers: true` for a list or an import. `list_tags` describes `live_triggers`.
- `list_tags`, `create_tag`, `rename_tag`, and `add_tag_contacts` (by `identifiers` or `contact_list_id`; requires `confirm: true` because it changes who a send reaches). `add_tag_contacts` names the tag by `id` or by `name` (exactly one, with an optional `organization_id` for a name); a name creates the tag when the organization has none, and the result carries the `tag` and `created`. Its description tells the agent to pass a name as `list_tags` returned it so it does not create a near-duplicate. Deleting a tag and untagging contacts are not tools: the server exposes no delete operations.
- `create_project` takes `tag_ids` (send to contacts carrying ANY of these tags, in union with the lists), `require_tag_ids` (keep only contacts carrying ALL of them), and `suppression_tag_ids`. Its description states the consent rule: a tagged contact is only sent to through a list row the sender can use.
- `import_contact_list` takes `tag_ids`, `tag_names`, and `tags_column` for an audience import.
- `get_contact_list` passes through `import.error` and `email.error` (`{ code, message }`, null unless that side failed), and its description tells the agent the message is safe to show the user.
- `POLITICAL_COMMS_BASE_URL` points the server at another API host.

### Fixed
- `create_project` could not create a survey: it required `protocol` and `message_text`, which the API refuses on a survey, and had no `questions`. It now takes `questions` (2-32, each with `sequence`, `question_type`, `question_text`, and for multiple choice 2-9 `response_options`, with the API's limits in the JSON schema) and `ai_survey_analysis_enabled`; `protocol` and `message_text` are required only for broadcast and triggered projects. A body that mixes a survey's fields with a message's is refused before the API is called, naming the fields to remove. The description tells an agent how a survey differs. `confirm: true` is still required.
- `create_project` without `contact_list_ids` sent an empty array, which the API refuses; it now leaves the field out, so a draft or a tags-only project can be created.

### Changed
- Requires `@political-comms/sdk` ^0.24.0.
- Behavior change: `add_tag_contacts` with `contact_list_id` returns `queued: true` and a `job_id` with no counts. Tagging or untagging by `contact_list_id` is queued, a change made the same day this release was prepared: the API answers 202 with `{ queued: true, job_id }` (by name, plus `tag` and `created`) and no counts; there is no job status endpoint, and the outcome shows as the tag's `member_count` once the job finishes. The tool description tells the agent the work continues in the background and to read the outcome from `list_tags` `member_count`.
- `create_project` no longer describes `tag_ids` as refused by survey projects.

## [0.22.1] - 2026-11-16

### Changed
- The `get_project_stats` tool description mentions `cost_breakdown`: messages, segments, and cost per product, summing to the project total.

## [0.22.0] - 2026-11-13

### Added
- The `test_project` tool description now says numbers ending 555-0100 to 555-0199 are test phone numbers that never reach a phone and return a fixed outcome.
- `list_webhook_endpoints` and `get_webhook_endpoint` read the organization's outbound webhook endpoints and their delivery health (`enabled`, `failing_since`, `disabled_reason`). Both are read-only; the signing secret is never returned.

### Changed
- Requires `@political-comms/sdk` ^0.22.0.

## [0.21.0] - 2026-11-13

### Added
- `pause_email_campaign` pauses a scheduled, compiling, or sending email campaign (`pause_reason: api`). It does not need `confirm`: like `pause_project`, it only stops sending.
- `resume_email_campaign` resumes a paused campaign now, or at `resume_at`. It sends mail, so it requires `confirm: true`.

### Changed
- Requires `@political-comms/sdk` ^0.21.0.

## [0.20.0] - 2026-11-12

### Added
- Triggered projects and email campaigns (no contact list; each recipient gets one message when a trigger fires). New tools: `start_project`, `end_project`, `add_project_recipient`, `create_project_hook`, `end_email_campaign`, `add_email_campaign_recipient`, and `create_email_campaign_hook`.
- `start_project`, `add_project_recipient`, and `add_email_campaign_recipient` send real messages and require `confirm: true`. `end_project`, `end_email_campaign`, and the two hook tools are annotated destructive because ending is final and a new hook URL replaces the old one.
- `create_project` accepts `type` (`broadcast`, `survey`, or `triggered`) and `trigger`.

### Changed
- `create_project` no longer lists `contact_list_ids` as required, because a triggered project takes none. Other project types still need it.
- Requires `@political-comms/sdk` ^0.20.0.

## [0.19.0] - 2026-11-10

### Breaking
- Breaking: the `start_email_list_import` tool is removed, because `POST /email/lists/import` no longer exists. Use `import_contact_list` instead: `name` becomes `list_name` (required), the `mapping` entry whose value is `email` becomes `email_column` (no automatic detection), other `mapping` entries become `merge_tags`, and `consent_source` and `consent_note` are now optional, while `email_domain_id` and `acquired` carry over.
- Breaking: the `list_email_lists` tool is removed, because `GET /email/lists` no longer exists. Use `list_contact_lists` with `channel` `email` (or `all`); each list's email fields are under `email`. For one list, use `get_contact_list` and read `email.status`. Email addresses reach a list only through `import_contact_list` with `email_column`; read unsubscribes and bounces with `list_email_suppressions`.

### Added
- `list_contact_lists` and `get_contact_list` return `email` (the list's email side, or null).
- `import_contact_list` tool imports a CSV as a new list of phones, emails, or both, or as a do-not-contact list (`purpose`). Requires `confirm: true`.
- `list_contact_lists` accepts `channel` (`text`, the default, `email`, or `all`) and returns each list's `channels`.

### Fixed
- The server instructions no longer name `create_email_template_draft`, a tool the server does not have.

### Changed
- Requires `@political-comms/sdk` 0.19.
- The server reports version 0.19.0.

## [0.18.0] - 2026-10-31

### Added
- `get_project_survey_results` tool returns topline survey results for a survey project. Non-survey projects return a 409 `NOT_A_SURVEY` error.
- `reply_to_conversation` accepts `media_ids` (one media library id) to send an MMS reply, and `text` is optional when a media id is given.

### Changed
- `get_project_throughput`, `get_campaign_throughput`, and `schedule_project` descriptions reflect that T-Mobile recipients send at a reduced rate past the daily limit, that `will_pause` is always false, and that AT&T limits are counted in message parts.
- `schedule_project` documents that calling it without `scheduled_at` on a `brand_daily_cap` pause tries T-Mobile again at the reduced rate.
- The server reports version 0.18.0.

## [0.17.0] - 2026-10-10

### Changed
- `update_project` documents that paused projects are editable and that the sending setup (`channel`, `brand_id`, `campaign_id`, `toll_free_verification_id`) can be changed.

## [0.16.0] - 2026-10-07

Previously published baseline: `pause_project`.
