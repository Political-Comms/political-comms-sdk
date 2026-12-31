# Changelog

## Unreleased

- Documentation: `prices list` needs a key with `public:billing` (granted only with `public:write`); without it the API answers 403.

## [0.31.0] - 2026-12-31

### Behavior change
- `projects test`, `conversations reply`, `drafts approve`, `media delete`, `tags delete` and `contact-lists delete` now need `--yes`, like every other command that sends, charges or deletes. Without it they exit 2 and send no request. Add the flag to scripts that run them.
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
- `conversations reply --check-only` checks the wording and sends nothing; it needs no `--yes`.
- `conversations update --status active|inactive` reopens or closes a conversation.
- `--organization-id` on `conversations list` and `email suppressions list`.
- `campaigns list --ended` lists the campaigns that are over.
- `projects report --sections errors`: why messages failed, by delivery error code.
- `webhooks endpoints get --deliveries all|failed` lists the endpoint's recent deliveries.
- Webhook endpoints can subscribe to `contact_list.status_changed`.
- `domains create` prints the warnings about an added link domain.
- `POST /projects/{id}/test` answers `202` with `data.not_queued` for messages not sent or charged (`reason` is `SEND_ENQUEUE_FAILED` or `INSUFFICIENT_BALANCE`); it answers `402` or `503` only when no message was sent.
- `projects test` prints each message that was not queued and why.
- 409 `ORGANIZATION_PAUSED`: new purchases, registrations and submissions are refused while the organization, or one above it, is paused; nothing is charged. Adding funds still works.
- `503 SEND_ENQUEUE_FAILED` on `POST /projects/{id}/test`: a message could not be queued. That message was not sent or charged, so it is safe to retry. The call answers `503` only when no message was sent; when at least one was, the answer is `202` and the others are in `data.not_queued`, each with a `reason`.
- `502 VETTING_ORDER_UNCONFIRMED` on `POST /brands/{id}/vet`: the registry did not confirm the order, so its fee is held, not lost. Do not retry at once: wait 10 minutes, then order again; that finds the vetting the fee paid for, or returns the fee first.

### Changed
- An image imported with `usage: email_asset` can be up to 5 MB, and can be WebP. A file for a text stays at 600 KB.
- Depends on `@political-comms/sdk` ^0.36.0.
- Email HTML on templates and campaigns can be at most 200 KB; a larger body is a 400.

## [0.30.0] - 2026-12-28

### Added
- `balance card-link`: a 30-minute link to a page where a person types a card, for an organization with none saved. Needs `public:billing`; card numbers never pass through the API.
- `signup start` (needs `--yes`; emails the person a link) and `signup status <id> --secret`. Neither needs an API key. `signup start` prints a code to give the person. A repeat accepts the current secret (`--secret`). Depends on `@political-comms/sdk` ^0.35.0.
- `balance add-funds` can fail with `ADD_FUNDS_DAILY_CAP_REACHED`; nothing is charged.
- 403 `ORGANIZATION_SUSPENDED`: a key acting for a suspended sub-organization is refused on purchases, registrations and submissions; nothing is charged.
- A key with a daily add-funds limit can turn auto-recharge off; turning it on or changing its amounts is a 403.

### Changed
- The API now caps request arrays (for example 10 `media_ids` on a project, 200 list ids, 49 toll-free `phone_number_ids`, 22 webhook `event_types`) and allows 10 sub-organization creates an hour per key; a longer array is a 400. The spec lists each maximum.
- A parent key can read a sub-organization's email domains, senders, templates and campaigns by id.

## [0.29.0] - 2026-12-28

### Added
- `phone-numbers update` takes the six STOP and START reply settings of a short code in its `--data-file`.
- Webhook endpoints can subscribe to `export.status_changed`.
- `phone-numbers available|create|get|update|delete`, `domains list|get|create|verify|delete`, `balance get|update|add-funds`, `ledger list`, `invoices list`, `opt-outs list|create|delete` and `opt-out-groups list|create|update|delete`. Anything that charges or deletes needs `--yes`.
- `balance add-funds` and a domain purchase require `--idempotency-key`. After a timeout or an unconfirmed answer, run the same command again with the same key.
- `generate email-template` (`--brief`, brand colors, `--source-html-file`; requires `--json` and `--idempotency-key`).
- `--base-url` and `POLITICAL_COMMS_BASE_URL` point the CLI at another API host.

### Fixed
- A missing required flag on `generate` and `drafts` no longer names an unrelated command in its error.

## [0.28.0] - 2026-12-26

### Behavior change
- Message text containing a public link shortener (bit.ly, tinyurl and similar) or a link to a numeric IP address is now refused with a 400 on project create, edit, schedule and start, conversation replies and drafts. Your own tracking links and all other links are unchanged.

### Added
- `drafts list|get|submit|approve|reject` (`approve` sends a real, charged text; `--updated-at` is the value you read with the draft, and a draft rewritten since then is not sent).
- `generate broadcast|report-summary` and `projects report <id>`.
- `projects create` takes `--variant` (A/B test), `--ai-responses`, `--ai-auto-send`, `--ai-reply-limit`, `--ai-disclosure`, `--goal` and `--context`.

### Changed
- `projects send-check` prints each warning's severity. Depends on `@political-comms/sdk` ^0.33.0.

## [0.27.0] - 2026-12-23

### Changed
- `projects test` lists each opted-out number it did not send to, and why, and counts only the queued messages. Depends on `@political-comms/sdk` ^0.32.0.

## [0.26.1] - 2026-12-18

### Changed
- Depends on `@political-comms/sdk` ^0.30.0. No command changes.

## [0.26.0] - 2026-12-16

### Added
- `projects create --skip-days <keys>`: comma-separated days the project does not send on, such as `christmas_eve,christmas_day,black_friday`. The API rejects an unknown key and names it.

## [0.25.0] - 2026-12-15

### Added
- `media create-contact-card` (`--phone "+15551234567:cell|work|home"`, repeatable, 1 to 3; `--first-name`, `--last-name`, `--organization`, `--title`, `--email`, `--url`, `--photo-media-id`) builds a contact card and saves it to the media library. It prints the media id to pass as `--media-id`.
- `media create-calendar-invite` (`--title`, `--starts-at`, `--ends-at` with a UTC offset or `Z`; `--location`, `--url`, `--description`) builds a calendar invite the same way.

### Changed
- Requires `@political-comms/sdk` ^0.28.0.

## [0.24.0] - 2026-12-12

### Added
- `projects send-check <id>` (optional `--send-at` and `--timezone`) prints the advisory warnings and send-time hint for a project. Warnings never block a send.
- `projects recipients <id>` lists who a project sent to (`--status`, `--search`, `--tag-id`, `--limit`, `--cursor`) and prints the next cursor.
- `projects start` prints any send-check warnings the API returns, one per line. They never block the start.

### Changed
- Requires `@political-comms/sdk` ^0.27.0.

## [0.23.0] - 2026-11-17

### Added
- `tags list`, `tags create` (`--name`, or `--activity donated|clicked|responded|sent` with optional `--within-days`), `tags rename <id> --name`, `tags delete <id>`, `tags add <id>`, and `tags remove <id>` (`--identifier`, repeatable, or one `--contact-list-id`). `tags delete` and `tags remove` need an API key with the `public:delete` permission.
- `tags add --name <name>` and `tags remove --name <name>` address a tag by name instead of id, with optional `--organization-id`. `tags add --name` creates the tag when the organization has none by that name (ignoring case) and prints `Created tag` or `Used existing tag` with its id; `tags remove --name` never creates one.
- `contact-lists get` prints `Import failed: <message> (<code>)` and `Email import failed: ...` when a side of the list's import failed.
- `projects create` takes `--tag-id` (send to contacts carrying ANY of these tags, in union with the lists), `--require-tag-id` (keep only contacts carrying ALL of them), and `--suppression-tag-id`, each repeatable. `--contact-list-id` is no longer required when `--tag-id` is given.
- `tags add` takes `--fire-triggers` or `--no-fire-triggers`: whether newly tagged contacts enter the tag's live triggers, which messages them (the API default is on for `--identifier`, off for `--contact-list-id`); the output says how many entered. `tags remove` refuses both flags. There is no import command, so no import path takes them.
- `tags list` shows a LIVE TRIGGERS column: the started triggered projects and campaigns listening for each tag.
- `projects start <id> --audience current_and_new|new_only`, required for a tag trigger's first start.
- `projects create` takes follow-ups: `--follow-up <N>d=<text>` or `<N>h=<text>` (repeatable, in order), `--stop-on-reply` and/or `--stop-on-click` (at least one with `--follow-up`), and `--send-time HH:MM` with `--timezone` for day waits. Text only; follow-up media goes through the SDK.

### Fixed
- Survey projects could not be created from the CLI. `projects create --type survey --questions-file <path>` creates one: the file is a JSON array of questions (format in the README), checked for shape before anything is sent, with the failing entry named. A survey requires `--campaign-id` and refuses `--protocol`, `--body`, `--media-id`, `--brand-id`, `--toll-free-verification-id`, and the follow-up flags; a broadcast refuses `--questions-file`. `--type` takes `broadcast` (the default) or `survey`.
- `projects create` printed an empty id; it now prints the new project's `project_id`.

### Changed
- Requires `@political-comms/sdk` ^0.24.0.
- Behavior change: `tags add` and `tags remove` with `--contact-list-id` print `Tagging queued (job <id>)` or `Untagging queued (job <id>)` and that the tag's member count in `tags list` updates when it finishes, instead of counts. Tagging or untagging by `contact_list_id` is queued, a change made the same day this release was prepared: the API answers 202 with `{ queued: true, job_id }` (by name, plus `tag` and `created`) and no counts; there is no job status endpoint, and the outcome shows as the tag's `member_count` once the job finishes.
- `contact-lists delete` and `media delete` need an API key with the `public:delete` permission (and `public:write`); other keys get a 403.

## [0.22.0] - 2026-11-13

### Added
- `webhooks endpoints list` (`--limit`, `--cursor`) and `webhooks endpoints get <id>` show webhook endpoints and their delivery health. Read-only.

### Changed
- Requires `@political-comms/sdk` ^0.22.0.

## [0.21.0] - 2026-11-13

### Changed
- Requires `@political-comms/sdk` ^0.21.0. No new commands: the email surface stays read-only.

## [0.20.0] - 2026-11-12

### Added
- `projects start <id>` starts or resumes a triggered project and `projects end <id>` ends it for good.

### Changed
- Requires `@political-comms/sdk` ^0.20.0.

## [0.19.0] - 2026-11-10

### Breaking
- Breaking: `email lists list` is removed, because `GET /email/lists` no longer exists. Use `contact-lists list --channel email` (or `--channel all`).

### Added
- `contact-lists list` accepts `--channel text|email|all` (default `text`) and shows each list's channels.

### Fixed
- `contact-lists list` shows the list name and created date; it read fields the API does not return, so the name column was blank.
- `email drafts` and `email imports` are no longer accepted as subcommands; they had no command behind them.

### Changed
- Requires `@political-comms/sdk` 0.19.

## [0.18.0] - 2026-10-31

### Added
- `projects survey-results <id>` prints a survey's topline results: the project line, then each question with its option counts and percentages and the "other" bucket. `--json` prints the raw response.
- `projects stats <id>` shows delivery and engagement stats for one project.
- `conversations reply` accepts `--media-id` to send an MMS reply, and `--text` is optional when a media id is given.

### Changed
- `projects throughput` help describes recipients per carrier and how long AT&T takes.
- `--daily-cap-bypass` output explains that T-Mobile recipients send at full speed past the daily limit and that a carrier rejection still pauses the project.

## [0.17.0] - 2026-10-10

### Changed
- Updated to SDK 0.17.0 (editing paused projects and changing a project's sending setup).

## [0.16.0] - 2026-10-07

Previously published baseline: `projects pause <id>`.
