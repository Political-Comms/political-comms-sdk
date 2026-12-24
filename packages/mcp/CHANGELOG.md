# Changelog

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
